---
last_mapped_commit: 95ab53c21f040e6938c3256c4ec25a0528eb593c
last_mapped_at: 2026-12-26
---
<!-- refreshed: 2026-12-26 -->
# Testing Patterns

**Analysis Date:** 2026-12-26

## Test Framework

**Runner:**
- **Vitest `^3.0.8`** is listed as a `devDependency` in all four workspace packages:
  - `apps/api/package.json` (`"test": "vitest run"`)
  - `apps/web/package.json` (`"test": "vitest run"`)
  - `packages/db/package.json` (`"test": "vitest run"`)
  - `packages/shared/package.json` (`"test": "vitest run"`)
- **Configs:**
  - `apps/api/vitest.config.ts`: `environment: "node"`. Attempts `process.loadEnvFile(path.resolve(__dirname, "../../.env"))`, and on failure sets a hardcoded fallback test `BETTER_AUTH_SECRET` string (literal value intentionally omitted here).
  - `apps/web/vite.config.ts`: defines Vitest config inline (`import { defineConfig } from "vitest/config"`), with `environment: "node"` — **no DOM environment (`jsdom` / `happy-dom`), no `@testing-library/react`, and no standalone `apps/web/vitest.config.ts`**. Note `apps/web/tsconfig.json` includes `"types": ["vite/client", "vitest/globals"]`.
  - `packages/db/` and `packages/shared/`: no `vitest.config.ts` files.
- **No E2E framework installed:** No `playwright.config.ts`, `cypress.config.*`, or `@playwright/test` dependency exists in any `package.json`. `README.md` notes Playwright is planned for future end-to-end tournament workflows.

**Assertion Library:**
- Vitest built-in `expect` (`describe`, `it`, `expect`, `vi`, `afterEach` imported explicitly from `"vitest"`).

**Run Commands:**
```bash
pnpm test                             # Root script: runs ONLY @onyx/api tests (NOT web/db/shared!)
pnpm --filter @onyx/api test          # API unit tests (vitest run)
pnpm --filter @onyx/web test          # Web unit tests (NOT included in root `pnpm test` or CI!)
pnpm --filter @onyx/db test           # DB package tests (no tests detected)
pnpm --filter @onyx/shared test       # Shared package tests (no tests detected)
pnpm -r test                          # Run Vitest across all workspace packages
pnpm --filter @onyx/api exec vitest   # Watch mode (no test:watch script defined)
pnpm --filter @onyx/api test:email    # Manual SMTP connectivity CLI (NOT a Vitest suite)
pnpm typecheck                        # tsc --noEmit across all workspaces
pnpm build                            # Build all workspaces (tsc --noEmit in api/shared, tsc+vite in web, tsc build in db)
pnpm format                           # prettier --write . (writes files; no format:check script)
```

> **Critical gap:** Root `package.json` line 10 defines `"test": "pnpm --filter @onyx/api test"`. Running `pnpm test` locally or in `.github/workflows/ci.yml` silently skips `apps/web/src/auth/permissions.test.ts` and any future `@onyx/web`, `@onyx/db`, or `@onyx/shared` tests.

## Test File Organization

**Location:**
- Co-located next to the source module under test (`<module>.test.ts`).
- No separate `tests/`, `__tests__/`, or `e2e/` directory was detected at the repository root.

**Naming:**
- `<source-filename>.test.ts` for unit tests (e.g., `scoring.ts` → `scoring.test.ts`).
- Manual utility scripts live under `apps/api/src/scripts/` (`apps/api/src/scripts/test-email.ts` is an executable CLI script, not a Vitest test).

**Structure (confirmed test files):**
```text
apps/api/src/
├── auth/
│   ├── email.test.ts            # 86 lines — transactional email escaping, provider resolution, SMTP pass sanitizer
│   ├── permissions.test.ts      # 151 lines — role defaults, +/-/! overrides, owner-exclusive guard, validation
│   └── role-policy.test.ts      # 214 lines — role matrix, assignment, role changes, removal, role groups, isUuid
├── organisations/
│   └── social-links.test.ts     # 83 lines — HTTP/HTTPS URL validation, protocol/count/key/length rejection
├── search/
│   └── helpers.test.ts          # 73 lines — game alias detection, subsequence matching, player scoring
└── tournaments/
    ├── scoring.test.ts          # 198 lines — Tekken 7, MK1, FC26 (draws, penalties), validateGameScore dispatcher
    └── validation.test.ts       # 49 lines — plain object, launch games, formats, entry types, slugify, date parse

apps/web/src/
└── auth/
    └── permissions.test.ts      # 326 lines — frontend RBAC mirror, default-deny normalization, route guard, multi-org switch
```

