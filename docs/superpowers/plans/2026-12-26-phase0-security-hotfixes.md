# Phase 0 — Security Hotfixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close all five P0 security vulnerabilities and fail-open dev/test endpoints in `ONYX-DTU` without altering existing database schemas or breaking legitimate user flows.

**Architecture:** All fixes are tightly scoped, defense-in-depth patches across existing modules (`apps/api/src/tournaments/match-routes.ts`, `apps/api/src/services/discord.ts`, `apps/api/src/organisations/routes.ts`, `apps/api/src/analytics/routes.ts`, `apps/api/src/auth/routes.ts`, `apps/api/src/notifications/routes.ts`, `apps/api/vitest.config.ts`, and `apps/web/src/reports/ExportService.ts`). Every backend route enforces explicit tenant scoping, strict input validation, sanitized error responses, and fail-closed env gates; pure validation/sanitization helpers live beside each module so Vitest covers them without needing live external services.

**Tech Stack:** TypeScript 5.8+, Hono 4.7, Drizzle ORM 0.45, Vitest 3.2 (`@onyx/api` and `@onyx/web`), pnpm 10.4.1 monorepo.

**Spec:** `ONYX_MASTER_PROJECT_DOCUMENTATION.md` (Section 0.4 & Section 0.6 — Phase 0) and `.planning/codebase/CONCERNS.md` (Security Considerations, P0 & P1 fail-open dev/test endpoints).

## Global Constraints

- Active repository root: `e:/ONYX DTU Web App Automation/ONYX-DTU` (explicit `.js` extensions on all relative imports inside `apps/api`).
- Zero database schema changes or migrations in Phase 0.
- Do not commit `.env`, secrets, or personal credentials; never echo `.env` values.
- Do not break existing tests (`pnpm test`: 112/112, `pnpm --filter @onyx/web test`: 21/21).
- Run `pnpm typecheck`, `pnpm build`, workspace tests (`@onyx/api` and `@onyx/web`), and CodeRabbit review on the diff before merging Phase 0.
- Note: `gravitas-highstakes` Tier-2 gate applies because auth/security controls are modified — obtain explicit user approval of this plan before executing edits.

## Review Focus

- Cross-org `resolve-dispute` called with a valid `organisationId` where caller is `owner` and a `matchId` belonging to another organisation's tournament → must return `404` and leave target `match_results` and `matches` untouched (tested in Task 1).
- Discord webhook URL using `http://`, `169.254.169.254`, `discord.com.evil.example`, redirect path, or non-`/api/webhooks/` path → must be rejected with `400` on save and refused before `fetch` inside `sendDiscordNotification`, with upstream body never echoed (tested in Task 2).
- CSV cells beginning with `=`, `+`, `-`, `@`, `\t`, `\r` (including leading quotes/spaces) and HTML report fields containing `<script>`, `onerror=`, or `&` → must be neutralized in CSV and HTML-escaped in print reports (tested in Task 3).
- Gemini proxy `POST /:organisationId/analyzer/analyze` receiving oversized `imageBase64` (>5 MB), disallowed MIME (`image/svg+xml`), unknown model override, or >4000-char prompt → must reject `400`/`413` before contacting Google API; upstream error must never leak `errText` or API key (tested in Task 5).
- Staging/preview deployment where `NODE_ENV` is unset or `"staging"` (not `"production"`) and `ENABLE_DEV_AUTH_ROUTES` is unset → `/api/auth/dev/*` and `/api/notifications/test-trigger` must return `404` (tested in Task 6).

---

### Task 1: Fix Cross-Org IDOR in `resolve-dispute`

**Files:**
- Modify: `apps/api/src/tournaments/match-routes.ts` (lines 1363–1444)
- Create: `apps/api/src/tournaments/dispute-scope.test.ts`

