---
last_mapped_commit: 95ab53c21f040e6938c3256c4ec25a0528eb593c
last_mapped_at: 2026-12-26
---
<!-- refreshed: 2026-12-26 -->
# Technology Stack

**Analysis Date:** 2026-12-26

## Languages

**Primary:**
- TypeScript `^5.8.2` (resolved `5.9.3` in `pnpm-lock.yaml`) — Used across all four workspaces (`apps/web`, `apps/api`, `packages/db`, `packages/shared`) with `strict: true`, `target: "ES2022"`, `module: "ESNext"`, and `moduleResolution: "Bundler"` configured in `tsconfig.base.json`.

**Secondary:**
- SQL (PostgreSQL dialect) — Drizzle migration scripts in `packages/db/drizzle/0000_vengeful_mentallo.sql` through `packages/db/drizzle/0006_double_elimination.sql` (journaled in `packages/db/drizzle/meta/_journal.json`).
- CSS / Tailwind CSS v4 — Design tokens, animations, and component styles in `apps/web/src/design-system/tokens.css`, `apps/web/src/design-system/animations.css`, `apps/web/src/design-system/components.css`, and `apps/web/src/styles.css`.
- HTML5 — Single-page shell with Open Graph, SEO, JSON-LD, and flash-free theme bootstrap script in `apps/web/index.html`.
- YAML — GitHub Actions CI workflow in `.github/workflows/ci.yml` and workspace definition in `pnpm-workspace.yaml`.

## Runtime

**Environment:**
- Local / documented prerequisite (`README.md`): Node.js `20.19+` or `22.12+` (native `--env-file` flag used by `@onyx/api` dev and utility scripts in `apps/api/package.json`).
- CI (`.github/workflows/ci.yml`): Node.js `22` on `ubuntu-latest`.
- Production (Vercel projects `onyx-api` and `onyx-dtu`): Node.js `26.x` with Fluid Compute enabled (`functionDefaultRegions: ["iad1"]`, `functionDefaultTimeout: 300`). Align local/CI Node.js versions with production when debugging runtime-specific behavior.

**Package Manager:**
- `pnpm@10.4.1` (pinned via `packageManager` in root `package.json` and `.github/workflows/ci.yml`).
- Lockfile: Present — `pnpm-lock.yaml` (`lockfileVersion: '9.0'`, 3,207 lines).
- Native build allowlist: `pnpm.onlyBuiltDependencies: ["esbuild"]` in root `package.json`.
- Workspace layout (`pnpm-workspace.yaml`): `apps/*` and `packages/*`.

### Monorepo Workspaces

| Workspace | Package Name | Package Version | Module Format | Purpose | Key Manifest |
|-----------|--------------|-----------------|---------------|---------|--------------|
| `apps/web` | `@onyx/web` | `0.1.0` | ESM (`"type": "module"`) | React + Vite participant and organiser web SPA | `apps/web/package.json` |
| `apps/api` | `@onyx/api` | `0.1.0` (root route returns `"0.3.0"`) | ESM (`"type": "module"`) | Hono REST/SSE API and Better Auth host | `apps/api/package.json` |
| `packages/db` | `@onyx/db` | `0.1.0` | ESM (`"type": "module"`) | Drizzle schema, migrations, and Neon Postgres client (`dist/` build) | `packages/db/package.json` |
| `packages/shared` | `@onyx/shared` | `0.1.0` | ESM (`"type": "module"`) | Shared TypeScript domain types (`OrganisationRole`, `OrganisationBranding`, `ApiError`) | `packages/shared/package.json` |

> Note: Root `package.json` reports version `"0.2.0"`, workspace manifests report `"0.1.0"`, and `GET /` in `apps/api/src/index.ts` reports `"0.3.0"`. `@onyx/api` consumes `@onyx/db` via `"workspace:*"`; `@onyx/shared` is not currently declared as a dependency by any other workspace manifest.

## Frameworks

