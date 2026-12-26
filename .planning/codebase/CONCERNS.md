---
last_mapped_commit: 95ab53c21f040e6938c3256c4ec25a0528eb593c
last_mapped_at: 2026-12-26
---
<!-- refreshed: 2026-12-26 -->
# Codebase Concerns

**Analysis Date:** 2026-12-26

> **Audit Scope & Verification Note:** All findings below are derived from direct static code inspection of `e:/ONYX DTU Web App Automation/ONYX-DTU`. Shell command execution (`run_command`) was unavailable because the harness default working directory pointed to a stale workspace path; therefore `pnpm build`, `pnpm test`, and live Vite bundle byte sizes were **not** executed during this session. Two discrepancies against initial triage notes are confirmed from source:
> 1. `GET /:organisationId/events/:eventId/participants` **exists** at `apps/api/src/operations/routes.ts:220`, but it crashes at runtime due to broken raw SQL `IN ${tourneyIds}` (`apps/api/src/operations/routes.ts:243`) and leaks participant `email` PII.
> 2. A mobile bottom navigation bar **exists** (`apps/web/src/components/StickyMobileCTA.tsx`), but it covers only 4 routes, contains a dead role ternary (`StickyMobileCTA.tsx:62`), uses dark-only styling, and leaves `.onyx-topbar` overflowing on narrow viewports.

---

## Priority Overview

| Tier | Theme | Representative Files |
|------|-------|----------------------|
| **P0 — Critical** | Cross-org IDOR, SSRF oracle, HTML/XSS & CSV injection, self-reported Elo tampering, hardcoded secret fallback, production dev/test endpoints | `apps/api/src/tournaments/match-routes.ts`, `apps/api/src/services/discord.ts`, `apps/web/src/reports/ExportService.ts`, `apps/api/src/analytics/routes.ts`, `apps/api/vitest.config.ts`, `apps/api/src/auth/routes.ts` |
| **P1 — High** | Broken core API contracts (`TournamentsView`, `OverviewPage`, `OBSOverlayView`, QR check-in), raw SQL `IN ${array}` crashes, broken double-elimination engine, `orgMembers` blocking new sign-ups, fake DPDP account deletion & silent password-change success | `apps/web/src/tournaments/TournamentsView.tsx`, `apps/web/src/App.tsx`, `apps/api/src/tournaments/routes.ts`, `apps/api/src/operations/routes.ts`, `apps/api/src/tournaments/fixture-engine-de.ts`, `apps/web/src/settings/SettingsView.tsx`, `apps/web/src/components/PasswordResetSection.tsx` |
| **P2 — Medium** | RBAC / custom-permission bypasses, `localStorage`-only fake features, 3-vs-8 game catalog mismatch, notification leaks & re-seeding, modal/keyboard a11y gaps, Light Mode breakage, mobile topbar overflow, unchunked Vite bundle | `apps/web/src/design-system/components.css`, `apps/web/src/notifications/notificationsStore.ts`, `apps/web/src/operations/StationBookingTab.tsx`, `apps/web/src/leaderboard/LeaderboardView.tsx`, `apps/web/vite.config.ts` |
| **P3 — Low** | Venue/copy inconsistencies (`Day 6`, `Academic Block 4` vs `BR Auditorium`), `AuthPage.tsx` footer period wrap, `PATCH-README.txt` leftover, monolith files, CSS duality, root test script omitting `@onyx/web` & `@onyx/db` | `PATCH-README.txt`, `apps/web/src/auth/AuthPage.tsx`, `apps/web/src/operations/OfflineOperationsView.tsx`, `package.json` |

---

## Tech Debt

### `localStorage`-Only & Mock / Hardcoded Data Features

Every feature below bypasses PostgreSQL or fabricates client-side state, causing cross-device drift, stale/shared browser bleed, and misleading UX:

- **`apps/web/src/events/EventsView.tsx`:** Stores prize pools in `onyx_prizepool_${id}` with a shared fallback key `onyx_prizepool_active` (prize edits bleed across events), ships `FALLBACK_DEFAULT_EVENTS` (lines 248-279), fallback tournaments (lines 327-346), and inline sample SVG `getSampleRewardGamesImage()` (lines 38-92) labeled `"TEKKEN 8"`.
- **`apps/web/src/settings/SettingsView.tsx`:** Embeds `SAMPLE_PLAYERS` (lines 278-330) plus fabricated fallback player data (lines 434-449); stores notification toggles (`notifyMatches`, `notifyDiscord`, `notifyStations`, lines 2158-2182) and `department`/`batchYear` (lines 946-970) in local state only; fakes DPDP/GDPR account deletion (lines 2732-2739) via `setDeleteSubmitted(true)` with no backend request.
- **`apps/web/src/operations/StationBookingTab.tsx`:** Saves scrim bookings in `onyx_station_scrim_bookings` completely disconnected from the database `gaming_stations` table.
- **`apps/web/src/operations/arenaConfigStore.ts`:** Stores venue metadata (`onyx_arena_venue_config`) and 12 hardcoded gaming rigs (`onyx_arena_stations_config`, lines 30-50) strictly in `localStorage`.
- **`apps/web/src/teams/FreeAgentsView.tsx`:** Stores roster entries in `onyx_free_agents_${organisationId}`, seeds 5 hardcoded `DEFAULT_AGENTS`, and shows a simulated Discord recruitment toast.
- **`apps/web/src/tournaments/PickemChallengeModal.tsx`:** Persists predictions in `onyx_pickem_${tournamentId}` with hardcoded fixtures containing `actualWinnerId`, hardcoded `campusLeaderboard`, and client-side unlock-after-result tampering.
- **`apps/web/src/contact/organizersStore.ts`:** Persists directory in `onyx_organizers_directory`, and on every read (lines 34-48) forcibly overwrites any President entry back to hardcoded personal contact data (`Gulshan Sagar`, `+91 93196 97392`, `onyxplatforms.gg@gmail.com`).
- **`apps/web/src/contact/ContactModal.tsx`:** `handleSubmitInquiry` (lines 148-158) is a fake form that sends nothing; line 451 uses a placeholder WhatsApp invite URL (`https://chat.whatsapp.com/invite/onyx-dtu-esports`).
- **`apps/web/src/notifications/notificationsStore.ts`:** Caches notifications globally under `onyx_notifications_cache_v2` (line 37, not scoped by `userId`), stores `onyx_reduced_notifications`, and actively invokes production `test-trigger` endpoint (line 127).
- **`apps/web/src/analyzer/gemmaAiService.ts`:** Persists disputes (`onyx_analyzer_disputes`) and leaderboard overrides (`onyx_leaderboard_custom_entries`, lines 699-740) in `localStorage`, plus falls back to `fallbackHeuristicAnalysis()` (lines 399-490).
- **`apps/web/src/leaderboard/LeaderboardView.tsx`:** Contains ~565 lines of hardcoded `OVERALL_CAMPUS_ROSTER` and `GAME_SPECIFIC_ROSTERS` (lines 54-620) merged with client-modifiable `localStorage` entries (lines 699-728).
- **`apps/web/src/broadcast/BroadcastStudioView.tsx`:** 100% client-side mock (fake OBS WebSocket toggle, bitrate/encoder telemetry, audio meter; ignores `apiUrl`).
- **`apps/web/src/components/CampusLiveTicker.tsx`:** Hardcoded `DEFAULT_TICKER_ITEMS` (lines 8-49); reads `localStorage.getItem("onyx_ticker_dismissed")` (line 56) with no UI button to dismiss it (lines 129-141); listens to client-dispatched `onyx_leaderboard_updated` (line 93).
- **`apps/web/src/calculators/GameCalculatorsView.tsx`:** Purely client-side calculators with hardcoded sample BGMI squads (`DTU Phoenix`, `Netaji Snipers`, lines 183-187) and no persistence or API sync.
- **`apps/web/src/analytics/eventTracker.ts`:** Writes `onyx_event_log` (capped at 50 entries) to `localStorage` and forwards to `window.gtag` without checking consent.
- **`apps/web/src/App.tsx`:** Stores navigation/UI state in `onyx_active_page`, `onyx_sidebar_hidden`, `onyx_selected_org_id`, `onyx_current_avatar`.