> **Discovery caveat:** In this analysis environment, shell execution was unavailable due to a stale default workspace directory, so file discovery used direct `read_file` inspection starting from `package.json`, `apps/api/src/index.ts`, `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, and module imports rather than a recursive filesystem glob. Run `Get-ChildItem -Recurse -Include '*.test.*','*.spec.*'` locally to confirm whether additional test files exist outside the inspected modules.

## Test Inventory: Covered vs Completely Untested

| Area | File(s) | Status | What Is Verified |
|------|---------|--------|------------------|
| API granular permissions | `apps/api/src/auth/permissions.test.ts` | **Unit tested** (pure helpers only) | `DEFAULT_ROLE_PERMISSIONS`, `OWNER_EXCLUSIVE_PERMISSIONS`, `resolveUserPermissions` (`+`/`-`/`!`/unprefixed), `hasPermission`, `validatePermissionOverrides`, default-deny. Middleware (`requireOrganisationPermission`, `requireOrganisationRole`, `requireOwner`) is **untested**. |
| API role policy & UUID | `apps/api/src/auth/role-policy.test.ts` | **Unit tested** | `canViewOrganisation`, `canManageOrganisation`, `canManageEvents`, `canDeleteDraftEvents`, `canAssignRole`, `canChangeMemberRole`, `canRemoveMember`, owner-exclusive helpers, `GROUND_OPERATIONS_ROLES`, `EXECUTIVE_ROLES`, `isUuid`. |
| API email helpers | `apps/api/src/auth/email.test.ts` | **Unit tested** | HTML escaping, unconfigured provider rejection, Resend HTTP 401 error propagation, default sender enforcement, personal-email guard, `resolveEmailProvider`, `getSanitizedSmtpPass`. Actual SMTP `sendMail` / `verifySmtpConnection` paths are **untested** (manual script only: `apps/api/src/scripts/test-email.ts`). |
| Social links validation | `apps/api/src/organisations/social-links.test.ts` | **Unit tested** | Valid HTTP/HTTPS/empty, invalid URLs, `javascript:`/`data:` rejection, >10 links, invalid keys, >500-char URLs, non-object rejection. |
| Search helpers | `apps/api/src/search/helpers.test.ts` | **Unit tested** | `detectGameAliases` (Valorant, Tekken 7, FC26, CS2, BGMI), `isSubsequence`, `computePlayerScore` (exact/startsWith/substring/subsequence/none). `performGlobalSearch` SQL query and draft/PII filtering in `apps/api/src/search/routes.ts` are **untested**. |
| Tournament validation | `apps/api/src/tournaments/validation.test.ts` | **Unit tested** | `isPlainObject`, `isSupportedGame` (launch 3 only), `isSupportedFormat`, `isEntryType`, `slugifyTournamentName`, `parseOptionalDate`. |
| Game scoring engine | `apps/api/src/tournaments/scoring.test.ts` | **Unit tested** | `validateTekken7Score` (Bo3/Bo5, invalid/impossible/negative), `validateMortalKombat1Score` (Bo3/Bo5), `validateFC26Score` (regulation, knockout draw reject, RR draw allow, penalties), `validateGameScore` dispatch & unsupported game. Missing edge cases: invalid `bestOf` values, MK1 negative/impossible scores, extra-time without penalties, negative goals. |
| Web RBAC mirror | `apps/web/src/auth/permissions.test.ts` | **Unit tested (NOT run by root `pnpm test` or CI!)** | Strict `normalizeRole`, owner/admin/organiser/referee/volunteer/participant matrices, multi-tenant org switch, `canAccessPage` default-deny, `getRoleBadgeLabel`. Does **not** assert 1:1 parity against `apps/api/src/auth/permissions.ts`. |

**Completely untested critical areas:**
- **API HTTP routes & integration tests (`0` tests):** `apps/api/src/index.ts`, `apps/api/src/auth/routes.ts` (`/api/auth/*`, `/api/me`, `PATCH /api/me/profile`, dev-route gating in production), `apps/api/src/organisations/routes.ts` (events CRUD, member management, ownership transfer, security setting guards), `apps/api/src/tournaments/routes.ts` (teams, tournament creation, registration, capacity locking `FOR UPDATE`, waitlist promotion on cancellation), `apps/api/src/tournaments/match-routes.ts` (1,653 lines — status transitions, scheduling, score submission/verification, disputes, audit trail), `apps/api/src/operations/routes.ts` (stations, check-ins, announcements), `apps/api/src/analytics/routes.ts` (850 lines), `apps/api/src/search/routes.ts` (HTTP handlers), `apps/api/src/notifications/routes.ts` (REST + SSE).
- **Tournament engines & DB transactions (`0` tests):** `apps/api/src/tournaments/fixture-engine-se.ts`, `apps/api/src/tournaments/fixture-engine-rr.ts`, `apps/api/src/tournaments/fixture-engine-de.ts`, `apps/api/src/tournaments/progression.ts` (bye allocation, bracket wiring, winner advancement, round-robin standings, tournament completion).
- **Auth runtime, middleware & services (`0` tests):** `apps/api/src/auth/index.ts` (Better Auth config, OAuth linking rules, cookie attributes, `databaseHooks.user.create.after`), `apps/api/src/middleware/rate-limiter.ts`, `apps/api/src/services/notifications.ts` (SSE stream manager & DB ops), `apps/api/src/services/discord.ts`, `apps/api/src/scripts/bootstrap-owner.ts`.
- **Database schema & migrations (`0` tests):** `packages/db/src/index.ts` (DNS fallback patch, connection verifier), `packages/db/src/schema.ts` (constraints, partial unique indexes), `packages/shared/src/index.ts`.
- **Tournament registration end-to-end (`0` tests):** Individual and team registration, min/max team size enforcement, concurrent capacity race conditions, registration window open/close checks, duplicate prevention, cancellation waitlist promotion, and frontend UI submission flows.
- **All React UI components, views & stores (`0` tests):** Every `.tsx` file in `apps/web/src/` — `App.tsx`, `AuthPage.tsx`, `TournamentsView.tsx`, `EventsView.tsx`, `MatchesView.tsx`, `OfflineOperationsView.tsx`, `StationBookingTab.tsx`, `TeamsView.tsx`, `FreeAgentsView.tsx`, `LeaderboardView.tsx`, `ScreenshotAnalyzerView.tsx`, `gemmaAiService.ts`, `BroadcastStudioView.tsx`, `OBSOverlayView.tsx`, `GameCalculatorsView.tsx`, `AnalyticsView.tsx`, `SettingsView.tsx`, `GlobalSearch.tsx`, `NotificationDrawer.tsx`, `notificationsStore.ts`, `playerProfileStore.ts`, `organizersStore.ts`, `AppearanceContext.tsx`, `ThemeContext.tsx`, `ExportService.ts`, `PasswordResetSection.tsx`, `StickyMobileCTA.tsx`, `CookieConsentBanner.tsx`, `AccessDeniedView.tsx`, `NotFoundView.tsx`, `TermsOfServiceView.tsx`, `PrivacyPolicyView.tsx`.
- **Mobile & responsive layout (`0` tests):** No viewport tests for `320px`, `480px`, `640px`, `700px`, `768px`, `840px`, `900px`, `1000px`, drawer open/close, `StickyMobileCTA` overlap (`701px–767px`), safe-area insets, or light/dark theme contrast.
- **E2E user journeys (`0` tests):** Sign-up → sign-in → password reset → org switch → event/tournament creation → registration → fixture generation → match scoring/verification → standings/podium → CSV export/print.

## Test Structure

**Suite Organization:**
Tests group pure behavior with nested `describe` blocks and clear behavior-focused `it` descriptions:

```typescript
// apps/api/src/tournaments/scoring.test.ts
import { describe, expect, it } from "vitest";
import { validateTekken7Score, validateFC26Score, validateGameScore } from "./scoring.js";

describe("Day 2 Game Scoring Validation", () => {
  const p1 = "11111111-1111-4111-8111-111111111111";
  const p2 = "22222222-2222-4222-8222-222222222222";

  describe("Tekken 7 scoring", () => {
    it("validates standard best-of-3 set win", () => {
      const res = validateTekken7Score(
        { participant1Wins: 2, participant2Wins: 1 },
        p1,
        p2,
        3
      );
      expect(res.valid).toBe(true);
      expect(res.winnerId).toBe(p1);
      expect(res.normalisedScore).toMatchObject({
        game: "tekken7",
        bestOf: 3,
        participant1Wins: 2,
        participant2Wins: 1,
      });
    });
  });
});
```

**Patterns:**
- **Import extensions:** Always append `.js` in `apps/api/src/**/*.test.ts`; omit extensions in `apps/web/src/**/*.test.ts`.
- **No global setup files:** `apps/api/vitest.config.ts` and `apps/web/vite.config.ts` do not register `setupFiles`.
- **Cleanup:** When stubbing globals or env vars, always reset in `afterEach`:

```typescript
// apps/api/src/auth/email.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
```

- **Auth/DB import workaround:** Because `apps/api/src/auth/permissions.ts` transitively imports `./index.js` (which validates `BETTER_AUTH_SECRET` length ≥ 32 at module load) and `@onyx/db` (which initializes `postgres`), tests importing `permissions.ts` must set a mock `DATABASE_URL` before importing (and rely on `apps/api/vitest.config.ts` to populate `BETTER_AUTH_SECRET`):

```typescript
// apps/api/src/auth/permissions.test.ts
process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://mock:mock@localhost:5432/mock";

