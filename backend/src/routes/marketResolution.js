import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import MarketResolutionCase from "../models/MarketResolutionCase.js";
import User from "../models/User.js";
import { createNotification } from "../services/notifications.js";
import { isFactoryOwner, readVerifiedV2Market, verifyFactoryResolutionTransaction } from "../services/marketResolutionChain.js";
import { investigateMarketResolution } from "../services/marketResolutionAi.js";

const router = Router();
const addressPattern = /^0x[a-fA-F0-9]{40}$/;

function publicCase(record) {
  if (!record) return null;
  return {
    id: String(record._id),
    chainId: record.chainId,
    marketAddress: record.marketAddress,
    marketQuestion: record.marketQuestion,
    deadline: record.deadline,
    status: record.status,
    evidence: record.evidence.map(item => ({
      id: String(item._id),
      title: item.title,
      description: item.description,
      url: item.url,
      sourceName: item.sourceName,
      submittedAt: item.submittedAt
    })),
    investigations: record.investigations,
    auditTrail: record.auditTrail,
    finalOutcome: record.finalOutcome,
    finalResolvedAt: record.finalResolvedAt,
    finalResolver: record.finalResolver,
    finalTransactionHash: record.finalTransactionHash,
    finalResolutionBlockNumber: record.finalResolutionBlockNumber
  };
}

router.use(requireAuth);

router.get("/:marketAddress", async (req, res, next) => {
  try {
    const marketAddress = String(req.params.marketAddress || "");
    if (!addressPattern.test(marketAddress)) return res.status(400).json({ message: "Invalid market address." });
    const chainMarket = await readVerifiedV2Market(marketAddress);
    const record = await MarketResolutionCase.findOne({
      chainId: chainMarket.chainId,
      marketAddress: chainMarket.marketAddress
    });
    return res.json({
      market: {
        chainId: chainMarket.chainId,
        marketAddress: chainMarket.marketAddress,
        factoryOwner: chainMarket.factoryOwner,
        question: chainMarket.question,
        deadline: chainMarket.deadline,
        resolved: chainMarket.resolved
      },
      isFactoryOwner: isFactoryOwner(req.user, chainMarket),
      resolutionCase: publicCase(record)
    });
  } catch (error) { next(error); }
});


