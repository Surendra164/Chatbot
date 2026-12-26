import mongoose from "mongoose";

const messageRequestSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  scope: { type: String, required: true },
  idempotencyKey: { type: String, required: true },
  fingerprint: { type: String, required: true },
  chatId: { type: mongoose.Schema.Types.ObjectId, ref: "Chat", required: true },
  model: { type: String, required: true },
  content: { type: String },
  generatedReply: { type: String },
  usage: {
    promptTokens: { type: Number, default: 0 },
    completionTokens: { type: Number, default: 0 },
    totalTokens: { type: Number, default: 0 },
  },
  status: {
    type: String,
    enum: ["processing", "generated", "finalizing", "retryable", "completed"],
    default: "processing",
  },
  claimToken: { type: String },
  leaseExpiresAt: { type: Date },
  chatUsageApplied: { type: Boolean, default: false },
  userUsageApplied: { type: Boolean, default: false },
}, { timestamps: true });

messageRequestSchema.index({ userId: 1, scope: 1, idempotencyKey: 1 }, { unique: true });

const MessageRequest = mongoose.model("MessageRequest", messageRequestSchema);

export default MessageRequest;
