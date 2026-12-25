import React, { useCallback, useEffect, useState } from "react";
import { authApi } from "../utils/authApi";

const PREFERENCE_FIELDS = [
  ["commodityPrice", "Commodity price movements"],
  ["marketUpdates", "Prediction market updates"],
  ["transactions", "Transaction confirmations"],
  ["security", "Account security notices"]
];

export default function NotificationsPanel() {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [preferences, setPreferences] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [feed, preferenceResult] = await Promise.all([
        authApi.getNotifications(),
        authApi.getNotificationPreferences()
      ]);
      setItems(Array.isArray(feed.notifications) ? feed.notifications : []);
      setUnreadCount(Number(feed.unreadCount) || 0);
      setPreferences(preferenceResult.preferences);
    } catch (err) {
      setError(err?.message || "Notifications are temporarily unavailable. Sign in to your APM account and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const markRead = async id => {
    setError("");
    try {
      const result = await authApi.markNotificationRead(id);
      setItems(current => current.map(item => item.id === id ? { ...item, read: true } : item));
      setUnreadCount(Number(result.unreadCount) || 0);
    } catch (err) { setError(err?.message || "Could not update notification status."); }
  };

  const markAllRead = async () => {
    setError("");
    try {
      await authApi.markAllNotificationsRead();
      setItems(current => current.map(item => ({ ...item, read: true })));
      setUnreadCount(0);
    } catch (err) { setError(err?.message || "Could not mark notifications as read."); }
  };

  const savePreferences = async next => {
    setPreferences(next);
    setSavingPreferences(true);
    setError("");
    setNotice("");
    try {
      const result = await authApi.updateNotificationPreferences(next);
      setPreferences(result.preferences);
      setNotice("Notification preferences saved to your APM account.");
    } catch (err) {
      setError(err?.message || "Could not save notification preferences.");
      await load();
    } finally { setSavingPreferences(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-white/65">In-app account notifications</p>
          <p className="mt-1 text-[11px] text-white/40">Unread: {unreadCount} · Latest 50 notifications</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={load} disabled={loading} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white/65 disabled:opacity-40">{loading ? "Refreshing…" : "Refresh"}</button>
          <button type="button" onClick={markAllRead} disabled={loading || unreadCount === 0} className="rounded-lg border border-apmGold/30 px-3 py-2 text-xs font-semibold text-apmGold disabled:opacity-40">Mark all read</button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-400/25 bg-red-500/10 p-3 text-xs text-red-100">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-apmGreen/25 bg-apmGreen/10 p-3 text-xs text-apmGreen">{notice}</p>}

      {loading ? <p className="text-sm text-white/45">Loading your notifications…</p> : items.length ? (
        <div className="space-y-2">
          {items.map(item => (
            <article key={item.id} className={`rounded-xl border p-4 ${item.read ? "border-white/10 bg-black/10" : "border-apmGold/25 bg-apmGold/[.045]"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-1 text-xs leading-5 text-white/60">{item.message}</p>
                  <p className="mt-2 text-[10px] text-white/35">{item.type.replaceAll("_", " ")} · {new Date(item.createdAt).toLocaleString()}</p>
                  {item.href && <a href={item.href} className="mt-2 inline-block text-xs text-apmGreen hover:underline">Open related item →</a>}
                </div>
                {!item.read && <button type="button" onClick={() => markRead(item.id)} className="shrink-0 text-[10px] font-semibold text-apmGold hover:underline">Mark read</button>}
              </div>
            </article>
          ))}
        </div>
      ) : <p className="rounded-xl border border-dashed border-white/15 p-5 text-sm text-white/45">You have no notifications yet. New verified APM events will appear here.</p>}

      <section className="border-t border-white/10 pt-5">
        <h3 className="text-sm font-bold text-white">Notification preferences</h3>
        <p className="mt-1 text-xs text-white/45">Choose which in-app event categories you want to receive.</p>
        <p className="mt-1 text-[10px] leading-5 text-white/35">Currently wired: verified market updates, account-security events, and backend-verified BNB V2 transaction confirmations (market creation, staking and claims). Commodity price alerts remain preferences only until a reliable scheduled price-check service is configured and verified.</p>
        {preferences && <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {PREFERENCE_FIELDS.map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/15 p-3">
              <span className="text-xs text-white/75">{label}</span>
              <input type="checkbox" checked={Boolean(preferences[key])} disabled={savingPreferences} onChange={event => savePreferences({ ...preferences, [key]: event.target.checked })} className="h-4 w-4 accent-green-500" />
            </label>
          ))}
        </div>}
        {savingPreferences && <p className="mt-2 text-[10px] text-white/40">Saving preferences…</p>}
      </section>
      <p className="text-[10px] leading-5 text-white/35">This implementation provides in-app notifications. Browser push and email delivery are not enabled. Price-threshold alerts require a reliable scheduled price-check service; they are not active merely because the preference is enabled.</p>
    </div>
  );
}
