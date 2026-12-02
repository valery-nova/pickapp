# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

PICKAPP MVP: social-commerce copilot for women entrepreneurs (store, AI product sheets, public catalog, inventory-grounded sales assistant, orders with transactional reservations, LIVE sessions, analytics, n8n hooks). Business case: `BUSINESS CASE - PICKAPP.pdf` (outside the repo). The git root is the inner `pickapp/` folder (the outer `pickapp/` is just a wrapper). Phased plan: `docs/ARCHITECTURE_PLAN.md` (Phases 1 to 4 built; see the notes on what is unverified).

## Layout

- `apps/backend`: Hono REST API (TypeScript). All business rules, data providers, AI, auth verification, receipts.
- `apps/panel`: Next.js 16 UI only (public store + entrepreneur dashboard). No database, no secrets other than Clerk keys.
- `apps/mobile`: native Flutter app (provider + `PickappRepository` over `ApiClient`); see its README.
- `packages/contracts`: shared DTO/domain types (`src/`, type-only) and `openapi.yaml`.
- `supabase/migrations`, `n8n/workflows`, `docs/`.

Each app has its own `package.json`; there are no npm workspaces. Run commands inside the app folder.

## Commands

From the repo root: `npm run dev` starts backend and panel together (`scripts/dev.mjs`, no dependencies), `npm run dev:share` serves a production build reachable on the network, `npm run setup` installs both apps. Team guide: `docs/DEV_SETUP.md`. Without a database the backend saves its in-memory data to `apps/backend/.data/demo-db.json` (`src/lib/demo/persistence.ts`; `PICKAPP_DATA_FILE=off` disables it), so accounts and stores survive restarts.

```bash
# backend (http://localhost:4000, runs with zero credentials)
cd apps/backend && npm install && npm run dev
npm run typecheck && npm test
npx vitest run tests/critical.test.ts -t "name"   # single test

# panel (http://localhost:3000, proxies /api/* to BACKEND_URL, default http://localhost:4000)
cd apps/panel && npm install && npm run dev
npm run lint && npm run build

# mobile (needs the backend; Android emulator reaches the host at 10.0.2.2)
cd apps/mobile && flutter pub get && flutter analyze && flutter test
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000
```

Start the backend before the panel. The panel build does not need the backend running.

## Next.js warning

`apps/panel/AGENTS.md` states this is Next.js 16.x with breaking changes versus training data. Read the relevant guide in `apps/panel/node_modules/next/dist/docs/` before writing Next code. `src/proxy.ts` (not `middleware.ts`) is the request interceptor and only activates Clerk when both Clerk keys are set.

## Architecture

