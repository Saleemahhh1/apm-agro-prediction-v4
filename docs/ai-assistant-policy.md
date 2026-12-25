# APM V4 AI Assistant Policy

**Status:** Product and safety requirements. Do not interpret this document as proof that a production AI provider is configured or that every workflow is implemented.

## 1. Purpose

The AI Assistant supports agricultural market research and participant understanding. It may collect and summarize relevant public information, compare evidence, explain uncertainty and prepare a recommendation for the Factory Owner.

It is an advisory research component—not a market authority, oracle signer, wallet operator or autonomous settlement agent.

## 2. Required research dossier

For each market question, the assistant should produce, where available:

- Exact market question and frozen outcome definitions.
- Relevant source names and source URLs/identifiers.
- Source publication time, retrieval time, observation date and timezone.
- Source currency, unit, geography and methodology.
- FX conversion source/rate/timestamp where conversion is needed.
- Relevant historical context and comparison period.
- Conflicting observations, missing information and known limitations.
- Clear separation of verified facts, calculations, assumptions and AI interpretation.
- A recommendation with confidence/uncertainty explanation and reasons.

The assistant must not manufacture a source, quote, price, country, region, contract month, timestamp or confidence value. If reliable evidence is unavailable, it must say so and recommend that the market remain unresolved or unavailable.

## 3. Mandatory approval workflow

1. AI investigates and submits a recommendation with supporting evidence.
2. Factory Owner/Admin reviews the recommendation and evidence.
3. If the recommendation is rejected, the system must not apply the outcome. The case returns to research for a new recommendation.
4. The next recommendation must be a new reviewable dossier, preserving prior decisions and evidence history.
5. Only after explicit owner approval may the authorized Factory Owner wallet submit the on-chain resolution.
6. The application verifies transaction success and reads back the on-chain result.

An approval record should identify the reviewer, decision, timestamp, market, evidence version/digest and resulting transaction hash. A rejected recommendation must never trigger an automatic fallback resolution.

## 4. Prohibited AI actions

The AI Assistant must never:

- Resolve or finalize a market.
- Submit, sign, queue or broadcast a blockchain transaction.
- Choose a winning outcome on-chain.
- Claim rewards or transfer/withdraw user funds.
- Change market deadlines, fees, treasury, ownership or permissions.
- Grant/revoke Keeper authorization or resume a paused market.
- Modify user accounts, authentication settings or wallet permissions.
- Treat an unverified provider quote, stale cache or generated estimate as official settlement.

## 5. User-facing communication

The assistant should explain that its output is research, not a guarantee. It must disclose when data is missing, delayed, conflicting or outside the supported source scope. It must not imply that a market has been resolved until the chain state confirms it.

Hausa may be offered as a user-facing language option where implemented, but translations must preserve the exact market terms, units, source meaning and uncertainty.

## 6. Data and privacy

Only send data to an AI provider under an approved data-processing and licensing arrangement. Do not include private keys, seed phrases, passwords, session cookies, API secrets or unnecessary personal data in prompts or logs. Preserve source licensing and attribution requirements.

## 7. Implementation status

The backend contains AI Assistant policy/service work, but the existence of a service file or tests does not establish that a production model provider, credentials, safety evaluation, monitoring or owner-review UI is configured. Verify provider configuration and the complete rejection/re-research/approval workflow before describing the assistant as production-ready.


## 8. Multi-provider evidence comparison and participant submissions

For each market, AI should examine all relevant, available and legally permitted sources that can support the published resolution criteria. It must preserve provider identity, observation/publication/retrieval dates, geography, currency, unit, frequency and methodology. It must distinguish observed market prices from monthly benchmarks, modelled estimates, forecasts and narrative market reports. FAO GIEWS/FPMA, World Bank Pink Sheet, World Bank RTFP, FEWS NET and WFP are not interchangeable; only use a source when its coverage and methodology fit the specific market. Never present monthly benchmark or modelled data as a daily official settlement. Show provider disagreement rather than hiding it. AMIS remains excluded until written permission is received.

Participants may submit evidence before the published evidence-submission deadline. Submissions are inputs for the Factory Owner's review, not votes and not instructions that automatically trigger another AI run. If the owner rejects a suggestion and requests further research, create a new dossier version and preserve the prior evidence, recommendation and rejection reason. No new evidence submissions are accepted after the published deadline; no further arguments or opinions are accepted after final resolution under the current product decision.

This section specifies policy requirements only; it does not establish that multi-provider orchestration or participant evidence submission is implemented.
