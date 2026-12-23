import { getWorldBankFoodPriceEstimates } from "../src/services/worldBankFoodPriceEstimates.js";

const result = await getWorldBankFoodPriceEstimates({ country: "Nigeria" });
const expected = ["rice", "maize", "beans"];
const summary = result.commodities.map(item => ({
  commodity: item.id,
  countrywideMarkets: item.countrywideRecords.length,
  latestDate: item.countrywideRecords[0]?.date || null,
  currencies: [...new Set(item.countrywideRecords.map(record => record.currency).filter(Boolean))]
}));

console.log(JSON.stringify({
  country: result.country,
  countryCode: result.countryCode,
  source: result.source,
  updatedAt: result.updatedAt,
  commodities: summary
}, null, 2));

for (const id of expected) {
  const commodity = result.commodities.find(item => item.id === id);
  if (!commodity || commodity.countrywideRecords.length === 0) {
    throw new Error("World Bank RTFP live smoke test found no countrywide Nigeria records for " + id);
  }
  for (const record of commodity.countrywideRecords) {
    if (!Number.isFinite(record.price) || record.price <= 0 || record.currency !== "NGN") {
      throw new Error("World Bank RTFP returned an invalid Nigeria " + id + " observation.");
    }
  }
}

if (!result.updatedAt) {
  throw new Error("World Bank RTFP live smoke test returned no latest observation date.");
}
