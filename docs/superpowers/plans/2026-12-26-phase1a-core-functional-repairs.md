# Phase 1A — Core Functional Repairs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore end-to-end working functionality across **Events → Tournaments → Registrations → Matches**, eliminate runtime SQL crashes and fake-success UI stubs, fix RBAC/referee gating and QR/OBS/Overview contracts, and close carried Trade-Off #2 — with **zero database schema migrations**.

**Architecture:** All repairs happen inside existing API routers (`apps/api/src/`) and React feature views (`apps/web/src/`). Double-elimination schema changes (`loser_next_match_id` / `loser_next_match_slot`) and `gamer_tag` `UNIQUE` indexing are intentionally deferred to **Phase 1B** (Tier-2 migration plan) so Phase 1A ships fast, cleanly, and reversibly. Pure validators and request/response contract helpers are tested directly with Vitest before production edits.

**Tech Stack:** TypeScript 5.8+, React 19, Vite 6.4, Hono 4.7, Drizzle ORM 0.45, Vitest 3.2 (`@onyx/api` and `@onyx/web`), pnpm 10.4.1.

**Spec:** `ONYX_MASTER_PROJECT_DOCUMENTATION.md` (Section 0.3, 0.4, 0.6 — Phase 1) and `.planning/codebase/CONCERNS.md` (P1 bugs, RBAC drift, fake-success stubs).

## Global Constraints

- Active repository root: `e:/ONYX DTU Web App Automation/ONYX-DTU` (explicit `.js` extensions on all relative imports inside `apps/api`).
- Execute on a dedicated branch (`git switch -c phase1a-core-repairs` off `main @ 4a455a2`), never directly on `main`.
- **Zero DB schema changes / migrations** in Phase 1A (deferred to Phase 1B).
- **Preserve multi-tenancy:** auto-joining a newly signed-up user to a default organisation must read `process.env.DEFAULT_ORGANISATION_ID` or fall back only when exactly **one** active organisation exists (never hardcode a UUID in client or server code).
- Remove silent fake-success / preview-mode fallbacks on real mutations (password changes, email resets, DPDP account deletion, webhook tests).
- Resolve **Carried Trade-Off #2** (remove `/api/auth/dev/latest-link` polling in `PasswordResetSection.tsx` and `test-trigger` call in `notificationsStore.ts`).
- Do not break Phase 0 security fixes (`b7765a4`..`38a3f4a`).
- Run `pnpm typecheck`, `pnpm build`, `@onyx/api` + `@onyx/web` Vitest suites, **CodeRabbit CLI review**, and live local browser check (`http://localhost:5173` + `http://localhost:8787`) before merging.

## Review Focus

- Empty `teamIds` / `tourneyIds` arrays passed to `my-teams` or `events/:eventId/participants`, plus non-manager roles calling `events/:eventId/participants` → must return empty array without SQL error and strip `email` PII for non-management callers (Task 1).
- Brand-new user signing up when `DEFAULT_ORGANISATION_ID` is unset and multiple active orgs exist → must **not** force-assign an arbitrary org UUID or fire `403` SSE/API calls on the hardcoded UUID; must show a clean empty/onboarding state (Task 2).
- `POST .../register` called from `TournamentsView` on a `draft` tournament vs `registration_open` tournament (individual & team) and `cancel` returning `promotedWaitlistEntry` → UI must handle `409`, display waitlist badge on `202`, and announce promoted waitlist entries accurately (Tasks 3 & 4).
- Switching rapidly between tournaments in `MatchesView` where Tournament A's slower fetch resolves after Tournament B's → stale response must be ignored (`AbortController`/sequence counter) so KPI counts never show `0` or the wrong tournament (Task 5).
- `SettingsView` saving blank optional gaming accounts or social links when server-managed keys (e.g. `eloRating`, `securitySettings`) already exist in JSONB → must accept empty/omitted fields without `400` and preserve existing server-managed keys via shallow merge (Task 8).

---

### Task 1: Fix Raw SQL `IN ${array}` Crashes & PII Leak

**Files:**
- Modify: `apps/api/src/tournaments/routes.ts` (`GET /:organisationId/my-teams`, line 298)
- Modify: `apps/api/src/operations/routes.ts` (`GET /:organisationId/events/:eventId/participants`, line 243 + email field)
- Create: `apps/api/src/operations/participants-sql.test.ts`

