import { Contract, Interface, JsonRpcProvider, isAddress } from "ethers";

const FACTORY_ABI = [
  "function owner() view returns (address)",
  "event MarketResolved(address indexed marketAddress, uint8 indexed winningChoice, address indexed resolver)"
];
const MARKET_ABI = [
  "function factory() view returns (address)",
  "function question() view returns (string)",
  "function deadline() view returns (uint256)",
  "function resolved() view returns (bool)",
  "function winningChoice() view returns (uint8)"
];
const factoryInterface = new Interface(FACTORY_ABI);

export const V2_OUTCOME_CHOICES = Object.freeze({ YES: 1, NO: 2 });

let provider;
let providerUrl;
function getConfig() {
  const rpcUrl = String(process.env.BNB_RPC_URL || "").trim();
  const factoryAddress = String(
    process.env.MARKET_FACTORY_V2_ADDRESS ||
    process.env.VITE_MARKET_FACTORY_V2_ADDRESS ||
    ""
  ).trim();
  if (!rpcUrl || !isAddress(factoryAddress)) {
    const error = new Error("Market resolution chain verification is not configured.");
    error.code = "RESOLUTION_CHAIN_NOT_CONFIGURED";
    throw error;
  }
  return { rpcUrl, factoryAddress };
}

function getProvider(rpcUrl) {
  if (!provider || providerUrl !== rpcUrl) {
    provider = new JsonRpcProvider(rpcUrl);
    providerUrl = rpcUrl;
  }
  return provider;
}

export function outcomeToWinningChoice(outcome) {
  if (outcome !== "YES" && outcome !== "NO") {
    const error = new Error("A V2 resolution outcome must be YES or NO.");
    error.status = 400;
    throw error;
  }
  return V2_OUTCOME_CHOICES[outcome];
}

export async function readVerifiedV2Market(marketAddress) {
  if (!isAddress(String(marketAddress || ""))) {
    const error = new Error("A valid market contract address is required.");
    error.status = 400;
    throw error;
  }
  const { rpcUrl, factoryAddress } = getConfig();
  const activeProvider = getProvider(rpcUrl);
  const network = await activeProvider.getNetwork();
  const expectedChainId = Number(process.env.BNB_CHAIN_ID || process.env.LEADERBOARD_CHAIN_ID || 97);
  if (!Number.isSafeInteger(expectedChainId) || Number(network.chainId) !== expectedChainId) {
    const error = new Error("Configured BNB RPC is connected to an unexpected network.");
    error.code = "RESOLUTION_CHAIN_MISMATCH";
    error.status = 503;
    throw error;
  }
  const factory = new Contract(factoryAddress, FACTORY_ABI, activeProvider);
  const market = new Contract(marketAddress, MARKET_ABI, activeProvider);
  const [factoryOwner, registeredFactory, question, deadlineRaw, resolved, winningChoice] = await Promise.all([
    factory.owner(),
    market.factory(),
    market.question(),
    market.deadline(),
    market.resolved(),
    market.winningChoice()
  ]);
  if (String(registeredFactory).toLowerCase() !== factoryAddress.toLowerCase()) {
    const error = new Error("This market is not registered with the configured V2 factory.");
    error.status = 404;
    throw error;
  }
  return {
    chainId: Number(network.chainId),
    marketAddress: String(marketAddress).toLowerCase(),
    factoryAddress: factoryAddress.toLowerCase(),
    factoryOwner: String(factoryOwner).toLowerCase(),
    question,
    deadline: new Date(Number(deadlineRaw) * 1000),
    resolved: Boolean(resolved),
    winningChoice: Number(winningChoice)
  };
}

/**
 * Verifies a user-signed Factory V2 resolution transaction after it is mined.
 * The backend never holds a signer or submits a transaction.
 */
