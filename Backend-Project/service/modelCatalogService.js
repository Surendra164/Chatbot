const MODEL_CATALOGUE_URL = "https://openrouter.ai/api/v1/models/user";
const CACHE_DURATION_MS = 5 * 60 * 1000;

let cachedModels = null;
let cacheExpiresAt = 0;
let catalogueRequest = null;

export class ModelCatalogueError extends Error {
  constructor() {
    super("The model catalogue is unavailable.");
    this.name = "ModelCatalogueError";
  }
}

export async function getAvailableModels() {
  if (cachedModels && Date.now() < cacheExpiresAt) return cachedModels;
  if (catalogueRequest) return catalogueRequest;

  catalogueRequest = loadModelCatalogue();
  try {
    const models = await catalogueRequest;
    cachedModels = models;
    cacheExpiresAt = Date.now() + CACHE_DURATION_MS;
    return models;
  } finally {
    catalogueRequest = null;
  }
}

export function isModelInCatalogue(modelId, models) {
  return typeof modelId === "string"
    && modelId.length > 0
    && modelId.length <= 200
    && Array.isArray(models)
    && models.some((model) => model?.id === modelId);
}

async function loadModelCatalogue() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new ModelCatalogueError();

  try {
    const response = await fetch(MODEL_CATALOGUE_URL, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) throw new ModelCatalogueError();
    const result = await response.json();
    if (!Array.isArray(result?.data)) throw new ModelCatalogueError();
    return result.data;
  } catch {
    throw new ModelCatalogueError();
  }
}
