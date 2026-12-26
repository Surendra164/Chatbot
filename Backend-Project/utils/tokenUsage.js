import Chat from "../model/chatSchema.js";

export const addChatTokenUsage = async (chat, usage, requestMarker) => {
  const filter = { _id: chat._id, userId: chat.userId };
  const update = {
    $inc: {
      messageCount: 2,
      "usage.promptTokens": usage.promptTokens,
      "usage.completionTokens": usage.completionTokens,
      "usage.totalTokens": usage.totalTokens,
    },
  };

  if (requestMarker) {
    filter.appliedRequestIds = { $ne: requestMarker };
    update.$addToSet = { appliedRequestIds: requestMarker };
  }

  const result = await Chat.updateOne(filter, update);
  if (result.matchedCount > 0 || !requestMarker) return true;

  const alreadyApplied = await Chat.exists({ _id: chat._id, userId: chat.userId, appliedRequestIds: requestMarker });
  if (alreadyApplied) return false;
  throw new Error("Could not apply conversation usage.");
};

