import { apiRequest } from "../auth/authApi.js";

export const chatApi = {
  getRecentChats: () => apiRequest("/chat/getRecentChat"),
  getModels: () => apiRequest("/chat/models"),
  getChat: (chatId) => apiRequest(`/chat/${encodeURIComponent(chatId)}`),
  getMessages: (chatId) => apiRequest(`/msg/${encodeURIComponent(chatId)}`),
  sendNewMessage: (content, model, requestId) => apiRequest("/msg", { method: "POST", headers: { "Idempotency-Key": requestId }, body: JSON.stringify({ content, model }) }),
  sendMessage: (chatId, content, requestId) => apiRequest(`/msg/${encodeURIComponent(chatId)}`, { method: "POST", headers: { "Idempotency-Key": requestId }, body: JSON.stringify({ content }) }),
  deleteChat: (chatId) => apiRequest(`/chat/${encodeURIComponent(chatId)}`, { method: "DELETE" }),
};
