const BASE = "https://fpma.fao.org/giews/v4/global/price_module/api/v1/";
const normalize = value => String(value || "").toLowerCase()
  .replace(/\s*\(\s*\d+\s*\)\s*$/,"")
  .replace(/\b(state|province|region)\b$/,"")
  .replace(/[.,]/g,"").replace(/\s+/g," ").trim();
async function get(url) {
  const response = await fetch(url,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(20000)});
  if(!response.ok) throw new Error("FAO HTTP "+response.status);
  return response.json();
}
const catalogueUrl=new URL("FpmaSerieDomestic/",BASE);
catalogueUrl.searchParams.set("iso3_country_codes","NGA");
catalogueUrl.searchParams.set("page_size","250");
const payload=await get(catalogueUrl);
const all=(payload.results||[]).filter(x=>x.iso3_country_code==="NGA");
const names={rice:/rice/i,maize:/maize|corn/i,beans:/beans?|cowpeas?|pulses/i,potato:/potatoes?/i};
const output=[];
for(const [commodity,pattern] of Object.entries(names)){
  const matches=all.filter(x=>pattern.test(String(x.commodity_name||"")) && normalize(x.admin_unit||x.admin_unit1)===normalize("Gombe State"));
  const observations=[];
  for(const item of matches){
    const options=[...(item.periodicity||[])].sort((a,b)=>String(b.end_date||"").localeCompare(String(a.end_date||"")));
    const period=options[0]?.period||"weekly";
    const url=new URL("FpmaSeriePrice/",BASE);
    url.searchParams.set("uuid__in",item.uuid);
    url.searchParams.set("periodicity",period);
    url.searchParams.set("page_size","20");
    const prices=await get(url);
    const points=(prices.results||[]).flatMap(x=>x.datapoints||[])
      .filter(x=>Number(x.price_value)>0 && x.date<=new Date().toISOString().slice(0,10))
      .sort((a,b)=>b.date.localeCompare(a.date));
    if(points[0]) observations.push({market:item.market_name,adminUnit:item.admin_unit||item.admin_unit1,price:points[0].price_value,currency:item.currency,unit:item.measure_unit_label,date:points[0].date,source:item.source_name});
  }
  output.push({commodity,matchingGombeSeries:matches.length,priceObservations:observations.length,latest:observations.sort((a,b)=>b.date.localeCompare(a.date))[0]||null});
}
console.log(JSON.stringify({country:"Nigeria",state:"Gombe State",source:"FAO GIEWS FPMA",commodities:output},null,2));
