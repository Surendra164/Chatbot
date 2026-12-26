import test from "node:test";
import assert from "node:assert/strict";
import {
  getGenerationErrorMessage,
  getOpenRouterMaxTokens,
  getOpenRouterTimeoutMs,
} from "../utils/openRouterGeneration.js";

test("OpenRouter output token setting accepts positive integers and falls back safely", () => {
  assert.equal(getOpenRouterMaxTokens("4096"), 4096);
  assert.equal(getOpenRouterMaxTokens("65536"), 65536);
  assert.equal(getOpenRouterMaxTokens(undefined), 4096);
  assert.equal(getOpenRouterMaxTokens("0"), 4096);
  assert.equal(getOpenRouterMaxTokens("4.5"), 4096);
  assert.equal(getOpenRouterMaxTokens("1000001"), 4096);
});

test("OpenRouter timeout is configurable and remains below the 300 second Function limit", () => {
  assert.equal(getOpenRouterTimeoutMs(undefined), 240_000);
  assert.equal(getOpenRouterTimeoutMs("120000"), 120_000);
  assert.equal(getOpenRouterTimeoutMs("240000"), 240_000);
  assert.throws(() => getOpenRouterTimeoutMs("240001"), /between 1000 and 240000/);
  assert.throws(() => getOpenRouterTimeoutMs("invalid"), /between 1000 and 240000/);
});

test("OpenRouter HTTP failures map to safe user-facing messages", () => {
  assert.equal(getGenerationErrorMessage({ statusCode: 402 }), "Your OpenRouter account has insufficient available credits. Please add credits or select a free model.");
  assert.equal(getGenerationErrorMessage({ statusCode: 429 }), "Too many requests. Please wait a moment and try again.");
  assert.equal(getGenerationErrorMessage({ statusCode: 503 }), "This AI model is temporarily unavailable. Please try another model.");
  assert.equal(getGenerationErrorMessage({ statusCode: 401 }), "OpenRouter authentication failed. Please contact the application administrator.");
  assert.equal(getGenerationErrorMessage({ statusCode: 500, message: "private provider response" }), "Something went wrong while generating the response. Please try again.");
});

test("OpenRouter connection failures get a network message", () => {
  assert.equal(getGenerationErrorMessage({ name: "ConnectionError" }), "Unable to connect to the AI service. Please try again.");
  assert.equal(getGenerationErrorMessage({ cause: { code: "ECONNRESET" } }), "Unable to connect to the AI service. Please try again.");
});
