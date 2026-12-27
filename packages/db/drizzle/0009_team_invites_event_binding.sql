-- Phase 3: Event-bound teams, target team size, and team invitation workflow.
-- Purely additive & lock-safe (nullable columns + IF NOT EXISTS).

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

DO $$ BEGIN
  CREATE TYPE "team_invitation_status" AS ENUM ('pending', 'accepted', 'declined', 'cancelled');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "teams"
  ADD COLUMN IF NOT EXISTS "event_id" uuid REFERENCES "events"("id") ON DELETE SET NULL;

ALTER TABLE "teams"
  ADD COLUMN IF NOT EXISTS "target_size" integer;

CREATE INDEX IF NOT EXISTS "teams_event_idx" ON "teams"("event_id");

CREATE TABLE IF NOT EXISTS "team_invitations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organisation_id" uuid NOT NULL REFERENCES "organisations"("id") ON DELETE CASCADE,
  "team_id" uuid NOT NULL REFERENCES "teams"("id") ON DELETE CASCADE,
  "event_id" uuid REFERENCES "events"("id") ON DELETE CASCADE,
  "invited_user_id" text NOT NULL,
  "invited_by_user_id" text NOT NULL,
  "status" "team_invitation_status" NOT NULL DEFAULT 'pending',
  "message" varchar(280),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "responded_at" timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS "team_invitations_pending_unique"
  ON "team_invitations"("team_id", "invited_user_id")
  WHERE "status" = 'pending';

CREATE INDEX IF NOT EXISTS "team_invitations_invited_user_idx"
  ON "team_invitations"("invited_user_id", "status");

CREATE INDEX IF NOT EXISTS "team_invitations_team_idx"
  ON "team_invitations"("team_id");

CREATE INDEX IF NOT EXISTS "team_invitations_event_idx"
  ON "team_invitations"("event_id");
