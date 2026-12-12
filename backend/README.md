# APM-Agro V4 API

Node.js, Express and MongoDB backend for the APM-Agro V4 application.

This README documents backend setup and the current API boundary. It does not authorize provider activation, a Keeper worker, contract transactions or production configuration changes.

## Local setup

1. Use Node.js 20 or newer.
2. From this directory run:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env`.
4. Configure the required local MongoDB connection, session/JWT secret, exact frontend origin, public API origin and email-provider settings.
5. Verify the sending domain with Resend and use an address from that verified domain for `EMAIL_FROM`.
6. Run:
   ```bash
   npm run dev
   ```

Never commit `.env`, database credentials, JWT secrets, email API keys, provider API keys, RPC credentials or signing keys. Do not expose server secrets through frontend `VITE_` variables. Restrict MongoDB network access; do not use `0.0.0.0/0` for production unless a separately reviewed network policy explicitly requires it.

## Authentication endpoints

- `GET /api/health`
- `POST /api/auth/register`
- `GET /api/auth/verify-email?token=...`
- `POST /api/auth/login`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `GET /api/auth/me`
- `POST /api/auth/logout`

Registration requires email confirmation before login. Verification and reset tokens are random, single-use, stored as SHA-256 hashes and expire. Passwords are hashed with bcrypt. Authentication uses an HTTP-only cookie rather than localStorage.

The exact accepted request fields and validation rules are defined by the backend route implementation; this README is a high-level guide, not an API schema.

## Other service boundaries

- Agricultural commodity intelligence uses the FAO GIEWS / FPMA data path and FX provenance. It must remain separate from BNB token pricing.
- The BNB/USD quote endpoint uses a server-side CoinMarketCap integration. An APM market price must not be fabricated when no independently verifiable listing/source is available.
- Futures-related provider/calendar/registry/keeper work is gated and must not be assumed to be live merely because supporting modules or tests exist.
- AI Assistant output is advisory. It cannot sign transactions, resolve markets, claim rewards, move funds or alter owner permissions.

## Production environment

Set the backend variables in the hosting provider's secret/environment settings. `API_PUBLIC_URL` must be the public API origin and `CLIENT_URL` must exactly match the allowed frontend origin (no trailing slash unless the implementation explicitly normalizes it). Production must use HTTPS origins and `NODE_ENV=production`.

See [Production environment and secrets](../docs/production-environment-and-secrets.md) and [Security and incident response](../docs/security-incident-response.md) for operational controls.

## Verification

A successful syntax check, unit test or CI build is evidence of code-level checks only. Before launch, separately verify database connectivity, email delivery, cookie/session behavior, password recovery, CORS/origin restrictions, wallet flows and contract/network identity against the intended deployment.

No production credentials or secret values belong in this file.
