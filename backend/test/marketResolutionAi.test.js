import test from "node:test";
import assert from "node:assert/strict";
import { parseMarketResolutionQuestion } from "../src/services/marketResolutionAi.js";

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
