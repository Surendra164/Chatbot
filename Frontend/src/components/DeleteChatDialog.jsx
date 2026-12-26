import { useEffect } from "react";
import { createPortal } from "react-dom";

export default function DeleteChatDialog({ chat, error, loading, onCancel, onConfirm }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !loading) onCancel();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loading, onCancel]);

  return createPortal(
    <div className="delete-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !loading) onCancel(); }}>
      <section className="delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-chat-title">
        <span className="delete-dialog-mark" aria-hidden="true">×</span>
        <p className="delete-dialog-eyebrow">REMOVE CONVERSATION</p>
        <h2 id="delete-chat-title">Delete this chat?</h2>
        <p className="delete-dialog-copy"><strong>{chat.topic || "Untitled conversation"}</strong> and its messages will be permanently removed from your workspace.</p>
        {error && <p className="delete-dialog-error" role="alert">{error}</p>}
        <div className="delete-dialog-actions">
          <button className="delete-cancel-button" type="button" onClick={onCancel} disabled={loading}>Keep chat</button>
          <button className="delete-confirm-button" type="button" onClick={onConfirm} disabled={loading}>{loading ? "Deleting…" : "Delete chat"}</button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
