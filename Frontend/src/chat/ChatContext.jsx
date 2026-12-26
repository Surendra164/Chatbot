import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext.jsx";
import { chatApi } from "./chatApi.js";

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const { expireSession } = useAuth();
  const [chats, setChats] = useState([]);
  const [selectedChatId, setSelectedChatId] = useState(null);
  const [currentChat, setCurrentChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [chatsError, setChatsError] = useState("");
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [conversationError, setConversationError] = useState("");
  const [deletingChatId, setDeletingChatId] = useState(null);
  const [models, setModels] = useState([]);
  const [loadingModels, setLoadingModels] = useState(true);
  const [modelsError, setModelsError] = useState("");
  const [newChatModelId, setNewChatModelId] = useState(() => localStorage.getItem("commons-model") || "");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const conversationRequest = useRef(0);
  const sendInFlight = useRef(false);
  const retryRequest = useRef(null);
  const initialLoadStarted = useRef(false);
  const initialModelLoadStarted = useRef(false);

  const refreshChats = useCallback(async () => {
    setLoadingChats(true);
    setChatsError("");
    try {
      const result = await chatApi.getRecentChats();
      setChats(Array.isArray(result.chats) ? result.chats : []);
      return result.chats || [];
    } catch (error) {
      if (error.status === 401) expireSession();
      setChatsError(error.message || "Could not load recent conversations.");
      throw error;
    } finally {
      setLoadingChats(false);
    }
  }, [expireSession]);

  useEffect(() => {
    if (initialLoadStarted.current) return;
    initialLoadStarted.current = true;
    refreshChats().catch(() => {});
  }, [refreshChats]);

  const refreshModels = useCallback(async () => {
    setLoadingModels(true);
    setModelsError("");
    try {
      const result = await chatApi.getModels();
      const availableModels = Array.isArray(result.models) ? result.models : [];
      setModels(availableModels);
      setNewChatModelId((current) => {
        if (current && availableModels.some((model) => model.id === current)) return current;
        const initial = availableModels[0]?.id || "";
        if (initial) localStorage.setItem("commons-model", initial);
        else localStorage.removeItem("commons-model");
        return initial;
      });
      return availableModels;
    } catch (error) {
      if (error.status === 401) expireSession();
      setModelsError(error.message || "Could not load available models.");
      throw error;
    } finally {
      setLoadingModels(false);
    }
  }, [expireSession]);

  useEffect(() => {
    if (initialModelLoadStarted.current) return;
    initialModelLoadStarted.current = true;
    refreshModels().catch(() => {});
  }, [refreshModels]);

  const selectModel = useCallback((modelId) => {
    if (!modelId || selectedChatId) return;
    setNewChatModelId(modelId);
    localStorage.setItem("commons-model", modelId);
  }, [selectedChatId]);

  const startNewChat = useCallback(() => {
    conversationRequest.current += 1;
    setSelectedChatId(null);
    setCurrentChat(null);
    setMessages([]);
    setLoadingConversation(false);
    setConversationError("");
    setSendError("");
  }, []);

  const openChat = useCallback(async (chatId) => {
    if (selectedChatId === chatId && (currentChat?.chatId === chatId || loadingConversation)) return;
    const requestId = ++conversationRequest.current;
    setSelectedChatId(chatId);
    setCurrentChat(null);
    setMessages([]);
    setLoadingConversation(true);
    setConversationError("");
    setSendError("");

    try {
      const [chat, messageResult] = await Promise.all([
        chatApi.getChat(chatId),
        chatApi.getMessages(chatId),
      ]);
      if (requestId !== conversationRequest.current) return;
      setCurrentChat(chat);
      setMessages(Array.isArray(messageResult.msg) ? messageResult.msg : []);
    } catch (error) {
      if (requestId !== conversationRequest.current) return;
      if (error.status === 401) expireSession();
      setConversationError(error.message || "Could not open this conversation.");
    } finally {
      if (requestId === conversationRequest.current) setLoadingConversation(false);
    }
  }, [currentChat, expireSession, loadingConversation, selectedChatId]);

  const sendMessage = useCallback(async (rawContent) => {
    const content = rawContent.trim();
    if (!content || sendInFlight.current) return false;

    const isNewConversation = !selectedChatId;
    if (isNewConversation && !newChatModelId) {
      setSendError("Choose an available model before starting a conversation.");
      return false;
    }

    const requestFingerprint = JSON.stringify([selectedChatId || "new", isNewConversation ? newChatModelId : "", content]);
    const conversationRequestId = ++conversationRequest.current;
    const existingChatId = selectedChatId;
    sendInFlight.current = true;
    setSending(true);
    setSendError("");

    const persistenceFingerprint = await hashRequestFingerprint(requestFingerprint);
    if (retryRequest.current?.fingerprint !== requestFingerprint) {
      const savedRequest = persistenceFingerprint ? readPendingRequest(persistenceFingerprint) : null;
      retryRequest.current = {
        fingerprint: requestFingerprint,
        id: savedRequest?.id || createRequestId(),
        persistedFingerprint: persistenceFingerprint,
      };
      if (persistenceFingerprint && !savedRequest) savePendingRequest(persistenceFingerprint, retryRequest.current.id);
    }
    const idempotencyKey = retryRequest.current.id;

    const temporaryChatId = `pending-${Date.now()}`;
    const optimisticMessage = {
      _id: temporaryChatId,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };

    if (conversationRequestId === conversationRequest.current) {
      if (isNewConversation) {
        setSelectedChatId(temporaryChatId);
        setCurrentChat({ chatId: temporaryChatId, topic: "New conversation", model: newChatModelId });
      }
      setMessages((existing) => [...existing, optimisticMessage]);
    }

    try {
      const result = isNewConversation
        ? await chatApi.sendNewMessage(content, newChatModelId, idempotencyKey)
        : await chatApi.sendMessage(existingChatId, content, idempotencyKey);

      const chatId = result.chatId || existingChatId;
      const returnedMessages = [result.userMessage, result.assistantMessage].filter(Boolean);
      if (!chatId || returnedMessages.length === 0) {
        throw new Error("The backend returned an incomplete message response. Your draft is still available to retry.");
      }

      if (conversationRequestId === conversationRequest.current) {
        setSelectedChatId(chatId);
        setCurrentChat((current) => ({
          ...current,
          chatId,
          topic: isNewConversation || current?.topic === "New Chat" ? content.slice(0, 40) : current?.topic || "Conversation",
          model: isNewConversation ? newChatModelId : current?.model,
        }));
        setMessages((existing) => [...existing.filter((message) => message._id !== temporaryChatId), ...returnedMessages]);
        setSendError("");
      }

      refreshChats().catch(() => {});
      if (retryRequest.current?.id === idempotencyKey) {
        removePendingRequest(retryRequest.current.persistedFingerprint);
        retryRequest.current = null;
      }
      return true;
    } catch (error) {
      if (conversationRequestId === conversationRequest.current) {
        setMessages((existing) => existing.filter((message) => message._id !== temporaryChatId));
        if (isNewConversation) {
          setSelectedChatId(null);
          setCurrentChat(null);
        }
        if (error.status === 401) expireSession();
        setSendError(error.message || "Could not send your message. Your draft is still available to retry.");
      }
      return false;
    } finally {
      sendInFlight.current = false;
      setSending(false);
    }
  }, [expireSession, newChatModelId, refreshChats, selectedChatId]);

  const deleteChat = useCallback(async (chatId) => {
    setDeletingChatId(chatId);
    try {
      await chatApi.deleteChat(chatId);
      setChats((existing) => existing.filter((chat) => chat._id !== chatId));
      if (selectedChatId === chatId) startNewChat();
    } catch (error) {
      if (error.status === 401) expireSession();
      throw error;
    } finally {
      setDeletingChatId(null);
    }
  }, [expireSession, selectedChatId, startNewChat]);

  return (
    <ChatContext.Provider value={{
      chats,
      selectedChatId,
      currentChat,
      messages,
      loadingChats,
      chatsError,
      loadingConversation,
      conversationError,
      deletingChatId,
      models,
      loadingModels,
      modelsError,
      newChatModelId,
      sending,
      sendError,
      refreshModels,
      selectModel,
      sendMessage,
      refreshChats,
      startNewChat,
      openChat,
      deleteChat,
    }}>
      {children}
    </ChatContext.Provider>
  );
}