### Game Catalog Mismatch (3 Backend Titles vs. 8 Frontend Titles)
- **Issue:** Database enum `tournament_game` (`packages/db/src/schema.ts:91`) and API validation (`apps/api/src/tournaments/validation.ts:1`) allow only `tekken7`, `fc26`, and `mortal_kombat1`.
- **Files:** `apps/web/src/tournaments/TournamentsView.tsx:421-442, 1239-1246`, `apps/web/src/leaderboard/LeaderboardView.tsx:42-52`, `apps/web/src/operations/StationBookingTab.tsx:623-630`, `apps/web/src/analyzer/ScreenshotAnalyzerView.tsx:858-865`, `apps/web/src/analyzer/gemmaAiService.ts:72, 258-285`, `apps/web/src/calculators/GameCalculatorsView.tsx:22-30`, `apps/web/src/theme/ThemeSelectorModal.tsx:174`, `apps/web/src/components/GlobalSearch.tsx:823`, `apps/web/src/profile/PlayerProfileModal.tsx:56-61` (emits `"eafc"` instead of `"fc26"`), `apps/web/src/legal/TermsOfServiceView.tsx:218` (lists Swiss System & Rocket League), `apps/web/index.html:49` (meta keywords include `Valorant`), `apps/api/src/search/helpers.ts:24-35`.
- **Impact:** Creating a tournament for Valorant/CS2/BGMI/R6/F1 fails with `400`; querying leaderboard with `?game=valorant` crashes Postgres enum casting with `500` (`apps/api/src/analytics/routes.ts:508`).
- **Fix approach:** Define a single shared game registry package (or add DB migration for the remaining titles) and drive all dropdowns, filters, validation schemas, SEO tags, and legal docs from that source.

### Venue, Branding & Copy Inconsistencies
- **Venue mismatch (`Academic Block 4` vs. `BR Auditorium` vs. `Computer Centre`):**
  - `Academic Block 4`: `apps/web/src/contact/ContactModal.tsx:921`, `apps/web/src/App.tsx:612`, `apps/web/src/operations/arenaConfigStore.ts:31-32`, `apps/web/src/components/CampusLiveTicker.tsx:20`, `apps/web/src/profile/PlayerProfileModal.tsx:48`, `apps/api/src/notifications/routes.ts:217`, `apps/api/src/services/notifications.ts:104, 128`.
  - `BR Auditorium & Sports Complex`: `apps/web/src/App.tsx:1670`, `apps/web/src/events/EventsView.tsx:256`.
  - `DTU Computer Centre`: `apps/web/src/events/EventsView.tsx:271`.
- **Internal development copy leaked to UI & source comments:** `apps/web/src/operations/OfflineOperationsView.tsx:372` displays `"Day 6 offline LAN features..."`; `packages/db/src/schema.ts:171-283` and `apps/api/src/tournaments/match-routes.ts:2` retain `Day 2` / `Day 6` comments.
- **Auth footer period wrap:** `apps/web/src/auth/AuthPage.tsx:389` places `.` immediately after an inline `<button>Privacy Policy</button>.`, allowing awkward line-wrapping of the orphan period on narrow viewports.
- **Repo root leftover:** `PATCH-README.txt` (24 lines) documents an already-applied ESM `.js` import extension patch and should be deleted or moved to `docs/`.
- **Legal policy drift:**
  - `apps/web/src/legal/PrivacyPolicyView.tsx:291` claims Resend is an email sub-processor; `apps/api/src/auth/email.ts` uses `nodemailer` Gmail SMTP only.
  - `apps/web/src/legal/PrivacyPolicyView.tsx:386, 414` promises self-service in-app account deletion wiped within 48 hours; `SettingsView.tsx:2732-2739` is a fake UI toggle.
  - `apps/web/src/legal/PrivacyPolicyView.tsx:442` documents only `onyx_theme & onyx_sidebar_hidden`, omitting `onyx_appearance` (`apps/web/index.html:14`) and 12+ other `localStorage` keys (including `onyx_event_log` and `onyx_cookie_consent`).
  - `apps/web/src/legal/TermsOfServiceView.tsx:153` and `PrivacyPolicyView.tsx:158` display `"Discord Verified"` / `"Developer Verified"` badges alongside `AuthPage.tsx:393`, even when Discord OAuth is disabled (`discordEnabled === false`).
- **Fix approach:** Centralize venue metadata in organisation settings (or DB defaults), scrub `Day N` strings from UI copy, wrap `Privacy Policy` + period inside `whitespace-nowrap` in `AuthPage.tsx:380-390`, remove `PATCH-README.txt`, and align legal docs with real backend capabilities.

### Monolith Files & Unwired Backend Endpoints
- **Oversized files hampering maintenance & code review:**
  - `apps/web/src/App.tsx` (2,898 lines)
  - `apps/web/src/settings/SettingsView.tsx` (2,795 lines)
  - `apps/web/src/design-system/components.css` (2,636 lines)
  - `apps/web/src/events/EventsView.tsx` (2,056 lines)
  - `apps/api/src/tournaments/match-routes.ts` (1,653 lines)
  - `apps/web/src/analyzer/ScreenshotAnalyzerView.tsx` (1,571 lines)
  - `apps/web/src/styles.css` (1,440 lines)
  - `apps/web/src/tournaments/TournamentsView.tsx` (1,403 lines)
  - `apps/web/src/leaderboard/LeaderboardView.tsx` (1,386 lines)
  - `apps/web/src/calculators/GameCalculatorsView.tsx` (1,363 lines)
  - `apps/web/src/matches/MatchesView.tsx` (1,360 lines)
  - `apps/api/src/tournaments/routes.ts` (1,099 lines)
  - `apps/web/src/contact/ContactModal.tsx` (1,058 lines)
