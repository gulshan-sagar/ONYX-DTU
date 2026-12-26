---
last_mapped_commit: 95ab53c21f040e6938c3256c4ec25a0528eb593c
last_mapped_at: 2026-12-26
---
<!-- refreshed: 2026-12-26 -->
# Architecture

**Analysis Date:** 2026-12-26

## System Overview

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        Browser / Client Layer                          │
│                  `apps/web` (React 19 + Vite 6.2 SPA)                  │
├──────────────────┬───────────────────────┬─────────────────────────────┤
│  Shell & Router  │  Feature Views (16)   │  Client Contexts & Stores   │
│ `src/App.tsx`    │ `src/*View.tsx` etc.  │ `ThemeContext`, `Appearance │
│ `#hash` + query  │ `OBSOverlayView`      │ Context`, `soundFX`,        │
│ + pathname legal │ (`?overlay=true`)     │ `notificationsStore`,       │
│                  │                       │ `localStorage` stores       │
└────────┬─────────┴───────────┬───────────┴──────────────┬──────────────┘
         │ HTTPS + Cookies     │ EventSource (SSE)        │ Local Only
         │ (`credentials:      │ `/api/notifications/     │ (`localStorage`
         │  'include'`)        │  stream`                 │  + in-memory)
         ▼                     ▼                          ▼
┌────────────────────────────────────────────────────────────────────────┐
│                         API Gateway / Server                           │
│           `apps/api` (Node.js + Hono 4.7 + Better Auth 1.6)            │
│   `secureHeaders` -> `cors` -> `rateLimiter` -> `app.onError`          │
├─────────────────┬────────────────────────┬─────────────────────────────┤
│ Auth & RBAC     │ Domain Routers         │ Services & Engines          │
│ `src/auth/*`    │ `organisations/`,      │ `fixture-engine-{se,rr,de}` │
│ Better Auth     │ `tournaments/`,        │ `scoring.ts`, `progression` │
│ `permissions.ts`│ `operations/`,         │ `services/notifications.ts` │
│ `role-policy.ts`│ `analytics/`, `search/`│ `services/discord.ts`       │
│                 │ `notifications/`       │ `auth/email.ts`             │
└────────┬────────┴────────────┬───────────┴──────────────┬──────────────┘
         │ Drizzle ORM         │ External HTTPS / SMTP    │ In-Memory Maps
         ▼                     ▼                          ▼
┌────────────────────┐ ┌────────────────────────┐ ┌──────────────────────┐
│  Database Package  │ │   External Providers   │ │   Process Memory     │
│   `packages/db`    │ │  - Gemini / Gemma API  │ │ - Rate limit buckets │
│ Drizzle + postgres │ │  - Gmail SMTP / Resend │ │ - SSE stream clients │
│ -> Neon PostgreSQL │ │  - Google/Discord OAuth│ │ - Dev email links    │
│ (21 tables, 11     │ │  - Discord Webhooks    │ │   (`devLatestActions`)
│  pgEnums)          │ │                        │ │                      │
└────────────────────┘ └────────────────────────┘ └──────────────────────┘

  Sibling (currently decoupled): `packages/shared` (zero-dep TS types)
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| SPA Bootstrap & Providers | Mounts React 19 root inside `AppearanceProvider` and `ThemeProvider`; loads design-system CSS + Tailwind bridge | `apps/web/src/main.tsx` |
| Client Shell, Router & Overview | Resolves `?overlay=true`, pathname legal routes, `#hash` views, RBAC gating, org/session hydration, Overview dashboard, inline profile/event/help modals | `apps/web/src/App.tsx` |
| Frontend RBAC Mirror | Enforces default-deny visibility (`canAccessPage`, role/permission checks) aligned with backend constants | `apps/web/src/auth/permissions.ts` |
| Better Auth Client | Configures `createAuthClient` with `credentials: "include"` pointing to `VITE_API_URL` | `apps/web/src/auth/auth-client.ts` |
| API Server Entry | Instantiates Hono app, registers security headers, CORS, sliding-window rate limits, global error handler, mounts all 8 route modules, exposes `/`, `/health`, `/health/db` | `apps/api/src/index.ts` |
| Node Dev/Server Bootstrap | Serves `app.fetch` via `@hono/node-server` on `PORT ?? 8787` | `apps/api/src/dev.ts` |
| Auth Configuration | Better Auth instance with Drizzle `pg` adapter, email/password, optional Google/Discord OAuth, OAuth token encryption, `player_profiles` auto-provisioning hook | `apps/api/src/auth/index.ts` |
| Backend RBAC Engine | Defines 47+ granular `PERMISSIONS`, `OWNER_EXCLUSIVE_PERMISSIONS`, `DEFAULT_ROLE_PERMISSIONS`, `requireOrganisationPermission`, `requireOrganisationRole`, `requireOwner` | `apps/api/src/auth/permissions.ts` |
| Role Policy Rules | Role hierarchy groups (`MANAGEMENT_ROLES`, `MATCH_STAFF_ROLES`, etc.), assignment/removal rules, `isUuid` validator | `apps/api/src/auth/role-policy.ts` |
| Transactional Email | Gmail SMTP (Nodemailer) primary, Resend fallback, in-memory `devLatestActions` map for local verification links | `apps/api/src/auth/email.ts` |
| Tournament Fixture & Scoring Engines | Single-elimination, round-robin, and double-elimination fixture builders; game scoring validators (`tekken7`, `mortal_kombat1`, `fc26`); bracket winner progression | `apps/api/src/tournaments/fixture-engine-se.ts`, `apps/api/src/tournaments/fixture-engine-rr.ts`, `apps/api/src/tournaments/fixture-engine-de.ts`, `apps/api/src/tournaments/scoring.ts`, `apps/api/src/tournaments/progression.ts` |
| Notifications & SSE Manager | DB CRUD for `notifications`, default welcome/onboarding seeding, in-memory `NotificationStreamManager` SSE broadcaster | `apps/api/src/services/notifications.ts` |
| Discord Webhook Service | Dispatches embeds to org-configured webhook URL stored in `organisations.settings` / `socialLinks` | `apps/api/src/services/discord.ts` |
| Database Client & Schema | Initializes `postgres` pool (with Neon DNS fallback to `8.8.8.8`/`1.1.1.1`), exports Drizzle `db`, `verifyDatabaseConnection`, 17 business tables, 4 Better Auth tables | `packages/db/src/index.ts`, `packages/db/src/schema.ts`, `packages/db/src/auth-schema.ts` |
| Shared Contracts | Minimal TypeScript interfaces (`ID`, `OrganisationBranding`, `ApiError`, `ORGANISATION_ROLES`, `OrganisationRole`) — currently unused by `apps/api` and `apps/web` | `packages/shared/src/index.ts` |

## Pattern Overview

**Overall:** Multi-tenant pnpm monorepo modular monolith with a client-rendered SPA (`apps/web`), a REST + SSE Hono API (`apps/api`), and a shared Drizzle PostgreSQL package (`packages/db`).

**Key Characteristics:**
- **Organisation-scoped tenancy:** Business routes nest under `/api/organisations/:organisationId/...` and validate membership in `organisation_memberships`.
- **Hybrid persistence model:** Core tournament lifecycle (Auth, Organisations, Events, Teams, Tournaments, Registrations, Matches, Gaming Stations, Check-ins, Announcements, Analytics, Search, Notifications) is PostgreSQL/API-backed, while several secondary modules (Free Agents, Arena Station Booking, Pick'em Challenge, Broadcast Studio, Contact Directory, Account Deletion ticket, Analyzer Disputes tab, Certificates) are `localStorage`- or mock-only.
- **No client-side router library:** Navigation relies on `window.location.hash`, selective `window.location.pathname` checks for legal pages, query flags (`?overlay=true`, `?token=`), and `localStorage["onyx_active_page"]` inside `apps/web/src/App.tsx`.
- **Real-time push + polling mix:** Notifications use Server-Sent Events (`/api/notifications/stream`) with a `localStorage` cache; `AnnouncementsBanner.tsx` polls every 12s; `OBSOverlayView.tsx` polls every 3s.
- **Workspace package compilation boundary:** `packages/db` compiles TypeScript to `packages/db/dist/` via `packages/db/tsconfig.build.json` and is consumed by `apps/api` via `@onyx/db`.

## Layers

**Presentation Layer (`apps/web`):**
- Purpose: Renders the authenticated operations workspace, pre-auth `AuthPage`, public legal pages, and headless OBS browser-source overlay.
- Location: `apps/web/src/`
- Contains: Feature view components, modals, design-system CSS (`tokens.css`, `animations.css`, `components.css`, `styles.css`), React contexts (`ThemeContext`, `AppearanceContext`), client stores (`notificationsStore`, `arenaConfigStore`, `organizersStore`, `playerProfileStore`), Web Audio synthesizer (`soundFX.ts`), Canvas export/certificates (`ExportService.ts`, `CertificateModal.tsx`).
- Depends on: `apps/api` HTTP/SSE endpoints (`VITE_API_URL`, default `http://localhost:8787`), browser `localStorage`, Web Speech API, Web Audio API.
- Used by: End users (competitors, captains, referees, volunteers, organisers, admins, owners) and OBS Studio browser sources.

**API / Domain Layer (`apps/api`):**
- Purpose: Authenticates requests, enforces organisation RBAC, validates payloads, executes transactional tournament/match workflows, proxies Gemini/Gemma AI requests, serves SSE notifications, and dispatches email/Discord alerts.
- Location: `apps/api/src/`
- Contains: Hono middleware (`middleware/rate-limiter.ts`), auth & permissions (`auth/`), domain route modules (`organisations/`, `tournaments/`, `operations/`, `analytics/`, `search/`, `notifications/`), services (`services/`), CLI scripts (`scripts/`).
- Depends on: `@onyx/db` (`packages/db`), Better Auth, Drizzle ORM, Nodemailer, external Gemini/Resend/Discord HTTPS endpoints.
- Used by: `apps/web` SPA, CLI scripts, and health probes.

**Persistence Layer (`packages/db`):**
- Purpose: Defines canonical PostgreSQL schema, enums, constraints, indexes, SQL migrations, and the `postgres` connection pool.
- Location: `packages/db/src/`, `packages/db/drizzle/`
- Contains: `schema.ts` (17 business tables, 11 `pgEnum`s), `auth-schema.ts` (4 Better Auth tables), `index.ts` (pool + DNS resolver workaround), 7 SQL migrations (`0000`–`0006`).
- Depends on: `drizzle-orm`, `postgres`, Node `dns` module.
- Used by: `apps/api` and `drizzle-kit` CLI (`pnpm db:generate`, `pnpm db:migrate`).

**Shared Types Layer (`packages/shared`):**
- Purpose: Intended home for cross-package TypeScript contracts (`ID`, `OrganisationBranding`, `ApiError`, `ORGANISATION_ROLES`, `OrganisationRole`).
- Location: `packages/shared/src/index.ts`
- Contains: Zero runtime dependencies; pure type/constant definitions.
- Depends on: Nothing.
- Used by: Currently unimported by both `apps/api` and `apps/web` (see Anti-Patterns).

## Data Flow

### Primary Request Path

1. Browser component invokes `fetch(\`${apiUrl}/api/organisations/${orgId}/...\`, { credentials: "include" })` (for example, `apps/web/src/matches/MatchesView.tsx` or `apps/web/src/App.tsx:1790`).
2. `apps/api/src/index.ts:27-70` runs middleware in order: optional `logger` (when `DEBUG=true` or `NODE_ENV=development`), `secureHeaders`, multi-origin `cors` (`WEB_URL` + local dev origins, `credentials: true`), and `rateLimiter` (180 req/min on `/api/*`, 20 req/min on `/api/auth/*`).
3. Mounted Hono sub-router executes RBAC middleware (`requireOrganisationPermission` or `requireOrganisationRole` from `apps/api/src/auth/permissions.ts`), which calls Better Auth `getSession(headers)` and queries `organisation_memberships`.
4. Handler validates input (via helpers such as `isUuid`, `apps/api/src/tournaments/validation.ts`, `apps/api/src/organisations/social-links.ts`, or `apps/api/src/tournaments/scoring.ts`), reads/writes PostgreSQL through `db` (`packages/db/src/index.ts`), and returns JSON (or SSE stream on `/api/notifications/stream`).
5. Uncaught exceptions bubble to `app.onError` (`apps/api/src/index.ts:73-92`), returning HTTP 500 without stack traces outside debug mode.

### Authentication & RBAC Flow

1. **Session & Identity (`apps/api/src/auth/index.ts`):**
   - Better Auth mounts at `GET|POST /api/auth/*` via `apps/api/src/auth/routes.ts`.
   - Uses Drizzle `pg` adapter backed by `user`, `session`, `account`, and `verification` (`packages/db/src/auth-schema.ts`).
   - Supports email/password (respecting `REQUIRE_EMAIL_VERIFICATION`) and optional Google/Discord OAuth (`requireEmailVerification: true`, `allowDifferentEmails: false`, `encryptOAuthTokens: true`).
   - `databaseHooks.user.create.after` automatically inserts a corresponding `player_profiles` row.
   - `apps/web/src/App.tsx:656-688` checks `authSession` and `hasResetToken` (`?token=` or `#token=`); unauthenticated users and reset flows render `apps/web/src/auth/AuthPage.tsx` (except `?overlay=true` and legal pages, which bypass auth).
   - Sessions use `HttpOnly` Better Auth cookies sent via `credentials: "include"`.
2. **Backend Authorization (`apps/api/src/auth/permissions.ts` & `apps/api/src/auth/role-policy.ts`):**
   - Six roles ordered in `membership_role` enum: `owner`, `admin`, `organiser`, `referee`, `volunteer`, `participant`.
   - 47+ granular permission strings in `PERMISSIONS` (e.g., `org:*`, `members:*`, `events:*`, `tournaments:*`, `teams:*`, `registrations:*`, `search:players_full`, etc.).
   - `OWNER_EXCLUSIVE_PERMISSIONS` cannot be granted to non-owners via permission overrides (`validatePermissionOverrides`).
   - `resolveUserPermissions(role, overrides)` merges `DEFAULT_ROLE_PERMISSIONS[role]` with `organisation_memberships.permissions` JSON array (`owner` always resolves to all permissions).
   - Middleware factories:
     - `requireOrganisationPermission(perm)` — enforces resolved granular permission overrides (used in `organisations/routes.ts`, etc.).
     - `requireOrganisationRole(roles)` — checks role membership only; when called without `requiredPermission`, custom overrides are not consulted (see Anti-Patterns).
     - `requireOwner` — restricts route to `owner` role only (role changes, permission override updates, ownership transfer).
3. **Frontend Authorization Mirror (`apps/web/src/auth/permissions.ts`):**
   - Duplicates `ORGANISATION_ROLES`, `PERMISSIONS`, `DEFAULT_ROLE_PERMISSIONS`, and role helpers.
   - `canAccessPage(ctx, page)` (`apps/web/src/auth/permissions.ts:581-611`) allows all authenticated users onto `Overview`, `Events`, `Tournaments`, `Matches`, `Leaderboard`, `Players`, `AI Match Analyzer`, `Settings`, `Playground`, `Terms of Service`, `Privacy Policy`, and gates:
     - `Broadcast Studio` -> `canAccessBroadcast(ctx)`
     - `Team & permissions` -> `canManageStaff(ctx)`
     - `Gaming stations` -> `canAccessGamingStations(ctx)`
     - `Calculators` -> `canAccessCalculators(ctx)`
     - `Analytics` -> `canAccessAnalytics(ctx)`
   - Denied pages render `apps/web/src/components/AccessDeniedView.tsx`.

### PostgreSQL Schema (21 Tables, 11 `pgEnum`s)

**Enums (`packages/db/src/schema.ts`):**
- `organisation_status` (`active`, `suspended`) — line 17
- `membership_role` (`owner`, `admin`, `organiser`, `referee`, `volunteer`, `participant`) — line 18
- `event_status` (`draft`, `published`, `registration_open`, `in_progress`, `completed`, `cancelled`, `archived`) — line 20
- `tournament_game` (`tekken7`, `fc26`, `mortal_kombat1`) — line 91
- `tournament_format` (`single_elimination`, `round_robin`, `double_elimination`) — line 92
- `tournament_entry_type` (`individual`, `team`) — line 93
- `tournament_status` (`draft`, `registration_open`, `registration_closed`, `ready`, `in_progress`, `completed`, `cancelled`) — line 94
- `registration_status` (`confirmed`, `waitlisted`, `cancelled`) — line 95
- `team_member_role` (`captain`, `member`) — line 96
- `match_status` (`scheduled`, `ready`, `in_progress`, `completed`, `cancelled`, `bye`) — line 173
- `match_result_status` (`pending`, `submitted`, `verified`, `disputed`, `corrected`) — line 182

**Better Auth Tables (`packages/db/src/auth-schema.ts`, 4 tables):**

| Table | Purpose | Key Constraints / Indexes |
|-------|---------|---------------------------|
| `user` | Core identity (name, email, emailVerified, image) | Unique `user_email_unique` (`email`) |
| `session` | Active session tokens, IP, UA, expiry | Unique `session_token_unique` (`token`), FK `user_id` -> `user.id` cascade |
| `account` | Credentials & encrypted OAuth tokens per provider | FK `user_id` -> `user.id` cascade, `account_user_id_idx` |
| `verification` | Email verification & password reset tokens | `verification_identifier_idx` (`identifier`) |

**Business Tables (`packages/db/src/schema.ts`, 17 tables):**

| Table | Purpose | Key Constraints / Indexes |
|-------|---------|---------------------------|
| `organisations` | Tenant config, branding, `social_links` JSON, `settings` JSON (incl. Discord webhook URL) | Unique `slug`, `organisations_status_idx` |
| `organisation_memberships` | User-to-org link, `role` enum, `permissions` JSON override array | Unique `(organisation_id, user_id)`, FK `organisation_id` cascade |
| `player_profiles` | Display name, gamerTag, avatarUrl, bio, `gaming_accounts` JSON (also receives AI Elo updates) | Unique `user_id` |
| `events` | Collegiate events, dates, venue, mode, capacity, `rules` (also stores prize pool JSON) | Unique `(organisation_id, slug)`, FK `organisation_id` restrict |
| `teams` | Competitive squads with captain & creator user IDs | Unique `(organisation_id, name)`, FK `organisation_id` cascade |
| `team_members` | Roster membership & `captain`/`member` role | Unique `(team_id, user_id)`, FK `team_id` cascade |
| `tournaments` | Game, format, entry type, capacity, team size bounds, `settings` JSON | Unique `(organisation_id, slug)`, `CHECK` positive capacity & `min <= max` team size |
| `tournament_registrations` | Individual or team entries (`confirmed`/`waitlisted`/`cancelled`) | Partial unique indexes on `(tournament_id, participant_user_id)` and `(tournament_id, team_id)` where `status <> 'cancelled'`; entry-target `CHECK` |
| `tournament_rounds` | Bracket rounds with `bracket_version` | Unique `(tournament_id, round_number, bracket_version)` |
| `matches` | Fixtures, status, station name, self-referencing `next_match_id` + `next_match_slot` | Unique `(tournament_id, match_number)` |
| `match_participants` | Slot 1 / Slot 2 entries, seed, `is_winner` | Unique `(match_id, slot)` |
| `match_results` | Winner, result status, `score_data` JSON, submitter/verifier IDs & timestamps | Unique `match_id` |
| `result_audit_log` | Immutable audit trail of score submissions, verifications, corrections, reopenings | Indexes on `match_id` and `created_at` |
| `gaming_stations` | Physical LAN rigs (`station_type`, `status`, `current_match_id`) | Unique `(organisation_id, name)` |
| `check_ins` | Event/tournament attendee check-ins (`manual`/`qr`) | Unique `(event_id, user_id)` |
| `announcements` | Org/event/tournament broadcasts (`broadcast`/`match_call`/`emergency`, `is_pinned`) | Indexes on `organisation_id`, `event_id` |
| `notifications` | Per-user persistent notifications (`target_role`, `type`, `read`, `action_*` JSON) | Indexes on `user_id`, `organisation_id`, `(user_id, read)`, `created_at` |

**Migrations (`packages/db/drizzle/`):** 7 applied journal entries in `packages/db/drizzle/meta/_journal.json`: `0000_vengeful_mentallo`, `0001_workable_pyro`, `0002_tournament_registration_foundation`, `0003_tournament_engine_fixtures`, `0004_offline_operations`, `0005_announcements`, `0006_double_elimination`.

### Backend API Route Map (Mounted in `apps/api/src/index.ts`)

| Mount | Method & Path | Guard / Notes | Source |
|-------|---------------|---------------|--------|
| `/` | `GET /`, `GET /health`, `GET /health/db` | Public service & DB connectivity checks | `apps/api/src/index.ts` |
| `/` | `GET /api/auth/dev/email-status`, `POST /api/auth/dev/verify-smtp`, `POST /api/auth/dev/send-test-email`, `GET /api/auth/dev/latest-link`, `POST /api/auth/dev/verify-email` | Dev-only (`NODE_ENV !== "production"`, else 404) | `apps/api/src/auth/routes.ts` |
| `/` | `GET\|POST /api/auth/*` | Better Auth handler (rate-limited 20/min) | `apps/api/src/auth/routes.ts` |
| `/` | `GET /api/config/auth`, `GET /api/me`, `PATCH /api/me/profile` | Auth config (public); `/api/me*` require session | `apps/api/src/auth/routes.ts` |
| `/api/organisations` | `GET /:organisationId`, `PATCH /:organisationId` | `org:view` / `org:update` (owner check on security keys) | `apps/api/src/organisations/routes.ts` |
| `/api/organisations` | `POST /:organisationId/transfer-ownership` | `requireOwner` | `apps/api/src/organisations/routes.ts` |
| `/api/organisations` | `GET /:organisationId/members`, `GET /:organisationId/players`, `POST /:organisationId/members`, `DELETE /:organisationId/members/:membershipId` | Org permission/role checks | `apps/api/src/organisations/routes.ts` |
| `/api/organisations` | `PATCH /:organisationId/members/:membershipId/role`, `PATCH /:organisationId/members/:membershipId/permissions` | `requireOwner` | `apps/api/src/organisations/routes.ts` |
| `/api/organisations` | `GET /:organisationId/events`, `POST /:organisationId/events`, `GET /:organisationId/events/:eventId`, `PATCH /:organisationId/events/:eventId`, `POST /:organisationId/events/:eventId/publish`, `DELETE /:organisationId/events/:eventId` | Drafts hidden from non-management; core fields locked after draft (`rules` editable anytime); delete draft-only | `apps/api/src/organisations/routes.ts` |
| `/api/organisations` | `POST /:organisationId/integrations/discord/test` | Server-side Discord webhook test | `apps/api/src/organisations/routes.ts` |
| `/api/organisations` | `POST /:organisationId/teams`, `GET /:organisationId/teams`, `GET /:organisationId/my-teams`, `POST /:organisationId/teams/:teamId/members`, `DELETE /:organisationId/teams/:teamId/members/:memberUserId` | Team roster mutations captain-only | `apps/api/src/tournaments/routes.ts` |
| `/api/organisations` | `POST /:organisationId/tournaments`, `GET /:organisationId/tournaments`, `GET /:organisationId/tournaments/:tournamentId/registrations` | Uses `requireOrganisationRole`; drafts hidden from non-staff; list returns `{ tournaments }` | `apps/api/src/tournaments/routes.ts` |
| `/api/organisations` | `POST /:organisationId/tournaments/:tournamentId/register`, `GET /:organisationId/my-registrations`, `POST /:organisationId/tournaments/:tournamentId/registrations/:registrationId/cancel` | `FOR UPDATE` row lock + auto-waitlist; cancel auto-promotes earliest waitlisted | `apps/api/src/tournaments/routes.ts` |
| `/api/organisations` | `POST .../close-registration`, `POST .../mark-ready`, `POST .../generate-fixtures` | Under `/:organisationId/tournaments/:tournamentId/*`; SE/RR/DE generators | `apps/api/src/tournaments/match-routes.ts` |
| `/api/organisations` | `GET .../rounds`, `GET .../matches`, `GET .../matches/:matchId`, `PATCH .../matches/:matchId/schedule`, `POST .../matches/:matchId/start`, `POST .../matches/:matchId/submit-result`, `POST .../matches/:matchId/verify-result`, `POST .../matches/:matchId/correct-result`, `POST .../matches/:matchId/walkover`, `POST .../matches/:matchId/dispute`, `POST .../matches/:matchId/resolve-dispute`, `GET .../standings`, `GET .../bracket` | Match lifecycle, scoring, audit log, bracket & RR standings (`GET .../matches/:matchId` wraps `{ match: { ... } }`) | `apps/api/src/tournaments/match-routes.ts` |
| `/api/organisations` | `GET\|POST /:organisationId/stations`, `PATCH\|DELETE /:organisationId/stations/:stationId` | Ground ops station CRUD | `apps/api/src/operations/routes.ts` |
| `/api/organisations` | `GET /:organisationId/events/:eventId/check-ins`, `POST /:organisationId/events/:eventId/check-in`, `GET /:organisationId/events/:eventId/participants` | `POST .../check-in` requires `userId` string | `apps/api/src/operations/routes.ts` |
| `/api/organisations` | `GET\|POST /:organisationId/announcements`, `DELETE /:organisationId/announcements/:announcementId` | Broadcast banner CRUD | `apps/api/src/operations/routes.ts` |
| `/api/organisations` | `GET /:organisationId/analytics/overview`, `GET /:organisationId/tournaments/:tournamentId/podium`, `GET /:organisationId/tournaments/:tournamentId/report`, `GET /:organisationId/leaderboard?game=...` | Overview aggregates, podium, report JSON, leaderboard | `apps/api/src/analytics/routes.ts` |
| `/api/organisations` | `POST /:organisationId/analyzer/verify-match`, `POST /:organisationId/analyzer/analyze` | `verify-match` updates `player_profiles.gamingAccounts` (not `matches`); `analyze` proxies Gemini/Gemma API via `GEMINI_API_KEY` | `apps/api/src/analytics/routes.ts` |
| `/api/organisations` | `GET /:organisationId/search?q=...&limit=...` | Shared `performGlobalSearch` (sanitizes players unless `search:players_full`) | `apps/api/src/search/routes.ts` |
| `/api` | `GET /search?q=...&organisationId=...&limit=...` | Cross-entry alias invoking `performGlobalSearch` | `apps/api/src/search/routes.ts` |
| `/api/notifications` | `GET /`, `GET /unread-count`, `PATCH /:id/read`, `POST /mark-all-read`, `DELETE /:id`, `DELETE /clear-all`, `GET /stream` (SSE, 20s ping), `POST /test-trigger` | Authenticated user notifications + SSE | `apps/api/src/notifications/routes.ts` |

### Module-by-Module Backing & Data Flow

| Module | Backing Status | Primary Frontend Files | Backend / Storage Mechanism |
|--------|----------------|------------------------|-----------------------------|
| **Auth & Profile** | **Postgres/API-backed** (local cache) | `apps/web/src/auth/AuthPage.tsx`, `apps/web/src/components/PasswordResetSection.tsx`, `apps/web/src/profile/PlayerProfileModal.tsx`, `apps/web/src/profile/playerProfileStore.ts`, `apps/web/src/profile/avatarPresets.ts` | Better Auth `/api/auth/*`, `/api/me`, `PATCH /api/me/profile`; caches `onyx_current_avatar`, `onyx_selected_org_id`. `PasswordResetSection.tsx:118-128,169-176` includes preview-mode mock fallbacks on network/session errors. `playerProfileStore.ts` synthesizes default Elo/stats in an in-memory `Map` when absent. |
| **Events** | **Hybrid** (Postgres + fallback/local prize pool) | `apps/web/src/events/EventsView.tsx` | Reads/writes `/api/organisations/:orgId/events`; falls back to hardcoded `FALLBACK_DEFAULT_EVENTS` when empty/offline. Prize pool persists to both `localStorage` (`onyx_prizepool_${eventId}`, `onyx_prizepool_active`) and `PATCH /events/:id` (`rules` column). |
| **Tournaments** | **Hybrid** (Postgres + `localStorage` extras) | `apps/web/src/tournaments/TournamentsView.tsx`, `apps/web/src/tournaments/PodiumModal.tsx`, `apps/web/src/tournaments/PickemChallengeModal.tsx`, `apps/web/src/certificates/CertificateModal.tsx` | Core list/create/bracket/standings/close-registration/podium hit Postgres APIs (note broken `open-registration` & `fixtures` paths + enum mismatch; see Anti-Patterns). `PickemChallengeModal.tsx` is 100% `localStorage` (`onyx_pickem_${tournamentId}`) with hardcoded fixtures. `CertificateModal.tsx` generates Canvas PNGs client-side with no DB record. |
| **Registrations** | **Postgres/API-backed** | `apps/web/src/tournaments/TournamentsView.tsx`, `apps/web/src/events/EventsView.tsx` | `POST .../register` (row-locked `FOR UPDATE` + waitlist), `GET /my-registrations`, `POST .../cancel` (auto-promotes earliest waitlisted), `GET .../registrations`. |
| **Matches** | **Postgres/API-backed** | `apps/web/src/matches/MatchesView.tsx` | Calls `/matches`, `/matches/:id`, `/schedule`, `/start`, `/submit-result`, `/verify-result`, `/walkover`, `/dispute`. Backend `correct-result` and `resolve-dispute` routes have no UI controls in `MatchesView.tsx:801-1360`. |
| **Teams & Players** | **Hybrid** (Postgres + mock Free Agents) | `apps/web/src/teams/TeamsView.tsx`, `apps/web/src/teams/FreeAgentsView.tsx` | My Teams, All Teams, Player Directory, and Staff & Permissions use Postgres APIs. **`FreeAgentsView.tsx` is 100% `localStorage`/mock-only** (`onyx_free_agents_${organisationId}`, `DEFAULT_AGENTS`, recruit button only shows toast). |
| **Leaderboard** | **Hybrid** (Postgres + mock fallback + local merge) | `apps/web/src/leaderboard/LeaderboardView.tsx` | Fetches `GET /leaderboard?game=...`; falls back to hardcoded `OVERALL_CAMPUS_ROSTER`/`GAME_SPECIFIC_ROSTERS` and merges `localStorage` (`onyx_current_avatar`, `onyx_user_profile`, `onyx_leaderboard_custom_entries`). |
| **Stations / Operations** | **Hybrid** (Postgres Tabs 1–2; mock Tab 3) | `apps/web/src/operations/OfflineOperationsView.tsx`, `apps/web/src/operations/StationBookingTab.tsx`, `apps/web/src/operations/arenaConfigStore.ts` | Tab 1 (`gaming_stations`) and Tab 2 (`check_ins`, `/participants`) are Postgres/API-backed (QR quick check-in has payload mismatch; see Anti-Patterns). **Tab 3 (`StationBookingTab.tsx` + `arenaConfigStore.ts`) is 100% `localStorage`/mock-only** (`onyx_station_scrim_bookings`, `onyx_arena_venue_config`, `onyx_arena_stations_config`, 12 default rigs). |
| **Announcements** | **Postgres/API-backed** | `apps/web/src/announcements/AnnouncementsBanner.tsx` | Polls `GET /announcements` every 12s; `dismissedIds` live only in component state. |
| **Broadcast / OBS** | **Mock-only** (Studio) / **API-polling with mismatches** (Overlay) | `apps/web/src/broadcast/BroadcastStudioView.tsx`, `apps/web/src/overlay/OBSOverlayView.tsx` | **`BroadcastStudioView.tsx` is 100% client-side mock** (simulated viewer counts and OBS WebSocket toggle, zero API/sync). `OBSOverlayView.tsx` (`?overlay=true`) polls API every 3s for match + announcements but has response-shape mismatches (see Anti-Patterns). |
| **AI Match Analyzer** | **Hybrid** (Gemini proxy + heuristic fallback + local disputes) | `apps/web/src/analyzer/ScreenshotAnalyzerView.tsx`, `apps/web/src/analyzer/gemmaAiService.ts`, `apps/web/src/analyzer/MatchCardModal.tsx` | Calls `POST /analyzer/analyze` (server Gemini proxy), silently falling back to `fallbackHeuristicAnalysis()` / `generateOfflinePlatformAnswer()`. `verify-match` updates `player_profiles.gamingAccounts` (not `matches`) and mirrors to `onyx_leaderboard_custom_entries`. **Disputes tab is 100% `localStorage`-only** (`onyx_analyzer_disputes`), disconnected from Postgres `match_results`/`result_audit_log`. |
| **Calculators** | **Client-only (stateless)** | `apps/web/src/calculators/GameCalculatorsView.tsx` | Pure client-side React calculators for 8 games; zero API calls and zero `localStorage`. |
| **Analytics** | **Postgres/API-backed** (Dashboard) / **Client-only** (Tracker) | `apps/web/src/analytics/AnalyticsView.tsx`, `apps/web/src/analytics/eventTracker.ts`, `apps/web/src/App.tsx` (`OverviewPage`) | `AnalyticsView.tsx` and `OverviewPage` fetch `GET /analytics/overview` (CSV export client-side via `ExportService.ts`). `eventTracker.ts` logs client telemetry to `localStorage["onyx_event_log"]` (capped at 50), dispatches DOM CustomEvents, and optionally calls `window.gtag`. |
| **Notifications** | **Postgres/API + SSE** (`localStorage` cache) | `apps/web/src/notifications/notificationsStore.ts`, `apps/web/src/notifications/NotificationDrawer.tsx` | Loads `/api/notifications`, streams live updates from `/api/notifications/stream`, caches under `onyx_notifications_cache_v2` & `onyx_reduced_notifications`. Client-created alerts call `POST /api/notifications/test-trigger`. |
| **Search** | **Hybrid** (Postgres + client nav filter) | `apps/web/src/components/GlobalSearch.tsx`, `apps/web/src/App.tsx` | Debounced 180ms `GET /api/organisations/:orgId/search` for events/tournaments/players combined with client-side filtering of `dynamicNavItems`. |
| **Settings** | **Hybrid** (Postgres + mock deletion/lookup/directorate) | `apps/web/src/settings/SettingsView.tsx` | Profile (`/api/me/profile`), Gaming IDs, Password (`authClient.changePassword`), Org Branding/Socials/Sponsors/Webhook URL (`PATCH /api/organisations/:orgId`) hit Postgres. Appearance, Theme, SFX mute, Directorate (`organizersStore.ts` -> `onyx_organizers_directory`), and Player Stat Lookup (`SAMPLE_PLAYERS` + synthetic fallback) are local/mock. **Account deletion modal (`SettingsView.tsx:2732-2738`) is 100% client-side mock** (no API/email call). |
| **Theme / Appearance / Audio** | **Client-only (`localStorage`)** | `apps/web/src/theme/ThemeContext.tsx`, `apps/web/src/theme/ThemeSelectorModal.tsx`, `apps/web/src/design-system/AppearanceContext.tsx`, `apps/web/src/audio/soundFX.ts`, `apps/web/index.html` | `onyx_theme`, `onyx_auto_game_theme` (`setGameTheme()` is an intentional no-op at `ThemeContext.tsx:327-332`), `onyx_appearance` (with flash-free inline script in `index.html:11-27`), `onyx_sfx_muted` (pure Web Audio synthesis). |
| **Contact** | **Mock-only (`localStorage`)** | `apps/web/src/contact/ContactModal.tsx`, `apps/web/src/contact/organizersStore.ts` | Reads/writes `onyx_organizers_directory`; inquiry form simulates submission via timeout with no API or email dispatch. |
| **Legal & Consent** | **Static UI + `localStorage` consent** | `apps/web/src/legal/LegalLayout.tsx`, `apps/web/src/legal/TermsOfServiceView.tsx`, `apps/web/src/legal/PrivacyPolicyView.tsx`, `apps/web/src/components/CookieConsentBanner.tsx` | Static pre-auth legal documents (accessible via `/terms`, `/privacy`, `#terms-of-service`, `#privacy-policy`). `CookieConsentBanner.tsx` persists `onyx_cookie_consent`. Note: `PrivacyPolicyView.tsx:442` only discloses `onyx_theme` and `onyx_sidebar_hidden`, omitting ~15 other `localStorage` keys actually used by the app. |
| **Design Playground** | **Client-only (static)** | `apps/web/src/design-system/DesignPlayground.tsx` | Interactive token/component preview surface; zero API calls. |

**Consolidated `localStorage` Keys Observed:**
- Navigation/Shell: `onyx_active_page`, `onyx_sidebar_hidden`, `onyx_selected_org_id`, `onyx_cookie_consent`
- Appearance/Audio: `onyx_appearance`, `onyx_theme`, `onyx_auto_game_theme`, `onyx_sfx_muted`
- Profile/Notifications/Telemetry: `onyx_current_avatar`, `onyx_user_profile`, `onyx_notifications_cache_v2`, `onyx_reduced_notifications`, `onyx_event_log`
- Mock/Hybrid Domain Data: `onyx_prizepool_${eventId}`, `onyx_prizepool_active`, `onyx_pickem_${tournamentId}`, `onyx_free_agents_${organisationId}`, `onyx_leaderboard_custom_entries`, `onyx_station_scrim_bookings`, `onyx_arena_venue_config`, `onyx_arena_stations_config`, `onyx_analyzer_disputes`, `onyx_organizers_directory`

**State Management:**
- Use React Context only for cross-app visual preferences (`AppearanceProvider`, `ThemeProvider`).
- Use feature-level `useState`/`useEffect` with `fetch(..., { credentials: "include" })` for API-backed modules, supplemented by lightweight module-level stores (`notificationsStore.ts`, `arenaConfigStore.ts`, `organizersStore.ts`, `playerProfileStore.ts`).
- Use DOM CustomEvents (`onyx_tournament_match_advanced`, `eventTracker.ts`) sparingly for decoupled cross-widget notifications within the same tab.

## Key Abstractions

**Permission Context & Default-Deny Resolver:**
- Purpose: Uniform RBAC contract across backend middleware and frontend page/action gates.
- Examples: `apps/api/src/auth/permissions.ts`, `apps/web/src/auth/permissions.ts`
- Pattern: Role default sets + explicit override array (`owner` bypasses; `OWNER_EXCLUSIVE_PERMISSIONS` guarded against escalation).

**Fixture Engine & Progression Pipeline:**
- Purpose: Pure functions that transform seeded registrations into `tournament_rounds`, `matches`, and `match_participants`, then validate scores and propagate winners.
- Examples: `apps/api/src/tournaments/fixture-engine-se.ts`, `apps/api/src/tournaments/fixture-engine-rr.ts`, `apps/api/src/tournaments/fixture-engine-de.ts`, `apps/api/src/tournaments/scoring.ts`, `apps/api/src/tournaments/progression.ts`
- Pattern: Transaction-wrapped pure domain logic invoked by `apps/api/src/tournaments/match-routes.ts`.

**Adaptive Theme & Token System:**
- Purpose: Separates global Light/Dark/System appearance (`data-appearance` attribute on `<html>`) from selectable background/accent themes and game-specific palettes.
- Examples: `apps/web/src/design-system/AppearanceContext.tsx`, `apps/web/src/theme/ThemeContext.tsx`, `apps/web/src/design-system/game-themes.ts`, `apps/web/src/design-system/tokens.css`
- Pattern: CSS custom properties overridden via `[data-appearance="light|dark|system"]` and runtime `style.setProperty`.

**Database Export & Serverless-Safe Hono App:**
- Purpose: Exports both Hono `app` (and `AppType` RPC type) for serverless adapters and runs via `@hono/node-server` in `dev.ts`.
- Examples: `apps/api/src/index.ts`, `apps/api/src/dev.ts`, `packages/db/src/index.ts`
- Pattern: Separation of app factory/definition from HTTP listener binding.

## Entry Points

**Web SPA:**
- Location: `apps/web/index.html` -> `apps/web/src/main.tsx` -> `apps/web/src/App.tsx`
- Triggers: Browser load of Vite dev server or built static bundle.
- Responsibilities: Flash-free appearance script, CSS token loading, React root mount, query/pathname/hash routing, auth check, shell rendering.

**API Server (Node.js):**
- Location: `apps/api/src/dev.ts` -> `apps/api/src/index.ts`
- Triggers: `pnpm dev` / `@onyx/api` runtime; binds `PORT ?? 8787`.
- Responsibilities: Registers middleware, mounts all Hono routers, serves REST + SSE endpoints, exposes health checks.

**API Server (Module Export):**
- Location: `apps/api/src/index.ts` (`export default app`, `export type AppType`)
- Triggers: External serverless/edge adapter or test runner importing the Hono instance directly.
- Responsibilities: Handles Web Standard `Request` -> `Response` lifecycle without binding a port.

**Operational CLI Scripts:**
- Location: `apps/api/src/scripts/bootstrap-owner.ts`, `apps/api/src/scripts/test-email.ts`
- Triggers: Manual operator execution via Node/tsx.
- Responsibilities: Bootstraps initial organisation owner membership; validates SMTP email delivery.

**Database Migration CLI:**
- Location: `packages/db/drizzle.config.ts`
- Triggers: `pnpm db:generate`, `pnpm db:migrate` (via `drizzle-kit`).
- Responsibilities: Diffs `packages/db/src/schema.ts` + `packages/db/src/auth-schema.ts` into SQL migrations under `packages/db/drizzle/`.

## Architectural Constraints

- **Threading:** Single-threaded Node.js event loop (`apps/api`) and single-threaded browser main thread (`apps/web`). No worker threads or background job queue exist; SSE heartbeats, email sends, Discord webhooks, and Gemini proxy calls run inline on the API process.
- **Global in-memory state:** Three server modules maintain module-level `Map` instances that break horizontal scaling and serverless cold starts:
  - `apps/api/src/middleware/rate-limiter.ts` (sliding-window IP buckets)
  - `apps/api/src/services/notifications.ts` (`NotificationStreamManager` active SSE connections)
  - `apps/api/src/auth/email.ts` (`devLatestActions` map for local verification/reset links)
- **Database connection pool:** `packages/db/src/index.ts` caps `postgres` client at `max: 5`, `idle_timeout: 20`, `connect_timeout: 10`, with a custom DNS fallback to `8.8.8.8`/`1.1.1.1` for Neon/AWS hostnames and a mock placeholder URL fallback when `DATABASE_URL` is absent.
- **Circular imports:** None detected across package boundaries (`apps/api` -> `@onyx/db`; `apps/web` has no workspace package imports).
- **Decoupled shared package:** `packages/shared` exists in the workspace but neither `apps/api` nor `apps/web` imports it, forcing manual duplication of role/permission definitions.

## Anti-Patterns

### 1. Frontend-to-Backend Route & Payload Contract Drift
**What happens:** Multiple UI flows call nonexistent endpoints, wrong HTTP payload fields, or wrong response shapes:
- `apps/web/src/tournaments/TournamentsView.tsx:298,728,748` calls `POST .../open-registration` and `POST .../fixtures`, whereas `apps/api/src/tournaments/match-routes.ts` defines no `open-registration` route and exposes `POST .../generate-fixtures`.
- `apps/web/src/operations/OfflineOperationsView.tsx:247-250` posts `{ query, method: "qr" }` to `POST /events/:eventId/check-in`, whereas `apps/api/src/operations/routes.ts:187-188` requires `userId` (returns HTTP 400).
- `apps/web/src/overlay/OBSOverlayView.tsx:56-81` expects flat `{ result, participants, round, tournament }` and `scoreData.participant1Rounds`, whereas `apps/api/src/tournaments/match-routes.ts:459-466` returns `{ match: { ..., participants, result, auditHistory } }` and `apps/api/src/tournaments/scoring.ts:23-24` writes `participant1Wins`/`participant2Wins`.
- `apps/web/src/App.tsx:1790-1796` (`OverviewPage`) checks `Array.isArray(data)` on `GET /tournaments`, whereas `apps/api/src/tournaments/routes.ts:619` returns `{ tournaments: result }`, leaving Overview tournaments empty.
**Why it's wrong:** Core operational actions silently fail or render empty/zeroed state in production.
**Do this instead:** Share request/response DTO types (or consume Hono `AppType` RPC client exported at `apps/api/src/index.ts:144`) via `packages/shared` so mismatches fail `pnpm typecheck`.

### 2. Schema-vs-UI Enum & Status Divergence
**What happens:**
- `packages/db/src/schema.ts:91` restricts `tournament_game` to `["tekken7", "fc26", "mortal_kombat1"]`, while `apps/web/src/tournaments/TournamentsView.tsx:1239-1246` offers 8 games (`valorant`, `cs2`, `bgmi`, `r6_siege`, `f1_25`, etc.).
- `packages/db/src/schema.ts:290` comments `occupied`, while `apps/api/src/analytics/routes.ts` and `apps/web/src/operations/OfflineOperationsView.tsx` use `in_use`.
- `apps/web/src/tournaments/TournamentsView.tsx:1092` builds `/assets/games/${reg.game}-hero.svg`, which 404s for `r6_siege` (`r6siege-hero.svg`), `f1_25` (`f125-hero.svg`), and `mortal_kombat1` (`mk1-hero.svg`).
**Why it's wrong:** Creating tournaments for 5 advertised games fails PostgreSQL enum validation; artwork watermarks break silently via `onError`.
**Do this instead:** Drive game selectors and asset paths from `apps/web/src/design-system/game-themes.ts` and synchronize `tournament_game` enum values with a Drizzle migration.

### 3. Direct Browser Calls to Third-Party Webhooks
**What happens:** `apps/web/src/settings/SettingsView.tsx:611-617` calls `fetch(discordWebhookUrl, { method: "POST" })` directly from the browser instead of `POST /api/organisations/:organisationId/integrations/discord/test` (`apps/api/src/organisations/routes.ts`).
**Why it's wrong:** Triggers browser CORS issues and encourages exposing privileged webhook URLs to client code.
**Do this instead:** Route all webhook test pings through the backend proxy endpoint `/api/organisations/:organisationId/integrations/discord/test`.

### 4. Double-Elimination Progression & Podium Incomplete
**What happens:** `apps/api/src/tournaments/match-routes.ts:899-907` invokes `advanceSingleEliminationWinner()` for `double_elimination` tournaments instead of routing losers to a lower bracket, and `apps/api/src/analytics/routes.ts` podium calculation assumes single-elimination structure.
**Why it's wrong:** Double-elimination tournaments cannot drop losers into the lower bracket or compute accurate final placements.
**Do this instead:** Implement dedicated double-elimination loser-drop advancement in `apps/api/src/tournaments/progression.ts` and format-aware podium resolution.

### 5. Permission Override Bypass on Tournament/Match Routers
**What happens:** `apps/api/src/tournaments/routes.ts` and `apps/api/src/tournaments/match-routes.ts` guard endpoints with `requireOrganisationRole` without passing a `requiredPermission`.
**Why it's wrong:** Custom per-member permission overrides stored in `organisation_memberships.permissions` are ignored on tournament, registration, and match endpoints.
**Do this instead:** Use `requireOrganisationPermission("<perm>")` consistently, matching `apps/api/src/organisations/routes.ts`.

### 6. Simulated Success for High-Trust Actions & Hardcoded Org Fallback
**What happens:**
- `apps/web/src/settings/SettingsView.tsx:2732-2738` marks account deletion as submitted (`setDeleteSubmitted(true)`) without calling any API or sending email, yet displays "deletion ticket has been registered... confirmation email has been dispatched."
- `apps/web/src/components/PasswordResetSection.tsx:118-128,169-176` returns fake success messages when session/network errors occur.
- `apps/web/src/App.tsx` (`OverviewPage` and shell fallback) and `apps/web/src/analyzer/gemmaAiService.ts` fall back to a hardcoded organisation UUID (`483ccec2-efca-442f-a534-4f0bed1587b9`).
- `apps/web/src/components/StickyMobileCTA.tsx:62` has a dead ternary (`isOrganiserOrAbove ? "Tournaments" : "Tournaments"`).
**Why it's wrong:** Misleads users about DPDP/GDPR erasure compliance and password state, and binds users with no membership to a hardcoded org UUID.
**Do this instead:** Remove preview-mode success stubs in production builds, wire account deletion to an authenticated backend endpoint, and render an empty/onboarding state when no organisation membership exists.

## Error Handling

**Strategy:** Centralized Hono error boundary on the API plus per-view try/catch banner state on the frontend; several frontend views degrade silently to fallback mock data on fetch failure.

**Patterns:**
- **API unhandled boundary:** `apps/api/src/index.ts:73-92` catches thrown errors, logs via `console.error`, and hides `message`/`stack` unless `DEBUG=true` or `NODE_ENV=development`.
- **Route validation:** Routes return explicit HTTP `400`/`401`/`403`/`404`/`409`/`503` JSON payloads (`{ error: string }`), guarding JSON parsing in `try/catch` (`apps/api/src/operations/routes.ts:184`).
- **Database probe:** `GET /health/db` catches connection failures and returns HTTP `503` (`apps/api/src/index.ts:121-142`).
- **Frontend resilience:** Feature views display inline `{ text, type: "success" | "error" }` banners; `EventsView`, `LeaderboardView`, `gemmaAiService`, and `OverviewPage` swallow fetch failures and render hardcoded/cached fallback data.

## Cross-Cutting Concerns

**Logging:**
- API uses `hono/logger()` only when `DEBUG=true` or `NODE_ENV=development` (`apps/api/src/index.ts:20-24`) plus `console.error` for unhandled and DB errors.
- Frontend uses `apps/web/src/analytics/eventTracker.ts` (`localStorage` ring buffer of 50 events + DOM event + optional `window.gtag`).

**Validation:**
- UUID validation via `isUuid` (`apps/api/src/auth/role-policy.ts`).
- Domain validators in `apps/api/src/tournaments/validation.ts`, `apps/api/src/tournaments/scoring.ts`, `apps/api/src/organisations/social-links.ts`, and `apps/api/src/auth/permissions.ts` (`validatePermissionOverrides`).
- PostgreSQL `CHECK` and partial unique constraints enforce capacity, team-size bounds, and single active registration per user/team.

**Authentication & Security Headers:**
- Better Auth `HttpOnly` cookie sessions (`credentials: "include"`), OAuth token encryption (`encryptOAuthTokens: true`), strict CORS allowlist from `WEB_URL`, `secureHeaders` (`nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection`, `strict-origin-when-cross-origin`), and in-memory IP rate limiting (`apps/api/src/middleware/rate-limiter.ts`).

**Accessibility & Reduced Motion:**
- `apps/web/src/design-system/tokens.css:450-466` zeroes animation/transition durations under `prefers-reduced-motion: reduce`.
- `apps/web/src/components/OnyxAnimatedLogo.tsx:300-313` disables SVG keyframe animations under `prefers-reduced-motion: reduce`.

---

*Architecture analysis: 2026-12-26*
