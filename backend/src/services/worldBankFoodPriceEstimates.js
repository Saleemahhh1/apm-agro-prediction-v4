import { COUNTRY_ISO3 } from "./commodityPrices.js";

const DATA_API_URL = "https://microdata.worldbank.org/api/tables/data/fcv/wld_2021_rtfp_v02_m";
const DATASET_URL = "https://microdata.worldbank.org/index.php/catalog/study/WLD_2021_RTFP_v02_M";
const PAGE_SIZE = 10000;
const MAX_PAGES = 25;

const COMMODITY_TICKERS = [
  { id: "rice", label: "Rice", tickers: [{ id: "rice", label: "Rice" }, { id: "rice_fao", label: "Rice (FAO series)" }] },
  { id: "maize", label: "Maize", tickers: [{ id: "maize_fao", label: "Maize" }] },
  { id: "beans", label: "Beans", tickers: [{ id: "beans", label: "Beans" }] },
  { id: "potato", label: "Potatoes", tickers: [] }
];

const BASE_FIELDS = [
  "ISO3", "country", "adm1_name", "adm2_name", "mkt_name", "lat", "lon", "geo_id",
  "price_date", "year", "currency", "components", "spatially_interpolated", "data_coverage",
  "data_coverage_recent", "index_confidence_score"
];
const PRICE_FIELDS = COMMODITY_TICKERS.flatMap(item => item.tickers.flatMap(ticker => [
  "c_" + ticker.id, "trust_" + ticker.id
]));
const REQUEST_FIELDS = Array.from(new Set([...BASE_FIELDS, ...PRICE_FIELDS]));

function asNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeArea(value) {
  return String(value || "").toLocaleLowerCase()
    .replace(/\b(state|province|region)\b$/i, "")
    .replace(/[.,]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function validDate(value, currentDate) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= currentDate;
}

function parseTickerUnit(components, ticker) {
  const source = String(components || "");
  const match = source.match(new RegExp("(?:^|,\\s*)" + ticker + "\\s*\\(([^,]+)", "i"));
  return match ? match[1].trim() : "Unit specified in World Bank ticker metadata";
}

async function fetchJson(url, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) {
    const details = typeof response.text === "function" ? await response.text().catch(() => "") : "";
    throw new Error("World Bank food-price API returned HTTP " + response.status + (details ? ": " + details.slice(0, 300) : ""));
  }
  return response.json();
}

async function fetchYearRows(iso3, year, fetchImpl) {
  const rows = [];
  let offset = 0;
  let expectedTotal = null;
  let pages = 0;
  while (pages < MAX_PAGES) {
    const url = new URL(DATA_API_URL);
    url.searchParams.set("ISO3", iso3);
    // The year column is stored as text in this Microdata table: exact matches work, numeric range filters do not.
    url.searchParams.set("year", String(year));
    url.searchParams.set("fields", REQUEST_FIELDS.join(","));
    url.searchParams.set("limit", String(PAGE_SIZE));
    url.searchParams.set("offset", String(offset));
    const payload = await fetchJson(url.toString(), fetchImpl);
    if (!payload || !Array.isArray(payload.data)) throw new Error("World Bank food-price API returned an invalid data response.");
    rows.push(...payload.data);
    pages += 1;
    const found = asNumber(payload.found ?? payload.total);
    if (found !== null) expectedTotal = found;
    offset += payload.data.length;
    if (!payload.data.length || payload.data.length < PAGE_SIZE || (expectedTotal !== null && offset >= expectedTotal)) break;
  }
  if (pages >= MAX_PAGES && expectedTotal !== null && offset < expectedTotal) {
    throw new Error("World Bank food-price API pagination limit reached before all country observations were retrieved.");
  }
  return rows;
}

async function fetchRecentRows(iso3, currentDate, fetchImpl) {
  const currentYear = new Date(currentDate + "T00:00:00.000Z").getUTCFullYear();
  // Search a bounded six-year window so countries with older published observations
  // are not incorrectly reported as having no feed.
  const years = Array.from({ length: 6 }, (_, index) => currentYear - index);
  const yearResults = await Promise.all(years.map(year => fetchYearRows(iso3, year, fetchImpl)));
  return yearResults.flat();
}