**Interfaces:**
- Produces: Pure helper `stripParticipantEmailForRole(row, role)` (or `canViewParticipantEmail(role)` returning `true` for `owner | admin | organiser`); both routes use Drizzle `inArray(...)` with early empty-array return.

- [ ] **Step 1: Write failing tests** verifying:
  - `my-teams` and `events/:eventId/participants` no longer contain raw `sql\`... IN ${...}\`` fragments (source guard + handler test with mocked DB checking `inArray`).
  - `canViewParticipantEmail("owner" | "admin" | "organiser")` is `true`, and `false` for `"referee" | "volunteer" | "participant"`.
- [ ] **Step 2: Run test to verify RED.**
- [ ] **Step 3: Replace raw SQL with `inArray(teams.id, teamIds)` and `inArray(tournamentRegistrations.tournamentId, tourneyIds)`**, guard empty arrays, and omit `email` when caller lacks management role (`owner`/`admin`/`organiser`).
- [ ] **Step 4: Run tests + `pnpm --filter @onyx/api typecheck` (GREEN).**
- [ ] **Step 5: Commit** `fix(api): replace raw SQL IN fragments with inArray and restrict participant email PII`.

---

### Task 2: New-User Org Onboarding & Remove Hardcoded Org UUID

**Files:**
- Modify: `apps/api/src/auth/index.ts` (`databaseHooks.user.create.after`)
- Modify: `apps/api/src/services/notifications.ts` (stop attaching membership-less users to arbitrary first DB org)
- Modify: `apps/web/src/App.tsx` (line 398 hardcoded UUID fallback + guard API/SSE effects when `currentOrgId` is empty)
- Modify: `apps/web/src/analyzer/gemmaAiService.ts` (remove hardcoded org UUID lines 310, 526)
- Create: `apps/api/src/auth/org-onboarding.test.ts`

**Interfaces:**
- Produces: `export function selectDefaultOrganisationId(activeOrgs: { id: string }[], configuredDefaultId?: string): string | null` — returns `configuredDefaultId` if present in `activeOrgs`, else `activeOrgs[0].id` **only when `activeOrgs.length === 1`**, else `null`.

- [ ] **Step 1: Write failing tests** for `selectDefaultOrganisationId` (configured match, configured mismatch, single active org, multiple active orgs without config → `null`, zero orgs → `null`), plus assert no hardcoded `"483ccec2-efca-442f-a534-4f0bed1587b9"` exists in `apps/web/src/`.
- [ ] **Step 2: Run tests to verify RED.**
- [ ] **Step 3: Implement `selectDefaultOrganisationId`**, insert `organisationMemberships` (`role: "participant"`) on signup with `onConflictDoNothing` when non-null, update `notifications.ts`, remove hardcoded org UUID fallbacks in `App.tsx` & `gemmaAiService.ts` (skipping org-scoped fetches/SSE when `currentOrgId` is empty and showing a clean "No organisation assigned yet — ask an organiser to add you" state).
- [ ] **Step 4: Run tests + `pnpm typecheck` (GREEN).**
- [ ] **Step 5: Commit** `fix(auth): onboard new users cleanly and remove hardcoded org UUID fallback`.

---

### Task 3: Add Missing Tournament CRUD / `open-registration` Routes & Unify RBAC

**Files:**
- Modify: `apps/api/src/tournaments/routes.ts`
- Modify: `apps/api/src/tournaments/match-routes.ts` (switch bare `requireOrganisationRole` to permission-override-aware guards; allow `referee` on `verify-result` and `walkover`!)
- Create: `apps/api/src/tournaments/lifecycle-routes.test.ts`

**Interfaces:**
- Produces:
  - `GET /:organisationId/tournaments/:tournamentId` (org-scoped, drafts hidden from non-staff)
  - `PATCH /:organisationId/tournaments/:tournamentId` (requires `tournaments:update`; validates name/capacity/team size/dates; locks format/game/entryType once registrations or fixtures exist)
  - `DELETE /:organisationId/tournaments/:tournamentId` (requires `tournaments:delete_draft`; draft-only `409` otherwise)
  - `POST /:organisationId/tournaments/:tournamentId/open-registration` (requires `tournaments:update`; transitions `draft` or `registration_closed` → `registration_open`)
  - Aligns `verify-result` & `walkover` guards to allow `referee` (permission `matches:verify_result` / `matches:record_walkover` or `MATCH_STAFF_ROLES` matching `apps/api/src/auth/permissions.ts`).