router.post("/:marketAddress/finalize", async (req, res, next) => {
  try {
    const marketAddress = String(req.params.marketAddress || "");
    if (!addressPattern.test(marketAddress)) return res.status(400).json({ message: "Invalid market address." });
    if (req.body?.confirmed !== true) {
      return res.status(400).json({ message: "The Factory Owner review confirmation is required." });
    }

    const outcome = String(req.body?.outcome || "");
    if (outcome !== "YES" && outcome !== "NO") {
      return res.status(400).json({ message: "Final outcome must be YES or NO." });
    }
    const transactionHash = String(req.body?.transactionHash || "").trim();
    const ownerReason = String(req.body?.ownerReason || "").trim();
    if (ownerReason.length > 2000) {
      return res.status(400).json({ message: "The Factory Owner note must be 2,000 characters or fewer." });
    }

    const chainMarket = await readVerifiedV2Market(marketAddress);
    if (!isFactoryOwner(req.user, chainMarket)) {
      return res.status(403).json({ message: "Only the linked on-chain Factory Owner can finalize this market." });
    }
    if (!chainMarket.resolved) {
      return res.status(409).json({ message: "The V2 Factory resolution transaction has not finalized this market on-chain yet." });
    }
    if (Date.now() < chainMarket.deadline.getTime()) {
      return res.status(409).json({ message: "The market deadline has not been reached. Final resolution is not available yet." });
    }

    const existing = await MarketResolutionCase.findOne({
      chainId: chainMarket.chainId,
      marketAddress: chainMarket.marketAddress
    });
    if (!existing) return res.status(404).json({ message: "No APM investigation record exists for this market." });
    if (existing.status !== "under_review" || existing.finalResolvedAt) {
      return res.status(409).json({ message: "This market is not awaiting final Factory Owner review." });
    }
    const latestInvestigation = existing.investigations[existing.investigations.length - 1];
    if (!latestInvestigation || !["submitted", "resubmitted"].includes(latestInvestigation.status) ||
        !["YES", "NO"].includes(latestInvestigation.recommendation)) {
      return res.status(409).json({ message: "A conclusive AI suggestion must be submitted for Factory Owner review before final resolution." });
    }
    if (outcome !== latestInvestigation.recommendation && !ownerReason) {
      return res.status(400).json({ message: "Provide a reason when the final outcome differs from the AI suggestion." });
    }

    const verified = await verifyFactoryResolutionTransaction({
      marketAddress,
      transactionHash,
      outcome,
      expectedFactoryOwner: chainMarket.factoryOwner
    });

    const record = await MarketResolutionCase.findOneAndUpdate(
      {
        _id: existing._id,
        status: "under_review",
        finalResolvedAt: null
      },
      {
        $set: {
          status: "final_resolution",
          finalOutcome: outcome,
          finalResolvedAt: new Date(),
          finalResolver: verified.resolver,
          finalTransactionHash: verified.transactionHash,
          finalResolutionBlockNumber: verified.blockNumber
        },
        $push: {
          auditTrail: {
            action: "final_resolution_verified",
            actor: req.user._id,
            details: "Factory Owner final resolution verified against the mined V2 Factory event and market state. Transaction: " +
              verified.transactionHash + (ownerReason ? ". Owner note: " + ownerReason : "")
          }
        }
      },
      { new: true, runValidators: true }
    );
    if (!record) return res.status(409).json({ message: "The resolution record changed during verification. Refresh and review the current state." });

    const notificationRecipients = new Set([
      String(req.user._id),
      ...existing.evidence.map(item => item.submittedBy).filter(Boolean).map(value => String(value))
    ]);
    await Promise.allSettled([...notificationRecipients].map(userId => createNotification({
      userId,
      eventKey: "market-finalized:" + chainMarket.chainId + ":" + chainMarket.marketAddress,
      type: "market_update",
      title: "Market final resolution published",
      message: "The Factory Owner finalized this market as " + outcome + ". The result was verified against the BNB V2 Factory transaction."
    })));

    return res.json({
      message: "Final resolution verified from the on-chain V2 Factory transaction.",
      transaction: verified,
      resolutionCase: publicCase(record)
    });
  } catch (error) { next(error); }
});

router.post("/:marketAddress/reject-suggestion", async (req, res, next) => {
  try {
    const marketAddress = String(req.params.marketAddress || "");
    if (!addressPattern.test(marketAddress)) return res.status(400).json({ message: "Invalid market address." });
    const reason = String(req.body?.reason || "").trim();
    if (!reason || reason.length > 2000) {
      return res.status(400).json({ message: "Provide a Factory Owner rejection reason of 1 to 2,000 characters." });
    }

    const chainMarket = await readVerifiedV2Market(marketAddress);
    if (!isFactoryOwner(req.user, chainMarket)) {
      return res.status(403).json({ message: "Only the linked on-chain Factory Owner can reject an AI suggestion." });
    }
    if (chainMarket.resolved) return res.status(409).json({ message: "This market is already resolved on-chain." });

    const record = await MarketResolutionCase.findOne({
      chainId: chainMarket.chainId,
      marketAddress: chainMarket.marketAddress,
      status: "under_review",
      finalResolvedAt: null
    });
    if (!record) return res.status(409).json({ message: "This market has no AI suggestion awaiting review." });
    const latest = record.investigations[record.investigations.length - 1];
    if (!latest || !["submitted", "resubmitted"].includes(latest.status)) {
      return res.status(409).json({ message: "No active AI suggestion is available to reject." });
    }

    latest.status = "rejected";
    latest.rejectedAt = new Date();
    latest.rejectionReason = reason;
    record.status = "further_investigation_required";
    record.auditTrail.push({
      action: "ai_suggestion_rejected",
      actor: req.user._id,
      details: "Factory Owner requested further investigation: " + reason
    });
    await record.save();

    return res.json({
      message: "AI suggestion rejected. A new investigation is required; the previous suggestion and evidence history have been preserved.",
      resolutionCase: publicCase(record)
    });
  } catch (error) { next(error); }
});


