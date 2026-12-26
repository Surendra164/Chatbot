import { randomUUID } from "node:crypto";
import Chat from "../model/chatSchema.js";
import Message from "../model/messageSchema.js";
import { generateAIResponse } from "./openRouterService.js";
import { addUserTokenUsage } from "../utils/userUsage.js";

const SUMMARY_CHUNK_SIZE = 20;
const SUMMARY_LOCK_MS = 2 * 60 * 1000;

export const updateSummaryIfNeeded = async (chatId) => {
  const lockId = randomUUID();
  const now = new Date();
  const chat = await Chat.findOneAndUpdate(
    {
      _id: chatId,
      $expr: {
        $gte: [
          { $subtract: [{ $ifNull: ["$messageCount", 0] }, { $ifNull: ["$summarizedTillMessageNumber", 0] }] },
          SUMMARY_CHUNK_SIZE,
        ],
      },
      $or: [
        { summaryLockUntil: null },
        { summaryLockUntil: { $lte: now } },
      ],
    },
    { $set: { summaryLockId: lockId, summaryLockUntil: new Date(now.getTime() + SUMMARY_LOCK_MS) } },
    { returnDocument: "after" },
  );

  if (!chat) return false;
  const summarizedFrom = chat.summarizedTillMessageNumber || 0;

  try {
    const messagesToSummarize = await Message.find({ chatId: chat._id })
      .sort({ createdAt: 1 })
      .skip(summarizedFrom)
      .limit(SUMMARY_CHUNK_SIZE);

    if (messagesToSummarize.length === 0) {
      await releaseSummaryLock(chat._id, lockId);
      return false;
    }

    const summaryMessages = [
      {
        role: "system",
        content: "Summarize the conversation. Keep important context, user goals, decisions, and unresolved doubts. Do not add extra information.",
      },
      { role: "user", content: `Previous summary: ${chat.summary || "No previous summary yet."}` },
      ...messagesToSummarize.map((message) => ({ role: message.role, content: message.content })),
      { role: "user", content: "Summarize the above conversation." },
    ];

    const { aiReply, usage } = await generateAIResponse({ model: chat.model, messages: summaryMessages });
    const summarizedThrough = summarizedFrom + messagesToSummarize.length;
    const usageMarker = `summary:${chat._id}:${summarizedThrough}`;

    await addUserTokenUsage({ _id: chat.userId }, usage.totalTokens, usageMarker);
    const updateResult = await Chat.updateOne(
      { _id: chat._id, summaryLockId: lockId, summarizedTillMessageNumber: summarizedFrom },
      {
        $set: {
          summary: aiReply,
          summaryUpdatedAt: new Date(),
          summarizedTillMessageNumber: summarizedThrough,
        },
        $inc: {
          "usage.promptTokens": usage.promptTokens,
          "usage.completionTokens": usage.completionTokens,
          "usage.totalTokens": usage.totalTokens,
        },
        $unset: { summaryLockId: 1, summaryLockUntil: 1 },
      },
    );

    if (updateResult.matchedCount > 0) {
      return true;
    }
    return false;
  } catch (error) {
    await releaseSummaryLock(chat._id, lockId);
    throw error;
  }
};

function releaseSummaryLock(chatId, lockId) {
  return Chat.updateOne(
    { _id: chatId, summaryLockId: lockId },
    { $unset: { summaryLockId: 1, summaryLockUntil: 1 } },
  );
}
