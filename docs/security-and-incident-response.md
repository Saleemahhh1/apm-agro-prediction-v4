# APM V4 Security and Incident Response

**Status:** Operational policy baseline. It does not claim that every control or runbook is already implemented.

## 1. Security principles

- Least privilege for users, administrators, providers and automation.
- Server-side validation for every security-sensitive action.
- On-chain authorization is authoritative for contract actions.
- Fail closed when market data, calendar, contract identity or chain state cannot be verified.
- Preserve evidence and logs without exposing secrets or unnecessary personal information.
- Keep existing agricultural pricing, BNB pricing, authentication, wallet and contract flows isolated from experimental futures services.

## 2. Account and session incidents

If an account or session may be compromised:

1. Revoke active sessions using the supported server-side mechanism.
2. Reset credentials through the verified recovery flow.
3. Review recent account/session activity and authentication rate-limit events.
4. Preserve relevant logs with restricted access.
5. Notify affected users under the approved incident policy.
6. Do not request or store a user's password, seed phrase or private key.

## 3. Wallet and contract incidents

For a suspected wallet compromise, malicious approval or unexpected transaction:

- Stop asking the user to sign further transactions.
- Identify the exact chain, contract, transaction hash and affected wallet.
- Explain that revoking an allowance or moving assets is a user-controlled on-chain action and must be carefully verified.
- Preserve transaction receipts and contract state.
- Do not claim that a frontend rollback reverses an on-chain transaction.
- Escalate contract defects for a reviewed fix and separate deployment decision.

## 4. Market-data incidents

If FAO/FPMA, FX or another approved source is unavailable, stale, malformed or inconsistent:

- Preserve source attribution and retrieval timestamps.
- Do not fabricate or silently substitute a value.
- Mark the affected observation/market unavailable where confidence is insufficient.
- Keep the issue isolated from BNB token-price services.
- Do not let AI invent a settlement value.

For Phase 4 futures, provider or calendar failure must keep the catalog unavailable/non-tradable. No generic close, last trade, spot price, delayed quote, alternate contract month or AI estimate may replace official final settlement.

## 5. Keeper and automation incidents

A Keeper is not active merely because its outbox or preflight code exists. If later activated under separate approval:

- Keeper may pause only within its explicit scope.
- It must never resolve, resume, claim or transfer funds.
- A queued/submitted pause is not confirmed until chain reconciliation succeeds.
- Stale jobs, duplicate actions, lease expiry, RPC disagreement, reorgs and dead-letter items require reconciliation.
- Factory Owner retains resume authority.
- Compromised Keeper permissions must be revocable by the authorized owner.

## 6. Database and provider incidents

- Restrict access to MongoDB and provider credentials.
- Rotate exposed credentials and review access logs.
- Preserve evidence before destructive recovery.
- Do not automatically retry a non-idempotent transaction after an ambiguous broadcast.
- Provider outages do not create an automatic right to resolve or refund; follow the deployed contract and approved policy.

## 7. Reporting and closure

Every incident record should include: incident ID, UTC discovery time, affected service/market/chain, severity, observed evidence, user impact, containment, recovery, transaction references, root cause, corrective action, owner and closure approval.

Never place secrets, passwords, seed phrases, session cookies or raw private user data in incident reports.


## 8. Optional biometric authentication

Biometric unlock is optional. If supported, use WebAuthn/passkeys or a platform authenticator; fingerprint/face verification must occur on the user's device. APM must never collect or store biometric images or templates. Store only public-key credential material and necessary metadata. Device/browser support varies, so email/password and account recovery remain available. Device revocation and reauthentication for sensitive actions are required design gates. Biometric unlock must not bypass backend authorization, wallet ownership or on-chain permissions.

**Status:** future requirement; no passkey/WebAuthn implementation was identified in the reviewed V4 authentication files. See [Market Resolution Center and Account Security Policy](market-resolution-center-and-account-security.md).