**Core:**
- **React** `^19.0.0` (resolved `19.3.1`) & **React DOM** `^19.0.0` (resolved `19.3.1`) — Frontend UI framework mounted with `React.StrictMode` in `apps/web/src/main.tsx`. No client-side router package is installed; navigation uses state, URL hashes, and pathname checks in `apps/web/src/App.tsx`.
- **Hono** `^4.7.2` (resolved `4.13.16`) — Lightweight Web-Standards HTTP framework used in `apps/api/src/index.ts` with built-in middleware (`hono/cors`, `hono/secure-headers`, `hono/logger`, `hono/factory`, `hono/streaming`).
- **@hono/node-server** `^1.13.8` (resolved `1.19.18`) — Local Node.js HTTP server adapter in `apps/api/src/dev.ts`. Vercel serves the default-exported `app` from `apps/api/src/index.ts` via the `hono` framework preset.
- **Better Auth** `^1.6.0` (resolved `1.7.15`) — Full-stack authentication framework (`better-auth/adapters/drizzle` in `apps/api/src/auth/index.ts`; `better-auth/react` client in `apps/web/src/auth/auth-client.ts`).
- **Drizzle ORM** `^0.45.2` (resolved `0.45.2`) — Type-safe SQL query builder and schema layer across `packages/db/src/schema.ts`, `packages/db/src/auth-schema.ts`, and `apps/api/src/`.
- **Tailwind CSS** `^4.0.15` (resolved `4.3.3`) with **@tailwindcss/vite** `^4.0.15` (resolved `4.3.3`) — Utility CSS compiled via Vite plugin (`apps/web/vite.config.ts`) and imported via `@import "tailwindcss";` in `apps/web/src/styles.css`.

**Testing:**
- **Vitest** `^3.0.8` (resolved `3.2.7`) — Configured with `environment: "node"` in `apps/api/vitest.config.ts` and `apps/web/vite.config.ts`, and installed in all four workspace packages.
- End-to-end testing: Not detected (no Playwright/Cypress config; `README.md` notes Playwright is planned for future workflows).

**Build/Dev:**
- **Vite** `^6.2.0` (resolved `6.4.5`) with **@vitejs/plugin-react** `^4.3.4` (resolved `4.7.0`) — Frontend dev server (port `5173`, `--host 0.0.0.0`) and production bundler (`apps/web/vite.config.ts`).
- **tsx** `^4.19.3` (resolved `4.23.15`) — Runtime TypeScript loader for `@onyx/api` dev watch mode and CLI scripts (`apps/api/package.json`).
- **drizzle-kit** `^0.30.4` (resolved `0.30.6`) — Schema migration generator, runner, and Studio UI (`packages/db/drizzle.config.ts`).
- **Prettier** `^3.5.3` (resolved `3.9.10`) — Code formatter invoked via `pnpm format` (no `.prettierrc` config file detected; uses Prettier defaults).
- Linter: Not detected (no ESLint, Biome, or Oxlint configuration files).

## Key Dependencies

**Critical:**

| Package | Specifier | Locked Version | Workspace(s) | Purpose |
|---------|-----------|----------------|--------------|---------|
| `hono` | `^4.7.2` | `4.13.16` | `@onyx/api` | API routing, middleware, SSE streaming |
| `@hono/node-server` | `^1.13.8` | `1.19.18` | `@onyx/api` | Local Node HTTP server (`apps/api/src/dev.ts`) |
| `better-auth` | `^1.6.0` | `1.7.15` | `@onyx/api`, `@onyx/web` | Auth server handler, OAuth2, sessions, React auth client |
| `drizzle-orm` | `^0.45.2` | `0.45.2` | `@onyx/api`, `@onyx/db` | PostgreSQL schema definition and type-safe queries |
| `postgres` | `^3.4.5` | `3.4.9` | `@onyx/db` | `postgres-js` TCP client for Neon PostgreSQL |
| `nodemailer` | `^10.4.0` | `10.4.0` | `@onyx/api` | Gmail SMTP transactional email transport (`apps/api/src/auth/email.ts`) |
| `react` / `react-dom` | `^19.0.0` | `19.3.1` | `@onyx/web` | UI rendering engine |
| `tailwindcss` / `@tailwindcss/vite` | `^4.0.15` | `4.3.3` | `@onyx/web` | CSS utility framework and Vite integration |
| `lucide-react` | `^0.468.0` | `0.468.0` | `@onyx/web` | Icon library across all views and modals |

**Infrastructure / Dev Dependencies:**

