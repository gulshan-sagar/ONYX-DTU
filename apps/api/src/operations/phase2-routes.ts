/**
 * Phase 2 Persistence Routes:
 * 1. AI Match Analyzer referee review queue (closes Carried Trade-Off #1)
 * 2. Free Agents (LFT) listings backed by Postgres
 * 3. Station Scrim Bookings backed by gaming_stations with overlap prevention
 */
import { Hono } from "hono";
import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import {
  db,
  freeAgentListings,
  gamingStations,
  matchResultSubmissions,
  stationBookings,
} from "@onyx/db";
import { isSupportedGameId, type SupportedGame } from "@onyx/shared";
import { auth } from "../auth/index.js";
import { requireOrganisationPermission } from "../auth/permissions.js";
import { isUuid } from "../auth/role-policy.js";

const routes = new Hono();

const viewOrg = requireOrganisationPermission("org:view");
const verifyScores = requireOrganisationPermission("matches:score_verify");
const viewTeams = requireOrganisationPermission("teams:view");
const viewStations = requireOrganisationPermission("stations:view");

async function getSession(headers: Headers) {
  return auth.api.getSession({ headers });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

// ── Pure validation helpers (exported for unit tests) ────────────────

export function validateBookingInterval(
  startsAtRaw: unknown,
  endsAtRaw: unknown,
): { valid: true; startsAt: Date; endsAt: Date } | { valid: false; error: string } {
  if (typeof startsAtRaw !== "string" || typeof endsAtRaw !== "string") {
    return { valid: false, error: "startsAt and endsAt ISO timestamps are required." };
  }
  const startsAt = new Date(startsAtRaw);
  const endsAt = new Date(endsAtRaw);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return { valid: false, error: "startsAt and endsAt must be valid ISO date strings." };
  }
  if (endsAt <= startsAt) {
    return { valid: false, error: "endsAt must be after startsAt." };
  }
  const maxDurationMs = 12 * 60 * 60 * 1000;
  if (endsAt.getTime() - startsAt.getTime() > maxDurationMs) {
    return { valid: false, error: "A single booking cannot exceed 12 hours." };
  }
  return { valid: true, startsAt, endsAt };
}

export function validateReviewDecision(
  decision: unknown,
): decision is "approved" | "rejected" {
  return decision === "approved" || decision === "rejected";
}

// ── 1. AI Match Analyzer Referee Review Queue (Trade-Off #1) ─────────

routes.post("/:organisationId/analytics/match-submissions", viewOrg, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const orgId = c.get("organisation").id;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Request body must be valid JSON." }, 400);
  }
  if (!isPlainObject(body)) {
    return c.json({ error: "Request body must be a JSON object." }, 400);
  }

  if (!isSupportedGameId(body.game)) {
    return c.json({ error: "A valid supported game is required." }, 400);
  }

  const tournamentId =
    typeof body.tournamentId === "string" && isUuid(body.tournamentId)
      ? body.tournamentId
      : null;
  const matchId =
    typeof body.matchId === "string" && isUuid(body.matchId) ? body.matchId : null;
  const reportedScore = isPlainObject(body.reportedScore) ? body.reportedScore : {};
  const aiSummary = isPlainObject(body.aiSummary) ? body.aiSummary : {};
  const notes =
    typeof body.notes === "string" && body.notes.trim()
      ? body.notes.trim().slice(0, 1000)
      : null;

  const [created] = await db
    .insert(matchResultSubmissions)
    .values({
      organisationId: orgId,
      tournamentId,
      matchId,
      submittedByUserId: session.user.id,
      game: body.game as SupportedGame,
      reportedScore,
      aiSummary,
      notes,
      status: "pending",
    })
    .returning();

  return c.json(
    {
      submission: created,
      message: "Match submission queued for referee verification.",
    },
    201,
  );
});

routes.get("/:organisationId/analytics/match-submissions", viewOrg, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const orgId = c.get("organisation").id;
  const hasPerm = c.get("hasPermission");
  const canReview =
    typeof hasPerm === "function" ? hasPerm("matches:score_verify") : false;

  const statusFilter = c.req.query("status");
  const conditions = [eq(matchResultSubmissions.organisationId, orgId)];
  if (!canReview) {
    conditions.push(eq(matchResultSubmissions.submittedByUserId, session.user.id));
  }
  if (
    statusFilter === "pending" ||
    statusFilter === "approved" ||
    statusFilter === "rejected"
  ) {
    conditions.push(eq(matchResultSubmissions.status, statusFilter));
  }

  const submissions = await db
    .select()
    .from(matchResultSubmissions)
    .where(and(...conditions))
    .orderBy(desc(matchResultSubmissions.createdAt))
    .limit(100);

  return c.json({ submissions, canReview });
});

