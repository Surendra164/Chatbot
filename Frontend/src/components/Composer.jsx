import { useRef, useState } from "react";

export default function Composer({ onSend, sending, error }) {
  const [draft, setDraft] = useState("");
  const [validationError, setValidationError] = useState("");
  const submitInFlight = useRef(false);
  const feedback = error || validationError;

  async function submitMessage() {
    if (sending || submitInFlight.current) return;
    const submittedDraft = draft;
    const content = submittedDraft.trim();
    if (!content) {
      setValidationError("Write a message before sending.");
      return;
    }

    setValidationError("");
    submitInFlight.current = true;
    try {
      const sendResult = onSend(content);
      setDraft((current) => current === submittedDraft ? "" : current);
      const sent = await sendResult;
      if (!sent) restoreFailedDraft(submittedDraft);
    } catch {
      restoreFailedDraft(submittedDraft);
    } finally {
      submitInFlight.current = false;
    }
  }

  function restoreFailedDraft(submittedDraft) {
    setDraft((current) => {
      if (!current.trim()) return submittedDraft;
      return `${submittedDraft}\n${current}`;
    });
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submitMessage();
    }
  }

  return (
    <div className="composer-area">
      <div className="composer-box">
        <label className="visually-hidden" htmlFor="message-draft">Write a message</label>
        <textarea
          id="message-draft"
          rows="2"
          value={draft}
          onChange={(event) => { setDraft(event.target.value); setValidationError(""); }}
          onKeyDown={handleKeyDown}
          placeholder="What’s on your mind?"
          aria-describedby={feedback ? "composer-feedback" : undefined}
          aria-invalid={Boolean(feedback)}
        />
        <div className="composer-toolbar">
          <button className="composer-utility" type="button" aria-disabled="true" title="Attachments are not available yet"><AttachmentIcon /><span>Attach</span></button>
          <div className="composer-right"><span className="keyboard-hint">↵</span><button className="send-button" type="button" onClick={submitMessage} disabled={sending || !draft.trim()} aria-label={sending ? "Waiting for AI response" : "Send message"} title={sending ? "Waiting for AI response" : "Send message"}>{sending ? <span className="send-spinner" aria-hidden="true" /> : <ArrowIcon />}</button></div>
        </div>
      </div>
      {feedback && <div className="composer-error" id="composer-feedback" role="alert"><span>{feedback}</span>{error && draft.trim() && <button type="button" onClick={submitMessage} disabled={sending}>Retry</button>}</div>}
      <p className="composer-disclaimer"><span className="disclaimer-mark">✳</span> Commons is a work in progress. AI can make mistakes, so check important details.</p>
    </div>
  );
}

function AttachmentIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.5 12.5 6.7-6.7a3.2 3.2 0 0 1 4.5 4.5l-8.9 8.9a5 5 0 0 1-7.1-7.1l8.6-8.6" /></svg>; }
function ArrowIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6" /></svg>; }
