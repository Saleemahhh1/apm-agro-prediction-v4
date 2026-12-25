# APM V4 Documentation Index

This directory is the documentation home for the V4 application repository.

## Product and governance

- [Product governance](product-governance.md) — authority boundaries for the Factory Owner, market creators, participants, AI and Keeper.
- [AI Assistant policy](ai-assistant-policy.md) — research/recommendation workflow, rejection and re-research, human approval and prohibited actions.
- [Market lifecycle and user funds](market-lifecycle-and-user-funds.md) — creation, staking, cutoff, resolution, claims and refunds.
- [Contract and deployment register](contract-deployment-register.md) — ABI/source/deployment distinctions and verification requirements.
- [Production environment and secrets](production-environment-and-secrets.md) — frontend/backend configuration and secret handling.
- [Security and incident response](security-and-incident-response.md) — account, wallet, provider, RPC, database and operational incidents.
- [Phase status and acceptance gates](phase-status-and-acceptance.md) — completed evidence, dormant foundations and outstanding launch blockers.

## Phase 4 — futures research and gated foundations

The following documents describe a restricted futures expansion track. They do not mean that futures trading is active.

- `phase4-futures-integration-boundary.md`
- `phase4-progression-audit-final.md`
- `phase4-barchart-ondemand-provider-integration.md`
- `phase4-provider-adapter-contract.md`
- `phase4-official-calendar-source-research.md`
- `phase4-official-exchange-calendar-research.md`
- `phase4-contract-month-selection-research.md`
- `phase4-settlement-reference-price-research.md`
- `phase4-settlement-lifecycle-state-machine.md`
- `phase4-generic-contract-reuse-assessment.md`
- `phase4-generic-futures-registry-foundation.md`
- `phase4-keeper-factory-safety-architecture.md`
- `phase4-keeper-foundation-verification.md`
- `phase4-keeper-safety-implementation-status.md`
- `phase4-backend-keeper-orchestration-design.md`
- `phase4-backend-keeper-outbox-status.md`
- `phase4-solidity-keeper-readiness-audit.md`
- `phase4-trust-boundary-activation-gate-audit.md`

## Historical audit register

- `phase5-security-audit-register.md` is retained as historical audit evidence from the V3 project lineage. It is not, by itself, proof that every listed change or test exists in V4.

## Contract ABI provenance

- [V2 ABI provenance](../src/contract/V2_ABI_PROVENANCE.md)

## Reading rules

1. Prefer the current V4 README and the governance/status documents for current product policy.
2. Treat dated audit reports as snapshots, not as an automatically current status.
3. Distinguish implemented code, tests, mocked verification, live integration and production activation.
4. A CI pass does not prove provider licensing, live-chain identity, production database readiness or real-world service health.
5. A source-code correction does not alter an already deployed immutable contract.
6. If an old report conflicts with the current owner-approved policy, the current policy governs; retain the old report as historical evidence and record the supersession explicitly.

- [Market Resolution Center and Account Security Policy](market-resolution-center-and-account-security.md) — evidence deadline, AI research/re-review, owner-only final resolution, clickable price-to-prediction proposal, notifications and optional biometric authentication. These are audited policy requirements, not proof of implementation.
