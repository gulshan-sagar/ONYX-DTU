---
last_mapped_commit: 95ab53c21f040e6938c3256c4ec25a0528eb593c
last_mapped_at: 2026-12-26
---
<!-- refreshed: 2026-12-26 -->
# External Integrations

**Analysis Date:** 2026-12-26

## APIs & External Services

**Generative AI (Google Gemini / Gemma REST API):**
- Google Generative Language API — Multimodal match screenshot parsing/telemetry extraction and platform Q&A assistant.
  - Endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}` (called server-side via native `fetch` in `apps/api/src/analytics/routes.ts`).
  - SDK/Client: None (direct REST `POST` fetch; no Google GenAI SDK installed).
  - Route proxy: `POST /api/organisations/:organisationId/analyzer/analyze` (guarded by `requireOrganisationPermission("org:view")`).
  - Auth: `GEMINI_API_KEY` (server-side only; returns HTTP `503` if unset).
  - Model configuration mismatch:
    - Server (`apps/api/src/analytics/routes.ts`) reads `GEMMA_MODEL` and defaults to `gemini-1.5-flash`.
    - Client (`apps/web/src/analyzer/gemmaAiService.ts`) reads `VITE_GEMMA_MODEL` (default `gemma-4-26b-a4b-it`) for UI labels only — it does **not** send the model identifier to the server.
    - Client falls back to local deterministic heuristics (`fallbackHeuristicAnalysis` and `generateOfflinePlatformAnswer`) whenever the server proxy fails or returns non-OK.
  - Rating sync endpoint: `POST /api/organisations/:organisationId/analyzer/verify-match` in `apps/api/src/analytics/routes.ts` writes Elo updates to `player_profiles.gaming_accounts` (guarded by `analytics:match_verify_ai`).

**Transactional Email (Nodemailer Gmail SMTP — Primary; Resend — Optional Fallback):**
- **Gmail SMTP (Primary)** — Sends account verification and password reset emails (`apps/api/src/auth/email.ts`).
  - SDK/Client: `nodemailer` `^10.4.0` (`createTransport`).
  - Defaults: host `smtp.gmail.com`, port `465`, TLS (`secure: true`).
  - Auth: `SMTP_USER`, `SMTP_PASS` (strips enclosing quotes and whitespace for 16-char Google App Passwords via `getSanitizedSmtpPass()`).
  - Hardcoded sender constraint: `apps/api/src/auth/email.ts` enforces that `SMTP_USER` matches `DEFAULT_PLATFORM_EMAIL` (`onyxplatforms.gg@gmail.com`) and throws otherwise; `getSenderAddress()` always returns `ONYX Platform <onyxplatforms.gg@gmail.com>` and ignores `SMTP_FROM`.
  - Utility script: `apps/api/src/scripts/test-email.ts` (`pnpm --filter @onyx/api test:email <recipient>`).
- **Resend API (Optional Fallback)** — Alternative transactional email provider (`apps/api/src/auth/email.ts`).
  - Endpoint: `POST https://api.resend.com/emails` (called via native `fetch`; no `resend` SDK package).
  - Auth: `RESEND_API_KEY`, sender `RESEND_FROM_EMAIL` (falls back to `DEFAULT_PLATFORM_FROM`).
  - Selection logic (`resolveEmailProvider()`): Forced by `EMAIL_PROVIDER` (`"smtp"` or `"resend"`), otherwise prefers `"smtp"` whenever `SMTP_PASS` or `SMTP_USER` is set (or by default). Resend sandbox HTTP `403` errors are logged as warnings in dev and throw in production.
  - Doc drift note: `README.md` and `docs/PHASE_2_AUTHENTICATION.md` still describe Resend as the primary email transport; actual code in `apps/api/src/auth/email.ts` and `.env.example` defaults to Gmail SMTP.

