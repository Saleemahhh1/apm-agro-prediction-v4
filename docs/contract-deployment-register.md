# APM V4 Contract and Deployment Register

**Status:** Documentation register and verification checklist. Values below are references from the V4 README, not a fresh on-chain verification.

## 1. Network configuration

- Intended frontend network: BNB Smart Chain Testnet.
- Chain ID: `97`.
- Frontend variables documented in the root README:
  - `VITE_MARKET_FACTORY_ADDRESS`
  - `VITE_APM_TOKEN_ADDRESS`
  - `VITE_PREDICTION_MARKET_ADDRESS`
  - `VITE_LIQUIDITY_LOCKER_ADDRESS`
  - `VITE_VESTING_MANAGER_ADDRESS`

The exact configured addresses are listed in the root README. Do not copy an address from an old document into a deployment or transaction without independently checking the intended chain.

## 2. Required register for every deployed contract

Before describing a contract as active or production-ready, record:

| Field | Required evidence |
| --- | --- |
| Contract role/name | Exact Solidity contract name |
| Repository | Authoritative Solidity repository |
| Source commit | Immutable commit SHA |
| Compiler/build settings | Solidity version, optimizer, runs, EVM target |
| Artifact provenance | Artifact/build-info identity and digest |
| ABI provenance | ABI file path and source artifact |
| Network | Chain name and chain ID |
| Deployed address | Exact checksum address |
| Deployment transaction | Transaction hash and receipt |
| Runtime bytecode | On-chain code hash and comparison result |
| Owner | Current on-chain owner |
| Factory binding | Factory/market relationship where applicable |
| Verification date | UTC timestamp and reviewer |

## 3. Source, ABI and deployment are different things

- Solidity source describes what would be compiled.
- An ABI describes callable interfaces and event shapes.
- A build artifact ties compiled output to a source/build configuration.
- A deployed address points to bytecode on a particular chain.
- A frontend ABI or environment variable does not prove that deployed bytecode matches it.

The V2 frontend ABI provenance is recorded in `src/contract/V2_ABI_PROVENANCE.md`. That document records a source commit and artifact metadata; it does not establish that a V2 Factory is deployed at the configured V1-era address.

## 4. Owner-only resolution correction

The V1 Solidity source correction restricting `MarketFactory.resolveMarket` to the Factory Owner was merged to the Solidity repository's main branch (merge commit `db3e243cf7a4a4f1c9bee03becd1274b8d8debf2`). The V4 frontend Resolve Panel was also corrected to display controls only when the connected account matches the Factory Owner (V4 merge commit `b4c12aebf6bc393f4f8848aae1d8153f983cd861`).

**Critical limitation:** neither source change rewrites an already deployed immutable Factory. The currently configured Factory address must be inspected on BNB Testnet to establish which bytecode and resolver rules it actually runs. Until then, do not claim that the configured deployment enforces the new owner-only rule.

## 5. New Factory decision gate

A new Factory deployment may be needed to enforce owner-only resolution and any approved Keeper/pause/futures requirements. The selection must follow a full Solidity audit of market creation, staking, fees, payout accounting, rounding, claims, refunds, pause/resume, ownership and contract size. The owner will perform any eventual deployment personally; documentation work does not authorize a deployment or transaction.

## 6. Verification checklist

- [ ] Confirm chain ID from a trusted RPC.
- [ ] Confirm non-empty bytecode at each configured address.
- [ ] Compare runtime bytecode with the reviewed artifact, accounting for compiler immutables/libraries correctly.
- [ ] Verify owner and Factory configuration on-chain.
- [ ] Verify each market's factory binding, token, treasury, deadline, fee and creator.
- [ ] Verify deployed ABI compatibility with the frontend ABI.
- [ ] Confirm transaction receipts and canonical confirmation policy.
- [ ] Record exact verification evidence and timestamp.
- [ ] Keep old deployments and addresses preserved; do not overwrite or silently repoint them.
