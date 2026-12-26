const prompts = [
  { number: "01", title: "Explain a concept", detail: "Make a big idea feel simple.", icon: "✳", style: "prompt-clay" },
  { number: "02", title: "Debug my code", detail: "Find the snag and fix the flow.", icon: "{ }", style: "prompt-sage" },
  { number: "03", title: "Design a schema", detail: "Shape your data with care.", icon: "⌘", style: "prompt-lavender" },
  { number: "04", title: "Compare answers", detail: "See different perspectives side by side.", icon: "⇄", style: "prompt-sand" },
];

export default function WelcomeScreen() {
  return (
    <section className="welcome-screen" aria-labelledby="welcome-title">
      <div className="welcome-kicker"><span className="kicker-line" />A more considered way to work with AI<span className="kicker-line" /></div>
      <div className="welcome-emblem" aria-hidden="true"><span>✳</span><i className="emblem-orbit orbit-left"/><i className="emblem-orbit orbit-right"/></div>
      <h1 id="welcome-title">Your ideas. Every AI.<br /><em>One workspace.</em></h1>
      <p className="welcome-subtitle">A shared space for curious minds and capable models.<br className="desktop-break" /> Start with a thought and see where it takes you.</p>
      <div className="prompt-grid" aria-label="Suggested prompts">{prompts.map((prompt) => <article className="prompt-card" key={prompt.number}><div className={`prompt-icon ${prompt.style}`} aria-hidden="true">{prompt.icon}</div><div className="prompt-copy"><div className="prompt-title-row"><h2>{prompt.title}</h2><span>{prompt.number}</span></div><p>{prompt.detail}</p></div><span className="prompt-arrow" aria-hidden="true">↗</span></article>)}</div>
    </section>
  );
}
