---
last_mapped_commit: 95ab53c21f040e6938c3256c4ec25a0528eb593c
last_mapped_at: 2026-12-26
---
<!-- refreshed: 2026-12-26 -->
# Coding Conventions

**Analysis Date:** 2026-12-26

## Naming Patterns

**Files:**
- **API routes & domain modules (`apps/api/src/`):** kebab-case with descriptive suffixes (`routes.ts`, `match-routes.ts`, `role-policy.ts`, `social-links.ts`, `rate-limiter.ts`, `fixture-engine-se.ts`, `fixture-engine-rr.ts`, `fixture-engine-de.ts`, `bootstrap-owner.ts`, `test-email.ts`).
- **API tests (`apps/api/src/`):** co-located `<module>.test.ts` (`apps/api/src/auth/permissions.test.ts`, `apps/api/src/auth/role-policy.test.ts`, `apps/api/src/auth/email.test.ts`, `apps/api/src/organisations/social-links.test.ts`, `apps/api/src/tournaments/validation.test.ts`, `apps/api/src/tournaments/scoring.test.ts`, `apps/api/src/search/helpers.test.ts`).
- **Web React views & components (`apps/web/src/`):** PascalCase `.tsx` with `*View.tsx`, `*Modal.tsx`, `*Banner.tsx`, `*Drawer.tsx`, or `*Layout.tsx` suffixes (`apps/web/src/tournaments/TournamentsView.tsx`, `apps/web/src/events/EventsView.tsx`, `apps/web/src/matches/MatchesView.tsx`, `apps/web/src/theme/ThemeSelectorModal.tsx`, `apps/web/src/announcements/AnnouncementsBanner.tsx`, `apps/web/src/notifications/NotificationDrawer.tsx`, `apps/web/src/legal/LegalLayout.tsx`).
- **Web stores, contexts & utilities (`apps/web/src/`):** camelCase `.ts` / PascalCase `*Context.tsx` (`apps/web/src/notifications/notificationsStore.ts`, `apps/web/src/profile/playerProfileStore.ts`, `apps/web/src/contact/organizersStore.ts`, `apps/web/src/profile/avatarPresets.ts`, `apps/web/src/audio/soundFX.ts`, `apps/web/src/analytics/eventTracker.ts`, `apps/web/src/design-system/AppearanceContext.tsx`, `apps/web/src/theme/ThemeContext.tsx`). Exceptions exist: `apps/web/src/auth/auth-client.ts` and `apps/web/src/design-system/game-themes.ts` use kebab-case, and `apps/web/src/reports/ExportService.ts` uses PascalCase.
- **Database package (`packages/db/src/`):** kebab-case (`packages/db/src/schema.ts`, `packages/db/src/auth-schema.ts`, `packages/db/src/index.ts`).

