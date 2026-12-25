import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import CreateMarket from "../components/CreateMarket";

export default function CreatePredictionDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const context = location.state?.context || null;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-7 text-white sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-apmGold">APM AGRO · PREDICTION CREATION</p>
          <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">Create New Prediction</h1>
          <p className="mt-2 text-sm text-white/50">Review the reference data, write the question and publish exact resolution criteria before creating an on-chain market.</p>
        </div>
        <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-apmGold/35 px-4 py-2.5 text-sm font-semibold text-apmGold hover:bg-apmGold/10">← Back</button>
      </div>
      <CreateMarket initialContext={context} onCreated={() => navigate("/")} />
      <p className="mt-4 text-[10px] leading-5 text-white/35">The selected commodity observation is reference context only. It does not guarantee a future price or automatically determine YES/NO. The question and criteria are stored together in the V2 on-chain question field so the published rule is visible with the market.</p>
    </main>
  );
}