- [ ] **Step 1: Write failing tests** covering `open-registration` transitions (`draft`→`registration_open`, `registration_closed`→`registration_open`, rejects `completed`/`in_progress` with `409`), `DELETE` draft-only check, and `referee` permission check on `verify-result`/`walkover`.
- [ ] **Step 2: Run tests to verify RED.**
- [ ] **Step 3: Implement the 4 tournament routes and update RBAC middleware** in `tournaments/routes.ts` & `match-routes.ts`.
- [ ] **Step 4: Run `@onyx/api` tests + typecheck (GREEN).**
- [ ] **Step 5: Commit** `feat(api): add tournament CRUD, open-registration, and align RBAC overrides`.

---

### Task 4: Fix `TournamentsView` Contracts, Add In-Page Registration & Roster, and Fix `PodiumModal`

**Files:**
- Modify: `apps/web/src/tournaments/TournamentsView.tsx`
- Modify: `apps/web/src/tournaments/PodiumModal.tsx`
- Create: `apps/web/src/tournaments/TournamentsView.test.ts`

**Interfaces:**
- Consumes: Task 3 endpoints (`open-registration`, `generate-fixtures`, `GET`/`PATCH`/`DELETE` tournament, `GET .../registrations`) and existing `POST .../register` / `GET /my-teams`.
- Fixes:
  - `handleAction("fixtures")` → `handleAction("generate-fixtures")`
  - `double_elimination` fetches `/bracket` (not `/standings`)
  - Reads `res.promotedWaitlistEntry` instead of `res.promoted`
  - Removes wildcard `m.matchNumber === 1 || round.roundNumber === 1` local mutation inside `onyx_tournament_match_advanced` listener
  - Adds **in-page `"Register Myself"` / `"Register Team"` button & modal** right inside `TournamentsView.tsx` (individual & team entry types, showing confirmed/waitlisted status clearly, plus `"Already Registered"` state from `myRegistrations`!)
  - Adds organiser **Registrants & Waitlist roster** panel/modal wired to `GET /tournaments/:id/registrations`, **Edit** & **Delete Draft** actions, and `Open Registration` button wired to Task 3
  - Fixes `reg.game` hero SVG filename mapping (`r6_siege`→`r6siege`, `f1_25`→`f125`, `mortal_kombat1`→`mk1`)
  - Fixes `PodiumModal.tsx`: eliminates dual certificate mount, checks `res.ok`, maps game names accurately instead of defaulting unknowns to `"Mortal Kombat 1"`.

- [ ] **Step 1: Write failing contract tests** in `apps/web/src/tournaments/TournamentsView.test.ts` asserting `generate-fixtures` (not `"fixtures"`), `promotedWaitlistEntry`, `/register` call present, no Round 1 wildcard mutation, and accurate game asset mapping helper.
- [ ] **Step 2: Run tests to verify RED.**
- [ ] **Step 3: Apply surgical edits to `TournamentsView.tsx` and `PodiumModal.tsx`.**
- [ ] **Step 4: Run `@onyx/web` tests + typecheck (GREEN).**
- [ ] **Step 5: Commit** `fix(web): repair tournament lifecycle contracts and add in-page registration`.

---

### Task 5: Fix `MatchesView`, Strict `scoring.ts`, and `dispute` Guard

**Files:**
- Modify: `apps/api/src/tournaments/scoring.ts` (reject `""`, `null`, `false`, `NaN`, non-integers)
- Modify: `apps/api/src/tournaments/match-routes.ts` (`POST .../dispute`: restrict to match participants or match staff, block `bye`/`cancelled` matches)
- Modify: `apps/web/src/matches/MatchesView.tsx` (`AbortController` / request sequence counter, `result?.status` for `pending`/`disputed`, reset FC26 `extraTime`/penalty fields on match switch, wire `correct-result` & `resolve-dispute` UI controls)
- Modify: `apps/api/src/tournaments/scoring.test.ts`

