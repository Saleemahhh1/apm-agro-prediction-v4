import mongoose from "mongoose";

const preferenceSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true, index: true },
  commodityPrice: { type: Boolean, default: true },
  marketUpdates: { type: Boolean, default: true },
  transactions: { type: Boolean, default: true },
  security: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.models.NotificationPreference ||
  mongoose.model("NotificationPreference", preferenceSchema);
