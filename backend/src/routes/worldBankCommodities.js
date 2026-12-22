import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { convertRegionalPricesToCurrency } from "../services/commodityPrices.js";
import { getWorldBankPinkSheetPrices } from "../services/worldBankPinkSheet.js";
import { getWorldBankFoodPriceEstimates } from "../services/worldBankFoodPriceEstimates.js";

const router = Router();
const cache = new Map();
const PINK_SHEET_CACHE_TTL_MS = 60 * 60 * 1000;
const FOOD_PRICE_CACHE_TTL_MS = 30 * 60 * 1000;

router.get("/pink-sheet", async (req, res) => {
  const key = "world-bank-pink-sheet-monthly";
  const cached = cache.get(key);
  const forceRefresh = req.query.refresh === "1";
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return res.json({ ...cached.value, cached: true });
  }
  try {
    const data = await getWorldBankPinkSheetPrices();
    cache.set(key, { value: data, expiresAt: Date.now() + PINK_SHEET_CACHE_TTL_MS });
    return res.json({ ...data, cached: false });
  } catch (error) {
    console.error("World Bank Pink Sheet provider error:", {
      name: error && error.name ? error.name : "Error",
      code: error && (typeof error.code === "string" || typeof error.code === "number") ? error.code : null
    });
    if (cached) return res.json({ ...cached.value, cached: true, stale: true });
    return res.status(502).json({ message: "World Bank global commodity benchmarks are temporarily unavailable." });
  }
});

router.get("/food-prices", requireAuth, async (req, res) => {
  const user = req.user || {};
  const country = user.country || "";
  const state = user.state || "";
  const currencyCode = user.currencyCode || "";
  if (!country) {
    return res.status(400).json({ message: "Set your country in your APM profile to view World Bank market-price estimates." });
  }
  const key = [country, state].join("|").toLocaleLowerCase();
  const cached = cache.get(key);
  const forceRefresh = req.query.refresh === "1";
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    const converted = await convertRegionalPricesToCurrency(cached.value, currencyCode);
    return res.json({ ...converted, cached: true });
  }
  try {
    const data = await getWorldBankFoodPriceEstimates({ country, state });
    cache.set(key, { value: data, expiresAt: Date.now() + FOOD_PRICE_CACHE_TTL_MS });
    const converted = await convertRegionalPricesToCurrency(data, currencyCode);
    return res.json({ ...converted, cached: false });
  } catch (error) {
    console.error("World Bank market-price provider error:", {
      name: error && error.name ? error.name : "Error",
      code: error && (typeof error.code === "string" || typeof error.code === "number") ? error.code : null
    });
    if (cached) {
      const converted = await convertRegionalPricesToCurrency(cached.value, currencyCode);
      return res.json({ ...converted, cached: true, stale: true });
    }
    return res.status(502).json({ message: "World Bank market-price estimates are temporarily unavailable." });
  }
});

export default router;
