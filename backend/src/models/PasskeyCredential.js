import mongoose from "mongoose";

const passkeyCredentialSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  credentialId: { type: String, required: true, unique: true, trim: true, maxlength: 1024 },
  webAuthnUserId: { type: String, required: true, trim: true, maxlength: 128 },
  publicKey: { type: Buffer, required: true },
  counter: { type: Number, required: true, min: 0 },
  transports: { type: [{ type: String, maxlength: 32 }], default: [] },
  deviceType: { type: String, enum: ["singleDevice", "multiDevice"], default: "singleDevice" },
  backedUp: { type: Boolean, default: false },
  name: { type: String, trim: true, maxlength: 80, default: "Passkey" },
  lastUsedAt: { type: Date, default: null }
}, { timestamps: true });

passkeyCredentialSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.PasskeyCredential ||
  mongoose.model("PasskeyCredential", passkeyCredentialSchema);
