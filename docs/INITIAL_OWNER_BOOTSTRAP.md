# Initial ONYX-DTU organisation owner

This is a one-time, server-side bootstrap. It is intentionally not exposed as an HTTP endpoint.

## Before running

1. Start from the project root and make sure the root `.env` contains the working `DATABASE_URL`.
2. Add `ONYX_OWNER_EMAIL` to the root `.env`. It must exactly identify the already-registered, email-verified Better Auth account that should own ONYX-DTU.
3. Make sure the API/database dependencies have been installed with `pnpm install`.
4. Do not paste database URLs, OAuth secrets, or email API keys into chat or commit them to Git.

Example `.env` entry:

```dotenv
ONYX_OWNER_EMAIL="the-email-on-your-verified-ONYX-account@example.com"
```

## Run once

From the project root:

```powershell
pnpm --filter @onyx/api db:bootstrap-owner
```

The script looks up the existing Better Auth user by email, requires `emailVerified = true`, creates the `onyx-dtu` organisation if it does not exist, and assigns the account the `owner` role.

Safety behaviour:

- It does not create a new user or change authentication settings.
- It does not delete or overwrite existing organisation data.
- If the organisation already has other members, it refuses to appoint a different initial owner automatically.
- If the same account is already the owner, it exits without creating duplicate records.
- It runs inside a database transaction.

After it succeeds, remove `ONYX_OWNER_EMAIL` from `.env` if you do not need it again. Keep `.env` local and untracked.

## Verify

Run the API and, while signed in as the selected account, execute in the browser console:

```javascript
const response = await fetch("http://localhost:8787/api/me", {
  credentials: "include"
});
const data = await response.json();
console.table(data.memberships);
```

Expected membership: organisation `ONYX-DTU`, slug `onyx-dtu`, role `owner`.
