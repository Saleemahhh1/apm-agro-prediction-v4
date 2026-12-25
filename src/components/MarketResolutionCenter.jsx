import React, { useCallback, useEffect, useState } from "react";
import { authApi } from "../utils/authApi";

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

  const market = data?.market;
  const record = data?.resolutionCase;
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