import { describe, expect, it } from "vitest";
import { hasPermission, resolveUserPermissions } from "./permissions.js";
```

## Mocking

**Framework:** Vitest `vi` (`vi.stubEnv`, `vi.stubGlobal`, `vi.fn`).

**Patterns:**
```typescript
// apps/api/src/auth/email.test.ts
vi.stubEnv("EMAIL_PROVIDER", "resend");
vi.stubEnv("RESEND_API_KEY", "test-key");
vi.stubEnv("RESEND_FROM_EMAIL", "ONYX <noreply@example.com>");
vi.stubEnv("SMTP_PASS", "");
vi.stubEnv("SMTP_USER", "");
vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Rejected", { status: 401 })));
```

**What to Mock:**
- External HTTP calls (`fetch` for Resend API, Discord webhooks, AI endpoints).
- Environment variables via `vi.stubEnv(...)` (restored in `afterEach`).
- Database transactions/sessions when adding route-level unit tests without a disposable Postgres instance.

**What NOT to Mock:**
- Pure validation, permission resolution, role policy, scoring, and search ranking logic — test them directly with real inputs.
- Avoid silently catching errors inside tests or duplicating production logic in mocks.

**Note on hardcoded test env:**
- `apps/api/src/auth/email.test.ts` contains a hardcoded personal email assertion (to verify the personal-owner-sender guard). Keep any future test fixtures synthetic (e.g., `owner@example.com`).
- `apps/api/vitest.config.ts` falls back to a hardcoded `BETTER_AUTH_SECRET` string when `../../.env` is absent (so CI passes without secrets). Prefer documenting/generating synthetic secrets clearly marked as test-only.

## Fixtures and Factories

**Test Data:**
- Inline constants and minimal object literals directly inside `describe`/`it` blocks — no shared fixture directory or factory helpers exist.

```typescript
// apps/api/src/search/helpers.test.ts (example pattern — use synthetic names in new tests)
const player1 = {
  displayName: "Test Player",
  gamerTag: "TAG_ONE",
  name: "Test Player",
  bio: "Collegiate competitor",
};
```

**Location:**
- Inline inside each `*.test.ts` file. When adding fixture-engine or route integration tests, consider introducing reusable builders (e.g., `apps/api/src/test-utils/factories.ts`) to create valid UUIDs, memberships, events, tournaments, and registrations consistently.

## Coverage

**Requirements:** None enforced.
- No coverage package (`@vitest/coverage-v8` or `@vitest/coverage-istanbul`) is installed in any `package.json`.
- No coverage thresholds are configured in `apps/api/vitest.config.ts` or `apps/web/vite.config.ts`.
- To add coverage later, install `@vitest/coverage-v8` as a devDependency and run `vitest run --coverage`.

## Test Types

**Unit Tests:**
- Exclusive test type currently present. Covers pure TypeScript helpers for RBAC, role policy, validation, scoring, social links, search matching, and email formatting/provider selection.

**Integration Tests:**
- **Not detected.** No Hono `app.request(...)` tests or test-database integration tests exist (even though Hono's `app.request()` supports in-process HTTP testing cleanly without binding a port).

**Component / UI Tests:**
- **Not detected.** `apps/web/vite.config.ts` sets `test.environment = "node"`, and no React Testing Library / jsdom / happy-dom packages are installed.

**E2E Tests:**
- **Not used.** Playwright is referenced as a future plan in `README.md` only.

## CI Workflow (`.github/workflows/ci.yml`)

```yaml
name: CI
on:
  push:
    branches: [main, master]
  pull_request:

jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 10.4.1
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - name: Install dependencies
        run: pnpm install --frozen-lockfile
      - name: Run tests
        run: pnpm test           # Runs @onyx/api ONLY
      - name: Typecheck
        run: pnpm typecheck      # Runs tsc --noEmit in all workspaces
      - name: Build
        run: pnpm build          # Runs build in all workspaces
```

**What CI runs:**
1. Frozen lockfile install (`pnpm@10.4.1`, Node `22`).
2. `pnpm test` → executes `pnpm --filter @onyx/api test` (`vitest run`).
3. `pnpm typecheck` → executes `tsc --noEmit` across `@onyx/api`, `@onyx/web`, `@onyx/db`, `@onyx/shared`.
4. `pnpm build` → compiles `@onyx/db` to `dist/`, typechecks `@onyx/api` and `@onyx/shared`, typechecks + runs `vite build` for `@onyx/web`.

**What CI skips (gaps):**
- `apps/web/src/auth/permissions.test.ts` (never executed because root `pnpm test` filters to `@onyx/api` only).
- `@onyx/db` and `@onyx/shared` test scripts.
- Code formatting verification (`prettier --check .`).
- Linting (no linter installed).
- Security/dependency audit, database migration dry-run, and Playwright E2E/mobile tests.

## Common Patterns

**Async & Error Testing:**
```typescript
// apps/api/src/auth/email.test.ts
it("fails clearly when the email provider is not configured", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("RESEND_FROM_EMAIL", "");
  vi.stubEnv("SMTP_PASS", "");

  await expect(
    sendTransactionalEmail({ to: "player@example.com", subject: "Test", html: "<p>Test</p>" }),
  ).rejects.toThrow("RESEND_API_KEY and RESEND_FROM_EMAIL");
});
```

**Adding New Tests Checklist:**
1. Co-locate `<module>.test.ts` beside the implementation file.
2. In `apps/api/`, use `.js` extensions on relative imports and ensure `DATABASE_URL` is mocked before importing any module that pulls in `@onyx/db`.
3. In `apps/web/`, omit extensions on relative imports; note `vitest` runs in `node` mode unless `jsdom` is added or per-file `// @vitest-environment jsdom` is configured.
4. For new `@onyx/web` tests to execute in CI, update root `package.json` `"test"` script from `pnpm --filter @onyx/api test` to `pnpm -r test` (or add a dedicated CI step running `pnpm --filter @onyx/web test`).
5. Never commit real `.env` secrets or personal emails in test assertions.

**Manual Verification Scripts:**
- `pnpm --filter @onyx/api test:email <recipient-email>` runs `apps/api/src/scripts/test-email.ts` (loads root `../../.env`, verifies Gmail SMTP handshake, sends a real email).
- `docs/PHASE_2_AUTHENTICATION.md` lists a 9-step manual verification checklist for sign-up, verification email, `/api/me`, `PATCH /api/me/profile`, sign-out, password reset, Google OAuth, and health checks.

---

*Testing analysis: 2026-12-26*
