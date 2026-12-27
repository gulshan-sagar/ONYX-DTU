# ONYX Esports Event & Tournament Management Platform

## Master Project Documentation, Technical Blueprint & AI Handoff Guide

**Document version:** 2.1 (Living Source of Truth — Phase 0 & Phase 1A complete)\
**Last updated:** 27 December 2026\
**Active repository:** `e:/ONYX DTU Web App Automation/ONYX-DTU` (`phase1a-core-repairs` off `main` @ `4a455a2`)\
**Live deployments:** Frontend `https://onyx-dtu.vercel.app` · API `https://onyx-api-mu.vercel.app` (both `READY` @ `95ab53c`)\
**Project:** Gaming Events Management Project\
**Initial organisation:** ONYX-DTU\
**Companion codebase map:** `.planning/codebase/` (7 structured docs stamped at `95ab53c21f040e6938c3256c4ec25a0528eb593c`)\
**Document purpose:** Strict single source of truth for product scope,
architecture, real module-by-module implementation state, known bugs,
security/debt priorities, mobile portrait readiness, working workflow,
and handoff between AI assistants or developers.

------------------------------------------------------------------------

# 0. v2.0 Live Baseline & Module-by-Module Truth Table (26 Dec 2026)

> **STRICT RULE:** Whenever this Section 0 or `.planning/codebase/*.md`
> conflicts with historical v1.0 notes in Sections 1--17 (written 8 Nov
> 2026), **Section 0 and `.planning/codebase/*.md` are authoritative.**
> Every completed phase must update both this table and the affected
> `.planning/codebase/*.md` doc(s) before shipping.

## 0.1 Companion `.planning/codebase/` Index

| Document | Lines | Covers |
| :--- | :---: | :--- |
| `.planning/codebase/STACK.md` | 165 | Languages, pnpm monorepo, frameworks, versions, scripts, deploy configs |
| `.planning/codebase/INTEGRATIONS.md` | 189 | Neon Postgres, Better Auth, SMTP/Resend, Gemini/Gemma, Discord, Vercel, env keys |
| `.planning/codebase/ARCHITECTURE.md` | 393 | Layers, RBAC, 21 DB tables, 11 enums, API map, module data flow, anti-patterns |
| `.planning/codebase/STRUCTURE.md` | 384 | Directory tree, hash/query/pathname routing, naming conventions, assets |
| `.planning/codebase/CONVENTIONS.md` | 321 | TS/ESM `.js` imports, Hono/RBAC patterns, CSS tokens, breakpoints, CI |
| `.planning/codebase/TESTING.md` | 295 | Vitest inventory, gaps (no DOM/E2E), CI workflow, verification commands |
| `.planning/codebase/CONCERNS.md` | 333 | Full P0--P3 bug, security, `localStorage`, perf, a11y & mobile audit |

## 0.2 Verified Local Baseline (`95ab53c`, 26 Dec 2026)

- **Workspace checks (Phase 1A @ `674da04`, 27 Dec 2026):** `pnpm test` (`@onyx/api` **217/217**, 22 files + `@onyx/web` **71/71**, 8 files = **288/288 passed**; root `pnpm test` now runs both workspaces) · `pnpm typecheck` PASS (`shared`, `db`, `web`, `api`) · `pnpm build` PASS (`web` Vite 6.4.5, existing >500 kB chunk warning). *(Baseline before Phase 0 was `95ab53c`: 112 API + 21 Web.)*
- **Local stack health:** `GET http://localhost:8787/` (`200`), `GET /health` (`200`), `GET /health/db` (`200`, Neon Postgres `connected`).
- **Browser audit (owner session on `http://localhost:5173`):** 0 console errors, 0 HTTP 4xx/5xx across visited views, 0 404 assets. Read-only audit confirmed UI renders cleanly while uncovering real contract bugs, mock/local-only areas, topbar overflow, and modal a11y gaps detailed below.

## 0.3 Module-by-Module Current State Matrix (All 21 Modules)

