import test from "node:test";
import assert from "node:assert/strict";
import { safeErrorDetails } from "../utils/safeErrorLog.js";

test("safe error details retain status and code while redacting credentials and user content", () => {
  const details = safeErrorDetails({
    name: "OpenRouterError",
    statusCode: 502,
    code: "UPSTREAM_FAILURE",
    message: "Prompt text: keep this private; Bearer abc.def.ghi sk-or-v1-12345678901234567890",
  }, ["keep this private"]);

  assert.equal(details.name, "OpenRouterError");
  assert.equal(details.status, 502);
  assert.equal(details.code, "UPSTREAM_FAILURE");
  assert.equal(details.message.includes("keep this private"), false);
  assert.equal(details.message.includes("abc.def.ghi"), false);
  assert.equal(details.message.includes("sk-or-v1-12345678901234567890"), false);
  assert.match(details.message, /\[REDACTED_USER_CONTENT\]/);
});

test("safe error details can read HTTP status from a response object", () => {
  assert.deepEqual(safeErrorDetails({ response: { status: 429 }, message: "rate limited" }), {
    name: "Error",
    status: 429,
    message: "rate limited",
  });
});
