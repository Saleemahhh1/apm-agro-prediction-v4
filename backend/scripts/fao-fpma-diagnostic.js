const FPMA_BASE = "https://fpma.fao.org/giews/v4/global/price_module/api/v1/";

async function inspectCatalogue(useNewerThan) {
  const url = new URL("FpmaSerieDomestic/", FPMA_BASE);
  url.searchParams.set("iso3_country_codes", "NGA");
  url.searchParams.set("page_size", "250");
  if (useNewerThan) url.searchParams.set("newerThan", "2023-01-01");

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) {
    return { filter: useNewerThan ? "with newerThan" : "without newerThan", httpStatus: response.status };
  }
  const payload = await response.json();
  const series = Array.isArray(payload?.results) ? payload.results : Array.isArray(payload) ? payload : [];
  let firstPricePoint = null;
  if (series[0]?.uuid) {
    const priceUrl = new URL("FpmaSeriePrice/", FPMA_BASE);
    priceUrl.searchParams.set("uuid__in", series[0].uuid);
    priceUrl.searchParams.set("periodicity", series[0].periodicity?.[0]?.period || "weekly");
    priceUrl.searchParams.set("page_size", "3");
    const priceResponse = await fetch(priceUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12000)
    });
    if (priceResponse.ok) {
      const pricePayload = await priceResponse.json();
      const priceResults = Array.isArray(pricePayload?.results) ? pricePayload.results : [];
      firstPricePoint = priceResults[0]?.datapoints?.[0] || null;
    }
  }
  return {
    filter: useNewerThan ? "with newerThan=2023-01-01" : "without newerThan",
    totalReported: payload?.count ?? payload?.total ?? null,
    firstPageSeries: series.length,
    countryCodes: [...new Set(series.map(item => item.iso3_country_code).filter(Boolean))],
    firstSeriesKeys: series[0] ? Object.keys(series[0]) : [],
    firstSeriesSample: series[0] || null,
    commodities: [...new Set(series.map(item => item.commodity_name).filter(Boolean))],
    firstPricePoint
  };
}

for (const useNewerThan of [false, true]) {
  try {
    console.log(JSON.stringify(await inspectCatalogue(useNewerThan)));
  } catch (error) {
    console.log(JSON.stringify({
      filter: useNewerThan ? "with newerThan=2023-01-01" : "without newerThan",
      outcome: "upstream_error",
      errorName: error?.name || "Error"
    }));
  }
}
