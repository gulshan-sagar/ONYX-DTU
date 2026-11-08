CREATE TABLE IF NOT EXISTS "announcements" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organisation_id" uuid NOT NULL REFERENCES "organisations"("id") ON DELETE cascade,
  "event_id" uuid REFERENCES "events"("id") ON DELETE cascade,
  "tournament_id" uuid REFERENCES "tournaments"("id") ON DELETE cascade,
  "title" varchar(140) NOT NULL,
  "content" text NOT NULL,
  "type" varchar(30) DEFAULT 'broadcast' NOT NULL,
  "is_pinned" boolean DEFAULT false NOT NULL,
  "created_by_user_id" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "announcements_org_idx" ON "announcements" ("organisation_id");
CREATE INDEX IF NOT EXISTS "announcements_event_idx" ON "announcements" ("event_id");
