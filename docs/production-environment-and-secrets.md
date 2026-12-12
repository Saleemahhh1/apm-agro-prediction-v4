# APM V4 Production Environment and Secrets

This document defines configuration boundaries. It does not reveal secret values and must never contain live credentials.

## 1. Frontend — Vercel

Public configuration may include:

- `VITE_CHAIN_ID`
- `VITE_NETWORK`
- `VITE_MARKET_FACTORY_ADDRESS`
- `VITE_APM_TOKEN_ADDRESS`
- `VITE_PREDICTION_MARKET_ADDRESS`
- `VITE_LIQUIDITY_LOCKER_ADDRESS`
- `VITE_VESTING_MANAGER_ADDRESS`
- `VITE_API_BASE_URL`

All `VITE_` values are browser-visible after build. Never place private keys, seed phrases, API secrets, MongoDB URIs, JWT secrets, SMTP credentials or signing keys in frontend variables.

## 2. Backend — Render

The V4 backend is documented at `https://apm-agro-api-bvln.onrender.com`; the frontend is documented at `https://apm-agro-prediction.vercel.app`.

Backend environment configuration includes, as applicable to the deployed code:

- `NODE_ENV=production`
- `MONGODB_URI`
- `JWT_SECRET`
- `CLIENT_URL` — exact HTTPS frontend origin; current Vercel origin has no trailing slash.
- `API_PUBLIC_URL` — exact HTTPS backend origin.
- `RESEND_API_KEY`
- `EMAIL_FROM` — sender on a domain verified with Resend.
- `CMC_API_KEY` — server-side BNB/USD quote integration.
- `COOKIE_NAME` — optional session-cookie name.
- `BARCHART_ONDEMAND_API_KEY` and `BARCHART_FUTURES_CONTRACTS_JSON` only after the separate provider entitlement and legal gates are closed. Their presence does not by itself enable futures.

Use the hosting provider's secret fields for all credentials. Never commit values to Git.

## 3. Origin and cookie controls

- `CLIENT_URL` must match the exact allowed frontend origin; avoid accidental trailing-slash mismatches.
- `API_PUBLIC_URL` must be the actual HTTPS API origin.
- Verify secure cookie, SameSite, domain and credentialed CORS behavior against the actual deployment.
- Do not weaken CORS or cookie security to bypass a configuration error.

## 4. Database and network controls

- Restrict MongoDB Atlas network access to the necessary outbound addresses and reviewed ingress policy.
- Keep database credentials private and rotate credentials that were exposed.
- Verify replica-set behavior, indexes, backups, restore procedures and session revocation.
- A successful connection check is not a complete backup/recovery test.

## 5. Key management

- Never store a wallet seed phrase or private key in the frontend, repository, logs, ordinary environment variable or chat.
- If future transaction automation is approved, require a separately reviewed KMS/HSM custody model, signer isolation, transaction policy, nonce/replay protection, revocation and incident procedures.
- No Keeper signer or automated transaction sender is authorized by this documentation.

## 6. Change procedure

For each environment change: record the variable name, environment, purpose, owner, date, rotation/expiry policy and verification result. Do not copy secret values into Markdown. Require explicit approval before production configuration changes or redeployment.
