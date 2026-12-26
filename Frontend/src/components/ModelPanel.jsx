import { useMemo, useState } from "react";

export default function ModelPanel({
  isOpen,
  onToggle,
  models,
  loading,
  error,
  onRetry,
  selectedModelId,
  onSelectModel,
  selectionLocked,
  conversationLoading,
}) {
  const [query, setQuery] = useState("");
  const selectedModel = models.find((model) => model.id === selectedModelId);
  const filteredModels = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    if (!search) return models;
    return models.filter((model) => `${model.name || ""} ${getProvider(model)}`.toLocaleLowerCase().includes(search));
  }, [models, query]);

  return (
    <aside className={`model-panel ${isOpen ? "model-panel-open" : ""}`} aria-label="Model selection">
      <button className="model-panel-toggle" type="button" onClick={onToggle} aria-expanded={isOpen}>
        <span><span className="panel-sparkle" aria-hidden="true">✳</span> Model selection</span><span className="panel-chevron" aria-hidden="true">⌄</span>
      </button>
      <div className="model-panel-content">
        <div className="panel-heading"><div><span className="section-label">YOUR AI TOOLKIT</span><h2>Choose a model</h2></div><span className="model-count">{models.length}</span></div>
        <p className="panel-intro">{selectionLocked ? "This conversation keeps its original model." : "Choose the model for your next conversation."}</p>

        <label className="model-search">
          <SearchIcon />
          <span className="visually-hidden">Search models by name or provider</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search models or providers" type="search" />
          {query && <button type="button" aria-label="Clear model search" onClick={() => setQuery("")}>×</button>}
        </label>

        <div className="model-list" aria-label="Available models" aria-busy={loading}>
          {loading && <div className="model-state" role="status"><span className="mini-loader" />Loading available models…</div>}
          {!loading && error && <div className="model-state model-state-error" role="alert"><span>{error}</span><button type="button" onClick={onRetry}>Try again</button></div>}
          {!loading && !error && filteredModels.length === 0 && <div className="model-state">{models.length ? "No models match your search." : "No models are available for this OpenRouter account."}</div>}
          {!loading && !error && filteredModels.map((model) => {
            const selected = model.id === selectedModelId;
            return (
              <button
                className={`model-card model-card-button ${selected ? "model-card-selected" : ""}`}
                key={model.id}
                type="button"
                disabled={selectionLocked}
                aria-pressed={selected}
                title={selectionLocked ? "Start a new chat to select a different model" : `Select ${model.name || model.id}`}
                onClick={() => { if (!selectionLocked) onSelectModel(model.id); }}
              >
                <span className="provider-avatar provider-dynamic" aria-hidden="true">{getProvider(model).slice(0, 1).toUpperCase()}</span>
                <span className="model-card-copy">
                  <span className="model-name-line"><span className="model-name">{model.name || model.id}</span>{selected && <span className="model-selected-tag">SELECTED</span>}</span>
                  <span className="provider-name">{getProvider(model)}</span>
                  {model.description && <span className="model-description">{model.description}</span>}
                </span>
                <span className={`model-radio ${selected ? "radio-selected" : ""}`} aria-hidden="true">{selected && <i />}</span>
              </button>
            );
          })}
        </div>

        <section className="model-details" aria-live="polite" aria-label="Selected model details">
          <span className="model-details-label">{conversationLoading ? "CURRENT CONVERSATION" : selectionLocked ? "CONVERSATION MODEL" : "SELECTED MODEL"}</span>
          {conversationLoading ? <p className="model-details-empty">Loading the conversation’s model…</p> : selectedModelId ? (
            <>
              <h3>{selectedModel?.name || selectedModelId}</h3>
              <p className="model-details-provider">{selectedModel ? getProvider(selectedModel) : selectedModelId}</p>
              {selectedModel?.description && <p className="model-details-description">{selectedModel.description}</p>}
              <dl className="model-specs">
                {Number.isFinite(selectedModel?.context_length) && <div><dt>Context</dt><dd>{formatContext(selectedModel.context_length)}</dd></div>}
                {selectedModel?.pricing && <>
                  {selectedModel.pricing.prompt !== undefined && <div><dt>Input</dt><dd>{formatPrice(selectedModel.pricing.prompt)}</dd></div>}
                  {selectedModel.pricing.completion !== undefined && <div><dt>Output</dt><dd>{formatPrice(selectedModel.pricing.completion)}</dd></div>}
                </>}
              </dl>
              {!selectedModel && <p className="model-details-empty">This model is not in the current available catalogue.</p>}
            </>
          ) : <p className="model-details-empty">{selectionLocked ? "No model information is available for this conversation." : "Select a model for your next conversation."}</p>}
        </section>
        <div className="panel-foot"><span className="foot-status-dot" />Live OpenRouter catalogue</div>
      </div>
    </aside>
  );
}

function getProvider(model) {
  if (model?.provider) return model.provider;
  const providerId = model?.id?.split("/")[0];
  if (!providerId) return "OpenRouter";
  return providerId.split(/[-_]/).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function formatContext(value) {
  return `${new Intl.NumberFormat().format(value)} tokens`;
}

function formatPrice(value) {
  const price = Number(value);
  if (!Number.isFinite(price) || price < 0) return "Dynamic";
  return `$${(price * 1_000_000).toLocaleString(undefined, { maximumFractionDigits: 2 })} / 1M tokens`;
}

function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4" /><path d="m15.5 15.5 4.2 4.2" /></svg>;
}
