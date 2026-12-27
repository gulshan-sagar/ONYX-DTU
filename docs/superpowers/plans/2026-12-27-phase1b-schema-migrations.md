# Phase 1B — Tier-2 Schema Migrations & Double-Elimination Engine Plan

> **Classification:** **Tier-2 High-Stakes / Hard-to-Reverse** (modifies live Neon Postgres schema: new columns, enum values, and unique index).  
> **Branch:** `phase1b-schema-migrations` (branched off `main @ d48e6b7`, after merging Phase 1A).  
> **Status:** **Awaiting explicit user confirmation before executing any migration.**

---

## 1. Verified Read-Only Live DB Preflight (`2026-12-27`)

| Check | Result | Implication |
| :--- | :--- | :--- |
| Duplicate `lower(gamer_tag)` rows | **`0`** (`[]`) | Partial unique index is safe with zero data cleanup. |
| Existing `gamer_tag` rows failing `^[a-zA-Z0-9_]{3,24}$` | **`1`** | Do **not** add a DB `CHECK` constraint on `gamer_tag`; keep regex validation in the API layer. |
| Existing `matches` DE columns | **`[]`** | Safe to add `loser_next_match_id`, `loser_next_match_slot`, `bracket_type`. |
| Existing `tournament_game` enum labels | `["tekken7", "fc26", "mortal_kombat1"]` | Safe to add the 5 UI-listed titles (`valorant`, `cs2`, `bgmi`, `r6_siege`, `f1_25`). |
| Existing `double_elimination` tournaments | `1` (`registration_open`, no fixtures yet) | Zero existing DE brackets to backfill or break. |
| Existing `gamer_tag` unique index | **`[]`** | Clean slate for `player_profiles_gamer_tag_lower_unique`. |

---

## 2. Proposed SQL Migration (`packages/db/drizzle/0007_phase1b_de_gamertag_games.sql`)

```sql
-- 1. Expand tournament_game enum (additive, idempotent)
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'valorant';
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'cs2';
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'bgmi';
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'r6_siege';
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'f1_25';

-- 2. Double-elimination bracket columns on matches (nullable/defaulted, safe on existing rows)
ALTER TABLE "matches"
  ADD COLUMN IF NOT EXISTS "bracket_type" varchar(16) NOT NULL DEFAULT 'winners',
  ADD COLUMN IF NOT EXISTS "loser_next_match_id" uuid,
  ADD COLUMN IF NOT EXISTS "loser_next_match_slot" integer;

-- 3. Case-insensitive unique index on non-empty gamer_tag
CREATE UNIQUE INDEX IF NOT EXISTS "player_profiles_gamer_tag_lower_unique"
  ON "player_profiles" (lower("gamer_tag"))
  WHERE "gamer_tag" IS NOT NULL AND btrim("gamer_tag") <> '';
```

> **Note on Postgres `ALTER TYPE ... ADD VALUE`:** Postgres does not allow dropping enum values directly; however, all 5 added labels are purely additive and already used in the frontend. `matches` columns and the unique index are fully reversible via `DROP COLUMN` / `DROP INDEX`.

---

## 3. Execution Plan (After Confirmation)

1. **Migration & Schema (`packages/db/`):**
   - Add `0007_phase1b_de_gamertag_games.sql` and register entry `idx: 7` in `packages/db/drizzle/meta/_journal.json`.
   - Update `packages/db/src/schema.ts`:
     - Expand `tournamentGame` enum with all 8 titles.
     - Add `bracketType`, `loserNextMatchId`, `loserNextMatchSlot` to `matches`.
     - Add `uniqueIndex("player_profiles_gamer_tag_lower_unique")` expression on `playerProfiles`.
   - Apply migration to Neon Postgres (Note: `ALTER TYPE ... ADD VALUE` must run outside a multi-statement transaction if the driver wraps migrations in a transaction — run carefully and verify via `information_schema` & `pg_enum`).
2. **Single Source of Truth Game Catalog (`packages/shared/`):**
   - Export `SUPPORTED_GAMES`, `SupportedGame`, `GAME_CATALOG` (id, label, heroAsset, scoringType) from `packages/shared/src/index.ts`.
   - Consume from `apps/api/src/tournaments/validation.ts`, `apps/api/src/tournaments/scoring.ts` (add clean scoring validators for `valorant`, `cs2`, `bgmi`, `r6_siege`, `f1_25` — best-of / rounds / placement), `apps/api/src/tournaments/routes.ts` error messages, and `apps/api/src/analytics/routes.ts` (fixes `?game=valorant` `500` crash!).
   - Consume labels/assets in `apps/web/src/tournaments/TournamentsView.tsx` & `PodiumModal.tsx`.