| # | Module | Primary Frontend / API Files | Backing | Status | Confirmed Bugs & Gaps (Exact Location) | Mobile Portrait & A11y |
| :-: | :--- | :--- | :--- | :---: | :--- | :--- |
| 1 | **Auth & Onboarding** | `auth/AuthPage.tsx`, `components/PasswordResetSection.tsx`, `api/src/auth/index.ts`, `api/src/auth/routes.ts` | Postgres (Better Auth) | **Partial / Bugs** | New signups get `player_profiles` but **no** `organisation_memberships` row (blocked by `orgMembers` `403`, driving hardcoded org UUID fallback in `App.tsx:398`); fake preview-mode success on password errors (`PasswordResetSection.tsx:118-128,169-176`); *(Phase 0 resolved: dev auth endpoints fail-closed to explicit `development`/`test` + `ENABLE_DEV_AUTH_ROUTES="true"`)*; `WEB_URL` unsplit on reset URL (`auth/index.ts:53`); auto-verified email default (`auth/index.ts:142-146`). | Orphan `.` wraps below legal links (`AuthPage.tsx:389`); eye toggles lack `aria-label` & use `tabIndex={-1}`. |
| 2 | **Player Profile** | `profile/PlayerProfileModal.tsx`, `profile/playerProfileStore.ts`, `api/src/auth/routes.ts` | Postgres + cache | **Partial / Bugs** | No `UNIQUE` index on `gamer_tag` (`schema.ts:58`) and API accepts spaces/empty tags (`auth/routes.ts:221-237`); `SettingsView.tsx:417` checks length only; avatar `data:image/` lacks size cap & SVG XSS block (`auth/routes.ts:258-273`); client badge spoofing for `"gulshan"`/`"sagar"` (`PlayerProfileModal.tsx:35-37`); in-memory synthetic Elo map. | Missing `Escape` close & focus trap; hardcoded dark colors in Light Mode. |
| 3 | **Shell / Overview / Nav** | `App.tsx` (2,898 lines), `components/StickyMobileCTA.tsx`, `design-system/components.css` | Hybrid | **Broken (data + UX)** | `OverviewPage` checks `Array.isArray(data)` on `{ tournaments }` → always shows **0 tournaments** (`App.tsx:1821-1827`); `"Create Tournament"` hero/quick CTAs misrouted to `Events` (`App.tsx:2143,2660,2698`); hardcoded org UUID fallback (`App.tsx:381`); featured card hardcodes `"Registration Open"` (`App.tsx:2507`); legal pathname/hash desync; `"Email verified"` hardcoded (`App.tsx:1286-1290`); profile modal swallows password-change errors (`App.tsx:524-534`); dead `modal === "event"` (`App.tsx:1469-1490`); `ContactModal` receives badge label instead of `effectiveRole` (`App.tsx:1697`); Sign Out leaves cached org/avatar/notif keys; duplicate `pageTitles` map; exposes `Design Playground` to all roles. | **Topbar overflows** (`.onyx-topbar-search` fixed `400px`/`45vw`); `Ctrl K` overlaps `API connected` at `1440×900`; `StickyMobileCTA.tsx` only covers 4 routes + dead ternary (`line 64`). |
| 4 | **Events** | `events/EventsView.tsx` (2,056 lines), `api/src/organisations/routes.ts`, `api/src/operations/routes.ts` | Hybrid (Postgres + local) | **Broken / Bugs** | **`GET /events/:eventId/participants` crashes at runtime** due to raw SQL ``IN ${tourneyIds}`` (`operations/routes.ts:243`) and leaks participant `email` PII; prize pool saved in `localStorage` (`onyx_prizepool_*`, shared bleed key `onyx_prizepool_active`) + `rules`; `FALLBACK_DEFAULT_EVENTS` hides real errors; `PATCH /events/:id` drops `venueName`, `venueAddress`, `capacity`, `slug`; `GET /events/:id` leaks draft tournaments & skips `organisationId` filter (`organisations/routes.ts:528-532`). | 5 modals missing `role="dialog"`, `aria-modal`, `Escape` close; needs mobile portrait card/action reflow. |
| 5 | **Tournaments & Brackets** | `tournaments/TournamentsView.tsx` (1,403 lines), `tournaments/PodiumModal.tsx`, `api/src/tournaments/routes.ts`, `api/src/tournaments/match-routes.ts`, `fixture-engine-*.ts`, `progression.ts` | Hybrid (Postgres + mock extras) | **Broken (P1)** | Calls **`POST .../fixtures`** (`404`, real route is `generate-fixtures`, `TournamentsView.tsx:748`) and **`POST .../open-registration`** (`404`, missing backend route, `line 728`); **no `"Register Myself"` / `"Register Team"` button anywhere in `TournamentsView.tsx`** (lines 722–757 show organiser buttons only!); no UI for `GET /:id/registrations` roster; missing Tournament `GET/:id`, `PATCH`, `DELETE`; reads `res.promoted` instead of `res.promotedWaitlistEntry` (`line 368`); wildcard `matchNumber===1 \|\| roundNumber===1` locally marks Round 1 completed (`line 259`); **`double_elimination` broken end-to-end** (routed to `/standings` `400`, missing `loserNextMatchId`, 1 match/LB round, no loser drops); **3-vs-8 game enum mismatch** (`schema.ts:91`); `PodiumModal` dual-mounts certificate + ignores `res.ok`. | Podium modal lacks `role="dialog"` / `Escape` / clips at bottom; bracket horizontal pan needs mobile UX; `reg.game-hero.svg` mismatches (`r6_siege`, `f1_25`, `mortal_kombat1`). |
| 6 | **Registrations** | `events/EventsView.tsx`, `tournaments/TournamentsView.tsx`, `api/src/tournaments/routes.ts` | Postgres (row-locked) | **Partial / Blocked** | `POST .../register` gated behind `orgMembers` (`tournaments/routes.ts:685`) — blocks non-member signups; UI only exposes Register inside `EventsView.tsx:560-580`, not `TournamentsView.tsx`; waitlist promotion toast broken (`res.promoted` mismatch); backend bypasses custom permission overrides (`requireOrganisationRole`). | Needs clear mobile-first registration CTA & team-picker modal. |
| 7 | **Pick'em Challenge** | `tournaments/PickemChallengeModal.tsx` | **`localStorage`-only** | **Mock** | Hardcoded fixtures containing `actualWinnerId`, hardcoded `campusLeaderboard`, client-side tampering via `onyx_pickem_${tournamentId}`. No DB schema or API. | Has `role="dialog"`, missing `Escape` close. |
| 8 | **Matches & Scoring** | `matches/MatchesView.tsx` (1,360 lines), `api/src/tournaments/match-routes.ts` (1,653 lines), `scoring.ts` | Postgres | **Partial / Bugs** | *(Phase 0 resolved: cross-org IDOR in `resolve-dispute` closed + error sanitized)*; any org member can dispute any match (`lines 1268-1356`); `referee` blocked `403` on `verify-result` & `walkover`; `correct-result`, `resolve-dispute`, `rounds` unused in UI; UI checks `m.status === "pending"/"disputed"` (belongs to `match_results.status`); FC26 `extraTime`/penalty fields not reset between matches; `scoring.ts` coerces `""`/`null`/`false` to `0`; live audit noted brief `0 Total Matches` discrepancy to re-check. | Match detail modal lacks `role="dialog"` / `Escape`; score controls need touch-friendly mobile sizing. |
| 9 | **Teams, Players & RBAC** | `teams/TeamsView.tsx`, `api/src/tournaments/routes.ts`, `api/src/organisations/routes.ts`, `auth/permissions.ts` | Postgres | **Partial / Crash** | **`GET /my-teams` crashes at runtime** due to raw SQL ``IN ${teamIds}`` (`tournaments/routes.ts:298`); `TeamsView.tsx:151-153` forces blank `"permissions"` tab for non-managers; missing team `PATCH`/`DELETE`/captaincy transfer; case-sensitive email lookup on `POST /members` (`organisations/routes.ts:273`); `userId` exposed to all org members; backend/frontend RBAC override drift. | 3 modals lack `Escape`; clickable `<div>` elements need keyboard semantics. |
| 10 | **Free Agents (LFT)** | `teams/FreeAgentsView.tsx` | **`localStorage`-only** | **Mock** | Uses `onyx_free_agents_${orgId}`, 5 hardcoded `DEFAULT_AGENTS`, fake Discord recruit toast. Zero DB/API backing. | Needs mobile card layout + `Escape` close. |
| 11 | **Leaderboard** | `leaderboard/LeaderboardView.tsx` (1,386 lines), `api/src/analytics/routes.ts` | Hybrid (Postgres + mock) | **Partial / Bugs** | Querying `?game=valorant` crashes Postgres enum cast (`500`, `analytics/routes.ts:508`); ~565 lines of hardcoded rosters merged with tamperable `localStorage` (`onyx_leaderboard_custom_entries`); replaces any player matching `"sagar"` with current user's avatar/tag (`lines 670-695`). | Modal lacks `role="dialog"` / `Escape`; table overflow on portrait mobile. |
| 12 | **Gaming Stations & Check-In** | `operations/OfflineOperationsView.tsx`, `api/src/operations/routes.ts` | Postgres (Tabs 1–2) | **Broken (QR)** | **QR check-in always returns `400`** (`OfflineOperationsView.tsx:247-250` sends `{ query, method: "qr" }`, API requires `{ userId }`, `operations/routes.ts:187-188`); `check-in` skips `organisationId` scope check; station status mismatch (`occupied` comment vs `in_use`/`offline`, no enum validation on `PATCH`); shows write controls to read-only roles; leaks `"Day 6 offline LAN features"` copy (`line 372`). | Modal lacks `role="dialog"` / `Escape`; needs mobile QR flow. |
| 13 | **Station Scrim Booking** | `operations/StationBookingTab.tsx`, `operations/arenaConfigStore.ts` | **`localStorage`-only** | **Mock** | Completely disconnected from DB `gaming_stations` (`onyx_station_scrim_bookings`, `onyx_arena_venue_config`, `onyx_arena_stations_config`, 12 hardcoded rigs); wrong role label for `organiser` (`line 336`). | 3 modals lack `role="dialog"` / `Escape`; grid needs mobile portrait layout. |
| 14 | **Announcements** | `announcements/AnnouncementsBanner.tsx`, `api/src/operations/routes.ts` | Postgres | **Partial / Bugs** | Returns `null` when 0 announcements exist (hides Create button from staff, `line 116`); shows Create/Delete buttons to **all** roles including participants (`lines 157, 304`); polls every 12s even when tab is hidden. | Hardcoded dark colors in Light Mode; modal lacks `role="dialog"` / `Escape`. |
| 15 | **Broadcast Studio & OBS** | `broadcast/BroadcastStudioView.tsx`, `overlay/OBSOverlayView.tsx` | **Mock** / Broken polling | **Mock / Broken** | `BroadcastStudioView.tsx` is 100% client-side mock (fake OBS WebSocket/bitrate/audio meters). `OBSOverlayView.tsx` (`?overlay=true`) reads flat `data.result`/`data.participants`, `participant1Rounds`, `displayName` instead of `data.match.*` / `participant1Wins` / `participantName`, and `App.tsx:577-587` drops `mode=chroma`. | Overlay is desktop-sized by design; Studio needs mobile fallback or desktop-only note. |
| 16 | **AI Match Analyzer** | `analyzer/ScreenshotAnalyzerView.tsx` (1,571 lines), `analyzer/gemmaAiService.ts`, `api/src/analytics/routes.ts` | Hybrid (Gemini + mock) | **Partial / Trade-off** | *(Phase 0 resolved: `verify-match` quarantined `409` instead of mutating Elo, `ScreenshotAnalyzerView` stops early on `!res.ok`, Gemini proxy rate-limited/validated/key-in-header/sanitized)*; sends hardcoded `elo=1200, matches=10, wins=7`; chat history built but unsent (single-turn); double-adds Elo delta (`line 679`); UI advertises `gemma-4-26b-a4b-it` while API defaults `gemini-1.5-flash`; **Disputes tab is 100% `localStorage`** (`onyx_analyzer_disputes`); **carried trade-off:** wire real referee review queue for screenshot claims. | Modal lacks `role="dialog"` / `Escape`; hardcoded dark styles; upload area needs keyboard support. |
| 17 | **Game Calculators** | `calculators/GameCalculatorsView.tsx` (1,363 lines) | Client-only (stateless) | **Working (minor bug)** | `Reset Defaults` is a no-op for `tekken7`, `fc26`, `mortal_kombat1` (`lines 364-370`); hardcoded sample BGMI squads (`DTU Phoenix`, `Netaji Snipers`). | Long tabbed view needs mobile scroll/stacking check. |
| 18 | **Analytics & Exports** | `analytics/AnalyticsView.tsx`, `analytics/eventTracker.ts`, `reports/ExportService.ts`, `certificates/CertificateModal.tsx` | Postgres + local | **Partial / Bugs** | *(Phase 0 resolved: `ExportService` CSV formula + HTML/XSS sanitization + hardcoded signatory removed)*; `AnalyticsView` crashes on non-2xx (`lines 80-81,125-128`) & `"Active Events"` card navigates to Tournaments (`line 248`); `CertificateModal` uses `Math.random()` ID + fake `"Cryptographically Verified"` badge & decorative QR icon; `eventTracker.ts` ignores `onyx_cookie_consent`. | Analytics chips lack count spacing (`Maintenance0 0%`); `CertificateModal` lacks `Escape` & Light Mode support. |
| 19 | **Notifications** | `notifications/notificationsStore.ts`, `NotificationDrawer.tsx`, `api/src/notifications/routes.ts`, `services/notifications.ts` | Postgres + SSE + cache | **Broken / Bugs** | **Click-outside bug** (`App.tsx:321-323,1080-1106`): clicking *inside* `NotificationDrawer` unmounts it before `onClick` fires!; **`"unread"` filter overwrites entire cache** (`notificationsStore.ts:154-198`); re-seeds 3 fake notifications when count is 0 and links membership-less users to first DB org; `getUserNotifications` ignores `organisationId`; global non-user-scoped `onyx_notifications_cache_v2` leaks on shared PCs; SSE `onerror` stacks duplicate `visibilitychange` listeners + 3x mount fetch; *(Phase 0 resolved: `test-trigger` fail-closed; carried trade-off: remove client call in `notificationsStore.ts`)*. | Drawer close button lacks `aria-label`; delete button hidden on touch (`opacity-0 group-hover`); needs mobile bottom-sheet sizing. |
| 20 | **Global Search** | `components/GlobalSearch.tsx`, `api/src/search/routes.ts` | Postgres + client nav | **Broken / Perf** | **Mobile click-outside bug** (`App.tsx:313-320,1066-1078`) closes mobile panel before click completes; **participant sanitization mismatch** (`GlobalSearch.tsx:512,517`) uses `key={'p-' + item.userId}` (`p-undefined` duplicates) and highlights all player rows simultaneously; loads all org members into memory per keystroke & uses unindexed `settings::text ILIKE`. | `.onyx-search-results button` uses `outline: none !important` (`components.css:1991`); trigger lacks `onKeyDown`. |
| 21 | **Settings, Theme, Contact & Legal** | `settings/SettingsView.tsx` (2,795 lines), `theme/*`, `contact/*`, `legal/*`, `components/CookieConsentBanner.tsx` | Hybrid / Mock / Static | **Partial / Bugs** | `SettingsView` save sends **`gamingAccounts: null` / `socialLinks: null` → HTTP `400`** when empty & overwrites JSONB; missing `xboxGamertag`, `logoUrl`, color, social & `newSponsorUrl` inputs; Discord test still pings webhook **from browser** (*(Phase 0 resolved: server-side SSRF allowlist & response stripping)*); fake DPDP account deletion (`lines 2732-2739`); `SAMPLE_PLAYERS` mock lookup; **`ContactModal` dead RBAC** (`App.tsx:1697` passes badge label instead of `effectiveRole`) + fake inquiry form + hardcoded President overwrite in `organizersStore.ts` + placeholder WhatsApp URL; **venue mismatch** (`Academic Block 4` vs `BR Auditorium` vs `Computer Centre`); `CookieConsentBanner` ignores `onOpenPrivacy` & `eventTracker.ts` ignores consent; legal doc drift. | Heavy Light Mode breakage in `ContactModal`, Legal/Delete modal, `CookieConsentBanner`, `ThemeSelectorModal`. |

