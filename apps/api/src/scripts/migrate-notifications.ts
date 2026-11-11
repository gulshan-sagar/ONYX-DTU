import { db } from "@onyx/db";
import { sql } from "drizzle-orm";

async function main() {
  console.log("Creating notifications table if not exists...");
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "notifications" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "organisation_id" uuid REFERENCES "organisations"("id") ON DELETE cascade,
      "user_id" text NOT NULL,
      "target_role" varchar(40),
      "type" varchar(50) NOT NULL,
      "title" varchar(180) NOT NULL,
      "message" text NOT NULL,
      "read" boolean DEFAULT false NOT NULL,
      "action_page" varchar(80),
      "action_label" varchar(80),
      "action_payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );

    CREATE INDEX IF NOT EXISTS "notifications_user_idx" ON "notifications" ("user_id");
    CREATE INDEX IF NOT EXISTS "notifications_org_idx" ON "notifications" ("organisation_id");
    CREATE INDEX IF NOT EXISTS "notifications_user_read_idx" ON "notifications" ("user_id", "read");
    CREATE INDEX IF NOT EXISTS "notifications_created_idx" ON "notifications" ("created_at" DESC);
  `);
  console.log("Successfully created notifications table and indexes!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
