import "dotenv/config";
import { openAiProvider } from "../src/services/openAiProvider.js";

if (typeof openAiProvider !== "function") {
  console.error("Live OpenAI smoke test cannot run: configure OPENAI_API_KEY on the backend and restart the process.");
  process.exit(1);
}

try {
  const result = await openAiProvider({
    system: "You are performing a connectivity check only. Do not provide commodity prices, market predictions, or financial advice.",
    question: "Reply with one short sentence confirming that the APM Agro AI service connection is working.",
    approvedContext: { purpose: "live_connectivity_check", commodityData: "not_requested" }
  });

  if (!result?.answer) throw new Error("OpenAI returned no text output.");
  console.log("LIVE OPENAI API SMOKE TEST PASSED");
  console.log("Model:", process.env.OPENAI_MODEL || "gpt-6.2-sol");
  console.log("A response was received successfully. No API key or response content was printed.");
} catch {
  console.error("LIVE OPENAI API SMOKE TEST FAILED. Check the backend secret, model access, API billing, and OpenAI project limits.");
  process.exitCode = 1;
}
