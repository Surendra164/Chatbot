import User from "../model/userSchema.js";

export const resetUsageIfNeeded = async (user) => {
  const now = new Date();
  await User.updateOne(
    { _id: user._id, "usage.resetAt": { $lte: now } },
    { $set: { "usage.tokenUsed": 0, "usage.resetAt": new Date(Date.now() + 5 * 60 * 60 * 1000) } },
  );
  const latestUser = await User.findById(user._id).select("usage");
  if (latestUser) user.usage = latestUser.usage;
};

export const hasTokenLimitReached = (user) => {
  return user.usage.tokenUsed >= user.usage.tokenLimit;
};

export const addUserTokenUsage = async (user, totalTokens, requestMarker) => {
  const filter = { _id: user._id };
  const update = {
    $inc: {
      "usage.tokenUsed": totalTokens,
      "usage.totalTokenUsed": totalTokens,
    },
  };

  if (requestMarker) {
    filter.appliedRequestIds = { $ne: requestMarker };
    update.$addToSet = { appliedRequestIds: requestMarker };
  }

  const result = await User.updateOne(filter, update);
  if (result.matchedCount > 0 || !requestMarker) return true;

  const alreadyApplied = await User.exists({ _id: user._id, appliedRequestIds: requestMarker });
  if (alreadyApplied) return false;
  throw new Error("Could not apply account usage.");
};