**Discord Webhooks (Outgoing Server Notifications):**
- Discord Incoming Webhook URLs — Delivers rich embed notifications for announcements, match calls, tournament champions, and integration pings.
  - Implementation: `apps/api/src/services/discord.ts` (uses native `fetch` `POST` with JSON embed payload; `username: "ONYX DTU Esports"`).
  - Storage: Per-organisation in Neon Postgres (`organisations.settings.discordWebhookUrl`, falling back to `organisations.socialLinks.discordWebhook`).
  - External asset reference: Hardcoded `avatar_url` points to `https://raw.githubusercontent.com/ONYX-DTU/branding/main/onyx-mark.png` in `apps/api/src/services/discord.ts`.
  - Active call sites:
    - `notifyAnnouncement()` invoked asynchronously on `POST /api/organisations/:organisationId/announcements` (`apps/api/src/operations/routes.ts`).
    - `sendDiscordNotification()` invoked by `POST /api/organisations/:organisationId/integrations/discord/test` (`apps/api/src/organisations/routes.ts`, guarded by `integrations:manage`).
    - `notifyMatchCall()` and `notifyChampion()` helpers are exported in `apps/api/src/services/discord.ts` for match/podium automation.
  - Client-side bypass note: `handleTestWebhook()` in `apps/web/src/settings/SettingsView.tsx` currently posts directly from the browser to `discordWebhookUrl` via `fetch()` instead of calling `POST /api/organisations/:organisationId/integrations/discord/test`.

**Social / External Links & Browser Services:**
- **Google Fonts** — Resource hint links (`preconnect` and `dns-prefetch` to `https://fonts.googleapis.com` and `https://fonts.gstatic.com`) in `apps/web/index.html` (no active Google Fonts stylesheet `<link>` is currently loaded; typography falls back to system fonts + CSS stacks in `apps/web/src/design-system/tokens.css`).
- **WhatsApp** — Share intent URL `https://api.whatsapp.com/send?text=...` in `apps/web/src/analyzer/MatchCardModal.tsx` and community invite link `https://chat.whatsapp.com/invite/onyx-dtu-esports` in `apps/web/src/contact/ContactModal.tsx`.
- **Instagram** — External profile link `https://instagram.com/onyx_dtu` in `apps/web/src/contact/ContactModal.tsx`.
- **OBS Studio (Browser Source Integration)** — `apps/web/src/overlay/OBSOverlayView.tsx` renders transparent/chroma-key scoreboards and tickers when `?overlay=true&orgId=...&tId=...&mId=...` is passed, polling `GET /api/organisations/:organisationId/tournaments/:tournamentId/matches/:matchId` every 3 seconds. `apps/web/src/broadcast/BroadcastStudioView.tsx` exposes a local UI toggle for OBS WebSocket status (no `obs-websocket-js` client integration exists).
- **Web Speech API & Web Audio API** — Local browser APIs used in `apps/web/src/analyzer/ScreenshotAnalyzerView.tsx` (`window.speechSynthesis`) and `apps/web/src/audio/soundFX.ts` (`AudioContext`); zero external network dependencies.

## Data Storage

**Databases:**
- **Neon PostgreSQL** (serverless managed PostgreSQL over TLS)
  - Connection env var: `DATABASE_URL` (used by both runtime client in `packages/db/src/index.ts` and CLI config in `packages/db/drizzle.config.ts`). Note: `DATABASE_URL_POOLED` is documented in `.env.example` but is **not** currently read by `packages/db/src/index.ts` or `packages/db/drizzle.config.ts`.
  - Client: `postgres` (`postgres-js` `3.4.9`) wrapped by `drizzle-orm/postgres-js` (`0.45.2`) in `packages/db/src/index.ts`.
  - Pool settings: `max: 5`, `idle_timeout: 20`, `connect_timeout: 10`, `ssl: "require"` when `DATABASE_URL` is present. Falls back to an unencrypted mock localhost URL during build/test when `DATABASE_URL` is unset.
  - Network resilience: `packages/db/src/index.ts` monkey-patches `node:dns` `dns.lookup` so failed lookups containing `neon.tech` or `aws` retry IPv4 resolution via `8.8.8.8` and `1.1.1.1` (workaround for restrictive campus/ISP DNS).
  - Migrations: Drizzle Kit SQL files in `packages/db/drizzle/` (`0000_vengeful_mentallo.sql` through `0006_double_elimination.sql`), tracked in `packages/db/drizzle/meta/_journal.json`.
  - Schema tables:
    - Auth tables (`packages/db/src/auth-schema.ts`): `user`, `session`, `account`, `verification`.
    - Domain tables (`packages/db/src/schema.ts`): `organisations`, `organisation_memberships`, `player_profiles`, `events`, `teams`, `team_members`, `tournaments`, `tournament_registrations`, `tournament_rounds`, `matches`, `match_participants`, `match_results`, `result_audit_log`, `gaming_stations`, `check_ins`, `announcements`, `notifications`.
  - Health endpoint: `GET /health/db` in `apps/api/src/index.ts` executes `SELECT 1` via `verifyDatabaseConnection()`.

