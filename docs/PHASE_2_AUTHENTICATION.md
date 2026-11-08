# Phase 2: Authentication and identity

This phase adds authentication to the existing ONYX Platform monorepo. It does not replace the four existing application tables.

## What is included

- Better Auth with the existing Neon PostgreSQL database through Drizzle.
- Email/password sign-up and sign-in.
- Required email verification and password reset using the Resend email API.
- Optional Google OAuth. The Google button is shown only when both server-side OAuth credentials are configured.
- Secure OAuth account linking: different email addresses cannot be linked, and Google is not configured as an unconditionally trusted provider.
- A player profile is created after a Better Auth user is created.
- A protected `/api/me` endpoint returns the current user, player profile and organisation memberships.
- A protected `PATCH /api/me/profile` endpoint updates a player's editable profile fields.
- An organisation role guard for future organisation-owned API routes.
- A React sign-in/sign-up screen and password reset screen.

## 1. Install dependencies

From the repository root:

```bash
pnpm install
```

This updates `pnpm-lock.yaml` with Better Auth in the API and web workspaces. Commit the updated lockfile with the code.

## 2. Configure local environment variables

Copy `.env.example` to `.env` in the repository root. Copy `apps/web/.env.example` to `apps/web/.env`.

Set these server-side values in the root `.env`:

- `DATABASE_URL`: your Neon connection string.
- `BETTER_AUTH_SECRET`: a new random secret of at least 32 characters. Generate one with `openssl rand -base64 32` or a password manager.
- `BETTER_AUTH_URL=http://localhost:8787`.
- `WEB_URL=http://localhost:5173`.
- `RESEND_API_KEY` and `RESEND_FROM_EMAIL`: a Resend API key and sender address on a verified sending domain.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: optional until Google OAuth is configured.

Set `VITE_API_URL=http://localhost:8787` in `apps/web/.env`.

Never commit `.env` files. Do not reuse any credentials that were included in the Phase 1 archive. Rotate the Neon credential and Better Auth secret before using this version.

## 3. Configure Google OAuth (optional)

In Google Cloud Console, create a Web application OAuth client. Add this authorised redirect URI:

```text
http://localhost:8787/api/auth/callback/google
```

Set the client ID and secret in the root `.env`. In production, add the production callback URI using the deployed API domain and configure the production `BETTER_AUTH_URL` and `WEB_URL`.

## 4. Generate and review the database migration

The new Better Auth tables are defined in `packages/db/src/auth-schema.ts`. The existing organisation, membership, player profile and event tables are retained.

Generate a new migration:

```bash
pnpm --filter @onyx/db db:generate
```

Open the newly generated SQL file in `packages/db/drizzle/`. Confirm that it only creates Better Auth tables and their indexes/constraints. It must not drop or recreate the existing application tables.

Only after reviewing the SQL, apply it:

```bash
pnpm --filter @onyx/db db:migrate
```

Do not use `drizzle-kit push` against the production database. Keep schema changes migration-based.

## 5. Run the application

```bash
pnpm dev
```

- Web app: `http://localhost:5173`
- API health: `http://localhost:8787/health`
- Database health: `http://localhost:8787/health/db`
- Auth API: `http://localhost:8787/api/auth/*`
- Current account: `http://localhost:8787/api/me`

## 6. Manual verification checklist

1. Open the web app and create an account using an email you can access.
2. Confirm Resend accepts the verification email and the link verifies the account.
3. Sign in with the verified email and password.
4. Confirm `/api/me` returns the current user and a player profile.
5. Update the player profile through `PATCH /api/me/profile` using the browser network console or an API client with the signed-in cookies.
6. Sign out and confirm `/api/me` returns HTTP 401.
7. Request a password reset and complete it using the email link.
8. If Google credentials are configured, test a new Google account and same-email linking. Confirm an unverified provider email is not treated as trusted.
9. Confirm `/health` and `/health/db` still return healthy responses.

## Debugging notes

- `BETTER_AUTH_SECRET` errors: use a new random secret with at least 32 characters.
- Cookie/session issues: confirm the frontend uses the correct `VITE_API_URL`, the API uses the correct `WEB_URL`, and CORS credentials are enabled.
- Email errors: check the Resend API key, sender-domain verification and server logs. The API returns a clear error if email is not configured; it never reports a message as sent when the provider rejects it.
- Missing table errors: generate, inspect and apply the new Drizzle migration before testing sign-up.
- Google OAuth errors: verify the client ID, secret and exact callback URL. OAuth secrets must only exist in server environment variables.
- A user can belong to zero or more organisations. Memberships are not automatically granted at sign-up. An administrator or a future invitation workflow must assign organisation access.

## Important implementation boundaries

- Better Auth owns authentication users, sessions, linked accounts and verification tokens.
- `player_profiles` stores esports-specific player information and is keyed by the Better Auth user ID.
- `organisation_memberships` remains the source of organisation roles.
- API code must derive the user ID from the authenticated session, never from a browser-supplied user ID.
- Organisation-owned API routes should use `requireOrganisationRole()` and must scope every database query by the authenticated membership.
