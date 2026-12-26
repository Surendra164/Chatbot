
import openRouter from "../config/openRouter.js";
import { getOpenRouterMaxTokens } from "../utils/openRouterGeneration.js";

const maxCompletionTokens = getOpenRouterMaxTokens(process.env.OPENROUTER_MAX_TOKENS);

export const generateAIResponse = async ({ model, messages }) => {
  const completion = await openRouter.chat.send({
    chatRequest: {
      model,
      messages,
      max_completion_tokens: maxCompletionTokens,
    },
  });

  const aiReply = completion.choices[0]?.message?.content;

  if (!aiReply) {
    throw new Error("AI response is empty");
  }

  const promptTokens = completion.usage?.promptTokens || 0;
  const completionTokens = completion.usage?.completionTokens || 0;

  return {
    aiReply,
    usage: {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
    },
  };
};