**File Storage:**
- None external (no S3, Cloudflare R2, Supabase Storage, or Vercel Blob).
- Player avatars (`player_profiles.avatar_url`) accept `http://`/`https://` URLs, relative paths, inline `data:image/*` base64 payloads (compressed client-side to max `256px` JPEG via `apps/web/src/profile/avatarPresets.ts`), or preset identifiers (`avatar:*` / `preset:*`) validated in `apps/api/src/auth/routes.ts`.
- Match analyzer proof images are sent inline as base64 data URIs to `POST /api/organisations/:organisationId/analyzer/analyze` and are not persisted server-side.

**Caching & Real-Time State:**
- External cache / pub-sub: None (no Redis, Upstash, or Memcached).
- Server in-memory state (process-local; does not share across serverless instances):
  - Sliding-window IP rate limiter `Map` (`apps/api/src/middleware/rate-limiter.ts`): 180 req/min on `/api/*`, 20 req/min on `/api/auth/*`.
  - SSE connection registry `NotificationStreamManager` (`apps/api/src/services/notifications.ts`) serving `GET /api/notifications/stream` with 20s `ping` heartbeats (`apps/api/src/notifications/routes.ts`).
  - Dev-only latest email action `Map` (`devLatestActions` in `apps/api/src/auth/email.ts`).
- Browser `localStorage`: Caches notifications (`onyx_notifications_cache_v2`), theme/appearance, selected org ID, active page, sidebar collapse state, cookie consent (`onyx_cookie_consent`), event telemetry log (`onyx_event_log`), disputes (`onyx_analyzer_disputes`), custom leaderboard entries (`onyx_leaderboard_custom_entries`), organizers directory (`onyx_organizers_directory`), and arena config (`apps/web/src/operations/arenaConfigStore.ts`).

## Authentication & Identity

**Auth Provider:**
- **Better Auth** `^1.6.0` (resolved `1.7.15`) — Self-hosted inside `@onyx/api` and backed by Neon PostgreSQL via `drizzleAdapter(db, { provider: "pg" })` (`apps/api/src/auth/index.ts`).
  - API mount: `GET`/`POST /api/auth/*` forwarded to `auth.handler(c.req.raw)` in `apps/api/src/auth/routes.ts`.
  - Public capability discovery: `GET /api/config/auth` returns `{ googleEnabled, discordEnabled, requireEmailVerification }` without exposing secrets.
  - Current session & profile: `GET /api/me`, `PATCH /api/me/profile` (`apps/api/src/auth/routes.ts`).
  - React client: `createAuthClient({ baseURL: apiUrl, fetchOptions: { credentials: "include" } })` in `apps/web/src/auth/auth-client.ts`.
  - Supported auth methods:
    - **Email & Password** — Enabled (`emailAndPassword.enabled: true`), verification requirement gated by `REQUIRE_EMAIL_VERIFICATION === "true"`. When `false`, the `databaseHooks.user.create.after` hook auto-sets `emailVerified: true` and creates a `player_profiles` row.
    - **Google OAuth2** — Conditionally enabled when both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set; `requireEmailVerification: true`. Callback path: `/api/auth/callback/google`.
    - **Discord OAuth2** — Conditionally enabled when both `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` are set; `requireEmailVerification: true`. Callback path: `/api/auth/callback/discord`.
  - Account security (`apps/api/src/auth/index.ts`):
    - `accountLinking: { enabled: true, allowDifferentEmails: false }` (prevents cross-email account takeover).
    - `encryptOAuthTokens: true` (encrypts provider access/refresh tokens at rest using `BETTER_AUTH_SECRET`).
    - Cookies: `httpOnly: true`, `secure: isProduction`, `sameSite: isProduction ? "none" : "lax"` (enables cross-site cookies between separate web and API origins in production).
    - `trustedOrigins` and Hono CORS `allowedOrigins` are parsed from comma-separated `WEB_URL` (`apps/api/src/auth/index.ts`, `apps/api/src/index.ts`).
  - Authorization (RBAC): Six organisation roles (`owner`, `admin`, `organiser`, `referee`, `volunteer`, `participant`) with granular permission overrides enforced server-side in `apps/api/src/auth/permissions.ts` and `apps/api/src/auth/role-policy.ts`, mirrored in `apps/web/src/auth/permissions.ts`.
  - Dev-only routes: `/api/auth/dev/*` (email status, SMTP verify, test send, latest action link, manual email verify) are active only when `NODE_ENV !== "production"` and return `404` in production (`apps/api/src/auth/routes.ts`).
  - Initial owner bootstrap: One-time CLI script `apps/api/src/scripts/bootstrap-owner.ts` (`pnpm --filter @onyx/api db:bootstrap-owner`) assigns `owner` role on slug `onyx-dtu` for verified account matching `ONYX_OWNER_EMAIL`.

