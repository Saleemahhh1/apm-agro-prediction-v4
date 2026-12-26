import React, { useCallback, useEffect, useState } from "react";
import { authApi } from "../utils/authApi";
import PriceHistorySparkline from "./PriceHistorySparkline";

function formatPrice(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return value.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

export default function WorldBankPinkSheet({ onCreatePrediction }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async ({ refresh = false } = {}) => {
    setLoading(true);
    setError("");
    try {
      setData(await authApi.worldBankPinkSheetPrices({ refresh }));
    } catch (err) {
      setError(err && err.message ? err.message : "World Bank benchmark prices are temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <section className="mb-8 overflow-hidden rounded-2xl border border-apmGold/25 bg-gradient-to-br from-[#17160f] via-[#11151b] to-[#101b17] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-apmGold">WORLD BANK · MONTHLY GLOBAL DATA</p>
          <h2 className="mt-1 text-lg font-bold text-white">Pink Sheet Commodity Benchmarks</h2>
          <p className="mt-1 text-xs text-white/50">Global reference prices in the units published by the World Bank.</p>
        </div>
        <button type="button" onClick={() => void load({ refresh: true })} disabled={loading} className="rounded-lg border border-apmGold/30 px-3 py-2 text-xs font-semibold text-apmGold transition hover:bg-apmGold/10 disabled:opacity-50">
          {loading ? "Updating…" : "Refresh benchmarks"}
        </button>
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/25 bg-red-500/10 p-3 text-xs text-red-100">{error}</p>}
      {data?.stale === true && <p role="status" className="mt-4 rounded-lg border border-apmGold/30 bg-apmGold/10 p-3 text-xs leading-5 text-apmGold">The latest World Bank refresh failed. These are previously cached observations; check each observation date.</p>}
      {!data && loading && <p className="mt-5 text-sm text-white/50">Loading World Bank monthly benchmarks…</p>}

      {data && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {(data.commodities || []).map(item => {
              const records = item.records || [];
              return (
                <article key={item.id} className="rounded-xl border border-white/10 bg-black/20 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{item.label}</h3>
                    <span className={"rounded-full px-2 py-1 text-[9px] font-semibold " + (records.length ? "bg-apmGold/10 text-apmGold" : "bg-white/5 text-white/40")}>
                      {records.length ? records.length + " series" : "No feed"}
                    </span>
                  </div>
                  {records.length ? (
                    <div className="mt-3 space-y-3">
                      {records.map((record, index) => (
                        <div key={record.market + "-" + record.date + "-" + index} className={index ? "border-t border-white/10 pt-3" : ""}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 text-xs font-semibold text-white">{record.market}</p>
                            <div className="shrink-0 text-right">
                              <button type="button" onClick={() => onCreatePrediction?.({
                                commodity: item.label, market: record.market, observationDate: record.date,
                                price: record.price, displayPrice: formatPrice(record.price) + " USD",
                                currency: "USD", unit: record.unit, location: "Global benchmark",
                                source: record.source || "World Bank Pink Sheet", sourceUrl: data.sourceUrl,
                                periodicity: "Monthly", scope: "global"
                              })} title="Use this benchmark price to create a prediction" aria-label={"Create a prediction using " + item.label + " benchmark price"} className="cursor-pointer rounded px-1 text-sm font-extrabold text-apmGold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apmGold/60">{formatPrice(record.price)} USD</button>
                              <p className="text-[9px] text-white/45">{record.unit}</p>
                            </div>
                          </div>
                          <PriceHistorySparkline history={record.history} valueKey="price" stroke="#c9a64b" />
                          <p className="mt-1 text-[9px] text-white/40">{record.date} · Monthly · {record.source}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 min-h-12 text-[11px] leading-5 text-white/45">{item.message || "No matching global price series is available."}</p>
                  )}
                </article>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[10px] text-white/40">
            <a href={data.sourceUrl} target="_blank" rel="noreferrer" className="text-apmGold hover:underline">View official World Bank data ↗</a>
            <span>Latest observation: {data.updatedAt || "Not available"} · {data.stale ? "Stale cache" : data.cached ? "Cached" : "Retrieved now"}</span>
          </div>
          <p className="mt-2 text-[10px] leading-4 text-white/35">Monthly global benchmarks, not local retail prices or live exchange quotes. Units are preserved exactly as published; compare only like-for-like units. {data.attribution} APM is not endorsed by the World Bank.</p>
        </>
      )}
    </section>
  );
}
