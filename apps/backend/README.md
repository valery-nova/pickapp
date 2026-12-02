# backend

Hono (TypeScript) REST API for PICKAPP. Owns business rules, the Supabase service key, Clerk token verification, AI calls and receipts. Consumed by `apps/panel` (proxied under `/api`) and `apps/mobile`.

```bash
npm install
npm run dev        # http://localhost:4000, demo mode with no credentials
npm run typecheck
npm test
```

- `src/routes/index.ts`: all HTTP routes. Errors are thrown as `Error("CODE")` and mapped to status codes in `src/lib/api.ts`.
- `src/lib/data/*`: `demo` and `supabase` providers behind `index.ts` (unchanged design).
- `src/lib/live/`: LIVE. `video.ts` (LiveKit tokens, the only provider-specific file), `events.ts` (in-process pub/sub behind the SSE route; one instance only, a shared channel is needed to scale out), `service.ts` (comment posting, copilot replies to questions in live sessions with a per-session cap, buying intents stored as `live.intent` automation logs, deterministic post-LIVE summary).
- Sample photos: `npm run mock:photos` (set `UNSPLASH_ACCESS_KEY` first; free key at unsplash.com/developers). Without photos the generated illustrations (`npm run mock:assets`) are used.
- `src/lib/auth.ts`: Clerk (Bearer token or `__session` cookie) or demo cookie.
- Env: put values in `apps/backend/.env.local` (loaded automatically; real env vars win). Names are unchanged from before the split, so existing credentials copy over as they are:
  - Server: `PORT` (4000), `CORS_ORIGINS`, `PICKAPP_APP_URL`, `PICKAPP_DATA_MODE`, `PICKAPP_AUTH_MODE` (must match the panel), `PICKAPP_DEMO_SEED`.
  - Supabase: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
  - Clerk: `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` (or `CLERK_PUBLISHABLE_KEY`).
  - AI: `PICKAPP_LLM_PROVIDER`, `PICKAPP_LLM_MODEL`, `PICKAPP_LLM_BASE_URL`, `PICKAPP_LLM_API_KEY`, `PICKAPP_AI_ROUTE`.
  - n8n: `N8N_BASE_URL`, `N8N_WEBHOOK_SECRET`.
  - LIVE video (LiveKit): `LIVEKIT_URL` (wss://...), `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`. Without them LIVE still works as chat plus copilot and `POST /live/sessions/:id/token` answers 503.
  - Avalanche Fuji: `AVALANCHE_FUJI_RPC_URL`, `AVALANCHE_FUJI_CHAIN_ID`, `AVALANCHE_FUJI_PRIVATE_KEY`, `AVALANCHE_FUJI_ANCHOR_ADDRESS`, `AVALANCHE_FUJI_EXPLORER_URL`.
- API contract: `packages/contracts/openapi.yaml`; shared DTO types: `packages/contracts/src`.
- Production start uses `tsx` for now (`npm start`); a compiled build is a later hardening step.