## Monitoring & Observability

**Error Tracking:**
- None external (no Sentry, Bugsnag, Datadog, or Rollbar installed).
- Unhandled API errors are caught by `app.onError()` in `apps/api/src/index.ts`; returns stack traces only when `DEBUG="true"` or `NODE_ENV="development"`, otherwise returns a sanitized `500` JSON payload.

**Analytics:**
- Vercel Web Analytics: Disabled/not enabled on both `onyx-dtu` and `onyx-api` projects.
- Client event tracker: `apps/web/src/analytics/eventTracker.ts` dispatches `onyx_event_tracked` DOM `CustomEvent`s, appends the last 50 events to `localStorage` (`onyx_event_log`), and conditionally forwards to `window.gtag` if GA4 is ever injected (no GA4 script is present in `apps/web/index.html`).

**Logs:**
- Request logging: Hono `logger()` middleware enabled only when `DEBUG === "true"` or `NODE_ENV === "development"` (`apps/api/src/index.ts`).
- Application logs: `console.info`, `console.warn`, and `console.error` to stdout/stderr (captured by Vercel function logs in production).
- Health probes: `GET /` (metadata/version), `GET /health` (liveness), and `GET /health/db` (PostgreSQL connectivity).

## CI/CD & Deployment

**Hosting (Vercel):**
- Separate Vercel projects deployed from the monorepo under team `team_9g318rwRgbasQOU1vSg0vbc8`:

| Project Name | Vercel Project ID | Framework Preset | Node Version | Region | Timeout | Fluid Compute | Production Domain | Repo Config |
|--------------|-------------------|------------------|--------------|--------|---------|---------------|-------------------|-------------|
| `onyx-dtu` | `prj_RNUZ9KAKRZYAxy1Aeimc6E6EiF3G` | `vite` | `26.x` | `iad1` | `300s` | Enabled | `onyx-dtu.vercel.app` (also `onyx-dtu-gulshan22.vercel.app`, `onyx-dtu-git-main-gulshan22.vercel.app`) | `apps/web/vercel.json` |
| `onyx-api` | `prj_ymCUKu0mf15q8RYP6OiFYZ88RpEl` | `hono` | `26.x` | `iad1` | `300s` | Enabled | `onyx-api-mu.vercel.app` (also `onyx-api-gulshan22.vercel.app`, `onyx-api-git-main-gulshan22.vercel.app`) | Zero-config (`apps/api/src/index.ts` default export) |

- Deployment protection: `ssoProtection` enabled with `deploymentType: "all_except_custom_domains"` on both projects; `passwordProtection` and `trustedIps` disabled.
- Build machine: `fixed` / `basic` on both projects.
- Custom domain mismatch: `apps/web/index.html`, `apps/web/public/robots.txt`, `apps/web/public/sitemap.xml`, and `apps/web/.env.example` reference `https://onyxdtu.in` / `https://api.onyxdtu.in`, and `apps/web/src/analyzer/MatchCardModal.tsx` references `https://onyx.dtu.ac.in`. Only `*.vercel.app` domains are currently attached to `onyx-dtu` and `onyx-api`.

