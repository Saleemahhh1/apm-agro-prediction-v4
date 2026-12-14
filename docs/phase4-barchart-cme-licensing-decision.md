# Phase 4 — Barchart response and CME data-rights escalation

**Status: BARCHART DECLINED THE PROPOSED USE CASE; DIRECT CME CLARIFICATION REQUIRED**

**Evidence type:** Vendor correspondence supplied by the APM owner.  
**Date received:** Not provided in the correspondence shared with the project team.  
**Scope:** Barchart OnDemand / CME-related market-data licensing for APM's proposed prediction-market use case.

## 1. Vendor response recorded

Barchart's representative sent the following response to the APM team:

> Hi APM team,
>
> Unfortunately, I do not believe we will be able to support your use case. CME has not been allowing their data to be used for creation of any competing products, especially predictions. You may want to engage with them to determine what would be viable at this stage.

This is a record of Barchart's position on the proposed use case. It is **not** a direct written decision from CME to APM, and it does not independently establish the full scope or current interpretation of CME's licensing policies.

## 2. Project interpretation

- Barchart has indicated that it does not believe it can support APM's proposed use case.
- Barchart attributes the obstacle to CME restrictions concerning use of CME data in competing products, particularly prediction products.
- APM has not received direct written approval or a direct written rejection from CME in the correspondence recorded here.
- APM must not interpret a paid API subscription, trial account, successful API response, or technical access as permission to display, redistribute, derive from, or use exchange data to support prediction markets.
- No CME data may be used for APM's prediction-market, eligibility, settlement, or public-display purposes unless the relevant rights are expressly confirmed in writing by the appropriate rights holder(s).

## 3. Required next step — direct CME clarification

The APM team should contact CME's appropriate market-data licensing / licensing-and-legal team and provide a precise description of the intended use. The inquiry should ask separately whether a licence can cover:

1. Displaying CME agricultural or other commodity futures reference prices in APM.
2. Historical and benchmark data used for commodity intelligence and research.
3. User-generated predictions or prediction-market products referencing CME contracts or prices.
4. Using official settlement values as evidence for market resolution.
5. Storage, caching, derived data, AI-assisted analysis, public display, and redistribution.
6. Any required exchange agreements, fees, attribution, user classifications, geographic restrictions, or additional approvals.

Request a written response that identifies the permitted use cases, restrictions, applicable products, and licence terms. A general API or vendor-access confirmation is not sufficient.

## 4. Phase 4 safety decision

Until the relevant data rights are confirmed in writing:

- Keep the futures catalog read-only, available=false, and tradable=false.
- Do not configure or call Barchart for live APM futures predictions or settlement.
- Do not create futures markets or accept staking against CME-derived data.
- Do not use CME-derived prices in public APM displays, AI context, automated eligibility, or resolution evidence.
- Do not enable a signer, keeper worker, settlement resolver, or production futures route.
- Preserve the existing FAO GIEWS / FPMA agricultural-price intelligence path and its FX provenance independently; this correspondence does not revoke or alter those separate source arrangements.
- Do not replace CME data with another provider until that provider's own exchange coverage, data rights, contract identity, calendar and settlement semantics are independently verified.

This is a licensing and product-scope hold, not a claim that all Phase 4 engineering foundations are invalid.

## 5. Reopening criteria

The Barchart/CME path may be reconsidered only after APM has:

1. Received written clarification from CME (or the relevant data rights holder) explicitly addressing the proposed prediction-market use.
2. Confirmed whether Barchart can supply the data under rights consistent with that written clarification.
3. Reviewed and accepted the actual order form, licence, permitted-use restrictions, display/redistribution terms, retention rules and settlement rights.
4. Recorded the approved products, data fields, use cases, jurisdictions and operational restrictions in the Phase 4 licensing register.
5. Obtained separate owner approval before any provider configuration, live requests, market activation, or deployment.

If CME does not permit the proposed use, the team must not work around that restriction. Phase 4 should remain gated while APM evaluates a different legally permissible source or narrows the product scope.

## 6. Current disposition

**Barchart OnDemand for the proposed CME-linked APM prediction-market use case: NOT APPROVED / DO NOT ACTIVATE.**

**Direct CME clarification: PENDING.**

The existing adapter code is a technical foundation only. It does not grant data rights and must remain unused for this purpose until the licensing gate is closed.
