const MAX_ERROR_MESSAGE_LENGTH = 500;

export function safeErrorDetails(error, sensitiveValues = []) {
  const rawMessage = typeof error?.message === "string" ? error.message : "";
  let message = rawMessage;

  for (const value of sensitiveValues.filter((item) => typeof item === "string" && item.length >= 3).sort((a, b) => b.length - a.length)) {
    message = message.split(value).join("[REDACTED_USER_CONTENT]");
  }

  message = message
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/\bauthorization\s*[:=]\s*[^\s,;]+/gi, "authorization: [REDACTED]")
    .replace(/\bsk-(?:or-v1-)?[A-Za-z0-9_-]{16,}\b/gi, "[REDACTED_API_KEY]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[REDACTED_JWT]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, MAX_ERROR_MESSAGE_LENGTH);

  const statusCandidate = error?.status ?? error?.statusCode ?? error?.response?.status;
  const status = Number.isInteger(Number(statusCandidate)) ? Number(statusCandidate) : undefined;
  const codeCandidate = error?.code ?? error?.cause?.code;

  return {
    name: safeLabel(error?.name, "Error"),
    ...(status !== undefined ? { status } : {}),
    ...(codeCandidate !== undefined ? { code: safeLabel(codeCandidate, "unknown") } : {}),
    ...(message ? { message } : {}),
  };
}

function safeLabel(value, fallback) {
  if (typeof value !== "string" && typeof value !== "number") return fallback;
  const label = String(value).replace(/[^A-Za-z0-9_.:-]/g, "_").slice(0, 80);
  return label || fallback;
}