- **Existing API routes never called by frontend:** `GET .../rounds` (`match-routes.ts:242`), `POST .../correct-result` (`match-routes.ts:977`), `POST .../resolve-dispute` (`match-routes.ts:1364`), `POST .../mark-ready` (`match-routes.ts:111`), `GET .../report` (`analytics/routes.ts:439`), `POST .../integrations/discord/test` (`organisations/routes.ts:547`).
- **Global DNS monkey-patch:** `packages/db/src/index.ts:9-37` patches Node `dns.lookup` using `// @ts-ignore`, `any`, and hardcoded `8.8.8.8`/`1.1.1.1` fallback for `neon.tech`/`aws` hosts. Remove this hack or isolate it strictly behind a local-dev flag so serverless/corporate DNS policies are not bypassed.
- **Dead state/keys:** `apps/web/src/App.tsx:615-616` retains unused `Teams` and `"Free Agents"` entries in `pageTitles`; `apps/web/src/App.tsx:1110-1112` and `apps/web/src/auth/permissions.ts:594` expose internal `Design Playground` to all roles including participants; `apps/web/src/components/CookieConsentBanner.tsx:8` accepts `onOpenPrivacy` prop but never renders a link calling it; `apps/web/src/components/PasswordResetSection.tsx:72` falls back to `"operator@onyxdtu.in"` if email is blank.

---

## Known Bugs

### P1 — Broken Tournament Lifecycle & API Contract Mismatches (`TournamentsView.tsx`)
- **Symptoms:** Fixture generation fails (`404`); draft tournaments cannot be opened for registration (`404`); double-elimination brackets crash to empty; waitlist promotion toast never shows; Round 1 matches get corrupted locally as `completed`.
- **Files:** `apps/web/src/tournaments/TournamentsView.tsx:220-231, 259, 368, 728, 748`, `apps/api/src/tournaments/match-routes.ts:163, 1480-1482`, `apps/api/src/tournaments/routes.ts:1094`.
- **Triggers:**
  1. Line 748 calls `POST /tournaments/:id/fixtures` — route does not exist (actual route is `POST /tournaments/:id/generate-fixtures` at `match-routes.ts:163`).
  2. Line 728 calls `POST /tournaments/:id/open-registration` — **missing** on backend.
  3. Lines 220-231 route `double_elimination` into the `else` branch calling `GET /tournaments/:id/standings`, which returns `400` (`match-routes.ts:1480-1482`); the `catch` block wipes `bracketData` and `standings`.
  4. Line 368 reads `res.promoted`, whereas `tournaments/routes.ts:1094` returns `promotedWaitlistEntry`.
  5. Line 259 listens for `onyx_tournament_match_advanced` and matches `m.id === fixtureId || m.matchNumber === 1 || round.roundNumber === 1`, marking every Round 1 match and Match #1 locally `completed` without an API call.
- **Fix:** Align endpoint URLs and response keys, implement `POST /tournaments/:id/open-registration` on backend, route `double_elimination` to bracket endpoint, and remove the `matchNumber === 1 || roundNumber === 1` wildcard match.

### P1 — Raw SQL `IN ${array}` Runtime Crashes
- **Symptoms:** `GET /:organisationId/my-teams` and `GET /:organisationId/events/:eventId/participants` fail at runtime with PostgreSQL syntax/parameter binding errors under Drizzle/`postgres-js`.
- **Files:** `apps/api/src/tournaments/routes.ts:298` (``sql`${teams.id} IN ${teamIds}` `` — despite `inArray` being imported on line 2), `apps/api/src/operations/routes.ts:243` (``sql`${tournamentRegistrations.tournamentId} IN ${tourneyIds}` ``).
- **Trigger:** Any user opening their teams or staff opening the Events / Offline Operations participant roster (`EventsView.tsx:545`, `OfflineOperationsView.tsx:146`).
- **Fix:** Replace both raw fragments with Drizzle's `inArray(teams.id, teamIds)` / `inArray(tournamentRegistrations.tournamentId, tourneyIds)` and guard empty arrays early.

### P1 — `OverviewPage` Always Displays Zero Tournaments
- **Symptoms:** Featured Tournament card, Available Tournaments KPI, and fallback Live count always evaluate empty on `OverviewPage`.
- **Files:** `apps/web/src/App.tsx:1790-1797`, `apps/api/src/tournaments/routes.ts:619`.
- **Trigger:** Loading Overview — frontend checks `Array.isArray(data)`, but the API returns `{ tournaments: [...] }`.
- **Fix:** Unwrap `data.tournaments` (and add shared API response types across `@onyx/api` and `@onyx/web`).

### P1 — QR Player Check-In Always Returns `400`
- **Symptoms:** Scanning or submitting a player tag/ID in QR check-in fails unconditionally with `"Target userId is required"`.
- **Files:** `apps/web/src/operations/OfflineOperationsView.tsx:247-250`, `apps/api/src/operations/routes.ts:187-188`.
- **Trigger:** Submitting `{ query: qrInput.trim(), method: "qr" }` to `POST /events/:eventId/check-in`, which expects `{ userId }`. Also note `operations/routes.ts:175-217` never verifies `eventId` belongs to `organisationId`.
- **Fix:** Resolve `query` to a verified participant `userId` (or accept/resolve `query` on backend) and scope the event lookup by `organisationId`.

### P1 — Double-Elimination Engine Fundamentally Broken End-to-End
- **Symptoms:** Brackets generate only 1 match per Losers Bracket (LB) round, losers never drop from Winners Bracket (WB), byes remain unverified without `completedAt`, next matches never transition to `ready`, knockouts/walkovers ignore `double_elimination`, and `correct-result` leaves downstream bracket slots stuck.
- **Files:** `apps/api/src/tournaments/fixture-engine-de.ts:218, 258-288`, `packages/db/src/schema.ts:206-227`, `apps/api/src/tournaments/progression.ts:22-122`, `apps/api/src/tournaments/match-routes.ts:724, 1067-1105, 1238`.
- **Trigger:** Generating or advancing any `double_elimination` tournament, or calling `correct-result` on a knockout match.
- **Fix:** Add `loserNextMatchId` / `loserNextMatchSlot` columns to `matches`, fix LB round match sizing, mark bye results `verified` + `completedAt`, update `isKnockout` / `walkover` guards to include `"double_elimination"`, and revert/re-propagate downstream participants on `correct-result`.

### P1 — `OBSOverlayView` Response-Shape, Field-Name & Chroma Mode Bugs
- **Symptoms:** Live OBS overlay renders blank player names/scores/round titles, and copying the Chroma URL opens transparent mode instead.
- **Files:** `apps/web/src/overlay/OBSOverlayView.tsx:55-92`, `apps/api/src/tournaments/match-routes.ts:459-466`, `apps/api/src/tournaments/scoring.ts:80-81, 132-133`, `apps/web/src/App.tsx:577-587`, `apps/web/src/broadcast/BroadcastStudioView.tsx:41`.
- **Trigger:** Opening `/overlay?...` — overlay reads `data.result`/`data.participants`/`data.round?.name` instead of `data.match.*`, reads `participant1Rounds`/`participant2Rounds` instead of `participant1Wins`/`participant2Wins`, reads `displayName` instead of `participantName`, and `App.tsx:577-587` drops the `mode=chroma` query param.
- **Fix:** Read `data.match`, align field names with `scoring.ts` and `match-routes.ts`, and forward `mode` from `URLSearchParams`.

