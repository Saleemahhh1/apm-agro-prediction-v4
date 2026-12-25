import Notification from "../models/Notification.js";
import NotificationPreference from "../models/NotificationPreference.js";

const preferenceForType = {
  commodity_price: "commodityPrice",
  market_update: "marketUpdates",
  transaction: "transactions",
  security: "security"
};

export async function createNotification({ userId, eventKey, type, title, message, href = null }) {
  const preferenceField = preferenceForType[type];
  if (!userId || !preferenceField || !eventKey || !title || !message) return null;
  const preferences = await NotificationPreference.findOne({ user: userId }).lean();
  if (preferences && preferences[preferenceField] === false) return null;
  if (href !== null && (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//"))) {
    throw new Error("Notification links must be same-origin relative paths.");
  }
  try {
    return await Notification.create({ user: userId, eventKey, type, title, message, href });
  } catch (error) {
    if (error?.code === 11000) return null;
    throw error;
  }
}
