const DEFAULT_MAX_TOKENS = 4096;
const MAX_CONFIGURED_TOKENS = 1_000_000;
const DEFAULT_OPENROUTER_TIMEOUT_MS = 240_000;
const MAX_OPENROUTER_TIMEOUT_MS = 240_000;

const GENERATION_ERROR_MESSAGES = {
  insufficientCredits: "Your OpenRouter account has insufficient available credits. Please add credits or select a free model.",
  rateLimited: "Too many requests. Please wait a moment and try again.",
  unavailable: "This AI model is temporarily unavailable. Please try another model.",
  unauthorized: "OpenRouter authentication failed. Please contact the application administrator.",
  network: "Unable to connect to the AI service. Please try again.",
  generic: "Something went wrong while generating the response. Please try again.",
};

export function getOpenRouterMaxTokens(value) {
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return DEFAULT_MAX_TOKENS;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > MAX_CONFIGURED_TOKENS) return DEFAULT_MAX_TOKENS;
  return parsed;
}

export function getOpenRouterTimeoutMs(value) {
  if (value === undefined || value.trim() === "") return DEFAULT_OPENROUTER_TIMEOUT_MS;
  if (!/^\d+$/.test(value.trim())) {
    throw new Error("OPENROUTER_TIMEOUT_MS must be an integer between 1000 and 240000.");
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1000 || parsed > MAX_OPENROUTER_TIMEOUT_MS) {
    throw new Error("OPENROUTER_TIMEOUT_MS must be an integer between 1000 and 240000.");
  }

  return parsed;
}

export function getGenerationErrorMessage(error) {
  const status = Number(error?.statusCode ?? error?.status ?? error?.response?.status);
  if (status === 402) return GENERATION_ERROR_MESSAGES.insufficientCredits;
  if (status === 429) return GENERATION_ERROR_MESSAGES.rateLimited;
  if (status === 503) return GENERATION_ERROR_MESSAGES.unavailable;
  if (status === 401) return GENERATION_ERROR_MESSAGES.unauthorized;
  if (isNetworkError(error)) return GENERATION_ERROR_MESSAGES.network;
  return GENERATION_ERROR_MESSAGES.generic;
}

function isNetworkError(error) {
  const networkCodes = new Set([
    "ECONNREFUSED",
    "ECONNRESET",
    "EHOSTUNREACH",
    "ENETUNREACH",
    "ETIMEDOUT",
    "UND_ERR_CONNECT_TIMEOUT",
    "UND_ERR_SOCKET",
  ]);

  let current = error;
  for (let depth = 0; current && depth < 4; depth += 1, current = current.cause) {
    if (["ConnectionError", "RequestTimeoutError", "RequestAbortedError"].includes(current.name)) return true;
    if (networkCodes.has(current.code)) return true;
  }

  return error instanceof TypeError && /fetch|network/i.test(error.message || "");
}
