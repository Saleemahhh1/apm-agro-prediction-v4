# APM V4 Phase Status and Acceptance Gates

**Status snapshot:** Documentation consolidation based on the V4 main-branch Markdown records and the previously recorded verified merge/CI evidence. This is not a fresh runtime, chain or provider test.

## 1. V4 repository identity

- Application repository: `Saleemahhh1/apm-agro-prediction-v4`.
- This repository is the V4 application source of truth.
- V3 reports may be retained for historical provenance, but must not be represented as V4 branch, code, deployment or CI evidence.
- V3 main is not the V4 source baseline.

## 2. Verified source-level governance corrections

### Solidity V1 source

- Owner-only resolution correction merged to the Solidity repository main.
- Merge commit: `db3e243cf7a4a4f1c9bee03becd1274b8d8debf2`.
- Regression tests were included for creator/participant rejection and Factory Owner authorization.
- Recorded Hardhat CI run: `48963088079`, successful.
- This is source/CI evidence only. It does not update an already deployed immutable V1 Factory.

### V4 frontend

- Resolve Panel now checks the Factory Owner address, not the market creator.
- V4 merge commit: `b4c12aebf6bc393f4f8848aae1d8153f983cd861`.
- Recorded APM CI run: `48963094984`, successful.
- Separate frontend build run: `48963095443`, successful.
- The PR changed only `src/pages/MarketDetails.jsx`.
- This UI check is not a substitute for on-chain authorization.

## 3. Existing application scope

The V4 README documents wallet connection, BNB Testnet, markets, claims, account authentication, agricultural data and BNB pricing. The actual production readiness of each integration must be assessed separately; README presence is not runtime proof.

## 4. Phase 4 — futures track

**Current disposition: NOT APPROVED FOR LIVE TRADING OR PROVIDER ACTIVATION.**

Code-level foundations and research documented:
- Barchart on-demand quote adapter code is documented as implemented, but live account entitlement and contractual rights are not verified.
- Exact contract identity and no-automatic-rollover requirements are documented.
- Official exchange-calendar trust gate intentionally fails closed until an authenticated adapter is available.
- Futures registry and evidence persistence have code/test foundations, but evidence files/retention and production operations remain open.
- Keeper outbox/preflight/reconciliation foundations are dormant and do not run a signer/worker.
- The catalog must remain read-only, unavailable and non-tradable.

Outstanding hard gates include:
1. Barchart account/API entitlement and written data rights for intended display/reference/market use.
2. Authenticated official CME/ICE contract master and product calendar feed.
3. Exact provider symbol/month mapping for each frozen contract.
4. Owner-approved expiry-risk buffer or equivalent evidence-based control.
5. Official daily settlement field, finality/correction semantics and publication SLA.
6. Dispute, unavailable-reference and refund policy compatible with the deployed contract.
7. Evidence package storage, access controls, retention and digest recomputation.
8. Production MongoDB index/migration and trusted clock/concurrency policy.
9. Signer/KMS design, worker lifecycle, transaction broadcast recovery, monitoring, alerting and runbooks if Keeper automation is ever approved.
10. Live-chain bytecode/address/owner verification and contract compatibility.
11. Separate explicit approval before provider activation, market creation, signer/worker, migration or deployment.

## 5. AI Assistant

The intended workflow is AI research → recommendation → Factory Owner review → if rejected, further AI research → new recommendation → explicit owner-authorized on-chain resolution. AI cannot resolve or submit transactions. Production provider configuration and complete review/research-again UI/API behavior must be independently verified.

## 6. Production readiness checklist

- [ ] Current V4 branch and commit recorded.
- [ ] CI passes for the exact candidate commit.
- [ ] Frontend production build and mobile/desktop smoke tests pass.
- [ ] Backend health, database connectivity, backups and restore are verified.
- [ ] Email verification, login, cookies, logout and password reset are tested on deployed origins.
- [ ] Wallet/network/contract address/bytecode/ABI/owner checks are complete.
- [ ] Market creation, staking, resolution and claims are tested on the intended chain with test wallets.
- [ ] Factory Owner-only resolution is enforced by the actual deployed Factory, not only by UI/source.
- [ ] AI recommendation/rejection/re-research/approval workflow is verified.
- [ ] FAO/FPMA + FX source provenance and failure behavior are verified.
- [ ] Secrets and provider credentials are stored only in the backend secret manager.
- [ ] Monitoring, incident response, rollback and user support are ready.
- [ ] Any Phase 4 futures-specific gates are closed before futures is enabled.
- [ ] Separate owner approval exists for production deployment or on-chain action.

## 7. Status vocabulary

- **Designed:** documented architecture/policy only.
- **Implemented:** code exists in a named branch/commit.
- **Unit-tested:** isolated tests passed.
- **CI-verified:** named CI run passed for a specific commit.
- **Integration-tested:** tested across actual dependent services (state the environment).
- **Live-verified:** verified against the actual deployed service/chain.
- **Production-ready:** all required security, legal, operational, integration and owner gates are closed.

Do not collapse these statuses into a single word such as “complete”.


## 8. Phase 4 licensing decision update — Barchart / CME (2026-12-14)

The APM owner supplied a written response from Barchart stating that Barchart does not believe it can support APM's proposed use case because CME has not been allowing its data to be used to create competing products, especially predictions. Barchart recommended that APM contact CME directly.

Evidence limitation: this is Barchart's statement, not a direct written decision from CME. The scope of CME's restrictions and any possible permitted/licensable use must be clarified directly with CME and recorded in writing. See [Phase 4 Barchart/CME licensing decision](phase4-barchart-cme-licensing-decision.md).

**Updated gate:** Barchart/CME data for the proposed APM prediction-market use case is on hold and must not be configured, queried, displayed, used in AI context, used for eligibility, or used for settlement until the relevant rights are explicitly confirmed in writing. A paid subscription, trial key, API entitlement, or successful API response does not itself grant those rights.

The Phase 4 futures catalog remains read-only, unavailable and non-tradable. This licensing hold does not change the separate FAO GIEWS / FPMA agricultural-price intelligence path or prove that every Phase 4 engineering foundation is invalid. Any alternative provider requires its own independent rights and technical verification. No provider activation, market activation, merge or deployment is authorized by this documentation update.