**Interfaces:**
- Consumes: `db`, `matches`, `matchResults`, `tournaments`, `resultAuditLog`, `isUuid`, `organisers` middleware
- Produces: Scoped `resolve-dispute` handler verifying `matches.id === matchId`, `matches.tournamentId === tournamentId`, `matches.organisationId === organisationId`, AND `tournaments.organisationId === organisationId` inside the transaction before mutating `matchResults` or `matches`. Extract pure helper `matchBelongsToScope(record, scope)` only if needed for clean unit testing.

- [ ] **Step 1: Write failing tests** in `apps/api/src/tournaments/dispute-scope.test.ts`
  - Test `resolve-dispute` rejects cross-org `matchId` (mock `tx.select` returning empty join result for `(matchId, tournamentId, organisationId)`) with HTTP `404` and zero `tx.update` / `tx.insert` calls.
  - Test mismatched `tournamentId` (match belongs to Tournament B inside the same org while URL specifies Tournament A) returns `404`.
  - Test valid in-scope disputed match updates `matchResults`, inserts `resultAuditLog`, and returns `200`.
  - Test `catch` block returns generic `"Dispute resolution failed."` instead of raw `error.message`.
- [ ] **Step 2: Run test to verify it fails**
  - Run: `pnpm --filter @onyx/api test src/tournaments/dispute-scope.test.ts`
  - Expected: FAIL (`match-routes` does not yet join/scope or hide raw error messages).
- [ ] **Step 3: Harden `resolve-dispute` in `apps/api/src/tournaments/match-routes.ts`**
  - Inside `db.transaction`, fetch the target match joined with `tournaments` scoped by `and(eq(matches.id, matchId), eq(matches.tournamentId, tournamentId), eq(matches.organisationId, organisationId), eq(tournaments.organisationId, organisationId))`; return `{ error: "Match not found in this tournament.", status: 404 }` if missing.
  - Scope `matchResults` lookup by `eq(matchResults.matchId, scopedMatch.id)`.
  - Scope `matches.update` by `and(eq(matches.id, scopedMatch.id), eq(matches.tournamentId, tournamentId), eq(matches.organisationId, organisationId))`.
  - Sanitize `catch` error response to `{ error: "Dispute resolution failed." }` (log internally with `console.error`).
- [ ] **Step 4: Run test & typecheck**
  - Run: `pnpm --filter @onyx/api test src/tournaments/dispute-scope.test.ts && pnpm --filter @onyx/api typecheck`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add apps/api/src/tournaments/match-routes.ts apps/api/src/tournaments/dispute-scope.test.ts`
  - `git commit -m "fix(security): enforce org and tournament scoping on resolve-dispute"`

---

### Task 2: Eliminate Discord Webhook SSRF Oracle

**Files:**
- Modify: `apps/api/src/services/discord.ts`
- Modify: `apps/api/src/organisations/routes.ts` (lines 96–130)
- Create: `apps/api/src/services/discord.test.ts`

**Interfaces:**
- Produces: `export function isValidDiscordWebhookUrl(raw: string): boolean` in `apps/api/src/services/discord.ts` — returns `true` iff `URL` parses cleanly, `protocol === "https:"`, `hostname` is strictly `"discord.com"` or `"discordapp.com"` (no subdomains/spoofed suffixes/IPs/ports other than empty or `"443"`), `pathname` starts with `"/api/webhooks/"`, and URL length `<= 512`.

- [ ] **Step 1: Write failing tests** in `apps/api/src/services/discord.test.ts`
  - Rejects `http://discord.com/api/webhooks/1/a`, `https://169.254.169.254/latest/meta-data`, `https://localhost:8787/health`, `https://discord.com.evil.com/api/webhooks/1/a`, `https://discord.com/channels/1`, `https://discord.com:8443/api/webhooks/1/a`.
  - Accepts `https://discord.com/api/webhooks/123456789/abcdef_token` and `https://discordapp.com/api/webhooks/123456789/abcdef_token`.
  - Verifies `sendDiscordNotification` returns `{ success: false, error: "Invalid Discord webhook URL." }` without calling `fetch` when stored URL fails validation, passes `redirect: "error"` and `signal: AbortSignal.timeout(8000)`, and on non-2xx returns `"Discord responded with HTTP <status>."` (no upstream response body text).
