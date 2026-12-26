import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth/AuthContext.jsx";
import { ChatProvider, useChat } from "./chat/ChatContext.jsx";
import AuthPage from "./components/AuthPage.jsx";
import Sidebar from "./components/Sidebar.jsx";
import WelcomeScreen from "./components/WelcomeScreen.jsx";
import ModelPanel from "./components/ModelPanel.jsx";
import Composer from "./components/Composer.jsx";
import ConversationView from "./components/ConversationView.jsx";

function getInitialTheme() {
  const savedTheme = localStorage.getItem("commons-theme");
  if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getPath() {
  const path = window.location.pathname.replace(/\/+$/, "");
  return path || "/";
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [path, setPath] = useState(getPath);
  const { status, user, sessionError, checkSession } = useAuth();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("commons-theme", theme);
  }, [theme]);

  useEffect(() => {
    const handlePopState = () => setPath(getPath());
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = useCallback((target, replace = false) => {
    const nextPath = target.replace(/\/+$/, "") || "/";
    if (replace) window.history.replaceState({}, "", nextPath);
    else window.history.pushState({}, "", nextPath);
    setPath(nextPath);
  }, []);

  useEffect(() => {
    if (status === "checking" || status === "error") return;
    if (user && path !== "/") navigate("/", true);
    else if (!user && path !== "/login" && path !== "/signup") navigate("/login", true);
  }, [navigate, path, status, user]);

  const toggleTheme = () => setTheme((current) => current === "light" ? "dark" : "light");

  if (status === "checking") return <SessionScreen theme={theme} title="Opening your workspace…" />;
  if (status === "error") return <SessionScreen theme={theme} title="We couldn’t check your session." detail={sessionError} onRetry={checkSession} />;
  if (user && path !== "/") return <SessionScreen theme={theme} title="Taking you to your workspace…" />;
  if (!user) {
    const mode = path === "/signup" ? "signup" : "login";
    return <AuthPage mode={mode} theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} />;
  }

  return <ChatProvider><Workspace user={user} theme={theme} onToggleTheme={toggleTheme} onNavigate={navigate} /></ChatProvider>;
}

function Workspace({ user, theme, onToggleTheme, onNavigate }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const { logout } = useAuth();
  const {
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
    refreshChats,
    refreshModels,
    selectModel,
    sendMessage,
    startNewChat,
    openChat,
    deleteChat,
  } = useChat();

  async function handleLogout() {
    setLogoutError("");
    setLoggingOut(true);
    try {
      await logout();
      onNavigate("/login", true);
    } catch (error) {
      setLogoutError(error.message || "Could not sign out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  function handleNewChat() {
    startNewChat();
    setSidebarOpen(false);
  }

  function handleSelectChat(chatId) {
    setSidebarOpen(false);
    openChat(chatId);
  }

  return (
    <div className="app-frame">
      <Sidebar
        theme={theme}
        onToggleTheme={onToggleTheme}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={user}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        logoutError={logoutError}
        chats={chats}
        selectedChatId={selectedChatId}
        loadingChats={loadingChats}
        chatsError={chatsError}
        onRefreshChats={() => refreshChats().catch(() => {})}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onDeleteChat={deleteChat}
        deletingChatId={deletingChatId}
      />
      {sidebarOpen && <button className="drawer-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <main className="main-workspace">
        <header className="workspace-header">
          <button className="icon-button mobile-menu-button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><MenuIcon /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-divider">/</span><strong>{currentChat?.topic || (selectedChatId ? "Conversation" : "New conversation")}</strong></div>
          <div className="header-right"><span className="workspace-status"><span /> Workspace preview</span><div className="header-avatar" aria-label={`Profile: ${user.name}`}>{initials(user.name)}</div></div>
        </header>
        <div className="work-area">
          <section className="conversation-column" aria-label="Chat workspace">
            {selectedChatId
              ? <ConversationView chat={currentChat} messages={messages} loading={loadingConversation} error={conversationError} sending={sending} onRetry={() => openChat(selectedChatId)} />
              : <WelcomeScreen />}
            <Composer onSend={sendMessage} sending={sending} error={sendError} />
          </section>
          <ModelPanel
            isOpen={modelsOpen}
            onToggle={() => setModelsOpen((open) => !open)}
            models={models}
            loading={loadingModels}
            error={modelsError}
            onRetry={() => refreshModels().catch(() => {})}
            selectedModelId={selectedChatId ? currentChat?.model : newChatModelId}
            onSelectModel={selectModel}
            selectionLocked={Boolean(selectedChatId)}
            conversationLoading={Boolean(selectedChatId && loadingConversation)}
          />
        </div>
      </main>
    </div>
  );
}

function SessionScreen({ theme, title, detail, onRetry }) {
  return (
    <main className="session-screen" data-theme={theme}>
      <div className="session-card"><span className="session-mark">✳</span><h1>{title}</h1>{detail && <p role="alert">{detail}</p>}{onRetry && <button type="button" onClick={onRetry}>Try again</button>}</div>
    </main>
  );
}

function initials(name = "") {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "C";
}

function MenuIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>; }
