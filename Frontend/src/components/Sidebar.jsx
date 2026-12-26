import { useState } from "react";
import DeleteChatDialog from "./DeleteChatDialog.jsx";

export default function Sidebar(props) {
  const {
    theme, onToggleTheme, isOpen, onClose, user, onLogout, loggingOut, logoutError,
    chats, selectedChatId, loadingChats, chatsError, onRefreshChats, onNewChat,
    onSelectChat, onDeleteChat, deletingChatId,
  } = props;
  const [chatToDelete, setChatToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const displayName = user?.name || "Commons member";
  const userInitials = getInitials(displayName);

  async function confirmDelete() {
    if (!chatToDelete) return;
    setDeleteError("");
    try {
      await onDeleteChat(chatToDelete._id);
      setChatToDelete(null);
    } catch (error) {
      setDeleteError(error.message || "Could not delete this conversation.");
    }
  }

  return (
    <>
      <aside className={"sidebar " + (isOpen ? "sidebar-open" : "")} aria-label="Main navigation">
        <div className="sidebar-topline">
          <a className="brand" href="#workspace" aria-label="Commons home"><span className="brand-mark"><BrandMark /></span><span className="brand-name">commons<span>.</span></span></a>
          <button className="icon-button close-drawer" aria-label="Close navigation" onClick={onClose}><CloseIcon /></button>
        </div>
        <button className="new-chat-button" type="button" onClick={onNewChat}><span className="new-chat-plus" aria-hidden="true">+</span><span>New chat</span><kbd>⌘ K</kbd></button>
        <div className="sidebar-section search-section">
          <div className="section-label">YOUR SPACE</div>
          <div className="search-control" aria-disabled="true" title="Chat search will be added in a later part"><SearchIcon /><span>Search chats</span><kbd>⌘ /</kbd></div>
        </div>
        <section className="sidebar-section recent-section" aria-labelledby="recent-title">
          <div className="recent-heading">
            <h2 id="recent-title" className="section-label">RECENT CHATS</h2>
            <div className="recent-actions">
              <span className="recent-count">{String(chats.length).padStart(2, "0")}</span>
              <button className="recent-refresh" type="button" onClick={onRefreshChats} disabled={loadingChats} aria-label="Refresh recent chats" title="Refresh recent chats">↻</button>
            </div>
          </div>
          <ul className="recent-list" aria-live="polite">
            {loadingChats && <li className="recent-state" role="status"><span className="mini-loader" />Loading conversations…</li>}
            {!loadingChats && chatsError && <li className="recent-state recent-error" role="alert"><span>{chatsError}</span><button type="button" onClick={onRefreshChats}>Retry</button></li>}
            {!loadingChats && !chatsError && chats.length === 0 && <li className="recent-state">No conversations yet. Start a new chat when you’re ready.</li>}
            {!loadingChats && !chatsError && chats.map((chat) => (
              <li className={"recent-item " + (selectedChatId === chat._id ? "recent-active" : "")} key={chat._id}>
                <button className="recent-chat-select" type="button" onClick={() => onSelectChat(chat._id)} aria-current={selectedChatId === chat._id ? "page" : undefined} title={chat.topic || "Untitled conversation"}>
                  <span className="recent-glyph" aria-hidden="true">{selectedChatId === chat._id ? "◒" : "◌"}</span>
                  <span className="recent-chat-copy"><span className="recent-chat-title">{chat.topic || "Untitled conversation"}</span><time>{formatChatDate(chat.updatedAt)}</time></span>
                </button>
                <button className="recent-chat-delete" type="button" onClick={() => { setDeleteError(""); setChatToDelete(chat); }} aria-label={"Delete " + (chat.topic || "conversation")} title="Delete conversation">×</button>
              </li>
            ))}
          </ul>
        </section>
        <div className="sidebar-footer">
          <button className="theme-control" type="button" onClick={onToggleTheme} aria-label={"Switch to " + (theme === "light" ? "dark" : "light") + " mode"}>
            <span className="theme-icon">{theme === "light" ? <MoonIcon /> : <SunIcon />}</span>
            <span>{theme === "light" ? "Dark appearance" : "Light appearance"}</span>
            <span className={"theme-switch " + (theme === "dark" ? "switch-on" : "")} aria-hidden="true"><i /></span>
          </button>
          {logoutError && <p className="sidebar-auth-error" role="alert">{logoutError}</p>}
          <div className="profile-card"><div className="profile-avatar">{userInitials}</div><div className="profile-copy"><strong>{displayName}</strong><span>{user?.email || "Personal workspace"}</span></div><button className="profile-more" type="button" onClick={onLogout} disabled={loggingOut} aria-label="Log out" title="Log out">{loggingOut ? "…" : "↗"}</button></div>
        </div>
      </aside>
      {chatToDelete && <DeleteChatDialog chat={chatToDelete} error={deleteError} loading={deletingChatId === chatToDelete._id} onCancel={() => setChatToDelete(null)} onConfirm={confirmDelete} />}
    </>
  );
}

function getInitials(name = "") { return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "C"; }

function formatChatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const chatDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysAgo = Math.round((today - chatDay) / 86400000);
  if (daysAgo <= 0) return "Today";
  if (daysAgo === 1) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function BrandMark() { return <svg viewBox="0 0 30 30" aria-hidden="true"><path d="M15 3.7v22.6M3.7 15h22.6M7 7l16 16M23 7 7 23" /><circle cx="15" cy="15" r="3.2" /></svg>; }
function SearchIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4"/><path d="m15.5 15.5 4.2 4.2"/></svg>; }
function MoonIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 15.1A8 8 0 0 1 8.9 4.6 8.2 8.2 0 1 0 19.4 15Z" /></svg>; }
function SunIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2.8v2M12 19.2v2M4.8 4.8l1.4 1.4m11.6 11.6 1.4 1.4M2.8 12h2m14.4 0h2M4.8 19.2l1.4-1.4M17.8 6.2l1.4-1.4" /></svg>; }
function CloseIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>; }
