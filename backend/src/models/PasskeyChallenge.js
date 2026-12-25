import mongoose from "mongoose";

const passkeyChallengeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, enum: ["registration", "authentication"], required: true },
  challenge: { type: String, required: true, maxlength: 256 },
  webAuthnUserId: { type: String, default: null, maxlength: 128 },
  expiresAt: { type: Date, required: true }
}, { timestamps: true });

passkeyChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
passkeyChallengeSchema.index({ userId: 1, type: 1 }, { unique: true });

export default mongoose.models.PasskeyChallenge ||
  mongoose.model("PasskeyChallenge", passkeyChallengeSchema);