> **Phase 3 Pre-Launch Sync Note (2026-12-27):** Several Section 0.3 items above were resolved during Phases 1A–3 (keep this table as historical audit context): `OverviewPage` `{ tournaments }` unwrapping (`unwrapTournamentsPayload`), QR check-in accepting `{ query }` or `{ userId }`, `OBSOverlayView` `parseOverlayMatchPayload`, `eventTracker.ts` cookie-consent gating, user-scoped `notifications` cache & `"unread"` merge + `DELETE /clear-all` route ordering, `GlobalSearch` `getSearchPlayerKey`, `ContactModal` receiving `effectiveRole`, route-level lazy code splitting (`index` chunk reduced ~78%), `pnpm db:check` CI drift guard (`packages/db/scripts/check-schema-drift.mjs`), and event-bound team creation/parity/invite workflows.

## 0.4 Priority Summary (See `.planning/codebase/CONCERNS.md` for Line-by-Line Detail)

- **P0 — Critical (Merged to local `main` in Phase 0 @ `4a455a2`):** Cross-org IDOR in `resolve-dispute`; SSRF oracle in `discord.ts` + `organisations/routes.ts`; HTML/XSS & CSV formula injection in `ExportService.ts` (+ hardcoded personal signatory removed); hardcoded fallback `BETTER_AUTH_SECRET` in `apps/api/vitest.config.ts`; self-reported Elo tampering quarantined (`409`) + Gemini proxy hardened (rate limit, MIME/size/model allowlist, `x-goog-api-key`, 30s timeout, sanitized errors); fail-closed dev/test routes (`ENABLE_DEV_AUTH_ROUTES`, `ENABLE_DEV_TEST_ROUTES`, explicit `development`/`test` allowlist).
- **Carried Trade-Offs (user-tracked):**
  1. **Phase 2 (RESOLVED):** AI Match Analyzer screenshot submissions now queue in Postgres (`match_result_submissions`) for real referee review (`POST /api/organisations/:orgId/analytics/match-submissions` → `POST .../review`), replacing the Phase 0 `409` quarantine and fake client-side Elo mutations.
  2. **Phase 1A Task 8 (RESOLVED @ `c6caa5b`):** Removed client calls to `/api/auth/dev/latest-link` in `PasswordResetSection.tsx` and `test-trigger` in `notificationsStore.ts`.
