import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { requestAssistantAnswer, validateAssistantQuestion } from "../services/aiAssistant.js";
import { buildApprovedCommodityContext } from "../services/aiCommodityContext.js";
import { openAiProvider } from "../services/openAiProvider.js";

/**
 * Creates the AI routes with server-side dependencies.
 * Production uses the configured OpenAI Responses API provider; tests may inject
 * a provider to verify route behavior without calling external services.
 */
export function createAiRouter({
  authMiddleware = requireAuth,
  provider = openAiProvider,
  contextBuilder = buildApprovedCommodityContext
} = {}) {
  const router = Router();

  router.get("/status", authMiddleware, (_req, res) => {
    const configured = typeof provider === "function";
    return res.json({
      available: configured,
      provider: configured ? "openai" : null,
      reason: configured ? null : "provider_not_configured"
    });
  });

  router.post("/chat", authMiddleware, async (req, res) => {
    const validation = validateAssistantQuestion(req.body?.question);
    if (!validation.valid) {
      return res.status(400).json({ code: validation.code, message: validation.message });
    }

    try {
      if (typeof provider !== "function") {
        const result = await requestAssistantAnswer({ question: validation.question, provider });
        return res.json(result);
      }

      // Only the authenticated server-side profile can select the approved data scope.
      const approvedContext = await contextBuilder({ user: req.user });
      const result = await requestAssistantAnswer({
        question: validation.question,
        provider,
        approvedContext
      });
      return res.json(result);
    } catch (error) {
      if (error.code === "AI_PROVIDER_NOT_CONFIGURED") {
        return res.status(503).json({
          code: error.code,
          message: "The APM AI Assistant is being securely configured. Please try again later."
        });
      }
      const safeCodes = new Set([
        "AI_PROVIDER_TIMEOUT",
        "AI_PROVIDER_RATE_LIMITED",
        "AI_PROVIDER_UPSTREAM_UNAVAILABLE"
      ]);
      const status = safeCodes.has(error.code) ? 503 : 502;
      console.error("APM AI assistant request failed.");
      return res.status(status).json({
        code: "AI_SERVICE_UNAVAILABLE",
        message: "The APM AI Assistant is temporarily unavailable."
      });
    }
  });

  return router;
}

export default createAiRouter();
