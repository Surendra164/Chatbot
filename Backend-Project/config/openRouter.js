import { OpenRouter } from "@openrouter/sdk";
import { getOpenRouterTimeoutMs } from "../utils/openRouterGeneration.js";

if(!process.env.OPENROUTER_API_KEY){
    throw new Error("Open Router API Key is Missing");
}

const openRouter = new OpenRouter({
    apiKey: process.env.OPENROUTER_API_KEY,
    timeoutMs: getOpenRouterTimeoutMs(process.env.OPENROUTER_TIMEOUT_MS),
    retryConfig: { strategy: "none" },
});

export default openRouter;
