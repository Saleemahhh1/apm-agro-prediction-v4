import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  getMarketById,
  getMarketStatus,
  claimWinnings,
} from "../utils/contractHelpers";
import { getV2UserPositions, claimV2Position } from "../utils/v2MarketHelpers";
import StakeModal from "../components/StakeModal";
import MarketResolutionCenter from "../components/MarketResolutionCenter";
import { authApi } from "../utils/authApi";
import { parseMarketQuestion } from "../utils/marketQuestion";

export default function MarketDetails({ account: connectedAccount }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [market, setMarket] = useState(null);
  const [status, setStatus] = useState("");
  const [openStake, setOpenStake] = useState(false);
  const [selectedOutcome, setSelectedOutcome] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [v2Positions, setV2Positions] = useState([]);
  const [claimingPosition, setClaimingPosition] = useState("");
  const [error, setError] = useState("");
  const [marketLoading, setMarketLoading] = useState(true);
  const [positionsLoading, setPositionsLoading] = useState(false);
  const [positionsError, setPositionsError] = useState("");

  useEffect(() => {
    let active = true;
    setMarketLoading(true);
    setError("");
    setMarket(null);
    setStatus("");
    setV2Positions([]);
    setPositionsError("");
    setPositionsLoading(false);

    const loadMarket = async () => {
      try {
        const [details, currentStatus] = await Promise.all([
          getMarketById(id),
          getMarketStatus(id),
        ]);
        if (!active) return;
        setMarket(details);
        setStatus(currentStatus);
        setMarketLoading(false);

        if (details.version === 2 && connectedAccount) {
          setPositionsLoading(true);
          try {
            const positions = await getV2UserPositions(id, connectedAccount);
            if (active) setV2Positions(positions);
          } catch (positionsErr) {
            console.error("Failed to load V2 positions:", positionsErr);
            if (active) setPositionsError(positionsErr?.shortMessage || positionsErr?.message || "Unable to load positions. Refresh and try again.");
          } finally {
            if (active) setPositionsLoading(false);
          }
        }
      } catch (err) {
        console.error("Failed to load market:", err);
        if (active) {
          setError(err?.shortMessage || err?.message || "Unable to load this market. Check your wallet network and contract configuration.");
          setMarketLoading(false);
        }
      }
    };

    loadMarket();
    return () => { active = false; };
  }, [id, connectedAccount, refresh]);

  const refreshMarket = () => setRefresh((value) => value + 1);
  const handleClaim = async () => {
    setClaiming(true);
    try {
      await claimWinnings(id);
      alert("Claim transaction confirmed.");
      refreshMarket();
    } catch (err) {
      console.error(err);
      alert(err?.shortMessage || err?.message || "Claim failed. Check that you have a winning position and have not claimed already.");
    } finally {
      setClaiming(false);
    }
  };

  const handleV2Claim = async (positionId) => {
    if (!connectedAccount) return;
    setClaimingPosition(String(positionId));
    try {
      const receipt = await claimV2Position(id, positionId, connectedAccount);
      try {
        await authApi.verifyTransactionNotification({
          transactionHash: receipt?.hash,
          kind: "position_claim",
          marketAddress: id
        });
      } catch (notificationError) {
        console.warn("Position claim was confirmed, but the optional APM notification could not be delivered:", notificationError?.message || notificationError);
      }
      alert("Position claim transaction confirmed.");
      refreshMarket();
    } catch (err) {
      console.error(err);
      alert(err?.shortMessage || err?.message || "Position claim failed.");
    } finally {
      setClaimingPosition("");
    }
  };

  const backButton = (
    <button
      type="button"
      onClick={() => navigate("/")}
      className="rounded-lg border border-apmGold/40 bg-apmGold/5 px-4 py-2 text-sm font-semibold text-apmGold transition hover:bg-apmGold/10"
    >
      ← Back to Main Dashboard
    </button>
  );

  if (error && !market) {
    return <div className="max-w-3xl mx-auto p-8 text-red-200">{backButton}<p className="mt-4">{error}</p></div>;
  }
  if (!market && marketLoading) return <div className="text-center text-white p-10">{backButton}<p className="mt-4">Loading market...</p></div>;
  if (!market) return <div className="max-w-3xl mx-auto p-8 text-red-200">{backButton}<p className="mt-4">{error || "Market data is unavailable."}</p></div>;

  const account = connectedAccount || "";
  const isOpen = status === "Open" && !market.tradingPaused;
  const parsedQuestion = parseMarketQuestion(market.question);
  const snapshotEntries = Object.entries(parsedQuestion.snapshot);
  const sourceUrl = parsedQuestion.snapshot["Source URL"];
  let safeSourceUrl = "";
  try {
    const parsedUrl = new URL(sourceUrl);
    if (parsedUrl.protocol === "https:") safeSourceUrl = parsedUrl.href;
  } catch { /* Keep untrusted source URLs as plain text. */ }

  return (
    <div className="px-6 py-8 max-w-3xl mx-auto text-white">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
{backButton}
        <span className="px-4 py-2 rounded bg-darkBg/60 border border-white/10">
          Status: <b className="text-apmGold">{status}</b>
        </span>
        <button onClick={refreshMarket} className="text-sm text-apmGold underline">Refresh data</button>
      </div>

      <section className="mb-6 rounded-2xl border border-apmGold/20 bg-gradient-to-br from-[#102018] to-[#10151b] p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-apmGreen/30 bg-apmGreen/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-apmGreen">Market question</span>
          <span className="text-xs text-white/45">BNB Testnet · V{market.version || 1}</span>
        </div>
        <h1 className="break-words text-2xl font-extrabold leading-tight text-white sm:text-3xl">{parsedQuestion.title || "Untitled prediction market"}</h1>
        <div className="mt-4 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Market deadline</p>
            <p className="mt-1 text-sm font-semibold text-white">{market.deadline > 0 ? new Date(market.deadline * 1000).toLocaleString() : "Not available"}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Market contract</p>
            <p className="mt-1 break-all text-xs text-white/65">{id}</p>
          </div>
        </div>
      </section>

      {parsedQuestion.criteria && (
        <section className="mb-5 rounded-2xl border border-white/10 bg-darkBg/55 p-5">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-apmGold">Resolution criteria</h2>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/80">{parsedQuestion.criteria}</p>
        </section>
      )}

      {snapshotEntries.length > 0 && (
        <section className="mb-6 rounded-2xl border border-apmGreen/20 bg-apmGreen/[0.04] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-apmGreen">Market reference snapshot</h2>
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] font-semibold text-white/50">Context only · Not a live quote</span>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {snapshotEntries.filter(([key]) => key !== "Source URL").map(([key, value]) => (
              <div key={key} className="min-w-0 rounded-xl border border-white/5 bg-black/20 p-3">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-white/40">{key}</dt>
                <dd className="mt-1 break-words text-sm font-semibold leading-6 text-white/85">{value}</dd>
              </div>
            ))}
          </dl>
          {sourceUrl && (
            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">Data source</p>
              {safeSourceUrl
                ? <a href={safeSourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block break-all text-xs font-semibold text-apmGreen underline underline-offset-2">Open original source ↗</a>
                : <p className="mt-1 break-all text-xs text-white/65">{sourceUrl}</p>}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-2 gap-4 mb-8">
        <button disabled={!isOpen} onClick={() => { setSelectedOutcome("YES"); setOpenStake(true); }}
          className="p-6 bg-darkBg/60 border border-white/10 rounded-xl hover:border-apmGreen transition disabled:opacity-50 disabled:cursor-not-allowed">
          <h3 className="text-xl font-bold text-apmGreen mb-2">YES</h3>
          <p className="text-2xl">{market.yesPrice.toFixed(1)}%</p>
          <p className="text-xs text-white/50 mt-1">Pool share · {market.yesPool.toLocaleString()} APM</p>
        </button>
        <button disabled={!isOpen} onClick={() => { setSelectedOutcome("NO"); setOpenStake(true); }}
          className="p-6 bg-darkBg/60 border border-white/10 rounded-xl hover:border-red-400 transition disabled:opacity-50 disabled:cursor-not-allowed">
          <h3 className="text-xl font-bold text-red-400 mb-2">NO</h3>
          <p className="text-2xl">{market.noPrice.toFixed(1)}%</p>
          <p className="text-xs text-white/50 mt-1">Pool share · {market.noPool.toLocaleString()} APM</p>
        </button>
      </div>

      <div className="rounded-xl bg-darkBg/50 border border-white/10 p-4 mb-6">
        <p className="text-white/70">Total pool: <strong className="text-white">{market.totalLiquidity.toLocaleString()} APM</strong></p>
        {market.version === 2 && market.tradingPaused && <p className="mt-2 text-sm font-semibold text-yellow-300">Trading is temporarily paused for this market.</p>}
        {market.version === 2 && (
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-white/60 sm:grid-cols-4">
            <p>Unique participants: <strong className="text-white">{market.participantCount}</strong></p>
            <p>YES participants: <strong className="text-white">{market.yesParticipantCount}</strong></p>
            <p>NO participants: <strong className="text-white">{market.noParticipantCount}</strong></p>
            <p>Positions: <strong className="text-white">{market.yesPositionCount + market.noPositionCount}</strong></p>
          </div>
        )}
        {status === "Resolved" && (
          <p className="mt-2 text-sm text-apmGold">
            {market.refundMode ? "Resolution: Refund" : `Winning outcome: ${market.winningChoice === 1 ? "YES" : "NO"}`}
          </p>
        )}
        <p className="text-xs text-white/40 mt-1">Displayed YES/NO percentages are calculated from the current on-chain pools; they are not guaranteed payout odds.</p>
      </div>

      <MarketResolutionCenter marketId={id} version={market.version || 1} />
      {status === "Resolved" && account && market.version !== 2 && (
        <div className="mt-6 rounded-xl border border-apmGold/30 bg-apmGold/5 p-5">
          <h3 className="font-semibold mb-2">{market.refundMode ? "Refund available" : "Winning position?"}</h3>
          <p className="text-sm text-white/60 mb-3">
            {market.refundMode
              ? "This legacy V1 market entered refund mode. Its original contract claim rules remain unchanged."
              : "Legacy V1 claim rules apply to this market."}
          </p>
          <button onClick={handleClaim} disabled={claiming} className="px-5 py-2 bg-apmGold text-darkBg rounded font-semibold disabled:opacity-50">
            {claiming ? "Processing..." : market.refundMode ? "Claim refund" : "Claim winnings"}
          </button>
        </div>
      )}

      {market.version === 2 && account && (
        <div className="mt-6 rounded-xl border border-apmGold/30 bg-apmGold/5 p-5">
          <h3 className="font-semibold mb-2">My V2 positions</h3>
          <p className="mb-3 text-xs text-white/55">
            Each winning position claim pays a fixed 10 APM fee. Refund claims are free. Each position is verified against its original wallet owner.
          </p>
          {positionsLoading && <p className="text-sm text-white/50">Loading positions...</p>}
          {positionsError && <p role="alert" className="mb-3 text-sm text-red-300">{positionsError}</p>}
          {!positionsLoading && !positionsError && v2Positions.length === 0 ? <p className="text-sm text-white/50">No positions found for this connected wallet.</p> : null}
          {v2Positions.length > 0 && (
            <div className="space-y-3">
              {v2Positions.map(position => (
                <div key={position.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 p-3">
                  <div>
                    <p className="text-sm font-semibold">Position #{position.id} · {position.choice === 1 ? "YES" : "NO"}</p>
                    <p className="text-xs text-white/55">{Number(position.amount).toLocaleString()} APM · {position.claimed ? "Claimed" : position.claimable ? "Claim available" : "Not claimable"}</p>
                    {position.claimable && <p className="mt-1 text-xs text-apmGold">{position.refundMode ? "No claim fee" : "10 APM fixed claim fee"}</p>}
                  </div>
                  {position.claimable && (
                    <button onClick={() => handleV2Claim(position.id)} disabled={Boolean(claimingPosition)} className="rounded bg-apmGold px-4 py-2 text-sm font-semibold text-darkBg disabled:opacity-50">
                      {claimingPosition === position.id ? "Claiming..." : position.refundMode ? "Claim refund" : "Claim position"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <StakeModal marketVersion={market.version || 1} open={openStake} onClose={() => setOpenStake(false)} outcome={selectedOutcome} marketId={id} onStake={refreshMarket} />
    </div>
  );
}
