import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import Chat from "../model/chatSchema.js";
import Message from "../model/messageSchema.js";
import MessageRequest from "../model/messageRequestSchema.js";
import { generateAIResponse } from "../service/openRouterService.js";
import { buildMessagesForAI } from "../utils/chatContext.js";
import { resetUsageIfNeeded, hasTokenLimitReached, addUserTokenUsage } from "../utils/userUsage.js";
import { addChatTokenUsage } from "../utils/tokenUsage.js";
import { updateSummaryIfNeeded } from "../service/summaryService.js";
import { getAvailableModels, isModelInCatalogue } from "../service/modelCatalogService.js";
import { isValidIdempotencyKey, persistGeneratedTurn, requestFingerprint, resolveConversationModel } from "../service/messageTurnPersistence.js";
import { safeErrorDetails } from "../utils/safeErrorLog.js";
import { getGenerationErrorMessage } from "../utils/openRouterGeneration.js";

const REQUEST_LEASE_MS = 10 * 60 * 1000;
const FINALIZATION_LEASE_MS = 10 * 60 * 1000;

export const getMessage = async (req, res) => {
  try {
    const { chatId } = req.params;
    const chat = await Chat.findOne({ _id: chatId, userId: req.user._id });
    if (!chat) {
      return res.status(404).json({ messages: "Chat Not found" });
    }

    const messages = await Message.find({ chatId }).sort({ createdAt: 1 });
    return res.status(200).json({ messages: "Your are all messages are here", msg: messages });
  } catch (error) {
    console.error("[message.get] Request failed", safeErrorDetails(error));
    return res.status(500).json({ messages: "Internal server error" });
  }
};