| Package | Specifier | Locked Version | Workspace(s) | Purpose |
|---------|-----------|----------------|--------------|---------|
| `typescript` | `^5.8.2` | `5.9.3` | Root + all workspaces | Type checking and `@onyx/db` `dist/` compilation |
| `vite` | `^6.2.0` | `6.4.5` | `@onyx/web` | Dev server and production SPA build |
| `@vitejs/plugin-react` | `^4.3.4` | `4.7.0` | `@onyx/web` | React Fast Refresh and JSX transform |
| `vitest` | `^3.0.8` | `3.2.7` | All 4 workspaces | Test runner |
| `tsx` | `^4.19.3` | `4.23.15` | `@onyx/api` | TypeScript execution for API dev & CLI scripts |
| `drizzle-kit` | `^0.30.4` | `0.30.6` | `@onyx/db` | Migration generation and application |
| `dotenv` | `^18.0.9` | `18.0.9` | `@onyx/db` | Loads root `.env` inside `packages/db/drizzle.config.ts` |
| `prettier` | `^3.5.3` | `3.9.10` | Root | Repository-wide formatting |
| `@types/node` | `^22.13.4` | `22.20.5` | `@onyx/api`, `@onyx/db` | Node.js type definitions |
| `@types/nodemailer` | `^8.0.2` | `8.0.2` | `@onyx/api` | Type definitions for Nodemailer |
| `@types/react` / `@types/react-dom` | `^19.0.10` / `^19.0.4` | `19.3.0` | `@onyx/web` | React 19 type definitions |

**Browser-Native APIs Used (Zero Extra NPM Packages):**
- **Fetch API** — REST calls from `@onyx/web` to `@onyx/api`, and server-side HTTP calls from `@onyx/api` to Resend, Gemini/Gemma, and Discord webhooks (no Axios, SDKs, or TanStack Query installed).
- **EventSource (SSE)** — Real-time notification stream in `apps/web/src/notifications/notificationsStore.ts` paired with Hono `streamSSE` in `apps/api/src/notifications/routes.ts`.
- **Web Audio API (`AudioContext`)** — Zero-asset procedural SFX synthesizer in `apps/web/src/audio/soundFX.ts`.
- **Web Speech API (`window.speechSynthesis`)** — AI shoutcaster commentary playback in `apps/web/src/analyzer/ScreenshotAnalyzerView.tsx`.
- **HTML Canvas API** — Client-side PNG rendering for match proof cards (`apps/web/src/analyzer/MatchCardModal.tsx`), tournament certificates (`apps/web/src/certificates/CertificateModal.tsx`), and 256×256 JPEG avatar compression (`apps/web/src/profile/avatarPresets.ts`).
- **Web Storage (`localStorage`)** — Persists UI theme, appearance mode, sidebar state, active page, selected org ID, cookie consent, cached notifications, disputes, custom leaderboard entries, arena config, and organizers directory.

## Configuration

**Environment:**
- Server environment variables are documented in `.env.example` (root `.env` is gitignored via `.gitignore`).
- Web client environment variables are documented in `apps/web/.env.example` (`apps/web/.env` is gitignored).
- `@onyx/api` loads `../../.env` natively via `node --env-file=../../.env` in `apps/api/package.json` scripts and via `process.loadEnvFile()` in `apps/api/vitest.config.ts`.
- `@onyx/db` loads `../../.env` via `dotenv` inside `packages/db/drizzle.config.ts`.
- Keep all server-side secrets out of `VITE_*` variables and frontend bundles. Full variable inventory (names only): see `.planning/codebase/INTEGRATIONS.md`.