export async function getWorldBankFoodPriceEstimates({
  country,
  state = "",
  fetchImpl = fetch,
  now = () => new Date()
}) {
  const currentDate = now().toISOString().slice(0, 10);
  const iso3 = COUNTRY_ISO3[country];
  if (!iso3) {
    return {
      country, state, countryCode: null, source: "World Bank Real Time Food Prices (RTFP)",
      sourceUrl: DATASET_URL, updatedAt: null,
      commodities: COMMODITY_TICKERS.map(item => ({
        id: item.id, label: item.label, status: "unavailable", records: [], countrywideRecords: [],
        stateStatus: "unavailable", countrywideStatus: "unavailable",
        message: "This country is not currently mapped to the World Bank RTFP country catalogue."
      }))
    };
  }

  const rows = await fetchRecentRows(iso3, currentDate, fetchImpl);
  // The API date/year columns are text fields, so request the country rows without range filters and validate dates locally.
  const usableRows = rows.filter(row => row && row.ISO3 === iso3 && validDate(row.price_date, currentDate));
  const normalizedState = normalizeArea(state);
  const commodities = COMMODITY_TICKERS.map(spec => {
    const observations = [];
    for (const row of usableRows) {
      for (const ticker of spec.tickers) {
        const price = asNumber(row["c_" + ticker.id]);
        if (price === null || price <= 0) continue;
        observations.push({
          product: ticker.label,
          ticker: ticker.id,
          country: row.country || country,
          countryCode: iso3,
          state: row.adm1_name || "",
          administrativeArea2: row.adm2_name || "",
          market: row.mkt_name || "Market not specified",
          latitude: asNumber(row.lat),
          longitude: asNumber(row.lon),
          geoId: row.geo_id || null,
          price,
          currency: row.currency || null,
          unit: parseTickerUnit(row.components, ticker.id),
          date: row.price_date,
          periodicity: "monthly",
          priceType: "Modelled monthly close-price estimate",
          estimateMethod: "World Bank Real Time Food Prices (RTFP)",
          spatiallyInterpolated: String(row.spatially_interpolated) === "1",
          dataCoverage: asNumber(row.data_coverage_recent ?? row.data_coverage),
          indexConfidenceScore: asNumber(row.index_confidence_score),
          trustScore: asNumber(row["trust_" + ticker.id]),
          source: "World Bank Real Time Food Prices (RTFP)"
        });
      }
    }
    observations.sort((a, b) => b.date.localeCompare(a.date) || a.market.localeCompare(b.market));
    const latestByMarketAndTicker = new Map();
    for (const record of observations) {
      const locationKey = record.geoId || [record.state, record.administrativeArea2, record.market].join("::");
      const key = [locationKey, record.ticker].join("|");
      if (!latestByMarketAndTicker.has(key)) latestByMarketAndTicker.set(key, record);
    }
    const latestRecords = [...latestByMarketAndTicker.values()]
      .sort((a, b) => b.date.localeCompare(a.date) || a.market.localeCompare(b.market));
    const countrywideRecords = latestRecords.slice(0, 8);
    const stateRecords = normalizedState
      ? latestRecords.filter(record => normalizeArea(record.state) === normalizedState).slice(0, 8)
      : [];
    return {
      id: spec.id,
      label: spec.label,
      status: normalizedState ? (stateRecords.length ? "available" : "no_data") : (countrywideRecords.length ? "available" : "no_data"),
      records: stateRecords,
      countrywideRecords,
      stateStatus: !normalizedState ? "not_selected" : (stateRecords.length ? "available" : "no_data"),
      countrywideStatus: countrywideRecords.length ? "available" : "no_data",
      message: null,
      stateMessage: !normalizedState ? "Select a state to view matching subnational market estimates." : (stateRecords.length ? null : "No World Bank RTFP estimate is available for this state and commodity in the recent observation window."),
      countrywideMessage: countrywideRecords.length ? null : "No recent World Bank RTFP market estimate is available for this commodity in this country."
    };
  });

  const dates = commodities.flatMap(item => item.countrywideRecords.map(record => record.date)).sort();
  return {
    country,
    state,
    countryCode: iso3,
    source: "World Bank Real Time Food Prices (RTFP)",
    sourceUrl: DATASET_URL,
    updatedAt: dates[dates.length - 1] || null,
    retrievedAt: currentDate,
    periodicity: "monthly estimates; dataset refreshed weekly",
    attribution: "Andrée, B. P. J. (2021). Monthly food price estimates by product and market. World Bank Microdata Library. DOI: 10.48529/2ZH0-JF55. Accessed " + currentDate + ".",
    license: "World Bank Microdata Library data-use terms; commercial use is permitted subject to attribution and restricted-data/third-party limitations.",
    commodities
  };
}
