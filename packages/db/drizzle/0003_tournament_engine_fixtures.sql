-- Day 2: Tournament engine, fixtures, matches, results and audit log
-- This migration adds the tables needed for fixture generation, match management,
-- game-specific scoring and result verification.

CREATE TYPE "public"."match_status" AS ENUM('scheduled', 'ready', 'in_progress', 'completed', 'cancelled', 'bye');
--> statement-breakpoint
CREATE TYPE "public"."match_result_status" AS ENUM('pending', 'submitted', 'verified', 'disputed', 'corrected');
--> statement-breakpoint

-- Tournament Rounds
CREATE TABLE "tournament_rounds" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tournament_id" uuid NOT NULL,
  "round_number" integer NOT NULL,
  "name" varchar(120),
  "bracket_version" integer DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "tournament_rounds_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX "tournament_round_unique" ON "tournament_rounds" USING btree ("tournament_id","round_number","bracket_version");
--> statement-breakpoint
CREATE INDEX "tournament_rounds_tournament_idx" ON "tournament_rounds" USING btree ("tournament_id");
--> statement-breakpoint

-- Matches
CREATE TABLE "matches" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tournament_id" uuid NOT NULL,
  "organisation_id" uuid NOT NULL,
  "round_id" uuid NOT NULL,
  "match_number" integer NOT NULL,
  "status" "match_status" DEFAULT 'scheduled' NOT NULL,
  "scheduled_at" timestamptz,
  "started_at" timestamptz,
  "completed_at" timestamptz,
  "station_name" varchar(80),
  "next_match_id" uuid,
  "next_match_slot" integer,
  "notes" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "matches_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE cascade,
  CONSTRAINT "matches_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade,
  CONSTRAINT "matches_round_id_tournament_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."tournament_rounds"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX "match_tournament_number_unique" ON "matches" USING btree ("tournament_id","match_number");
--> statement-breakpoint
CREATE INDEX "matches_tournament_idx" ON "matches" USING btree ("tournament_id");
--> statement-breakpoint
CREATE INDEX "matches_round_idx" ON "matches" USING btree ("round_id");
--> statement-breakpoint
CREATE INDEX "matches_status_idx" ON "matches" USING btree ("tournament_id","status");
--> statement-breakpoint

-- Match Participants
CREATE TABLE "match_participants" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "match_id" uuid NOT NULL,
  "registration_id" uuid,
  "seed" integer,
  "slot" integer NOT NULL,
  "is_winner" boolean,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "match_participants_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade,
  CONSTRAINT "match_participants_registration_id_tournament_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."tournament_registrations"("id") ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX "match_participant_slot_unique" ON "match_participants" USING btree ("match_id","slot");
--> statement-breakpoint
CREATE INDEX "match_participants_match_idx" ON "match_participants" USING btree ("match_id");
--> statement-breakpoint
CREATE INDEX "match_participants_registration_idx" ON "match_participants" USING btree ("registration_id");
--> statement-breakpoint

-- Match Results
CREATE TABLE "match_results" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "match_id" uuid NOT NULL UNIQUE,
  "winner_registration_id" uuid,
  "status" "match_result_status" DEFAULT 'pending' NOT NULL,
  "score_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "submitted_by_user_id" text,
  "verified_by_user_id" text,
  "submitted_at" timestamptz,
  "verified_at" timestamptz,
  "notes" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "match_results_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade,
  CONSTRAINT "match_results_winner_registration_id_tournament_registrations_id_fk" FOREIGN KEY ("winner_registration_id") REFERENCES "public"."tournament_registrations"("id") ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX "match_results_match_idx" ON "match_results" USING btree ("match_id");
--> statement-breakpoint
CREATE INDEX "match_results_status_idx" ON "match_results" USING btree ("status");
--> statement-breakpoint

-- Result Audit Log
CREATE TABLE "result_audit_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "match_id" uuid NOT NULL,
  "action" varchar(40) NOT NULL,
  "previous_score_data" jsonb,
  "new_score_data" jsonb,
  "previous_winner_registration_id" uuid,
  "new_winner_registration_id" uuid,
  "performed_by_user_id" text NOT NULL,
  "reason" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "result_audit_log_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX "result_audit_match_idx" ON "result_audit_log" USING btree ("match_id");
--> statement-breakpoint
CREATE INDEX "result_audit_time_idx" ON "result_audit_log" USING btree ("created_at");
