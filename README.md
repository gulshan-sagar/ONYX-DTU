# ONYX Platform | Esports Event & Tournament Management

A modular monolith for managing esports organisations, events, registrations, tournaments and offline event operations.

## Stack

- Frontend: React, Vite, TypeScript, Tailwind CSS
- API: Node.js, Hono
- Database: Neon PostgreSQL, Drizzle ORM
- Authentication: Better Auth
- Transactional email: Resend API
- Tests: Vitest; Playwright will be added with the first end-to-end tournament workflow

## Prerequisites

- Node.js 20.19+ or 22.12+
- pnpm 10+
- Neon PostgreSQL database
- Resend account and verified sender domain for email verification and password reset

## Start locally

1. Copy `.env.example` to `.env` and configure the server values.
2. Copy `apps/web/.env.example` to `apps/web/.env`.
3. Install dependencies with `pnpm install`.
4. Generate and review the authentication migration, then apply it. See [Phase 2 authentication setup](docs/PHASE_2_AUTHENTICATION.md).
5. Run `pnpm dev`.

Web: http://localhost:5173  
API: http://localhost:8787  
API health: http://localhost:8787/health  
Database health: http://localhost:8787/health/db

## Workspace

- `apps/web`: participant and organiser web application
- `apps/api`: Hono API and authentication routes
- `packages/db`: Drizzle schema, migrations and Neon database client
- `packages/shared`: shared domain types and validation contracts

## Development principles

1. Keep platform identity separate from organisation branding.
2. Use permanent organisation IDs; never use display names as foreign keys.
3. Keep fixture generation, scheduling and station allocation as separate domain services.
4. Never silently rewrite published fixtures or verified match results.
5. Enforce organisation scope on the server for every organisation-owned record.
6. Keep secrets out of browser code, ZIP files and Git.
7. Add reviewed migrations and tests with every database change.
8. Prefer readable modules and explicit error messages over clever abstractions.

## Phase documentation

- [Phase 2: Authentication and identity](docs/PHASE_2_AUTHENTICATION.md)
- [Architecture](docs/ARCHITECTURE.md)


## Phase 2.2 branding update
- Added the ONYX slash-O emblem as a reusable SVG asset at `apps/web/public/onyx-mark.svg`.
- Added an ONYX Event Operations wordmark lockup at `apps/web/public/onyx-lockup.svg`.
- Applied the branding assets to the authenticated sidebar, authentication screen, loading state, and dashboard hero emblem.
- Updated display typography and letter spacing to better complement the angular ONYX wordmark.
- No database schema or migration changes were made.
- `.env` is intentionally excluded from this archive. Copy your local environment file into the extracted project.
