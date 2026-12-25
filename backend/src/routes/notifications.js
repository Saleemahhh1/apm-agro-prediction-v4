import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import Notification from "../models/Notification.js";
import NotificationPreference from "../models/NotificationPreference.js";

const router = Router();
router.use(requireAuth);

function publicNotification(item) {
  return {
    id: String(item._id),
    type: item.type,
    title: item.title,
    message: item.message,
    href: item.href,
    read: Boolean(item.readAt),
    createdAt: item.createdAt
  };
}

router.get("/", async (req, res, next) => {
  try {
    const [items, unreadCount] = await Promise.all([
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).lean(),
      Notification.countDocuments({ user: req.user._id, readAt: null })
    ]);
    return res.json({ notifications: items.map(publicNotification), unreadCount });
  } catch (error) { next(error); }
});

router.patch("/:id/read", async (req, res, next) => {
  try {
    const item = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id, readAt: null },
      { $set: { readAt: new Date() } },
      { new: true, runValidators: true }
    );
    if (!item) {
      const exists = await Notification.exists({ _id: req.params.id, user: req.user._id });
      if (!exists) return res.status(404).json({ message: "Notification not found." });
    }
    const unreadCount = await Notification.countDocuments({ user: req.user._id, readAt: null });
    return res.json({ unreadCount, notification: item ? publicNotification(item) : null });
  } catch (error) { next(error); }
});

router.post("/read-all", async (req, res, next) => {
  try {
    await Notification.updateMany({ user: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
    return res.json({ unreadCount: 0 });
  } catch (error) { next(error); }
});

router.get("/preferences", async (req, res, next) => {
  try {
    const preferences = await NotificationPreference.findOneAndUpdate(
      { user: req.user._id },
      { $setOnInsert: { user: req.user._id } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    return res.json({
      preferences: {
        commodityPrice: preferences.commodityPrice,
        marketUpdates: preferences.marketUpdates,
        transactions: preferences.transactions,
        security: preferences.security
      }
    });
  } catch (error) { next(error); }
});

router.put("/preferences", async (req, res, next) => {
  try {
    const fields = ["commodityPrice", "marketUpdates", "transactions", "security"];
    const supplied = req.body?.preferences;
    if (!supplied || fields.some(field => typeof supplied[field] !== "boolean")) {
      return res.status(400).json({ message: "Provide all four notification preferences as true or false." });
    }
    const preferences = await NotificationPreference.findOneAndUpdate(
      { user: req.user._id },
      { $set: Object.fromEntries(fields.map(field => [field, supplied[field]])), $setOnInsert: { user: req.user._id } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    return res.json({ preferences: Object.fromEntries(fields.map(field => [field, preferences[field]])) });
  } catch (error) { next(error); }
});

export default router;