routes.post(
  "/:organisationId/analytics/match-submissions/:submissionId/review",
  verifyScores,
  async (c) => {
    const session = await getSession(c.req.raw.headers);
    if (!session) return c.json({ error: "Authentication required." }, 401);

    const orgId = c.get("organisation").id;
    const submissionId = c.req.param("submissionId");
    if (!isUuid(submissionId)) {
      return c.json({ error: "Invalid submission UUID." }, 400);
    }

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Request body must be valid JSON." }, 400);
    }
    if (!isPlainObject(body)) {
      return c.json({ error: "Request body must be a JSON object." }, 400);
    }

    if (!validateReviewDecision(body.decision)) {
      return c.json({ error: "decision must be 'approved' or 'rejected'." }, 400);
    }

    const reviewNotes =
      typeof body.reviewNotes === "string" && body.reviewNotes.trim()
        ? body.reviewNotes.trim().slice(0, 1000)
        : null;

    const [updated] = await db
      .update(matchResultSubmissions)
      .set({
        status: body.decision,
        reviewedByUserId: session.user.id,
        reviewNotes,
        reviewedAt: new Date(),
      })
      .where(
        and(
          eq(matchResultSubmissions.id, submissionId),
          eq(matchResultSubmissions.organisationId, orgId),
          eq(matchResultSubmissions.status, "pending"),
        ),
      )
      .returning();

    if (!updated) {
      return c.json(
        { error: "Submission not found or has already been reviewed." },
        409,
      );
    }

    return c.json({ submission: updated });
  },
);

// ── 2. Free Agents (LFT) Listings ────────────────────────────────────

routes.get("/:organisationId/free-agents", viewTeams, async (c) => {
  const orgId = c.get("organisation").id;
  const gameFilter = c.req.query("game");
  const conditions = [
    eq(freeAgentListings.organisationId, orgId),
    eq(freeAgentListings.status, "active"),
  ];
  if (gameFilter && isSupportedGameId(gameFilter)) {
    conditions.push(eq(freeAgentListings.game, gameFilter));
  }

  const listings = await db
    .select()
    .from(freeAgentListings)
    .where(and(...conditions))
    .orderBy(desc(freeAgentListings.createdAt))
    .limit(100);

  return c.json({ listings });
});

routes.post("/:organisationId/free-agents", viewTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const orgId = c.get("organisation").id;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Request body must be valid JSON." }, 400);
  }
  if (!isPlainObject(body)) {
    return c.json({ error: "Request body must be a JSON object." }, 400);
  }

  const gamerTag = typeof body.gamerTag === "string" ? body.gamerTag.trim() : "";
  if (gamerTag.length < 2 || gamerTag.length > 40) {
    return c.json({ error: "gamerTag must be 2 to 40 characters." }, 400);
  }
  if (!isSupportedGameId(body.game)) {
    return c.json({ error: "A valid supported game is required." }, 400);
  }

  const role =
    typeof body.role === "string" && body.role.trim()
      ? body.role.trim().slice(0, 60)
      : null;
  const rankLabel =
    typeof body.rankLabel === "string" && body.rankLabel.trim()
      ? body.rankLabel.trim().slice(0, 60)
      : null;
  const bio =
    typeof body.bio === "string" && body.bio.trim()
      ? body.bio.trim().slice(0, 280)
      : null;
  const availability =
    typeof body.availability === "string" && body.availability.trim()
      ? body.availability.trim().slice(0, 120)
      : null;

  const [created] = await db
    .insert(freeAgentListings)
    .values({
      organisationId: orgId,
      userId: session.user.id,
      gamerTag,
      game: body.game as SupportedGame,
      role,
      rankLabel,
      bio,
      availability,
      status: "active",
    })
    .returning();

  return c.json({ listing: created }, 201);
});

routes.delete("/:organisationId/free-agents/:listingId", viewTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const orgId = c.get("organisation").id;
  const listingId = c.req.param("listingId");
  if (!isUuid(listingId)) {
    return c.json({ error: "Invalid listing UUID." }, 400);
  }

  const [existing] = await db
    .select()
    .from(freeAgentListings)
    .where(
      and(
        eq(freeAgentListings.id, listingId),
        eq(freeAgentListings.organisationId, orgId),
      ),
    )
    .limit(1);

  if (!existing) {
    return c.json({ error: "Free agent listing not found." }, 404);
  }

  const hasPerm = c.get("hasPermission");
  const canManage =
    typeof hasPerm === "function" && hasPerm("tournaments:update");
  if (existing.userId !== session.user.id && !canManage) {
    return c.json({ error: "You can only remove your own listing." }, 403);
  }

  await db
    .update(freeAgentListings)
    .set({ status: "closed" })
    .where(eq(freeAgentListings.id, listingId));

  return c.json({ success: true, id: listingId });
});