- **P1 — High (Broken Core Flows):** Raw SQL `IN ${array}` crashes (`my-teams`, `events/:eventId/participants`); `TournamentsView` `404` URLs (`fixtures`, `open-registration`) + missing in-page `/register` + missing Tournament CRUD; `orgMembers` blocking new sign-ups; `OverviewPage` `{ tournaments }` unwrap bug; QR check-in `{ query }` vs `{ userId }`; Double-elimination engine overhaul; `OBSOverlayView` contract & chroma mode; silent fake success in `PasswordResetSection`; `SettingsView` JSONB overwrite & fake DPDP deletion; dev auth fail-open & `test-trigger` in prod; referee `403` lockout & custom permission override bypass; avatar SVG XSS & missing `gamer_tag` uniqueness.
- **P2 — Medium:** 3-vs-8 game catalog mismatch; `localStorage`-only modules (Free Agents, Station Booking, Pick'em, Broadcast Studio, Analyzer Disputes, Contact Directory); notification cache/re-seed/SSE listener leak; mobile portrait topbar overflow & `StickyMobileCTA` expansion; modal `role="dialog"`/`Escape`/focus a11y; Light Mode hardcoded dark surfaces; unchunked Vite bundle & universal `blur(24px) !important` GPU cost; N+1 SQL loops & unindexed search.
- **P3 — Low:** `Day 6` copy, venue unification, `AuthPage.tsx` footer period wrap, `PATCH-README.txt` cleanup, monolith file decomposition, root `pnpm test` running `@onyx/web` + `@onyx/db`.

## 0.5 Strict Engineering Workflow, Skills & Quality Gates

- **Process & planning:** **Superpowers** (`brainstorming` → `writing-plans` → `test-driven-development` → `systematic-debugging` → `verification-before-completion`) + **GSD Core `v1.25.0`** (`.planning/codebase/`, phase discuss/plan/execute/verify).
- **UI Redesign, Mobile & QA:** Installed AAS skills (`tailwind-design-system`, `tailwind-patterns`, `ghost-qa`, `fixing-accessibility`, `e2e-testing`) + `frontend-design`, `better-typography`, `60fps-animation`, `micro-interaction`, **Mobbin**, `chrome-devtools-plugin`, `vercel-plugin` (`verification`, `react-best-practices`).
- **Code review:** **CodeRabbit** remote MCP (`gulshan-sagar`, connected) + local `coderabbit` CLI (`1.20261221.1`, authenticated at `%LOCALAPPDATA%\Programs\coderabbit\coderabbit.exe`).
- **Doc-sync gate (non-negotiable):** Every completed phase must run `pnpm typecheck`, `pnpm build`, workspace tests (`api` + `web` + `db`), browser/mobile QA (`375×812` portrait + `1440×900` desktop), CodeRabbit review, and update Section 0.3 + `.planning/codebase/`.
- **Do not commit** `.env`, secrets, or personal data; never add silent mock/fake success fallbacks where an API should fail honestly.

## 0.6 Phased Fix & Redesign Roadmap

1. **Phase 0 — Security Hotfixes (P0 — DONE, merged locally to `main` @ `4a455a2`):** Fixed `resolve-dispute` IDOR, Discord webhook SSRF allowlist, `ExportService` XSS/CSV sanitization, `vitest.config.ts` secret literal, Gemini proxy hardening & Elo quarantine, fail-closed dev/test routes.
2. **Phase 1A — Core Functional Repairs, Zero DB Migrations (DONE on `phase1a-core-repairs`, pending merge):** Fixed raw SQL `inArray` crashes & email PII stripping (Task 1), env/single-org new-user onboarding + lazy `/api/me` repair + removed hardcoded org UUID (Task 2), Tournament CRUD + `open-registration` + RBAC permission overrides + row-locked `PATCH` / draft-guarded `DELETE` (Task 3 + CodeRabbit fixes), `TournamentsView` in-page Register/Withdraw + roster/edit/delete modals + `generate-fixtures` + `promotedWaitlistEntry` + `PodiumModal` (Task 4), strict `scoring.ts` + participant/override-aware `dispute` + `MatchesView` race/FC26/modal feedback/resolve/correct UI (Task 5), `Events`/`OverviewPage`/shell click-outside/`GlobalSearch`/`TeamsView`/`AnnouncementsBanner` (Task 6), QR check-in event-scoping + station enum checks + `OBSOverlayView` contract (Task 7), honesty stubs + JSONB safe shallow-merge + user-scoped notification cache/CWE-488 + **Trade-Off #2 resolved** (Task 8 + CodeRabbit fixes), unified root `pnpm test` (Task 9).
3. **Phase 1B — Tier-2 Schema Migrations (DONE on `phase1b-schema-migrations`, migration `0007` applied live):** Expanded `tournament_game` enum to all 8 titles (`valorant`, `cs2`, `bgmi`, `r6_siege`, `f1_25`), added `bracket_type`/`loser_next_match_id`/`loser_next_match_slot` on `matches`, added `player_profiles_gamer_tag_lower_unique` partial unique index (`409` on `23505`), unified `GAME_CATALOG` in `@onyx/shared`, added scoring for all 8 games, and rebuilt the Double-Elimination bracket planner + loser-drop/bye/`correct-result`/`walkover` progression.
4. **Phase 2 — Single Source of Truth, De-mocking & Trade-Off #1 (DONE on `phase2-democking-persistence`, migration `0008` applied live):** Added `match_result_submissions` (real referee review queue closing **Trade-Off #1**), `free_agent_listings`, and `station_bookings` (with `FOR UPDATE` overlap prevention) tables + API routes (`phase2-routes.ts`), wired `ScreenshotAnalyzerView` to submit to the review queue, removed `LeaderboardView` custom cache & `"sagar"` override, removed hardcoded President overwrite in `organizersStore.ts`, and enforced `CookieConsentBanner` analytics consent in `eventTracker.ts`.
5. **Phase 3 — UI Redesign, Mobile Portrait Optimization & Accessibility (IN PROGRESS on `phase3-mobile-a11y-redesign`):** Completed initial mobile portrait & a11y pass (`.onyx-topbar-search` responsive shrink & `<1024px` `kbd` hide, mobile card blur reduction, `:focus-visible` search ring, `StickyMobileCTA` dead ternary + Light Mode + `aria-current="page"` + `48px` tap targets, `AuthPage` orphan period fix, `OfflineOperationsView` `"Day 6"` copy cleanup). Remaining: full modal `Escape`/focus-trap sweep & remaining Light Mode hardcoded dark surfaces.
6. **Phase 4 — Performance, E2E & Production Hardening (QUEUED):** `React.lazy` + `manualChunks` code-splitting, fix N+1 SQL loops & search indexing, add Playwright E2E + `ghost-qa` multi-viewport CI checks, remove `PATCH-README.txt` and `packages/db` DNS monkey-patch (dev-only).

------------------------------------------------------------------------

*(Sections 1--17 below preserve the original v1.0 product blueprint,
confirmed decisions, Day 1 verification record, and historical notes
from 8 November 2026.)*

------------------------------------------------------------------------

# 1. How to use this document

This document is intended to let a new developer or AI assistant
understand the project without relying on scattered chat history.

Read it in this order:

1.  Sections 2--5 for product purpose, scope and locked decisions.
2.  Sections 6--10 for architecture, data model, permissions and API
    behaviour.
3.  Sections 11--14 for implementation status, testing and security.
4.  Sections 15--18 for roadmap, development workflow, debugging and
    handoff.

## 1.1 Source-of-truth labels

To avoid turning assumptions into fake requirements, this document
distinguishes:

-   **Confirmed decision:** explicitly agreed as part of the project.
-   **Implemented and verified:** code has been added and the user has
    successfully tested the behaviour locally.
-   **Implemented, verification pending:** implementation is believed to
    exist, but the relevant runtime test has not yet been confirmed.
-   **Planned:** part of the intended product or roadmap, but not yet
    implemented.
-   **Recommendation:** an engineering suggestion that should be
    reviewed before becoming a requirement.
-   **Needs confirmation:** information that was not available in the
    source material or current project notes.

The uploaded product description establishes the overall product vision.
The project notes establish the current technical stack, decisions and
testing status. Where the original detailed feature backlog is not
available, feature descriptions below are a structured reconstruction
and must be reconciled with the canonical backlog before being treated
as a frozen specification.

## 1.2 Important handoff rule

Never assume that a feature is complete merely because it appears in
this document. Check the current repository, migrations, tests and
runtime behaviour. Never overwrite working project files based only on
an old generated patch. Inspect the current file first.

------------------------------------------------------------------------

# 2. Product overview

## 2.1 Product description

ONYX is a modular, scalable, web-based esports event and tournament
management platform. It is intended to simplify and automate the
management of esports tournaments, gaming events, competitive matches
and offline gaming festivals.

The platform is intended to provide a centralised environment for:

-   Creating and publishing events.
-   Creating tournaments linked to events.
-   Managing individual and team registrations.
-   Generating tournament fixtures.
-   Scheduling and managing matches.
-   Allocating gaming stations.
-   Verifying participants and handling check-in.
-   Recording and verifying match results.
-   Publishing brackets, standings and leaderboards.
-   Maintaining player, match and tournament histories.
-   Generating certificates, reports and operational summaries.
-   Supporting both online and offline event operations.

The first configured organisation is **ONYX-DTU**. The underlying
product is not meant to be hardcoded to DTU or to the ONYX name. It
should support multiple colleges, universities, esports societies,
independent gaming communities and other organisations.

## 2.2 Product identity versus organisation identity

This distinction is a foundational architecture decision:

-   **Platform identity:** the software product and its stable internal
    identity.
-   **Organisation identity:** the customer/community using the
    platform, with its own name, logo, colours, tagline and contact
    information.

ONYX-DTU is the initial organisation display identity, not a hardcoded
product identity.

Organisation branding must be changeable from organisation settings
without: - Changing the stable organisation database ID. - Requiring
code changes. - Requiring database migrations. - Breaking URLs or
existing records. - Renaming the underlying platform.

The organisation slug may be used in public-facing routes where
appropriate, but internal relationships must use stable IDs.

## 2.3 Main objectives

1.  Simplify tournament and event management.
2.  Automate registrations, fixtures, scheduling and station allocation.
3.  Provide participants with personalised dashboards.
4.  Support real-world offline gaming operations.
5.  Give organisers centralised administrative controls.
6.  Publish tournament information and leaderboards.
7.  Maintain accurate player, match and tournament histories.
8.  Reduce manual paperwork and administrative workload.
9.  Keep modules independently maintainable.
10. Leave room for multi-organisation expansion and future mobile
    applications.

## 2.4 Primary user groups

-   Platform operator / platform administrator.
-   Organisation owner.
-   Organisation administrator.
-   Organiser.
-   Referee.
-   Volunteer.
-   Participant / player.
-   Team captain.
-   Public visitor (unauthenticated event/tournament viewer).

The exact platform-operator role and its permission model need
confirmation. It must not be conflated with an organisation owner.

------------------------------------------------------------------------

# 3. Product scope and feature catalogue

This section describes the intended product. It is not a claim that
every feature is already implemented.

## 3.1 Platform and organisation management

**Planned capabilities** - Multi-organisation tenancy. - Organisation
creation and onboarding. - Organisation profile and branding settings. -
Configurable display name and short name. - Logo and primary/secondary
colours. - Tagline, contact email and website. - Social links. -
Organisation-specific settings. - Organisation member invitations and
role management. - Organisation membership status and access control. -
Organisation audit history. - Public organisation profile. -
Organisation-level event and tournament overview.

**Confirmed design constraints** - Internal organisation IDs remain
stable. - Organisation branding is configuration, not source-code
constants. - Organisation-owned records must be scoped to an
organisation. - A user must not gain access to another organisation's
data by changing a URL or request body.

## 3.2 Authentication and player profiles

**Existing foundation** - Better Auth. - Email/password
authentication. - Google OAuth. - Session-based authentication. -
Protected API routes. - `/api/me` and `/api/me/profile` were previously
implemented and tested.

**Planned / evolving capabilities** - Player profile with display name
and gamer tag. - Profile avatar and contact information, subject to
privacy policy. - Game-specific player IDs or handles. - Registration
history. - Tournament history and results. - Team memberships. -
Participant dashboard. - Account settings and session management. -
Email verification and password reset. - Future optional account
linking, subject to security review.

Sensitive profile fields should not be exposed in public APIs unless
there is a clear product requirement.

## 3.3 Roles and permissions

The current organisation role set is:

-   `owner`
-   `admin`
-   `organiser`
-   `referee`
-   `volunteer`
-   `participant`

Current role policy established in the project notes:

  --------------------------------------------------------------------------------------------------
  Capability            Owner                 Admin   Organiser    Referee   Volunteer   Participant
  -------------- ------------ --------------------- ----------- ---------- ----------- -------------
  View                    Yes                   Yes         Yes        Yes         Yes           Yes
  organisation                                                                         
  and events                                                                           

  Manage                  Yes                   Yes          No         No          No            No
  organisation                                                                         
  settings                                                                             

  Manage events           Yes                   Yes         Yes         No          No            No

  Delete draft            Yes                   Yes          No         No          No            No
  events                                                                               

  Assign roles     All except   Non-admin/non-owner          No         No          No            No
                        owner                  only                                    

  Remove members          Any   Non-admin/non-owner          No         No          No            No
                    non-owner                                                          

  Transfer           Separate                    No          No         No          No            No
  ownership        owner-only                                                          
                         flow                                                          
  --------------------------------------------------------------------------------------------------

Important: the table is the current organisation-level policy baseline.
Tournament-specific permissions must be explicitly defined and tested
rather than inferred from role names.

**Team-level permission confirmed** - Only the team captain can add
members to that team. - An ordinary team member must receive
`403 Forbidden` when attempting to add a member.

**Tournament-level permission baseline** - Tournament creation is
allowed to owner, admin and organiser. - Tournament registration is
performed by the authenticated participant/captain, not by trusting a
user ID supplied by the browser. - Registration listing is an
administrative/organiser operation protected by organisation role
middleware. Verify the exact allowed roles in the current code before
extending it.

## 3.4 Events

**Implemented foundation** - Organisation-scoped event routes exist. -
Event management roles and draft deletion policy exist. - Published
events cannot be edited or deleted through the protected event
management flow; the API returns `409` for prohibited mutation.

**Intended event capabilities** - Create, edit and publish events. -
Public event detail pages. - Event venue, date/time and description. -
Event banner and media. - Event registration settings. - Event status
and lifecycle. - Link one or more tournaments to an event. - Event
participant and tournament overview. - Event check-in and attendance. -
Event-level announcements. - Event operational reports.

**Status note:** do not assume all public event UI, media, check-in or
reporting capabilities are implemented merely because the event API
foundation exists.

## 3.5 Teams

**Implemented and runtime-verified** - Team creation under an
organisation. - Creator becomes team captain. - Initial captain
membership is inserted into `team_members`. - Captain can add an
organisation member to the team. - Non-captain team member cannot add
members. - Team data is organisation-scoped.

**Current test evidence** - Test team: `ONYX API Test Team 01` - Team
ID: `242b7731-7ffb-466b-a396-8b6caf04a19a` - Captain membership and
volunteer member membership were verified in Drizzle Studio. - A second
test team with only its captain was created for minimum-size validation.

**Intended capabilities** - Team name and short tag. - Team captain. -
Team member list and roles (`captain`, `member`). - Team join/invite
workflow. - Team removal and captain transfer policy (needs
confirmation). - Team profile and history. - Team eligibility checks for
tournaments. - Team registration in team-entry tournaments.

**Current constraints** - Team names are unique within an
organisation. - Team member uniqueness is enforced per team. - Team
registration validates minimum and maximum team size configured by the
tournament. - Current test used minimum 2 and maximum 5.

## 3.6 Tournaments

**Confirmed supported games** - `tekken7` - `fc26` - `mortal_kombat1`

**Confirmed supported formats for the initial launch** -
`single_elimination` - `round_robin`

**Confirmed entry types** - `individual` - `team`

**Tournament lifecycle values in the initial schema** - `draft` -
`registration_open` - `registration_closed` - `ready` - `in_progress` -
`completed` - `cancelled`

**Implemented and runtime-verified** - Create tournament linked to an
event in the same organisation. - List organisation tournaments. -
Tournament creation restricted to owner/admin/organiser. - Validate
supported game, format and entry type. - Capacity and team-size
fields. - Registration opening and closing timestamps. -
Registration-open status. - Individual and team registration. -
Registration duplicate protection. - Capacity handling and
waitlisting. - Registration listing for authorised organisation users.

**Tournament creation fields observed in tested requests** - `eventId` -
`name` - `game` - `format` - `entryType` - `capacity` - `minTeamSize`
(team tournaments) - `maxTeamSize` (team tournaments) - `status` -
`registrationOpensAt` (optional) - `registrationClosesAt` (optional) -
`settings` (optional JSON object)

The exact schema and validation rules in the repository are
authoritative. Do not add or rename fields based on this list alone.

**Confirmed tournament rules** - A tournament must reference an event
belonging to the same organisation. - The event must be in an allowed
state for tournament creation (the implementation checks event status;
inspect current code for exact accepted states). - Individual
registration derives the participant identity from the authenticated
session. - Team registration is performed by the captain. - Team size
must fall within the tournament's configured minimum and maximum. - A
participant/team cannot have duplicate active registrations in the same
tournament. - A cancelled registration may permit a new registration,
subject to current implementation. - Capacity checks are serialised by
locking the tournament row in a database transaction. - Entries within
capacity become `confirmed`. - Entries beyond capacity become
`waitlisted`. - The registration route returns `201` for confirmed
creation and `202` for waitlisted creation in the tested flow. - Before
the opening timestamp, registration is rejected. - After the closing
timestamp, registration is rejected. - A status of `registration_open`
does not override opening/closing timestamps.

## 3.7 Fixture generation and tournament engine

**Planned: Day 2 priority**

### Single elimination

-   Generate first-round pairings from confirmed entries.
-   Support non-power-of-two participant counts.
-   Assign byes fairly and deterministically.
-   Generate bracket rounds.
-   Advance winners to the next round.
-   Prevent eliminated entries from progressing.
-   Handle walkovers and disqualifications with explicit audit records.
-   Prevent bracket regeneration from silently overwriting published or
    played matches.
-   Determine the champion after the final is verified.

### Round robin

-   Generate every required pairing.
-   Support odd and even participant counts.
-   For odd counts, use a bye in each round.
-   Avoid duplicate pairings.
-   Track matches played, wins, losses, draws where the game/rules allow
    them, points and tie-breakers.
-   Recalculate standings from verified match results, not from
    untrusted client-submitted totals.
-   Publish standings and fixture rounds.

### Fixture-engine invariants

-   Only confirmed registrations are eligible for fixture generation
    unless an explicit rule says otherwise.
-   Waitlisted entries must not silently enter the bracket.
-   Fixture generation must be transactional.
-   A tournament's fixtures should be generated once per bracket
    version.
-   Re-generation after matches begin must be blocked or require an
    explicit reset/rebuild workflow with audit history.
-   Bracket positions and round relationships must be deterministic.
-   Every match must belong to exactly one tournament and organisation
    scope.
-   The server must validate that both match participants are eligible
    entries in that tournament.

## 3.8 Match management and scheduling

**Planned** - Match records and tournament rounds. - Match number and
round. - Match status lifecycle, proposed: - `scheduled` - `ready` -
`in_progress` - `completed` - `cancelled` - `disputed` (needs
confirmation) - Scheduled start time. - Gaming station / venue / room
assignment. - Manual station assignment initially. - Match details for
each competing player/team. - Match history and audit log. - Referee
assignment. - Match notes. - Rescheduling and cancellation policy. -
Participant-facing match schedule. - Organiser-facing match control.

Scheduling optimisation and automatic station allocation are not part of
the first MVP unless separately prioritised.

## 3.9 Game-specific scoring and result verification

**Planned: subsequent scoring milestone; launch-critical**

The initial supported game-specific scoring scope:

### Tekken 7

-   Best-of-3 or best-of-5 configurable match format.
-   Record games/rounds won by each player.
-   Enforce a valid match winner.
-   Support referee/admin result entry.
-   Verify results before progression.

### Mortal Kombat 1

-   Best-of-3 or best-of-5 configurable match format.
-   Record games won by each player.
-   Enforce valid score and winner.
-   Admin/referee verification.

### EA SPORTS FC 26

-   Record goals for both sides.
-   Support extra time.
-   Support penalty shootout result.
-   No drawn final match: a tie must be resolved through extra time
    and/or penalties.
-   Store regulation score separately from extra-time and penalty
    outcome where practical.
-   Determine winner consistently.
-   Verify result before advancing a bracket.

**Confirmed result policy** - Admin enters and verifies results. -
Results are not automatically trusted from participant clients. - A
verified result must not be silently overwritten. - Corrections should
use an explicit audited correction/reopen workflow.

**Not yet finalised** - Exact FC26 score payload and database
representation. - Whether referees may submit results for verification
or directly verify them. - Dispute and appeal workflow. - Result
correction permissions and deadlines.

## 3.10 Leaderboards and standings

**Planned** - Round-robin standings. - Tournament bracket and
progression view. - Participant/team win-loss record. - Points and
tie-break rules. - Public leaderboard. - Game-specific stats where
supported. - Historical tournament results. - Champion and runner-up
display. - Avoid calculating standings from unverified results.

## 3.11 Participant experience

**Planned** - Public event and tournament pages. - Individual
participant dashboard. - Team dashboard. - Registration status. -
Confirmation and waitlist status. - Fixtures and match schedule. -
Current round and next match. - Match results. - Tournament bracket and
standings. - Profile and gamer tag. - Registration cancellation, if
policy permits. - Announcements and notifications. - Mobile-responsive
experience.

## 3.12 Offline event operations

**Planned** - Participant check-in. - Attendance tracking. - QR code or
manual check-in (method needs confirmation). - Station allocation. -
Referee/volunteer operations view. - Match queue. - No-show handling. -
Walkover handling. - Venue/room/station inventory. - Operational
dashboard for event staff.

## 3.13 Notifications and communications

**Planned** - Registration confirmation. - Waitlist notification. -
Registration cancellation. - Match schedule notification. - Match time
changes. - Result publication. - Tournament progression notification. -
Event announcements. - Email notifications initially; in-app
notifications may follow. - Avoid exposing private user information in
notification payloads.

## 3.14 Certificates, reports and analytics

**Planned** - Participation certificates. - Winner/runner-up
certificates. - Downloadable event reports. - Registration exports. -
Attendance and check-in reports. - Match results and tournament
summary. - Organisation-level participation analytics. - Historical
event/tournament reports. - Data export permissions and audit logging.

## 3.15 Streaming, media and future expansion

**Longer-term / not MVP-critical** - Stream links and broadcast
overlays. - Media/content management. - Tournament stream schedule. -
Advanced analytics. - Mobile applications. - More tournament formats
(double elimination, Swiss, etc.). - Advanced scheduling optimisation. -
External game/platform integrations.

Do not implement these ahead of the confirmed MVP engine unless
priorities change.

------------------------------------------------------------------------

# 4. Confirmed product and engineering decisions

The following decisions are locked unless the project owner explicitly
changes them:

1.  Build ONYX as a multi-organisation platform, initially configured
    for ONYX-DTU.
2.  Keep product identity separate from configurable organisation
    branding.
3.  Extend the existing modular monolith. Do not create a new project or
    replace the architecture.
4.  Use the existing React/Vite frontend, Hono API, Neon PostgreSQL and
    Drizzle ORM.
5.  Support individual and team tournament entries.
6.  Initial tournament formats: single elimination and round robin.
7.  Initial supported games: Tekken 7, FC 26 and Mortal Kombat 1.
8.  Admin enters and verifies results.
9.  FC 26 matches cannot finish as draws; use extra time/penalties to
    determine a winner.
10. Fighting games use configurable best-of-3 or best-of-5.
11. Fixture generation, game scoring and match progression are
    launch-critical.
12. Double elimination, Swiss, advanced station allocation, advanced
    schedule optimisation, streaming analytics and native mobile are
    deferred.
13. Preserve working Phase 2 code and existing modules.
14. Deliver implementation work as complete, coherent patches where
    possible; avoid asking the project owner to hand-edit dozens of
    unrelated fragments.
15. Use backups/checkpoints before replacing full files.
16. Test each module before moving on.
17. Never claim tests passed unless the user has actually run them or
    tool output proves it.

------------------------------------------------------------------------

# 5. MVP and release scope

## 5.1 ONYX 1.0 launch target

The MVP launch target is intentionally smaller than the complete
long-term platform.

### Required for launch

-   Public event listing and event details.
-   Tournament listing and details.
-   Individual and team registration.
-   Admin registration management.
-   Tournament creation and configuration.
-   Single-elimination fixture generation.
-   Round-robin fixture generation.
-   Match scheduling and basic match management.
-   Game-specific scoring for Tekken 7, FC 26 and Mortal Kombat 1.
-   Admin-entered and verified results.
-   Automatic winner progression.
-   Round-robin standings and leaderboards.
-   Participant fixture/progress view.
-   Registration confirmation and basic check-in.
-   Responsive UI.
-   Security and functional testing.

### Deferred beyond the initial launch unless reprioritised

-   Double elimination.
-   Swiss format.
-   Automated station allocation.
-   Advanced schedule optimisation.
-   Streaming integrations and overlays.
-   Advanced analytics.
-   Native mobile applications.

## 5.2 Seven-day target

A seven-day launch plan was discussed as an aggressive target, not a
guarantee. Scope should be reduced or the launch date moved rather than
skipping security, data integrity or result verification.

------------------------------------------------------------------------

# 6. Technical architecture

## 6.1 Current stack

  Layer                Technology
  -------------------- -----------------------------------------
  Frontend             React + Vite + TypeScript
  Styling              Tailwind CSS
  Backend API          Node.js serverless functions using Hono
  Database             Neon PostgreSQL
  ORM and migrations   Drizzle ORM
  Authentication       Better Auth
  OAuth                Google OAuth
  Email                Resend (test sender currently used)
  Repository           GitHub
  Hosting target       Vercel
  Unit/API tests       Vitest
  Browser/e2e tests    Playwright
  Live updates         Polling initially

## 6.2 Architecture style

Use a **modular monolith**.

The API should be divided by domain/module, but modules should share the
existing application and database rather than becoming microservices.

Suggested domain boundaries: - auth - organisations -
members/permissions - profiles - events - teams - tournaments -
registrations - fixtures - matches - scoring/results - standings -
check-in - notifications - reports

Do not create a new package or service for a domain unless there is a
demonstrated architectural need.

## 6.3 Existing workspace commands

The repository is a pnpm workspace. Commands used during development
include:

``` bash
# API development server
pnpm --filter @onyx/api dev

# Web development server
pnpm --filter @onyx/web dev

# Drizzle Studio
pnpm --filter @onyx/db db:studio

# Apply database migrations
pnpm --filter @onyx/db db:migrate

# API typecheck
pnpm --filter @onyx/api typecheck

# DB package typecheck
pnpm --filter @onyx/db typecheck

# API tests
pnpm --filter @onyx/api test

# API build
pnpm --filter @onyx/api build
```

Previously observed local URLs: - API: `http://localhost:8787` - Web:
`http://localhost:5173` - Drizzle Studio: `https://local.drizzle.studio`

Check package scripts before relying on these commands; scripts may
evolve.

## 6.4 Environment and secrets

-   Root `.env` is loaded by Drizzle configuration in the current setup.
-   Never put `.env` contents in documentation, commits, screenshots or
    handoff prompts.
-   Never ask the user to paste database passwords, OAuth secrets,
    Better Auth secrets or Resend API keys into chat.
-   Use placeholders in examples.
-   Ensure local, preview and production environments point to the
    intended database.
-   Confirm the target database before applying migrations.
-   Do not include `.env`, `.git`, `node_modules`, `dist` or build
    output in project ZIPs.

## 6.5 Database and migration practices

-   Schema source is maintained in `packages/db/src/schema.ts`.
-   Drizzle migrations are in `packages/db/drizzle/`.
-   Existing migration files must not be rewritten to disguise schema
    history.
-   Add forward migrations for schema changes.
-   Inspect generated SQL before applying it.
-   Back up or checkpoint before risky migrations.
-   Apply migrations to the intended database only.
-   Verify tables, indexes, constraints and enum values in Neon/Drizzle
    Studio.
-   Never manually edit production data to make a test pass.
-   Use transactions for multi-record workflows and capacity-sensitive
    operations.

------------------------------------------------------------------------

# 7. Current database model

## 7.1 Existing and newly added tables

The current database observed in Drizzle Studio includes:

### Authentication / identity

-   `user`
-   `session`
-   `account`
-   `verification`

### Organisation and events

-   `organisations`
-   `organisation_memberships`
-   `events`
-   `player_profiles`

### Teams and tournaments (Day 1)

-   `teams`
-   `team_members`
-   `tournaments`
-   `tournament_registrations`

The Day 1 migration added the four tournament foundation tables.

## 7.2 Key relationships

Conceptual relationships:

-   Organisation has many memberships.
-   Organisation has many events.
-   Organisation has many teams.
-   Organisation has many tournaments.
-   Team has many team members.
-   Team belongs to one organisation.
-   Tournament belongs to one organisation.
-   Tournament references an event belonging to the same organisation.
-   Tournament has many registrations.
-   Registration belongs to one tournament.
-   Registration represents either an individual participant or a team,
    according to `entryType`.

## 7.3 Day 1 constraints and indexes

The Day 1 foundation includes: - Unique team name per organisation. -
Unique membership of a user within a team. - Unique tournament slug per
organisation. - Active registration uniqueness, with cancelled
registrations excluded by partial unique indexes. - Foreign keys between
team members and teams. - Organisation foreign keys for teams and
tournaments. - Registration target validation so an entry is represented
as an individual or team according to entry type. - Team-size and
capacity constraints where encoded in the migration/schema.

The exact current migration and schema definitions are authoritative.
Inspect them before modifying constraints.

## 7.4 Proposed future data model

The following is a proposal, not yet implemented:

-   `tournament_rounds`
-   `matches`
-   `match_participants`
-   `match_results` or a structured result model attached to matches
-   `match_schedules` if scheduling data needs a separate lifecycle
-   `gaming_stations`
-   `check_ins`
-   `result_audit_log` or a general audit log
-   `notifications`
-   `certificates`

Before adding tables, check whether an existing table or JSON field
already covers the use case. Avoid unnecessary duplication.

------------------------------------------------------------------------

# 8. API surface

The routes below are known from the Day 1 implementation and tests.
Always inspect the current route files before changing request/response
contracts.

Base local API: `http://localhost:8787`

## 8.1 Health and identity

Known existing routes: - `GET /` or health endpoint (inspect
`apps/api/src/index.ts` for the exact route). - `GET /api/me` -
`GET /api/me/profile`

## 8.2 Teams

Implemented routes:

``` text
POST /api/organisations/:organisationId/teams
POST /api/organisations/:organisationId/teams/:teamId/members
```

Team creation request observed:

``` json
{
  "name": "ONYX API Test Team 01",
  "tag": "TEST01"
}
```

Add-member request observed:

``` json
{
  "userId": "TARGET_ORGANISATION_MEMBER_USER_ID"
}
```

The target user must be an active member of the same organisation. Only
the captain can add members.

## 8.3 Tournaments

Implemented routes:

``` text
POST /api/organisations/:organisationId/tournaments
GET  /api/organisations/:organisationId/tournaments
GET  /api/organisations/:organisationId/tournaments/:tournamentId/registrations
POST /api/organisations/:organisationId/tournaments/:tournamentId/register
```

Example tournament creation request:

``` json
{
  "eventId": "EVENT_UUID",
  "name": "Example Tournament",
  "game": "tekken7",
  "format": "single_elimination",
  "entryType": "team",
  "capacity": 16,
  "minTeamSize": 2,
  "maxTeamSize": 5,
  "status": "registration_open",
  "settings": {
    "bestOf": 3
  }
}
```

Example individual registration body:

``` json
{}
```

The participant identity is derived from the authenticated session.

Example team registration body:

``` json
{
  "teamId": "TEAM_UUID"
}
```

The authenticated user must be the team captain.

## 8.4 Response behaviour observed

  -----------------------------------------------------------------------
  Scenario                                                Observed status
  ------------------------------ ----------------------------------------
  Create team                                                         201

  Add team member as captain                                          201

  Add team member as non-captain                                      403

  Create tournament                                                   201

  List tournaments                                                    200

  Register team                                                       201

  Register individual                                                 201

  Duplicate active registration                                       409

  Undersized team registration                                        400

  Confirmed registration within                                       201
  capacity                       

  Waitlisted registration after                                       202
  capacity                       

  Registration before opening                                         409
  timestamp                      

  Registration after closing                                          409
  timestamp                      

  Access another organisation's                                       403
  tournament list without        
  membership                     

  List tournament registrations                                       200
  -----------------------------------------------------------------------

Error text observed: - `Only the team captain can add members.` -
`Team must contain between 2 and 5 members.` -
`Registration has not opened yet.` - `Registration has closed.` -
Cross-organisation access response indicates no permission to access the
organisation resource.

Do not hardcode error-message assertions if the current API
intentionally standardises error codes separately. Prefer stable error
codes where available.

------------------------------------------------------------------------

# 9. Day 1 implementation and verification record

**Day 1 scope:** Team, tournament and registration foundation.

## 9.1 Completed implementation

-   Added tournament game, format, entry type and status enums.
-   Added `teams`.
-   Added `team_members`.
-   Added `tournaments`.
-   Added `tournament_registrations`.
-   Added constraints and indexes for key uniqueness and registration
    integrity.
-   Added team and tournament validation helpers.
-   Added team routes.
-   Added tournament creation and listing routes.
-   Added registration and registration-listing routes.
-   Added role and organisation checks.
-   Added capacity handling and waitlisting.
-   Added date-window enforcement.

## 9.2 User-reported engineering checks

The user reported that the following checks passed after patch
application:

-   API typecheck.
-   DB typecheck.
-   API test suite.
-   API build.

Do not invent a test count; the exact count was not supplied in the
current handoff notes.

## 9.3 Runtime verification record

  ------------------------------------------------------------------------------
  Test                                Result
  ----------------------------------- ------------------------------------------
  Migration applied successfully      Verified by user

  New tables visible in Drizzle       Verified
  Studio                              

  API health endpoint                 Operational

  Tournament list initially empty     Expected

  Team creation                       201

  Captain automatically added to      Verified
  `team_members`                      

  Add organisation volunteer as team  201
  member                              

  Team has captain + member           Verified

  Tournament creation                 201

  Tournament record persisted         Verified

  Team registration                   201

  Team registration persisted         Verified

  Registration list                   200, one team registration returned

  Individual tournament creation      201

  Individual registration             201

  Duplicate individual registration   Rejected with participant-already-exists
                                      message

  Undersized team registration        400, correct minimum/maximum message

  Capacity test tournament            Created, capacity 2

  First individual registration       201, confirmed

  Second distinct account             201, confirmed
  registration                        

  Third distinct account registration 202, waitlisted

  Waitlist persistence                Drizzle Studio showed 2 confirmed + 1
                                      waitlisted

  Future opening date                 409, `Registration has not opened yet.`

  Past closing date                   409, `Registration has closed.`

  Cross-organisation tournament       403 Forbidden
  listing                             

  Non-captain attempting to add team  403,
  member                              `Only the team captain can add members.`

  Tournament listing regression       200, five tournaments returned

  Original tournament                 200, original team registration returned
  registration-list regression        
  ------------------------------------------------------------------------------

## 9.4 Test data created

The following records are development/test data. Do not treat them as
production fixtures.

**Organisation** - ONYX-DTU organisation ID:
`483ccec2-efca-442f-a534-4f0bed1587b9` - Temporary test organisation ID
used for isolation testing: `32b56e17-7365-4220-a5c1-8f13a502486d`

**Published test event** - Event ID:
`8c959b1f-1a20-4afa-a066-98ffab5bdf04` - Displayed name during testing:
`ONYX RBAC Test Event`

**Team** - Team name: `ONYX API Test Team 01` - Team ID:
`242b7731-7ffb-466b-a396-8b6caf04a19a`

**Test tournaments** - `ONYX API Test Tournament 01` --- ID
`939def06-043e-45c1-80dd-5cd19f608996` - `ONYX Individual API Test 01`
--- ID `09ed9448-ed32-4639-9a79-1410123dbd0b` -
`ONYX Capacity Waitlist Test 01` --- ID
`991f7f58-bd9a-42ec-bcab-6d8da9c90fe1` -
`ONYX Registration Date Test 01` --- ID
`d3672b86-491d-4247-bdb2-2818f8ea7b98` -
`ONYX Registration Closing Test 01` --- ID
`dcef894d-9e2a-423a-9a02-b6eb5a7a37b2`

**Test registration IDs** - Team registration:
`e7e96602-1236-4944-8fca-6a325775d282` - Individual registration:
`d260b357-f656-4f7a-8c78-a1efa49a2371` - Waitlisted registration:
`d9fe316a-08d4-4363-bbaa-e218218b2cb8`

**Undersized team** - Team ID: `db2ed76e-a96b-4519-94c4-3bdd0738a966`

These IDs are useful for local debugging only. Confirm that the local
environment still contains these records before using them. Never copy
these IDs into production assumptions or hardcode them into application
logic.

------------------------------------------------------------------------

# 10. Security and data-integrity requirements

Security is a product requirement, not a final-day checklist.

## 10.1 Tenant isolation

-   Every organisation-owned resource must be scoped to an organisation.
-   Every API request must establish the authenticated user and their
    membership/role server-side.
-   Never trust `organisationId`, `userId`, `role`, `captainUserId`,
    `participantUserId` or ownership claims from the browser without
    server-side validation.
-   Changing an organisation or resource ID in a URL must not expose
    another tenant's data.
-   Validate that referenced events, teams, tournaments and
    registrations belong to the same organisation.
-   Avoid queries that fetch by resource ID alone when organisation
    scope is required.
-   Add negative tests for cross-tenant reads and writes, not just list
    endpoints.

## 10.2 Authentication and authorisation

-   Require a valid session for protected operations.
-   Enforce permissions on the server, not only by hiding UI controls.
-   Use the central role-policy helpers.
-   Keep ownership transfer separate from ordinary role assignment.
-   Only the team captain can add team members.
-   Ensure the target member is active in the same organisation.
-   Registration identity must come from the session.
-   Team registration must verify the caller is the captain.
-   Registration listing must be restricted to permitted organisation
    roles.

## 10.3 Database integrity

-   Use foreign keys and unique constraints for invariants that belong
    in the database.
-   Use transactions for multi-step creation and registration flows.
-   Lock the tournament row when checking capacity and inserting
    registrations.
-   Use partial unique indexes to prevent duplicate active
    registrations.
-   Do not trust application-level duplicate checks alone.
-   Validate entry type and registration target consistency.
-   Validate team size on the server at registration time.
-   Prevent capacity from being exceeded under concurrent requests.
-   Verify that cancelled registrations are handled consistently.

## 10.4 Match and result integrity (future)

-   Only eligible registered entries may be assigned to a match.
-   A match must not have the same entry on both sides.
-   A result must be validated against the game-specific rules.
-   Only authorised staff may enter/verify results.
-   A verified result must not be silently overwritten.
-   Winner progression must use verified results only.
-   Reopening or correcting a result must create an audit trail.
-   Bracket regeneration after play begins must be blocked or explicitly
    audited.

## 10.5 Privacy and logging

-   Do not return raw participant user IDs unless the caller has a
    justified need.
-   Do not log passwords, tokens, session cookies, OAuth codes or secret
    environment values.
-   Minimise personal data in public tournament endpoints.
-   Use structured logs with request IDs where possible.
-   Avoid exposing database errors or stack traces to public clients.
-   Set sensible rate limits for authentication, registration and public
    endpoints.
-   Define data retention and deletion rules before production launch.

## 10.6 Security test matrix

At minimum, test: - Unauthenticated access to protected endpoints. -
Wrong organisation membership. - Wrong organisation role. - Non-captain
team management. - User attempting to register another user by injecting
a user ID. - Non-captain team registration. - Cross-organisation
event/team/tournament references. - Duplicate active registration. -
Cancelled registration re-entry behaviour. - Concurrent requests at
final capacity slot. - Invalid UUIDs and malformed payloads. - Oversized
JSON/settings payloads. - Registration before open and after close. -
Match result submission by unauthorised roles (future). - Result
tampering and winner progression tampering (future).

------------------------------------------------------------------------

# 11. Testing strategy

## 11.1 Testing layers

1.  **Typecheck:** catch type-level regressions.
2.  **Unit tests:** pure validation, slug generation, format logic,
    scoring logic.
3.  **API tests:** auth, role, tenant, status code and response shape.
4.  **Database integration tests:** constraints, transactions,
    concurrency and persistence.
5.  **Browser/e2e tests:** complete organiser and participant workflows.
6.  **Manual smoke tests:** verify critical flows in local browser and
    Drizzle Studio.
7.  **Regression tests:** rerun existing tests after each module.

## 11.2 Standard verification commands

Run the package-specific commands first. Before a release candidate, run
the complete repository's documented checks.

``` bash
pnpm --filter @onyx/api typecheck
pnpm --filter @onyx/db typecheck
pnpm --filter @onyx/api test
pnpm --filter @onyx/api build
```

If frontend scripts exist, inspect `apps/web/package.json` and run its
typecheck, test and build commands too.

## 11.3 API test conventions

-   Use a known test organisation and test users.
-   Test both success and failure cases.
-   Assert database state, not only HTTP status.
-   Use separate users for duplicate/capacity tests.
-   Never reuse production accounts or data for destructive tests.
-   Make test cleanup deterministic.
-   Avoid hardcoding test IDs in application code.
-   Test race conditions around capacity and fixture generation.

## 11.4 Manual browser-console requests

For local manual API tests, use:

``` javascript
fetch("http://localhost:8787/your/api/path", {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({})
})
.then(async response => {
  console.log("HTTP Status:", response.status);
  console.log("Response:", await response.json());
})
.catch(error => console.error("Request failed:", error));
```

Use the authenticated browser session. For another account, use a
separate browser profile or Incognito session. Do not try to impersonate
a user by editing request JSON.

------------------------------------------------------------------------

# 12. Development workflow and collaboration rules

## 12.1 Before changing code

1.  Confirm the current branch and working tree.
2.  Inspect the relevant current files.
3.  Read the existing route, schema and validation patterns.
4.  Identify related tests.
5.  Check whether the feature already exists.
6.  Check migrations and current database schema.
7.  State the intended change and files affected.
8.  Create a checkpoint/backup for risky edits.

## 12.2 During implementation

-   Preserve working code.
-   Prefer a cohesive patch with complete replacement files when
    multiple related files change.
-   Do not replace a full file without inspecting the user's latest
    version.
-   Keep business logic out of route handlers where it can be cleanly
    isolated.
-   Validate all untrusted inputs.
-   Enforce permissions server-side.
-   Add database constraints for durable invariants.
-   Add tests alongside implementation.
-   Do not silently change API contracts.
-   Keep frontend and backend contracts aligned.
-   Do not hardcode organisation IDs or test IDs.
-   Do not introduce microservices for ordinary feature work.

## 12.3 After implementation

Run: 1. DB typecheck. 2. API typecheck. 3. Unit/API tests. 4. API build.
5. Frontend checks when affected. 6. Migration in the intended local
database. 7. Runtime API test. 8. Database persistence check. 9.
Regression test for earlier workflows.

Only mark a task complete when the relevant checks have actually passed.

## 12.4 Patch delivery

When supplying a patch: - List every file included. - State the exact
destination path for each file. - State whether each file is new or a
replacement. - Include migration order. - Explain any destructive or
data-changing operation. - Include rollback guidance where possible. -
Exclude `.env`, `.git`, `node_modules`, build output and secrets. -
Provide a short test checklist. - Never imply that the assistant ran
tests in the user's environment.

------------------------------------------------------------------------

# 13. Day 2 and subsequent implementation roadmap

## Day 2 --- Tournament engine and fixtures

**Objective:** Turn confirmed registrations into actual tournament
fixtures and match records.

Suggested sequence: 1. Inspect existing schema and API patterns. 2.
Design tournament round and match schema. 3. Add migration and
constraints. 4. Implement single-elimination fixture generation. 5. Test
byes and non-power-of-two counts. 6. Implement round-robin fixture
generation. 7. Test odd/even participant counts and no duplicate
pairings. 8. Implement match listing and round views. 9. Implement match
scheduling fields and APIs. 10. Implement winner-progression foundation.
11. Add organiser fixture UI. 12. Add participant fixture view. 13. Run
security and regression checks.

**Day 2 invariants** - Only confirmed registrations are seeded. -
Waitlisted entries are excluded. - Fixture generation is transactional
and idempotent. - Published/played brackets cannot be silently
regenerated. - Match participants must belong to the tournament. - Every
operation is tenant-scoped and permission-checked.

## Day 3 --- Game-specific scoring and result verification

-   Tekken 7 best-of-3/best-of-5 scoring.
-   Mortal Kombat 1 best-of-3/best-of-5 scoring.
-   FC 26 goals, extra time and penalties.
-   Admin/referee result entry according to final permission policy.
-   Result validation.
-   Result verification.
-   Result correction and audit history.
-   Prevent unverified results from advancing winners.

## Day 4 --- Standings and progression completion

-   Single-elimination winner advancement.
-   Round-robin standings.
-   Tie-break rules.
-   Tournament completion and champion.
-   Public bracket/standings data.
-   Participant progress and match history.
-   Regression tests for scoring and progression.

## Day 5 --- Public event and participant experience

-   Public event listing and details.
-   Public tournament pages.
-   Registration UI.
-   Participant dashboard.
-   Team dashboard.
-   Fixtures, results, standings and tournament progress.
-   Responsive layouts and accessibility pass.

## Day 6 --- Organiser operations

-   Organiser tournament dashboard.
-   Registration management.
-   Check-in.
-   Match operations.
-   Basic station assignment.
-   Announcements and notifications.
-   Operational reporting.

## Day 7 --- Hardening and launch preparation

-   Security review.
-   Tenant isolation review.
-   Permissions matrix tests.
-   End-to-end tests.
-   Database migration review.
-   Error handling and observability.
-   Responsive and browser testing.
-   Production environment configuration.
-   Backup/restore and rollback plan.
-   Launch checklist.

The schedule is an aggressive planning target. Do not sacrifice data
integrity or security to preserve the calendar.

------------------------------------------------------------------------

# 14. Known risks and open decisions

The following items require inspection or explicit product-owner
decisions before implementation:

1.  The original detailed 234-feature backlog is not included in the
    currently available source document. Reconcile this master document
    against that canonical backlog when available.
2.  Exact production role policy for referee and volunteer match
    operations.
3.  Whether a team can change its roster after registering.
4.  Whether registration cancellation is allowed and whether it promotes
    a waitlisted entry automatically.
5.  Whether waitlist promotion is automatic or requires organiser
    approval.
6.  Whether tournament capacity counts teams or individual players for
    team-entry tournaments. Current implementation appears to count
    registration entries; confirm this as product policy.
7.  Whether tournament capacity can be edited after registrations exist.
8.  Exact bracket seeding and bye distribution policy.
9.  Whether round robin is single round or double round.
10. Round-robin points and tie-break rules.
11. Exact match lifecycle and rescheduling rules.
12. Exact FC 26 score payload and tie resolution representation.
13. Whether referees submit results for admin verification or can verify
    them directly.
14. Dispute/appeal workflow.
15. Result correction policy.
16. Check-in method (QR, manual, or both).
17. Station inventory and allocation model.
18. Notification channels and delivery preferences.
19. Certificate templates and verification.
20. Public profile privacy defaults.
21. Platform-level operator role and access model.
22. Production domain, hosting and database environment details.

Do not silently decide these in code. Record decisions here when agreed.

------------------------------------------------------------------------

# 15. Troubleshooting guide

## 15.1 API returns 401

Check: - Is the browser logged into the intended account? - Is
`credentials: "include"` present in the fetch request? - Is the API
using the expected auth cookie/session configuration? - Did the session
expire? - Is the request being sent to the correct local API origin?

## 15.2 API returns 403

Check: - Is the user an active member of the organisation? - Does the
role permit the action? - Is the user the team captain where required? -
Does the target resource belong to the organisation in the URL? - Is the
request using the intended account/session?

A 403 can be the correct result for a security-negative test.

## 15.3 API returns 400

Check: - Required fields. - UUID format. - Enum values and exact
casing. - Team size. - Entry type versus registration target. - Payload
schema and date format.

## 15.4 API returns 409

Check: - Duplicate active registration. - Registration not yet open. -
Registration already closed. - Event/tournament lifecycle restriction. -
Immutable published event or result policy.

A 409 may be expected behaviour, not a defect.

## 15.5 API returns 202

For the current registration implementation, `202 Accepted` was observed
for a successfully created waitlisted registration. Verify the persisted
status in the database.

## 15.6 Migration problems

-   Confirm `.env` points to the intended Neon database.
-   Inspect the migration journal and applied migration history.
-   Do not blindly rerun or edit an already-applied migration.
-   Inspect the actual database schema.
-   Check enum/table/index names for conflicts.
-   Create a new forward migration to correct schema where necessary.

## 15.7 Drizzle Studio confusion

-   `STRUCTURE` shows columns, constraints and indexes.
-   `DATA` shows actual rows.
-   The first `id` column is the record's primary ID unless the schema
    says otherwise.
-   `organisation_id` identifies the owning organisation.
-   `event_id` identifies the linked event.
-   Refresh the table after API mutations.
-   Verify the correct database connection before interpreting row
    counts.

## 15.8 Local services

Previously used local services: - API on port `8787`. - Web on port
`5173`. - Drizzle Studio at `https://local.drizzle.studio`.

Do not restart services unnecessarily. If a restart is needed, stop the
relevant terminal process with `Ctrl+C` and rerun its package command.

------------------------------------------------------------------------

# 16. Repository areas to inspect

Known paths from the current project structure:

``` text
apps/
  api/
    src/
      auth/
        role-policy.ts
        permissions.ts
      tournaments/
        validation.ts
        routes.ts
      index.ts
  web/
packages/
  db/
    src/
      schema.ts
    drizzle/
```

Other modules exist for auth, organisations and events. Inspect the live
repository tree before relying on this abbreviated map.

Key files: - `packages/db/src/schema.ts` --- database schema source. -
`packages/db/drizzle/` --- migration history. - `apps/api/src/index.ts`
--- Hono application composition and route mounting. -
`apps/api/src/auth/role-policy.ts` --- role policy. -
`apps/api/src/auth/permissions.ts` --- permission helpers. -
`apps/api/src/tournaments/validation.ts` --- tournament validation
helpers. - `apps/api/src/tournaments/routes.ts` ---
team/tournament/registration routes (the current file may include team
routes; inspect before assuming exact organisation).

------------------------------------------------------------------------

# 17. AI/developer handoff prompt

Copy the following prompt when moving this project to another AI
assistant or developer. Attach this document and, where possible, a
fresh project snapshot with secrets excluded.

> You are continuing development of ONYX, a multi-organisation esports
> event and tournament management platform initially configured for
> ONYX-DTU.
>
> Read the attached `ONYX_MASTER_PROJECT_DOCUMENTATION.md` completely
> before proposing changes. Treat it as the current project handoff, but
> verify important claims against the latest repository files,
> migrations and tests.
>
> The stack is React + Vite + TypeScript + Tailwind, Node.js serverless
> API using Hono, Neon PostgreSQL, Drizzle ORM, Better Auth, pnpm
> workspaces, Vitest and Playwright. The architecture is a modular
> monolith.
>
> Preserve the existing project and working Phase 2/Day 1
> implementation. Do not create a replacement project, do not introduce
> microservices, and do not hardcode organisation IDs. Organisation
> branding is configurable and separate from stable
> platform/organisation identity.
>
> Day 1 registration foundation has been implemented and
> runtime-verified by the project owner: team creation, captain
> assignment, member addition, tournament creation/listing, individual
> and team registration, duplicate protection, minimum team-size
> validation, capacity and waitlisting, registration opening/closing
> dates, cross-organisation isolation, captain-only member management,
> and regression GET requests.
>
> The next priority is Day 2: tournament rounds, match schema,
> single-elimination and round-robin fixture generation, match APIs,
> scheduling foundation, and organiser/participant fixture views. Only
> confirmed registrations should seed fixtures. Waitlisted entries must
> be excluded. Fixture generation must be transactional, deterministic
> and protected against unsafe regeneration.
>
> Later launch-critical work includes Tekken 7, FC 26 and Mortal Kombat
> 1 scoring; admin-entered and verified results; winner progression;
> round-robin standings; participant progress; basic check-in; security
> and regression testing.
>
> Work in small, verifiable modules. Before editing, inspect the latest
> relevant files and current repository state. Prefer complete coherent
> patches with exact file paths. Do not overwrite full files without
> inspecting the user's latest versions. Add migrations, tests and
> permission checks. After changes, provide exact commands and test one
> step at a time.
>
> Never claim a test passed unless actual output confirms it. Never ask
> for secrets. Never include `.env`, `.git`, `node_modules` or build
> output in shared patches.
>
> First response: summarise your understanding of the current state,
> identify the exact files you need to inspect for the next task, and
> propose the smallest safe implementation step. Do not start by
> rewriting architecture.

------------------------------------------------------------------------

# 18. Change log

## Version 2.1 --- 27 December 2026

-   Completed **Phase 1A (Core Functional Repairs, zero DB schema migrations)** across
    9 subagent-driven TDD tasks on branch `phase1a-core-repairs` (each reviewed and
    verified sequentially, plus whole-branch CodeRabbit CLI review resolving all 6
    Major findings in `674da04`).
-   Closed **Carried Trade-Off #2** (removed `/api/auth/dev/latest-link` polling and
    `POST /api/notifications/test-trigger` client calls).
