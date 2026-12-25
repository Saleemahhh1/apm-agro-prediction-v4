import React, { useEffect, useState } from "react";
import { BrowserProvider, getAddress } from "ethers";
import { authApi } from "../utils/authApi";
import { getActiveWalletProvider } from "../utils/walletProvider";

export default function WalletSecurityCenter({ account, profile, onProfileUpdated }) {
  const [busy, setBusy] = useState(false);
  const [unlinkPassword, setUnlinkPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [passkeys, setPasskeys] = useState([]);
  const [passkeysLoading, setPasskeysLoading] = useState(false);
  const [passkeyPassword, setPasskeyPassword] = useState("");
  const [passkeyName, setPasskeyName] = useState("");


  useEffect(() => {
    let active = true;
    if (!profile?.email) {
      setPasskeys([]);
      return () => { active = false; };
    }
    setPasskeysLoading(true);
    authApi.listPasskeys()
      .then(result => { if (active) setPasskeys(result.passkeys || []); })
      .catch(err => { if (active) setError(err?.message || "Passkey list could not be loaded."); })
      .finally(() => { if (active) setPasskeysLoading(false); });
    return () => { active = false; };
  }, [profile?.id, profile?.email]);

  const loadPasskeys = async () => {
    setPasskeysLoading(true);
    try {
      const result = await authApi.listPasskeys();
      setPasskeys(result.passkeys || []);
    } catch (err) {
      setError(err?.message || "Passkeys could not be loaded.");
    } finally {
      setPasskeysLoading(false);
    }
  };

  const addPasskey = async () => {
    setBusy(true); setNotice(""); setError("");
    try {
      const result = await authApi.registerPasskey({ password: passkeyPassword, name: passkeyName || "APM passkey" });
      setPasskeyPassword("");
      setPasskeyName("");
      setNotice(result.message || "Passkey added.");
      await loadPasskeys();
    } catch (err) {
      setError(err?.message || "Passkey registration could not be completed.");
    } finally { setBusy(false); }
  };

  const revokePasskey = async id => {
    setBusy(true); setNotice(""); setError("");
    try {
      const result = await authApi.revokePasskey(id, passkeyPassword);
      setPasskeyPassword("");
      setNotice(result.message || "Passkey revoked.");
      await loadPasskeys();
    } catch (err) {
      setError(err?.message || "Passkey could not be revoked.");
    } finally { setBusy(false); }
  };

  const linkWallet = async () => {
    setBusy(true); setNotice(""); setError("");
    try {
      if (!profile?.email) throw new Error("Sign in with your verified APM email account first. Wallet linking is available to verified account holders.");
      if (!account) throw new Error("Connect the wallet you want to link before continuing.");
      const provider = getActiveWalletProvider();
      if (!provider) throw new Error("Your wallet provider is not ready. Disconnect and reconnect your wallet, then try again.");
      const browserProvider = new BrowserProvider(provider);
      const signer = await browserProvider.getSigner();
      const signerAddress = getAddress(await signer.getAddress());
      if (signerAddress.toLowerCase() !== account.toLowerCase()) throw new Error("The connected wallet changed. Refresh the dashboard and try again.");

      const challenge = await authApi.walletLinkChallenge();
      const signature = await signer.signMessage(challenge.message);
      const result = await authApi.walletLinkVerify({ address: signerAddress, signature, message: challenge.message });
      onProfileUpdated?.(result.user);
      setNotice(result.message || "Wallet ownership verified and linked.");
    } catch (err) {
      setError(err?.shortMessage || err?.message || "Wallet linking could not be completed.");
    } finally { setBusy(false); }
  };

  const unlinkWallet = async () => {
    setBusy(true); setNotice(""); setError("");
    try {
      const result = await authApi.walletUnlink({ password: unlinkPassword });
      setUnlinkPassword("");
      onProfileUpdated?.(result.user);
      setNotice(result.message || "Wallet unlinked.");
    } catch (err) {
      setError(err?.message || "Wallet could not be unlinked.");
    } finally { setBusy(false); }
  };

  return (
    <section className="mb-8 overflow-hidden rounded-2xl border border-apmGold/20 bg-gradient-to-br from-[#111c19] via-[#10151b] to-[#17170f] p-4 sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-apmGold">APM SECURITY CENTER</p>
          <h2 className="mt-1 text-lg font-bold text-white">Wallet & Account Recovery</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-white/55">Link a wallet by signing a one-time ownership message. This signature does not authorize a transaction or transfer funds.</p>
        </div>
        <span className={`w-fit rounded-full border px-3 py-1 text-[10px] font-semibold ${profile?.email ? "border-apmGreen/30 bg-apmGreen/10 text-green-100" : "border-apmGold/30 bg-apmGold/10 text-apmGold"}`}>{profile?.email ? "Verified email account" : "Email sign-in required"}</span>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-black/15 p-3.5">
          <p className="text-xs font-semibold text-white/80">Linked wallet</p>
          {profile?.walletAddress ? (
            <>
              <p className="mt-2 break-all font-mono text-xs text-apmGreen">{profile.walletAddress}</p>
              <p className="mt-2 text-[11px] text-white/45">Ownership verified with a wallet signature.</p>
              <label className="mt-3 block text-[11px] text-white/55">Confirm with your current APM password<input type="password" autoComplete="current-password" value={unlinkPassword} onChange={event => setUnlinkPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080d17] px-3 py-2 text-xs text-white" /></label>
              <button type="button" disabled={busy || !unlinkPassword} onClick={unlinkWallet} className="mt-3 rounded-lg border border-red-400/30 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/10 disabled:opacity-50">{busy ? "Verifying…" : "Verify password & unlink wallet"}</button>
            </>
          ) : (
            <>
              <p className="mt-2 text-xs text-white/45">No wallet is linked to this email account yet.</p>
              <p className="mt-2 break-all font-mono text-[11px] text-white/55">{account || "Connect a wallet to begin."}</p>
              <button type="button" disabled={busy || !account || !profile?.email} onClick={linkWallet} className="mt-3 rounded-lg bg-apmGreen px-4 py-2.5 text-xs font-bold text-[#07120c] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45">{busy ? "Verifying ownership…" : "Verify & link connected wallet"}</button>
            </>
          )}
        </div>
        <div className="rounded-xl border border-apmGold/15 bg-apmGold/[.035] p-3.5">
          <p className="text-xs font-semibold text-apmGold">Protect your recovery phrase</p>
          <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-white/60">
            <li>• Never enter your seed phrase or private key into APM-Agro.</li>
            <li>• APM staff will never ask you to share wallet secrets.</li>
            <li>• Keep your wallet recovery phrase offline in a secure place you control.</li>
            <li>• Email password recovery restores your APM login, not access to wallet funds.</li>
          </ul>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-apmGreen/20 bg-apmGreen/[.04] p-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-apmGreen">Optional passkeys</p>
            <p className="mt-1 max-w-2xl text-[11px] leading-5 text-white/55">Use your device's passkey to sign in. Your device may ask for a fingerprint, face scan or device PIN. APM does not receive or store biometric images or templates; password sign-in remains available. Passkey setup also requires the APM domain to be configured for HTTPS WebAuthn by the backend.</p>
          </div>
          <button type="button" onClick={loadPasskeys} disabled={passkeysLoading || !profile?.email} className="rounded-lg border border-apmGreen/25 px-3 py-1.5 text-[10px] font-semibold text-apmGreen disabled:opacity-40">{passkeysLoading ? "Loading…" : "Refresh passkeys"}</button>
        </div>
        {passkeysLoading && <p className="mt-3 text-[11px] text-white/45">Loading registered passkeys…</p>}
        {!passkeysLoading && profile?.email && passkeys.length === 0 && <p className="mt-3 text-[11px] text-white/45">No passkeys are registered to this account.</p>}
        {passkeys.length > 0 && (
          <div className="mt-3 space-y-2">
            {passkeys.map(item => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/15 p-3">
                <div>
                  <p className="text-xs font-semibold text-white">{item.name}</p>
                  <p className="mt-1 text-[10px] text-white/45">{item.deviceType === "multiDevice" ? "Synced passkey" : "Device-bound passkey"} · {item.backedUp ? "Backed up" : "Not backed up"}</p>
                  <p className="mt-1 text-[10px] text-white/35">Added {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "date unavailable"}{item.lastUsedAt ? ` · Last used ${new Date(item.lastUsedAt).toLocaleDateString()}` : ""}</p>
                </div>
                <button type="button" disabled={busy || !passkeyPassword} onClick={() => revokePasskey(item.id)} className="rounded-lg border border-red-400/25 px-3 py-2 text-[10px] font-semibold text-red-200 disabled:opacity-40">Revoke</button>
              </div>
            ))}
          </div>
        )}
        {profile?.email && (
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input value={passkeyName} onChange={event => setPasskeyName(event.target.value)} maxLength={80} placeholder="Passkey name (optional)" className="min-w-0 rounded-lg border border-white/10 bg-[#080d17] px-3 py-2 text-xs text-white placeholder:text-white/30" />
            <input type="password" autoComplete="current-password" value={passkeyPassword} onChange={event => setPasskeyPassword(event.target.value)} placeholder="Confirm APM password" className="min-w-0 rounded-lg border border-white/10 bg-[#080d17] px-3 py-2 text-xs text-white placeholder:text-white/30" />
            <button type="button" disabled={busy || !passkeyPassword} onClick={addPasskey} className="rounded-lg bg-apmGreen px-4 py-2 text-xs font-bold text-[#07120c] disabled:opacity-40">{busy ? "Working…" : "Add passkey"}</button>
          </div>
        )}
        {!profile?.email && <p className="mt-3 text-[11px] text-white/45">Sign in with your verified APM email account to manage passkeys.</p>}
      </div>
      {notice && <p role="status" className="mt-3 rounded-lg border border-apmGreen/25 bg-apmGreen/10 px-3 py-2 text-xs text-green-100">{notice}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-100">{error}</p>}
    </section>
  );
}
