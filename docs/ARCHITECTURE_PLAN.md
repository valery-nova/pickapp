# PICKAPP: target structure and phases

Source: `BUSINESS CASE - PICKAPP.pdf` plus the current code. Status: proposal, nothing has been moved yet.

## 1. Context (what the business case says)

- Social commerce copilot for women entrepreneurs in Bolivia. Freemium model.
- Five pillars: AI-assisted catalog, LIVE shopping, AI sales copilot grounded in catalog and inventory, orders and inventory, indicators and recommendations.
- Explicit statement: PICKAPP is **not** "another social network". It connects promotion, customer service and business management.
- Stack in the case: Clerk (auth), Supabase (data), n8n (automation), LLM.
- Risks it names: data quality, per-business isolation, AI must not invent prices or stock, dependence on external services.

## 2. Current state

- One Next.js 16 app holds the public store, the entrepreneur panel and all API routes (`src/app/api/*`).
- Domain logic lives in `src/lib/data/*` (demo and Supabase providers), `ai.ts`, `avalanche-fuji*.ts`.
- `mobile/` is a Flutter **WebView wrapper** of the web app. It has a hardcoded `trycloudflare.com` default for `API_BASE_URL`, which is a temporary tunnel.
- Credentials are environment variables only (`.env.example` is committed, real values are not). Nothing in this plan requires reading or rewriting them.

## 3. Opinion: Flutter, social network, TikTok

**Flutter for the app: yes.** One codebase, strong Android reach (the main device in the target market), good camera and media support. But a WebView wrapper cannot do LIVE, push notifications or a good camera flow. The app must become native Flutter screens that call the backend API.

**Social network: no, not as a product goal.** The business case rejects it. Build a light discovery layer (feed of live sessions and products, follow a store, share) and keep commerce as the core.

**"Live TikTok inside the platform": not possible as stated.** TikTok does not let third parties host or embed its LIVE inside another app. Realistic options, to be confirmed against TikTok for Developers docs in Phase 5:

| Goal | Approach |
| --- | --- |
| LIVE inside PICKAPP | Own LIVE with a streaming provider (LiveKit, Agora or Mux). Do not build video infrastructure yourself. |
| Reach TikTok audience | Share-out (deep links, share sheet) and restream via RTMP if the account has a stream key. |
| Show TikTok content in the store | Embed videos (oEmbed). |
| Connect a TikTok account | Login Kit, optional. Content posting needs app review. |
| Read TikTok LIVE comments into the copilot | No official API. Do not rely on it. |

## 4. Target structure (monorepo, same git root)

```
pickapp/
  apps/
    backend/            # REST API: auth check, domain, AI, orders, live, receipts
      src/
        modules/        # products, inventory, orders, live, assistant, analytics, businesses
        infra/          # supabase, clerk, llm, n8n, avalanche
        http/           # routes, middleware, error mapping
      tests/
    panel/              # Next.js: public store + entrepreneur dashboard (UI only)
      src/app, src/components
    mobile/             # Flutter native app
      lib/
        core/           # api client, auth, routing, theme
        features/       # catalog, orders, assistant, live, store
  packages/
    contracts/          # OpenAPI spec + zod schemas; generates TS types and a Dart client
  supabase/migrations/  # unchanged
  n8n/workflows/        # unchanged
  docs/
  .github/workflows/    # one pipeline per app
```

Rules:
- `backend` owns business rules and the Supabase service key. `panel` and `mobile` never touch the database directly.
- The server resolves `business_id` from the session. Clients never send it (existing invariant, keep it).
- `contracts` is the single source of truth, so web and Flutter cannot drift apart.
- Backend language: TypeScript, reusing the current zod validation, data providers and tests. A rewrite in another language adds risk with no business gain.
- Demo mode (`PICKAPP_DATA_MODE=demo`) stays in the backend, so the app runs with zero credentials.

## 5. Credentials: how they stay safe

- No `.env*` file is read, printed, deleted or committed during the move.
- Before Phase 1: copy the real `.env.local` to a safe location outside the repo.
- After the move: copy it (not move) into `apps/backend/` and `apps/panel/`, keeping the same variable names. Each app gets its own `.env.example` listing only what it needs:
  - backend: Supabase service key, Clerk secret, LLM, n8n, Avalanche.
  - panel: Clerk publishable key, `NEXT_PUBLIC_*`, backend URL.
  - mobile: backend URL via `--dart-define`, Clerk publishable key.
- Replace the hardcoded `trycloudflare.com` default in `mobile` with a required `--dart-define`.

## 6. Phases

Each phase ends green: `npm test` and `npm run build` pass, and demo mode still runs.

0. **Safety net.** You commit the current state and tag it; back up the real env files. Exit: restore point exists.
1. **(Done) Restructure without behavior change.** Move the Next app to `apps/panel`, `mobile` to `apps/mobile`, create empty `apps/backend` and `packages/contracts`. Use `git mv` to keep history. Fix paths, CI and scripts. Exit: web works exactly as before.
2. **(Done) Extract backend.** Deviations from the sketch above: the backend keeps the flat `src/lib` + `src/routes/index.ts` layout (the `modules/` and `infra/` split is a later refactor), starts with `tsx` instead of a compiled build, `packages/contracts` shares types through a tsconfig alias instead of npm workspaces, and `openapi.yaml` lists routes only (field schemas still live in the TypeScript types). Validation errors now return 400 instead of 500. Move `src/lib/data`, `ai.ts`, validation, conversations, Avalanche and the API routes into `apps/backend`. Panel calls it over HTTP. Write the OpenAPI contract. Backend verifies the Clerk token. Exit: panel works against the backend, tenant-isolation tests pass.
3. **(Done except Clerk sign-in and push) Native Flutter MVP.** Delivered: demo sign-in, business setup, dashboard, product creation with AI draft and photo upload, inventory adjust, orders with status changes, customer store browsing, ordering and AI assistant chat. Pending from this phase: Clerk sign-in spike and push notifications (both need external credentials or projects). Auth, store setup, product creation with AI draft, catalog, orders, inventory, assistant chat. Push notifications for new purchase intent. Exit: an entrepreneur runs a day of sales from the phone.
4. **(Built; pending a real LiveKit account and device test) Real LIVE.** Delivered: LiveKit token endpoint (host publishes, viewers subscribe), SSE for comments/status/intents (instead of Supabase Realtime, so web and mobile share one channel; single instance), copilot answering questions during a live with a rate cap, buying intents stored and pushed to the host, deterministic post-LIVE summary, Flutter host/viewer/summary screens. Not verified: actual video over LiveKit (needs `LIVEKIT_*` credentials and a device). The web panel still polls comments. Streaming provider in the backend (tokens, rooms), host and viewer screens in Flutter, realtime comments (Supabase Realtime instead of polling), copilot answering availability questions from catalog and inventory, post-LIVE summary. Exit: the business-case example flow (size M question) works end to end.
5. **Social layer and TikTok.** Discovery feed, follow store, share links, oEmbed in catalog, optional TikTok Login Kit, RTMP restream. Exit: a LIVE can be announced and simulcast without losing orders attribution.
6. **Pilot and premium.** Pilot with a small group of entrepreneurs, KPIs from section 10 of the case, freemium gating, real payment provider, optional on-chain receipt anchoring. Exit: first paid subscription.

## 7. Open risks

- Clerk Flutter support is young. Verify it in a spike at the start of Phase 3. Fallback: web-based sign-in flow returning a token.
- LIVE cost per viewer-minute. Pick the provider with a free tier and a spending cap.
- TikTok API access is subject to review and regional limits. Treat it as an enhancement, never a dependency.
