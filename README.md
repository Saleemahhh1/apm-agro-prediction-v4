# APM-Agro Prediction Market

**Turning Local Insights into Global Intelligence**

APM-Agro is an agriculture-focused prediction-market platform. It combines wallet-based participation, on-chain market records, agricultural commodity intelligence and an AI research assistant designed to support—not replace—human decision-making.

This repository is the **APM V4 application repository**. Its documentation describes the V4 product and its own implementation state. Older V3 audit records are retained only as historical evidence and must not be read as proof that a V3 feature, branch, deployment or test is present in V4.

## Product principles

- Agriculture is the core product domain. Agricultural market information must be grounded in attributable sources such as FAO GIEWS / FPMA and appropriately validated FX conversion.
- BNB pricing is a separate platform/token utility feed; it is not an agricultural commodity-price source.
- Market creation, staking, resolution and claims are distinct lifecycle actions governed by the deployed contract version.
- AI researches, compares evidence and recommends. It cannot approve or execute a market resolution, move user funds, claim for users, or exercise owner permissions.
- The Factory Owner is the sole platform authority for final market resolution under the current documented governance policy. A market creator does not gain resolution authority merely by creating a market.
- Participants may claim only after a valid on-chain resolution and only according to the deployed contract's claim rules.
- Existing production contracts are immutable unless an explicitly upgradeable architecture is proven. Changing source code or an ABI does not change an already deployed contract.

## Current V4 application capabilities

The current application documentation and codebase cover:

- React/Vite frontend and responsive APM user experience.
- EVM wallet connection and BNB Testnet network validation.
- Market discovery, creation, YES/NO participation, resolution controls and claims through contract integrations.
- Email registration, verification, sign-in, session lookup, sign-out and password recovery through the backend.
- MongoDB-backed account/session data.
- Agricultural commodity-price intelligence using FAO GIEWS / FPMA source data and FX provenance.
- A separate BNB/USD quote endpoint. APM market price must remain unavailable unless an independently verifiable listing/source exists.
- AI Assistant research boundaries and futures-related Phase 4 research/guardrails documented separately.

A listed capability is not automatically proof of live production readiness. See [Phase status and acceptance gates](docs/phase-status-and-acceptance.md).

## Repository layout

```text
public/                 Brand assets
src/components/         Reusable UI components
src/pages/              Application pages
src/contract/           Contract ABI JSON and ABI provenance notes
src/utils/              Wallet, contract and formatting helpers
backend/                Express API, authentication and services
docs/                   Product, governance, security and phase documentation
.env.example            Public frontend configuration template
```

## Technology

- React 18, Vite 5, Tailwind CSS 3
- ethers.js 6 and React Router 6
- Node.js / Express backend
- MongoDB
- Resend email delivery
- BNB Smart Chain Testnet configuration

## Local development

1. Use Node.js 20 or newer for the backend; use the versions declared by the repository for reproducible builds.
2. Install frontend dependencies from the repository root:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and set only public frontend configuration values.
4. Start the frontend:
   ```bash
   npm run dev
   ```
5. Build:
   ```bash
   npm run build
   ```
6. For backend setup and API routes, follow [backend/README.md](backend/README.md).

## BNB Testnet frontend configuration

The following values are the addresses currently documented in the V4 frontend configuration. They are configuration references, **not a substitute for a fresh chain, bytecode, ABI, ownership and deployment verification before any live use**.

| Variable | Documented value |
| --- | --- |
| `VITE_CHAIN_ID` | `97` |
| `VITE_NETWORK` | `BNB Testnet` |
| `VITE_MARKET_FACTORY_ADDRESS` | `0x6cf32DacF74568070F270781238e87e69Eee34d7` |
| `VITE_APM_TOKEN_ADDRESS` | `0x848eB70e8A8B38BB24310620774aa6d460B20FE8` |
| `VITE_PREDICTION_MARKET_ADDRESS` | `0x6a3956681f06d418c41030364F512be20AB4790e` |
| `VITE_LIQUIDITY_LOCKER_ADDRESS` | `0xDa18616c8c54b7Af6D7A9D5d45D8bcC91C381Cfd` |
| `VITE_VESTING_MANAGER_ADDRESS` | `0xA6D3a37d5291eD907409fc3319855B28c2D3a702` |

The frontend discovers individual market addresses from the configured factory. Do not assume that a source-level permission fix has modified a previously deployed factory. The deployed factory's actual bytecode and resolver permissions must be verified independently. See [Contract and deployment register](docs/contract-deployment-register.md).

## Frontend environment-variable safety