### P1 — Silent Fake Success on Password Change & Forgot-Password Errors
- **Symptoms:** Failed password updates and unreachable SMTP requests tell users their password was updated or email was dispatched.
- **Files:** `apps/web/src/components/PasswordResetSection.tsx:118-128, 169-176`, `apps/web/src/settings/SettingsView.tsx:473-478`, `apps/web/src/App.tsx:709-711`.
- **Trigger:** Any `changePassword` response containing `"session"` or `"unauthorized"`, or any network error during `requestPasswordReset`.
- **Fix:** Remove all "preview session" success fallbacks; surface real error messages and keep form inputs intact on failure.

### P1 — `SettingsView` Profile & Org Save Corrupts / Rejects Data
- **Symptoms:** Saving empty gaming accounts or social links fails with `400`; saving gaming accounts wipes server-written Elo/win/loss metadata; saving org settings overwrites the entire `organisations.settings` JSONB blob; Discord webhook test runs from the browser instead of the backend API.
- **Files:** `apps/web/src/settings/SettingsView.tsx:496, 552-556, 603-632`, `apps/api/src/auth/routes.ts:275-285`, `apps/api/src/analytics/routes.ts:744-751`, `apps/api/src/organisations/social-links.ts:4-9`, `apps/api/src/organisations/routes.ts:129, 547`.
- **Also missing inputs:** `xboxGamertag` (`SettingsView.tsx:169, 389, 487`) and Tab 5 `logoUrl`/`primaryColor`/`secondaryColor`/social links (`lines 136-144`) have no rendered UI inputs.
- **Fix:** Omit or send `{}` instead of `null`, merge JSONB fields server-side (`playerProfiles.gamingAccounts` and `organisations.settings`), and route `handleTestWebhook` to `POST /api/organisations/:orgId/integrations/discord/test`.

### P2 — Additional Confirmed Functional Bugs
- **Hardcoded fallback org UUID (`483ccec2-efca-442f-a534-4f0bed1587b9`):** `apps/web/src/App.tsx:398`, `apps/web/src/analyzer/gemmaAiService.ts:310, 526` force membership-less users onto a hardcoded org ID, firing `403` SSE/API calls (same for Overview calling `/my-teams` & `/my-registrations` at `App.tsx:1848-1869`).
- **Legal route hash/pathname desync:** `apps/web/src/App.tsx:422-451` overwrites `window.location.hash` on `/terms` or `/privacy` and never clears `pathname` in `navigate()`, so refreshing returns users to Terms/Privacy.
- **Hardcoded status badges:** `apps/web/src/App.tsx:1403` (`"Email verified"`) and `apps/web/src/components/PasswordResetSection.tsx:465-468` (`"Verified Account"`) ignore `user.emailVerified`; `apps/web/src/App.tsx:2507` displays `"Registration Open"` on featured tournaments even when `draft`/`completed`/`cancelled`.
- **`AnalyticsView` crash on non-2xx & wrong card navigation:** `apps/web/src/analytics/AnalyticsView.tsx:80-81, 125-128` skips `res.ok` check and reads `data?.stations.available` (throws `TypeError` on `{ error }`); line 248 `"Active Events"` card navigates to Tournaments instead of Events.
- **Notification re-seeding, cross-tenant bug & triple fetch:** `apps/api/src/services/notifications.ts:74-140` re-seeds 3 fake default notifications whenever count is 0 and (lines 93-95) links membership-less users to the *first* organisation in the DB; `getUserNotifications` (lines 230-241) ignores `options.organisationId`; `apps/web/src/notifications/notificationsStore.ts:353-363` recursively calls `initNotificationStream()` on `onerror`, stacking duplicate `visibilitychange` listeners every 5s; initial mount triggers 3 duplicate fetches (`App.tsx:404`, `notificationsStore.ts:286`, `connected` handler at line 304).
- **`ScreenshotAnalyzerView` ignores failed API calls & hardcodes stats:** `apps/web/src/analyzer/ScreenshotAnalyzerView.tsx:224-232, 290-305, 493-514, 1053-1057` always sends `currentElo=1200, totalMatches=10, totalWins=7`, ignores `!res.ok` from `/analyzer/verify-match`, still writes fake ratings (`totalWins: 8`) to `localStorage` and fires bracket advance for hardcoded dummy fixture IDs (`dtu-fc26-qf1`, `dtu-val-sf1`, etc.). `handleChipClick` lacks loading/error states.
- **`gemmaAiService.ts` bugs:** Lines 510-536 build `conversationTurns` from chat history but never send it (single-turn only); line 679 double-adds Elo `delta` onto `initialData.newRating`; UI advertises `gemma-4-26b-a4b-it` (`gemmaAiService.ts:56`, `ScreenshotAnalyzerView.tsx:836, 1235`) while backend calls `process.env.GEMMA_MODEL || "gemini-1.5-flash"` (`apps/api/src/analytics/routes.ts:804`).
- **`LeaderboardView.tsx:670-695` identity override:** Replaces *any* player whose `displayName.toLowerCase().includes("sagar")` with the currently logged-in user's `localStorage` avatar and tag.
- **`MatchesView.tsx` status & state reset bugs:** Lines 213-214, 232, 238, 967 check `m.status === "pending"` / `"disputed"` (values on `match_results.status`, not `matches.status`); lines 164-176 fail to reset FC26 `extraTime`/`penaltyShootout`/penalty fields when switching matches.
- **`TeamsView.tsx:151-153` blank tab for non-managers:** Forces `effectiveTab` back to `initialTab` (`"permissions"`), rendering an empty body for non-managers.
- **`PodiumModal.tsx` dual certificate render & error/game bugs:** Lines 130-205 and 331-354 both mount on `certificateMode === true` (inline certificate behind `<CertificateModal>`); lines 57-60 ignore `res.ok`; lines 340-345 label every game other than `tekken7`/`fc26` as `"Mortal Kombat 1"`.
- **Station status vocabulary mismatch:** `packages/db/src/schema.ts:290` comment documents `occupied`, whereas `apps/api/src/analytics/routes.ts:128`, `OfflineOperationsView.tsx:29`, and `StationBookingTab.tsx:887-889` use `in_use` and `offline`; `PATCH /stations/:stationId` (`apps/api/src/operations/routes.ts:105`) performs no enum validation on `status` or `stationType`.
- **`scoring.ts` type coercion:** `apps/api/src/tournaments/scoring.ts:49-50, 101-102, 148-149, 174-175` allow `""`, `null`, and `false` to coerce via `Number(...)` to integer `0`.
- **`auth/index.ts` unsplit `WEB_URL`:** Lines 36-39 split comma-separated `WEB_URL` for `trustedOrigins`, but line 53 builds password-reset URLs with raw unsplit `webUrl`.
- **`organisations/routes.ts` bugs:** Line 273 uses case-sensitive `eq(user.email, identifier)`; lines 528-532 (`GET /events/:eventId`) omit `organisationId` scoping and leak `draft` tournaments to non-managers; lines 470-499 (`PATCH /events/:eventId`) drop `venueName`, `venueAddress`, `capacity`, `slug` and skip the 10k `rules` max-length enforced by `POST /events`.
- **`AnnouncementsBanner.tsx:116` empty-state trap:** Returns `null` when 0 announcements exist, hiding the create button from staff.
- **`StickyMobileCTA.tsx:62` dead ternary:** `handleNav(isOrganiserOrAbove ? "Tournaments" : "Tournaments")` routes both roles identically and omits Events/Matches/Players/Settings.
- **`GameCalculatorsView.tsx:364-370` no-op reset:** `Reset Defaults` silently does nothing when `tekken7`, `fc26`, or `mortal_kombat1` is selected.

