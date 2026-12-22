import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { getWorldBankPinkSheetPrices, parsePinkSheetWorkbook, resolvePinkSheetWorkbookUrl } from "../src/services/worldBankPinkSheet.js";

async function sampleWorkbook() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Monthly Prices");
  sheet.addRow(["Month", "Rice, Thai 5% broken", "Maize (US)", "Soybeans (US)", "Urea"]);
  sheet.addRow(["Units", "USD/mt", "USD/mt", "USD/mt", "USD/mt"]);
  sheet.addRow(["2026M10", 410, 205, 500, 320]);
  sheet.addRow(["2026M11", 420, 210, 510, 330]);
  sheet.addRow(["2027M01", 430, 215, 520, 340]);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

test("Pink Sheet parser returns latest monthly prices, source units and history without inventing unsupported commodities", async () => {
  const buffer = await sampleWorkbook();
  const result = await parsePinkSheetWorkbook(buffer, { now: () => new Date("2026-12-23T00:00:00.000Z") });
  assert.equal(result.source, "World Bank Commodity Price Data (The Pink Sheet)");
  const rice = result.commodities.find(item => item.id === "rice");
  const maize = result.commodities.find(item => item.id === "maize");
  const soybeans = result.commodities.find(item => item.id === "soybeans");
  const fertilizer = result.commodities.find(item => item.id === "fertilizer");
  const beans = result.commodities.find(item => item.id === "beans");
  assert.equal(rice.records[0].price, 420);
  assert.equal(rice.records[0].unit, "USD/mt");
  assert.equal(rice.records[0].date, "2026-11-01");
  assert.equal(rice.records[0].history.length, 2);
  assert.equal(maize.records[0].price, 210);
  assert.equal(soybeans.records[0].price, 510);
  assert.equal(fertilizer.records[0].price, 330);
  assert.equal(beans.status, "no_data");
  assert.equal(result.updatedAt, "2026-11-01");
});

test("Pink Sheet workbook discovery accepts only the official World Bank document host", async () => {
  const html = '<a href="https://thedocs.worldbank.org/en/doc/release/related/CMO-Historical-Data-Monthly.xlsx">Monthly prices</a>';
  const url = await resolvePinkSheetWorkbookUrl(async () => ({ ok: true, text: async () => html }));
  assert.equal(url, "https://thedocs.worldbank.org/en/doc/release/related/CMO-Historical-Data-Monthly.xlsx");
});

test("Pink Sheet service fetches the workbook from the discovered official link", async () => {
  const buffer = await sampleWorkbook();
  const calls = [];
  const html = '<a href="https://thedocs.worldbank.org/en/doc/release/related/CMO-Historical-Data-Monthly.xlsx">Monthly prices</a>';
  const fetchImpl = async url => {
    calls.push(String(url));
    if (String(url).includes("worldbank.org/en/research/commodity-markets")) {
      return { ok: true, text: async () => html };
    }
    return { ok: true, arrayBuffer: async () => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) };
  };
  const result = await getWorldBankPinkSheetPrices({ fetchImpl, now: () => new Date("2026-12-23T00:00:00.000Z") });
  assert.equal(calls.length, 2);
  assert.equal(result.sourceUrl, "https://thedocs.worldbank.org/en/doc/release/related/CMO-Historical-Data-Monthly.xlsx");
  assert.equal(result.commodities.find(item => item.id === "rice").records[0].price, 420);
});
