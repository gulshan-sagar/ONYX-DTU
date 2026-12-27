# Database Migration & Schema Drift Policy

This guide enforces safe, zero-downtime Postgres/Neon migrations across `@onyx/db`.

## 1. Automated CI Schema Drift Check (Offline)

Every PR and push to `main`/`master` runs:

```bash
pnpm db:check
```

`packages/db/scripts/check-schema-drift.mjs` enforces:
- Every `packages/db/drizzle/*.sql` file is registered in `drizzle/meta/_journal.json` with sequential `idx` values and strictly increasing `when` timestamps.
- Every `pgTable(...)` and `pgEnum(...)` in `src/schema.ts` and `src/auth-schema.ts` has a matching `CREATE TABLE` / `CREATE TYPE` in `drizzle/*.sql`.
- New migrations (`idx >= 9`):
  - Must declare `lock_timeout` and `statement_timeout` (unless using `CREATE INDEX CONCURRENTLY`).
  - Must **not** wrap `CREATE [UNIQUE] INDEX CONCURRENTLY` in `BEGIN`/`COMMIT` or `SET LOCAL`.
  - Must include `-- expand-contract: approved` before any `DROP TABLE`, `DROP COLUMN`, `ALTER COLUMN ... TYPE`, or `SET NOT NULL`.

## 2. Testing Migrations on a Neon Branch Before Production

Because `neonctl` / `NEON_API_KEY` are not stored in this repository, run migrations against a **Neon copy-on-write branch** before production:

1. Create a temporary branch in Neon (or via `neonctl` once installed and authenticated):
   ```bash
   neonctl branches create --name pr-migration-check --parent main
   ```
2. Export its connection string in your shell (never pass credentials as CLI arguments):
   ```bash
   export NEON_BRANCH_DATABASE_URL="<branch-connection-string>"
   ```
3. Dry-run and verify parity (read-only + rolled-back transaction check for non-concurrent DDL):
   ```bash
   pnpm --filter @onyx/db db:verify -- --url-env=NEON_BRANCH_DATABASE_URL --dry-run=drizzle/00XX_your_migration.sql
   ```
4. Apply the migration to the Neon branch, then re-verify live parity:
   ```bash
   DATABASE_URL="$NEON_BRANCH_DATABASE_URL" pnpm db:migrate
   pnpm --filter @onyx/db db:verify -- --url-env=NEON_BRANCH_DATABASE_URL
   ```
5. Delete the temporary Neon branch after verification.

To automate this in GitHub Actions later, add `NEON_API_KEY` and `NEON_PROJECT_ID` repository secrets and guard the job with `if: ${{ env.NEON_API_KEY != '' }}`.

## 3. Safe SQL Templates

### A. Additive Column / Table / Standard Index (Transactional)

```sql
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE "your_table"
  ADD COLUMN IF NOT EXISTS "new_col" text;
```

### B. `CREATE INDEX CONCURRENTLY` (Hot / Large Tables — Outside Transaction)

Postgres forbids `CONCURRENTLY` inside a transaction block, so do **not** use `BEGIN`/`COMMIT` or `SET LOCAL`:

```sql
SET lock_timeout = '5s';
SET statement_timeout = '10min';

CREATE INDEX CONCURRENTLY IF NOT EXISTS "your_table_col_idx"
  ON "your_table" ("col");
```

Note: `db:verify --dry-run` skips rollback transactions for `CONCURRENTLY` scripts; test those directly on a Neon branch before production.

### C. Expand-and-Contract (Breaking Changes)

Never drop/rename columns or tighten `NOT NULL` / column types in one release:
1. **Expand:** Add the new nullable column/table; deploy code that writes to both old and new.
2. **Backfill:** Backfill existing rows in small batches (`LIMIT 1000`) off-peak so row locks stay brief.
3. **Contract:** Switch reads to the new column; in a follow-up migration annotated with `-- expand-contract: approved`, enforce `NOT NULL` or drop the legacy column.