-   Unified root `package.json` `"test"` script to run both `@onyx/api` (217/217)
    and `@onyx/web` (71/71) = **288/288 passing**.
-   **Still queued:** Phase 1B (Double-Elimination DB migration, `gamer_tag` `UNIQUE`,
    3-vs-8 game catalog migration), **Trade-Off #1** (AI Match Analyzer referee
    review queue in Phase 2), Phase 2 de-mocking, Phase 3 mobile portrait/a11y/Light
    Mode redesign, and Phase 4 performance/E2E hardening.

## Version 2.0 --- 26 December 2026

-   Relocated active live repo to `e:/ONYX DTU Web App Automation/ONYX-DTU`
    (`main` @ `95ab53c`), archived all older folders/zips into `Previous Folders/`,
    rebuilt `pnpm` junctions (32/32 healthy), and verified `typecheck`, `build`,
    `@onyx/api` (112/112), and `@onyx/web` (21/21).
-   Verified live Vercel deployments (`onyx-dtu.vercel.app`, `onyx-api-mu.vercel.app`)
    and local Neon Postgres connectivity (`/health/db` `200 OK`).
-   Completed full read-only owner-session browser audit of `http://localhost:5173`.
-   Ran `gsd-map-codebase` producing all 7 `.planning/codebase/*.md` documents
    stamped at `95ab53c21f040e6938c3256c4ec25a0528eb593c` (`0` secrets found).
