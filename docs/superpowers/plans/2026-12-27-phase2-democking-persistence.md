# Phase 2 — De-Mocking, Real Persistence & Carried Trade-Off #1 Plan

> **Classification:** **Tier-2 High-Stakes** (adds new Postgres tables for the AI Referee Review Queue, Free Agents, and Station Bookings).  
> **Branch:** `phase2-democking-persistence` (branched off `main @ 23e4514`, after merging Phase 1A + Phase 1B).  
> **Status:** **Awaiting explicit user confirmation before executing migration `0008`.**

---

## 1. Scope & Goals

1. **Resolve Carried Trade-Off #1:** Replace the Phase 0 `409` Elo quarantine on AI Match Analyzer submissions with a **real referee review queue** (`match_result_submissions` table: players submit → referees/organisers approve or reject).
2. **Migrate priority `localStorage`-only modules to Postgres:**
   - **Free Agents (LFT):** `free_agent_listings` table + `GET`/`POST`/`DELETE` API scoped by `organisation_id`.
   - **Station Scrim Booking:** `station_bookings` table linked to real `gaming_stations` rows with overlap prevention.
3. **Eliminate client-side mock/privacy bugs (no extra DB tables):**
   - **Leaderboard:** Remove tamperable `onyx_leaderboard_custom_entries` and hardcoded `"sagar"` identity override.
   - **Contact Directory & Inquiry Form:** Persist org contacts in `organisations.settings.contacts`, remove hardcoded President overwrite, and make inquiry submission honest.
   - **Cookie Consent Enforcement:** Wire `CookieConsentBanner`'s `onOpenPrivacy` prop and gate `eventTracker.ts` behind explicit analytics consent.

*(Deferred to optional Phase 2B: Pick'em Challenge DB tables and full Broadcast Studio OBS WebSocket integration.)*

---

## 2. Proposed SQL Migration (`packages/db/drizzle/0008_phase2_persistence.sql`)

```sql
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
  "status" varchar(16) NOT NULL DEFAULT 'pending', -- pending | approved | rejected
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
  "status" varchar(16) NOT NULL DEFAULT 'active', -- active | closed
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
  "status" varchar(16) NOT NULL DEFAULT 'confirmed', -- confirmed | cancelled
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "station_bookings_interval_check" CHECK ("ends_at" > "starts_at")
);
CREATE INDEX IF NOT EXISTS "sb_org_station_time_idx" ON "station_bookings"("organisation_id", "station_id", "starts_at");
```

> All 3 tables are strictly **additive** (`CREATE TABLE IF NOT EXISTS`). Zero existing tables or rows are modified, so the currently deployed `95ab53c` API stays 100% unaffected.

---

## 3. Execution Order & Verification

1. Apply `0008_phase2_persistence.sql` to Neon Postgres, update `packages/db/src/schema.ts` & `_journal.json`, and verify live table creation.
2. **Task 1 (Trade-Off #1):** API routes + tests + `ScreenshotAnalyzerView.tsx` referee review queue (remove `onyx_analyzer_disputes` & fake Elo mutation).
3. **Task 2:** Free Agents API (`GET`/`POST`/`DELETE`) + `FreeAgentsView.tsx` wired to Postgres (remove `onyx_free_agents_*`).
4. **Task 3:** Station Bookings API (overlap check inside transaction) + `StationBookingTab.tsx` wired to real `gaming_stations`.
5. **Task 4:** De-mock `LeaderboardView.tsx` (remove `onyx_leaderboard_custom_entries` & `"sagar"` override), `organizersStore.ts`/`ContactModal.tsx`, and enforce `CookieConsentBanner` in `eventTracker.ts`.
6. **Task 5:** Run `pnpm build`, `pnpm typecheck`, `pnpm test`, sync `ONYX_MASTER_PROJECT_DOCUMENTATION.md` (closing Trade-Off #1!), and commit cleanly.

---

## 4. Rollback Plan

```sql
DROP TABLE IF EXISTS "station_bookings";
DROP TABLE IF EXISTS "free_agent_listings";
DROP TABLE IF EXISTS "match_result_submissions";
```