- [ ] **Step 1: Add failing tests** in `scoring.test.ts` proving `""`, `null`, `false`, and `" "` are rejected instead of coerced to `0`, plus source/unit check for `MatchesView` `result?.status`, `correct-result`, and `resolve-dispute` wiring.
- [ ] **Step 2: Run tests to verify RED.**
- [ ] **Step 3: Implement strict numeric validation in `scoring.ts`, scope/state guard in `dispute`, and `MatchesView.tsx` fixes.**
- [ ] **Step 4: Run tests + `pnpm typecheck` (GREEN).**
- [ ] **Step 5: Commit** `fix(matches): tighten scoring/dispute validation and wire resolve/correct UI`.

---

### Task 6: Fix `Events`, `OverviewPage`, Shell Click-Outside, `GlobalSearch`, `TeamsView` & `AnnouncementsBanner`

**Files:**
- Modify: `apps/api/src/organisations/routes.ts` (`GET /events/:eventId` org-scoping + hide draft tournaments from non-management; `PATCH /events/:eventId` add `venueName`, `venueAddress`, `capacity`, `slug` + 10k `rules` cap; case-insensitive email lookup on `POST /members`)
- Modify: `apps/web/src/events/EventsView.tsx` (remove shared bleed key `onyx_prizepool_active`)
- Modify: `apps/web/src/App.tsx` (`OverviewPage` unwrap `data.tournaments`; `"Create Tournament"` CTAs route to `"Tournaments"` instead of `onCreateEvent`; Upcoming Events click opens target event; featured tournament real status; real `emailVerified`; fix `notificationsRef` & `mobileSearchRef` click-outside wrapping popovers; pass `effectiveRole` to `ContactModal`; clear `onyx_selected_org_id`/`onyx_current_avatar` on sign-out; remove dead `modal === "event"`, duplicate `pageTitles`, and profile modal password-change swallow!)
- Modify: `apps/web/src/components/GlobalSearch.tsx` (fix duplicate `p-undefined` keys & simultaneous highlight when `userId` is omitted for participants; clear stale results on fetch error)
- Modify: `apps/web/src/teams/TeamsView.tsx` (fix blank `"permissions"` tab fallback for non-managers)
- Modify: `apps/web/src/announcements/AnnouncementsBanner.tsx` (render staff Create button even with 0 announcements; hide Create/Delete from non-staff; skip polling when `document.hidden`)
- Create: `apps/web/src/overview-contracts.test.ts`

- [ ] **Step 1: Write failing tests** checking `OverviewPage` unwraps `data.tournaments`, `TeamsView` falls back to `"players"` for non-managers, `AnnouncementsBanner` gates Create/Delete by role, `ContactModal` receives `effectiveRole`, and `GlobalSearch` uses safe unique fallback keys when `userId` is absent.
- [ ] **Step 2: Run tests to verify RED.**
- [ ] **Step 3: Apply edits across the files above.**
- [ ] **Step 4: Run tests + `pnpm typecheck` (GREEN).**
- [ ] **Step 5: Commit** `fix(core): repair Overview, Events, shell popovers, GlobalSearch, Teams tab, and Announcements`.

---

### Task 7: Repair QR Check-In & `OBSOverlayView` Contracts

**Files:**
- Modify: `apps/api/src/operations/routes.ts` (verify `eventId` belongs to `organisationId` in `POST /events/:eventId/check-in`; accept `{ query }` resolving participant `userId`/gamerTag/email in that event; validate `status`/`stationType` enums on `PATCH /stations/:stationId`)
- Modify: `apps/web/src/overlay/OBSOverlayView.tsx` (unwrap `data.match`, read `participant1Wins`/`participant2Wins` and `participantName`)
- Modify: `apps/web/src/App.tsx` (forward `mode` from `URLSearchParams` to `OBSOverlayView` lines 577–587)
- Create: `apps/api/src/operations/checkin-validation.test.ts`

- [ ] **Step 1: Write failing tests** for station status/type validation (`in_use`, `available`, `maintenance`, `offline` allowed; arbitrary strings rejected `400`) and `OBSOverlayView` helper parsing `{ match: { participants, result: { scoreData: { participant1Wins, participant2Wins } } } }`.
- [ ] **Step 2: Run tests to verify RED.**
- [ ] **Step 3: Apply fixes in `operations/routes.ts`, `OBSOverlayView.tsx`, and `App.tsx`.**
- [ ] **Step 4: Run tests + `pnpm typecheck` (GREEN).**
- [ ] **Step 5: Commit** `fix(ops): repair QR check-in scoping, station enum checks, and OBS overlay contract`.

---