**Functions:**
- Use `camelCase` for functions, handlers, hooks, and helpers.
- Prefix boolean guards/validators with `is`, `can`, or `has` (`isUuid`, `isPlainObject`, `isSupportedGame`, `canAssignRole`, `canCreateTournaments`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`).
- Prefix React context hooks with `use` (`useAppearance` in `apps/web/src/design-system/AppearanceContext.tsx`, `useTheme` in `apps/web/src/theme/ThemeContext.tsx`).
- Prefix component event callbacks with `handle` internally and `on` in props (`handleSubmit`, `handleGoBack`; `onClose`, `onNavigate`, `onSelectMatch`).
- Prefer named exports for React views/components (`export function TournamentsView(...)`); `export default App` is used in `apps/web/src/App.tsx` and `export default app` in `apps/api/src/index.ts`.

**Variables & Storage Keys:**
- Use `camelCase` for local variables, state, and object properties.
- Use `UPPER_SNAKE_CASE` for module-level constants and enums (`PERMISSIONS`, `OWNER_EXCLUSIVE_PERMISSIONS`, `DEFAULT_ROLE_PERMISSIONS`, `ALL_ORGANISATION_ROLES`, `SUPPORTED_GAMES`, `HASH_MAP`, `PAGE_TO_HASH`, `DEFAULT_PLATFORM_EMAIL`, `GAME_ALIASES`).
- Prefix all `localStorage` keys with `onyx_` (`onyx_appearance`, `onyx_theme`, `onyx_auto_game_theme`, `onyx_active_page`, `onyx_sidebar_hidden`, `onyx_selected_org_id`, `onyx_current_avatar`, `onyx_sfx_muted`, `onyx_cookie_consent`, `onyx_event_log`, `onyx_notifications_cache_v2`, `onyx_reduced_notifications`, `onyx_organizers_directory`, `onyx_station_scrim_bookings`, `onyx_prizepool_<eventId>`).
- Prefix all window `CustomEvent` names with `onyx_` (`onyx_notifications_updated`, `onyx_open_player_profile`, `onyx_profile_updated`, `onyx_leaderboard_updated`, `onyx_event_tracked`, `onyx_organizers_updated`).

**Types & Schemas:**
- Use `PascalCase` for interfaces, type aliases, and component props (`<ComponentName>Props`, `OrganisationAccessVariables`, `ScoringValidationResult`, `PublicPlayerProfile`, `ThemeConfig`, `PermissionContext`).
- Derive union types from `as const` arrays or Drizzle enums instead of duplicating string literals:

```typescript
// apps/api/src/tournaments/validation.ts
export const SUPPORTED_GAMES = ["tekken7", "fc26", "mortal_kombat1"] as const;
export type SupportedGame = (typeof SUPPORTED_GAMES)[number];

// packages/db/src/schema.ts
export const membershipRole = pgEnum("membership_role", [
  "owner", "admin", "organiser", "referee", "volunteer", "participant",
]);
export type MembershipRole = (typeof membershipRole.enumValues)[number];
```

- Use Drizzle `$inferSelect` / `$inferInsert` exports from `packages/db/src/schema.ts` for database row types.
- **Database naming:** PostgreSQL tables and columns use `snake_case`; Drizzle TypeScript schema properties use `camelCase`.

**British vs American spelling:**
- Core domain identifiers use British spelling: `organisation`, `organiser`, `organisationId`, `normalisedScore`, `colour` in comments (`apps/api/src/organisations/routes.ts`, `packages/db/src/schema.ts`, `apps/api/src/tournaments/scoring.ts`).
- `normalizeRole` in `apps/web/src/auth/permissions.ts` accepts both `"organiser"` and `"organizer"` and normalises to `"organiser"`. Some UI/store modules use `"organizer"` (`apps/web/src/contact/organizersStore.ts`, `apps/web/src/App.tsx`). Keep API routes, DB schemas, and RBAC literals strictly British (`organisation`, `organiser`).

## TypeScript & ESM Conventions

All four workspace packages (`@onyx/api`, `@onyx/web`, `@onyx/db`, `@onyx/shared`) set `"type": "module"` in their `package.json` and extend `tsconfig.base.json`:

```json
// tsconfig.base.json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "noEmit": true
  }
}
```

**Relative import extension rule (critical split):**
- **Always use `.js` extensions for relative imports in `apps/api/` and `packages/db/`**, even though source files are `.ts`. `apps/api` runs under `node --import tsx` and `vitest`, and `packages/db` compiles with `tsc -p tsconfig.build.json` (`"noEmit": false`) to `dist/*.js`.

```typescript
// apps/api/src/index.ts
import { authRoutes } from "./auth/routes.js";
import { organisationRoutes } from "./organisations/routes.js";
import { rateLimiter } from "./middleware/rate-limiter.js";

// packages/db/src/index.ts
import * as schema from "./schema.js";
import * as authSchema from "./auth-schema.js";
export * from "./schema.js";
export * from "./auth-schema.js";
```

- **Omit file extensions for relative imports in `apps/web/src/`**, matching Vite's bundler resolution (`apps/web/src/App.tsx`, `apps/web/src/main.tsx`):

```typescript
// apps/web/src/App.tsx
import { authClient } from "./auth/auth-client";
import { TournamentsView } from "./tournaments/TournamentsView";
import { canAccessPage, type OrganisationRole } from "./auth/permissions";
```

- **Strict mode:** `"strict": true` is enabled globally via `tsconfig.base.json`. Do not introduce unnecessary `any`; existing `any` occurrences (`err: any` in `apps/api/src/organisations/routes.ts`, `PostgresJsTransaction<any, any>` in `apps/api/src/tournaments/fixture-engine-*.ts`, `(import.meta as any).env` in `apps/web/src/analyzer/gemmaAiService.ts`, `useState<any[]>([])` in `OverviewPage` in `apps/web/src/App.tsx`) are legacy gaps to avoid replicating.
- **No path aliases:** Neither `tsconfig.base.json` nor workspace `tsconfig.json` / `vite.config.ts` defines `@/` path aliases. Use relative paths or workspace package imports (`@onyx/db`).
- **Workspace package consumption:** `@onyx/api` imports `@onyx/db` via `"@onyx/db": "workspace:*"` which resolves to `./dist/index.js` and `./dist/index.d.ts` (`packages/db/package.json`). Rebuild `@onyx/db` (`pnpm --filter @onyx/db build`) after editing `packages/db/src/`.

## Code Style

**Formatting:**
- Prettier `^3.5.3` is installed at the repo root (`package.json`: `"format": "prettier --write ."`).
- **No `.prettierrc`, `.prettierrc.json`, `.prettierrc.yml`, `prettier.config.js`, or `.prettierignore` file exists** — Prettier runs with default settings (double quotes, semicolons, 2-space indent, 80-char print width, trailing commas `"all"`).
- Note existing drift: several files have CRLF line endings (`apps/api/src/dev.ts`, `apps/api/src/organisations/social-links.ts`, `apps/api/src/organisations/social-links.test.ts`), missing trailing newlines, or unindented blocks (`apps/api/src/auth/routes.ts` lines 221–255, `apps/api/src/auth/email.ts` lines 110–114). Formatting is NOT checked in `.github/workflows/ci.yml`.

**Linting:**
- **Not configured.** No ESLint (`eslint.config.*`), Biome (`biome.json`), or stylelint configuration exists anywhere in the repository. Type checking (`pnpm typecheck`, running `tsc --noEmit` in every workspace) is the sole static analysis gate.

## Import Organization

Observed order across both workspaces (follow when adding code):
1. External packages (`react`, `hono`, `hono/cors`, `drizzle-orm`, `lucide-react`, `better-auth`)
2. Workspace packages (`@onyx/db`)
3. Internal absolute-to-module / sibling imports (with `.js` in `apps/api` & `packages/db`, extensionless in `apps/web`)
4. Type-only imports (`import type { ... }` or inline `type` specifiers)
5. CSS imports (only in `apps/web/src/main.tsx`, loaded in strict cascade order — see CSS section)

**Barrel files:**
- Only `packages/db/src/index.ts` acts as a barrel (`export * from "./schema.js"; export * from "./auth-schema.js";`).
- `apps/web/src/design-system/` does **not** have an `index.ts` barrel — import directly from `AppearanceContext`, `DesignPlayground`, `game-themes`, and CSS files.
- `apps/api/src/` exports route instances cleanly from each module's `routes.ts` (e.g., `export { routes as organisationRoutes };`, `export { authRoutes };`, `export { notificationRoutes };`).

## Hono Route, Middleware & Permission Patterns

**App bootstrap & global middleware (`apps/api/src/index.ts`):**
1. Optional `logger()` when `DEBUG === "true" || NODE_ENV === "development"`.
2. `secureHeaders({ xContentTypeOptions: "nosniff", xFrameOptions: "DENY", xXssProtection: "1; mode=block", referrerPolicy: "strict-origin-when-cross-origin" })`.
3. Multi-origin `cors(...)` driven by comma-separated `WEB_URL` (auto-adding localhost origins `5173`, `4173`, `127.0.0.1:5173` when `NODE_ENV === "development"`), with `credentials: true` and `exposeHeaders: ["X-RateLimit-Limit", "X-RateLimit-Remaining", "Retry-After"]`.
4. Sliding-window in-memory `rateLimiter` (`apps/api/src/middleware/rate-limiter.ts`): `180/min` on `/api/*` and `20/min` on `/api/auth/*`. Calls `cleanupTimer.unref()` so Vitest/Node exit cleanly.
5. Centralized `app.onError` returning `{ error: "Internal Server Error", message: ... }` (stack trace included only in debug mode).
6. Route mounting:

```typescript
// apps/api/src/index.ts
app.route("/", authRoutes);
app.route("/api/organisations", organisationRoutes);
app.route("/api/organisations", tournamentRoutes);
app.route("/api/organisations", matchRoutes);
app.route("/api/organisations", operationsRoutes);
app.route("/api/organisations", analyticsRoutes);
app.route("/api/organisations", searchRoutes);
app.route("/api", globalSearchRoutes);
app.route("/api/notifications", notificationRoutes);
```

7. Export `export type AppType = typeof app;` and `export default app;`. Local server entrypoint is `apps/api/src/dev.ts`.

**Route authorization middleware (`apps/api/src/auth/permissions.ts`):**
- Always protect organisation-scoped routes with one of the three `createMiddleware<{ Variables: OrganisationAccessVariables }>` factories:
  - `requireOrganisationPermission(perm | perm[], { requireAll?: boolean })` — preferred pattern for new routes (used in `apps/api/src/organisations/routes.ts`, `apps/api/src/operations/routes.ts`, `apps/api/src/analytics/routes.ts`).
  - `requireOrganisationRole(allowedRoles, requiredPermission?)` — used in `apps/api/src/tournaments/routes.ts` and `apps/api/src/tournaments/match-routes.ts`.
  - `requireOwner()` — strictly owner-exclusive operations.
- Declare shared guard constants at the top of each `routes.ts`:

```typescript
// apps/api/src/operations/routes.ts
const viewStations = requireOrganisationPermission("stations:view");
const manageStations = requireOrganisationPermission("stations:manage");
const assignStations = requireOrganisationPermission("stations:assign");

routes.get("/:organisationId/stations", viewStations, async (c) => {
  const orgId = c.get("organisation").id;
  // Every query MUST filter by organisationId from context, never raw request body
  const stations = await db
    .select()
    .from(gamingStations)
    .where(eq(gamingStations.organisationId, orgId))
    .orderBy(gamingStations.name);
  return c.json({ stations });
});
```

- All three middleware helpers validate: (1) Better Auth session (`401`), (2) `organisationId` param via `isUuid()` (`400`), (3) organisation exists and `status === "active"` (`404`), (4) user membership (`403`), and (5) effective permissions after applying custom overrides (`403`, default-deny).
- Context variables populated via `c.set(...)`: `organisationMembership`, `organisation`, `authenticatedUserId`, `effectivePermissions`, `hasPermission`.
- **Owner-exclusive invariants:** Never allow `OWNER_EXCLUSIVE_PERMISSIONS` (`org:manage_security`, `org:transfer_ownership`, `org:delete`, `members:manage_roles`, `members:manage_admins`, `members:manage_permissions`) to be granted via `+perm` custom overrides. Keep `apps/web/src/auth/permissions.ts` 1:1 synced with `apps/api/src/auth/permissions.ts`.
- **Role hierarchy helpers** live in `apps/api/src/auth/role-policy.ts` (`ALL_ORGANISATION_ROLES`, `MANAGEMENT_ROLES`, `EVENT_MANAGEMENT_ROLES`, `MATCH_STAFF_ROLES`, `GROUND_OPERATIONS_ROLES`, `EXECUTIVE_ROLES`, `canAssignRole`, `canChangeMemberRole`, `canRemoveMember`, `isUuid`).

**Validation, transactions & response format:**
- Manual runtime validation — **no Zod/Valibot/ArkType** is used. Parse JSON defensively with `try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }`, check `isPlainObject`/`isObject`, validate UUIDs with `isUuid()`, and check enum membership with `as const` helper predicates (`apps/api/src/tournaments/validation.ts`, `apps/api/src/organisations/social-links.ts`).
- Use `db.transaction(async (tx) => { ... })` with row-level locking (`SELECT id FROM tournaments WHERE id = ${tournamentId} AND organisation_id = ${organisationId} FOR UPDATE`) for capacity-sensitive or idempotent writes (`apps/api/src/tournaments/routes.ts`, `apps/api/src/tournaments/fixture-engine-se.ts`, `apps/api/src/tournaments/fixture-engine-rr.ts`, `apps/api/src/tournaments/fixture-engine-de.ts`).
- Check PostgreSQL unique constraint violations via `error.code === "23505"` and return `409 Conflict`.
- **Error response inconsistency to watch:** Routes return flat `{ error: "Message." }` JSON (`apps/api/src/organisations/routes.ts`, `apps/api/src/auth/routes.ts`), rate limiter/global error handler return `{ error: "Title", message: "..." }`, whereas `packages/shared/src/index.ts` defines `ApiError` as nested `{ error: { code, message, requestId? } }` (currently unused). Follow `{ error: "Clear user-facing message." }` for consistency with existing frontend `data.error` parsing until `ApiError` is adopted repo-wide.
- **Dev-only routes:** Gate diagnostic routes behind `process.env.NODE_ENV !== "production"` and return `404` in production (`apps/api/src/auth/routes.ts` `/api/auth/dev/*`).
- **Notifications side-effects:** Trigger `createNotification(...).catch(() => {})` as non-blocking fire-and-forget calls after primary DB mutations succeed (`apps/api/src/tournaments/routes.ts`, `apps/api/src/operations/routes.ts`).
- **Duplicate session lookup anti-pattern:** `apps/api/src/tournaments/routes.ts` re-calls `getSession(c.req.raw.headers)` inside route handlers already guarded by `orgMembers`/`organisers`; prefer reading `c.get("authenticatedUserId")` from middleware context instead.

## React Component & State Patterns

**Navigation & routing (no React Router):**
- `apps/web/src/App.tsx` owns client-side routing via a `PageKey` union type, `HASH_MAP`, `PAGE_TO_HASH`, and `PAGE_TITLES`.
- Public legal routes (`/terms-of-service`, `/terms`, `/privacy-policy`, `/privacy`) are matched against `window.location.pathname` before checking auth session.
- OBS overlay mode renders `OBSOverlayView` immediately when `?overlay=true` is in `window.location.search`.
- Password reset mode renders `AuthPage` whenever `?token=` or `#...token=` is present, even while `sessionPending`.
- All other views render inside the authenticated shell via conditional ternary chain in `apps/web/src/App.tsx` (lines 1184–1310), wrapped in `<div key={page} className="onyx-page-content onyx-page-transition">` so page transitions replay on navigation.
- Route authorization uses `canAccessPage(permissionContext, page)` and renders `AccessDeniedView` when denied.
- **Known drift:** `navigate()` in `apps/web/src/App.tsx` (lines 606–623) defines a second inline `pageTitles` map that duplicates and diverges from top-level `PAGE_TITLES` (lines 154–171). Consolidate on `PAGE_TITLES`.

**State management (no Redux/Zustand/TanStack Query):**
- Global React Contexts are limited to appearance and theming, mounted in `apps/web/src/main.tsx`:
  - `AppearanceProvider` (`apps/web/src/design-system/AppearanceContext.tsx`): `"light" | "dark" | "system"`, persisted to `localStorage["onyx_appearance"]`, sets `data-appearance` attribute on `<html>` (synchronized with flash-free inline `<script>` in `apps/web/index.html`).
  - `ThemeProvider` (`apps/web/src/theme/ThemeContext.tsx`): 11 game/brand themes (`dtu-crimson`, `tekken7`, `fc26`, `mortal_kombat1`, `valorant`, `r6_siege`, `cs2`, `bgmi`, `f1_25`, `cyberpunk`, `midnight`), persisted to `localStorage["onyx_theme"]`, writes `--theme-*`, `--onyx-accent*`, and `--onyx-theme-bg-image` directly onto `document.documentElement.style`, and watches `data-appearance` via `MutationObserver`. Note: `setGameTheme` is intentionally a no-op so user-selected themes persist globally.
- Cross-component reactive state uses module-level caches + `localStorage` + `window.dispatchEvent(new CustomEvent("onyx_*", { detail }))` (`apps/web/src/notifications/notificationsStore.ts`, `apps/web/src/profile/playerProfileStore.ts`, `apps/web/src/contact/organizersStore.ts`, `apps/web/src/analytics/eventTracker.ts`).
- View components hold local `useState` / `useEffect` / `useMemo` / `useRef` and perform inline `fetch` calls with `credentials: "include"`.
- **Known bug to avoid repeating:** `OverviewPage` in `apps/web/src/App.tsx` (lines 1790–1796) checks `Array.isArray(data)` on `GET /api/organisations/:id/tournaments`, but `apps/api/src/tournaments/routes.ts` returns `{ tournaments: [...] }`, so `featuredTournament` receives an empty list unless `data.tournaments` is read.
- **Role checks in UI:** Always import guards from `apps/web/src/auth/permissions.ts` (never write ad-hoc role checks like `isUserOwner` in `apps/web/src/contact/organizersStore.ts` or substring matching). Pass `permissionContext` (`{ role, permissions, effectivePermissions }`) whenever available so backend custom overrides are respected.
- **Audio & telemetry conventions:** Trigger `soundFX.playClick()` / `soundFX.playRankUp()` (`apps/web/src/audio/soundFX.ts`, pure Web Audio API, mute persisted in `onyx_sfx_muted`) on tactile controls, and `trackEvent(...)` (`apps/web/src/analytics/eventTracker.ts`) on key user actions.
- **Icons:** Import exclusively from `lucide-react`.
- **Click-outside & keyboard shortcuts:** `apps/web/src/App.tsx` registers global `mousedown`, `touchstart`, and `keydown` listeners for popover dismissal (`Escape`), search (`Ctrl/Cmd+K`), and sidebar toggle (`Ctrl/Cmd+\` or `Ctrl/Cmd+B`, ignored when focus is in `input`/`textarea`).
- **Missing React Error Boundary:** No `ErrorBoundary` wraps `<App />` or individual route views.
- **Monolithic views:** Several views exceed 1,000–2,800 lines (`apps/web/src/App.tsx`: 2,898 lines; `apps/web/src/settings/SettingsView.tsx`: 2,795 lines; `apps/web/src/events/EventsView.tsx`: 2,056 lines; `apps/web/src/analyzer/ScreenshotAnalyzerView.tsx`: 1,571 lines; `apps/web/src/tournaments/TournamentsView.tsx`: 1,403 lines; `apps/web/src/leaderboard/LeaderboardView.tsx`: 1,386 lines; `apps/web/src/calculators/GameCalculatorsView.tsx`: 1,363 lines; `apps/web/src/matches/MatchesView.tsx`: 1,360 lines). Extract sub-components when modifying them.

## CSS Tokens & Design System

**Strict stylesheet load order (`apps/web/src/main.tsx`):**
1. `apps/web/src/design-system/tokens.css` — CSS custom properties (`:root`, `[data-appearance="dark"]`, `[data-appearance="light"]`, `@media (prefers-color-scheme: ...)`, `@media (prefers-reduced-motion: reduce)`).
2. `apps/web/src/design-system/animations.css` — `@keyframes` and Living Flow hover/press physics (`.onyx-page-transition`, `.onyx-tab-transition`, `.onyx-living-bulge`, `.onyx-beacon-live`, `.onyx-skeleton`, `.onyx-spin`).
3. `apps/web/src/design-system/components.css` — Shell, floating frosted-glass sidebar, transparent sticky topbar, buttons, cards, inputs, badges, tabs, modals, popovers, tables, tactile scrollbars, footer.
4. `apps/web/src/styles.css` — Includes `@import "tailwindcss";` (Tailwind CSS v4 via `@tailwindcss/vite`), legacy class bridge (`.sidebar`, `.primary-button`, `.app-modal`, `.auth-screen`, `.auth-loading`), and final glass-popover/hero-artwork overrides.

**Authoritative token categories (`apps/web/src/design-system/tokens.css`):**

| Category | Key Tokens | Values (Dark / Light) |
|----------|------------|-----------------------|
| Brand & LIVE | `--onyx-brand`, `--onyx-brand-hover`, `--onyx-brand-active`, `--onyx-live` | `#FF263F` / `#FF475D` / `#E01931` |
| Semantic Accents | `--onyx-purple` (`#A855F7`), `--onyx-cyan` (`#38BDF8`), `--onyx-emerald` (`#00D69A`), `--onyx-amber` (`#F5A623`), `--onyx-muted-semantic` (`#8993A4`) | Each ships with `-hover`, `-bg` (12%), `-border` (28%), `-glow` |
| Functional Aliases | `--onyx-success`, `--onyx-warning`, `--onyx-error`, `--onyx-info` | Mapped to emerald, amber, brand red, cyan |
| Canvas & Surfaces | `--onyx-bg-canvas`, `--onyx-bg-base`, `--onyx-bg-secondary`, `--onyx-bg-surface`, `--onyx-bg-elevated`, `--onyx-bg-glass`, `--onyx-bg-input` | Dark: `#0B1118` + `rgba(16,25,36,0.52)`; Light: `#F4F3F8` + `rgba(255,255,255,0.72)` |
| Text | `--onyx-text-primary`, `--onyx-text-secondary`, `--onyx-text-tertiary`, `--onyx-text-muted`, `--onyx-text-inverse` | Dark: `#FFFFFF` / `#C5D1DF` / `#8F9DAE` / `#8F9DAE` / `#0B1118`; Light: `#0B1118` / `#475569` / `#64748B` / `#94A3B8` / `#FFFFFF` |
| Borders | `--onyx-border`, `--onyx-border-strong`, `--onyx-border-subtle`, `--onyx-border-focus` | Dark: `rgba(255,255,255,0.14)` / `0.22` / `0.08` / `#FF263F`; Light: `rgba(255,255,255,0.90)` / `rgba(125,135,160,0.35)` / `0.15` |
| Typography | `--onyx-font-sans`, `--onyx-font-mono`, `--onyx-text-xs` (`11px`) to `--onyx-text-4xl` (`36px`) | Base `--onyx-text-base: 0.8125rem` (`13px`) |
| Spacing & Padding | `--onyx-space-1` (`4px`) to `--onyx-space-10` (`40px`); `--onyx-page-pad-desktop` (`30px`), `-laptop` (`24px`), `-tablet` (`20px`), `-mobile` (`16px`) | 4px base grid |
| Radii | `--onyx-radius-xs` (`6px`), `-sm` (`8px`), `-md` (`12px`), `-lg` (`16px`), `-xl` (`20px`), `-2xl` (`24px`), `-full` (`9999px`) | Floating cards/modals use `20px–24px` |
| Motion | `--onyx-ease-default`, `--onyx-ease-spring` (`cubic-bezier(0.16,1,0.3,1)`), `--onyx-ease-bounce`, `--onyx-ease-fluid`; durations `180ms`–`420ms` | Zeroed under `prefers-reduced-motion: reduce` |
| Blur & Layout | `--onyx-blur-sm` (`6px`) to `--onyx-blur-contour` (`34px`); `--onyx-sidebar-width: 252px`, `--onyx-sidebar-collapsed-width: 68px`, `--onyx-topbar-height: 58px` | Universal 24px glass blur on surface classes |
| 3D Glass Shadows | `--onyx-shadow-card`, `--onyx-shadow-elevated`, `--onyx-shadow-float`, `--onyx-shadow-bulge` | Outer drop + `var(--theme-glow)` + inset specular rim |
| Dynamic Theme | `--theme-primary`, `--theme-primary-hover`, `--theme-border`, `--theme-bg-accent`, `--theme-glow`, `--theme-gradient`, `--onyx-theme-bg-image`, `--onyx-theme-bg-overlay` | Updated at runtime by `ThemeProvider` |

**Design system usage rules:**
- Use `onyx-*` prefixed component classes from `apps/web/src/design-system/components.css` (`.onyx-card`, `.onyx-btn-primary`, `.onyx-btn-secondary`, `.onyx-btn-danger`, `.onyx-btn-danger-ghost`, `.onyx-btn-ghost`, `.onyx-icon-btn`, `.onyx-input`, `.onyx-select`, `.onyx-textarea`, `.onyx-badge-*`, `.onyx-tabs`, `.onyx-tab`, `.onyx-modal-backdrop`, `.onyx-modal-panel`, `.onyx-toast-*`, `.onyx-floating-menu`, `.onyx-footer`) paired with Tailwind v4 utilities referencing CSS variables (`bg-[var(--onyx-bg-surface)]`, `text-[var(--onyx-text-primary)]`, `border-[var(--onyx-border)]`).
- Always provide light-mode contrast overrides via `[data-appearance="light"]` when writing custom glass backgrounds or borders in CSS. Note that many newer components (`CookieConsentBanner.tsx`, `NotFoundView.tsx`, `StickyMobileCTA.tsx`, `ThemeSelectorModal.tsx`) hardcode dark inline glass gradients and zinc/white Tailwind colors without `[data-appearance="light"]` support.
- Use `apps/web/src/design-system/DesignPlayground.tsx` (accessible at `#playground`) to verify tokens, controls, appearance modes, and logo animations visually.
- **Avoid undefined CSS variables observed in existing code:**
  - `apps/web/src/components/AccessDeniedView.tsx` uses `--onyx-danger`, `--onyx-danger-bg`, `--onyx-danger-border` — use `--onyx-error`, `--onyx-error-bg`, `--onyx-error-border` instead.
  - `apps/web/src/theme/ThemeSelectorModal.tsx` uses `--onyx-border-accent` — use `--theme-border` or `--onyx-error-border` instead.
  - `apps/web/src/components/StickyMobileCTA.tsx` uses `--onyx-bg-primary` (with `#090e17` fallback) — use `--onyx-bg-base` instead.
  - `apps/web/src/styles.css` references `--onyx-shadow-xl` (not defined in `tokens.css`; use `--onyx-shadow-float`).
- **Avoid Tailwind vs custom CSS `!important` bloat:** `components.css` and `styles.css` use `!important` heavily on popovers, `.onyx-sidebar`, `.onyx-topbar`, and universal attribute selectors (`[class*="bg-[var(--onyx-bg-surface)]"]` applies `backdrop-filter: blur(24px) saturate(190%) !important`). Check specificity before adding custom glass overlays.
- **Duplicate/diverging styling:** `.onyx-hero-visual-area` and `.onyx-floating-menu`/`.profile-popover`/`.org-popover` are defined in `components.css` and then overridden again at the bottom of `styles.css` (lines 1283–1440). The effective rule comes from `styles.css` because it loads last.

## Responsive `@media` Breakpoints

**Custom CSS `@media` breakpoints:**

| Breakpoint / Query | File(s) | Behavior |
|--------------------|---------|----------|
| `max-width: 1000px` | `apps/web/src/design-system/components.css` (L2328), `apps/web/src/styles.css` (L1206) | Shrinks sidebar slot to `246px` and sidebar width to `226px` (legacy `.sidebar`: `220px`); switches page/topbar padding to `--onyx-page-pad-laptop` (`24px`); sets stats grid to 2 columns. |
| `max-width: 900px` | `apps/web/src/styles.css` (L1258) | Collapses `.auth-screen` from 2 columns to 1, hides `.auth-visual`, displays `.auth-mobile-brand`. |
| `max-width: 840px` | `apps/web/src/design-system/components.css` (L2624) | Stacks `.onyx-footer` vertically and left-aligns `.onyx-footer-contacts`. |
| `max-width: 768px` | `apps/web/src/styles.css` (L1425) | Hero artwork `.onyx-hero-visual-area img` widens to `75%`, opacity `0.34`, vertical mask gradient for mobile legibility. |
| `min-width: 768px` | `apps/web/src/design-system/components.css` (L1283), `apps/web/src/styles.css` (L623) | Upgrades `.onyx-stats-grid` and `.stats-grid` from 2 columns to 4 columns. |
| `max-width: 700px` | `apps/web/src/design-system/components.css` (L2354), `apps/web/src/styles.css` (L1213) | Collapses `.onyx-sidebar-slot` to `0`, converts `.onyx-sidebar` to slide-over drawer (`max-width: 290px`, `z-index: 50`), enables `.onyx-mobile-backdrop`, shrinks `.onyx-topbar` to `52px` (`50px` legacy), hides `.onyx-back-btn span` and `.onyx-api-status` text, sets `.onyx-page-content` bottom padding to `84px` (for `StickyMobileCTA`), stacks `.onyx-stats-grid` and `.lower-grid` to 1 column. |
| `max-width: 640px` | `apps/web/src/design-system/components.css` (L1423), `apps/web/src/styles.css` (L1270) | Switches `.onyx-quick-actions-grid` from 4 columns to 2 columns; shrinks `.brand-lockup` (`155px`) and `.auth-brand-lockup` (`230px`). |
| `max-width: 480px` | `apps/web/src/styles.css` (L1265) | Scales `.auth-panel h2` to `28px`, `.auth-panel-top` to `8px`, aligns `.auth-panel-wrap` to `flex-start`. |
| `prefers-color-scheme: light / dark` | `apps/web/src/design-system/tokens.css` (L325, L386) | Drives `[data-appearance="system"]` token sets. |
| `prefers-reduced-motion: reduce` | `apps/web/src/design-system/tokens.css` (L450), `apps/web/src/design-system/animations.css` (L313) | Zeroes motion tokens and disables looping animations. |
| `@media print` | `apps/web/src/reports/ExportService.ts` (L141) | Sets `20mm` A4 print margin and hides buttons in generated admin reports. |

**JS & Tailwind breakpoint alignment:**
- `apps/web/src/App.tsx` line 211 branches `toggleSidebar()` on `window.innerWidth <= 700` to match the CSS `700px` drawer breakpoint.
- Tailwind v4 responsive prefixes (`sm:` `640px`, `md:` `768px`, `lg:` `1024px`) are used extensively in JSX (`apps/web/src/App.tsx`, `apps/web/src/components/StickyMobileCTA.tsx`, `apps/web/src/components/CookieConsentBanner.tsx`, `apps/web/src/components/AccessDeniedView.tsx`, `apps/web/src/theme/ThemeSelectorModal.tsx`).
- **Breakpoint gap (`701px–767px`):** `StickyMobileCTA` uses `md:hidden` (`768px`, `apps/web/src/components/StickyMobileCTA.tsx` line 23) and mobile `GlobalSearch` uses `md:hidden` (`apps/web/src/App.tsx` lines 1041, 1136), while the sidebar drawer and `84px` bottom content padding activate only at `max-width: 700px`. Between `701px` and `767px`, the desktop sidebar and the sticky mobile bottom CTA render simultaneously without the extra `84px` bottom padding. Align mobile-shell toggles on a single breakpoint (`768px` / `md:` or `700px`) when refining mobile layouts.
- Minimum viewport width is enforced at `min-width: 320px` (`apps/web/src/design-system/components.css` line 15), and `apps/web/index.html` sets `viewport-fit=cover` so `StickyMobileCTA` respects `env(safe-area-inset-bottom)`.

## Error Handling

**API (`apps/api/`):**
- Global fallback via `app.onError` in `apps/api/src/index.ts`.
- Handler-level `try/catch` for JSON parsing (`400`), Better Auth handler errors (`500` in `apps/api/src/auth/routes.ts`), and Postgres `23505` unique violations (`409`).
- Service helpers return typed `{ success: boolean; error?: string }` or `{ valid: boolean; error?: string }` objects (`apps/api/src/services/discord.ts`, `apps/api/src/tournaments/scoring.ts`, `apps/api/src/auth/permissions.ts`).
- Database transactions in `apps/api/src/tournaments/routes.ts` return discriminated `{ error, status }` unions and check `if ("error" in result)`.

**Web (`apps/web/`):**
- Wrap `fetch` calls in `try/catch`, parse JSON, throw `new Error(data.error || "Request failed")` when `!res.ok`, and surface via `setToast({ text, type })`, inline `setFeedback`, or `setError`.
- Helper `getFriendlyError(error: unknown)` pattern in `apps/web/src/auth/AuthPage.tsx` safely extracts `Error.message`.
- Non-critical `localStorage` and `AudioContext` calls wrap in silent `try/catch` guards.
- **Anti-pattern observed:** `apps/web/src/components/PasswordResetSection.tsx` (lines 118–127, 169–175) and `apps/web/src/App.tsx` (line 709) suppress `"session"` / `"unauthorized"` / `"network"` errors and display fake "preview mode" success messages! Remove or guard strictly behind an explicit mock flag in production code.

## Logging

**Framework:** Built-in `console` (`console.log`, `console.info`, `console.warn`, `console.error`) plus Hono's `logger()` middleware when `DEBUG === "true" || NODE_ENV === "development"` (`apps/api/src/index.ts`).

**Patterns:**
- Prefix structured API logs with bracketed tags: `[AUTH]`, `[AUTH HANDLER ERROR]`, `[ONYX EMAIL]`, `[ONYX ANALYTICS]` (`apps/api/src/auth/index.ts`, `apps/api/src/auth/routes.ts`, `apps/api/src/auth/email.ts`, `apps/web/src/analytics/eventTracker.ts`).
- Guard verbose client telemetry logs with `if (import.meta.env.DEV)` (`apps/web/src/analytics/eventTracker.ts`).
- Never log secrets, SMTP passwords, tokens, or raw request headers in production logs.

## Comments & JSDoc

- Use `/** ... */` JSDoc comments on exported helpers, middleware, permission rules, and engine functions (e.g., `apps/api/src/auth/permissions.ts`, `apps/api/src/tournaments/scoring.ts`, `apps/api/src/tournaments/fixture-engine-se.ts`).
- Use box-drawing section dividers in large files and CSS (`// ── Section ──`, `// ═══ SECTION ═══`, `/* === SECTION === */`) to organize modules (`apps/api/src/tournaments/match-routes.ts`, `apps/web/src/design-system/components.css`).
- Document security invariants (e.g., owner-exclusive restrictions, tenant scoping, non-production dev routes) explicitly above guards.

