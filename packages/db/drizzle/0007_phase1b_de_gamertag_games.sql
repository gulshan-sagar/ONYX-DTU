-- Phase 1B: Expand tournament_game enum, add double-elimination columns on matches,
-- and add case-insensitive unique index on non-empty player_profiles.gamer_tag.

-- 1. Expand tournament_game enum (run outside a transaction block in Postgres)
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'valorant';
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'cs2';
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'bgmi';
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'r6_siege';
ALTER TYPE "tournament_game" ADD VALUE IF NOT EXISTS 'f1_25';

-- 2. Double-elimination bracket columns on matches (nullable / defaulted)
ALTER TABLE "matches"
  ADD COLUMN IF NOT EXISTS "bracket_type" varchar(16) NOT NULL DEFAULT 'winners',
  ADD COLUMN IF NOT EXISTS "loser_next_match_id" uuid,
  ADD COLUMN IF NOT EXISTS "loser_next_match_slot" integer;

-- 3. Case-insensitive unique index on non-empty gamer_tag
CREATE UNIQUE INDEX IF NOT EXISTS "player_profiles_gamer_tag_lower_unique"
  ON "player_profiles" (lower("gamer_tag"))
  WHERE "gamer_tag" IS NOT NULL AND btrim("gamer_tag") <> '';
