import { useEffect, useRef } from "react";

export default function ConversationView({ chat, messages, loading, error, sending, onRetry }) {
  const messageArea = useRef(null);

  useEffect(() => {
    if (messageArea.current && !loading) messageArea.current.scrollTop = messageArea.current.scrollHeight;
  }, [messages, loading, sending]);

  return (
    <section className="conversation-view" aria-label={chat?.topic || "Conversation"}>
      <header className="conversation-heading">
        <span className="conversation-kicker">CONVERSATION</span>
        <h1>{loading ? "Opening conversation…" : chat?.topic || "Conversation"}</h1>
      </header>
      <div className="conversation-messages" ref={messageArea} aria-live="polite">
        {loading && <div className="conversation-loading" role="status"><span className="loading-dots"><i /><i /><i /></span><span>Loading messages…</span></div>}
        {!loading && error && <div className="conversation-feedback" role="alert"><span className="feedback-mark">!</span><p>{error}</p><button type="button" onClick={onRetry}>Try again</button></div>}
        {!loading && !error && messages.length === 0 && <div className="conversation-empty"><span className="empty-mark">✳</span><h2>A quiet start</h2><p>This conversation doesn’t have any messages yet.</p></div>}
        {!loading && !error && messages.map((message) => <MessageBubble key={message._id} message={message} />)}
        {!loading && !error && sending && <div className="thinking-indicator" role="status"><span className="loading-dots"><i /><i /><i /></span><span>Commons is thinking…</span></div>}
      </div>
    </section>
  );
}

function MessageBubble({ message }) {
  const isUser = message.role === "user";
  return (
    <article className={`message-row ${isUser ? "message-from-user" : "message-from-assistant"}`}>
      <div className={`message-avatar ${isUser ? "message-user-avatar" : "message-assistant-avatar"}`} aria-hidden="true">{isUser ? "Y" : "✳"}</div>
      <div className="message-body">
        <div className="message-meta"><strong>{isUser ? "You" : "Commons"}{!isUser && <span>ASSISTANT</span>}</strong>{message.createdAt && <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>}{!isUser && Number.isFinite(message.usage?.totalTokens) && <span className="message-token-usage">{message.usage.totalTokens.toLocaleString()} tokens</span>}</div>
        <div className="message-content">{message.content}</div>
      </div>
    </article>
  );
}

function formatTime(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
}
