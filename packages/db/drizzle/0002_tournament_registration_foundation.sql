CREATE TYPE "public"."tournament_game" AS ENUM('tekken7', 'fc26', 'mortal_kombat1');
--> statement-breakpoint
CREATE TYPE "public"."tournament_format" AS ENUM('single_elimination', 'round_robin');
--> statement-breakpoint
CREATE TYPE "public"."tournament_entry_type" AS ENUM('individual', 'team');
--> statement-breakpoint
CREATE TYPE "public"."tournament_status" AS ENUM('draft', 'registration_open', 'registration_closed', 'ready', 'in_progress', 'completed', 'cancelled');
--> statement-breakpoint
CREATE TYPE "public"."registration_status" AS ENUM('confirmed', 'waitlisted', 'cancelled');
--> statement-breakpoint
CREATE TYPE "public"."team_member_role" AS ENUM('captain', 'member');
--> statement-breakpoint
CREATE TABLE "teams" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organisation_id" uuid NOT NULL,
  "name" varchar(80) NOT NULL,
  "tag" varchar(12),
  "captain_user_id" text NOT NULL,
  "created_by_user_id" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "teams_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX "teams_org_name_unique" ON "teams" USING btree ("organisation_id","name");
--> statement-breakpoint
CREATE INDEX "teams_org_idx" ON "teams" USING btree ("organisation_id");
--> statement-breakpoint
CREATE INDEX "teams_captain_idx" ON "teams" USING btree ("captain_user_id");
--> statement-breakpoint
CREATE TABLE "team_members" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "team_id" uuid NOT NULL,
  "user_id" text NOT NULL,
  "role" "team_member_role" DEFAULT 'member' NOT NULL,
  "joined_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "team_members_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX "team_member_user_unique" ON "team_members" USING btree ("team_id","user_id");
--> statement-breakpoint
CREATE INDEX "team_member_user_idx" ON "team_members" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE "tournaments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organisation_id" uuid NOT NULL,
  "event_id" uuid NOT NULL,
  "name" varchar(120) NOT NULL,
  "slug" varchar(140) NOT NULL,
  "game" "tournament_game" NOT NULL,
  "format" "tournament_format" NOT NULL,
  "entry_type" "tournament_entry_type" NOT NULL,
  "status" "tournament_status" DEFAULT 'draft' NOT NULL,
  "capacity" integer,
  "min_team_size" integer DEFAULT 2,
  "max_team_size" integer DEFAULT 5,
  "registration_opens_at" timestamptz,
  "registration_closes_at" timestamptz,
  "settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_by_user_id" text NOT NULL,
  "published_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "tournaments_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade,
  CONSTRAINT "tournaments_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE restrict,
  CONSTRAINT "tournaments_capacity_positive" CHECK ("capacity" IS NULL OR "capacity" > 0),
  CONSTRAINT "tournaments_team_size_valid" CHECK ("min_team_size" IS NULL OR "max_team_size" IS NULL OR ("min_team_size" > 0 AND "max_team_size" >= "min_team_size"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "tournaments_org_slug_unique" ON "tournaments" USING btree ("organisation_id","slug");
--> statement-breakpoint
CREATE INDEX "tournaments_event_idx" ON "tournaments" USING btree ("event_id");
--> statement-breakpoint
CREATE INDEX "tournaments_org_status_idx" ON "tournaments" USING btree ("organisation_id","status");
--> statement-breakpoint
CREATE TABLE "tournament_registrations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organisation_id" uuid NOT NULL,
  "tournament_id" uuid NOT NULL,
  "entry_type" "tournament_entry_type" NOT NULL,
  "participant_user_id" text,
  "team_id" uuid,
  "status" "registration_status" DEFAULT 'confirmed' NOT NULL,
  "registered_by_user_id" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "tournament_registrations_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade,
  CONSTRAINT "tournament_registrations_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE cascade,
  CONSTRAINT "tournament_registrations_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE restrict,
  CONSTRAINT "tournament_registration_entry_target_check" CHECK (("entry_type" = 'individual' AND "participant_user_id" IS NOT NULL AND "team_id" IS NULL) OR ("entry_type" = 'team' AND "team_id" IS NOT NULL AND "participant_user_id" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "tournament_registration_user_unique" ON "tournament_registrations" USING btree ("tournament_id","participant_user_id") WHERE "status" <> 'cancelled';
--> statement-breakpoint
CREATE UNIQUE INDEX "tournament_registration_team_unique" ON "tournament_registrations" USING btree ("tournament_id","team_id") WHERE "status" <> 'cancelled';
--> statement-breakpoint
CREATE INDEX "tournament_registration_org_idx" ON "tournament_registrations" USING btree ("organisation_id");
--> statement-breakpoint
CREATE INDEX "tournament_registration_tournament_status_idx" ON "tournament_registrations" USING btree ("tournament_id","status");