Every variable prefixed with `VITE_` is exposed in browser-delivered code. Only public addresses and non-sensitive public configuration belong there. Never place private keys, seed phrases, API keys, database credentials, JWT secrets, SMTP/Resend secrets or service-role credentials in a `VITE_` variable.

## Contract integration and authority

The checked-in ABI files describe the frontend's expected contract interfaces; they do not prove that an address is running that ABI. The V2 ABI provenance is recorded in [V2 ABI provenance](src/contract/V2_ABI_PROVENANCE.md).

Current documented governance:
- Only the Factory Owner may finalize a market result under the owner-only source-level policy.
- Market creators and participants cannot resolve.
- AI provides research and a recommendation only.
- A Keeper, where separately deployed and authorized, is pause-only; it cannot resume, resolve, claim, or transfer funds.
- Claims and refunds are determined by the exact deployed contract. Do not promise a general provider-outage refund unless a deployed contract explicitly implements it.

**Deployment caveat:** the V1 Factory source owner-only correction was merged into the Solidity repository, and the V4 Resolve Panel was updated to show controls only to the Factory Owner. Neither source change retroactively changes an already deployed V1 Factory. The V4 application must not represent a source fix as an on-chain migration. A separately reviewed and deployed Factory may be required.

## Authentication

The backend provides server-backed email account workflows:

- Registration with profile fields and password.
- Single-use, expiring email verification links.
- Email/password login with an HTTP-only session cookie.
- Current-session lookup and logout.
- Single-use, expiring password-reset links.
- Resend-verification and password-reset request endpoints with generic responses.
- Authentication rate limits and production-origin checks.
- MongoDB-backed user records; passwords and one-time tokens are stored as hashes.

Wallet connection is independent from email authentication. Email authentication requires a deployed backend and correctly configured environment variables. CI syntax/tests/builds do not replace live email-delivery, cookie, database, wallet or browser end-to-end checks.

## Deployment overview

### Frontend — Vercel

- Configure the public BNB Testnet values above.
- Set `VITE_API_BASE_URL` to the deployed backend origin, without a trailing slash.
- Redeploy after changing frontend environment variables.
- Never put backend secrets in frontend variables.

### Backend — Render

The backend service is configured from the `backend` directory. Typical service settings:

| Setting | Value |
| --- | --- |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check | `/api/health` |

Production configuration includes MongoDB, session/JWT security, exact allowed frontend origin, public API origin, Resend credentials and the server-side CoinMarketCap key for BNB/USD. Use Render secret fields for credentials. See [Production environment and secrets](docs/production-environment-and-secrets.md).

## Phase 4 futures boundary

Gold, Silver, Brent and WTI research is a separate, gated expansion track—not evidence that APM has enabled general non-agricultural markets. The current futures catalog must remain read-only, unavailable and non-tradable until provider rights, authenticated official calendars, exact contract mapping, expiry risk, settlement finality, refund policy, operational controls and explicit activation approval are complete. See the Phase 4 documents under [docs](docs/README.md).

## Documentation map

- [Documentation index](docs/README.md)
- [Product governance](docs/product-governance.md)
- [AI Assistant policy](docs/ai-assistant-policy.md)
- [Market lifecycle and user funds](docs/market-lifecycle-and-user-funds.md)
- [Contract and deployment register](docs/contract-deployment-register.md)
- [Production environment and secrets](docs/production-environment-and-secrets.md)
- [Security and incident response](docs/security-and-incident-response.md)
- [Phase status and acceptance gates](docs/phase-status-and-acceptance.md)
- [Backend setup](backend/README.md)
- [Public product documentation repository](https://github.com/Saleemahhh1/Apm-document)

## Live project references

- V4 frontend: https://apm-agro-prediction-v4.vercel.app/
- V4 source: https://apm-agro-prediction-v4.vercel.app/
- V4 API: https://apm-agro-api-v4-fu33.onrender.com

These links identify the currently documented V4 services; they do not by themselves prove service health or deployment freshness.

---
Documentation scope: V4 product and repository. Historical V3 references are retained only where explicitly labelled as provenance.


## Market Resolution Center and account-security roadmap

The proposed Market Resolution Center, evidence-submission window, public investigation history, owner confirmation checkbox, clickable price-to-prediction flow, real notifications and optional biometric/passkey unlock are specified in [Market Resolution Center and Account Security Policy](docs/market-resolution-center-and-account-security.md).

**Audit status: NOT IMPLEMENTED / NOT VERIFIED.** The current V4 UI still shows Notifications & Alerts as “Coming soon”; the reviewed price cards are not clickable prediction launchers; and the reviewed routes do not contain a separate Create New Prediction dashboard or a passkey/WebAuthn flow. The detailed policy records future requirements only. It does not authorize or claim implementation.
