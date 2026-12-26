export class AuthApiError extends Error {
  constructor(message, status, backendJson = false) {
    super(message);
    this.name = "AuthApiError";
    this.status = status;
    this.backendJson = backendJson;
  }
}

const apiBaseUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "") || "";

export async function apiRequest(path, options = {}) {
  const url = apiBaseUrl ? `${apiBaseUrl}/${path.replace(/^\/+/, "")}` : path;
  let response;
  try {
    response = await fetch(url, {
      ...options,
      credentials: "include",
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new AuthApiError("Can’t reach the backend. Check that it is running on localhost:3000.", 0);
  }

  let data = {};
  const responseText = await response.text();
  const backendJson = response.headers.get("content-type")?.includes("application/json") || false;
  if (backendJson && responseText) {
    try { data = JSON.parse(responseText); } catch { /* Keep the standard fallback message. */ }
  }

  if (!response.ok) {
    const message = data.message || data.messages || responseText.trim() || `The backend returned an error (${response.status}). Please try again.`;
    throw new AuthApiError(message, response.status, backendJson);
  }
  return data;
}

export const authApi = {
  profile: () => apiRequest("/user/profile"),
  login: (credentials) => apiRequest("/user/login", { method: "POST", body: JSON.stringify(credentials) }),
  signup: (details) => apiRequest("/user/signup", { method: "POST", body: JSON.stringify(details) }),
  logout: () => apiRequest("/user/logout", { method: "POST", body: "{}" }),
};
