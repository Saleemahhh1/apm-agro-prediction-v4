import test from "node:test";
import assert from "node:assert/strict";
import { Interface } from "ethers";
import { parseVerifiedTransactionEvent } from "../src/services/transactionNotifications.js";

const wallet = "0x1111111111111111111111111111111111111111";
const market = "0x2222222222222222222222222222222222222222";
const factory = "0x3333333333333333333333333333333333333333";
const marketInterface = new Interface([
  "event BetPlaced(address indexed user, uint256 indexed choice, uint256 indexed positionId, uint256 amount)",
  "event RewardClaimed(address indexed user, uint256 indexed positionId, uint256 winningStake, uint256 profitShare, uint256 fee, uint256 payout)",
  "event RefundClaimed(address indexed user, uint256 indexed positionId, uint256 amount)"
]);
const factoryInterface = new Interface([
  "event MarketCreated(address indexed marketAddress, string question, address indexed creator, uint256 deadline)"
]);

test("accepts a V2 stake event emitted by the expected market for the linked wallet", () => {
  const encoded = marketInterface.encodeEventLog(marketInterface.getEvent("BetPlaced"), [wallet, 1n, 7n, 100n]);
  const result = parseVerifiedTransactionEvent({
    logs: [{ address: market, topics: encoded.topics, data: encoded.data }],
    kind: "stake", targetAddress: market, walletAddress: wallet
  });
  assert.equal(result.title, "Stake confirmed");
  assert.equal(result.event.args.positionId, 7n);
});

test("rejects stake events emitted for a different wallet", () => {
  const encoded = marketInterface.encodeEventLog(marketInterface.getEvent("BetPlaced"), [factory, 1n, 7n, 100n]);
  assert.throws(() => parseVerifiedTransactionEvent({
    logs: [{ address: market, topics: encoded.topics, data: encoded.data }],
    kind: "stake", targetAddress: market, walletAddress: wallet
  }), /expected event for the linked wallet/);
});

test("rejects events emitted by a different contract", () => {
  const encoded = marketInterface.encodeEventLog(marketInterface.getEvent("BetPlaced"), [wallet, 1n, 7n, 100n]);
  assert.throws(() => parseVerifiedTransactionEvent({
    logs: [{ address: factory, topics: encoded.topics, data: encoded.data }],
    kind: "stake", targetAddress: market, walletAddress: wallet
  }), /expected event for the linked wallet/);
});

test("accepts MarketCreated only when the factory event creator is the linked wallet", () => {
  const encoded = factoryInterface.encodeEventLog(factoryInterface.getEvent("MarketCreated"), [market, "Rice benchmark", wallet, 1900000000n]);
  const result = parseVerifiedTransactionEvent({
    logs: [{ address: factory, topics: encoded.topics, data: encoded.data }],
    kind: "market_created", targetAddress: factory, walletAddress: wallet
  });
  assert.equal(result.title, "Market created");
  assert.equal(result.event.args.marketAddress.toLowerCase(), market.toLowerCase());
});

test("rejects unsupported event kinds and malformed addresses", () => {
  assert.throws(() => parseVerifiedTransactionEvent({
    logs: [], kind: "arbitrary", targetAddress: market, walletAddress: wallet
  }), /Unsupported transaction notification type/);
  assert.throws(() => parseVerifiedTransactionEvent({
    logs: [], kind: "stake", targetAddress: "bad", walletAddress: wallet
  }), /invalid/);
});

test("position claim accepts either reward or refund event without trusting frontend classification", () => {
  const encoded = marketInterface.encodeEventLog(marketInterface.getEvent("RefundClaimed"), [wallet, 8n, 100n]);
  const result = parseVerifiedTransactionEvent({
    logs: [{ address: market, topics: encoded.topics, data: encoded.data }],
    kind: "position_claim", targetAddress: market, walletAddress: wallet
  });
  assert.equal(result.title, "Refund claimed");
  assert.equal(result.event.args.positionId, 8n);
});

test("position claim accepts a verified reward event and uses the reward notification copy", () => {
  const encoded = marketInterface.encodeEventLog(marketInterface.getEvent("RewardClaimed"), [wallet, 9n, 100n, 20n, 10n, 110n]);
  const result = parseVerifiedTransactionEvent({
    logs: [{ address: market, topics: encoded.topics, data: encoded.data }],
    kind: "position_claim", targetAddress: market, walletAddress: wallet
  });
  assert.equal(result.title, "Reward claimed");
  assert.equal(result.event.args.positionId, 9n);
});