// ── 3. Station Scrim Bookings ────────────────────────────────────────

routes.get("/:organisationId/station-bookings", viewStations, async (c) => {
  const orgId = c.get("organisation").id;
  const stationFilter = c.req.query("stationId");
  const conditions = [
    eq(stationBookings.organisationId, orgId),
    eq(stationBookings.status, "confirmed"),
  ];
  if (stationFilter) {
    if (!isUuid(stationFilter)) {
      return c.json({ error: "Invalid stationId UUID." }, 400);
    }
    conditions.push(eq(stationBookings.stationId, stationFilter));
  }

  const bookings = await db
    .select({
      id: stationBookings.id,
      stationId: stationBookings.stationId,
      stationName: gamingStations.name,
      bookedByUserId: stationBookings.bookedByUserId,
      title: stationBookings.title,
      startsAt: stationBookings.startsAt,
      endsAt: stationBookings.endsAt,
      status: stationBookings.status,
      createdAt: stationBookings.createdAt,
    })
    .from(stationBookings)
    .innerJoin(gamingStations, eq(stationBookings.stationId, gamingStations.id))
    .where(and(...conditions))
    .orderBy(stationBookings.startsAt)
    .limit(200);

  return c.json({ bookings });
});

routes.post("/:organisationId/station-bookings", viewStations, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const orgId = c.get("organisation").id;
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Request body must be valid JSON." }, 400);
  }
  if (!isPlainObject(body)) {
    return c.json({ error: "Request body must be a JSON object." }, 400);
  }

  if (typeof body.stationId !== "string" || !isUuid(body.stationId)) {
    return c.json({ error: "Valid stationId UUID is required." }, 400);
  }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length < 2 || title.length > 120) {
    return c.json({ error: "title must be 2 to 120 characters." }, 400);
  }
  const interval = validateBookingInterval(body.startsAt, body.endsAt);
  if (!interval.valid) {
    const failure = interval as { valid: false; error: string };
    return c.json({ error: failure.error }, 400);
  }

  const outcome = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM gaming_stations WHERE id = ${body.stationId} AND organisation_id = ${orgId} FOR UPDATE`,
    );

    const [station] = await tx
      .select({ id: gamingStations.id, status: gamingStations.status })
      .from(gamingStations)
      .where(
        and(
          eq(gamingStations.id, body.stationId as string),
          eq(gamingStations.organisationId, orgId),
        ),
      )
      .limit(1);

    if (!station) {
      return { error: "Station not found in this organisation.", status: 404 as const };
    }
    if (station.status === "maintenance" || station.status === "offline") {
      return {
        error: `Station is currently ${station.status} and cannot be booked.`,
        status: 409 as const,
      };
    }

    const overlaps = await tx
      .select({ id: stationBookings.id })
      .from(stationBookings)
      .where(
        and(
          eq(stationBookings.stationId, station.id),
          eq(stationBookings.status, "confirmed"),
          lt(stationBookings.startsAt, interval.endsAt),
          gt(stationBookings.endsAt, interval.startsAt),
        ),
      )
      .limit(1);

    if (overlaps.length > 0) {
      return {
        error: "This station is already booked during that time window.",
        status: 409 as const,
      };
    }

    const [created] = await tx
      .insert(stationBookings)
      .values({
        organisationId: orgId,
        stationId: station.id,
        bookedByUserId: session.user.id,
        title,
        startsAt: interval.startsAt,
        endsAt: interval.endsAt,
        status: "confirmed",
      })
      .returning();

    return { booking: created, status: 201 as const };
  });

  if ("error" in outcome) {
    return c.json({ error: outcome.error }, outcome.status);
  }
  return c.json({ booking: outcome.booking }, 201);
});

routes.delete("/:organisationId/station-bookings/:bookingId", viewStations, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const orgId = c.get("organisation").id;
  const bookingId = c.req.param("bookingId");
  if (!isUuid(bookingId)) {
    return c.json({ error: "Invalid booking UUID." }, 400);
  }

  const [existing] = await db
    .select()
    .from(stationBookings)
    .where(
      and(
        eq(stationBookings.id, bookingId),
        eq(stationBookings.organisationId, orgId),
      ),
    )
    .limit(1);

  if (!existing) {
    return c.json({ error: "Booking not found." }, 404);
  }

  const hasPerm = c.get("hasPermission");
  const canManage = typeof hasPerm === "function" && hasPerm("stations:manage");
  if (existing.bookedByUserId !== session.user.id && !canManage) {
    return c.json({ error: "You can only cancel your own bookings." }, 403);
  }

  await db
    .update(stationBookings)
    .set({ status: "cancelled" })
    .where(eq(stationBookings.id, bookingId));

  return c.json({ success: true, id: bookingId });
});

export { routes as phase2Routes };
