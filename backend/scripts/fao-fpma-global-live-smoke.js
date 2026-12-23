const FPMA_BASE = "https://fpma.fao.org/giews/v4/global/price_module/api/v1/";
const TARGETS = [
  { id:"rice", match:/rice/i },
  { id:"maize", match:/maize|corn/i },
  { id:"beans", match:/beans?|cowpeas?|pulses/i },
  { id:"potato", match:/potatoes?|potato/i }
];

async function fetchJson(url) {
  let lastError;
  for (let attempt=1;attempt<=3;attempt++) {
    try {
      const response = await fetch(url, {
        headers:{Accept:"application/json"},
        signal:AbortSignal.timeout(30000)
      });
      if (!response.ok) throw new Error("FAO FPMA returned HTTP "+response.status);
      return await response.json();
    } catch (error) {
      lastError=error;
      if (attempt<3) await new Promise(resolve=>setTimeout(resolve,1000*attempt));
    }
  }
  throw lastError;
}

async function fetchAllPages(url) {
  const results=[];
  const visited=new Set();
  let next=new URL(url);
  while(next) {
    if(next.origin!==new URL(FPMA_BASE).origin || !next.pathname.startsWith(new URL(FPMA_BASE).pathname)) {
      throw new Error("FAO returned a pagination URL outside its official API.");
    }
    const key=next.toString();
    if(visited.has(key)) throw new Error("FAO returned a repeated pagination URL.");
    visited.add(key);
    const payload=await fetchJson(key);
    if(Array.isArray(payload)) {
      results.push(...payload);
      next=null;
    } else {
      if(!Array.isArray(payload?.results)) throw new Error("FAO returned an invalid catalogue/price response.");
      results.push(...payload.results);
      next=payload.next?new URL(payload.next,key):null;
    }
  }
  return results;
}

function periodFor(series) {
  const periods=Array.isArray(series.periodicity)?[...series.periodicity]:[];
  periods.sort((a,b)=>String(b.end_date||"").localeCompare(String(a.end_date||"")));
  return periods[0]?.period||"monthly";
}

function latestUsd(points,currency,today) {
  return (Array.isArray(points)?points:[])
    .filter(point=>typeof point.date==="string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(point.date) && point.date<=today)
    .map(point=>({
      date:point.date,
      value:Number(point.price_value_dollar)>0?Number(point.price_value_dollar):
        String(currency||"").toUpperCase()==="USD" && Number(point.price_value)>0?Number(point.price_value):null
    }))
    .filter(point=>Number.isFinite(point.value)&&point.value>0)
    .sort((a,b)=>b.date.localeCompare(a.date))[0]||null;
}

async function main() {
  const today=new Date().toISOString().slice(0,10);
  const catalogue=await fetchAllPages(new URL("FpmaSerieInternational/?page_size=500",FPMA_BASE).toString());
  const summary=[];
  for(const target of TARGETS) {
    const matches=catalogue.filter(series=>
      series.uuid && target.match.test(String(series.commodity_name||series.commodity||""))
    );
    const groups=new Map();
    for(const series of matches) {
      const period=periodFor(series);
      if(!groups.has(period)) groups.set(period,[]);
      groups.get(period).push(series);
    }
    const observations=[];
    for(const [period,items] of groups) {
      for(let i=0;i<items.length;i+=8) {
        const batch=items.slice(i,i+8);
        const params=new URLSearchParams({
          uuid__in:batch.map(item=>item.uuid).join(","),
          periodicity:period
        });
        const rows=await fetchAllPages(new URL("FpmaSeriePrice/?"+params,FPMA_BASE).toString());
        for(const row of rows) {
          const series=batch.find(item=>item.uuid===row.uuid);
          const latest=latestUsd(row.datapoints,series?.currency||series?.currency_code,today);
          if(latest) observations.push({
            commodity:target.id,
            country:series?.country_name||series?.country||null,
            market:series?.market_name||series?.market||null,
            date:latest.date,
            priceUSD:latest.value,
            sourceUnit:series?.measure_unit_label||series?.measure_unit||null,
            currency:series?.currency||series?.currency_code||null
          });
        }
      }
    }
    observations.sort((a,b)=>b.date.localeCompare(a.date));
    summary.push({
      commodity:target.id,
      matchingSeries:matches.length,
      usdObservations:observations.length,
      latest:observations[0]||null
    });
  }
  console.log(JSON.stringify({source:"FAO GIEWS FPMA International Prices",currency:"USD",checkedAt:today,catalogueSeries:catalogue.length,commodities:summary},null,2));
  if(!summary.some(item=>item.usdObservations>0)) {
    throw new Error("FAO international catalogue returned no usable USD observations for rice, maize, beans or potatoes.");
  }
}

main().catch(error=>{
  console.error(error);
  process.exitCode=1;
});