- [ ] **Step 2: Run test to verify it fails**
  - Run: `pnpm --filter @onyx/api test src/services/discord.test.ts`
  - Expected: FAIL (`isValidDiscordWebhookUrl` not exported).
- [ ] **Step 3: Implement `isValidDiscordWebhookUrl` and harden `sendDiscordNotification` + `PATCH /:organisationId`**
  - Update `apps/api/src/services/discord.ts`: validate URL before `fetch`, set `redirect: "error"` and `signal: AbortSignal.timeout(8000)`, strip raw `res.text()` and raw `err.message` from returned error strings (log internally if needed without full webhook URL).
  - Update `apps/api/src/organisations/routes.ts`: when `"discordWebhookUrl"` is present in `body.settings`, reject non-empty invalid values with `400` (`"discordWebhookUrl must be a valid HTTPS Discord webhook URL."`).
- [ ] **Step 4: Run tests & typecheck**
  - Run: `pnpm --filter @onyx/api test src/services/discord.test.ts && pnpm --filter @onyx/api typecheck`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add apps/api/src/services/discord.ts apps/api/src/services/discord.test.ts apps/api/src/organisations/routes.ts`
  - `git commit -m "fix(security): validate Discord webhook URLs and block SSRF responses"`

---

### Task 3: Sanitize HTML/XSS & CSV Formula Injection in `ExportService.ts`

**Files:**
- Modify: `apps/web/src/reports/ExportService.ts`
- Create: `apps/web/src/reports/ExportService.test.ts`

**Interfaces:**
- Produces:
  - `export function sanitizeCsvCell(value: unknown): string` — converts value to string, prefixes a single quote `'` if trimmed/raw value starts with `=`, `+`, `-`, `@`, `\t`, or `\r`, escapes `"` as `""`, and wraps in `"..."`.
  - `export function escapeHtml(value: unknown): string` — escapes `&`, `<`, `>`, `"`, `'` to HTML entities.
  - Removes hardcoded personal name/phone/email from `printOfficialAdminReport` lines 203–206 (replace with neutral organisation signatory line using escaped `reportData.orgName` or optional `signatoryName`/`signatoryTitle` fields).

- [ ] **Step 1: Write failing tests** in `apps/web/src/reports/ExportService.test.ts`
  - `sanitizeCsvCell("=CMD|' /C calc'!A0")` → `"'=CMD|' /C calc'!A0"` wrapped in CSV quotes.
  - Also tests `+1+1`, `-2+3`, `@SUM(A1)`, `\t=1`, `\r=1`, embedded `"quotes"`, and plain strings (`"DTU Crimson"`).
  - `escapeHtml('<script>alert("x")</script>&\'test\'')` → `&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&amp;&#39;test&#39;`.
  - Verifies `printOfficialAdminReport` source/builder escapes every dynamic field and omits hardcoded `"Gulshan Sagar"` / `"+91 93196 97392"`.
- [ ] **Step 2: Run test to verify it fails**
  - Run: `pnpm --filter @onyx/web test src/reports/ExportService.test.ts`
  - Expected: FAIL (`sanitizeCsvCell` and `escapeHtml` not exported).
- [ ] **Step 3: Implement helpers and apply across `exportAttendanceCSV`, `exportTournamentMatchesCSV`, and `printOfficialAdminReport`**
  - Replace all manual CSV quoting with `sanitizeCsvCell(...)` (including `matchNumber` / `status` / `method` / `checkedInAt`).
  - Pass every interpolated field inside `printOfficialAdminReport` through `escapeHtml(...)`.
  - Remove hardcoded personal contact details from the signatory footer; accept optional `signatoryName` / `signatoryContact` or default to `"Authorised Organiser"`.
