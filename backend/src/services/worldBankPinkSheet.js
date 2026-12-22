import ExcelJS from "exceljs";

const LANDING_PAGE_URL = "https://www.worldbank.org/en/research/commodity-markets";
const FALLBACK_WORKBOOK_URL = "https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx";
const MAX_WORKBOOK_BYTES = 20 * 1024 * 1024;

const COMMODITY_SPECS = [
  { id: "rice", label: "Rice", match: /\brice\b/i },
  { id: "maize", label: "Maize", match: /\b(maize|corn)\b/i },
  { id: "beans", label: "Beans", match: /\bbeans?\b/i },
  { id: "soybeans", label: "Soybeans", match: /\bsoybeans?\b/i },
  { id: "potato", label: "Potatoes", match: /\bpotatoes?\b/i },
  { id: "fertilizer", label: "Fertilizer", match: /\b(fertilizer|urea|dap|tsp|potassium chloride|muriate of potash|potash)\b/i }
];

function cellText(cell) {
  const value = cell && cell.value !== undefined ? cell.value : null;
  if (value && typeof value === "object") {
    if (typeof value.text === "string") return value.text.trim();
    if (value.result !== undefined) return String(value.result).trim();
    if (Array.isArray(value.richText)) return value.richText.map(part => part.text || "").join("").trim();
  }
  return value === null || value === undefined ? "" : String(value).trim();
}

function numericCell(cell) {
  const value = cell && cell.value !== undefined ? cell.value : null;
  const raw = value && typeof value === "object" && value.result !== undefined ? value.result : value;
  if (raw === null || raw === undefined || raw === "") return null;
  const number = Number(raw);
  return Number.isFinite(number) ? number : null;
}

function parseMonth(value) {
  const raw = String(value || "").trim();
  let match = raw.match(/^(\d{4})M(\d{1,2})$/i);
  if (match) {
    const month = Number(match[2]);
    if (month >= 1 && month <= 12) return match[1] + "-" + String(month).padStart(2, "0") + "-01";
  }
  match = raw.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?$/);
  if (match) {
    const month = Number(match[2]);
    if (month >= 1 && month <= 12) return match[1] + "-" + String(month).padStart(2, "0") + "-01";
  }
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.getUTCFullYear() + "-" + String(value.getUTCMonth() + 1).padStart(2, "0") + "-01";
  }
  return null;
}

function commodityForHeader(header) {
  const text = String(header || "").trim();
  if (!text || /\bsoybean\s+(meal|oil)\b/i.test(text)) return null;
  return COMMODITY_SPECS.find(spec => spec.match.test(text)) || null;
}