router.post("/:marketAddress/investigate", async (req, res, next) => {
  let lockedRecord = null;
  let priorStatus = "evidence_collection";
  let processingStatus = "investigation_in_progress";
  try {
    const marketAddress = String(req.params.marketAddress || "");
    if (!addressPattern.test(marketAddress)) return res.status(400).json({ message: "Invalid market address." });

    const chainMarket = await readVerifiedV2Market(marketAddress);
    if (!isFactoryOwner(req.user, chainMarket)) {
      return res.status(403).json({ message: "Only the linked on-chain Factory Owner can start an AI investigation." });
    }
    if (chainMarket.resolved) return res.status(409).json({ message: "This market is already resolved on-chain." });
    if (Date.now() < chainMarket.deadline.getTime()) {
      return res.status(409).json({ message: "The published market deadline must be reached before the AI investigation can begin." });
    }

    const existing = await MarketResolutionCase.findOne({
      chainId: chainMarket.chainId,
      marketAddress: chainMarket.marketAddress
    });
    if (existing) {
      priorStatus = existing.status;
      if (!["evidence_collection", "further_investigation_required"].includes(priorStatus)) {
        return res.status(409).json({ message: "This market is not currently eligible for a new AI investigation." });
      }
      processingStatus = priorStatus === "further_investigation_required"
        ? "new_ai_investigation_in_progress"
        : "investigation_in_progress";
      lockedRecord = await MarketResolutionCase.findOneAndUpdate(
        { _id: existing._id, status: priorStatus, finalResolvedAt: null },
        {
          $set: { status: processingStatus },
          $push: {
            auditTrail: {
              action: "ai_investigation_started",
              actor: req.user._id,
              details: priorStatus === "further_investigation_required"
                ? "Factory Owner started a new investigation after rejecting the previous suggestion."
                : "Factory Owner started the first AI investigation after the published market deadline."
            }
          }
        },
        { new: true, runValidators: true }
      );
      if (!lockedRecord) return res.status(409).json({ message: "The investigation state changed. Refresh and try again." });
    } else {
      processingStatus = "investigation_in_progress";
      try {
        lockedRecord = await MarketResolutionCase.create({
          chainId: chainMarket.chainId,
          marketAddress: chainMarket.marketAddress,
          marketQuestion: chainMarket.question,
          deadline: chainMarket.deadline,
          status: processingStatus,
          auditTrail: [{
            action: "ai_investigation_started",
            actor: req.user._id,
            details: "Factory Owner started the first AI investigation after the published market deadline."
          }]
        });
      } catch (createError) {
        if (createError?.code === 11000) {
          return res.status(409).json({ message: "An investigation record was created concurrently. Refresh and review its status." });
        }
        throw createError;
      }
    }

    const result = await investigateMarketResolution({ chainMarket, record: lockedRecord });
    const version = lockedRecord.investigations.length + 1;
    const investigationStatus = version === 1 ? "submitted" : "resubmitted";
    const updated = await MarketResolutionCase.findOneAndUpdate(
      { _id: lockedRecord._id, status: processingStatus, finalResolvedAt: null },
      {
        $set: { status: "under_review" },
        $push: {
          investigations: {
            version,
            status: investigationStatus,
            recommendation: result.recommendation,
            reasoning: result.reasoning,
            sources: result.sources,
            uncertainties: result.uncertainties,
            supportingSourceIds: result.supportingSourceIds,
            sourceAudit: result.sourceAudit,
            createdAt: new Date()
          },
          auditTrail: {
            action: "ai_suggestion_submitted",
            actor: null,
            details: "AI submitted a " + result.recommendation +
              " recommendation using " + result.sourceAudit.observationCount +
              " verified observation(s). AI did not resolve the market."
          }
        }
      },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(409).json({ message: "The investigation completed but its review state changed. Refresh before taking further action." });

    return res.status(201).json({
      message: "AI investigation completed. Its recommendation is advisory and awaits Factory Owner review.",
      resolutionCase: publicCase(updated)
    });
  } catch (error) {
    if (lockedRecord?._id) {
      await MarketResolutionCase.updateOne(
        { _id: lockedRecord._id, status: processingStatus, finalResolvedAt: null },
        {
          $set: { status: priorStatus },
          $push: {
            auditTrail: {
              action: "ai_investigation_failed",
              actor: req.user?._id || null,
              details: "The AI investigation did not produce a verified suggestion. No market outcome was changed."
            }
          }
        }
      ).catch(() => {});
    }
    const code = typeof error?.code === "string" ? error.code : "RESOLUTION_INVESTIGATION_FAILED";
    if (code.startsWith("RESOLUTION_") && error?.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ code, message: error.message });
    }
    if (code.startsWith("RESOLUTION_AI_") && error?.status === 502) {
      return res.status(502).json({ code, message: "The AI provider returned an invalid investigation response. No suggestion or market outcome was saved." });
    }
    if (code.startsWith("AI_PROVIDER_")) {
      return res.status(503).json({
        code: "AI_SERVICE_UNAVAILABLE",
        message: "The APM AI investigation service is temporarily unavailable. No market outcome was changed."
      });
    }
    return next(error);
  }
});