- [ ] **Step 4: Run tests & build**
  - Run: `pnpm --filter @onyx/web test && pnpm --filter @onyx/web typecheck`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add apps/web/src/reports/ExportService.ts apps/web/src/reports/ExportService.test.ts`
  - `git commit -m "fix(security): neutralize CSV formulas and escape HTML in ExportService"`

---

### Task 4: Remove Hardcoded Fallback Secret in `apps/api/vitest.config.ts`

**Files:**
- Modify: `apps/api/vitest.config.ts`

**Interfaces:**
- Produces: Ephemeral runtime test secret via `crypto.randomBytes(32).toString("hex")` when `BETTER_AUTH_SECRET` is unset (zero static hex literals in repo).

- [ ] **Step 1: Verify current literal exists** (`apps/api/vitest.config.ts:8`).
- [ ] **Step 2: Update `apps/api/vitest.config.ts`** to import `randomBytes` from `"node:crypto"` and generate `process.env.BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET || randomBytes(32).toString("hex");`.
- [ ] **Step 3: Run `@onyx/api` tests**
  - Run: `pnpm --filter @onyx/api test`
  - Expected: PASS (all existing test files green with ephemeral secret fallback).
- [ ] **Step 4: Commit**
  - `git add apps/api/vitest.config.ts`
  - `git commit -m "fix(security): replace hardcoded test auth secret with ephemeral random bytes"`

---

### Task 5: Quarantine Self-Reported Elo & Harden Gemini AI Proxy

**Files:**
- Modify: `apps/api/src/analytics/routes.ts` (lines 705–850)
- Create: `apps/api/src/analytics/ai-security.test.ts`

**Interfaces:**
- Consumes: `rateLimiter` from `../middleware/rate-limiter.js`, `requireOrganisationRole` from `../auth/permissions.js`
- Produces:
  - `export const ALLOWED_AI_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);`
  - `export const MAX_AI_IMAGE_BYTES = 5 * 1024 * 1024;`
  - `export const MAX_AI_PROMPT_CHARS = 4000;`
  - `export const ALLOWED_AI_MODELS = new Set(["gemini-1.5-flash", "gemini-2.0-flash", "gemma-4-26b-a4b-it"]);`
  - `export function validateAiAnalyzePayload(body: unknown): { ok: true; prompt: string; imageBase64: string; mimeType: string } | { ok: false; status: 400 | 413; error: string }`
  - `POST /:organisationId/analyzer/verify-match`: **never** mutates `playerProfiles.gamingAccounts` from client-supplied scores. Returns HTTP `409` `{ error: "Automated Elo updates from self-reported screenshots are disabled until referee review is wired. Submit official scores via Matches." }` (requires `verifyMatchAi` middleware unchanged).
  - `POST /:organisationId/analyzer/analyze`: adds dedicated `rateLimiter({ windowMs: 60_000, maxRequests: 10, message: "AI Analyzer rate limit exceeded. Please wait a minute." })`, validates via `validateAiAnalyzePayload`, enforces server `GEMMA_MODEL` allowlist (falling back to `"gemini-1.5-flash"`), sends API key via `x-goog-api-key` header (NOT `?key=`), sets `signal: AbortSignal.timeout(30_000)`, and returns generic sanitized errors on failure (no `errText`, no `err.message`, no API key).

- [ ] **Step 1: Write failing tests** in `apps/api/src/analytics/ai-security.test.ts`
  - `validateAiAnalyzePayload` accepts valid text-only prompt (`<= 4000` chars) and valid `image/png` base64 under 5 MB.
  - Rejects `image/svg+xml` (`400`), oversized `imageBase64` (`413`), prompt > 4000 chars (`400`), non-string prompt/image (`400`).
  - Verifies `ALLOWED_AI_MODELS` allowlist rejects arbitrary path-traversal model strings (`"../../secrets"`).
- [ ] **Step 2: Run test to verify it fails**
  - Run: `pnpm --filter @onyx/api test src/analytics/ai-security.test.ts`
  - Expected: FAIL (`validateAiAnalyzePayload` not exported).
- [ ] **Step 3: Implement validator, disable unverified Elo mutation, and harden Gemini proxy** in `apps/api/src/analytics/routes.ts`.
  - Note: Phase 1/2 will wire screenshot uploads into a real referee review queue; do NOT silently fabricate ratings or fake `"98.7%"` confidence here.
- [ ] **Step 4: Run tests & typecheck**
  - Run: `pnpm --filter @onyx/api test src/analytics/ai-security.test.ts && pnpm --filter @onyx/api typecheck`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add apps/api/src/analytics/routes.ts apps/api/src/analytics/ai-security.test.ts`
  - `git commit -m "fix(security): disable unverified Elo mutation and harden Gemini AI proxy"`