---

## Security Considerations

### P0 — Cross-Org IDOR in `resolve-dispute`
- **Risk:** Any organiser/admin in Organisation A can resolve disputes and mutate match status in Organisation B by passing a victim `matchId`.
- **Files:** `apps/api/src/tournaments/match-routes.ts:1385-1414`.
- **Current mitigation:** Org-role middleware validates caller's role in the URL `:organisationId` only — queries `matchResults` and updates `matches` solely by `matchId` without checking `tournamentId` or `organisationId`.
- **Recommendations:** Join `matches → tournaments` and enforce `eq(tournaments.organisationId, organisationId)` inside a transaction before updating.

### P0 — SSRF Oracle via Discord Webhook
- **Risk:** Staff can point `settings.discordWebhookUrl` at internal/cloud metadata URLs (e.g., `http://169.254.169.254/...`); backend fetches it and returns the full upstream response body in errors (full-read SSRF oracle).
- **Files:** `apps/api/src/services/discord.ts:74-83`, `apps/api/src/organisations/routes.ts:105-130`.
- **Current mitigation:** None (`settings.discordWebhookUrl` is not even URL-validated).
- **Recommendations:** Require HTTPS, strict hostname allowlist (`discord.com`, `discordapp.com`) + `/api/webhooks/` path prefix, disable redirects, add request timeout, and strip raw response bodies from client error responses.

### P0 — HTML/XSS Injection & CSV Formula Injection in `ExportService.ts`
- **Risk:** Stored XSS when printing admin reports if any org/event/tournament/player/venue string contains HTML or `<script>`; spreadsheet formula execution (`=CMD|...`) when admins open exported CSVs in Excel.
- **Files:** `apps/web/src/reports/ExportService.ts:46-55, 86-95, 122, 150, 161, 165, 169, 182, 186, 190, 223`.
- **Current mitigation:** CSV quotes `"` are escaped, but formula-triggering prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) are not neutralized; `printOfficialAdminReport` writes raw interpolated template literals via `printWindow.document.write(html)`.
- **Recommendations:** HTML-escape every dynamic field (or render via React/DOM nodes), prefix dangerous CSV cells with `'`, and remove hardcoded personal signature info (`ExportService.ts:203-206`).

### P0 — Hardcoded Fallback Secret in `apps/api/vitest.config.ts`
- **Risk:** A hardcoded 64-character hex fallback `BETTER_AUTH_SECRET` literal is committed in source control (`apps/api/vitest.config.ts:8`), and line 5 loads `../../.env` directly. Even if intended only for tests, committing production-shaped secret literals triggers secret-scanner alerts and risks reuse.
- **Recommendations:** Generate an ephemeral random secret in test setup (`crypto.randomBytes(32).toString("hex")`) or read from CI secrets; never commit static secret literals.

### P0 — Self-Reported Elo Tampering & Unprotected Gemini AI Proxy
- **Risk:**
  1. `POST /:organisationId/analyzer/verify-match` (`apps/api/src/analytics/routes.ts:707-792`) trusts client-supplied `playerScore`, `opponentScore`, and `winnerName`, fabricates a random `opponentRating` and hardcoded `"98.7%"` confidence, and persists mutated Elo/wins/losses into `playerProfiles.gamingAccounts` with zero proof.
  2. The Gemini proxy (`apps/api/src/analytics/routes.ts:795-848`) uses `viewOrg`, letting any participant burn API quota; lacks body size limit, `imageBase64`/`mimeType`/`model` allowlist, and dedicated rate limiting; places API key in the URL query string; leaks raw upstream `errText` and `err.message`.
- **Recommendations:** Quarantine AI score verification behind referee approval (never auto-mutate DB Elo from unverified client claims), restrict AI proxy usage with strict per-user rate limits, validate payload size/MIME/model allowlist, pass API key via `x-goog-api-key` header, and sanitize errors.

### P1 — Active Dev/Test Endpoints & Fail-Open Environment Guards
- **Risk:**
  - `apps/api/src/auth/routes.ts:20` gates `/api/auth/dev/latest-link` (exposes password reset tokens!), `/dev/verify-email`, and `/dev/send-test-email` (email relay) with `NODE_ENV !== "production"` — fails open in staging/preview deployments missing `NODE_ENV=production`.
  - `apps/web/src/components/PasswordResetSection.tsx:181-192` actively fetches `/api/auth/dev/latest-link?email=...` in **all** environments and renders a clickable reset link if returned.
  - `apps/api/src/notifications/routes.ts:201-225` exposes `test-trigger` in production to any authenticated user (actively called by `notificationsStore.ts:127`).
- **Recommendations:** Flip dev routes to explicit opt-in (`ENABLE_DEV_AUTH_ROUTES === "true"` AND `!isProduction`), remove client polling from `PasswordResetSection.tsx`, and disable/admin-gate `test-trigger` in production.

### P1 — Arbitrary Match Disputes, Avatar SVG XSS & Missing Username Integrity
- **Any org member can dispute any match:** `apps/api/src/tournaments/match-routes.ts:1268-1356` applies `orgMembers` middleware without checking match participation or blocking `completed`/`verified`/`bye`/`cancelled` matches.
- **Unrestricted `data:image/` avatar upload:** `apps/api/src/auth/routes.ts:258-273` enforces no max payload size and does not block `data:image/svg+xml` (stored XSS vector if opened directly). Allow only `png`/`jpeg`/`webp` with size cap (or migrate to object storage).
- **Username format & uniqueness gap:** `apps/web/src/settings/SettingsView.tsx:417` disables save only on Tab 1 — `handleSaveProfile` itself has no min-3 check, Tab 4 (`gaming_ids`) shares it without disabling, `App.tsx:1527-1556` performs no validation, `apps/api/src/auth/routes.ts:221-237` accepts any string up to 40 chars (empty/spaces/special chars), and `packages/db/src/schema.ts:58` has **no `UNIQUE` index on `gamer_tag`** despite UI claiming `"UNIQUE USERNAME"`.
- **Client-side identity/badge spoofing & leaderboard tampering:** `apps/web/src/profile/PlayerProfileModal.tsx:35-37` grants `"President & Lead"` badge to any user whose `displayName` includes `"gulshan"` or `gamerTag` includes `"sagar"`; `apps/web/src/analyzer/gemmaAiService.ts:699-740` + `apps/web/src/leaderboard/LeaderboardView.tsx:699-728` let any user inflate displayed Elo/wins via DevTools `localStorage`.