3. **API `gamer_tag` Conflict Handling (`apps/api/src/auth/routes.ts`):**
   - Catch Postgres `23505` on `player_profiles_gamer_tag_lower_unique` in `PATCH /api/me/profile` and return a clear `409 Conflict` (`"That gamer tag is already taken."`).
4. **Double-Elimination Engine Repair (`apps/api/src/tournaments/fixture-engine-de.ts`, `progression.ts`, `match-routes.ts`):**
   - Rewrite `fixture-engine-de.ts` to produce mathematically valid bracket sizes (`2`, `3`, `4`, `5`, `6`, `7`, `8`, `16` entrants):
     - Tag every match with `bracketType`: `"winners" | "losers" | "grand_final"`.
     - Correct LB round sizes: e.g. for `bracketSize = 4` (`WB R1: 2 matches`, `WF: 1 match`), `LB R1: 1 match` (receives WB R1 losers), `LF: 1 match` (receives LB R1 winner + WF loser), `GF: 1 match` (receives WF winner + LF winner); for `bracketSize = 8`, `LB R1: 2`, `LB R2: 2` (WB R2 losers drop in), `LB R3: 1`, `LF: 1` (WF loser drops in), `GF: 1`.
     - Set `loserNextMatchId` and `loserNextMatchSlot` on every non-final WB match.
     - Advance byes cleanly (and mark WB R1 bye losers absent so LB matches with only 1 live entrant auto-advance cleanly without stalling!).
   - Update `progression.ts`:
     - Add `advanceDoubleEliminationResult(tx, matchId, winnerRegId, loserRegId)` that advances winner to `nextMatchId`/`nextMatchSlot` AND drops loser to `loserNextMatchId`/`loserNextMatchSlot` (and marks target match `"ready"` when both slots fill).
     - Handle `correct-result` & `walkover` sync when a verified DE result is corrected (update downstream slots cleanly or block if downstream match already completed).
   - Wire `match-routes.ts` `verify-result`, `walkover`, and `correct-result` to call DE progression for `double_elimination`.
5. **Comprehensive TDD Tests & Verification:**
   - Unit tests for DE bracket generation (`2, 3, 4, 5, 8` entrants: verify link integrity, zero orphan slots, loser drops, bye propagation, full completion to Grand Final).
   - Unit tests for `GAME_CATALOG` / `scoring.ts` (all 8 games) and `gamer_tag` `23505` → `409`.
   - Run `pnpm test`, `pnpm typecheck`, `pnpm build`, and verify live DB schema columns/enum/index via read-only query.
   - Update `ONYX_MASTER_PROJECT_DOCUMENTATION.md` (mark Phase 1B complete).

---

## 4. Adversarial Critique & Mitigations

| Risk | Mitigation |
| :--- | :--- |
| **`ALTER TYPE ... ADD VALUE` fails inside a transaction block** | Execute the `ALTER TYPE` statements outside a transaction first (or standalone), then run the `ALTER TABLE` + `CREATE UNIQUE INDEX` statements inside a transaction, and verify idempotency. |
| **Non-power-of-two DE brackets (e.g. 3, 5, 6 entrants) stall in Losers Bracket** | When a WB R1 match is a `bye`, immediately mark its corresponding LB slot as a bye/no-opponent and auto-advance the real loser that lands opposite it so tournaments with 3/5/6 players never hang! |
| **1 existing row has a non-regex `gamer_tag`** | We verified `DUP_GAMER_TAGS = []`. Using `lower(gamer_tag)` without a DB `CHECK` constraint enforces uniqueness with zero risk of migration failure. |
| **Existing `matches` rows in SE/RR tournaments** | `bracket_type` defaults to `'winners'`, and `loser_next_match_id`/`slot` are nullable — zero impact on existing SE/RR matches. |
| **Live production Vercel API deploy timing** | Since we haven't pushed yet, apply migration against the shared Neon DB safely **only with additive/nullable changes**, so the currently deployed `95ab53c` API continues working identically until you choose to push/deploy. |

---

## 5. Rollback Plan

- `DROP INDEX IF EXISTS "player_profiles_gamer_tag_lower_unique";`
- `ALTER TABLE "matches" DROP COLUMN IF EXISTS "loser_next_match_id", DROP COLUMN IF EXISTS "loser_next_match_slot", DROP COLUMN IF EXISTS "bracket_type";`
- Note: The 5 added `tournament_game` enum values are additive and harmless if rolled back in code.
