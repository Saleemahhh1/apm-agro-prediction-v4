import test from "node:test";
import assert from "node:assert/strict";
import { getWorldBankFoodPriceEstimates } from "../src/services/worldBankFoodPriceEstimates.js";

const rows = [
  {
    ISO3: "NGA",
    country: "Nigeria",
    adm1_name: "Kano",
    adm2_name: "Nassarawa",
    mkt_name: "Kano Central Market",
    lat: "12.00",
    lon: "8.50",
    geo_id: "gid-kano-1",
    price_date: "2026-11-01",
    currency: "NGN",
    components: "beans (2.5 KG, Index Weight = 0.4), maize_fao (1 KG, Index Weight = 1), rice (2.8 KG, Index Weight = 0.2)",
    spatially_interpolated: "0",
    data_coverage: "18.5",
    data_coverage_recent: "75.2",
    index_confidence_score: "0.96",
    c_beans: "1250",
    trust_beans: "0.91",
    c_maize_fao: "800",
    trust_maize_fao: "0.88",
    c_rice: "5400",
    trust_rice: "0.94"
  },
  {
    ISO3: "NGA",
    country: "Nigeria",
    adm1_name: "Kaduna",
    adm2_name: "Kaduna North",
    mkt_name: "Kaduna Market",
    lat: "10.50",
    lon: "7.40",
    geo_id: "gid-kaduna-1",
    price_date: "2026-11-01",
    currency: "NGN",
    components: "beans (2.5 KG, Index Weight = 0.4), maize_fao (1 KG, Index Weight = 1), rice (2.8 KG, Index Weight = 0.2)",
    spatially_interpolated: "1",
    data_coverage: "17.0",
    data_coverage_recent: "60.0",
    index_confidence_score: "0.90",
    c_beans: "1100",
    trust_beans: "0.87",
    c_maize_fao: "750",
    trust_maize_fao: "0.82",
    c_rice: "5000",
    trust_rice: "0.89"
  },
  {
    ISO3: "NGA",
    country: "Nigeria",
    adm1_name: "Kano",
    adm2_name: "Nassarawa",
    mkt_name: "Future Market",
    geo_id: "gid-future",
    price_date: "2027-01-01",
    currency: "NGN",
    components: "beans (2.5 KG, Index Weight = 0.4)",
    c_beans: "9999"
  }
];

test("World Bank RTFP adapter returns country and exact state market estimates with modelled-data provenance", async () => {
  const requestedUrls = [];
  const fetchImpl = async url => {
    requestedUrls.push(String(url));
    return { ok: true, json: async () => ({ found: 3, total: 3, data: rows }) };
  };
  const result = await getWorldBankFoodPriceEstimates({
    country: "Nigeria",
    state: "Kano State",
    fetchImpl,
    now: () => new Date("2026-12-23T00:00:00.000Z")
  });
  const rice = result.commodities.find(item => item.id === "rice");
  const beans = result.commodities.find(item => item.id === "beans");
  assert.equal(requestedUrls.length, 6);
  assert.deepEqual(requestedUrls.map(url => new URL(url).searchParams.get("year")).sort(), ["2021", "2022", "2023", "2024", "2025", "2026"]);
  assert.equal(requestedUrls.every(url => new URL(url).pathname.endsWith("/nga_2021_rtfp_v02_m")), true);
  assert.equal(requestedUrls.every(url => new URL(url).searchParams.get("ISO3") === "NGA"), true);
  assert.equal(requestedUrls.every(url => new URL(url).searchParams.get("limit") === "10000"), true);
  assert.equal(requestedUrls.every(url => !new URL(url).searchParams.has("price_date")), true);
  assert.equal(requestedUrls.every(url => new URL(url).searchParams.get("fields").includes("c_potatoes_fao") === false), true);
  assert.equal(rice.records.length, 1);
  assert.equal(rice.records[0].market, "Kano Central Market");
  assert.equal(rice.records[0].price, 5400);
  assert.equal(rice.records[0].unit, "2.8 KG");
  assert.equal(rice.records[0].priceType, "Modelled monthly close-price estimate");
  assert.equal(rice.records[0].spatiallyInterpolated, false);
  assert.equal(beans.countrywideRecords.length, 2);
  assert.equal(beans.records[0].trustScore, 0.91);
  assert.equal(result.source, "World Bank Real Time Food Prices (RTFP)");
  assert.equal(result.updatedAt, "2026-11-01");
});

test("World Bank RTFP adapter keeps state prices separate and never uses a different state as a substitute", async () => {
  const result = await getWorldBankFoodPriceEstimates({
    country: "Nigeria",
    state: "Plateau",
    fetchImpl: async () => ({ ok: true, json: async () => ({ found: 2, total: 2, data: rows.slice(0, 2) }) }),
    now: () => new Date("2026-12-23T00:00:00.000Z")
  });
  const rice = result.commodities.find(item => item.id === "rice");
  assert.equal(rice.records.length, 0);
  assert.equal(rice.stateStatus, "no_data");
  assert.equal(rice.countrywideRecords.length, 2);
});

test("World Bank RTFP adapter does not fetch for an unmapped country", async () => {
  const result = await getWorldBankFoodPriceEstimates({
    country: "Unknown Country",
    fetchImpl: async () => { throw new Error("Unexpected request"); }
  });
  assert.equal(result.countryCode, null);
  assert.equal(result.commodities.every(item => item.status === "unavailable"), true);
});

test("World Bank RTFP adapter rejects upstream errors instead of fabricating prices", async () => {
  await assert.rejects(
    getWorldBankFoodPriceEstimates({
      country: "Nigeria",
      fetchImpl: async () => ({ ok: false, status: 503 })
    }),
    /World Bank food-price API returned HTTP 503/
  );
});


test("World Bank RTFP adapter retains the latest published market price even when it is older than six months", async () => {
  const historicalRows = [{
    ISO3: "NGA",
    country: "Nigeria",
    adm1_name: "Gombe",
    adm2_name: "Gombe",
    mkt_name: "Gombe Main Market",
    geo_id: "gid-gombe-historical",
    price_date: "2025-09-01",
    currency: "NGN",
    components: "rice (2.8 KG, Index Weight = 0.2)",
    c_rice: "4200"
  }];
  const result = await getWorldBankFoodPriceEstimates({
    country: "Nigeria",
    fetchImpl: async url => {
      const parsed = new URL(url);
      assert.equal(parsed.searchParams.get("ISO3"), "NGA");
      assert.equal(parsed.searchParams.has("price_date"), false);
      assert.equal(["2021", "2022", "2023", "2024", "2025", "2026"].includes(parsed.searchParams.get("year")), true);
      return { ok: true, json: async () => ({ found: 1, total: 1, data: historicalRows }) };
    },
    now: () => new Date("2026-12-23T00:00:00.000Z")
  });
  const rice = result.commodities.find(item => item.id === "rice");
  assert.equal(rice.countrywideRecords.length, 1);
  assert.equal(rice.countrywideRecords[0].price, 4200);
  assert.equal(rice.countrywideRecords[0].date, "2025-09-01");
});