- **Request path**: browser calls same-origin `/api/*` on the panel; `next.config.ts` rewrites it to the backend (cookies pass through). Panel server components use `src/lib/backend.ts` (`backendGet`, `getMe`), which forwards cookies when `auth: true`. Mobile calls the backend directly (demo cookie kept by `ApiClient`; `tokenProvider` is the hook for a Clerk Bearer token, not wired yet).
- **Panel UX**: `/dashboard` is `DashboardShell` (tabs Mi tienda / Pedidos / LIVE / Resumen via `?tab=`, plus a first-steps checklist). "Mi tienda" is `StoreBuilder`: garment grid and one modal form (photo resized client-side, price, type chips, sizes as product variants, stock as absolute `initial_stock`, visible toggle). API error codes become Spanish sentences in `src/lib/errors.ts`; keep UI copy in plain language for non-technical entrepreneurs. The page background is forced light (the cards assume dark text).
- **Orders and logo UX**: the "Pedidos" tab is `OrdersManager` (sales register: KPIs, status filters with counts, search, table on desktop and cards on mobile, detail panel with timeline and WhatsApp link, CSV export). The next-step buttons mirror the backend transition table; keep them in sync with `ORDER_TRANSITIONS` in the data layer. `OrderDTO` carries `customer_phone`, `confirmed_at`, `paid_at`. The logo is changed from the dashboard header (`LogoUploader`: `/api/upload` then `PATCH /api/businesses/me`; empty string removes it) and optionally at onboarding. The UI must not say "demo": the in-memory engine still exists internally until Supabase is configured.
- **Demo showcase data**: `apps/backend/src/lib/demo/mock-catalog.ts` defines five stores (Casa Nova, Aurora Beauty, Essence Parfums, Glow Lab, Bloom Natural) with products, sample orders and brand marks; `store.ts` seeds from it. Logos, covers and product illustrations are generated SVGs in `apps/backend/public/mock` (`npm run mock:assets` in the backend; no fonts or filters so Flutter's `flutter_svg` renders them), served by the backend at `/mock/*` and proxied by the panel. Casa Nova's four products are relied on by tests: keep their names, order and stock. Sample owners log in with `<store>@pickapp.local` (Casa Nova: `demo@pickapp.local`). Real photos: `npm run mock:photos` in the backend downloads one Unsplash photo per product through the official API (needs `UNSPLASH_ACCESS_KEY`, resumable because demo keys allow 50 requests/hour) into `public/mock/photos` with `CREDITS.md`; `mockProductUrl` then prefers the `.jpg` over the SVG, so restart the backend to reseed.
- **Auth** (`apps/backend/src/lib/auth.ts`): in Clerk mode the backend verifies a Bearer token or the `__session` cookie with `@clerk/backend`; otherwise it uses the demo cookie `pickapp_demo_session`. `PICKAPP_AUTH_MODE` must agree in backend and panel (panel only uses it to pick the sign-in UI).
- **Dual data provider** (`apps/backend/src/lib/data/index.ts`): every operation dispatches to `demo.ts` (in-memory seeded store, `src/lib/demo/store.ts`) or `supabase.ts` per `env.dataMode`. A new operation needs: types in `packages/contracts/src/contracts.ts`, both implementations, the dispatcher, then a route in `src/routes/index.ts`.
- **Errors**: throw `Error("CODE")`; `src/lib/api.ts` maps codes to HTTP status (`VALIDATION_ERROR:*` and `INVALID_JSON` are 400) and `src/app.ts` `onError` renders `{ error }`.
- **Tenant isolation**: clients never send a trusted `business_id`; the server resolves ownership from the session (`requireBusiness`). Keep this in every new route.
- **Contracts**: panel and backend import types via the `@pickapp/contracts` tsconfig alias. It is type-only, so always `import type`. Update `openapi.yaml` when routes change.
- **AI** (`apps/backend/src/lib/ai.ts`): product drafts and assistant replies through an OpenAI-compatible API or n8n, strict JSON validation; `conversations.ts` persists chats.
- **Avalanche Fuji**: `GET /api/orders/:id/receipt` gives a SHA-256 receipt with no personal data; on-chain anchoring needs Fuji credentials and is inactive.
- **LIVE** (`apps/backend/src/lib/live/`): video via LiveKit tokens (`video.ts`), `GET /live/sessions/:id/events` is SSE backed by an in-process bus (`events.ts`, single instance), `service.ts` posts comments, runs the copilot on questions while a session is `live` (replies appear as comments by "Asistente PICKAPP"), stores buying intents as `live.intent` automation logs and builds the post-LIVE summary. The web panel still polls comments. `n8n/workflows/*.json` are exportable workflows (`docs/n8n.md`).

## Environment

Backend values go in `apps/backend/.env.local` (loaded by `src/server.ts`; variable list in `apps/backend/README.md`). Panel needs `BACKEND_URL` (default localhost:4000), `PICKAPP_AUTH_MODE`, and the Clerk keys in `apps/panel/.env.local`. Names are unchanged from before the split. `PICKAPP_DEMO_SEED=false` starts the demo store empty (default seeds `Casa Nova` at `/store/casa-nova`). If the panel is deployed on Vercel, its Root Directory must be `apps/panel` and `BACKEND_URL` must point to a deployed backend.

## Not implemented

Real payment provider, multi-instance LIVE events, on-chain Fuji anchoring, Clerk sign-in and push notifications in the mobile app, LIVE video verified on a real device (needs `LIVEKIT_*`), LIVE in the web panel beyond polling.