**CI Pipeline:**
- **GitHub Actions** (`.github/workflows/ci.yml`) — Triggers on `push` to `main`/`master` and on `pull_request`.
  - Steps: `actions/checkout@v4` → `pnpm/action-setup@v4` (`10.4.1`) → `actions/setup-node@v4` (Node `22`, pnpm cache) → `pnpm install --frozen-lockfile` → `pnpm test` → `pnpm typecheck` → `pnpm build`.
  - Note: Does not run Drizzle migration checks, formatting checks, or `@onyx/web`/`@onyx/db`/`@onyx/shared` Vitest suites.

## Environment Configuration

**Required & Optional Environment Variables (names only — never store or commit values):**

| Variable Name | Scope | Requirement | Where Read | Purpose |
|---------------|-------|-------------|------------|---------|
| `DATABASE_URL` | Server / DB CLI | Required | `packages/db/src/index.ts`, `packages/db/drizzle.config.ts` | Neon PostgreSQL connection string (TLS required) |
| `DATABASE_URL_POOLED` | Server | Listed in `.env.example` (unused in code) | Not referenced in source | Intended Neon pooled connection string |
| `BETTER_AUTH_SECRET` | Server (`@onyx/api`) | Required (min 32 chars) | `apps/api/src/auth/index.ts` | Session signing and OAuth token encryption key |
| `BETTER_AUTH_URL` | Server (`@onyx/api`) | Required in prod | `apps/api/src/auth/index.ts` | Public base URL of `@onyx/api` for OAuth callbacks and auth links |
| `WEB_URL` | Server (`@onyx/api`) | Required in prod | `apps/api/src/index.ts`, `apps/api/src/auth/index.ts`, `apps/api/src/auth/routes.ts` | Comma-separated allowed CORS & Better Auth `trustedOrigins` |
| `GOOGLE_CLIENT_ID` | Server (`@onyx/api`) | Optional | `apps/api/src/auth/index.ts` | Enables Google OAuth2 sign-in (requires secret too) |
| `GOOGLE_CLIENT_SECRET` | Server (`@onyx/api`) | Optional | `apps/api/src/auth/index.ts` | Google OAuth2 client secret |
| `DISCORD_CLIENT_ID` | Server (`@onyx/api`) | Optional | `apps/api/src/auth/index.ts` | Enables Discord OAuth2 sign-in (requires secret too) |
| `DISCORD_CLIENT_SECRET` | Server (`@onyx/api`) | Optional | `apps/api/src/auth/index.ts` | Discord OAuth2 client secret |
| `EMAIL_PROVIDER` | Server (`@onyx/api`) | Optional (`smtp` \| `resend`) | `apps/api/src/auth/email.ts` | Forces email transport provider |
| `SMTP_HOST` | Server (`@onyx/api`) | Optional | `apps/api/src/auth/email.ts`, `apps/api/src/auth/routes.ts`, `apps/api/src/scripts/test-email.ts` | SMTP host override |
| `SMTP_PORT` | Server (`@onyx/api`) | Optional | `apps/api/src/auth/email.ts`, `apps/api/src/auth/routes.ts`, `apps/api/src/scripts/test-email.ts` | SMTP port override |
| `SMTP_SECURE` | Server (`@onyx/api`) | Optional | `apps/api/src/auth/email.ts`, `apps/api/src/auth/routes.ts` | Forces TLS mode on SMTP transport |
| `SMTP_USER` | Server (`@onyx/api`) | Optional (must equal platform email) | `apps/api/src/auth/email.ts`, `apps/api/src/auth/routes.ts`, `apps/api/src/scripts/test-email.ts` | Gmail SMTP username (validated against `DEFAULT_PLATFORM_EMAIL`) |
| `SMTP_PASS` | Server (`@onyx/api`) | Required for SMTP delivery | `apps/api/src/auth/email.ts`, `apps/api/src/scripts/test-email.ts` | Gmail App Password for SMTP auth |
| `SMTP_FROM` | Server | Listed in `.env.example` (unused in code) | Not referenced in source | Ignored; `getSenderAddress()` enforces `DEFAULT_PLATFORM_FROM` |
| `RESEND_API_KEY` | Server (`@onyx/api`) | Optional fallback | `apps/api/src/auth/email.ts`, `apps/api/src/auth/routes.ts` | Bearer token for Resend REST API |
| `RESEND_FROM_EMAIL` | Server (`@onyx/api`) | Optional | `apps/api/src/auth/email.ts` | Sender address when sending via Resend |
| `REQUIRE_EMAIL_VERIFICATION` | Server (`@onyx/api`) | Optional | `apps/api/src/auth/index.ts` | Enforces email verification before sign-in when `"true"` |
| `NODE_ENV` | Server (`@onyx/api`) | Recommended | `apps/api/src/index.ts`, `apps/api/src/auth/index.ts`, `apps/api/src/auth/routes.ts`, `apps/api/src/auth/email.ts` | Controls cookie `Secure`/`SameSite`, CORS dev origins, error stacks, and `/api/auth/dev/*` kill switch |
| `DEBUG` | Server (`@onyx/api`) | Optional | `apps/api/src/index.ts` | Enables `hono/logger` and error stack responses when `"true"` |
| `PORT` | Server (`@onyx/api`) | Optional (local) | `apps/api/src/dev.ts` | Local HTTP listener port (default `8787`) |
| `GEMINI_API_KEY` | Server (`@onyx/api`) | Optional (required for live AI) | `apps/api/src/analytics/routes.ts` | Google Generative Language API key (server-only) |
| `GEMMA_MODEL` | Server (`@onyx/api`) | Optional | `apps/api/src/analytics/routes.ts` | Model slug passed to Gemini/Gemma REST endpoint |
| `ONYX_OWNER_EMAIL` | CLI script (`@onyx/api`) | One-time bootstrap | `apps/api/src/scripts/bootstrap-owner.ts` | Verified account email promoted to initial `onyx-dtu` owner |
| `VITEST` | Test runner | Runtime-set | `apps/api/src/auth/email.ts` | Throws instead of logging when SMTP credentials are absent during tests |
| `VITE_API_URL` | Client (`@onyx/web`) | Required in prod | `apps/web/src/App.tsx`, `apps/web/src/auth/auth-client.ts`, `apps/web/src/analyzer/gemmaAiService.ts`, `apps/web/src/notifications/notificationsStore.ts` | Public base URL of `@onyx/api` (also supports `window.__ONYX_API_URL__` override in notifications store) |
| `VITE_GEMMA_MODEL` | Client (`@onyx/web`) | Optional | `apps/web/src/analyzer/gemmaAiService.ts` | Display model badge label only (not forwarded to API) |