### Task 8: Honesty & JSONB Fixes (`PasswordReset`, `Settings`, `Notifications`, `Analytics`) — Closes Trade-Off #2

**Files:**
- Modify: `apps/web/src/components/PasswordResetSection.tsx` (remove preview-mode fake success fallbacks AND remove `/api/auth/dev/latest-link` polling; require non-empty `currentPassword`!)
- Modify: `apps/web/src/notifications/notificationsStore.ts` (remove `POST /api/notifications/test-trigger` call, scope cache key by `userId`, prevent `"unread"` filter from overwriting full cache, prevent recursive SSE `onerror` listener stacking)
- Modify: `apps/api/src/services/notifications.ts` (stop re-seeding 3 fake notifications when count is 0; honor `options.organisationId` in `getUserNotifications`)
- Modify: `apps/api/src/auth/routes.ts` (shallow-merge `playerProfiles.gamingAccounts` on `PATCH /api/me/profile`; validate `gamerTag` regex `^[a-zA-Z0-9_]{3,24}$` when non-null)
- Modify: `apps/api/src/organisations/routes.ts` (shallow-merge `organisations.settings` on `PATCH /:organisationId`)
- Modify: `apps/web/src/settings/SettingsView.tsx` (remove silent password-change swallow, omit/`{}` instead of `null` on empty gaming IDs/socials, route `handleTestWebhook` to `POST /api/organisations/:organisationId/integrations/discord/test`, fix `usernameValid` regex check, render missing `xboxGamertag` + `logoUrl`/color/social/`newSponsorUrl` inputs, make DPDP deletion button honestly explain manual support request rather than faking `"email dispatched"`)
- Modify: `apps/web/src/analytics/AnalyticsView.tsx` (check `res.ok`, guard `data?.stations?.available`, route `"Active Events"` card to `"Events"`)
- Create: `apps/web/src/settings/honesty.test.ts`

- [ ] **Step 1: Write failing tests** asserting: no `preview session` fake success in `PasswordResetSection.tsx`, no `/api/auth/dev/latest-link` fetch, no `/api/notifications/test-trigger` call in `notificationsStore.ts`, `SettingsView` uses regex for `usernameValid`, and `handleTestWebhook` routes through `/integrations/discord/test`.
- [ ] **Step 2: Run tests to verify RED.**
- [ ] **Step 3: Apply edits across the files above.**
- [ ] **Step 4: Run tests + `pnpm typecheck` (GREEN).**
- [ ] **Step 5: Commit** `fix(settings): remove fake success stubs, merge JSONB safely, and close Trade-Off #2`.

---

### Task 9: Unify Root Tests, CodeRabbit CLI Review, Live Browser Check & Docs Sync

**Files:**
- Modify: `package.json` (`"test": "pnpm --filter @onyx/api test && pnpm --filter @onyx/web test"`)
- Modify: `ONYX_MASTER_PROJECT_DOCUMENTATION.md` (update Section 0.3, 0.4, 0.6 — mark Phase 1A resolved & Trade-Off #2 resolved; keep Phase 1B Double-Elim migration + Trade-Off #1 AI referee queue clearly queued!)

- [ ] **Step 1: Update root `package.json` `"test"` script** (check if `packages/db` has any `*.test.ts` files first; include `@onyx/db` if present).
- [ ] **Step 2: Run full suite & builds**
  - Run: `pnpm test && pnpm typecheck && pnpm build`
  - Expected: exit `0` across all workspaces.
- [ ] **Step 3: Run CodeRabbit CLI review**
  - Run: `"C:\Users\gulsh\AppData\Local\Programs\coderabbit\coderabbit.exe" review --agent --base-commit 4a455a2`
  - Fix any Critical/Major findings via RED → GREEN in ONE pass.
- [ ] **Step 4: Live local verification**
  - Restart `pnpm dev` (`:5173` + `:8787`), verify `/health/db` `200`, and test **Overview → Events → Tournament → In-page Register/Waitlist → Matches → QR Check-in → OBS Overlay → Settings** in the browser (`0` console errors, `0` 4xx/5xx).
- [ ] **Step 5: Update `ONYX_MASTER_PROJECT_DOCUMENTATION.md` & commit**
  - `git add package.json ONYX_MASTER_PROJECT_DOCUMENTATION.md`
  - `git commit -m "chore(phase1a): run web tests in root script and sync master docs"`
