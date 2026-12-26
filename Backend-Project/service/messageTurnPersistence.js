import { createHash } from "node:crypto";

export async function persistGeneratedTurn(operation, persistence) {
  const userMessage = await persistence.upsertMessage("user", operation.content, {});
  const assistantMessage = await persistence.upsertMessage("assistant", operation.generatedReply, operation.usage);

  if (!operation.chatUsageApplied) {
    await persistence.applyChatUsage();
    await persistence.markChatUsageApplied();
    operation.chatUsageApplied = true;
  }

  if (!operation.userUsageApplied) {
    await persistence.applyUserUsage();
    await persistence.markUserUsageApplied();
    operation.userUsageApplied = true;
  }

  await persistence.markCompleted();
  return { userMessage, assistantMessage };
}

export function resolveConversationModel(existingChat, submittedModel) {
  return existingChat ? existingChat.model : submittedModel;
}

export function isValidIdempotencyKey(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(value);
}

export function requestFingerprint(content, model) {
  return createHash("sha256").update(JSON.stringify([content, model])).digest("hex");
}

