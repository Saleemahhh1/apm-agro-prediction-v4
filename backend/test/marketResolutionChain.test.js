import test from "node:test";
import assert from "node:assert/strict";
import { getMarketResolutionConfig, isFactoryRegisteredMarket, isFactoryOwner, outcomeToWinningChoice, V2_OUTCOME_CHOICES } from "../src/services/marketResolutionChain.js";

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

test("market resolution config requires a valid RPC, V2 factory and chain ID", () => {
  assert.deepEqual(getMarketResolutionConfig({
    BNB_RPC_URL: "https://bsc-testnet-dataseed.bnbchain.org",
    MARKET_FACTORY_V2_ADDRESS: "0x217b70C466fbb5Ba8d845ff72a974c55077855D3",
    BNB_CHAIN_ID: "97"
  }), {
    rpcUrl: "https://bsc-testnet-dataseed.bnbchain.org",
    factoryAddress: "0x217b70C466fbb5Ba8d845ff72a974c55077855D3",
    expectedChainId: 97
  });
  assert.throws(() => getMarketResolutionConfig({}), {
    code: "RESOLUTION_CHAIN_NOT_CONFIGURED"
  });
  assert.throws(() => getMarketResolutionConfig({
    BNB_RPC_URL: "not-a-url",
    MARKET_FACTORY_V2_ADDRESS: "0x217b70C466fbb5Ba8d845ff72a974c55077855D3"
  }), { code: "RESOLUTION_CHAIN_NOT_CONFIGURED" });
  assert.throws(() => getMarketResolutionConfig({
    BNB_RPC_URL: "https://bsc-testnet-dataseed.bnbchain.org",
    MARKET_FACTORY_V2_ADDRESS: "not-an-address",
    BNB_CHAIN_ID: "97"
  }), { code: "RESOLUTION_CHAIN_NOT_CONFIGURED" });
});

test("market resolution requires the market to be listed by the configured factory", () => {
  const market = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  assert.equal(isFactoryRegisteredMarket(market, [market]), true);
  assert.equal(isFactoryRegisteredMarket(market, ["0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"]), false);
  assert.equal(isFactoryRegisteredMarket(market, []), false);
  assert.equal(isFactoryRegisteredMarket("not-an-address", [market]), false);
});
