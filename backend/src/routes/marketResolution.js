import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import MarketResolutionCase from "../models/MarketResolutionCase.js";
import { isFactoryOwner, readVerifiedV2Market } from "../services/marketResolutionChain.js";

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
    finalResolvedAt: record.finalResolvedAt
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
        question: chainMarket.question,
        deadline: chainMarket.deadline,
        resolved: chainMarket.resolved
      },
      isFactoryOwner: isFactoryOwner(req.user, chainMarket),
      resolutionCase: publicCase(record)
    });
  } catch (error) { next(error); }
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
    return res.status(201).json({ resolutionCase: publicCase(record) });
  } catch (error) { next(error); }
});

export default router;
