import { getRegionalCommodityPrices } from "../src/services/commodityPrices.js";

try {
  const result = await getRegionalCommodityPrices({ country: "Nigeria" });
  console.log(JSON.stringify({
    diagnostic: "FAO GIEWS FPMA Nigeria catalogue check",
    country: result.country,
    countryCode: result.countryCode,
    source: result.source,
    updatedAt: result.updatedAt,
    commodities: (result.commodities || []).map(item => ({
      commodity: item.id,
      countrywideMarkets: (item.countrywideRecords || []).length,
      latestDate: item.countrywideRecords?.[0]?.date || null,
      status: item.countrywideStatus || item.status
    }))
  }, null, 2));
} catch (error) {
  console.log(JSON.stringify({
    diagnostic: "FAO GIEWS FPMA Nigeria catalogue check",
    outcome: "upstream_error",
    errorName: error?.name || "Error",
    errorCode: typeof error?.code === "string" || typeof error?.code === "number" ? error.code : null
  }, null, 2));
}