**TypeScript & Build Configuration:**
- `tsconfig.base.json` — Shared strict compiler config (`ES2022`, `DOM` + `DOM.Iterable`, `ESNext`, `Bundler`, `noEmit: true`).
- `apps/api/tsconfig.json` — Extends base, adds `types: ["node"]`, `outDir: "dist"`, includes `src`.
- `apps/web/tsconfig.json` — Extends base, sets `jsx: "react-jsx"`, `types: ["vite/client", "vitest/globals"]`, includes `src` and `vite.config.ts`.
- `packages/db/tsconfig.json` — Extends base, adds `types: ["node"]`, includes `src` and `drizzle.config.ts`.
- `packages/db/tsconfig.build.json` — Emits compiled JS, `.d.ts` declarations, and source maps from `src/` into `dist/` (excluding `*.test.ts` and `*.spec.ts`). `packages/db/package.json` exposes `./dist/index.js` and `./dist/index.d.ts` via `exports["."]`.
- `packages/shared/tsconfig.json` — Extends base, includes `src`.
- `packages/db/drizzle.config.ts` — Uses `schema: ["./src/schema.ts", "./src/auth-schema.ts"]`, `out: "./drizzle"`, `dialect: "postgresql"`, `strict: true`, `verbose: true`.
- `apps/web/vite.config.ts` — Registers `@vitejs/plugin-react` and `@tailwindcss/vite`, sets dev server port `5173`, and Vitest `environment: "node"`.
- `apps/web/vercel.json` — Configures security headers (`X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`) and SPA fallback rewrite (`/(.*) -> /`).
- `apps/api/` has no `vercel.json`; deployment relies on Vercel's zero-config Hono preset against `export default app` in `apps/api/src/index.ts`.
- `.gitignore` ignores `node_modules/`, `.pnpm-store/`, `dist/`, `build/`, `.vite/`, `coverage/`, `.env`, `.env.*` (except `!.env.example`), `.vercel/`, `*.log`, `.DS_Store`, and `Thumbs.db`.

### Build, Dev, and Utility Scripts

**Root (`package.json`):**
```bash
pnpm dev           # pnpm --parallel --filter @onyx/web --filter @onyx/api dev
pnpm build         # pnpm -r build (compiles @onyx/db dist/, typechecks @onyx/api & @onyx/shared, builds @onyx/web)
pnpm typecheck     # pnpm -r typecheck
pnpm test          # pnpm --filter @onyx/api test (NOTE: does NOT run @onyx/web, @onyx/db, or @onyx/shared tests)
pnpm format        # prettier --write .
pnpm db:generate   # pnpm --filter @onyx/db db:generate
pnpm db:migrate    # pnpm --filter @onyx/db db:migrate
```

**Workspace-Specific Scripts:**
- `apps/api/package.json`: `dev` (`node --env-file=../../.env --import tsx --watch src/dev.ts`), `build` (`tsc --noEmit`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:email` (`src/scripts/test-email.ts`), `db:bootstrap-owner` (`src/scripts/bootstrap-owner.ts`).
- `apps/web/package.json`: `dev` (`vite --host 0.0.0.0`), `build` (`tsc --noEmit && vite build`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`).
- `packages/db/package.json`: `db:generate`, `db:migrate`, `db:studio`, `build` (`tsc -p tsconfig.build.json`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`).
- `packages/shared/package.json`: `typecheck` (`tsc --noEmit`), `build` (`tsc --noEmit`), `test` (`vitest run`).

> Note: Run `pnpm --filter @onyx/db build` before starting or typechecking `@onyx/api` if `packages/db/src/` changes, because `@onyx/api` resolves `@onyx/db` through its compiled `dist/` exports in `packages/db/package.json`.

## Platform Requirements

**Development:**
- Node.js `20.19+` or `22.12+` (CI uses Node.js `22`).
- `pnpm@10.4.1`.
- Reachable Neon PostgreSQL database (TLS required; `packages/db/src/index.ts` includes a DNS fallback to `8.8.8.8` and `1.1.1.1` for restricted campus/ISP networks resolving `neon.tech` or `aws` hostnames).
- Root `.env` and `apps/web/.env` copied from `.env.example` and `apps/web/.env.example`.
- Local ports: `5173` (Vite web app) and `8787` (Hono API server).
- No Docker setup (`Dockerfile` / `docker-compose.yml` not detected).

**Production:**
- Dual Vercel deployments (separate projects in one monorepo):
  - Frontend: Vercel project `onyx-dtu` (`framework: "vite"`, `nodeVersion: "26.x"`, region `iad1`, domain `onyx-dtu.vercel.app`).
  - Backend API: Vercel project `onyx-api` (`framework: "hono"`, `nodeVersion: "26.x"`, region `iad1`, domain `onyx-api-mu.vercel.app`).
- Database: Managed Neon PostgreSQL over TLS (`ssl: "require"`).
- Progressive Web App manifest at `apps/web/public/site.webmanifest` (`display: "standalone"`, `start_url: "/"`).
- CI gate (`.github/workflows/ci.yml`): Runs `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm typecheck`, and `pnpm build` on pushes to `main`/`master` and pull requests.

---

*Stack analysis: 2026-12-26*