**Secrets location:**
- Local development: Root `.env` and `apps/web/.env` (both excluded via `.gitignore`). Only `.env.example` and `apps/web/.env.example` are committed.
- Production: Vercel project environment variable stores on `onyx-api` (server secrets) and `onyx-dtu` (public `VITE_*` build-time variables).
- Per-organisation Discord webhook URLs are stored in PostgreSQL (`organisations.settings.discordWebhookUrl` or `organisations.socialLinks.discordWebhook`) and returned by `GET /api/organisations/:organisationId` to authorised managers.

## Webhooks & Callbacks

**Incoming:**
- `GET` / `POST /api/auth/callback/google` — Google OAuth2 callback handled by Better Auth (`apps/api/src/auth/routes.ts`, `apps/api/src/auth/index.ts`).
- `GET` / `POST /api/auth/callback/discord` — Discord OAuth2 callback handled by Better Auth (`apps/api/src/auth/routes.ts`, `apps/api/src/auth/index.ts`).
- `GET /api/auth/*` — Better Auth email verification callback links (handled via `auth.handler`).

**Outgoing:**
- Discord Webhook `POST` requests to per-organisation webhook URLs (`apps/api/src/services/discord.ts`) triggered by announcements (`apps/api/src/operations/routes.ts`) and manual test ping (`POST /api/organisations/:organisationId/integrations/discord/test` in `apps/api/src/organisations/routes.ts`).
- Browser-originated Discord Webhook `POST` on Settings test action (`apps/web/src/settings/SettingsView.tsx`).
- Resend email dispatch `POST https://api.resend.com/emails` (optional fallback in `apps/api/src/auth/email.ts`).
- Google Gemini/Gemma inference `POST https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent` (`apps/api/src/analytics/routes.ts`).
- Real-time SSE push stream `GET /api/notifications/stream` (`apps/api/src/notifications/routes.ts`) consumed by `EventSource` in `apps/web/src/notifications/notificationsStore.ts`.

---

*Integration audit: 2026-12-26*
