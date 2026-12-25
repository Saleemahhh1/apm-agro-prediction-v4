# APM Market Resolution Center and Account Security Policy

**Document status:** Product-policy specification for audit and documentation only.  
**Decision record date:** 2026-12-25.  
**Implementation status:** NOT IMPLEMENTED / NOT VERIFIED. This document does not claim that any feature below is currently available in the V4 application.

## 1. Purpose and governing principles

APM separates research, public evidence contribution, review and final on-chain resolution. AI is an evidence-research assistant only. The Factory Owner remains the sole final decision-maker under the current owner-approved policy. A market creator, participant or AI system does not gain resolution authority.

The following requirements record product decisions for future audit and design. They do not authorize code, database, contract, deployment or production changes.

## 2. Market Resolution Center

The proposed **Market Resolution Center** is a separate dashboard entry in the Market Live Circle, alongside the existing market-status views (including All Open and Closed). It is intended to provide a public, auditable view of each market's evidence and review progress.

### Public participant capabilities

Before the published evidence-submission deadline, an authenticated participant may submit relevant evidence, source links and an explanation for the Factory Owner to consider. This is an evidence-submission facility only.

Participants must not be able to:
- Vote on the winning outcome or create a community poll.
- Resolve, approve or execute a market outcome.
- Trigger or control an AI investigation.
- Change the market question, outcomes, deadline or resolution rules.

Users should be able to read the evidence dossier, source references, AI reasoning, status changes and review history. Evidence submissions must be clearly identified as user-submitted and must not be represented as independently verified facts merely because they were submitted.

### Evidence-submission deadline

**Decision: evidence submissions close before final resolution.**

- Each market must publish a clear evidence-submission closing time and timezone before submissions are accepted.
- The deadline must occur before the Factory Owner's final resolution action.
- New evidence submissions are rejected after that deadline.
- The exact duration or calendar rule for setting each market's deadline remains to be specified in the market rules; it must not be silently invented by the interface.
- After final resolution, the user-facing process is closed: no new arguments, opinions, evidence submissions or votes are accepted under the current product decision.

### AI research and evidence quality

The AI Assistant must examine all relevant, available and legally permitted sources for the specific market—not simply select one provider by default. It must compare only evidence that is appropriate to the market's published resolution criteria.

For every source, the dossier should preserve, where available:
- Provider and exact source/reference.
- Commodity, grade, geography and market coverage.
- Observation date, publication time, retrieval time and timezone.
- Currency, unit and periodicity/frequency.
- Methodology and whether the value is an observed market price, an international benchmark, a modelled estimate, a forecast or a narrative report.
- Source licensing/usage constraints, limitations and known conflicts.

Providers are not interchangeable. For example, FAO GIEWS/FPMA market observations, World Bank Pink Sheet monthly international benchmark series, World Bank RTFP market-level monthly estimates, and FEWS NET or WFP market-monitoring information can have different coverage, frequency and methodology. The AI must not combine incompatible observations or present a monthly benchmark/modelled estimate as a daily official settlement. If sources disagree, show the disagreement and explain it; do not hide it or fabricate a consensus.

Only sources approved for the intended APM use may be accessed, stored, displayed or used in resolution. AMIS must remain excluded unless written permission is received.

### Review lifecycle and history

The intended public status sequence is:
1. Investigation in Progress.
2. AI Suggestion Submitted.
3. Under Review.
4. Further Investigation Required (when the Factory Owner rejects the suggestion).
5. New AI Investigation in Progress.
6. AI Suggestion Resubmitted.
7. Under Review.
8. Final Resolution.

A rejection must not resolve the market. It sends the case back for further research. Each investigation must create a new evidence/recommendation version. Previous evidence, recommendations, rejection reasons, timestamps and status transitions must remain visible in an auditable history and must never be silently overwritten.

### Factory Owner final action

Only the authorized Factory Owner may approve and submit the final resolution transaction. The proposed owner confirmation checkbox text is:

> I confirm that the final market outcome has been verified against the published resolution criteria and supporting evidence.

The checkbox must be explicitly selected before the Resolve Market action is enabled. This is an additional confirmation step, not a substitute for contract-level owner authorization, transaction verification or a correct deployed Factory.

After a successful transaction, the application must verify the receipt and read back the final on-chain state before displaying Final Resolution. Under the current product decision, the resolution process then closes and no further arguments, opinions, evidence submissions or votes are accepted. No post-resolution appeal or reopening process has been approved.

## 3. Clickable commodity prices and prediction creation

The proposed behavior is that each eligible price observation in **Current Commodity Price** and **Global Commodity Benchmark** can be selected to open a separate **Create New Prediction** dashboard.

- The new dashboard should preserve the existing APM prediction-dashboard visual design, colors and interaction patterns.
- The selected observation may prefill context such as commodity, source, market/geography, observation date, currency and unit.
- The user must review and confirm the exact prediction question, outcomes, deadline and resolution criteria.
- Selecting a price must not automatically create a market, place a stake or submit a blockchain transaction.
- Source metadata must remain visible so users do not confuse a local observation with an international benchmark or a modelled estimate.

**Current audit finding:** the reviewed V4 price components render price observations as cards/text, and the reviewed routes do not show a separate Create New Prediction dashboard. This behavior is therefore a future requirement, not a current capability.

## 4. Notifications and Alerts

**Current audit finding:** the V4 Notifications & Alerts panel displays “Coming soon”; a notification service was not found in the reviewed backend route list.

Future notifications must be generated from real, authorized application or verified on-chain events. Potential event categories include market creation, market closing soon, market closure, AI recommendation submission, owner review, further investigation, final resolution, eligible claim/settlement events and account-security events.

A real implementation must define event provenance, delivery, deduplication, read/unread state, user preferences, authorization, retry/failure handling and retention. It must not show fabricated sample alerts or claim that a transaction succeeded before the chain confirms it.

## 5. Optional biometric sign-in / session unlock

**Decision: biometric authentication is optional, not mandatory.**

Where the user's device, browser and application environment support it, APM may offer a passkey/WebAuthn or platform-authenticator flow to unlock or reauthenticate an existing account/session.

Security requirements:
- APM must never collect or store fingerprint images, face images or biometric templates.
- The device/platform authenticator performs the biometric check; APM stores only the credential/public-key material and necessary credential metadata.
- Availability depends on device, browser, secure-context and platform support. Do not promise that every phone/browser supports fingerprint or face unlock.
- Email/password sign-in and account recovery remain available as fallback methods.
- Lost-device revocation and credential management must be designed and tested.
- Sensitive actions may still require fresh authentication or wallet transaction signing. Biometric unlock must not bypass backend authorization, wallet ownership checks or on-chain permissions.

**Current audit finding:** no passkey/WebAuthn integration was identified in the reviewed V4 application entry/authentication files. This remains a future requirement.

## 6. Implementation and acceptance gates

Before any implementation is proposed for approval:
- Audit the complete frontend, backend, database models, contract permissions and deployed contract behavior.
- Define evidence deadlines and the immutable market-rule publication format.
- Define evidence versioning, access control, moderation/abuse handling and audit retention.
- Verify that only the Factory Owner can resolve at the deployed contract level.
- Design notification event sources and delivery semantics without mock data.
- Review WebAuthn compatibility, session binding, recovery and device revocation.
- Test the separate prediction-creation route and ensure no market is created without explicit user confirmation.

A feature may be called Implemented, Tested, Live-verified or Production-ready only when evidence for that exact status exists. Documentation alone is not implementation evidence.