-   Installed 5 targeted AAS skills (`tailwind-design-system`, `tailwind-patterns`,
    `ghost-qa`, `fixing-accessibility`, `e2e-testing`); verified CodeRabbit remote
    MCP connected (`gulshan-sagar`).
-   Added authoritative Section 0 (21-module truth matrix, P0--P3 registry,
    strict quality gates, and 5-phase fix + mobile redesign roadmap).

## Version 1.0 --- 8 November 2026

-   Consolidated product description and multi-organisation vision.
-   Recorded confirmed game, format, entry-type and result-handling
    decisions.
-   Documented current stack and modular-monolith architecture.
-   Recorded Day 1 implementation and user-verified runtime tests.
-   Documented known team/tournament/registration APIs.
-   Added security, testing, debugging and collaboration practices.
-   Added Day 2--7 proposed roadmap.
-   Added AI/developer handoff prompt.
-   Marked unresolved product decisions and source gaps rather than
    inventing answers.

------------------------------------------------------------------------

# 19. Final project status snapshot

**Current milestone (26 Dec 2026):** Live deployment baseline (`95ab53c`)
mapped, audited, and documented in Section 0 and `.planning/codebase/*.md`.
All 21 modules inventoried with exact Postgres-vs-`localStorage` backing,
P0--P3 bugs, security issues, and mobile portrait gaps.

**Next milestone:** **Phase 0 (P0 Security Hotfixes)** followed immediately
by **Phase 1 (Core Broken Flows: Events, Tournaments, Registrations, Matches,
RBAC & Double-Elimination)** — see Section 0.6.

**Do not confuse:** - A deployed `READY` build with bug-free runtime flows. -
Historical v1.0 "Day 1" sections with current `95ab53c` behaviour (check
Section 0 first). - A `localStorage` store or mock toast with PostgreSQL
persistence. - A successful HTTP response with database persistence unless the
record is verified. - A UI permission restriction with server-side
authorisation. - A waitlisted registration with a confirmed tournament entry. -
A generated fixture with a verified match result. - The ONYX-DTU organisation
display name with the platform's permanent identity.

**Project principle:** Build a reliable, secure tournament system first;
then make it beautiful and mobile-native. The UI should reflect real, verified
backend state, not invent it.
