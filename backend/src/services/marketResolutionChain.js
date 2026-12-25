import { Contract, JsonRpcProvider, isAddress } from "ethers";

const FACTORY_ABI = [
  "function owner() view returns (address)"
];
const MARKET_ABI = [
  "function factory() view returns (address)",
  "function question() view returns (string)",
  "function deadline() view returns (uint256)",
  "function resolved() view returns (bool)"
];

let provider;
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

export async function readVerifiedV2Market(marketAddress) {
  if (!isAddress(String(marketAddress || ""))) {
    const error = new Error("A valid market contract address is required.");
    error.status = 400;
    throw error;
  }
  const { rpcUrl, factoryAddress } = getConfig();
  if (!provider) provider = new JsonRpcProvider(rpcUrl);
  const network = await provider.getNetwork();
  const expectedChainId = Number(process.env.BNB_CHAIN_ID || process.env.LEADERBOARD_CHAIN_ID || 97);
  if (!Number.isSafeInteger(expectedChainId) || Number(network.chainId) !== expectedChainId) {
    const error = new Error("Configured BNB RPC is connected to an unexpected network.");
    error.code = "RESOLUTION_CHAIN_MISMATCH";
    error.status = 503;
    throw error;
  }
  const factory = new Contract(factoryAddress, FACTORY_ABI, provider);
  const market = new Contract(marketAddress, MARKET_ABI, provider);
  const [factoryOwner, registeredFactory, question, deadlineRaw, resolved] = await Promise.all([
    factory.owner(),
    market.factory(),
    market.question(),
    market.deadline(),
    market.resolved()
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
    resolved: Boolean(resolved)
  };
}

export function isFactoryOwner(user, market) {
  const walletAddress = user?.walletAddress;
  const factoryOwner = market?.factoryOwner;

  // Fail closed for missing, non-string, or malformed wallet values. The
  // database schema normally guarantees these are addresses, but authorization
  // must not rely on that assumption at the route boundary.
  if (typeof walletAddress !== "string" || typeof factoryOwner !== "string") return false;
  if (!isAddress(walletAddress) || !isAddress(factoryOwner)) return false;

  return walletAddress.toLowerCase() === factoryOwner.toLowerCase();
}
