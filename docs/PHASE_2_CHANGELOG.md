# Phase 2 change log

## Added

- Better Auth server configuration using the existing Drizzle/Neon database client.
- Email/password registration and sign-in with mandatory email verification.
- Password reset flow.
- Resend transactional email integration through the provider's HTTP API.
- Optional Google OAuth, hidden in the UI until server credentials are configured.
- Verified-email account linking with different-email linking disabled and OAuth token encryption enabled.
- Automatic player profile creation after account creation.
- Protected current-user and player-profile API endpoints.
- Organisation membership lookup and a reusable organisation-role middleware.
- Responsive authentication UI, sign-out control and session-aware dashboard entry.
- Email helper unit tests and setup/debugging documentation.

## Preserved

- Existing organisation, membership, player profile and event schema definitions.
- Existing Phase 1 migration and migration journal entry.
- Existing Hono health endpoints and Neon connection implementation.
- Existing React dashboard shell and project workspace layout.

## Not yet applied

- Better Auth database tables have been added to the Drizzle schema source, but the new migration has intentionally not been applied to any database. Generate it with Drizzle Kit, inspect it, then apply it using the documented commands.
- The package lockfile must be refreshed with `pnpm install` because this build adds Better Auth to the API and web workspaces.
- Email verification and password reset require valid Resend credentials. Google login requires Google OAuth credentials.

## Validation notes

- TypeScript syntax transpilation completed for all source files.
- The database package type-check passed against the supplied Drizzle installation.
- API and web type-checks passed with temporary Better Auth module declarations because the uploaded archive did not contain Better Auth and package registry access was unavailable during this build. The real Better Auth dependency must be installed before a full build can be claimed.
- Email helper smoke tests passed. The Vitest suite is included but could not be executed in this environment because the uploaded dependency tree was incomplete for this Linux runtime.


## Phase 2.2 exact emblem reference update
- Replaced the approximate slash-O artwork with the supplied original ONYX emblem reference, preserving its two distinct diagonal blades, interrupted C-ring geometry, separation gap, and subtle red halo.
- Applied the same mark to the standalone emblem, both wordmark lockups, the command-centre emblem, loading mark, and mobile authentication branding.
- No database schema, migrations, authentication logic, or application routes changed.
