# APM V4 Market Lifecycle and User Funds

**Status:** Product-level lifecycle reference. Exact behavior is determined by the deployed Factory and PredictionMarket version.

## 1. Creation

- A market must have a clear question, mutually exclusive outcome definitions and a valid deadline.
- The factory address, chain ID, market address, creator, token, fee parameters and creation transaction must be attributable.
- Do not claim that optional descriptions or metadata are stored on-chain unless the ABI/contract actually persists them.
- Any agriculture reference data must have source, geography, currency, unit and observation-time provenance.

## 2. Participation and staking

- Participants connect the supported wallet on the expected network.
- The application reads the market's actual on-chain state and deadline.
- The participant selects an allowed outcome and stakes only within the contract's rules.
- A pause or expired deadline must block new staking where the deployed contract enforces it.
- Frontend disabling alone cannot prevent direct contract calls.

## 3. Closing and resolution

- New staking closes according to the immutable on-chain deadline and any separately verified pause mechanism.
- AI may research and recommend; it does not decide or execute the result.
- Factory Owner reviews the evidence and is the only intended final resolver under current governance.
- Resolution must be a successful authorized on-chain transaction.
- The application must verify the receipt and read back the resolved state before showing the market as resolved.

## 4. Claims

- Participants claim themselves after resolution, subject to the deployed contract's claim rules.
- A position must belong to the claiming wallet and must not already have been claimed.
- Winning-position payout calculations, fee deductions, rounding and claim state are contract-defined.
- A UI message or backend record is not proof that funds were transferred; verify the on-chain transaction and resulting state.

## 5. Refunds and unavailable references

Do not promise a general refund for provider outage, disputed evidence, cancelled markets or settlement unavailability unless the deployed contract contains an explicit, tested mechanism for that case.

The reviewed generic contract refund path described in the Phase 5 audit is limited to its no-winning-position condition. That is not a general cancellation or oracle-failure refund facility. A new refund/cancellation policy requires a contract design, accounting review, tests and explicit owner approval.

## 6. Pause and Keeper

The Keeper architecture is designed for least privilege: an authorized Keeper can pause only within its granted scope; it cannot resume, resolve or move funds. Factory Owner controls resume. Claims/refunds for already valid positions must remain available during a pause.

A pause request that is merely queued or submitted is not a confirmed on-chain pause. The application must not represent it as paused until the receipt, canonical block/confirmation policy, expected event and on-chain paused state have been reconciled.

## 7. No silent mutation

Do not silently change a market's question, outcome definitions, token, contract, deadline, fee, settlement reference or contract month after creation. Corrections and disputes require an explicit, auditable policy and must not rewrite historical evidence.


## 8. Evidence submission and resolution-center policy

The proposed Market Resolution Center allows evidence submissions only before the market's published evidence-submission deadline. The deadline and timezone must be disclosed before submissions open; no new submissions are accepted after it. User submissions are evidence for review, not votes, do not trigger AI investigation and do not grant resolution permission. The Factory Owner alone decides and submits the final on-chain resolution. If an AI recommendation is rejected, further research creates a new dossier version while prior evidence and rejection reasons remain auditable. After verified final resolution, no further arguments, opinions or evidence submissions are accepted under the current product decision.

This is a policy requirement for future work, not a claim of current implementation. See [Market Resolution Center and Account Security Policy](market-resolution-center-and-account-security.md).
