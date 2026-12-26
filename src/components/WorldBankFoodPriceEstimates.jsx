import React, { useCallback, useEffect, useState } from "react";
import { authApi } from "../utils/authApi";
import { getCommodityScopeLabel, getScopedCommodityRecords } from "../utils/commodityPriceScope.js";

function formatPrice(record) {
  const amount = record.convertedPrice != null ? Number(record.convertedPrice) : Number(record.price);
  const currency = record.convertedPrice != null ? record.displayCurrency : record.currency;
  if (!Number.isFinite(amount)) return "Price unavailable";
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
    } catch {
      return amount.toLocaleString(undefined, { maximumFractionDigits: 2 }) + " " + currency;
    }
  }
  return amount.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function isOld(date) {
  const parsed = Date.parse(date);
  return !Number.isFinite(parsed) || Date.now() - parsed > 90 * 24 * 60 * 60 * 1000;
}

export default function WorldBankFoodPriceEstimates({ profile, onCreatePrediction }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const hasState = typeof profile?.state === "string" && profile.state.trim().length > 0;
  const [scope, setScope] = useState(hasState ? "state" : "country");

  const load = useCallback(async ({ refresh = false } = {}) => {
    if (!profile?.country) return;
    setLoading(true);
    setError("");
    try {
      setData(await authApi.worldBankFoodPriceEstimates({ refresh }));
    } catch (err) {
      setError(err && err.message ? err.message : "World Bank market-price estimates are temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }, [profile?.country, profile?.state, profile?.currencyCode]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setScope(hasState ? "state" : "country"); }, [hasState]);

  return (
    <section className="mb-8 overflow-hidden rounded-2xl border border-apmGreen/25 bg-gradient-to-br from-[#101b17] via-[#11151b] to-[#101916] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-apmGreen">WORLD BANK · REAL TIME FOOD PRICES</p>
          <h2 className="mt-1 text-lg font-bold text-white">Monthly Country & Market Estimates</h2>
          <p className="mt-1 text-xs text-white/50">{getCommodityScopeLabel({ scope, country:profile?.country, state:profile?.state, source:"Market-level estimates, not direct live quotes" })}.</p>
        </div>
        <button type="button" onClick={() => void load({ refresh: true })} disabled={loading || !profile?.country} className="rounded-lg border border-apmGreen/30 px-3 py-2 text-xs font-semibold text-apmGreen transition hover:bg-apmGreen/10 disabled:opacity-50">
          {loading ? "Updating…" : "Refresh estimates"}
        </button>
      </div>

      <div className="mt-4 inline-flex rounded-lg border border-white/10 bg-black/20 p-1" role="group" aria-label="World Bank estimate coverage">
        <button type="button" onClick={() => setScope("state")} disabled={!hasState} aria-pressed={scope === "state"} className={"rounded-md px-3 py-2 text-xs font-semibold transition " + (scope === "state" ? "bg-apmGreen/15 text-apmGreen" : "text-white/50 hover:text-white") + " disabled:cursor-not-allowed disabled:opacity-40"}>State prices</button>
        <button type="button" onClick={() => setScope("country")} aria-pressed={scope === "country"} className={"rounded-md px-3 py-2 text-xs font-semibold transition " + (scope === "country" ? "bg-apmGreen/15 text-apmGreen" : "text-white/50 hover:text-white")}>Country markets</button>
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/25 bg-red-500/10 p-3 text-xs text-red-100">{error}</p>}
      {data?.stale === true && <p role="status" className="mt-4 rounded-lg border border-apmGold/30 bg-apmGold/10 p-3 text-xs leading-5 text-apmGold">The latest World Bank refresh failed. The estimates below are from a previously cached response.</p>}
      {!profile?.country && <p className="mt-4 text-sm text-white/50">Add your country to your APM profile to view World Bank market estimates.</p>}
      {loading && !data && <p className="mt-5 text-sm text-white/50">Loading monthly market estimates…</p>}

      {data && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {(data.commodities || []).map(item => {
              const records = getScopedCommodityRecords(item, scope, hasState);
              const message = scope === "country" ? item.countrywideMessage : item.stateMessage;
              return (
                <article key={item.id} className="rounded-xl border border-white/10 bg-black/20 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{item.label}</h3>
                    <span className={"rounded-full px-2 py-1 text-[9px] font-semibold " + (records.length ? "bg-apmGreen/10 text-apmGreen" : "bg-white/5 text-white/40")}>{records.length ? "Estimate" : "No feed"}</span>
                  </div>
                  {records.length ? (
                    <div className="mt-3 space-y-3">
                      {records.map((record, index) => {
                        const stale = isOld(record.date);
                        return (
                          <div key={record.geoId + "-" + record.ticker + "-" + record.date + "-" + index} className={index ? "border-t border-white/10 pt-3" : ""}>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-white">{record.market}</p>
                                <p className="mt-0.5 text-[10px] text-white/45">{record.state}{record.administrativeArea2 ? " · " + record.administrativeArea2 : ""}</p>
                                <p className="mt-0.5 text-[9px] text-white/40">{record.product}</p>
                              </div>
                              <div className="shrink-0 text-right">
                                <button type="button" onClick={() => onCreatePrediction?.({
                                  commodity: item.label, market: record.market, observationDate: record.date,
                                  price: record.convertedPrice != null ? record.convertedPrice : record.price,
                                  displayPrice: formatPrice(record),
                                  currency: record.convertedPrice != null ? record.displayCurrency : record.currency,
                                  unit: record.unit,
                                  location: [record.state, record.administrativeArea2, profile?.country].filter(Boolean).join(", "),
                                  source: "World Bank Food Price Estimates", sourceUrl: data.sourceUrl,
                                  priceType: record.priceType, spatiallyInterpolated: Boolean(record.spatiallyInterpolated),
                                  scope
                                })} title="Use this estimate to create a prediction" aria-label={"Create a prediction using " + item.label + " estimate"} className="cursor-pointer rounded px-1 text-sm font-extrabold text-apmGreen underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-apmGreen/60">{formatPrice(record)}</button>
                                <p className="text-[9px] text-white/40">per {record.unit}</p>
                              </div>
                            </div>
                            <p className="mt-1 text-[9px] text-white/40">{record.date} · {record.priceType}</p>
                            <div className="mt-1 flex flex-wrap gap-1.5 text-[9px]">
                              <span className="rounded bg-white/5 px-1.5 py-1 text-white/50">{stale ? "Older estimate" : "Recent estimate"}</span>
                              {record.spatiallyInterpolated && <span className="rounded bg-apmGold/10 px-1.5 py-1 text-apmGold">Spatially interpolated</span>}
                              {record.trustScore != null && <span className="rounded bg-white/5 px-1.5 py-1 text-white/50">Trust {record.trustScore.toFixed(2)}</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-3 min-h-14 text-[11px] leading-5 text-white/45">{message || "No matching recent estimate is available."}</p>
                  )}
                </article>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[10px] text-white/40">
            <a href={data.sourceUrl} target="_blank" rel="noreferrer" className="text-apmGreen hover:underline">View World Bank dataset ↗</a>
            <span>Latest observation: {data.updatedAt || "Not available"} · {data.stale ? "Stale cache" : data.cached ? "Cached" : "Retrieved now"}</span>
          </div>
          <p className="mt-2 text-[10px] leading-4 text-white/35">These are modelled monthly estimates built from public price information, including direct measurements and machine-learning estimates for missing values. Spatially interpolated records are labelled. They are not guaranteed live quotes and may overlap with FAO or WFP source observations. {data.attribution} Commercial reuse is subject to attribution and restricted-data/third-party limitations.</p>
          {data.fxProvider && <p className="mt-1 text-[10px] text-white/30">Currency conversion: {data.fxProvider}{data.fxDates?.length ? " · Rate dates: " + data.fxDates.join(", ") : ""}. Original source prices remain available when conversion is unavailable.</p>}
        </>
      )}
    </section>
  );
}