## Function Design

- Keep API validation helpers pure and side-effect free (`apps/api/src/tournaments/validation.ts`, `apps/api/src/tournaments/scoring.ts`, `apps/api/src/organisations/social-links.ts`, `apps/api/src/search/helpers.ts`, `apps/api/src/auth/role-policy.ts`) so they can be unit-tested without DB/network mocks.
- Pass `tx: PostgresJsTransaction<any, any>` into fixture/progression engines so callers control transaction boundaries (`apps/api/src/tournaments/fixture-engine-se.ts`, `apps/api/src/tournaments/fixture-engine-rr.ts`, `apps/api/src/tournaments/fixture-engine-de.ts`, `apps/api/src/tournaments/progression.ts`).

## CI Conventions

Defined in `.github/workflows/ci.yml`:
- Runs on `push` to `main`/`master` and on all `pull_request` events (`ubuntu-latest`).
- Toolchain pinned to `pnpm` `10.4.1` and Node.js `22`.
- Enforces `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm typecheck`, and `pnpm build`.
- Does **not** enforce Prettier (`prettier --check .`), ESLint, `@onyx/web` tests, `@onyx/db` tests, `@onyx/shared` tests, or E2E checks. (See `TESTING.md` for full breakdown.)

---

*Convention analysis: 2026-12-26*