export async function verifyFactoryResolutionTransaction({
  marketAddress,
  transactionHash,
  outcome,
  expectedFactoryOwner
}) {
  const expectedChoice = outcomeToWinningChoice(outcome);
  if (!/^0x[a-fA-F0-9]{64}$/.test(String(transactionHash || ""))) {
    const error = new Error("A valid transaction hash is required.");
    error.status = 400;
    throw error;
  }
  if (typeof expectedFactoryOwner !== "string" || !isAddress(expectedFactoryOwner)) {
    const error = new Error("The expected Factory Owner address is invalid.");
    error.status = 403;
    throw error;
  }

  const chainMarket = await readVerifiedV2Market(marketAddress);
  const { rpcUrl, factoryAddress } = getConfig();
  const activeProvider = getProvider(rpcUrl);
  const [transaction, receipt] = await Promise.all([
    activeProvider.getTransaction(transactionHash),
    activeProvider.getTransactionReceipt(transactionHash)
  ]);
  if (!transaction || !receipt) {
    const error = new Error("The resolution transaction is not yet available on the configured chain.");
    error.status = 409;
    throw error;
  }
  if (Number(receipt.status) !== 1) {
    const error = new Error("The resolution transaction failed on-chain.");
    error.status = 409;
    throw error;
  }
  const latestBlock = await activeProvider.getBlockNumber();
  const confirmations = latestBlock - Number(receipt.blockNumber) + 1;
  if (confirmations < 2) {
    const error = new Error("The resolution transaction is mined but has not yet reached the required two block confirmations.");
    error.status = 409;
    throw error;
  }
  if (String(transaction.to || "").toLowerCase() !== factoryAddress.toLowerCase()) {
    const error = new Error("The transaction was not sent to the configured V2 factory.");
    error.status = 409;
    throw error;
  }
  if (
    String(transaction.from || "").toLowerCase() !== expectedFactoryOwner.toLowerCase() ||
    String(transaction.from || "").toLowerCase() !== chainMarket.factoryOwner
  ) {
    const error = new Error("The mined transaction was not signed by the current on-chain Factory Owner.");
    error.status = 403;
    throw error;
  }

  const matchingEvents = [];
  for (const log of receipt.logs || []) {
    if (String(log.address || "").toLowerCase() !== factoryAddress.toLowerCase()) continue;
    try {
      const parsed = factoryInterface.parseLog(log);
      if (parsed?.name !== "MarketResolved") continue;
      if (String(parsed.args.marketAddress).toLowerCase() !== chainMarket.marketAddress) continue;
      matchingEvents.push({
        winningChoice: Number(parsed.args.winningChoice),
        resolver: String(parsed.args.resolver).toLowerCase()
      });
    } catch {
      // Ignore logs that are not valid events from the configured factory.
    }
  }

  const matchingEvent = matchingEvents.find(event =>
    event.winningChoice === expectedChoice &&
    event.resolver === chainMarket.factoryOwner
  );
  if (!matchingEvent || !chainMarket.resolved || chainMarket.winningChoice !== expectedChoice) {
    const error = new Error("The transaction receipt and final on-chain market state do not confirm the requested outcome.");
    error.status = 409;
    throw error;
  }

  return {
    transactionHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    confirmations,
    marketAddress: chainMarket.marketAddress,
    factoryAddress: chainMarket.factoryAddress,
    resolver: matchingEvent.resolver,
    outcome,
    winningChoice: matchingEvent.winningChoice
  };
}

export function isFactoryOwner(user, market) {
  const walletAddress = user?.walletAddress;
  const factoryOwner = market?.factoryOwner;

  // Fail closed for missing, non-string, or malformed wallet values. The
  // database schema normally guarantees these are addresses, but
  // authorization must not rely on that assumption at the route boundary.
  if (typeof walletAddress !== "string" || typeof factoryOwner !== "string") return false;
  // Address casing is not authorization data; validate the 20-byte hex shape,
  // then compare case-insensitively so valid mixed-case addresses are accepted.
  const addressPattern = /^0x[a-fA-F0-9]{40}$/;
  if (!addressPattern.test(walletAddress) || !addressPattern.test(factoryOwner)) return false;

  return walletAddress.toLowerCase() === factoryOwner.toLowerCase();
}