function createRequestId() {
  return globalThis.crypto?.randomUUID?.() || `commons-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const PENDING_REQUESTS_KEY = "commons-pending-message-requests";

async function hashRequestFingerprint(value) {
  if (!globalThis.crypto?.subtle) return null;
  try {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

function readPendingRequest(fingerprint) {
  try {
    const entries = JSON.parse(localStorage.getItem(PENDING_REQUESTS_KEY) || "[]");
    return Array.isArray(entries) ? entries.find((entry) => entry.fingerprint === fingerprint) || null : null;
  } catch {
    return null;
  }
}

function savePendingRequest(fingerprint, id) {
  try {
    const entries = JSON.parse(localStorage.getItem(PENDING_REQUESTS_KEY) || "[]");
    const safeEntries = Array.isArray(entries) ? entries.filter((entry) => entry.fingerprint !== fingerprint) : [];
    localStorage.setItem(PENDING_REQUESTS_KEY, JSON.stringify([...safeEntries.slice(-29), { fingerprint, id }]));
  } catch {
    // The current component still retains its request ID if browser storage is unavailable.
  }
}

function removePendingRequest(fingerprint) {
  if (!fingerprint) return;
  try {
    const entries = JSON.parse(localStorage.getItem(PENDING_REQUESTS_KEY) || "[]");
    if (Array.isArray(entries)) {
      localStorage.setItem(PENDING_REQUESTS_KEY, JSON.stringify(entries.filter((entry) => entry.fingerprint !== fingerprint)));
    }
  } catch {
    // A stale non-secret request ID can be ignored if browser storage is unavailable.
  }
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) throw new Error("useChat must be used inside ChatProvider");
  return context;
}
