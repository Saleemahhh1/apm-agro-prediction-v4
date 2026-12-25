import { Interface, JsonRpcProvider, isAddress } from "ethers";
import { createNotification } from "./notifications.js";

const FACTORY_ABI = [
  "event MarketCreated(address indexed marketAddress, string question, address indexed creator, uint256 deadline)"
];
const MARKET_ABI = [
  "event BetPlaced(address indexed user, uint256 indexed choice, uint256 indexed positionId, uint256 amount)",
  "event RewardClaimed(address indexed user, uint256 indexed positionId, uint256 winningStake, uint256 profitShare, uint256 fee, uint256 payout)",
  "event RefundClaimed(address indexed user, uint256 indexed positionId, uint256 amount)"
];
const factoryInterface = new Interface(FACTORY_ABI);
const marketInterface = new Interface(MARKET_ABI);
let provider;
let providerUrl;

function getProvider() {
  const rpcUrl = String(process.env.BNB_RPC_URL || "").trim();
  if (!rpcUrl) {
    const error = new Error("Transaction verification is not configured.");
    error.code = "TRANSACTION_VERIFICATION_NOT_CONFIGURED";
    throw error;
  }
  if (!provider || providerUrl !== rpcUrl) {
    provider = new JsonRpcProvider(rpcUrl);
    providerUrl = rpcUrl;
  }
  return provider;
}

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

export function parseVerifiedTransactionEvent({ logs, kind, targetAddress, walletAddress }) {
  const expectedWallet = String(walletAddress || "").toLowerCase();
  const expectedTarget = String(targetAddress || "").toLowerCase();
  if (!/^0x[a-f0-9]{40}$/.test(expectedWallet) || !/^0x[a-f0-9]{40}$/.test(expectedTarget)) {
    fail("The linked wallet or transaction target is invalid.");
  }
  const eventConfig = {
    market_created: { iface: factoryInterface, name: "MarketCreated", title: "Market created", message: "Your V2 market creation was confirmed on BNB Chain." },
    stake: { iface: marketInterface, name: "BetPlaced", title: "Stake confirmed", message: "Your APM position was confirmed on BNB Chain." },
    reward_claim: { iface: marketInterface, name: "RewardClaimed", title: "Reward claimed", message: "Your APM reward claim was confirmed on BNB Chain." },
    refund_claim: { iface: marketInterface, name: "RefundClaimed", title: "Refund claimed", message: "Your APM refund claim was confirmed on BNB Chain." },
    position_claim: { iface: marketInterface, names: ["RewardClaimed", "RefundClaimed"] }
  };
  const config = eventConfig[kind];
  if (!config) fail("Unsupported transaction notification type.");
  for (const log of logs || []) {
    if (String(log.address || "").toLowerCase() !== expectedTarget) continue;
    try {
      const parsed = config.iface.parseLog(log);
      if (config.names ? !config.names.includes(parsed?.name) : parsed?.name !== config.name) continue;
      const eventWallet = kind === "market_created" ? parsed.args.creator : parsed.args.user;
      if (String(eventWallet).toLowerCase() !== expectedWallet) continue;
      const claimConfig = parsed.name === "RefundClaimed"
        ? { title: "Refund claimed", message: "Your APM refund claim was confirmed on BNB Chain." }
        : parsed.name === "RewardClaimed"
          ? { title: "Reward claimed", message: "Your APM reward claim was confirmed on BNB Chain." }
          : {};
      return { ...config, ...claimConfig, event: parsed, eventWallet: String(eventWallet).toLowerCase() };
    } catch {
      // Ignore unrelated logs from the same transaction.
    }
  }
  fail("The transaction receipt does not contain the expected event for the linked wallet.", 409);
}

export async function verifyAndNotifyUserTransaction({ user, transactionHash, kind, marketAddress }) {
  if (!user?._id || !isAddress(String(user.walletAddress || ""))) {
    fail("Link the wallet used for this transaction to your APM account before enabling transaction notifications.", 403);
  }
  if (!/^0x[a-fA-F0-9]{64}$/.test(String(transactionHash || ""))) fail("A valid transaction hash is required.");
  const chainId = Number(process.env.BNB_CHAIN_ID || process.env.LEADERBOARD_CHAIN_ID || 97);
  if (!Number.isSafeInteger(chainId) || chainId <= 0) fail("The configured BNB chain ID is invalid.", 503);
  const activeProvider = getProvider();
  const network = await activeProvider.getNetwork();
  if (Number(network.chainId) !== chainId) fail("The configured RPC is connected to an unexpected network.", 503);
  const [transaction, receipt] = await Promise.all([
    activeProvider.getTransaction(transactionHash),
    activeProvider.getTransactionReceipt(transactionHash)
  ]);
  if (!transaction || !receipt) fail("The transaction is not yet available on the configured BNB network.", 409);
  if (Number(receipt.status) !== 1) fail("The transaction failed on-chain.", 409);
  if (String(transaction.from || "").toLowerCase() !== user.walletAddress.toLowerCase()) {
    fail("The transaction was not signed by the wallet linked to this APM account.", 403);
  }
  const kindIsCreate = kind === "market_created";
  const target = kindIsCreate
    ? String(process.env.MARKET_FACTORY_V2_ADDRESS || process.env.VITE_MARKET_FACTORY_V2_ADDRESS || "")
    : String(marketAddress || "");
  if (!isAddress(target)) fail("The configured factory or market address is invalid.", 503);
  if (String(transaction.to || "").toLowerCase() !== target.toLowerCase()) {
    fail("The transaction target does not match the expected V2 contract.", 409);
  }
  const parsed = parseVerifiedTransactionEvent({
    logs: receipt.logs,
    kind,
    targetAddress: target,
    walletAddress: user.walletAddress
  });
  const eventKey = "chain-tx:" + chainId + ":" + receipt.hash.toLowerCase() + ":" + kind;
  const notification = await createNotification({
    userId: user._id,
    eventKey,
    type: "transaction",
    title: parsed.title,
    message: parsed.message,
    href: kindIsCreate && parsed.event.args.marketAddress
      ? "/market/" + String(parsed.event.args.marketAddress)
      : marketAddress ? "/market/" + marketAddress : null
  });
  return {
    verified: true,
    chainId,
    transactionHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    notificationCreated: Boolean(notification)
  };
}