export const sendMessage = async (req, res) => {
  try {
    const content = req.body?.content;
    const requestedModel = req.body?.model;
    const idempotencyKey = req.get("Idempotency-Key");

    if (typeof content !== "string" || content.trim() === "") {
      return res.status(400).json({ message: "Message content is required" });
    }
    if (!isValidIdempotencyKey(idempotencyKey)) {
      return res.status(400).json({ message: "A valid Idempotency-Key header is required." });
    }

    const trimmedContent = content.trim();
    const requestedChatId = req.params.chatId || null;
    let existingChat = null;
    let model = requestedModel;

    if (requestedChatId) {
      if (!mongoose.Types.ObjectId.isValid(requestedChatId)) {
        return res.status(400).json({ message: "Invalid chat id" });
      }
      existingChat = await Chat.findOne({ _id: requestedChatId, userId: req.user._id });
      if (!existingChat) return res.status(404).json({ message: "Chat not found" });
      model = resolveConversationModel(existingChat, requestedModel);
    } else if (typeof model !== "string" || model.trim() === "" || model.length > 200) {
      return res.status(400).json({ message: "A valid model ID is required for a new conversation." });
    }

    const scope = requestedChatId ? `chat:${requestedChatId}` : "new";
    const fingerprint = requestFingerprint(trimmedContent, model);
    let operation = await MessageRequest.findOne({ userId: req.user._id, scope, idempotencyKey });

    if (operation && operation.fingerprint !== fingerprint) {
      return res.status(409).json({ message: "This request key was already used for different message content." });
    }

    if (operation?.status === "completed") {
      return sendStoredResult(res, operation);
    }

    let generationClaim = null;
    if (!operation) {
      if (!requestedChatId) {
        let availableModels;
        try {
          availableModels = await getAvailableModels();
        } catch (error) {
          console.error("[message.models] Catalogue lookup failed", safeErrorDetails(error));
          return res.status(503).json({ message: "Available models could not be verified right now. Please try again." });
        }
        if (!isModelInCatalogue(model, availableModels)) {
          return res.status(400).json({ message: "That model is unavailable for this account. Choose an available model and try again." });
        }
      }

      await resetUsageIfNeeded(req.user);
      if (hasTokenLimitReached(req.user)) {
        return res.status(429).json({ message: "Token limit reached. Please try after some time.", usage: req.user.usage });
      }

      generationClaim = randomUUID();
      const operationData = {
        userId: req.user._id,
        scope,
        idempotencyKey,
        fingerprint,
        chatId: existingChat?._id || new mongoose.Types.ObjectId(),
        model,
        content: trimmedContent,
        status: "processing",
        claimToken: generationClaim,
        leaseExpiresAt: new Date(Date.now() + REQUEST_LEASE_MS),
      };

      try {
        operation = await MessageRequest.create(operationData);
      } catch (error) {
        if (error?.code !== 11000) throw error;
        operation = await MessageRequest.findOne({ userId: req.user._id, scope, idempotencyKey });
        if (!operation) throw error;
        generationClaim = null;
        if (operation.fingerprint !== fingerprint) {
          return res.status(409).json({ message: "This request key was already used for different message content." });
        }
      }
    }

    if (operation.status === "completed") return await sendStoredResult(res, operation);
    if (operation.status === "generated") {
      return await finishGeneratedRequest(req, res, operation);
    }
    if (operation.status === "finalizing") {
      if (operation.leaseExpiresAt > new Date()) return requestInProgress(res);
      operation = await claimExpiredFinalization(operation);
      if (!operation) return requestInProgress(res);
      return await finishGeneratedRequest(req, res, operation, operation.claimToken);
    }

    if (!generationClaim) {
      await resetUsageIfNeeded(req.user);
      if (hasTokenLimitReached(req.user)) {
        return res.status(429).json({ message: "Token limit reached. Please try after some time.", usage: req.user.usage });
      }
      operation = await claimGeneration(operation);
      if (!operation) return requestInProgress(res);
      generationClaim = operation.claimToken;
    }

    const chatForPrompt = requestedChatId
      ? await Chat.findOne({ _id: operation.chatId, userId: req.user._id })
      : { _id: operation.chatId, userId: req.user._id, model: operation.model, topic: operation.content.slice(0, 40), summary: "", summarizedTillMessageNumber: 0 };
    if (!chatForPrompt) return res.status(404).json({ message: "Chat not found" });

    const oldMessages = requestedChatId
      ? await Message.find({ chatId: operation.chatId }).sort({ createdAt: 1 }).skip(chatForPrompt.summarizedTillMessageNumber || 0)
      : [];
    const messagesForAI = buildMessagesForAI({ chat: chatForPrompt, oldMessages, currentMessage: operation.content });
    let aiResult;
    try {
      aiResult = await generateAIResponse({ model: chatForPrompt.model, messages: messagesForAI });
    } catch (error) {
      await MessageRequest.updateOne(
        { _id: operation._id, status: "processing", claimToken: generationClaim },
        { $set: { status: "retryable" }, $unset: { claimToken: 1, leaseExpiresAt: 1 } },
      );
      console.error("[message.generation] OpenRouter request failed", safeErrorDetails(error, [operation.content]));
      return res.status(502).json({ message: getGenerationErrorMessage(error) });
    }

    const generated = await MessageRequest.updateOne(
      { _id: operation._id, status: "processing", claimToken: generationClaim },
      {
        $set: { status: "generated", generatedReply: aiResult.aiReply, usage: aiResult.usage },
        $unset: { claimToken: 1, leaseExpiresAt: 1 },
      },
    );
    if (generated.matchedCount === 0) {
      const current = await MessageRequest.findById(operation._id);
      if (current?.status === "generated") return await finishGeneratedRequest(req, res, current);
      return requestInProgress(res);
    }

    operation.status = "generated";
    operation.generatedReply = aiResult.aiReply;
    operation.usage = aiResult.usage;
    operation.claimToken = undefined;
    operation.leaseExpiresAt = undefined;
    return await finishGeneratedRequest(req, res, operation);
  } catch (error) {
    console.error("[message.send] Request failed", safeErrorDetails(error, [req.body?.content]));
    return res.status(500).json({ message: "Internal server error" });
  }
};