router.post("/:marketAddress/evidence", async (req, res, next) => {
  try {
    const marketAddress = String(req.params.marketAddress || "");
    if (!addressPattern.test(marketAddress)) return res.status(400).json({ message: "Invalid market address." });
    const title = String(req.body?.title || "").trim();
    const description = String(req.body?.description || "").trim();
    const sourceName = String(req.body?.sourceName || "").trim();
    const url = String(req.body?.url || "").trim();
    if (!title || title.length > 160 || !description || description.length > 3000 ||
        !sourceName || sourceName.length > 120 || url.length > 2048) {
      return res.status(400).json({ message: "Provide a title, explanation, source name and valid source URL within the stated limits." });
    }
    let parsedUrl;
    try { parsedUrl = new URL(url); } catch {
      return res.status(400).json({ message: "Evidence URL must be a valid HTTPS address." });
    }
    if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password) {
      return res.status(400).json({ message: "Evidence URL must use HTTPS and must not contain embedded credentials." });
    }

    const chainMarket = await readVerifiedV2Market(marketAddress);
    if (chainMarket.resolved) return res.status(409).json({ message: "This market is already resolved. Evidence submissions are closed." });
    if (Date.now() >= chainMarket.deadline.getTime()) {
      return res.status(409).json({ message: "The published evidence submission deadline has passed." });
    }

    const record = await MarketResolutionCase.findOneAndUpdate(
      { chainId: chainMarket.chainId, marketAddress: chainMarket.marketAddress, status: { $ne: "final_resolution" } },
      {
        $setOnInsert: {
          chainId: chainMarket.chainId,
          marketAddress: chainMarket.marketAddress,
          marketQuestion: chainMarket.question,
          deadline: chainMarket.deadline,
          status: "evidence_collection"
        },
        $push: {
          evidence: { submittedBy: req.user._id, title, description, sourceName, url, submittedAt: new Date() },
          auditTrail: { action: "evidence_submitted", actor: req.user._id, details: "A user submitted supporting evidence before the published deadline." }
        }
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    const latestEvidence = record.evidence[record.evidence.length - 1];
    try {
      const ownerAccount = await User.findOne({ walletAddress: chainMarket.factoryOwner }).select("_id");
      if (ownerAccount && String(ownerAccount._id) !== String(req.user._id)) {
        await createNotification({
          userId: ownerAccount._id,
          eventKey: "market-evidence:" + chainMarket.chainId + ":" + chainMarket.marketAddress + ":" + latestEvidence._id,
          type: "market_update",
          title: "New market evidence submitted",
          message: "A user submitted evidence for: " + chainMarket.question.slice(0, 180),
          href: "/market/" + chainMarket.marketAddress
        });
      }
    } catch (notificationError) {
      console.error("Could not create market evidence notification:", {
        name: notificationError?.name || "Error",
        code: typeof notificationError?.code === "string" || typeof notificationError?.code === "number" ? notificationError.code : null
      });
    }
    return res.status(201).json({ resolutionCase: publicCase(record) });
  } catch (error) { next(error); }
});

export default router;
