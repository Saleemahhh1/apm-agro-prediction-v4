import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function request(path, options = {}) {
  const { timeoutMs = 15000, ...fetchOptions } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      ...fetchOptions,
      credentials: "include",
      signal: controller.signal,
      headers: {
        ...(fetchOptions.body ? { "Content-Type": "application/json" } : {}),
        ...fetchOptions.headers
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "The request could not be completed.");
    return data;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("The request timed out. Please check your connection and try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export const authApi = {
  me: () => request("/api/auth/me"),
  register: payload => request("/api/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: payload => request("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  forgotPassword: payload => request("/api/auth/forgot-password", { method: "POST", body: JSON.stringify(payload) }),
  resendVerification: payload => request("/api/auth/resend-verification", { method: "POST", body: JSON.stringify(payload) }),
  resetPassword: payload => request("/api/auth/reset-password", { method: "POST", body: JSON.stringify(payload) }),
  requestPasswordChangeCode: () => request("/api/auth/password-change/request", { method: "POST" }),
  confirmPasswordChange: payload => request("/api/auth/password-change/confirm", { method: "POST", body: JSON.stringify(payload) }),
  deleteAccount: payload => request("/api/auth/account", { method: "DELETE", body: JSON.stringify(payload) }),
  walletLinkChallenge: () => request("/api/auth/wallet-link/challenge", { method: "POST" }),
  walletLinkVerify: payload => request("/api/auth/wallet-link/verify", { method: "POST", body: JSON.stringify(payload) }),
  walletLoginChallenge: address => request("/api/auth/wallet-login/challenge", { method: "POST", body: JSON.stringify({ address }) }),
  walletLoginVerify: payload => request("/api/auth/wallet-login/verify", { method: "POST", body: JSON.stringify(payload) }),
  walletUnlink: payload => request("/api/auth/wallet-link", { method: "DELETE", body: JSON.stringify(payload) }),
  listPasskeys: () => request("/api/auth/passkeys"),
  registerPasskey: async ({ password, name }) => {
    const options = await request("/api/auth/passkeys/registration/options", {
      method: "POST",
      body: JSON.stringify({ password })
    });
    const credential = await startRegistration({ optionsJSON: options });
    return request("/api/auth/passkeys/registration/verify", {
      method: "POST",
      body: JSON.stringify({ credential, name })
    });
  },
  revokePasskey: (id, password) => request(`/api/auth/passkeys/${encodeURIComponent(id)}`, {
    method: "DELETE",
    body: JSON.stringify({ password })
  }),
  passkeyLogin: async ({ email }) => {
    const options = await request("/api/auth/passkeys/authentication/options", {
      method: "POST",
      body: JSON.stringify({ email })
    });
    const credential = await startAuthentication({ optionsJSON: options });
    return request("/api/auth/passkeys/authentication/verify", {
      method: "POST",
      body: JSON.stringify({ email, credential })
    });
  },
  regionalCommodityPrices: ({ refresh = false } = {}) => request(`/api/commodities/regional${refresh ? "?refresh=1" : ""}`),
  globalCommodityPrices: ({ refresh = false } = {}) => request(`/api/commodities/global${refresh ? "?refresh=1" : ""}`),
  worldBankPinkSheetPrices: ({ refresh = false } = {}) => request(`/api/world-bank/commodities/pink-sheet${refresh ? "?refresh=1" : ""}`),
  worldBankFoodPriceEstimates: ({ refresh = false } = {}) => request(`/api/world-bank/commodities/food-prices${refresh ? "?refresh=1" : ""}`),
  futuresCatalog: () => request("/api/futures/catalog"),
  askAi: question => request("/api/ai/chat", { method: "POST", body: JSON.stringify({ question }), timeoutMs: 35000 }),
  getMarketResolution: marketAddress => request(`/api/market-resolution/${encodeURIComponent(marketAddress)}`),
  investigateMarketResolution: marketAddress => request(`/api/market-resolution/${encodeURIComponent(marketAddress)}/investigate`, { method: "POST", timeoutMs: 90000 }),
  submitMarketEvidence: (marketAddress, payload) => request(`/api/market-resolution/${encodeURIComponent(marketAddress)}/evidence`, { method: "POST", body: JSON.stringify(payload) }),
  rejectMarketSuggestion: (marketAddress, reason) => request(`/api/market-resolution/${encodeURIComponent(marketAddress)}/reject-suggestion`, { method: "POST", body: JSON.stringify({ reason }) }),
  finalizeMarketResolution: (marketAddress, payload) => request(`/api/market-resolution/${encodeURIComponent(marketAddress)}/finalize`, { method: "POST", body: JSON.stringify(payload), timeoutMs: 30000 }),
  verifyTransactionNotification: payload => request("/api/transaction-notifications/verify", { method: "POST", body: JSON.stringify(payload) }),
  getNotifications: () => request("/api/notifications"),
  markNotificationRead: id => request(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" }),
  markAllNotificationsRead: () => request("/api/notifications/read-all", { method: "POST" }),
  getNotificationPreferences: () => request("/api/notifications/preferences"),
  updateNotificationPreferences: preferences => request("/api/notifications/preferences", { method: "PUT", body: JSON.stringify({ preferences }) }),
  getWatchlist: () => request("/api/auth/watchlist"),
  getLeaderboard: () => request("/api/leaderboard"),
  updateWatchlist: items => request("/api/auth/watchlist", { method: "PUT", body: JSON.stringify({ items }) }),
  logout: () => request("/api/auth/logout", { method: "POST", timeoutMs: 2500 })
};
