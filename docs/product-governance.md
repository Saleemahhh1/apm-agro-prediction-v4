# APM V4 Product and Governance Policy

**Status:** Current product-policy reference. Contract enforcement must be checked against the exact deployed version.

## 1. Product purpose

APM-Agro is an agriculture-focused prediction-market platform intended to turn local agricultural knowledge and reliable public data into useful forecasting intelligence. The core product domain is agriculture: crop and commodity outcomes, agricultural supply conditions, weather-related agricultural outcomes and other explicitly approved agricultural questions.

Agricultural reference data must have attributable source and retrieval provenance. FAO GIEWS / FPMA is the preferred commodity-price source where it supplies the required observation; FX conversion must preserve the source currency, target currency, rate source and timestamps. BNB token pricing is a separate platform utility and must never be presented as an agricultural commodity price. Do not invent or silently substitute prices.

Any non-agricultural futures work documented in Phase 4 is a separate restricted research/expansion track. It is not permission to turn the core product into a generic crypto or unrestricted financial market.

## 2. Roles and authority

### Factory Owner / authorized platform administrator

- Sole authority to approve and finalize a market outcome under the current owner-approved policy.
- Reviews the AI research dossier and the supporting evidence before making a decision.
- May reject an AI recommendation and request further research.
- Must use the authorized on-chain Factory Owner account for resolution.
- Must not treat an AI output, backend status or frontend visibility as a substitute for an on-chain authorization check.

### Market creator

- May create a market only through the currently approved creation flow.
- May provide context and evidence to support research.
- Does not acquire resolution authority by creating the market.
- Cannot override Factory Owner approval or settle a market directly.

### Participants

- Select an outcome and stake according to the deployed contract and market rules.
- Cannot resolve, pause/resume through privileged roles, or alter market terms.
- May claim only after a valid on-chain resolution and only when the contract's claim conditions are met.

### AI Assistant

- Researches the market question and source material.
- Compares evidence, explains uncertainty and provides a recommendation with provenance.
- Cannot approve or execute resolution, submit a blockchain transaction, move user funds, claim rewards, alter contract settings or change account permissions.
- Must distinguish verified facts, estimates, missing data and uncertainty.

### Keeper (only if separately authorized and deployed)

- Pause-only within its explicitly authorized market scope.
- Cannot resume, resolve, claim, withdraw, transfer funds or change immutable market metadata.
- Factory Owner alone controls resume under the keeper design.
- A dormant keeper code foundation is not an active Keeper service.

## 3. Resolution approval sequence

1. The market reaches its defined cutoff/deadline.
2. The AI/research workflow gathers permitted source evidence and produces a recommendation.
3. The system presents source attribution, timestamps, methodology, conflicting evidence and uncertainty.
4. The Factory Owner reviews the dossier.
5. If rejected, no outcome is applied. The case returns for additional research and a new recommendation.
6. Only after explicit Factory Owner approval may the authorized owner wallet submit the resolution transaction.
7. The application verifies the transaction receipt and reads the final on-chain market state.
8. Participants claim directly under the deployed contract's claim rules.

No AI-only, automatic or keeper-driven resolution is permitted.

## 4. Contract-enforcement caveat

This policy is the product's intended authority model. A frontend check only hides or shows controls; it is not a security boundary. The contract must enforce owner-only resolution. A source fix affects future deployments or an explicitly upgradeable proxy implementation; it does not rewrite an already deployed immutable Factory.

The V1 Factory owner-only source correction and V4 Factory Owner-only Resolve Panel update are recorded in the project history. The deployed Factory address, bytecode, owner and resolver behavior still require independent chain verification before the policy can be claimed as enforced on that deployment.

## 5. Change control

Changes to authority, refund rights, fees, market deadlines, token economics or deployment addresses require a documented decision, contract compatibility review and regression evidence. No policy document alone can change contract behavior.


## 6. Evidence submissions and public review

The proposed Market Resolution Center is a public evidence/review surface. Participants may submit supporting evidence before the market's published evidence-submission deadline. This is not voting and does not grant users authority to trigger AI research or resolve a market. The exact deadline-setting rule must be published for each market before submissions open. New submissions close at that deadline.

The public may inspect source evidence, AI reasoning, status changes, rejection reasons and version history. If the Factory Owner rejects an AI suggestion, the case returns for further AI research; the prior dossier remains preserved and the next suggestion is a new version.

Only the Factory Owner may make the final decision and submit the authorized on-chain resolution. The proposed owner confirmation checkbox reads: “I confirm that the final market outcome has been verified against the published resolution criteria and supporting evidence.” The checkbox does not replace on-chain authorization. After verified final resolution, the current product decision closes the process: no further arguments, opinions, evidence submissions or votes are accepted. No appeal/reopening mechanism is approved.

These requirements are documented for audit and future design. They are not a claim that the Market Resolution Center or evidence-submission feature is implemented.
