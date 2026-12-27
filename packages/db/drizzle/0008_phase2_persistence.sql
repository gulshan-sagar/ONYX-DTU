-- Phase 2: Real persistence for AI Match Analyzer referee review queue (Trade-Off #1),
-- Free Agents (LFT) listings, and Station Scrim Bookings.

CREATE TABLE IF NOT EXISTS "match_result_submissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organisation_id" uuid NOT NULL REFERENCES "organisations"("id") ON DELETE CASCADE,
  "tournament_id" uuid REFERENCES "tournaments"("id") ON DELETE SET NULL,
  "match_id" uuid REFERENCES "matches"("id") ON DELETE SET NULL,
  "submitted_by_user_id" text NOT NULL,
  "game" "tournament_game" NOT NULL,
  "reported_score" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "ai_summary" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "notes" text,
  "status" varchar(16) NOT NULL DEFAULT 'pending',
  "reviewed_by_user_id" text,
  "review_notes" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "reviewed_at" timestamptz
);
CREATE INDEX IF NOT EXISTS "mrs_org_status_idx" ON "match_result_submissions"("organisation_id", "status");

CREATE TABLE IF NOT EXISTS "free_agent_listings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organisation_id" uuid NOT NULL REFERENCES "organisations"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL,
  "gamer_tag" varchar(40) NOT NULL,
  "game" "tournament_game" NOT NULL,
  "role" varchar(60),
  "rank_label" varchar(60),
  "bio" varchar(280),
  "availability" varchar(120),
  "status" varchar(16) NOT NULL DEFAULT 'active',
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "fal_org_game_idx" ON "free_agent_listings"("organisation_id", "game", "status");

CREATE TABLE IF NOT EXISTS "station_bookings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organisation_id" uuid NOT NULL REFERENCES "organisations"("id") ON DELETE CASCADE,
  "station_id" uuid NOT NULL REFERENCES "gaming_stations"("id") ON DELETE CASCADE,
  "booked_by_user_id" text NOT NULL,
  "title" varchar(120) NOT NULL,
  "starts_at" timestamptz NOT NULL,
  "ends_at" timestamptz NOT NULL,
  "status" varchar(16) NOT NULL DEFAULT 'confirmed',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "station_bookings_interval_check" CHECK ("ends_at" > "starts_at")
);
CREATE INDEX IF NOT EXISTS "sb_org_station_time_idx" ON "station_bookings"("organisation_id", "station_id", "starts_at");
