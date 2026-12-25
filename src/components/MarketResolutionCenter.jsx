import React, { useCallback, useEffect, useState } from "react";
import { BrowserProvider } from "ethers";
import { authApi } from "../utils/authApi";
import { resolveMarket } from "../utils/contractHelpers";
import { getActiveWalletProvider } from "../utils/walletProvider";

function dateLabel(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "Date unavailable";
}

export default function MarketResolutionCenter({ marketId, version = 2 }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ title: "", sourceName: "", url: "", description: "" });
  const [ownerOutcome, setOwnerOutcome] = useState("");
  const [ownerReason, setOwnerReason] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [confirmedFinalReview, setConfirmedFinalReview] = useState(false);
  const [ownerActionBusy, setOwnerActionBusy] = useState(false);
  const [pendingResolutionTxHash, setPendingResolutionTxHash] = useState(() => {
    try { return window.sessionStorage.getItem(`apm-pending-resolution:${marketId}`) || ""; }
    catch { return ""; }
  });
  const [pendingResolutionOutcome, setPendingResolutionOutcome] = useState(() => {
    try { return window.sessionStorage.getItem(`apm-pending-resolution-outcome:${marketId}`) || ""; }
    catch { return ""; }
  });
  const [pendingResolutionOwnerReason, setPendingResolutionOwnerReason] = useState(() => {
    try { return window.sessionStorage.getItem(`apm-pending-resolution-reason:${marketId}`) || ""; }
    catch { return ""; }
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await authApi.getMarketResolution(marketId));
    } catch (err) {
      setError(err?.message || "Market resolution information is temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }, [marketId]);

  useEffect(() => { load(); }, [load]);

  const submit = async event => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const result = await authApi.submitMarketEvidence(marketId, form);
      setData(current => current ? { ...current, resolutionCase: result.resolutionCase } : current);
      setForm({ title: "", sourceName: "", url: "", description: "" });
      setNotice("Your evidence was submitted and recorded. It is not a vote and does not resolve the market or trigger an AI investigation.");
    } catch (err) {
      setError(err?.message || "Evidence could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  };



  const startInvestigation = async () => {
    setOwnerActionBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await authApi.investigateMarketResolution(marketId);
      setData(current => current ? { ...current, resolutionCase: result.resolutionCase } : current);
      setNotice(result.message || "AI investigation completed and submitted for Factory Owner review.");
    } catch (err) {
      setError(err?.message || "The AI investigation could not be completed.");
      await load();
    } finally {
      setOwnerActionBusy(false);
    }
  };

  const rejectSuggestion = async () => {
    setOwnerActionBusy(true);
    setError("");
    setNotice("");
    try {
      await authApi.rejectMarketSuggestion(marketId, rejectReason);
      setRejectReason("");
      setNotice("The AI suggestion was rejected. Its record and evidence history remain available for a new investigation.");
      await load();
    } catch (err) {
      setError(err?.message || "The AI suggestion could not be rejected.");
    } finally {
      setOwnerActionBusy(false);
    }
  };

  const finalizeSuggestion = async () => {
    setOwnerActionBusy(true);
    setError("");
    setNotice("");
    try {
      if (!confirmedFinalReview) throw new Error("Confirm the final review before resolving the market.");
      const outcomeToVerify = pendingResolutionOutcome || selectedFinalOutcome;
      const reasonToVerify = pendingResolutionOwnerReason || ownerReason.trim();
      if (!["YES", "NO"].includes(outcomeToVerify)) throw new Error("Select YES or NO as the final outcome.");
      if (outcomeToVerify !== latestInvestigation?.recommendation && !reasonToVerify) {
        throw new Error("Provide a reason when the final outcome differs from the AI suggestion.");
      }

      let transactionHash = pendingResolutionTxHash;
      if (!transactionHash) {
        if (!market?.factoryOwner) throw new Error("The verified Factory Owner address is unavailable. Refresh the market before continuing.");
        const injectedProvider = getActiveWalletProvider();
        if (!injectedProvider) throw new Error("Connect the Factory Owner wallet before finalizing this market.");
        const browserProvider = new BrowserProvider(injectedProvider);
        const signer = await browserProvider.getSigner();
        const signerAddress = await signer.getAddress();
        if (signerAddress.toLowerCase() !== market.factoryOwner.toLowerCase()) {
          throw new Error("The connected wallet is not the current on-chain Factory Owner.");
        }
        const receipt = await resolveMarket(marketId, outcomeToVerify);
        if (!receipt?.hash || receipt.status !== 1) {
          throw new Error("The V2 Factory resolution transaction was not confirmed.");
        }
        transactionHash = receipt.hash;
        setPendingResolutionTxHash(transactionHash);
        setPendingResolutionOutcome(selectedFinalOutcome);
        setPendingResolutionOwnerReason(ownerReason.trim());
        try {
          window.sessionStorage.setItem(`apm-pending-resolution:${marketId}`, transactionHash);
          window.sessionStorage.setItem(`apm-pending-resolution-outcome:${marketId}`, selectedFinalOutcome);
          window.sessionStorage.setItem(`apm-pending-resolution-reason:${marketId}`, ownerReason.trim());
        } catch { /* The current page can still retry verification. */ }
      }
      const result = await authApi.finalizeMarketResolution(marketId, {
        confirmed: true,
        outcome: outcomeToVerify,
        transactionHash,
        ownerReason: reasonToVerify
      });
      setData(current => current ? { ...current, resolutionCase: result.resolutionCase } : current);
      setNotice(result.message || "Final resolution was verified against the on-chain Factory event.");
      setConfirmedFinalReview(false);
      setPendingResolutionTxHash("");
      setPendingResolutionOutcome("");
      setPendingResolutionOwnerReason("");
      try {
        window.sessionStorage.removeItem(`apm-pending-resolution:${marketId}`);
        window.sessionStorage.removeItem(`apm-pending-resolution-outcome:${marketId}`);
        window.sessionStorage.removeItem(`apm-pending-resolution-reason:${marketId}`);
      } catch { /* Ignore unavailable session storage. */ }
    } catch (err) {
      setError(err?.shortMessage || err?.message || "Final resolution could not be completed.");
      // If the wallet transaction mined but the API verification was interrupted,
      // refreshing lets the owner safely retry the receipt verification.
      await load();
    } finally {
      setOwnerActionBusy(false);
    }
  };


  const retryFinalizationVerification = async () => {
    setOwnerActionBusy(true);
    setError("");
    setNotice("");
    try {
      if (!confirmedFinalReview) throw new Error("Confirm the final review before verifying the on-chain result.");
      if (!pendingResolutionTxHash) throw new Error("No pending resolution transaction is available to verify.");
      const outcomeToVerify = pendingResolutionOutcome || selectedFinalOutcome;
      const reasonToVerify = pendingResolutionOwnerReason || ownerReason.trim();
      if (!["YES", "NO"].includes(outcomeToVerify)) throw new Error("The pending transaction outcome is unavailable.");
      if (outcomeToVerify !== latestInvestigation?.recommendation && !reasonToVerify) {
        throw new Error("The owner reason for overriding the AI suggestion is unavailable. Do not retry until it can be recovered.");
      }
      const result = await authApi.finalizeMarketResolution(marketId, {
        confirmed: true,
        outcome: outcomeToVerify,
        transactionHash: pendingResolutionTxHash,
        ownerReason: reasonToVerify
      });
      setData(current => current ? { ...current, resolutionCase: result.resolutionCase } : current);
      setNotice(result.message || "The mined Factory resolution was verified.");
      setPendingResolutionTxHash("");
      setPendingResolutionOutcome("");
      setPendingResolutionOwnerReason("");
      setConfirmedFinalReview(false);
      try {
        window.sessionStorage.removeItem(`apm-pending-resolution:${marketId}`);
        window.sessionStorage.removeItem(`apm-pending-resolution-outcome:${marketId}`);
        window.sessionStorage.removeItem(`apm-pending-resolution-reason:${marketId}`);
      } catch { /* Ignore unavailable session storage. */ }
    } catch (err) {
      setError(err?.message || "The on-chain resolution receipt could not yet be verified.");
    } finally {
      setOwnerActionBusy(false);
    }
  };

  const market = data?.market;
  const record = data?.resolutionCase;
  const latestInvestigation = record?.investigations?.[record.investigations.length - 1] || null;
  const selectedFinalOutcome = ownerOutcome || latestInvestigation?.recommendation || "";
  const deadlineOpen = market?.deadline && Date.now() < new Date(market.deadline).getTime();
  const canSubmit = Boolean(market && !market.resolved && deadlineOpen && record?.status !== "final_resolution");

  if (version !== 2) {
    return <section className="mt-8 rounded-2xl border border-apmGold/25 bg-black/20 p-5">
      <h3 className="text-lg font-bold text-apmGold">Market Resolution Center</h3>
      <p className="mt-2 text-sm leading-6 text-white/60">The new evidence workflow currently verifies V2 markets only. This legacy V1 market is not enabled in the new workflow, so no new resolution action is offered here.</p>
    </section>;
  }

  return (
    <section className="mt-8 rounded-2xl border border-apmGold/25 bg-gradient-to-br from-[#101b16] via-[#10151b] to-[#17150e] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.18em] text-apmGold">EVIDENCE & GOVERNANCE</p>
          <h3 className="mt-1 text-xl font-extrabold text-white">Market Resolution Center</h3>
          <p className="mt-2 max-w-3xl text-xs leading-5 text-white/55">Users may submit supporting evidence before the published deadline. Submissions are evidence only — never votes, instructions to the AI, or market resolutions.</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="rounded-lg border border-apmGold/35 px-3 py-2 text-xs font-semibold text-apmGold disabled:opacity-50">{loading ? "Refreshing…" : "Refresh"}</button>
      </div>

      {loading && <p className="mt-5 text-sm text-white/50">Verifying market and loading recorded evidence…</p>}
      {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/25 bg-red-500/10 p-3 text-xs text-red-100">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg border border-apmGreen/25 bg-apmGreen/10 p-3 text-xs text-apmGreen">{notice}</p>}

      {market && (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <p className="text-[10px] uppercase tracking-wider text-white/40">Evidence deadline</p>
              <p className="mt-1 text-sm font-semibold text-white">{dateLabel(market.deadline)}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/20 p-3">
              <p className="text-[10px] uppercase tracking-wider text-white/40">Workflow status</p>
              <p className="mt-1 text-sm font-semibold text-apmGold">{(record?.status || "evidence_collection").replaceAll("_", " ")}</p>
              {data.isFactoryOwner && <p className="mt-1 text-[10px] text-apmGreen">Connected APM wallet matches the on-chain Factory Owner.</p>}
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-sm font-bold text-white">Submitted evidence</h4>
              <span className="text-[10px] text-white/45">{record?.evidence?.length || 0} submission(s)</span>
            </div>
            {record?.evidence?.length ? (
              <div className="mt-3 space-y-3">
                {record.evidence.map(item => (
                  <article key={item.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h5 className="text-sm font-semibold text-white">{item.title}</h5>
                      <span className="text-[10px] text-white/40">{dateLabel(item.submittedAt)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-white/65">{item.description}</p>
                    <p className="mt-2 text-[10px] text-white/45">Source: {item.sourceName}</p>
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block break-all text-xs text-apmGreen hover:underline">Open submitted source ↗</a>
                  </article>
                ))}
              </div>
            ) : <p className="mt-3 rounded-xl border border-dashed border-white/15 p-4 text-xs text-white/45">No evidence has been submitted for this market yet.</p>}
          </div>

          {canSubmit && (
            <form onSubmit={submit} className="mt-6 space-y-3 border-t border-white/10 pt-5">
              <h4 className="text-sm font-bold text-white">Submit supporting evidence</h4>
              <p className="text-xs leading-5 text-white/50">Only submit material relevant to the market’s published resolution criteria. Use a public HTTPS source link. The source will be recorded for review; APM does not claim to have independently verified it at submission time.</p>
              <input required maxLength={160} value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} placeholder="Evidence title" className="w-full rounded-xl border border-white/10 bg-[#080d17] px-3 py-3 text-sm text-white outline-none focus:border-apmGreen/50" />
              <input required maxLength={120} value={form.sourceName} onChange={event => setForm(current => ({ ...current, sourceName: event.target.value }))} placeholder="Source / publisher name" className="w-full rounded-xl border border-white/10 bg-[#080d17] px-3 py-3 text-sm text-white outline-none focus:border-apmGreen/50" />
              <input required type="url" maxLength={2048} value={form.url} onChange={event => setForm(current => ({ ...current, url: event.target.value }))} placeholder="https://source.example/report" className="w-full rounded-xl border border-white/10 bg-[#080d17] px-3 py-3 text-sm text-white outline-none focus:border-apmGreen/50" />
              <textarea required maxLength={3000} rows={4} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} placeholder="Explain what the source shows and how it relates to the published resolution criteria." className="w-full rounded-xl border border-white/10 bg-[#080d17] px-3 py-3 text-sm text-white outline-none focus:border-apmGreen/50" />
              <button type="submit" disabled={submitting} className="rounded-xl bg-apmGreen px-5 py-3 text-sm font-bold text-[#07120c] disabled:opacity-50">{submitting ? "Submitting…" : "Submit evidence"}</button>
            </form>
          )}
          {!canSubmit && !market.resolved && <p className="mt-5 rounded-xl border border-apmGold/20 bg-apmGold/5 p-3 text-xs text-apmGold">The evidence submission window is closed. New submissions are not accepted after the published deadline.</p>}



          {data.isFactoryOwner && !market.resolved &&
            ["evidence_collection", "further_investigation_required"].includes(record?.status || "evidence_collection") &&
            Date.now() >= new Date(market.deadline).getTime() && (
            <div className="mt-6 rounded-xl border border-apmGreen/25 bg-apmGreen/[.045] p-4">
              <p className="text-xs font-bold text-apmGreen">FACTORY OWNER ACTION</p>
              <p className="mt-1 text-xs leading-5 text-white/60">The deadline has passed. Start an AI investigation using only the approved data sources named in the published resolution criteria. The AI can recommend YES, NO or INCONCLUSIVE; it cannot resolve the market.</p>
              <button type="button" onClick={startInvestigation} disabled={ownerActionBusy}
                className="mt-3 rounded-lg bg-apmGreen px-4 py-2.5 text-xs font-extrabold text-[#07120c] disabled:opacity-45">
                {ownerActionBusy ? "Investigating…" : record?.status === "further_investigation_required" ? "Start new AI investigation" : "Start AI investigation"}
              </button>
            </div>
          )}

          {data.isFactoryOwner && record?.status === "under_review" && latestInvestigation &&
            ["submitted", "resubmitted"].includes(latestInvestigation.status) && !market.resolved && (
            <div className="mt-6 rounded-2xl border border-apmGold/30 bg-apmGold/[.045] p-4 sm:p-5">
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-apmGold">FACTORY OWNER · FINAL REVIEW</p>
              <h4 className="mt-1 text-base font-extrabold text-white">Review the AI suggestion</h4>
              <p className="mt-2 text-xs leading-5 text-white/60">The AI recommendation is advisory only. You must independently verify the published criteria and evidence. Only the on-chain Factory Owner can submit the final YES/NO result, and the V2 contract enforces the market deadline.</p>
              <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
                <p className="text-[10px] uppercase tracking-wider text-white/45">Latest AI recommendation</p>
                <p className="mt-1 text-lg font-extrabold text-apmGold">{latestInvestigation.recommendation}</p>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-white/65">{latestInvestigation.reasoning}</p>
              </div>
              {["YES", "NO"].includes(latestInvestigation.recommendation) ? (
                <>
              <div className="mt-4 flex flex-wrap gap-2">
                {["YES", "NO"].map(outcome => (
                  <button key={outcome} type="button" onClick={() => setOwnerOutcome(outcome)}
                    className={`rounded-lg border px-4 py-2 text-xs font-bold ${selectedFinalOutcome === outcome ? "border-apmGreen bg-apmGreen text-[#07120c]" : "border-white/15 text-white/70"}`}>
                    Final outcome: {outcome}
                  </button>
                ))}
              </div>
              {selectedFinalOutcome !== latestInvestigation.recommendation && (
                <textarea value={ownerReason} onChange={event => setOwnerReason(event.target.value)} maxLength={2000} rows={3}
                  placeholder="Explain why the final verified outcome differs from the AI suggestion."
                  className="mt-3 w-full rounded-xl border border-white/10 bg-[#080d17] px-3 py-3 text-xs text-white outline-none focus:border-apmGold/50" />
              )}
              <label className="mt-4 flex items-start gap-2 text-xs leading-5 text-white/70">
                <input type="checkbox" checked={confirmedFinalReview} onChange={event => setConfirmedFinalReview(event.target.checked)} className="mt-1 accent-emerald-500" />
                <span>I confirm that the final market outcome has been verified against the published resolution criteria and supporting evidence.</span>
              </label>
              <button type="button" onClick={finalizeSuggestion} disabled={ownerActionBusy || !confirmedFinalReview || !(pendingResolutionOutcome || selectedFinalOutcome) || ((pendingResolutionOutcome || selectedFinalOutcome) !== latestInvestigation.recommendation && !(pendingResolutionOwnerReason || ownerReason.trim()))}
                className="mt-4 rounded-xl bg-apmGreen px-5 py-3 text-xs font-extrabold text-[#07120c] disabled:cursor-not-allowed disabled:opacity-45">
                {ownerActionBusy ? "Verifying on-chain…" : "Confirm & Resolve Market"}
              </button>
                </>
              ) : (
                <p className="mt-4 rounded-lg border border-apmGold/20 bg-apmGold/5 p-3 text-xs leading-5 text-apmGold">The AI recommendation is INCONCLUSIVE. No final outcome can be selected from this suggestion. Review the uncertainties and request a new investigation if needed.</p>
              )}
              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-xs font-semibold text-white">Request further investigation</p>
                <textarea value={rejectReason} onChange={event => setRejectReason(event.target.value)} maxLength={2000} rows={2}
                  placeholder="Explain what is missing, uncertain or inconsistent in the AI suggestion."
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#080d17] px-3 py-3 text-xs text-white outline-none focus:border-apmGold/50" />
                <button type="button" onClick={rejectSuggestion} disabled={ownerActionBusy || !rejectReason.trim()}
                  className="mt-2 rounded-lg border border-apmGold/40 px-4 py-2 text-xs font-semibold text-apmGold disabled:opacity-45">
                  {ownerActionBusy ? "Saving…" : "Reject suggestion & require new investigation"}
                </button>
              </div>
            </div>
          )}


          {data.isFactoryOwner && market.resolved && record?.status === "under_review" && pendingResolutionTxHash && (
            <div className="mt-6 rounded-xl border border-apmGold/30 bg-apmGold/5 p-4">
              <p className="text-xs font-bold text-apmGold">ON-CHAIN RESULT AWAITING APM VERIFICATION</p>
              <p className="mt-1 break-all text-[10px] text-white/45">Transaction: {pendingResolutionTxHash}</p>
              <p className="mt-1 text-[10px] text-white/55">Pending Factory outcome: {pendingResolutionOutcome || "Not recovered"}</p>
              <p className="mt-2 text-xs leading-5 text-white/60">The V2 market is resolved on-chain, but APM has not yet recorded the verified receipt. Confirm the review again to retry verification; this will not send another blockchain transaction.</p>
              <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-white/70">
                <input type="checkbox" checked={confirmedFinalReview} onChange={event => setConfirmedFinalReview(event.target.checked)} className="mt-1 accent-emerald-500" />
                <span>I confirm that the final market outcome has been verified against the published resolution criteria and supporting evidence.</span>
              </label>
              <button type="button" onClick={retryFinalizationVerification} disabled={ownerActionBusy || !confirmedFinalReview}
                className="mt-3 rounded-lg bg-apmGreen px-4 py-2.5 text-xs font-bold text-[#07120c] disabled:opacity-45">
                {ownerActionBusy ? "Verifying receipt…" : "Retry receipt verification"}
              </button>
            </div>
          )}
          {record?.status === "final_resolution" && (
            <div className="mt-6 rounded-xl border border-apmGreen/25 bg-apmGreen/10 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-apmGreen">FINAL ON-CHAIN RESOLUTION</p>
              <p className="mt-1 text-lg font-extrabold text-white">{record.finalOutcome}</p>
              <p className="mt-1 text-xs text-white/55">Verified at {dateLabel(record.finalResolvedAt)} · Resolver: {record.finalResolver}</p>
              {record.finalTransactionHash && (
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px]">
                  <a href={record.chainId === 97 ? `https://testnet.bscscan.com/tx/${record.finalTransactionHash}` : `https://bscscan.com/tx/${record.finalTransactionHash}`} target="_blank" rel="noreferrer" className="font-semibold text-apmGreen underline underline-offset-2">View verified transaction</a>
                  <span className="text-white/35">Block {record.finalResolutionBlockNumber}</span>
                </div>
              )}
            </div>
          )}

          {record?.investigations?.length > 0 && (
            <div className="mt-6 border-t border-white/10 pt-5">
              <h4 className="text-sm font-bold text-white">AI investigation history</h4>
              <div className="mt-3 space-y-3">
                {record.investigations.map((item, index) => (
                  <article key={item.version || index} className="rounded-xl border border-white/10 bg-black/20 p-4">
                    <p className="text-xs font-semibold text-apmGold">Investigation version {item.version} · {item.recommendation}</p>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-white/65">{item.reasoning}</p>
                    {item.rejectionReason && <p className="mt-2 text-xs text-red-200">Factory Owner rejection reason: {item.rejectionReason}</p>}
                  </article>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