export async function parsePinkSheetWorkbook(buffer, { now = () => new Date() } = {}) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(buffer));
  const sheet = workbook.getWorksheet("Monthly Prices") || workbook.worksheets[0];
  if (!sheet) throw new Error("World Bank Pink Sheet workbook has no worksheets.");

  let headerRowNumber = 0;
  let bestMatches = [];
  const scanLimit = Math.min(sheet.rowCount, 30);
  for (let rowNumber = 1; rowNumber <= scanLimit; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const matches = [];
    for (let column = 2; column <= Math.max(row.cellCount, sheet.columnCount); column += 1) {
      const header = cellText(row.getCell(column));
      const commodity = commodityForHeader(header);
      if (commodity) matches.push({ column, header, commodity });
    }
    if (matches.length > bestMatches.length) {
      bestMatches = matches;
      headerRowNumber = rowNumber;
    }
  }
  if (!headerRowNumber || bestMatches.length < 2) {
    throw new Error("World Bank Pink Sheet monthly price columns could not be identified.");
  }

  const possibleUnitsRow = sheet.getRow(headerRowNumber + 1);
  const unitRowLooksValid = Array.from({ length: Math.max(possibleUnitsRow.cellCount, sheet.columnCount) }, (_, index) => cellText(possibleUnitsRow.getCell(index + 1)))
    .some(value => /USD|US cents|cents|\/mt|\/kg|\/lb|tonne|bushel/i.test(value));
  const firstDataRow = headerRowNumber + (unitRowLooksValid ? 2 : 1);
  const currentDate = now().toISOString().slice(0, 10);
  const byCommodity = new Map(COMMODITY_SPECS.map(spec => [spec.id, []]));

  for (const columnInfo of bestMatches) {
    const unit = unitRowLooksValid ? cellText(possibleUnitsRow.getCell(columnInfo.column)) : "";
    const observations = [];
    for (let rowNumber = firstDataRow; rowNumber <= sheet.rowCount; rowNumber += 1) {
      const row = sheet.getRow(rowNumber);
      const date = parseMonth(cellText(row.getCell(1)) || row.getCell(1).value);
      const price = numericCell(row.getCell(columnInfo.column));
      if (!date || date > currentDate || price === null || price <= 0) continue;
      observations.push({ date, price });
    }
    observations.sort((a, b) => a.date.localeCompare(b.date));
    if (!observations.length) continue;
    const spec = columnInfo.commodity;
    const history = observations.slice(-12);
    const latest = history[history.length - 1];
    byCommodity.get(spec.id).push({
      market: columnInfo.header,
      country: "Global benchmark",
      price: latest.price,
      unit: unit || "Source unit not specified",
      date: latest.date,
      periodicity: "monthly",
      priceType: "World Bank monthly commodity benchmark",
      source: "World Bank Pink Sheet",
      history
    });
  }

  const commodities = COMMODITY_SPECS.map(spec => {
    const records = (byCommodity.get(spec.id) || []).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    return {
      id: spec.id,
      label: spec.label,
      status: records.length ? "available" : "no_data",
      records,
      message: records.length ? null : "The Pink Sheet does not currently publish a matching monthly price series for this commodity."
    };
  });
  const dates = commodities.flatMap(item => item.records.map(record => record.date)).sort();
  return {
    currency: "Source-defined USD denomination",
    source: "World Bank Commodity Price Data (The Pink Sheet)",
    sourceUrl: null,
    updatedAt: dates[dates.length - 1] || null,
    periodicity: "monthly",
    license: "CC BY 4.0, subject to the World Bank dataset terms and any third-party restrictions",
    attribution: "World Bank, Commodity Price Data (The Pink Sheet), Monthly Historical Data. CC BY 4.0. APM is not affiliated with or endorsed by the World Bank.",
    commodities
  };
}

export async function resolvePinkSheetWorkbookUrl(fetchImpl = fetch) {
  try {
    const response = await fetchImpl(LANDING_PAGE_URL, {
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error("World Bank commodity landing page returned HTTP " + response.status);
    const html = await response.text();
    const links = Array.from(html.matchAll(/href=["']([^"']*CMO-Historical-Data-Monthly\.xlsx(?:\?[^"']*)?)["']/gi));
    for (const match of links) {
      const candidate = new URL(match[1].replace(/&amp;/g, "&"), LANDING_PAGE_URL);
      if (candidate.hostname === "thedocs.worldbank.org" && candidate.pathname.endsWith("CMO-Historical-Data-Monthly.xlsx")) {
        return candidate.toString();
      }
    }
  } catch {
    // The dated official workbook fallback is used only when the landing page cannot be read.
  }
  return FALLBACK_WORKBOOK_URL;
}

export async function getWorldBankPinkSheetPrices({ fetchImpl = fetch, now = () => new Date() } = {}) {
  const workbookUrl = await resolvePinkSheetWorkbookUrl(fetchImpl);
  const response = await fetchImpl(workbookUrl, {
    headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream" },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error("World Bank Pink Sheet returned HTTP " + response.status);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > MAX_WORKBOOK_BYTES) {
    throw new Error("World Bank Pink Sheet workbook size is outside the accepted limit.");
  }
  const data = await parsePinkSheetWorkbook(buffer, { now });
  return { ...data, sourceUrl: workbookUrl };
}
