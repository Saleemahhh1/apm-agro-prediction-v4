const FPMA_BASE = "https://fpma.fao.org/giews/v4/global/price_module/api/v1/";
const TARGETS = [
  { id:"rice", match:/rice/i },
  { id:"maize", match:/maize|corn/i },
  { id:"beans", match:/beans?|cowpeas?|pulses/i },
  { id:"potato", match:/potatoes?|potato/i }
];

async function fetchJson(url) {
  const response = await fetch(url, {
    headers:{Accept:"application/json"},
    signal:AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error("FAO FPMA returned HTTP " + response.status);
  return response.json();
}

function choosePeriod(series) {
  const options = Array.isArray(series.periodicity) ? series.periodicity : [];
  options.sort((a,b)=>String(b.end_date || "").localeCompare(String(a.end_date || "")));
  return options[0]?.period || "weekly";
}

async function main() {
  const catalogueUrl = new URL("FpmaSerieDomestic/", FPMA_BASE);
  catalogueUrl.searchParams.set("iso3_country_codes","NGA");
  catalogueUrl.searchParams.set("page_size","250");
  const payload = await fetchJson(catalogueUrl);
  const series = Array.isArray(payload?.results) ? payload.results : Array.isArray(payload) ? payload : [];
  const nigeria = series.filter(item=>item.iso3_country_code==="NGA");
  const today = new Date().toISOString().slice(0,10);
  const summary = [];\n  let firstRicePriceDiagnostic = null;

  for (const target of TARGETS) {
    let matches = nigeria.filter(item=>target.match.test(String(item.commodity_name || "")));
    const retail = matches.filter(item=>/retail/i.test(String(item.price_type || "")));
    if (retail.length) matches = retail;
    const groups = new Map();
    for (const item of matches) {
      const period = choosePeriod(item);
      if (!groups.has(period)) groups.set(period,[]);
      groups.get(period).push(item);
    }
    const observations = [];
    for (const [period, items] of groups) {
      for (let i=0;i<items.length;i+=8) {
        const batch = items.slice(i,i+8);
        const priceUrl = new URL("FpmaSeriePrice/", FPMA_BASE);
        priceUrl.searchParams.set("uuid__in",batch.map(item=>item.uuid).join(","));
        priceUrl.searchParams.set("periodicity",period);
        priceUrl.searchParams.set("page_size","250");
        const pricePayload = await fetchJson(priceUrl);
        const priceRows = Array.isArray(pricePayload?.results) ? pricePayload.results : Array.isArray(pricePayload) ? pricePayload : [];
        if (target.id === "rice" && firstRicePriceDiagnostic === null) {
          firstRicePriceDiagnostic = {
            query:priceUrl.toString(),
            payloadKeys:pricePayload && typeof pricePayload === "object" ? Object.keys(pricePayload) : [],
            count:pricePayload?.count ?? null,
            resultCount:priceRows.length,
            firstRow:priceRows[0] || null
          };
          if (priceRows.length === 0 && batch.length > 0) {
            const singleUrl = new URL("FpmaSeriePrice/", FPMA_BASE);
            singleUrl.searchParams.set("uuid__in",batch[0].uuid);
            singleUrl.searchParams.set("periodicity",period);
            singleUrl.searchParams.set("page_size","10");
            const singlePayload = await fetchJson(singleUrl);
            const singleRows = Array.isArray(singlePayload?.results) ? singlePayload.results : Array.isArray(singlePayload) ? singlePayload : [];
            firstRicePriceDiagnostic.singleUuid = {
              query:singleUrl.toString(),
              count:singlePayload?.count ?? null,
              resultCount:singleRows.length,
              firstRow:singleRows[0] || null
            };
          }
        }
        for (const row of priceRows) {
          const points = Array.isArray(row.datapoints) ? row.datapoints : [];
          const latest = points
            .filter(point=>/^\\d{4}-\\d{2}-\\d{2}$/.test(String(point.date || "")) && point.date<=today && Number.isFinite(Number(point.price_value)) && Number(point.price_value)>0)
            .sort((a,b)=>String(b.date).localeCompare(String(a.date)))[0];
          if (!latest) continue;
          const meta = batch.find(item=>item.uuid===row.uuid);
          observations.push({
            market:meta?.market_name || "Market not named",
            adminUnit:meta?.admin_unit || meta?.admin_unit1 || null,
            date:latest.date,
            price:Number(latest.price_value),
            currency:meta?.currency || null,
            unit:meta?.measure_unit_label || null,
            source:meta?.source_name || null
          });
        }
      }
    }
    observations.sort((a,b)=>b.date.localeCompare(a.date));
    summary.push({
      commodity:target.id,
      matchingSeries:matches.length,
      usablePriceSeries:observations.length,
      latestObservation:observations[0] || null
    });
  }

  console.log(JSON.stringify({country:"Nigeria",countryCode:"NGA",source:"FAO GIEWS FPMA",catalogueSeries:nigeria.length,checkedAt:today,commodities:summary,firstRicePriceDiagnostic},null,2));
  const missing = summary.filter(item=>item.usablePriceSeries===0);
  if (missing.length) {
    throw new Error("No live FAO price observations found for: " + missing.map(item=>item.commodity).join(", "));
  }
}

main().catch(error=>{
  console.error(error);
  process.exitCode=1;
});
