import test from "node:test";
import assert from "node:assert/strict";
import { isFactoryOwner } from "../src/services/marketResolutionChain.js";

test("Factory Owner authorization requires the linked wallet to match on-chain owner", () => {
  assert.equal(isFactoryOwner(
    { walletAddress: "0x1111111111111111111111111111111111111111" },
    { factoryOwner: "0x1111111111111111111111111111111111111111" }
  ), true);
});

test("Factory Owner comparison is case-insensitive", () => {
  assert.equal(isFactoryOwner(
    { walletAddress: "0xAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAa" },
    { factoryOwner: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }
  ), true);
});

test("A market creator or unlinked wallet does not gain Factory Owner authority", () => {
  assert.equal(isFactoryOwner(
    { walletAddress: "0x2222222222222222222222222222222222222222" },
    { factoryOwner: "0x1111111111111111111111111111111111111111" }
  ), false);
  assert.equal(isFactoryOwner({}, { factoryOwner: "0x1111111111111111111111111111111111111111" }), false);
  assert.equal(isFactoryOwner({ walletAddress: "0x1111111111111111111111111111111111111111" }, {}), false);
});

test("malformed or non-string wallet values fail closed", () => {
  assert.equal(isFactoryOwner(
    { walletAddress: "not-an-address" },
    { factoryOwner: "0x1111111111111111111111111111111111111111" }
  ), false);
  assert.equal(isFactoryOwner(
    { walletAddress: 123 },
    { factoryOwner: "0x1111111111111111111111111111111111111111" }
  ), false);
  assert.equal(isFactoryOwner(
    { walletAddress: "0x1111111111111111111111111111111111111111" },
    { factoryOwner: null }
  ), false);
});

import { outcomeToWinningChoice, V2_OUTCOME_CHOICES } from "../src/services/marketResolutionChain.js";

test("V2 resolution outcomes match the deployed contract constants", () => {
  assert.deepEqual(V2_OUTCOME_CHOICES, { YES: 1, NO: 2 });
  assert.equal(outcomeToWinningChoice("YES"), 1);
  assert.equal(outcomeToWinningChoice("NO"), 2);
});

test("V2 resolution rejects unsupported outcomes such as REFUND", () => {
  assert.throws(() => outcomeToWinningChoice("REFUND"), {
    message: "A V2 resolution outcome must be YES or NO."
  });
  assert.throws(() => outcomeToWinningChoice("INCONCLUSIVE"), {
    message: "A V2 resolution outcome must be YES or NO."
  });
});
