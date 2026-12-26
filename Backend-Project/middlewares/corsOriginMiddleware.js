const allowedMethods = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]);
const allowedHeaders = new Set(["content-type", "idempotency-key"]);

export function parseAllowedOrigins(value) {
  const origins = new Set();

  for (const entry of value.split(",").map((origin) => origin.trim()).filter(Boolean)) {
    let parsed;
    try {
      parsed = new URL(entry);
    } catch {
      throw new Error(`FRONTEND_ORIGINS contains an invalid origin: ${entry}`);
    }

    if (
      !["http:", "https:"].includes(parsed.protocol) ||
      parsed.origin !== entry ||
      parsed.username ||
      parsed.password
    ) {
      throw new Error(`FRONTEND_ORIGINS entries must be exact origins without paths: ${entry}`);
    }

    origins.add(entry);
  }

  return origins;
}

const localDevelopmentOrigins = "http://localhost:5173,http://127.0.0.1:5173";
const configuredOrigins = process.env.FRONTEND_ORIGINS;
const originValue = configuredOrigins?.trim() || (
  process.env.NODE_ENV === "production" ? "" : localDevelopmentOrigins
);
const allowedOrigins = parseAllowedOrigins(originValue);

if (process.env.NODE_ENV === "production" && allowedOrigins.size === 0) {
  throw new Error("FRONTEND_ORIGINS must contain at least one exact frontend origin in production.");
}

function requestHeader(req, name) {
  if (typeof req.get === "function") return req.get(name);
  return req.headers?.[name.toLowerCase()];
}

export default function corsOriginMiddleware(req, res, next) {
  const origin = requestHeader(req, "Origin");
  res.vary("Origin");

  if (origin) {
    if (!allowedOrigins.has(origin)) {
      return res.status(403).json({ message: "Origin is not allowed." });
    }

    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
  }

  if (req.method === "OPTIONS" && origin) {
    res.vary("Access-Control-Request-Method");
    res.vary("Access-Control-Request-Headers");

    const requestedMethod = requestHeader(req, "Access-Control-Request-Method")?.toUpperCase();
    const requestedHeaders = (requestHeader(req, "Access-Control-Request-Headers") || "")
      .split(",")
      .map((header) => header.trim().toLowerCase())
      .filter(Boolean);

    if (
      (requestedMethod && !allowedMethods.has(requestedMethod)) ||
      requestedHeaders.some((header) => !allowedHeaders.has(header))
    ) {
      return res.status(403).json({ message: "CORS preflight request is not allowed." });
    }

    res.setHeader("Access-Control-Allow-Methods", [...allowedMethods].join(", "));
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Idempotency-Key");
    return res.status(204).end();
  }

  // Browser requests with an Origin must be allow-listed. Requests without an
  // Origin remain available to command-line tools and other non-browser clients.
  return next();
}
