import test from "node:test";
import assert from "node:assert/strict";
import { enforceRequiredSourceCoverage, parseMarketResolutionQuestion } from "../src/services/marketResolutionAi.js";

test("parses the V2 on-chain question's escaped newlines and isolates resolution criteria", () => {
  const onchainQuestion = "Will Nigeria rice retail price meet the published threshold?\\n\\nResolution criteria: Use FAO GIEWS FPMA rice retail observations for Nigeria, in the source currency and unit, with observation date no later than the market deadline.\\n\\nReference snapshot (context only; not a guaranteed live quote):\\nCommodity: Rice\\nLocation / scope: Nigeria\\nSource: FAO GIEWS FPMA";
  const parsed = parseMarketResolutionQuestion(onchainQuestion);

  assert.match(parsed.question, /\n\nResolution criteria:/);
  assert.match(parsed.criteria, /FAO GIEWS FPMA/);
  assert.match(parsed.criteria, /Nigeria/);
  assert.doesNotMatch(parsed.criteria, /Reference snapshot/);
  assert.match(parsed.referenceSnapshot, /Location \/ scope: Nigeria/);
});

test("does not invent resolution criteria when the on-chain question omits them", () => {
  const parsed = parseMarketResolutionQuestion("Will maize prices rise?");
  assert.equal(parsed.criteria, "");
  assert.equal(parsed.referenceSnapshot, "");
});


test("forces an inconclusive recommendation when a named source has no matching observations", () => {
  const result = enforceRequiredSourceCoverage({
    recommendation: "YES",
    reasoning: "One available source appears to meet the threshold.",
    uncertainties: [],
    supportingSourceIds: ["fao-rice-1"]
  }, [
    { source: "FAO GIEWS FPMA", count: 1 },
    { source: "World Bank Pink Sheet", count: 0 }
  ]);

  assert.equal(result.recommendation, "INCONCLUSIVE");
  assert.match(result.reasoning, /World Bank Pink Sheet/);
  assert.match(result.uncertainties.at(-1), /no valid matching observations/i);
});

test("preserves a conclusive recommendation when every named source returned observations", () => {
  const original = {
    recommendation: "NO",
    reasoning: "All named source observations contradict the threshold.",
    uncertainties: [],
    supportingSourceIds: ["fao-rice-1"]
  };
  const result = enforceRequiredSourceCoverage(original, [
    { source: "FAO GIEWS FPMA", count: 2 },
    { source: "World Bank Pink Sheet", count: 1 }
  ]);

  assert.equal(result, original);
  assert.equal(result.recommendation, "NO");
});

test("fails closed when a requested source count is missing or invalid", () => {
  const result = enforceRequiredSourceCoverage({
    recommendation: "NO",
    reasoning: "The available observation suggests NO.",
    uncertainties: [],
    supportingSourceIds: ["fao-rice-1"]
  }, [{ source: "FAO GIEWS FPMA", count: null }]);

  assert.equal(result.recommendation, "INCONCLUSIVE");
  assert.match(result.reasoning, /FAO GIEWS FPMA/);
});