### P1 — RBAC & Custom Permission Override Mismatches
- **Backend ignores custom permission overrides:** `apps/api/src/tournaments/routes.ts:32-33` and `apps/api/src/tournaments/match-routes.ts:46-49` use `requireOrganisationRole(...)` instead of the permission-override resolver used by `members:manage_permissions`. Frontend views receive only `userRole: string`, never `permissionContext`.
- **Referee locked out on backend:** `verify-result` (`match-routes.ts:811`) and `walkover` (`match-routes.ts:1133`) require `organisers`, returning `403` to `referee` — contradicting `apps/api/src/auth/permissions.ts:211`, `apps/web/src/auth/permissions.ts:550-552`, `match-routes.ts:788` (which notifies referees), and `App.tsx:1969, 2032, 2636`.
- **Frontend vs. backend drift:**
  - `canEditPrizePool` (`apps/web/src/auth/permissions.ts:505-508`) restricts to owner/admin while `PATCH /events/:eventId` allows `organiser`.
  - `canAccessGamingStations` (`apps/web/src/auth/permissions.ts:515-519`) blocks `participant` while backend grants `stations:view`.
  - `canAccessBroadcast`, `canManageStaff`, `canAccessCalculators` short-circuit on role name, bypassing owner overrides.
  - `OfflineOperationsView.tsx:513, 584, 594, 691` renders Add/Edit/Delete Station & Check-In controls to roles lacking write access.
  - `AnnouncementsBanner.tsx:157, 304` renders Create Alert and Delete controls to **all** roles including participants.
  - `ContactModal.tsx:57` uses `organizersStore.isUserAdminOrOwner` instead of centralized `permissions.ts`.
  - `StationBookingTab.tsx:336-339` displays `"OWNER & ADMIN EDIT CONTROLS ACTIVE"` even to `organiser`.

### P2 — Rate Limiting, CORS, Auth Defaults, PII & False Verification Claims
- **In-memory rate limiter with spoofable IP headers:** `apps/api/src/middleware/rate-limiter.ts:20` uses a per-process `Map` and unconditionally trusts `cf-connecting-ip`, `x-forwarded-for`, and `x-real-ip` — trivially bypassed and ineffective across serverless instances.
- **CORS fallback with credentials:** `apps/api/src/index.ts:55` returns `allowedOrigins[0] || "*"` for requests without an `Origin` header alongside `credentials: true`.
- **Auto-verified emails by default:** `apps/api/src/auth/index.ts:142-146` marks all newly created accounts `emailVerified: true` unless `REQUIRE_EMAIL_VERIFICATION === "true"`.
- **PII exposure & personal lock-in:** `GET /events/:eventId/participants` (`apps/api/src/operations/routes.ts:281, 316, 335`) exposes `email` addresses; `TeamsView.tsx:269` / `organisations/routes.ts:213` expose internal `userId` to all org members (contradicting `search/routes.ts:208`); personal phone `+91 93196 97392`, email `onyxplatforms.gg@gmail.com`, and name `Gulshan Sagar` are hardcoded across `App.tsx`, `organizersStore.ts`, `SettingsView.tsx`, `ExportService.ts`, `PrivacyPolicyView.tsx`, `gemmaAiService.ts`, `BroadcastStudioView.tsx`, `LeaderboardView.tsx`, `services/notifications.ts`, and `apps/web/index.html:112`; `apps/api/src/auth/email.ts:80-84, 110-114, 195-199` throws if `SMTP_USER !== "onyxplatforms.gg@gmail.com"`.
- **Notification cache cross-user leak:** `apps/web/src/notifications/notificationsStore.ts:37` uses a global non-user-scoped `onyx_notifications_cache_v2` key, exposing the previous user's notifications on shared lab PCs.
- **Cookie consent not enforced:** `apps/web/src/components/CookieConsentBanner.tsx` stores `onyx_cookie_consent`, but `apps/web/src/analytics/eventTracker.ts:24-58` logs events and forwards to `window.gtag` unconditionally without reading consent.
- **Raw error leakage:** `match-routes.ts:798-800, 965, 1121, 1257, 1353, 1440`, `analytics/routes.ts:839, 846`, and `discord.ts:82` return raw `error.message` / upstream payloads to clients.
- **False cryptographic verification claims:** `apps/web/src/certificates/CertificateModal.tsx:36-38, 218, 299, 301` generates a random `Math.random().toString(36)` ID, renders a decorative Lucide `<QrCode />` icon (not scannable), and labels it `"Cryptographically Verified"` / `"VERIFIED CREDENTIAL"`. `PodiumModal.tsx:184`, `LeaderboardView.tsx:1380` (deterministic `rating * 7919` ID), `ScreenshotAnalyzerView.tsx:1135-1136`, and `PlayerProfileModal.tsx:522` make similar unverified claims with no backend registry.
- **Unprotected `navigator.clipboard.writeText`:** `CertificateModal.tsx:186` and `PlayerProfileModal.tsx:41` omit `.catch()` and secure-context checks.

---

## Performance Bottlenecks