---

### Task 6: Fail-Close Dev Auth & Notification Test-Trigger Endpoints

**Files:**
- Modify: `apps/api/src/auth/routes.ts` (line 20)
- Modify: `apps/api/src/notifications/routes.ts` (lines 199–225)
- Create: `apps/api/src/auth/dev-gate.test.ts`

**Interfaces:**
- Produces:
  - `export function isDevUtilityEnabled(env: NodeJS.ProcessEnv, flagName: string): boolean` — returns `true` **only** when `env.NODE_ENV !== "production" && env[flagName] === "true"`.
  - `apps/api/src/auth/routes.ts`: gates `/api/auth/dev/*` on `isDevUtilityEnabled(process.env, "ENABLE_DEV_AUTH_ROUTES")`.
  - `apps/api/src/notifications/routes.ts`: returns `404` from `POST /api/notifications/test-trigger` unless `isDevUtilityEnabled(process.env, "ENABLE_DEV_TEST_ROUTES")`.
  - Update `.env.example` (document `ENABLE_DEV_AUTH_ROUTES="false"` and `ENABLE_DEV_TEST_ROUTES="false"`).

- [ ] **Step 1: Write failing tests** in `apps/api/src/auth/dev-gate.test.ts`
  - Returns `false` when `NODE_ENV` is `undefined`, `"staging"`, `"preview"`, or `"production"` without explicit flag.
  - Returns `false` when `NODE_ENV === "production"` even if flag is `"true"`.
  - Returns `true` only when `NODE_ENV !== "production"` AND flag is `"true"`.
- [ ] **Step 2: Run test to verify it fails**
  - Run: `pnpm --filter @onyx/api test src/auth/dev-gate.test.ts`
  - Expected: FAIL (`isDevUtilityEnabled` not defined).
- [ ] **Step 3: Implement `isDevUtilityEnabled`, apply to `auth/routes.ts` and `notifications/routes.ts`, and document flags in `.env.example`**.
- [ ] **Step 4: Run tests, full verification, and CodeRabbit CLI review**
  - Run: `pnpm typecheck && pnpm build && pnpm test && pnpm --filter @onyx/web test`
  - Run CodeRabbit CLI review: `"C:\Users\gulsh\AppData\Local\Programs\coderabbit\coderabbit.exe" review --agent --base 701a0de`
  - Fix any high/medium findings before closing Phase 0.
- [ ] **Step 5: Update `ONYX_MASTER_PROJECT_DOCUMENTATION.md` Section 0.3/0.4 + commit**
  - Mark Phase 0 items resolved (keeping `PasswordResetSection.tsx` client `/dev/latest-link` polling removal & `notificationsStore.ts` `test-trigger` cleanup noted for Phase 1!).
  - `git add apps/api/src/auth/routes.ts apps/api/src/auth/dev-gate.test.ts apps/api/src/notifications/routes.ts .env.example ONYX_MASTER_PROJECT_DOCUMENTATION.md`
  - `git commit -m "fix(security): fail-close dev auth and test notification endpoints"`
