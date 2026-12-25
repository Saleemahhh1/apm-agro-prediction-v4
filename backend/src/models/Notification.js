import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  eventKey: { type: String, required: true, trim: true, maxlength: 180 },
  type: { type: String, enum: ["commodity_price", "market_update", "transaction", "security"], required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  href: { type: String, default: null, maxlength: 300 },
  readAt: { type: Date, default: null }
}, { timestamps: true });

notificationSchema.index({ user: 1, eventKey: 1 }, { unique: true });
notificationSchema.index({ user: 1, readAt: 1, createdAt: -1 });

export default mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
