import mongoose from "mongoose";

const evidenceSchema = new mongoose.Schema({
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  url: { type: String, required: true, trim: true, maxlength: 2048 },
  sourceName: { type: String, required: true, trim: true, maxlength: 120 },
  submittedAt: { type: Date, required: true, default: Date.now }
}, { _id: true });

const investigationSchema = new mongoose.Schema({
  version: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ["submitted", "rejected", "resubmitted"], required: true },
  recommendation: { type: String, enum: ["YES", "NO", "INCONCLUSIVE"], required: true },
  reasoning: { type: String, required: true, maxlength: 12000 },
  sources: [{
    name: { type: String, required: true, maxlength: 120 },
    url: { type: String, required: true, maxlength: 2048 },
    observationDate: { type: Date, default: null },
    notes: { type: String, maxlength: 2000 }
  }],
  uncertainties: [{ type: String, trim: true, maxlength: 1000 }],
  supportingSourceIds: [{ type: String, trim: true, maxlength: 120 }],
  sourceAudit: {
    requestedSources: [{ type: String, maxlength: 120 }],
    unavailableSources: [{
      source: { type: String, maxlength: 120 },
      reason: { type: String, maxlength: 500 }
    }],
    observationCount: { type: Number, min: 0 },
    sourceObservationCounts: [{ source: { type: String, maxlength: 120 }, count: { type: Number, min: 0 } }],
    retrievedAt: { type: Date, default: null },
    country: { type: String, maxlength: 80 },
    state: { type: String, maxlength: 100 },
    commodities: [{ type: String, maxlength: 40 }]
  },
  createdAt: { type: Date, required: true, default: Date.now },
  rejectedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: null, maxlength: 2000 }
}, { _id: false });

const resolutionCaseSchema = new mongoose.Schema({
  chainId: { type: Number, required: true },
  marketAddress: { type: String, required: true, lowercase: true, trim: true },
  marketQuestion: { type: String, required: true, maxlength: 4000 },
  deadline: { type: Date, required: true },
  status: {
    type: String,
    enum: [
      "evidence_collection",
      "investigation_in_progress",
      "ai_suggestion_submitted",
      "under_review",
      "further_investigation_required",
      "new_ai_investigation_in_progress",
      "ai_suggestion_resubmitted",
      "final_resolution"
    ],
    default: "evidence_collection",
    required: true
  },
  evidence: { type: [evidenceSchema], default: [] },
  investigations: { type: [investigationSchema], default: [] },
  auditTrail: [{
    action: { type: String, required: true, maxlength: 80 },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    details: { type: String, maxlength: 2000 },
    at: { type: Date, required: true, default: Date.now }
  }],
  finalOutcome: { type: String, enum: ["YES", "NO"], default: null },
  finalResolvedAt: { type: Date, default: null },
  finalResolver: { type: String, default: null, lowercase: true },
  finalTransactionHash: { type: String, default: null, match: /^0x[a-fA-F0-9]{64}$/ },
  finalResolutionBlockNumber: { type: Number, default: null, min: 0 }
}, { timestamps: true });

resolutionCaseSchema.index({ chainId: 1, marketAddress: 1 }, { unique: true });
resolutionCaseSchema.index({ status: 1, deadline: 1 });

export default mongoose.models.MarketResolutionCase ||
  mongoose.model("MarketResolutionCase", resolutionCaseSchema);
