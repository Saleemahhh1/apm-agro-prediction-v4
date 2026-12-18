import test from "node:test";
import assert from "node:assert/strict";
import {
  createOpenAiProvider,
  OPENAI_RESPONSES_URL
} from "../src/services/openAiProvider.js";

function response(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  };
}

test("OpenAI provider sends a Responses API request with storage disabled", async () => {
  let captured;
  const provider = createOpenAiProvider({
    apiKey: "test-secret",
    model: "gpt-6.2-sol",
    fetchImpl: async (url, options) => {
      captured = { url, options, body: JSON.parse(options.body) };
      return response(200, {
        output: [{ type: "message", content: [{ type: "output_text", text: "Verified-context explanation." }] }]
      });
    }
  });

  const result = await provider({
    system: "APM safety policy",
    question: "Explain this price",
    approvedContext: { source: "FAO GIEWS FPMA" }
  });

  assert.equal(result.answer, "Verified-context explanation.");
  assert.equal(captured.url, OPENAI_RESPONSES_URL);
  assert.equal(captured.options.method, "POST");
  assert.equal(captured.options.headers.Authorization, "Bearer test-secret");
  assert.equal(captured.body.model, "gpt-6.2-sol");
  assert.equal(captured.body.store, false);
  assert.equal(captured.body.max_output_tokens, 1000);
  assert.match(captured.body.input, /FAO GIEWS FPMA/);
});

test("OpenAI provider refuses to initialize without a key or model", () => {
  assert.equal(createOpenAiProvider({ apiKey: "", model: "gpt-6.2-sol" }), null);
  assert.equal(createOpenAiProvider({ apiKey: "secret", model: "" }), null);
});

test("OpenAI provider maps upstream failures to safe internal error codes", async () => {
  const provider = createOpenAiProvider({
    apiKey: "test-secret",
    model: "gpt-6.2-sol",
    fetchImpl: async () => response(429, { error: { message: "private upstream detail" } })
  });

  await assert.rejects(
    provider({ system: "policy", question: "question", approvedContext: {} }),
    error => error.code === "AI_PROVIDER_RATE_LIMITED" &&
      !error.message.includes("private upstream detail")
  );
});

test("OpenAI provider rejects oversized context before making a network request", async () => {
  let calls = 0;
  const provider = createOpenAiProvider({
    apiKey: "test-secret",
    model: "gpt-6.2-sol",
    fetchImpl: async () => { calls += 1; return response(200, {}); }
  });

  await assert.rejects(
    provider({ system: "policy", question: "question", approvedContext: { payload: "x".repeat(16_001) } }),
    error => error.code === "AI_CONTEXT_TOO_LARGE"
  );
  assert.equal(calls, 0);
});
