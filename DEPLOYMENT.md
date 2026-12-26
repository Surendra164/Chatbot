# Commons Vercel Deployment

Commons uses two Vercel projects connected to the same GitHub repository.

## Frontend project

- Root Directory: `Frontend`
- Framework Preset: `Vite`
- Install Command: leave Vercel's npm auto-detection enabled
- Build Command: `npm run build`
- Output Directory: `dist`
- Node.js Version: `22.x`
- `VITE_API_URL`: set to the backend HTTPS origin for the selected environment. This is a public build-time value, not a secret.

The frontend project uses `Frontend/vercel.json` to serve `index.html` for client-side routes. For local development, leave `VITE_API_URL` unset so the existing Vite proxy sends `/user`, `/chat`, and `/msg` to `http://localhost:3000`.

## Backend project

- Root Directory: `Backend-Project`
- Framework Preset: `Express`
- Install Command: leave Vercel's npm auto-detection enabled
- Build Command and Output Directory: none
- Node.js Version: `22.x`
- Function duration: `300` seconds, configured in `Backend-Project/vercel.json`
- Set `PORT=3000` so the existing listener uses a predictable port.

Set these variables in both Production and Preview, using separate values where appropriate:

| Variable | Production | Preview |
| --- | --- | --- |
| `MONGO_URL` | Production MongoDB connection string | Non-production MongoDB connection string |
| `JWT_SECRET` | Production-only random secret | A different Preview-only random secret |
| `OPENROUTER_API_KEY` | Backend-only OpenRouter key | Preview key or an explicitly approved shared key |
| `FRONTEND_ORIGINS` | Exact production frontend origin, with scheme and no path | Exact Preview frontend origin(s), with scheme and no path |
| `COOKIE_SAME_SITE` | `lax` for same-site custom frontend/API subdomains | `lax` for same-site Preview domains |
| `OPENROUTER_TIMEOUT_MS` | `240000` by default; allowed range is 1000–240000 | `240000` by default; allowed range is 1000–240000 |

For Vercel Preview deployments, use stable branch/custom domains or update the exact frontend origin in the backend Preview environment. Wildcard origins are not accepted. The frontend and API custom domains should share the same site when using `SameSite=Lax`; cross-site hosting requires `COOKIE_SAME_SITE=none`, and the cookie will be Secure.

`OPENROUTER_MAX_TOKENS` is optional and defaults to `4096`. Keep real database URLs, JWT secrets, and OpenRouter keys in Vercel's backend environment settings; never put them in frontend variables or source control.

## Serverless runtime notes

Mongoose reuses the default connection within a warm function instance. Each new function instance still creates its own database connection, so monitor connection counts as the backend scales.

The OpenRouter request timeout defaults to four minutes and the Function limit is five minutes. This leaves time for request persistence and response handling. The OpenRouter SDK's automatic retry policy is disabled for generation; application-level idempotency and client retry behavior remain unchanged.

Conversation summarization is currently launched after the message response without awaiting it. Vercel may stop the function after the response. Reliable continuation should use Vercel's `waitUntil()` integration or a durable job system. `waitUntil()` would not provide durable retries by itself.
