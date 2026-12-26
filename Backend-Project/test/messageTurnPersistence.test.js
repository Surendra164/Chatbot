import test from "node:test";
import assert from "node:assert/strict";
import Message from "../model/messageSchema.js";
import MessageRequest from "../model/messageRequestSchema.js";
import { persistGeneratedTurn, resolveConversationModel, isValidIdempotencyKey, requestFingerprint } from "../service/messageTurnPersistence.js";

test("idempotency keys are validated and request fingerprints include content and model", () => {
  assert.equal(isValidIdempotencyKey("commons_12345678"), true);
  assert.equal(isValidIdempotencyKey("short"), false);
  assert.equal(isValidIdempotencyKey("bad key with spaces"), false);
  assert.notEqual(requestFingerprint("hello", "provider/model-a"), requestFingerprint("hello", "provider/model-b"));
  assert.notEqual(requestFingerprint("hello", "provider/model-a"), requestFingerprint("hello again", "provider/model-a"));
});

test("existing conversations always use their stored model", () => {
  assert.equal(resolveConversationModel({ model: "provider/saved-model" }, "provider/new-selection"), "provider/saved-model");
  assert.equal(resolveConversationModel(null, "provider/new-selection"), "provider/new-selection");
});

test("retry after a partial message write completes the pair without duplicating usage", async () => {
  const operation = {
    _id: "request-record-1",
    idempotencyKey: "commons_request_123",
    content: "Explain this",
    generatedReply: "Actual saved response",
    usage: { promptTokens: 5, completionTokens: 7, totalTokens: 12 },
    chatUsageApplied: false,
    userUsageApplied: false,
  };
  const messages = new Map();
  const chatApplied = new Set();
  const userApplied = new Set();
  let chatTokenTotal = 0;
  let userTokenTotal = 0;
  let failAssistantOnce = true;

  const persistence = {
    async upsertMessage(role, content, usage) {
      if (role === "assistant" && failAssistantOnce) {
        failAssistantOnce = false;
        throw new Error("simulated partial-write failure");
      }
      const key = `${operation.idempotencyKey}:${role}`;
      if (!messages.has(key)) messages.set(key, { role, content, usage });
      return messages.get(key);
    },
    async applyChatUsage() {
      if (!chatApplied.has(operation._id)) {
        chatApplied.add(operation._id);
        chatTokenTotal += operation.usage.totalTokens;
      }
    },
    async markChatUsageApplied() { operation.chatUsageApplied = true; },
    async applyUserUsage() {
      if (!userApplied.has(operation._id)) {
        userApplied.add(operation._id);
        userTokenTotal += operation.usage.totalTokens;
      }
    },
    async markUserUsageApplied() { operation.userUsageApplied = true; },
    async markCompleted() { operation.completed = true; },
  };

  await assert.rejects(persistGeneratedTurn(operation, persistence), /partial-write/);
  assert.equal(messages.size, 1);
  assert.equal(chatTokenTotal, 0);
  assert.equal(userTokenTotal, 0);

  const result = await persistGeneratedTurn(operation, persistence);
  assert.equal(messages.size, 2);
  assert.equal(result.assistantMessage.content, "Actual saved response");
  assert.equal(chatTokenTotal, 12);
  assert.equal(userTokenTotal, 12);

  await persistGeneratedTurn(operation, persistence);
  assert.equal(messages.size, 2);
  assert.equal(chatTokenTotal, 12);
  assert.equal(userTokenTotal, 12);
});

test("database schemas enforce unique idempotency request and message-role keys", () => {
  const messageIndexes = Message.schema.indexes();
  const requestIndex = messageIndexes.find(([keys, options]) => keys.requestId === 1 && options.unique);
  assert.ok(requestIndex);
  assert.equal(requestIndex[1].partialFilterExpression.requestId.$type, "string");

  const operationIndex = MessageRequest.schema.indexes().find(([keys, options]) => keys.idempotencyKey === 1 && options.unique);
  assert.ok(operationIndex);
  assert.equal(operationIndex[0].userId, 1);
  assert.equal(operationIndex[0].scope, 1);
});
