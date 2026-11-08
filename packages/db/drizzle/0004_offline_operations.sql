-- Day 6: Offline Event Operations - Gaming Stations and Participant Check-ins

CREATE TABLE "gaming_stations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organisation_id" uuid NOT NULL,
  "name" varchar(80) NOT NULL,
  "station_type" varchar(40) DEFAULT 'console' NOT NULL,
  "status" varchar(30) DEFAULT 'available' NOT NULL,
  "current_match_id" uuid,
  "notes" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "gaming_stations_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX "gaming_stations_org_name_unique" ON "gaming_stations" USING btree ("organisation_id","name");
--> statement-breakpoint
CREATE INDEX "gaming_stations_org_idx" ON "gaming_stations" USING btree ("organisation_id");
--> statement-breakpoint

CREATE TABLE "check_ins" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organisation_id" uuid NOT NULL,
  "event_id" uuid NOT NULL,
  "tournament_id" uuid,
  "user_id" text NOT NULL,
  "registration_id" uuid,
  "method" varchar(20) DEFAULT 'manual' NOT NULL,
  "checked_in_by_user_id" text NOT NULL,
  "checked_in_at" timestamptz DEFAULT now() NOT NULL,
  "notes" text,
  CONSTRAINT "check_ins_organisation_id_organisations_id_fk" FOREIGN KEY ("organisation_id") REFERENCES "public"."organisations"("id") ON DELETE cascade,
  CONSTRAINT "check_ins_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade,
  CONSTRAINT "check_ins_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE cascade,
  CONSTRAINT "check_ins_registration_id_tournament_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."tournament_registrations"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX "check_in_event_user_unique" ON "check_ins" USING btree ("event_id","user_id");
--> statement-breakpoint
CREATE INDEX "check_ins_org_idx" ON "check_ins" USING btree ("organisation_id");
--> statement-breakpoint
CREATE INDEX "check_ins_event_idx" ON "check_ins" USING btree ("event_id");
