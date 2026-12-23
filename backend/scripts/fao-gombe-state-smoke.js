import { getRegionalCommodityPrices } from "../src/services/commodityPrices.js";

const result = await getRegionalCommodityPrices({
  country:"Nigeria",
  state:"Gombe State",
  currencyCode:"NGN"
});
const summary = result.commodities.map(item=>({
  commodity:item.id,
  stateStatus:item.stateStatus,
  stateRecords:item.records.length,
  countrywideStatus:item.countrywideStatus,
  countrywideRecords:item.countrywideRecords.length,
  latestState:item.records[0] || null
}));
console.log(JSON.stringify({
  country:result.country,
  selectedState:result.state,
  countryCode:result.countryCode,
  source:result.source,
  updatedAt:result.updatedAt,
  commodities:summary
},null,2));
