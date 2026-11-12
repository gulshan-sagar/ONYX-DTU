ONYX-DTU API ESM import fix
================================

This patch fixes the confirmed Vercel runtime error:
ERR_MODULE_NOT_FOUND for apps/api/src/auth/routes imported by apps/api/src/index.js.

What changed:
- Added explicit .js extensions to relative imports throughout apps/api.
- Replaced directory imports such as ../auth with ../auth/index.js.
- Updated the Vercel function entrypoint and local dev entrypoint too.
- Updated test imports consistently so Vitest/TypeScript resolve the same modules.

No database schema, migrations, environment variables, frontend files, or application logic were changed.

Apply:
1. Extract this ZIP into the ONYX-DTU repository root (the folder containing package.json).
2. Allow Windows to merge/overwrite the matching files under apps/api.
3. Run:
   pnpm --filter @onyx/api build
   pnpm build
   pnpm test

Do not deploy unless all three commands complete successfully.
Then inspect `git diff` before committing. This patch does not contain .env files or credentials.
