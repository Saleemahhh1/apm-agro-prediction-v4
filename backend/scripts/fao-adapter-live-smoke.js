import { getRegionalCommodityPrices } from "../src/services/commodityPrices.js";

async function main() {
  const countrywide = await getRegionalCommodityPrices({
    country:"Nigeria",
    state:"",
    currencyCode:"NGN"
  });
  const expected = ["rice","maize","beans","potato"];
  const summary = countrywide.commodities.map(item=>({
    commodity:item.id,
    status:item.countrywideStatus,
    records:item.countrywideRecords.length,
    latestDate:item.countrywideRecords[0]?.date || null,
    currencies:[...new Set(item.countrywideRecords.map(record=>record.currency).filter(Boolean))]
  }));
  console.log(JSON.stringify({
    country:countrywide.country,
    countryCode:countrywide.countryCode,
    source:countrywide.source,
    updatedAt:countrywide.updatedAt,
    scope:"countrywide",
    commodities:summary
  },null,2));

  for (const id of expected) {
    const item = countrywide.commodities.find(value=>value.id===id);
    if (!item || item.countrywideRecords.length===0) {
      throw new Error("FAO adapter returned no countrywide Nigeria observations for " + id);
    }
    for (const record of item.countrywideRecords) {
      if (!Number.isFinite(record.price) || record.price<=0 || record.currency!=="NGN") {
        throw new Error("FAO adapter returned an invalid Nigeria " + id + " record.");
      }
    }
  }

  const stateData = await getRegionalCommodityPrices({
    country:"Nigeria",
    state:"Oyo State",
    currencyCode:"NGN"
  });
  const rice = stateData.commodities.find(item=>item.id==="rice");
  console.log(JSON.stringify({
    country:stateData.country,
    selectedState:"Oyo State",
    riceStateStatus:rice?.stateStatus,
    riceStateRecords:rice?.records.length || 0,
    sample:rice?.records[0] || null
  },null,2));
  if (!rice || rice.records.length===0) {
    throw new Error("FAO adapter did not match the live Oyo State rice series.");
  }
}

main().catch(error=>{
  console.error(error);
  process.exitCode=1;
});
