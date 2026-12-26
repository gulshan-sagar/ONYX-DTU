---
last_mapped_commit: 95ab53c21f040e6938c3256c4ec25a0528eb593c
last_mapped_at: 2026-12-26
---
# Codebase Structure

**Analysis Date:** 2026-12-26

## Directory Layout

> **Note:** Built from verified file reads inside the pnpm monorepo. Binary assets (`.png`, `.jpg`, `.webp`, `.ico`) referenced by `index.html`, `site.webmanifest`, and `ThemeContext.tsx` are noted explicitly as *referenced* rather than byte-inspected.

```text
ONYX-DTU/
├── package.json                        # Root workspace scripts (dev, build, typecheck, test, db:*)
├── pnpm-workspace.yaml                 # Declares `apps/*` and `packages/*`
├── tsconfig.base.json                  # Shared strict TS config (ES2022, ESNext, Bundler, noEmit)
├── README.md                           # Project overview and quickstart
├── docs/
│   ├── ARCHITECTURE.md                 # High-level platform architecture note
│   └── PHASE_2_AUTHENTICATION.md       # Better Auth setup and phase 2 auth design
├── packages/
│   ├── shared/
│   │   ├── package.json                # `@onyx/shared` (zero runtime deps)
│   │   ├── tsconfig.json
│   │   └── src/
│   │       └── index.ts                # `ID`, `OrganisationBranding`, `ApiError`, `ORGANISATION_ROLES`
│   └── db/
│       ├── package.json                # `@onyx/db` (drizzle-orm, postgres, drizzle-kit)
│       ├── tsconfig.json
│       ├── tsconfig.build.json         # Compiles JS/DTS into `packages/db/dist/`
│       ├── drizzle.config.ts           # Drizzle Kit config (dialect: postgresql)
│       ├── drizzle/                    # Generated SQL migrations (0000–0006) + meta journal
│       │   ├── meta/_journal.json      # 7 migration entries
│       │   └── 0006_double_elimination.sql
│       └── src/
│           ├── index.ts                # Pool, Neon DNS fallback, `verifyDatabaseConnection`, re-exports
│           ├── schema.ts               # 17 business tables + 11 pgEnums
│           └── auth-schema.ts          # 4 Better Auth tables (`user`, `session`, `account`, `verification`)
├── apps/
│   ├── api/
│   │   ├── package.json                # `@onyx/api` (Hono 4.7, Better Auth 1.6, Nodemailer, Vitest)
│   │   ├── tsconfig.json
│   │   ├── vitest.config.ts            # Node test environment config
│   │   └── src/
│   │       ├── dev.ts                  # `@hono/node-server` listener (`PORT ?? 8787`)
│   │       ├── index.ts                # Hono app, middleware, router mounts, health routes, `AppType`
│   │       ├── middleware/
│   │       │   └── rate-limiter.ts     # In-memory sliding-window rate limiter
│   │       ├── auth/
│   │       │   ├── index.ts            # Better Auth instance + `player_profiles` hook
│   │       │   ├── routes.ts           # `/api/auth/*`, `/api/auth/dev/*`, `/api/config/auth`, `/api/me*`
│   │       │   ├── permissions.ts      # Granular RBAC matrix & Hono middleware
│   │       │   ├── permissions.test.ts # Vitest unit tests for RBAC resolution
│   │       │   ├── role-policy.ts      # Role groups, hierarchy rules, `isUuid`
│   │       │   ├── role-policy.test.ts # Vitest unit tests for role policy
│   │       │   └── email.ts            # Gmail SMTP / Resend sender + `devLatestActions` map
│   │       ├── organisations/
│   │       │   ├── routes.ts           # Org settings, members, events, Discord webhook test
│   │       │   ├── routes.test.ts      # Vitest unit tests for social-link validation
│   │       │   └── social-links.ts     # HTTPS social link validator
│   │       ├── tournaments/
│   │       │   ├── routes.ts           # Teams, tournaments, registrations, waitlist promotion
│   │       │   ├── match-routes.ts     # Fixture gen, scheduling, scoring, disputes, standings, bracket
│   │       │   ├── validation.ts       # Tournament input validators
│   │       │   ├── fixture-engine-se.ts# Single-elimination generator
│   │       │   ├── fixture-engine-rr.ts# Round-robin generator
│   │       │   ├── fixture-engine-de.ts# Double-elimination generator
│   │       │   ├── scoring.ts          # Tekken 7 / MK1 / FC26 score validators
│   │       │   ├── scoring.test.ts     # Vitest unit tests for scoring
│   │       │   └── progression.ts      # SE winner advancement logic
│   │       ├── operations/
│   │       │   └── routes.ts           # Gaming stations, check-ins, participants, announcements
│   │       ├── analytics/
│   │       │   └── routes.ts           # Overview KPIs, podium, report, leaderboard, Gemini AI proxy
│   │       ├── search/
│   │       │   ├── routes.ts           # Org-scoped & global search endpoints
│   │       │   ├── helpers.ts          # Alias detection, subsequence matching, ranking
│   │       │   └── search.test.ts      # Vitest unit tests for search helpers
│   │       ├── notifications/
│   │       │   └── routes.ts           # Notification CRUD + `/stream` SSE + `/test-trigger`
│   │       ├── services/
│   │       │   ├── notifications.ts    # DB CRUD + in-memory SSE `NotificationStreamManager`
│   │       │   └── discord.ts          # Discord webhook embed dispatcher
│   │       └── scripts/
│   │           ├── bootstrap-owner.ts  # CLI script to assign initial org owner
│   │           └── test-email.ts       # CLI script to verify SMTP configuration
│   └── web/
│       ├── package.json                # `@onyx/web` (React 19, Vite 6.2, Tailwind v4, Lucide)
│       ├── tsconfig.json
│       ├── vite.config.ts
│       ├── index.html                  # Document shell, SEO/OG meta, flash-free appearance script
│       ├── public/                     # Static brand marks, favicons, SEO files, SVG/image assets
│       │   ├── onyx-mark.svg           # Standalone vector emblem (verified)
│       │   ├── onyx-lockup.svg         # Mark + "ONYX 2.0" wordmark (verified)
│       │   ├── favicon.svg             # Squircle SVG favicon (verified)
│       │   ├── site.webmanifest        # PWA manifest (verified)
│       │   ├── robots.txt              # Crawler rules (verified)
│       │   ├── sitemap.xml             # SEO sitemap (verified)
│       │   └── assets/
│       │       ├── games/              # Verified hero SVGs (8 files)
│       │       │   ├── valorant-hero.svg
│       │       │   ├── cs2-hero.svg
│       │       │   ├── bgmi-hero.svg
│       │       │   ├── fc26-hero.svg
│       │       │   ├── tekken7-hero.svg
│       │       │   ├── r6siege-hero.svg
│       │       │   ├── f125-hero.svg
│       │       │   └── mk1-hero.svg
│       │       └── themes/             # Referenced theme wallpapers (9 images; see Brand Assets)
│       └── src/
│           ├── main.tsx                # Root mount + AppearanceProvider/ThemeProvider + CSS imports
│           ├── App.tsx                 # Shell, router (`#hash`/pathname/query), Overview, inline modals
│           ├── styles.css              # `@import "tailwindcss"` + legacy bridge CSS (1,440 lines)
│           ├── design-system/
│           │   ├── tokens.css          # CSS custom properties, dark/light/system, reduced motion
│           │   ├── animations.css      # Keyframes & transition classes (330 lines)
│           │   ├── components.css      # Shared layout & glass component styles (2,636 lines)
│           │   ├── AppearanceContext.tsx
│           │   ├── game-themes.ts      # 8-game accent & hero SVG registry
│           │   └── DesignPlayground.tsx
│           ├── auth/
│           │   ├── auth-client.ts      # Better Auth React client
│           │   ├── AuthPage.tsx        # Sign-in, sign-up, OAuth, password reset UI
│           │   └── permissions.ts      # Frontend RBAC mirror + `canAccessPage`
│           ├── events/
│           │   └── EventsView.tsx      # Events CRUD, prize pool, registrations (hybrid)
│           ├── tournaments/
│           │   ├── TournamentsView.tsx # Tournaments, brackets, standings, registrations
│           │   ├── PodiumModal.tsx     # Tournament podium view
│           │   └── PickemChallengeModal.tsx  # LocalStorage Pick'em predictions
│           ├── matches/
│           │   └── MatchesView.tsx     # Live match control, scoring, walkover, disputes, audit log
│           ├── teams/
│           │   ├── TeamsView.tsx       # Teams, Player Directory, Staff & Permissions
│           │   └── FreeAgentsView.tsx  # LocalStorage Free Agents LFT board
│           ├── operations/
│           │   ├── OfflineOperationsView.tsx # Stations (Tab 1) & Check-ins (Tab 2)
│           │   ├── StationBookingTab.tsx     # LocalStorage scrim booking (Tab 3)
│           │   └── arenaConfigStore.ts       # LocalStorage venue & 12-station config
│           ├── announcements/
│           │   └── AnnouncementsBanner.tsx   # 12s-polled org broadcast banner
│           ├── leaderboard/
│           │   └── LeaderboardView.tsx       # Campus & per-game Elo rankings (hybrid)
│           ├── analytics/
│           │   ├── AnalyticsView.tsx         # KPI dashboard & CSV export
│           │   └── eventTracker.ts           # Client-side event ring buffer + gtag hook
│           ├── broadcast/
│           │   └── BroadcastStudioView.tsx   # Mock caster desk / OBS studio UI
│           ├── overlay/
│           │   └── OBSOverlayView.tsx        # Transparent `?overlay=true` browser-source HUD
│           ├── analyzer/
│           │   ├── ScreenshotAnalyzerView.tsx# Screenshot upload, AI results, local disputes tab
│           │   ├── gemmaAiService.ts         # Backend proxy caller + heuristic/offline fallbacks
│           │   └── MatchCardModal.tsx        # Shareable verified match card modal
│           ├── calculators/
│           │   └── GameCalculatorsView.tsx   # Stateless 8-game tournament calculators
│           ├── notifications/
│           │   ├── notificationsStore.ts     # API + SSE + localStorage cache store
│           │   └── NotificationDrawer.tsx    # Slide-out notification inbox
│           ├── settings/
│           │   └── SettingsView.tsx          # Profile, branding, socials, sponsors, webhooks, legal
│           ├── theme/
│           │   ├── ThemeContext.tsx          # 11 selectable themes (`onyx_theme`)
│           │   └── ThemeSelectorModal.tsx    # Theme picker modal
│           ├── audio/
│           │   └── soundFX.ts                # Web Audio API synthesized UI/rank SFX
│           ├── profile/
│           │   ├── PlayerProfileModal.tsx    # Player profile preview modal
│           │   ├── playerProfileStore.ts     # In-memory Map + default Elo/stats synthesis
│           │   └── avatarPresets.ts          # 6 inline SVG data-URI avatars + JPEG compressor
│           ├── certificates/
│           │   └── CertificateModal.tsx      # Client-side Canvas PNG / print certificate generator
│           ├── reports/
│           │   └── ExportService.ts          # Client-side CSV/report download helper
│           ├── contact/
│           │   ├── ContactModal.tsx          # Directorate contact directory & mock inquiry form
│           │   └── organizersStore.ts        # LocalStorage directorate contacts store
│           ├── legal/
│           │   ├── LegalLayout.tsx           # Shared sticky-TOC layout for Terms & Privacy
│           │   ├── TermsOfServiceView.tsx    # Public Terms of Service (11 sections)
│           │   └── PrivacyPolicyView.tsx     # Public Privacy Policy (11 sections)
│           └── components/
│               ├── OnyxLogo.tsx              # Ground-truth ONYX slashed-'O' vector mark & lockup
│               ├── OnyxAnimatedLogo.tsx      # Animated CSS/SVG logo (5 variants, reduced motion)
│               ├── SpatialHeroEmblem.tsx     # Parallax-tilt wrapper around OnyxAnimatedLogo
│               ├── GlobalSearch.tsx          # Command-palette search (debounced API + nav filter)
│               ├── AccessDeniedView.tsx      # RBAC restricted screen
│               ├── PasswordResetSection.tsx  # Immediate change + email reset widget
│               ├── BreadcrumbNav.tsx         # Schema.org BreadcrumbList nav
│               ├── CookieConsentBanner.tsx   # Bottom-right cookie preference dialog
│               ├── StickyMobileCTA.tsx       # Mobile bottom navigation bar (`md:hidden`)
│               └── NotFoundView.tsx          # 404 fallback view
└── .planning/
    └── codebase/                       # Generated GSD codebase mapping documents
```

## Directory Purposes

**`apps/web/src/`:**
- Purpose: Contains the entire React 19 single-page application organized primarily by feature domain (`events/`, `tournaments/`, `matches/`, `teams/`, `operations/`, `analyzer/`, etc.).
- Contains: Feature views (`*View.tsx`), feature modals (`*Modal.tsx`), React contexts (`*Context.tsx`), lightweight client stores (`*Store.ts`), shared UI chrome (`components/`), and CSS design tokens (`design-system/`).
- Key files: `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/src/auth/permissions.ts`, `apps/web/src/design-system/tokens.css`.

**`apps/api/src/`:**
- Purpose: Houses the Hono REST & SSE backend organized by domain slice alongside shared auth/RBAC, middleware, services, and CLI scripts.
- Contains: Route modules (`routes.ts`, `match-routes.ts`), pure fixture/scoring engines, external service adapters (`email.ts`, `discord.ts`, `notifications.ts`), and Vitest unit tests (`*.test.ts`).
- Key files: `apps/api/src/index.ts`, `apps/api/src/dev.ts`, `apps/api/src/auth/index.ts`, `apps/api/src/auth/permissions.ts`.

**`packages/db/`:**
- Purpose: Single source of truth for PostgreSQL tables, enums, constraints, connection setup, and Drizzle SQL migrations.
- Contains: Drizzle schema files (`src/schema.ts`, `src/auth-schema.ts`), compiled JS/type output (`dist/`), and migration files (`drizzle/`).
- Key files: `packages/db/src/index.ts`, `packages/db/src/schema.ts`, `packages/db/src/auth-schema.ts`, `packages/db/drizzle.config.ts`.

**`packages/shared/`:**
- Purpose: Workspace package intended for shared TypeScript domain types across frontend and backend (currently unimported by either app).
- Contains: Pure TS types and role constants.
- Key files: `packages/shared/src/index.ts`.

**`docs/`:**
- Purpose: Human-written project documentation covering high-level architecture and Phase 2 Better Auth setup.
- Contains: Markdown guides.
- Key files: `docs/ARCHITECTURE.md`, `docs/PHASE_2_AUTHENTICATION.md`.

## Key File Locations

**Entry Points:**
- `apps/web/index.html`: Browser HTML shell, SEO/OG metadata, favicons, flash-free `onyx_appearance` script.
- `apps/web/src/main.tsx`: React 19 root mount wrapped in `AppearanceProvider` and `ThemeProvider`.
- `apps/web/src/App.tsx`: Top-level SPA router, auth gate, sidebar shell, `OverviewPage`, inline modals.
- `apps/api/src/dev.ts`: Node HTTP server bootstrap (`@hono/node-server` on `PORT ?? 8787`).
- `apps/api/src/index.ts`: Hono app instance, global middleware, all router mounts, health checks, `AppType` export.

**Configuration:**
- `package.json`: Root workspace scripts (`dev`, `build`, `typecheck`, `test`, `format`, `db:generate`, `db:migrate`).
- `pnpm-workspace.yaml`: Workspace globs (`apps/*`, `packages/*`).
- `tsconfig.base.json`: Base strict TypeScript compiler options.
- `apps/web/vite.config.ts`: Vite build/dev config with Tailwind CSS v4 plugin.
- `packages/db/drizzle.config.ts`: Drizzle Kit schema & migration output config.
- `apps/api/vitest.config.ts`: Vitest Node environment config (loads root `.env` if present; never read `.env` contents).

**Core Logic:**
- `apps/api/src/auth/permissions.ts` & `apps/web/src/auth/permissions.ts`: Backend and frontend RBAC permission matrices (duplicated).
- `apps/api/src/tournaments/routes.ts` & `apps/api/src/tournaments/match-routes.ts`: Teams, tournaments, registrations, fixture generation, match scoring, disputes, standings, brackets.
- `apps/api/src/tournaments/fixture-engine-se.ts`, `fixture-engine-rr.ts`, `fixture-engine-de.ts`: Tournament bracket/round generators.
- `apps/api/src/tournaments/scoring.ts` & `progression.ts`: Game result validation and bracket progression.
- `packages/db/src/schema.ts` & `packages/db/src/auth-schema.ts`: Complete 21-table PostgreSQL schema.

**Testing:**
- `apps/api/src/auth/permissions.test.ts` (151 lines): RBAC default sets & override validation tests.
- `apps/api/src/auth/role-policy.test.ts` (214 lines): Role hierarchy & assignment policy tests.
- `apps/api/src/organisations/routes.test.ts` (83 lines): Social links URL validation tests.
- `apps/api/src/tournaments/scoring.test.ts` (198 lines): Tekken 7, MK1, and FC26 score validation tests.
- `apps/api/src/search/search.test.ts` (73 lines): Game alias detection, subsequence, and scoring tests.

## Routing in `apps/web/src/App.tsx`

No third-party router package is installed. Resolution priority inside `App.tsx`:

1. **Headless OBS Overlay bypass (`apps/web/src/App.tsx:577-587`):** URL query `?overlay=true` (optional `orgId`, `tId`, `mId`) renders `OBSOverlayView` immediately, bypassing authentication.
2. **Public Legal Pathname bypass (`apps/web/src/App.tsx:183-185,638-654`):** Pathnames `/terms-of-service` or `/terms` -> `"Terms of Service"`; `/privacy-policy` or `/privacy` -> `"Privacy Policy"` (accessible without sign-in).
3. **Password Reset Token bypass (`apps/web/src/App.tsx:656-688`):** Presence of `?token=` or `#token=` forces `AuthPage` even if `authSession` is active.
4. **Initial `#hash` lookup (`apps/web/src/App.tsx:187-188`):** Matches `window.location.hash.toLowerCase()` against `HASH_MAP`.
5. **Persisted fallback (`apps/web/src/App.tsx:189-192`):** Falls back to `localStorage.getItem("onyx_active_page")` if valid, otherwise `"Overview"`.

**Complete `PageKey` & `#hash` Alias Table (`apps/web/src/App.tsx:109-171`):**

| `PageKey` | Canonical Hash (`PAGE_TO_HASH`) | Accepted Aliases (`HASH_MAP`) | Auth / RBAC Gate (`canAccessPage`) | Primary Component |
|-----------|---------------------------------|-------------------------------|------------------------------------|-------------------|
| `Overview` | `#overview` | `#overview` | All authenticated users | Inline `OverviewPage` (`apps/web/src/App.tsx`) |
| `Broadcast Studio` | `#broadcast` | `#broadcast`, `#broadcast-studio` | `canAccessBroadcast(ctx)` | `apps/web/src/broadcast/BroadcastStudioView.tsx` |
| `Events` | `#events` | `#events` | All authenticated users | `apps/web/src/events/EventsView.tsx` |
| `Tournaments` | `#tournaments` | `#tournaments` | All authenticated users | `apps/web/src/tournaments/TournamentsView.tsx` |
| `Leaderboard` | `#leaderboard` | `#leaderboard` | All authenticated users | `apps/web/src/leaderboard/LeaderboardView.tsx` |
| `AI Match Analyzer` | `#analyzer` | `#analyzer`, `#ai-match-analyzer` | All authenticated users | `apps/web/src/analyzer/ScreenshotAnalyzerView.tsx` |
| `Players` | `#players` | `#players` | All authenticated users | `apps/web/src/teams/TeamsView.tsx` |
| `Matches` | `#matches` | `#matches` | All authenticated users | `apps/web/src/matches/MatchesView.tsx` |
| `Gaming stations` | `#stations` | `#stations`, `#gaming-stations` | `canAccessGamingStations(ctx)` | `apps/web/src/operations/OfflineOperationsView.tsx` |
| `Calculators` | `#calculators` | `#calculators`, `#game-calculators` | `canAccessCalculators(ctx)` | `apps/web/src/calculators/GameCalculatorsView.tsx` |
| `Team & permissions` | `#team` | `#team`, `#team-&-permissions` | `canManageStaff(ctx)` | `apps/web/src/teams/TeamsView.tsx` |
| `Analytics` | `#analytics` | `#analytics` | `canAccessAnalytics(ctx)` | `apps/web/src/analytics/AnalyticsView.tsx` |
| `Settings` | `#settings` | `#settings` | All authenticated users | `apps/web/src/settings/SettingsView.tsx` |
| `Playground` | `#playground` | `#playground` | All authenticated users | `apps/web/src/design-system/DesignPlayground.tsx` |
| `Terms of Service` | `#terms-of-service` | `#terms-of-service`, `#terms` (+ pathname `/terms`, `/terms-of-service`) | Public (pre-auth allowed) | `apps/web/src/legal/TermsOfServiceView.tsx` |
| `Privacy Policy` | `#privacy-policy` | `#privacy-policy`, `#privacy` (+ pathname `/privacy`, `/privacy-policy`) | Public (pre-auth allowed) | `apps/web/src/legal/PrivacyPolicyView.tsx` |

*Total:* 16 `PageKey` values and 23 `#hash` aliases. Note that `apps/web/src/App.tsx` defines two overlapping title maps (`PAGE_TITLES` at lines 154–171 and inline `pageTitles` inside `navigate()` at lines 606–620); the `useEffect` sync overwrites `navigate()`'s title with `PAGE_TITLES`.

## Brand Assets & Public Files

**Verified SVG, Manifest & SEO Files (`apps/web/public/`):**
- `apps/web/public/onyx-mark.svg` — Standalone 200x200 slashed-'O' vector mark matching `ONYX_PATH_UPPER` and `ONYX_PATH_LOWER` in `apps/web/src/components/OnyxLogo.tsx:33-39`.
- `apps/web/public/onyx-lockup.svg` — 260x60 horizontal lockup combining mark + `"ONYX 2.0"` wordmark.
- `apps/web/public/favicon.svg` — 64x64 squircle SVG favicon (distinct crimson diagonal slash mark).
- `apps/web/public/site.webmanifest` — Standalone PWA manifest referencing `/favicon-32x32.png`, `/android-chrome-192x192.png`, `/android-chrome-512x512.png`.
- `apps/web/public/robots.txt` — Allows `/`; disallows `/api/`, `/admin/`, `/reset-password`; links `https://onyxdtu.in/sitemap.xml`.
- `apps/web/public/sitemap.xml` — Lists 10 canonical URLs on `https://onyxdtu.in` (note: uses path-based routes such as `/tournaments`, `/events`, `/leaderboard` although the SPA routes via `#hash`).

**Verified Game Hero SVGs (`apps/web/public/assets/games/`, 8 files, all 800x450):**
- `valorant-hero.svg`, `cs2-hero.svg`, `bgmi-hero.svg`, `fc26-hero.svg`, `tekken7-hero.svg`, `r6siege-hero.svg`, `f125-hero.svg`, `mk1-hero.svg`.
- **Canonical lookup:** Always resolve paths through `GAME_THEMES[gameId].heroArtworkDark` in `apps/web/src/design-system/game-themes.ts` — do **not** interpolate `/assets/games/${game}-hero.svg` (breaks `r6_siege`, `f1_25`, and `mortal_kombat1`, as currently happens in `apps/web/src/tournaments/TournamentsView.tsx:1092`).

**Referenced Binary Assets (referenced in source, not byte-inspected):**
- Favicons & PWA icons in `apps/web/index.html:37-40` and `apps/web/public/site.webmanifest`: `/favicon-32x32.png`, `/favicon-16x16.png`, `/favicon.ico`, `/apple-touch-icon.png`, `/android-chrome-192x192.png`, `/android-chrome-512x512.png`.
- Open Graph social card in `apps/web/index.html:67-68`: `/assets/og-preview.png` (1200x630).
- Theme background wallpapers in `apps/web/src/theme/ThemeContext.tsx:55-211` (9 distinct files under `/assets/themes/`): `theme-default.jpg` (also reused by `cyberpunk` and `midnight`), `theme-tekken.jpg`, `theme-fc26.jpg`, `theme-valorant.webp`, `theme-cs2.jpg`, `theme-bgmi.jpg`, `theme-r6.jpg`, `theme-f1.jpg`, `theme-mk1.jpg`.

**Inline Brand Components & Avatar Presets (`apps/web/src/`):**
- `apps/web/src/components/OnyxLogo.tsx` (`OnyxMark`, `OnyxLogo` — 4 themes: `spatial`, `cyber`, `monochrome`, `adaptive`).
- `apps/web/src/components/OnyxAnimatedLogo.tsx` (5 variants: `floating`, `loading`, `pulse`, `glitch`, `spin`).
- `apps/web/src/components/SpatialHeroEmblem.tsx` (mouse-parallax wrapper around `OnyxAnimatedLogo`).
- `apps/web/src/profile/avatarPresets.ts` (6 inline SVG data-URI avatars + client-side Canvas JPEG compressor).

## Naming Conventions

**Files:**
- React views & screens: PascalCase with `View`, `Page`, or `Layout` suffix (`EventsView.tsx`, `AuthPage.tsx`, `LegalLayout.tsx`).
- React modals & drawers: PascalCase with `Modal` or `Drawer` suffix (`PodiumModal.tsx`, `NotificationDrawer.tsx`).
- React contexts: PascalCase with `Context` suffix (`ThemeContext.tsx`, `AppearanceContext.tsx`).
- Client stores & services: camelCase with `Store` or `Service` suffix (`arenaConfigStore.ts`, `gemmaAiService.ts`, `notificationsStore.ts`) or PascalCase for class/service singletons (`ExportService.ts`).
- Backend route modules: kebab-case / lowercase (`routes.ts`, `match-routes.ts`, `fixture-engine-se.ts`, `role-policy.ts`).
- Backend unit tests: co-located with source using `*.test.ts` (`permissions.test.ts`, `scoring.test.ts`).

**Directories:**
- Feature & package directories: lowercase kebab-case (`apps/web/src/design-system/`, `apps/api/src/organisations/`, `packages/db/`).

**Identifiers & Keys:**
- Database tables & columns: `snake_case` in PostgreSQL mapped to `camelCase` properties in Drizzle schema (`organisation_memberships` -> `organisationMemberships`).
- `localStorage` keys: `onyx_` prefix with `snake_case` (`onyx_active_page`, `onyx_notifications_cache_v2`).
- CSS design tokens: `--onyx-*` prefix (`--onyx-bg-canvas`, `--onyx-accent`, `--onyx-shadow-card`).
- ESM backend imports: Include explicit `.js` extensions inside `apps/api/src/` (`import { ... } from "./permissions.js"`).

## Where to Add New Code

**New Frontend Feature View:**
- Primary code: `apps/web/src/<feature-name>/<FeatureName>View.tsx` (add co-located `*Modal.tsx` or `*Store.ts` if needed).
- Route wiring: Add the `PageKey` union entry, `HASH_MAP`, `PAGE_TO_HASH`, `PAGE_TITLES`, sidebar nav item, and render branch in `apps/web/src/App.tsx`.
- Access control: Add a case in `canAccessPage()` and `getRequiredRoleDescription()` in `apps/web/src/auth/permissions.ts`.
- Mobile shortcut (if core): Update `apps/web/src/components/StickyMobileCTA.tsx`.

**New Backend API Domain / Endpoint:**
- Primary code: Add route handlers in existing `apps/api/src/<domain>/routes.ts` or create a new module exporting a `Hono` router.
- Mounting: Register via `app.route("/api/...", router)` in `apps/api/src/index.ts`.
- Guarding: Use `requireOrganisationPermission("<perm>")` from `apps/api/src/auth/permissions.ts` (avoid bare `requireOrganisationRole` so custom permission overrides work).
- Tests: Add co-located `apps/api/src/<domain>/<name>.test.ts` (run with `pnpm test`).

**New Database Table or Enum:**
- Schema: Edit `packages/db/src/schema.ts` (leave `packages/db/src/auth-schema.ts` strictly for Better Auth tables).
- Migration: Run `pnpm db:generate` to emit SQL into `packages/db/drizzle/`, rebuild `@onyx/db`, and apply with `pnpm db:migrate`.

**New Shared UI Component:**
- Implementation: `apps/web/src/components/<ComponentName>.tsx`.
- Styling: Reuse `--onyx-*` tokens from `apps/web/src/design-system/tokens.css` and glass/button classes from `apps/web/src/design-system/components.css`.

**New Game Theme / Supported Game:**
- Frontend registry: Add entry to `GAME_THEMES` and `matchMap` in `apps/web/src/design-system/game-themes.ts` plus `THEMES` in `apps/web/src/theme/ThemeContext.tsx`.
- Hero asset: Place SVG in `apps/web/public/assets/games/<id>-hero.svg` and reference via `GAME_THEMES`.
- Backend schema: Add enum value to `tournament_game` in `packages/db/src/schema.ts`, generate a Drizzle migration, and add a scoring validator in `apps/api/src/tournaments/scoring.ts`.

**Utilities & Shared Types:**
- Cross-package types: Place in `packages/shared/src/index.ts` (wire workspace dependency `"@onyx/shared": "workspace:*"` before consuming).
- Frontend client helpers: Place alongside the feature module or under `apps/web/src/reports/` / `apps/web/src/audio/` / `apps/web/src/analytics/`.

## Special Directories

**`packages/db/drizzle/`:**
- Purpose: Drizzle SQL migration history (`0000`–`0006`) and `meta/_journal.json`.
- Generated: Yes (via `pnpm db:generate`).
- Committed: Yes.

**`packages/db/dist/`:**
- Purpose: Compiled JS and `.d.ts` output consumed by `apps/api` via `@onyx/db` (built via `packages/db/tsconfig.build.json`).
- Generated: Yes.
- Committed: No (rebuild when modifying `packages/db/src/`).

**`apps/web/public/`:**
- Purpose: Static brand marks, favicons, PWA manifest, SEO files, game hero SVGs, and theme wallpapers served verbatim from `/`.
- Generated: No.
- Committed: Yes.

**`.planning/codebase/`:**
- Purpose: Codebase architecture, structure, stack, conventions, and concerns reference documents for planning workflows.
- Generated: Yes (by codebase mapper).
- Committed: Yes.

---

*Structure analysis: 2026-12-26*