### Unchunked Single-Bundle Vite Build (Root Cause of >500 kB Chunk Warning)
- **Problem:** All authenticated views, modals, calculators, charts/icons, and legal pages ship in one initial JavaScript bundle (triggers Vite's default 500 kB chunk warning; exact built byte size could not be re-measured due to harness `run_command` cwd limitation).
- **Files:** `apps/web/src/App.tsx:4-63` (eager static imports of 16+ top-level views and modals with zero `React.lazy` or dynamic `import()`), `apps/web/vite.config.ts:1-9` (no `build.rollupOptions.output.manualChunks`).
- **Improvement path:** Wrap secondary views (`ScreenshotAnalyzerView`, `BroadcastStudioView`, `GameCalculatorsView`, `DesignPlayground`, `SettingsView`, `LeaderboardView`, `AnalyticsView`, `OfflineOperationsView`, `TermsOfServiceView`, `PrivacyPolicyView`, `OBSOverlayView`) in `React.lazy` + `<Suspense>`, and configure vendor `manualChunks` (`react`, `lucide-react`, `better-auth`) in `apps/web/vite.config.ts`.

### Universal `backdrop-filter: blur(24px) !important` & Excessive Compositor Layers
- **Problem:** Mobile scrolling and low-end campus laptops suffer heavy GPU fill-rate cost and frame drops.
- **Files:** `apps/web/src/design-system/components.css:2258-2275, 2291`.
- **Cause:** Attribute selectors `[class*="bg-[var(--onyx-bg-surface)]"]`, `[class*="bg-[var(--onyx-bg-elevated)]"]`, and `[class*="bg-[var(--onyx-card)]"]` force `backdrop-filter: blur(24px) saturate(190%) !important` onto every nested surface across the DOM, while `.onyx-floating-card` / `.onyx-contour-card` permanently promote elements with `will-change: transform, box-shadow`.
- **Improvement path:** Restrict glass blur to top-level shell/modal surfaces, disable blur inside deeply nested cards and on `@media (max-width: 700px)` or `prefers-reduced-transparency`, and apply `will-change` only during active hover/animation.

### N+1 Query Loops, Unindexed JSONB Search & Excessive Client Polling
- **N+1 loops:** `apps/api/src/tournaments/routes.ts:241-267, 301-323`; `apps/api/src/tournaments/match-routes.ts:330-369, 1489-1517, 1573-1638`; `apps/api/src/operations/routes.ts:271-342`; `apps/api/src/analytics/routes.ts:138-193, 458-484`; `apps/api/src/services/notifications.ts:183-225`. Replace loops with batched `inArray` queries or SQL joins.
- **Expensive search:** `apps/api/src/search/routes.ts:186-200` loads all organisation members into Node memory on every keystroke; lines 122, 129, 141 run unindexed `settings::text ILIKE`. Move filtering to indexed SQL columns / `pg_trgm`.
- **Polling & listener leaks:** `apps/web/src/announcements/AnnouncementsBanner.tsx` polls every 12s even when the browser tab is hidden (gate with `document.visibilityState`); `notificationsStore.ts:353-363` leaks `visibilitychange` listeners on SSE reconnect loops and fires 3 fetches on mount.

---

## Fragile Areas

### Mobile Portrait Layout, Topbar Overflow & Inconsistent Breakpoints
- **Files:** `apps/web/src/design-system/components.css:745-755, 1283, 1423, 2328, 2354, 2415-2430, 2624`, `apps/web/src/styles.css:464, 1232`, `apps/web/src/components/StickyMobileCTA.tsx`.
- **Why fragile:**
  - `.onyx-topbar-search` sets `width: 400px; max-width: 45vw;` (`components.css:753-754`) and has **no mobile override** inside `@media (max-width: 700px)` (`lines 2415-2424`), squeezing hamburger, back button, breadcrumbs, search bar, status dot, theme, bell, and avatar into one 320px-390px row.
  - Breakpoints are inconsistent across `1000px`, `900px`, `840px`, `768px`, `700px`, `640px`, `480px` (mixing custom CSS with Tailwind `sm`/`md`/`lg`).
  - `components.css:2426` adds `padding-bottom: 84px` to `.onyx-page-content` for the fixed `StickyMobileCTA` bar, but legacy `styles.css:464, 1232` `.page-content` does not.
  - `StickyMobileCTA.tsx` renders only 4 destinations (`Home`, `Brackets`, `Ranks`, `Analyzer`), omitting Events, Matches, Players, Gaming Stations, and Settings; its center `+` button has a dead ternary (line 62).
- **Safe modification:** Standardize on Tailwind breakpoints (`640px`/`768px`/`1024px`), collapse `.onyx-topbar-search` into a search icon button at `<768px`, unify bottom padding to include `env(safe-area-inset-bottom)`, and remove legacy `.sidebar`/`.topbar`/`.page-content` rules once views migrate.

### Modal, Keyboard & Focus Accessibility Gaps
- **Missing `role="dialog"`, `aria-modal="true"`, and `Escape` close:** `EventsView.tsx:1361, 1503, 1605, 1722, 2003`; `TournamentsView.tsx:1178`; `MatchesView.tsx:907`; `OfflineOperationsView.tsx:847`; `StationBookingTab.tsx:580, 677, 814`; `SettingsView.tsx:2675`; `ContactModal.tsx:161`; `AnnouncementsBanner.tsx:178`; `LeaderboardView.tsx:1243`; `ScreenshotAnalyzerView.tsx:1508`; `PodiumModal.tsx:87-94`.
- **Has `role="dialog"` but no `Escape` handler:** `App.tsx:341-348` (`Escape` closes popovers only, not `modal`/`themeModalOpen`/`contactModalOpen`/`publicProfileTarget`), `FreeAgentsView.tsx:419`, `PickemChallengeModal.tsx:179`, `TeamsView.tsx:753, 830, 920`, `PlayerProfileModal.tsx:73-74`, `ThemeSelectorModal.tsx:38-40`, `CertificateModal.tsx:204`.
- **Non-keyboard-accessible clickable `<div>` elements:** `App.tsx:772, 2103+, 2792`; `MatchesView.tsx:688, 756`; `TournamentsView.tsx:878`; `TeamsView.tsx:468, 572`; `AnalyticsView.tsx:248, 292, 318`; `ScreenshotAnalyzerView.tsx:716` (also missing drag-and-drop handlers); `GlobalSearch.tsx:623`; `CampusLiveTicker.tsx:113-116`; `LeaderboardView.tsx:905, 971, 1040`; `PodiumModal.tsx:212, 241, 269`.
- **Missing `aria-label` / unreachable icon controls:** `TournamentsView.tsx:1189`, `OfflineOperationsView.tsx:855`, `StationBookingTab.tsx:593, 690, 826-834`, `EventsView.tsx:1764`, `SettingsView.tsx:2703`, `AnnouncementsBanner.tsx:186`, `NotificationDrawer.tsx:209`, `LeaderboardView.tsx:1254-1259`, `ScreenshotAnalyzerView.tsx:1523-1528`, `PodiumModal.tsx:110-115`; password visibility toggles in `PasswordResetSection.tsx:317, 349, 386` set `tabIndex={-1}` without `aria-label`.
- **Missing `:focus-visible` styling & focus trapping:** `components.css` defines no `:focus-visible` outlines on buttons/tabs/nav items, and `.onyx-search-results button` explicitly sets `outline: none !important` (`components.css:1991`). None of the modals trap focus or restore focus to the trigger.

### Light Mode Breakage & CSS Fragmentation
- **Hardcoded dark-mode colors/backgrounds breaking Light Mode:** `ContactModal.tsx` (throughout, e.g., lines 917-950), `SettingsView.tsx:2467-2754` (Legal & Delete modal), `AnnouncementsBanner.tsx:178-318`, `CookieConsentBanner.tsx:72-164`, `StickyMobileCTA.tsx:25-39`, `PlayerProfileModal.tsx:81-88`, `ThemeSelectorModal.tsx:73-78, 92-94, 151-156, 217-225`, `CertificateModal.tsx:208-339`, `ScreenshotAnalyzerView.tsx:1508-1517`.
- **Dual class systems:** Legacy `.modal-backdrop`/`.app-modal`/`.primary-button`/`.secondary-button`/`.icon-button` coexist with `.onyx-modal-backdrop`/`.onyx-modal-panel`/`.onyx-btn-*`/`.onyx-icon-btn` across `CertificateModal.tsx`, `PodiumModal.tsx`, `ThemeSelectorModal.tsx`, `styles.css`, and `design-system/components.css`.

### Schema Referential Integrity & JSONB Overwrites
- **Files:** `packages/db/src/schema.ts:58, 206-227`, `apps/api/src/auth/routes.ts:275-285`, `apps/api/src/organisations/routes.ts:129`.
- **Why fragile:** `gamer_tag` lacks a `UNIQUE` index; bare `text` `userId` columns omit foreign keys to `user.id`; `matches.nextMatchId` and `stations.currentMatchId` lack FKs; blind JSONB replacement on `organisations.settings` and `playerProfiles.gamingAccounts` silently destroys concurrent or server-owned fields.

---

## Scaling Limits

- **In-memory rate limiting:** `apps/api/src/middleware/rate-limiter.ts:20` resets on every cold start and does not share counters across horizontal/serverless instances. Move to Redis / Upstash / edge WAF rate limiting.
- **In-memory SSE notification hub:** `apps/api/src/services/notifications.ts:31-70` stores active SSE streams in a local `Map`, which cannot broadcast across instances and risks Vercel function execution timeouts (`apps/api/src/notifications/routes.ts:193-195`). Move to managed pub/sub (e.g., Upstash/Ably/Pusher) or adaptive polling.
- **Unbounded in-memory member search & full JSONB scans:** `apps/api/src/search/routes.ts:122, 129, 141, 186-200` degrades linearly as org membership and settings grow.
- **Client-side telemetry cap:** `apps/web/src/analytics/eventTracker.ts` retains only 50 events locally in `onyx_event_log` with no server ingestion pipeline.

---

## Dependencies at Risk

- **`drizzle-orm@^0.45.2` vs `drizzle-kit@^0.30.4`:** Tracked in `apps/api/package.json:18` and `packages/db/package.json:21, 27`; verify migration compatibility carefully before upgrading either package (major pre-1.0 minor churn).
- **`nodemailer@^10.4.0` vs `@types/nodemailer@^8.0.2`:** Major-version mismatch between runtime and TypeScript definitions in `apps/api/package.json:20, 24`.
- **`dotenv@^18.0.9` in `packages/db/package.json:26`:** Confirm exact compatibility with `drizzle-kit` / Node `--env-file` usage (`apps/api/package.json:7, 11-12`).
- **`better-auth@^1.6.0` (web & api):** Keep `@onyx/web` (`apps/web/package.json:18`) and `@onyx/api` (`apps/api/package.json:17`) strictly pinned in lockstep; note `apps/web/src/auth/auth-client.ts:3` defaults to `http://localhost:8787` if `VITE_API_URL` is unset.
- **Ecosystem bleeding-edge pins:** `react@^19.0.0`, `tailwindcss@^4.0.15`, `@tailwindcss/vite@^4.0.15`, `vite@^6.2.0` (`apps/web/package.json:13-26`). Pin lockfile upgrades intentionally and test Tailwind v4 + CSS `!important` specificity interactions.
- **Neon/AWS DNS workaround:** `packages/db/src/index.ts:9-37` patches Node `dns.lookup` — brittle against Node runtime upgrades and serverless runtimes.

---

## Missing Critical Features

- **Newly signed-up non-member onboarding:** `apps/api/src/auth/index.ts:138-170` creates `playerProfiles` on signup but never creates an `organisation_memberships` row, while `orgMembers` middleware (`apps/api/src/tournaments/routes.ts:32`, `apps/api/src/tournaments/match-routes.ts:46`) blocks non-members from tournaments, teams, and registrations (`403`), forcing the broken hardcoded fallback org UUID in `App.tsx:398`.
- **Tournament CRUD, `open-registration` & in-page `/register` flow:** Missing `GET/PATCH/DELETE /:organisationId/tournaments/:tournamentId`, missing `POST .../open-registration`, missing registration flow inside `TournamentsView.tsx` (only accessible inside `EventsView.tsx:560-580`), and missing team `PATCH`/`DELETE`/captaincy-transfer APIs.
- **Real DPDP/GDPR Account Deletion & Erasure Backend:** No API endpoint deletes/pseudonymizes users or revokes tokens despite legal claims in `PrivacyPolicyView.tsx:386, 414` and fake confirmation UI in `SettingsView.tsx:2732-2739`.
- **Cryptographic Certificate Registry & Public Verification:** No database table, signing key, real QR generator, or `GET /certificates/:id` verification endpoint exists behind `CertificateModal.tsx`, `PodiumModal.tsx`, or `LeaderboardView.tsx`.
- **Server-Backed Community & Operations Modules:** Station scrim bookings, arena rig config, free agents board, pick'em predictions, contact inquiries, and OBS WebSocket studio have no database schema or API routes.
- **Multimodal Anti-Cheat Match Proof Pipeline:** No object storage for screenshots, no server-side Gemini Vision verification enforcing Elo integrity, and no referee approval queue linking AI Analyzer claims to `match_results`.
- **Dedicated Username Check & Enforcement:** No `UNIQUE` constraint or server-side regex validation (`^[a-zA-Z0-9_]{3,24}$`) for `gamer_tag`.

---

## Test Coverage Gaps

- **Root test script skips 2 of 3 workspaces:** `package.json:10` sets `"test": "pnpm --filter @onyx/api test"`, silently skipping `@onyx/web` (`apps/web/package.json:10`) and `@onyx/db` (`packages/db/package.json:18`) despite Vitest being installed in both.
- **No DOM/React test environment:** `apps/web/vite.config.ts:8` sets `test: { environment: "node" }` with no `jsdom`/`happy-dom` or React Testing Library dependencies.

| Untested Area | Files | Risk | Priority |
|---------------|-------|------|----------|
| Cross-org IDOR (`resolve-dispute`), webhook SSRF, AI proxy auth & rate limits | `apps/api/src/tournaments/match-routes.ts`, `apps/api/src/services/discord.ts`, `apps/api/src/analytics/routes.ts` | Tenant data breach, internal network probing, quota drain | **High** |
| Raw SQL queries against real PostgreSQL (`my-teams`, `events/:eventId/participants`) | `apps/api/src/tournaments/routes.ts:298`, `apps/api/src/operations/routes.ts:243` | Complete runtime crashes masked by mocks | **High** |
| Double-elimination fixture generation, loser drops, walkovers & `correct-result` | `apps/api/src/tournaments/fixture-engine-de.ts`, `progression.ts`, `match-routes.ts` | Permanently stuck brackets and corrupted podiums | **High** |
| Frontend ↔ API response-shape contract tests (`TournamentsView`, `OverviewPage`, `OBSOverlayView`, `OfflineOperationsView`) | `apps/web/src/tournaments/TournamentsView.tsx`, `App.tsx`, `OBSOverlayView.tsx`, `OfflineOperationsView.tsx` | Silent empty states, `404`s, `400`s, blank overlays | **High** |
| Auth/profile/password flows & error propagation (no fake preview success) | `apps/web/src/settings/SettingsView.tsx`, `PasswordResetSection.tsx`, `apps/api/src/auth/routes.ts` | Users locked out or believing password/deletion succeeded | **High** |
| `ExportService` HTML escaping & CSV formula neutralization | `apps/web/src/reports/ExportService.ts` | Stored XSS & Excel formula injection | **Medium** |
| RBAC custom permission overrides & referee verification/walkover matrix | `apps/api/src/auth/permissions.ts`, `apps/web/src/auth/permissions.ts`, `match-routes.ts` | Referees blocked (`403`) or participants shown admin controls | **Medium** |
| Scoring coercion (`""`, `null`, `false`) & `gamer_tag` uniqueness/format | `apps/api/src/tournaments/scoring.ts`, `packages/db/src/schema.ts:58` | Invalid `0` scores & duplicate usernames | **Medium** |
| Mobile portrait viewport (`320px`-`390px`), Light Mode contrast & modal keyboard/Escape/focus a11y | `apps/web/src/design-system/components.css`, `StickyMobileCTA.tsx`, all modals | Broken mobile header & unusable keyboard/light-mode UX | **Medium** |
| Notification scoping, reconnect leak & consent gating in `eventTracker.ts` | `apps/web/src/notifications/notificationsStore.ts`, `apps/api/src/services/notifications.ts`, `eventTracker.ts` | Memory leaks, cross-user cache leaks, privacy non-compliance | **Low** |

---

*Concerns audit: 2026-12-26*
