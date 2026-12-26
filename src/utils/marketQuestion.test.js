import test from "node:test";
import assert from "node:assert/strict";
import { parseMarketQuestion } from "./marketQuestion.js";

test("parses a V2 market question, resolution criteria and reference snapshot", () => {
  const parsed = parseMarketQuestion([
    "Will the global maize price decrease by approximately 2 percent?",
    "Resolution criteria: Compare the World Bank Pink Sheet maize benchmark against the reference price.",
    "Reference snapshot (context only; not a guaranteed live quote):",
    "Commodity: Maize",
    "Market: Maize",
    "Observed price: 211.8 USD per ($/mt)",
    "Observation date: 2026-11-01",
    "Location / scope: Global benchmark",
    "Source: World Bank Pink Sheet",
    "Source URL: https://example.org/source.xlsx"
  ].join("\\n\\n"));
  assert.equal(parsed.title, "Will the global maize price decrease by approximately 2 percent?");
  assert.equal(parsed.criteria, "Compare the World Bank Pink Sheet maize benchmark against the reference price.");
  assert.equal(parsed.snapshot.Commodity, "Maize");
  assert.equal(parsed.snapshot["Location / scope"], "Global benchmark");
  assert.equal(parsed.snapshot["Source URL"], "https://example.org/source.xlsx");
});

test("supports markets created with real newline characters", () => {
  const parsed = parseMarketQuestion("Will rice prices decline?\n\nResolution criteria: Use the published benchmark.");
  assert.equal(parsed.title, "Will rice prices decline?");
  assert.equal(parsed.criteria, "Use the published benchmark.");
});

test("keeps legacy questions without structured sections readable", () => {
  assert.deepEqual(parseMarketQuestion("Will maize prices rise?"), {
    title: "Will maize prices rise?",
    criteria: "",
    snapshot: {}
  });
});