async function finishGeneratedRequest(req, res, operation, existingFinalizerToken = null) {
  const finalizerToken = existingFinalizerToken || randomUUID();
  let finalizing = operation;
  if (!existingFinalizerToken) {
    const now = new Date();
    finalizing = await MessageRequest.findOneAndUpdate(
      {
        _id: operation._id,
        $or: [
          { status: "generated" },
          { status: "finalizing", leaseExpiresAt: { $lte: now } },
        ],
      },
      { $set: { status: "finalizing", claimToken: finalizerToken, leaseExpiresAt: new Date(now.getTime() + FINALIZATION_LEASE_MS) } },
      { returnDocument: "after" },
    );
  }
  if (!finalizing) {
    const current = await MessageRequest.findById(operation._id);
    if (current?.status === "completed") return sendStoredResult(res, current);
    return requestInProgress(res);
  }

  try {
    const chat = finalizing.scope === "new"
      ? await Chat.findOneAndUpdate(
        { _id: finalizing.chatId, userId: finalizing.userId },
        { $setOnInsert: { _id: finalizing.chatId, userId: finalizing.userId, model: finalizing.model, topic: finalizing.content.slice(0, 40) } },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
      )
      : await Chat.findOne({ _id: finalizing.chatId, userId: finalizing.userId });

    if (!chat) {
      await releaseFinalization(finalizing._id, finalizerToken);
      return res.status(404).json({ message: "Chat not found" });
    }

    if (finalizing.scope !== "new") {
      await Chat.updateOne(
        { _id: chat._id, userId: finalizing.userId, topic: "New Chat" },
        { $set: { topic: finalizing.content.slice(0, 40) } },
      );
    }

    const appliedMarker = finalizing._id.toString();
    const { userMessage, assistantMessage } = await persistGeneratedTurn(finalizing, {
      upsertMessage: (role, content, usage) => upsertMessage(finalizing, chat._id, role, content, usage),
      applyChatUsage: () => addChatTokenUsage(chat, finalizing.usage, appliedMarker),
      applyUserUsage: () => addUserTokenUsage({ _id: finalizing.userId }, finalizing.usage.totalTokens, appliedMarker),
      markChatUsageApplied: async () => {
        const result = await MessageRequest.updateOne({ _id: finalizing._id, status: "finalizing", claimToken: finalizerToken }, { $set: { chatUsageApplied: true } });
        if (result.matchedCount === 0) throw new Error("Conversation usage stage was not saved.");
      },
      markUserUsageApplied: async () => {
        const result = await MessageRequest.updateOne({ _id: finalizing._id, status: "finalizing", claimToken: finalizerToken }, { $set: { userUsageApplied: true } });
        if (result.matchedCount === 0) throw new Error("Account usage stage was not saved.");
      },
      markCompleted: async () => {
        const completed = await MessageRequest.updateOne(
          { _id: finalizing._id, status: "finalizing", claimToken: finalizerToken },
          {
            $set: { status: "completed", chatId: chat._id },
            $unset: { content: 1, generatedReply: 1, claimToken: 1, leaseExpiresAt: 1 },
          },
        );
        if (completed.matchedCount === 0) throw new Error("Message request could not be marked complete.");
      },
    });

    const response = makeMessageResponse(chat._id, userMessage, assistantMessage);
    void updateSummaryIfNeeded(chat._id).catch(() => console.error("Conversation summarization failed."));
    return res.status(201).json(response);
  } catch (error) {
    console.error("[message.finalize] Persistence failed", safeErrorDetails(error, [finalizing?.content]));
    await releaseFinalization(finalizing._id, finalizerToken);
    return res.status(500).json({ message: "Message persistence is incomplete. Retry the same request to safely finish it." });
  }
}

async function upsertMessage(operation, chatId, role, content, usage) {
  const filter = {
    userId: operation.userId,
    chatId,
    requestId: operation.idempotencyKey,
    role,
  };
  try {
    return await Message.findOneAndUpdate(
      filter,
      { $setOnInsert: { ...filter, content, usage } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const existing = await Message.findOne(filter);
    if (!existing) throw error;
    return existing;
  }
}

async function sendStoredResult(res, operation) {
  const savedMessages = await Message.find({
    userId: operation.userId,
    chatId: operation.chatId,
    requestId: operation.idempotencyKey,
  }).sort({ createdAt: 1 });
  const userMessage = savedMessages.find((message) => message.role === "user");
  const assistantMessage = savedMessages.find((message) => message.role === "assistant");
  if (!userMessage || !assistantMessage) {
    return res.status(500).json({ message: "The saved message response is incomplete. Retry this request." });
  }
  return res.status(200).json(makeMessageResponse(operation.chatId, userMessage, assistantMessage));
}

function makeMessageResponse(chatId, userMessage, assistantMessage) {
  return {
    message: "Message sent successfully",
    chatId,
    reply: assistantMessage.content,
    usage: assistantMessage.usage,
    userMessage,
    assistantMessage,
  };
}

async function claimGeneration(operation) {
  const now = new Date();
  const claimToken = randomUUID();
  return MessageRequest.findOneAndUpdate(
    {
      _id: operation._id,
      $or: [
        { status: "retryable" },
        { status: "processing", leaseExpiresAt: { $lte: now } },
      ],
    },
    { $set: { status: "processing", claimToken, leaseExpiresAt: new Date(now.getTime() + REQUEST_LEASE_MS) } },
    { returnDocument: "after" },
  );
}

async function claimExpiredFinalization(operation) {
  const now = new Date();
  return MessageRequest.findOneAndUpdate(
    { _id: operation._id, status: "finalizing", leaseExpiresAt: { $lte: now } },
    { $set: { claimToken: randomUUID(), leaseExpiresAt: new Date(now.getTime() + FINALIZATION_LEASE_MS) } },
    { returnDocument: "after" },
  );
}

function releaseFinalization(operationId, claimToken) {
  return MessageRequest.updateOne(
    { _id: operationId, status: "finalizing", claimToken },
    { $set: { status: "generated" }, $unset: { claimToken: 1, leaseExpiresAt: 1 } },
  );
}

function requestInProgress(res) {
  return res.status(409).json({ message: "This message request is still processing. Retry it shortly with the same request key." });
}
