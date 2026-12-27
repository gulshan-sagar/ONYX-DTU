/**
 * Day 2 Match & Fixture Routes
 *
 * Endpoints for:
 * - Fixture generation (single-elimination & round-robin)
 * - Tournament status transitions
 * - Match listing and details
 * - Match scheduling and station assignment
 * - Result submission and verification
 * - Winner progression
 * - Round-robin standings
 * - Result correction with audit trail
 */
import { Hono } from "hono";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  db,
  matches,
  matchParticipants,
  matchResults,
  playerProfiles,
  resultAuditLog,
  teamMembers,
  teams,
  tournamentRegistrations,
  tournamentRounds,
  tournaments,
} from "@onyx/db";
import { requireOrganisationPermission } from "../auth/permissions.js";
import { auth } from "../auth/index.js";
import { isUuid } from "../auth/role-policy.js";
import { isPlainObject } from "./validation.js";
import { generateSingleEliminationFixtures } from "./fixture-engine-se.js";
import { generateRoundRobinFixtures } from "./fixture-engine-rr.js";
import { generateDoubleEliminationFixtures } from "./fixture-engine-de.js";
import { createNotification } from "../services/notifications.js";
import { validateGameScore } from "./scoring.js";
import {
  advanceDoubleEliminationResult,
  advanceSingleEliminationWinner,
  computeRoundRobinStandings,
  syncDownstreamOnResultCorrection,
} from "./progression.js";

const routes = new Hono();
const viewMatches = requireOrganisationPermission("matches:view");
const manageTournaments = requireOrganisationPermission("tournaments:update");
const generateFixtures = requireOrganisationPermission("matches:generate_fixtures");
const rescheduleMatches = requireOrganisationPermission("matches:reschedule");
const submitMatchScore = requireOrganisationPermission("matches:score_submit");
const verifyMatchScore = requireOrganisationPermission("matches:score_verify");
const disputeMatch = requireOrganisationPermission("matches:dispute");
const correctMatchResult = requireOrganisationPermission("matches:correct");

async function getSession(headers: Headers) {
  return auth.api.getSession({ headers });
}

// ═══════════════════════════════════════════════════════════════════════
// TOURNAMENT STATUS TRANSITIONS
// ═══════════════════════════════════════════════════════════════════════

/**
 * POST /:organisationId/tournaments/:tournamentId/close-registration
 * Transitions tournament from registration_open → registration_closed.
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/close-registration",
  manageTournaments,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    if (!isUuid(tournamentId)) {
      return c.json({ error: "A valid tournamentId UUID is required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    const [tournament] = await db
      .select()
      .from(tournaments)
      .where(
        and(
          eq(tournaments.id, tournamentId),
          eq(tournaments.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!tournament) {
      return c.json({ error: "Tournament not found in this organisation." }, 404);
    }

    if (tournament.status !== "registration_open") {
      return c.json(
        { error: `Cannot close registration. Current status: ${tournament.status}` },
        409,
      );
    }

    const [updated] = await db
      .update(tournaments)
      .set({ status: "registration_closed", updatedAt: new Date() })
      .where(eq(tournaments.id, tournamentId))
      .returning();

    return c.json({ tournament: updated });
  },
);

/**
 * POST /:organisationId/tournaments/:tournamentId/mark-ready
 * Transitions tournament from registration_closed → ready.
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/mark-ready",
  manageTournaments,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    if (!isUuid(tournamentId)) {
      return c.json({ error: "A valid tournamentId UUID is required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    const [tournament] = await db
      .select()
      .from(tournaments)
      .where(
        and(
          eq(tournaments.id, tournamentId),
          eq(tournaments.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!tournament) {
      return c.json({ error: "Tournament not found in this organisation." }, 404);
    }

    if (tournament.status !== "registration_closed") {
      return c.json(
        { error: `Cannot mark as ready. Current status: ${tournament.status}` },
        409,
      );
    }

    const [updated] = await db
      .update(tournaments)
      .set({ status: "ready", updatedAt: new Date() })
      .where(eq(tournaments.id, tournamentId))
      .returning();

    return c.json({ tournament: updated });
  },
);

// ═══════════════════════════════════════════════════════════════════════
// FIXTURE GENERATION
// ═══════════════════════════════════════════════════════════════════════

/**
 * POST /:organisationId/tournaments/:tournamentId/generate-fixtures
 * Generates fixtures for the tournament based on its format.
 * Tournament must be in 'ready' or 'registration_closed' status.
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/generate-fixtures",
  generateFixtures,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    if (!isUuid(tournamentId)) {
      return c.json({ error: "A valid tournamentId UUID is required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    // Look up the tournament to determine its format
    const [tournament] = await db
      .select()
      .from(tournaments)
      .where(
        and(
          eq(tournaments.id, tournamentId),
          eq(tournaments.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!tournament) {
      return c.json({ error: "Tournament not found in this organisation." }, 404);
    }

    try {
      let result;

      if (tournament.format === "single_elimination") {
        result = await db.transaction(async (tx) => {
          return generateSingleEliminationFixtures(tx, tournamentId, organisationId);
        });
      } else if (tournament.format === "round_robin") {
        result = await db.transaction(async (tx) => {
          return generateRoundRobinFixtures(tx, tournamentId, organisationId);
        });
      } else if (tournament.format === "double_elimination") {
        result = await db.transaction(async (tx) => {
          return generateDoubleEliminationFixtures(tx, tournamentId, organisationId);
        });
      } else {
        return c.json({ error: `Unsupported tournament format: ${tournament.format}` }, 400);
      }

      createNotification({
        organisationId: c.req.param("organisationId"),
        targetRole: "all",
        type: "tournament_update",
        title: `Fixtures Generated: ${tournament.name}`,
        message: `Tournament brackets and matches are now live. Check your schedule.`,
        actionPage: "Tournaments",
        actionLabel: "View Brackets",
        actionPayload: { tournamentId },
      }).catch(() => {});

      return c.json(
        {
          message: "Fixtures generated successfully.",
          summary: result,
        },
        201,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Fixture generation failed.";
      return c.json({ error: message }, 409);
    }
  },
);

// ═══════════════════════════════════════════════════════════════════════
// MATCH LISTING & DETAILS
// ═══════════════════════════════════════════════════════════════════════

/**
 * GET /:organisationId/tournaments/:tournamentId/rounds
 * List all rounds for a tournament with their matches.
 */
routes.get(
  "/:organisationId/tournaments/:tournamentId/rounds",
  viewMatches,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    if (!isUuid(tournamentId)) {
      return c.json({ error: "A valid tournamentId UUID is required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    const [tournament] = await db
      .select({ id: tournaments.id })
      .from(tournaments)
      .where(
        and(
          eq(tournaments.id, tournamentId),
          eq(tournaments.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!tournament) {
      return c.json({ error: "Tournament not found in this organisation." }, 404);
    }

    const rounds = await db
      .select()
      .from(tournamentRounds)
      .where(eq(tournamentRounds.tournamentId, tournamentId))
      .orderBy(asc(tournamentRounds.roundNumber));

    return c.json({ rounds });
  },
);

/**
 * GET /:organisationId/tournaments/:tournamentId/matches
 * List all matches for a tournament with participants and results.
 */
routes.get(
  "/:organisationId/tournaments/:tournamentId/matches",
  viewMatches,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    if (!isUuid(tournamentId)) {
      return c.json({ error: "A valid tournamentId UUID is required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    const [tournament] = await db
      .select({ id: tournaments.id })
      .from(tournaments)
      .where(
        and(
          eq(tournaments.id, tournamentId),
          eq(tournaments.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!tournament) {
      return c.json({ error: "Tournament not found in this organisation." }, 404);
    }

    // Get matches with round info
    const matchList = await db
      .select({
        id: matches.id,
        matchNumber: matches.matchNumber,
        status: matches.status,
        scheduledAt: matches.scheduledAt,
        startedAt: matches.startedAt,
        completedAt: matches.completedAt,
        stationName: matches.stationName,
        nextMatchId: matches.nextMatchId,
        nextMatchSlot: matches.nextMatchSlot,
        notes: matches.notes,
        roundId: matches.roundId,
        roundNumber: tournamentRounds.roundNumber,
        roundName: tournamentRounds.name,
      })
      .from(matches)
      .innerJoin(tournamentRounds, eq(matches.roundId, tournamentRounds.id))
      .where(eq(matches.tournamentId, tournamentId))
      .orderBy(asc(tournamentRounds.roundNumber), asc(matches.matchNumber));

    // Enrich with participants and results
    const enrichedMatches = await Promise.all(
      matchList.map(async (match) => {
        const participants = await db
          .select({
            id: matchParticipants.id,
            registrationId: matchParticipants.registrationId,
            slot: matchParticipants.slot,
            seed: matchParticipants.seed,
            isWinner: matchParticipants.isWinner,
            teamName: teams.name,
            participantName: playerProfiles.displayName,
            gamerTag: playerProfiles.gamerTag,
            avatarUrl: playerProfiles.avatarUrl,
          })
          .from(matchParticipants)
          .leftJoin(
            tournamentRegistrations,
            eq(matchParticipants.registrationId, tournamentRegistrations.id),
          )
          .leftJoin(teams, eq(tournamentRegistrations.teamId, teams.id))
          .leftJoin(
            playerProfiles,
            eq(tournamentRegistrations.participantUserId, playerProfiles.userId),
          )
          .where(eq(matchParticipants.matchId, match.id))
          .orderBy(asc(matchParticipants.slot));

        const [result] = await db
          .select()
          .from(matchResults)
          .where(eq(matchResults.matchId, match.id))
          .limit(1);

        return {
          ...match,
          participants,
          result: result || null,
        };
      }),
    );

    return c.json({ matches: enrichedMatches });
  },
);

/**
 * GET /:organisationId/tournaments/:tournamentId/matches/:matchId
 * Get a single match with full details.
 */
routes.get(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId",
  viewMatches,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    const [match] = await db
      .select({
        id: matches.id,
        matchNumber: matches.matchNumber,
        status: matches.status,
        scheduledAt: matches.scheduledAt,
        startedAt: matches.startedAt,
        completedAt: matches.completedAt,
        stationName: matches.stationName,
        nextMatchId: matches.nextMatchId,
        nextMatchSlot: matches.nextMatchSlot,
        notes: matches.notes,
        roundId: matches.roundId,
        roundNumber: tournamentRounds.roundNumber,
        roundName: tournamentRounds.name,
      })
      .from(matches)
      .innerJoin(tournamentRounds, eq(matches.roundId, tournamentRounds.id))
      .where(
        and(
          eq(matches.id, matchId),
          eq(matches.tournamentId, tournamentId),
          eq(matches.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!match) {
      return c.json({ error: "Match not found." }, 404);
    }

    const participants = await db
      .select({
        id: matchParticipants.id,
        registrationId: matchParticipants.registrationId,
        slot: matchParticipants.slot,
        seed: matchParticipants.seed,
        isWinner: matchParticipants.isWinner,
        teamName: teams.name,
        participantName: playerProfiles.displayName,
        gamerTag: playerProfiles.gamerTag,
        avatarUrl: playerProfiles.avatarUrl,
      })
      .from(matchParticipants)
      .leftJoin(
        tournamentRegistrations,
        eq(matchParticipants.registrationId, tournamentRegistrations.id),
      )
      .leftJoin(teams, eq(tournamentRegistrations.teamId, teams.id))
      .leftJoin(
        playerProfiles,
        eq(tournamentRegistrations.participantUserId, playerProfiles.userId),
      )
      .where(eq(matchParticipants.matchId, matchId))
      .orderBy(asc(matchParticipants.slot));

    const [result] = await db
      .select()
      .from(matchResults)
      .where(eq(matchResults.matchId, matchId))
      .limit(1);

    const auditHistory = await db
      .select()
      .from(resultAuditLog)
      .where(eq(resultAuditLog.matchId, matchId))
      .orderBy(desc(resultAuditLog.createdAt));

    return c.json({
      match: {
        ...match,
        participants,
        result: result || null,
        auditHistory,
      },
    });
  },
);

// ═══════════════════════════════════════════════════════════════════════
// MATCH SCHEDULING & STATION ASSIGNMENT
// ═══════════════════════════════════════════════════════════════════════

/**
 * PATCH /:organisationId/tournaments/:tournamentId/matches/:matchId/participants
 * Owner/Admin/Organiser override to change match pairings (swap rival in slot 1 or 2).
 */
routes.patch(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId/participants",
  rescheduleMatches,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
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

    const slot = body.slot;
    const rawRegistrationId = body.registrationId;
    if (slot !== 1 && slot !== 2) {
      return c.json({ error: "slot must be 1 or 2." }, 400);
    }
    let registrationId: string | null;
    if (rawRegistrationId === null) {
      registrationId = null;
    } else if (typeof rawRegistrationId === "string" && isUuid(rawRegistrationId)) {
      registrationId = rawRegistrationId;
    } else {
      return c.json({ error: "registrationId must be a valid UUID or null." }, 400);
    }

    const organisationId = c.get("organisation").id;

    const [match] = await db
      .select()
      .from(matches)
      .where(
        and(
          eq(matches.id, matchId),
          eq(matches.tournamentId, tournamentId),
          eq(matches.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!match) {
      return c.json({ error: "Match not found." }, 404);
    }

    if (match.status === "completed" || match.status === "cancelled" || match.status === "bye") {
      return c.json({ error: "Cannot change participants on a completed, cancelled, or bye match." }, 409);
    }

    if (registrationId !== null) {
      const [reg] = await db
        .select({ id: tournamentRegistrations.id })
        .from(tournamentRegistrations)
        .where(
          and(
            eq(tournamentRegistrations.id, registrationId),
            eq(tournamentRegistrations.tournamentId, tournamentId),
            eq(tournamentRegistrations.organisationId, organisationId),
          ),
        )
        .limit(1);

      if (!reg) {
        return c.json({ error: "Registration not found in this tournament." }, 404);
      }
    }

    const existingRows = await db
      .select()
      .from(matchParticipants)
      .where(eq(matchParticipants.matchId, matchId));

    const targetRow = existingRows.find((r) => r.slot === slot);
    if (targetRow) {
      await db
        .update(matchParticipants)
        .set({ registrationId })
        .where(eq(matchParticipants.id, targetRow.id));
    } else if (registrationId !== null) {
      await db.insert(matchParticipants).values({
        matchId,
        slot,
        registrationId,
      });
    }

    const updatedRows = await db
      .select()
      .from(matchParticipants)
      .where(eq(matchParticipants.matchId, matchId));

    const filledCount = updatedRows.filter((r) => Boolean(r.registrationId)).length;
    if (match.status === "scheduled" && filledCount === 2) {
      await db
        .update(matches)
        .set({ status: "ready", updatedAt: new Date() })
        .where(eq(matches.id, matchId));
    }

    return c.json({ matchId, participants: updatedRows });
  },
);

/**
 * PATCH /:organisationId/tournaments/:tournamentId/matches/:matchId/schedule
 * Assign scheduled time and/or station to a match.
 */
routes.patch(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId/schedule",
  rescheduleMatches,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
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

    const organisationId = c.get("organisation").id;

    const [match] = await db
      .select()
      .from(matches)
      .where(
        and(
          eq(matches.id, matchId),
          eq(matches.tournamentId, tournamentId),
          eq(matches.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!match) {
      return c.json({ error: "Match not found." }, 404);
    }

    if (match.status === "completed" || match.status === "cancelled" || match.status === "bye") {
      return c.json({ error: "Cannot schedule a completed, cancelled, or bye match." }, 409);
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };

    if ("scheduledAt" in body) {
      if (body.scheduledAt === null) {
        updates.scheduledAt = null;
      } else if (typeof body.scheduledAt === "string") {
        const date = new Date(body.scheduledAt as string);
        if (Number.isNaN(date.getTime())) {
          return c.json({ error: "scheduledAt must be a valid ISO date." }, 400);
        }
        updates.scheduledAt = date;
      } else {
        return c.json({ error: "scheduledAt must be a date string or null." }, 400);
      }
    }

    if ("stationName" in body) {
      if (body.stationName !== null && typeof body.stationName !== "string") {
        return c.json({ error: "stationName must be a string or null." }, 400);
      }
      if (typeof body.stationName === "string" && body.stationName.length > 80) {
        return c.json({ error: "stationName must be 80 characters or fewer." }, 400);
      }
      updates.stationName = body.stationName;
    }

    if ("notes" in body) {
      if (body.notes !== null && typeof body.notes !== "string") {
        return c.json({ error: "notes must be a string or null." }, 400);
      }
      updates.notes = body.notes;
    }

    if (Object.keys(updates).length === 1) {
      return c.json({ error: "Provide at least one field to update." }, 400);
    }

    const [updated] = await db
      .update(matches)
      .set(updates as never)
      .where(eq(matches.id, matchId))
      .returning();

    return c.json({ match: updated });
  },
);

/**
 * POST /:organisationId/tournaments/:tournamentId/matches/:matchId/start
 * Transition match status to in_progress.
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId/start",
  submitMatchScore,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    const [match] = await db
      .select()
      .from(matches)
      .where(
        and(
          eq(matches.id, matchId),
          eq(matches.tournamentId, tournamentId),
          eq(matches.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!match) {
      return c.json({ error: "Match not found." }, 404);
    }

    if (match.status !== "scheduled" && match.status !== "ready") {
      return c.json(
        { error: `Cannot start match. Current status: ${match.status}` },
        409,
      );
    }

    const [updated] = await db
      .update(matches)
      .set({ status: "in_progress", startedAt: new Date(), updatedAt: new Date() })
      .where(eq(matches.id, matchId))
      .returning();

    return c.json({ match: updated });
  },
);

// ═══════════════════════════════════════════════════════════════════════
// RESULT SUBMISSION & VERIFICATION
// ═══════════════════════════════════════════════════════════════════════

/**
 * POST /:organisationId/tournaments/:tournamentId/matches/:matchId/submit-result
 * Admin/organiser/referee submits a match result with game-specific scoring.
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId/submit-result",
  submitMatchScore,
  async (c) => {
    const session = await getSession(c.req.raw.headers);
    if (!session) {
      return c.json({ error: "Authentication required." }, 401);
    }

    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
    }

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Request body must be valid JSON." }, 400);
    }

    if (!isPlainObject(body) || !isPlainObject(body.scoreData)) {
      return c.json({ error: "Request body must include a scoreData object." }, 400);
    }

    const organisationId = c.get("organisation").id;

    try {
      const result = await db.transaction(async (tx) => {
        // Lock match
        await tx.execute(
          sql`SELECT id FROM matches WHERE id = ${matchId} AND tournament_id = ${tournamentId} FOR UPDATE`,
        );

        const [match] = await tx
          .select()
          .from(matches)
          .where(
            and(
              eq(matches.id, matchId),
              eq(matches.tournamentId, tournamentId),
              eq(matches.organisationId, organisationId),
            ),
          )
          .limit(1);

        if (!match) {
          return { error: "Match not found.", status: 404 as const };
        }

        if (match.status === "bye" || match.status === "cancelled") {
          return { error: "Cannot submit result for a bye or cancelled match.", status: 409 as const };
        }

        // Get tournament for game info
        const [tournament] = await tx
          .select()
          .from(tournaments)
          .where(eq(tournaments.id, tournamentId))
          .limit(1);

        if (!tournament) {
          return { error: "Tournament not found.", status: 404 as const };
        }

        // Get existing result
        const [existingResult] = await tx
          .select()
          .from(matchResults)
          .where(eq(matchResults.matchId, matchId))
          .limit(1);

        if (existingResult && existingResult.status === "verified") {
          return {
            error: "This match result has already been verified. Use the correction endpoint to modify it.",
            status: 409 as const,
          };
        }

        // Get participants
        const participants = await tx
          .select()
          .from(matchParticipants)
          .where(eq(matchParticipants.matchId, matchId))
          .orderBy(asc(matchParticipants.slot));

        const filledParticipants = participants.filter((p) => p.registrationId);
        if (filledParticipants.length !== 2) {
          return {
            error: "Both participants must be assigned before submitting a result.",
            status: 409 as const,
          };
        }

        const p1RegId = filledParticipants[0].registrationId!;
        const p2RegId = filledParticipants[1].registrationId!;

        // Validate score
        const isKnockout =
          tournament.format === "single_elimination" ||
          tournament.format === "double_elimination";
        const validation = validateGameScore(
          tournament.game,
          body.scoreData as Record<string, unknown>,
          p1RegId,
          p2RegId,
          tournament.settings as Record<string, unknown>,
          isKnockout,
        );

        if (!validation.valid) {
          return { error: validation.error!, status: 400 as const };
        }

        // Update or create result
        if (existingResult) {
          await tx
            .update(matchResults)
            .set({
              scoreData: validation.normalisedScore,
              winnerRegistrationId: validation.winnerId || null,
              status: "submitted",
              submittedByUserId: session.user.id,
              submittedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(matchResults.id, existingResult.id));
        } else {
          await tx.insert(matchResults).values({
            matchId,
            scoreData: validation.normalisedScore,
            winnerRegistrationId: validation.winnerId || null,
            status: "submitted",
            submittedByUserId: session.user.id,
            submittedAt: new Date(),
          });
        }

        // Sync downstream bracket slots when SE/DE winner changes
        if (
          validation.winnerId &&
          validation.winnerId !== existingResult?.winnerRegistrationId &&
          (tournament.format === "single_elimination" || tournament.format === "double_elimination")
        ) {
          const syncRes = await syncDownstreamOnResultCorrection(
            tx,
            matchId,
            validation.winnerId,
          );
          if (syncRes.error) {
            return { error: syncRes.error, status: 409 as const };
          }
        }

        // Audit log
        await tx.insert(resultAuditLog).values({
          matchId,
          action: "submitted",
          previousScoreData: existingResult?.scoreData as Record<string, unknown> || null,
          newScoreData: validation.normalisedScore,
          previousWinnerRegistrationId: existingResult?.winnerRegistrationId || null,
          newWinnerRegistrationId: validation.winnerId || null,
          performedByUserId: session.user.id,
        });

        const [updatedResult] = await tx
          .select()
          .from(matchResults)
          .where(eq(matchResults.matchId, matchId))
          .limit(1);

        return { result: updatedResult, status: 200 as const };
      });

      if ("error" in result) {
        return c.json({ error: result.error }, result.status);
      }

      createNotification({
        organisationId,
        targetRole: "referee",
        type: "match_assignment",
        title: "Match Score Submitted",
        message: `Score submitted for Match. Verification review required.`,
        actionPage: "Matches",
        actionLabel: "Verify Score",
        actionPayload: { tournamentId, matchId },
      }).catch(() => {});

      return c.json({ result: result.result });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Result submission failed.";
      return c.json({ error: message }, 500);
    }
  },
);

/**
 * POST /:organisationId/tournaments/:tournamentId/matches/:matchId/verify-result
 * Match staff (owner, admin, organiser, referee) verifies a submitted result, triggering winner progression.
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId/verify-result",
  verifyMatchScore,
  async (c) => {
    const session = await getSession(c.req.raw.headers);
    if (!session) {
      return c.json({ error: "Authentication required." }, 401);
    }

    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    try {
      const outcome = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT id FROM matches WHERE id = ${matchId} AND tournament_id = ${tournamentId} FOR UPDATE`,
        );

        const [match] = await tx
          .select()
          .from(matches)
          .where(
            and(
              eq(matches.id, matchId),
              eq(matches.tournamentId, tournamentId),
              eq(matches.organisationId, organisationId),
            ),
          )
          .limit(1);

        if (!match) {
          return { error: "Match not found.", status: 404 as const };
        }

        const [result] = await tx
          .select()
          .from(matchResults)
          .where(eq(matchResults.matchId, matchId))
          .limit(1);

        if (!result) {
          return { error: "No result to verify.", status: 404 as const };
        }

        if (result.status === "verified") {
          return { error: "Result is already verified.", status: 409 as const };
        }

        if (result.status !== "submitted") {
          return {
            error: `Cannot verify result with status: ${result.status}. Submit a result first.`,
            status: 409 as const,
          };
        }

        // Verify the result
        await tx
          .update(matchResults)
          .set({
            status: "verified",
            verifiedByUserId: session.user.id,
            verifiedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(matchResults.id, result.id));

        // Audit log
        await tx.insert(resultAuditLog).values({
          matchId,
          action: "verified",
          newScoreData: result.scoreData as Record<string, unknown>,
          newWinnerRegistrationId: result.winnerRegistrationId,
          performedByUserId: session.user.id,
        });

        // Get tournament to determine progression type
        const [tournament] = await tx
          .select()
          .from(tournaments)
          .where(eq(tournaments.id, tournamentId))
          .limit(1);

        let progression = null;

        if (
          tournament &&
          tournament.format === "double_elimination" &&
          result.winnerRegistrationId
        ) {
          progression = await advanceDoubleEliminationResult(
            tx,
            matchId,
            result.winnerRegistrationId,
          );
        } else if (
          tournament &&
          tournament.format === "single_elimination" &&
          result.winnerRegistrationId
        ) {
          progression = await advanceSingleEliminationWinner(
            tx,
            matchId,
            result.winnerRegistrationId,
          );
        } else {
          // For round-robin or matches without a winner: just complete the match
          await tx
            .update(matches)
            .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
            .where(eq(matches.id, matchId));

          // Check if all round-robin matches are done
          if (tournament) {
            const incompleteMatches = await tx
              .select({ id: matches.id })
              .from(matches)
              .where(
                and(
                  eq(matches.tournamentId, tournamentId),
                  sql`${matches.status} NOT IN ('completed', 'bye', 'cancelled')`,
                ),
              )
              .limit(1);

            if (incompleteMatches.length === 0) {
              await tx
                .update(tournaments)
                .set({ status: "completed", updatedAt: new Date() })
                .where(eq(tournaments.id, tournamentId));
              progression = { tournamentComplete: true };
            }
          }
        }

        return {
          message: "Result verified successfully.",
          progression,
          status: 200 as const,
        };
      });

      if ("error" in outcome) {
        return c.json({ error: outcome.error }, outcome.status);
      }

      createNotification({
        organisationId: c.req.param("organisationId"),
        targetRole: "all",
        type: "match_verified",
        title: "Match Result Verified",
        message: "Match result confirmed by official tournament staff. Standings updated.",
        actionPage: "Matches",
        actionLabel: "View Results",
        actionPayload: { tournamentId, matchId },
      }).catch(() => {});

      return c.json({
        message: outcome.message,
        progression: outcome.progression,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Verification failed.";
      return c.json({ error: message }, 500);
    }
  },
);

/**
 * POST /:organisationId/tournaments/:tournamentId/matches/:matchId/correct-result
 * Admin corrects a verified result. Creates audit trail.
 * Requires a reason.
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId/correct-result",
  correctMatchResult,
  async (c) => {
    const session = await getSession(c.req.raw.headers);
    if (!session) {
      return c.json({ error: "Authentication required." }, 401);
    }

    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
    }

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Request body must be valid JSON." }, 400);
    }

    if (!isPlainObject(body) || !isPlainObject(body.scoreData)) {
      return c.json({ error: "Request body must include a scoreData object." }, 400);
    }

    if (typeof body.reason !== "string" || body.reason.trim().length < 5) {
      return c.json({ error: "A reason (at least 5 characters) is required for corrections." }, 400);
    }

    const organisationId = c.get("organisation").id;

    try {
      const outcome = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT id FROM matches WHERE id = ${matchId} AND tournament_id = ${tournamentId} FOR UPDATE`,
        );

        const [match] = await tx
          .select()
          .from(matches)
          .where(
            and(
              eq(matches.id, matchId),
              eq(matches.tournamentId, tournamentId),
              eq(matches.organisationId, organisationId),
            ),
          )
          .limit(1);

        if (!match) {
          return { error: "Match not found.", status: 404 as const };
        }

        const [existingResult] = await tx
          .select()
          .from(matchResults)
          .where(eq(matchResults.matchId, matchId))
          .limit(1);

        if (!existingResult || existingResult.status !== "verified") {
          return { error: "Only verified results can be corrected.", status: 409 as const };
        }

        // Get tournament for game validation
        const [tournament] = await tx
          .select()
          .from(tournaments)
          .where(eq(tournaments.id, tournamentId))
          .limit(1);

        if (!tournament) {
          return { error: "Tournament not found.", status: 404 as const };
        }

        // Get participants
        const participants = await tx
          .select()
          .from(matchParticipants)
          .where(eq(matchParticipants.matchId, matchId))
          .orderBy(asc(matchParticipants.slot));

        const filledParticipants = participants.filter((p) => p.registrationId);
        if (filledParticipants.length !== 2) {
          return { error: "Match must have two participants.", status: 409 as const };
        }

        const p1RegId = filledParticipants[0].registrationId!;
        const p2RegId = filledParticipants[1].registrationId!;

        // Validate new score
        const isKnockout =
          tournament.format === "single_elimination" ||
          tournament.format === "double_elimination";
        const validation = validateGameScore(
          tournament.game,
          body.scoreData as Record<string, unknown>,
          p1RegId,
          p2RegId,
          tournament.settings as Record<string, unknown>,
          isKnockout,
        );

        if (!validation.valid) {
          return { error: validation.error!, status: 400 as const };
        }

        // Sync downstream bracket slots when SE/DE winner changes
        if (
          validation.winnerId &&
          validation.winnerId !== existingResult?.winnerRegistrationId &&
          (tournament.format === "single_elimination" || tournament.format === "double_elimination")
        ) {
          const syncRes = await syncDownstreamOnResultCorrection(
            tx,
            matchId,
            validation.winnerId,
          );
          if (syncRes.error) {
            return { error: syncRes.error, status: 409 as const };
          }
        }

        // Audit log
        await tx.insert(resultAuditLog).values({
          matchId,
          action: "corrected",
          previousScoreData: existingResult.scoreData as Record<string, unknown>,
          newScoreData: validation.normalisedScore,
          previousWinnerRegistrationId: existingResult.winnerRegistrationId,
          newWinnerRegistrationId: validation.winnerId || null,
          performedByUserId: session.user.id,
          reason: (body.reason as string).trim(),
        });

        // Update result
        await tx
          .update(matchResults)
          .set({
            scoreData: validation.normalisedScore,
            winnerRegistrationId: validation.winnerId || null,
            status: "corrected",
            submittedByUserId: session.user.id,
            submittedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(matchResults.id, existingResult.id));

        const [updatedResult] = await tx
          .select()
          .from(matchResults)
          .where(eq(matchResults.matchId, matchId))
          .limit(1);

        return { result: updatedResult, status: 200 as const };
      });

      if ("error" in outcome) {
        return c.json({ error: outcome.error }, outcome.status);
      }

      return c.json({ result: outcome.result });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Correction failed.";
      return c.json({ error: message }, 500);
    }
  },
);

/**
 * POST /:organisationId/tournaments/:tournamentId/matches/:matchId/walkover
 * Record a walkover / forfeit win (e.g. no-show, disqualification).
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId/walkover",
  verifyMatchScore,
  async (c) => {
    const session = await getSession(c.req.raw.headers);
    if (!session) return c.json({ error: "Authentication required." }, 401);

    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
    }

    let body: unknown;
    try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
    if (!isPlainObject(body) || typeof body.winnerRegistrationId !== "string" || !isUuid(body.winnerRegistrationId)) {
      return c.json({ error: "winnerRegistrationId must be a valid UUID." }, 400);
    }

    const reason = typeof body.reason === "string" && body.reason.trim()
      ? body.reason.trim()
      : "Walkover / opponent forfeit";

    const organisationId = c.get("organisation").id;

    try {
      const outcome = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT id FROM matches WHERE id = ${matchId} AND tournament_id = ${tournamentId} FOR UPDATE`,
        );

        const [match] = await tx
          .select()
          .from(matches)
          .where(
            and(
              eq(matches.id, matchId),
              eq(matches.tournamentId, tournamentId),
              eq(matches.organisationId, organisationId),
            ),
          )
          .limit(1);

        if (!match) return { error: "Match not found.", status: 404 as const };
        if (match.status === "completed" || match.status === "bye") {
          return { error: "Cannot award walkover on an already completed or bye match.", status: 409 as const };
        }

        const participants = await tx
          .select()
          .from(matchParticipants)
          .where(eq(matchParticipants.matchId, matchId));

        const winnerExists = participants.some((p) => p.registrationId === body.winnerRegistrationId);
        if (!winnerExists) {
          return { error: "The designated winner must be an assigned participant of this match.", status: 400 as const };
        }

        const scoreData = { walkover: true, reason };

        const [existingResult] = await tx
          .select()
          .from(matchResults)
          .where(eq(matchResults.matchId, matchId))
          .limit(1);

        if (existingResult) {
          await tx
            .update(matchResults)
            .set({
              winnerRegistrationId: body.winnerRegistrationId as string,
              scoreData,
              status: "verified",
              verifiedByUserId: session.user.id,
              verifiedAt: new Date(),
              notes: reason,
              updatedAt: new Date(),
            })
            .where(eq(matchResults.id, existingResult.id));
        } else {
          await tx.insert(matchResults).values({
            matchId,
            winnerRegistrationId: body.winnerRegistrationId as string,
            scoreData,
            status: "verified",
            verifiedByUserId: session.user.id,
            verifiedAt: new Date(),
            notes: reason,
          });
        }

        await tx.insert(resultAuditLog).values({
          matchId,
          action: "walkover",
          newScoreData: scoreData,
          newWinnerRegistrationId: body.winnerRegistrationId as string,
          performedByUserId: session.user.id,
          reason,
        });

        const [tournament] = await tx
          .select()
          .from(tournaments)
          .where(eq(tournaments.id, tournamentId))
          .limit(1);

        let progression = null;
        if (tournament && tournament.format === "double_elimination") {
          progression = await advanceDoubleEliminationResult(
            tx,
            matchId,
            body.winnerRegistrationId as string,
          );
        } else if (tournament && tournament.format === "single_elimination") {
          progression = await advanceSingleEliminationWinner(
            tx,
            matchId,
            body.winnerRegistrationId as string,
          );
        } else {
          await tx
            .update(matches)
            .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
            .where(eq(matches.id, matchId));
        }

        return { message: "Walkover recorded and verified successfully.", progression, status: 200 as const };
      });

      if ("error" in outcome) return c.json({ error: outcome.error }, outcome.status);
      return c.json({ message: outcome.message, progression: outcome.progression });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Walkover recording failed.";
      return c.json({ error: message }, 500);
    }
  },
);

/**
 * POST /:organisationId/tournaments/:tournamentId/matches/:matchId/dispute
 * Flag a match as disputed with reason and details.
 * Allowed for match staff (matches:score_verify / referee+) or participants in that specific match.
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId/dispute",
  disputeMatch,
  async (c) => {
    const session = await getSession(c.req.raw.headers);
    if (!session) return c.json({ error: "Authentication required." }, 401);

    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
    }

    let body: unknown;
    try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
    if (!isPlainObject(body) || typeof body.reason !== "string" || body.reason.trim().length < 5) {
      return c.json({ error: "A valid dispute reason (at least 5 characters) is required." }, 400);
    }

    const disputeReason = body.reason.trim();
    const organisationId = c.get("organisation").id;
    const membership = c.get("organisationMembership");
    const hasPerm = c.get("hasPermission");
    const isMatchStaff =
      typeof hasPerm === "function"
        ? hasPerm("matches:score_verify")
        : Boolean(membership && ["owner", "admin", "organiser", "referee"].includes(membership.role));

    try {
      const outcome = await db.transaction(async (tx) => {
        const [match] = await tx
          .select({ id: matches.id, status: matches.status })
          .from(matches)
          .innerJoin(tournaments, eq(matches.tournamentId, tournaments.id))
          .where(
            and(
              eq(matches.id, matchId),
              eq(matches.tournamentId, tournamentId),
              eq(matches.organisationId, organisationId),
              eq(tournaments.organisationId, organisationId),
            ),
          )
          .limit(1);

        if (!match) return { error: "Match not found.", status: 404 as const };

        if (match.status === "bye" || match.status === "cancelled") {
          return { error: "Cannot dispute a bye or cancelled match.", status: 409 as const };
        }

        if (!isMatchStaff) {
          const participantRegs = await tx
            .select({
              participantUserId: tournamentRegistrations.participantUserId,
              teamId: tournamentRegistrations.teamId,
              captainUserId: teams.captainUserId,
            })
            .from(matchParticipants)
            .innerJoin(
              tournamentRegistrations,
              eq(matchParticipants.registrationId, tournamentRegistrations.id),
            )
            .leftJoin(teams, eq(tournamentRegistrations.teamId, teams.id))
            .where(eq(matchParticipants.matchId, match.id));

          let isMatchParticipant = participantRegs.some(
            (p) => p.participantUserId === session.user.id || p.captainUserId === session.user.id,
          );

          if (!isMatchParticipant) {
            const teamIds = participantRegs
              .map((p) => p.teamId)
              .filter((id): id is string => Boolean(id));

            if (teamIds.length > 0) {
              const [teamMember] = await tx
                .select({ id: teamMembers.id })
                .from(teamMembers)
                .where(
                  and(
                    inArray(teamMembers.teamId, teamIds),
                    eq(teamMembers.userId, session.user.id),
                  ),
                )
                .limit(1);
              isMatchParticipant = Boolean(teamMember);
            }
          }

          if (!isMatchParticipant) {
            return {
              error: "Only match participants or tournament staff can dispute this match.",
              status: 403 as const,
            };
          }
        }

        const [result] = await tx
          .select()
          .from(matchResults)
          .where(eq(matchResults.matchId, match.id))
          .limit(1);

        if (result) {
          await tx
            .update(matchResults)
            .set({
              status: "disputed",
              notes: `Disputed: ${disputeReason}`,
              updatedAt: new Date(),
            })
            .where(eq(matchResults.id, result.id));
        } else {
          await tx.insert(matchResults).values({
            matchId: match.id,
            status: "disputed",
            notes: `Disputed: ${disputeReason}`,
          });
        }

        await tx.insert(resultAuditLog).values({
          matchId: match.id,
          action: "disputed",
          performedByUserId: session.user.id,
          reason: disputeReason,
        });

        return { message: "Dispute submitted and logged for review.", status: 200 as const };
      });

      if ("error" in outcome) return c.json({ error: outcome.error }, outcome.status);

      createNotification({
        organisationId,
        targetRole: "referee",
        type: "dispute_update",
        title: "Match Dispute Flagged",
        message: `Dispute flagged: ${disputeReason}. Staff investigation requested.`,
        actionPage: "Matches",
        actionLabel: "Review Dispute",
        actionPayload: { tournamentId, matchId },
      }).catch(() => {});

      return c.json({ message: outcome.message });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Dispute recording failed.";
      return c.json({ error: message }, 500);
    }
  },
);

/**
 * POST /:organisationId/tournaments/:tournamentId/matches/:matchId/resolve-dispute
 * Admin / Manager resolves a match dispute.
 */
routes.post(
  "/:organisationId/tournaments/:tournamentId/matches/:matchId/resolve-dispute",
  manageTournaments,
  async (c) => {
    const session = await getSession(c.req.raw.headers);
    if (!session) return c.json({ error: "Authentication required." }, 401);

    const organisationId = c.req.param("organisationId");
    const tournamentId = c.req.param("tournamentId");
    const matchId = c.req.param("matchId");
    if (!isUuid(organisationId) || !isUuid(tournamentId) || !isUuid(matchId)) {
      return c.json({ error: "Valid UUIDs are required." }, 400);
    }

    let body: unknown;
    try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
    if (!isPlainObject(body) || typeof body.resolution !== "string" || body.resolution.trim().length < 5) {
      return c.json({ error: "resolution notes (at least 5 characters) are required." }, 400);
    }

    const resolutionNotes = body.resolution.trim();

    try {
      const outcome = await db.transaction(async (tx) => {
        const [scopedMatch] = await tx
          .select({ id: matches.id })
          .from(matches)
          .innerJoin(tournaments, eq(matches.tournamentId, tournaments.id))
          .where(
            and(
              eq(matches.id, matchId),
              eq(matches.tournamentId, tournamentId),
              eq(matches.organisationId, organisationId),
              eq(tournaments.organisationId, organisationId),
            ),
          )
          .limit(1);

        if (!scopedMatch) {
          return { error: "Match not found in this tournament.", status: 404 as const };
        }

        const [result] = await tx
          .select()
          .from(matchResults)
          .where(eq(matchResults.matchId, scopedMatch.id))
          .limit(1);

        if (!result || result.status !== "disputed") {
          return { error: "This match does not have an active dispute.", status: 409 as const };
        }

        // Action can be: 'affirm' (return to submitted or verified) or 'reset' (return to pending for rematch)
        const resolutionAction = body.action === "reset" ? "pending" : "submitted";

        await tx
          .update(matchResults)
          .set({
            status: resolutionAction,
            notes: `Dispute resolved: ${resolutionNotes}`,
            updatedAt: new Date(),
          })
          .where(eq(matchResults.id, result.id));

        if (resolutionAction === "pending") {
          await tx
            .update(matches)
            .set({ status: "ready", updatedAt: new Date() })
            .where(
              and(
                eq(matches.id, scopedMatch.id),
                eq(matches.tournamentId, tournamentId),
                eq(matches.organisationId, organisationId),
              ),
            );
        }

        await tx.insert(resultAuditLog).values({
          matchId: scopedMatch.id,
          action: "resolve_dispute",
          performedByUserId: session.user.id,
          reason: resolutionNotes,
        });

        return { message: "Dispute resolved successfully.", status: 200 as const };
      });

      if ("error" in outcome) return c.json({ error: outcome.error }, outcome.status);

      createNotification({
        organisationId,
        targetRole: "all",
        type: "dispute_update",
        title: "Dispute Resolved",
        message: `Dispute has been resolved: ${resolutionNotes}.`,
        actionPage: "Matches",
        actionLabel: "View Match",
        actionPayload: { tournamentId, matchId },
      }).catch(() => {});

      return c.json({ message: outcome.message });
    } catch (error) {
      console.error("[RESOLVE DISPUTE ERROR]", error);
      return c.json({ error: "Dispute resolution failed." }, 500);
    }
  },
);

// ═══════════════════════════════════════════════════════════════════════
// ROUND-ROBIN STANDINGS
// ═══════════════════════════════════════════════════════════════════════

/**
 * GET /:organisationId/tournaments/:tournamentId/standings
 * Compute and return round-robin standings from verified results.
 */
routes.get(
  "/:organisationId/tournaments/:tournamentId/standings",
  viewMatches,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    if (!isUuid(tournamentId)) {
      return c.json({ error: "A valid tournamentId UUID is required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    const [tournament] = await db
      .select()
      .from(tournaments)
      .where(
        and(
          eq(tournaments.id, tournamentId),
          eq(tournaments.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!tournament) {
      return c.json({ error: "Tournament not found in this organisation." }, 404);
    }

    if (tournament.format !== "round_robin") {
      return c.json({ error: "Standings are only available for round-robin tournaments." }, 400);
    }

    const standings = await db.transaction(async (tx) => {
      return computeRoundRobinStandings(tx, tournamentId);
    });

    // Enrich with participant info
    const enriched = await Promise.all(
      standings.map(async (entry) => {
        const [reg] = await db
          .select({
            entryType: tournamentRegistrations.entryType,
            teamId: tournamentRegistrations.teamId,
            participantUserId: tournamentRegistrations.participantUserId,
            teamName: teams.name,
            playerName: playerProfiles.displayName,
            gamerTag: playerProfiles.gamerTag,
          })
          .from(tournamentRegistrations)
          .leftJoin(teams, eq(tournamentRegistrations.teamId, teams.id))
          .leftJoin(
            playerProfiles,
            eq(tournamentRegistrations.participantUserId, playerProfiles.userId),
          )
          .where(eq(tournamentRegistrations.id, entry.registrationId))
          .limit(1);

        return {
          ...entry,
          entryType: reg?.entryType,
          teamName: reg?.teamName,
          playerName: reg?.playerName,
          gamerTag: reg?.gamerTag,
        };
      }),
    );

    return c.json({
      standings: enriched,
      tournament: {
        id: tournament.id,
        name: tournament.name,
        format: tournament.format,
        status: tournament.status,
      },
    });
  },
);

// ═══════════════════════════════════════════════════════════════════════
// TOURNAMENT BRACKET VIEW (Public-friendly)
// ═══════════════════════════════════════════════════════════════════════

/**
 * GET /:organisationId/tournaments/:tournamentId/bracket
 * Returns a structured bracket view for single-elimination tournaments.
 */
routes.get(
  "/:organisationId/tournaments/:tournamentId/bracket",
  viewMatches,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    if (!isUuid(tournamentId)) {
      return c.json({ error: "A valid tournamentId UUID is required." }, 400);
    }

    const organisationId = c.get("organisation").id;

    const [tournament] = await db
      .select()
      .from(tournaments)
      .where(
        and(
          eq(tournaments.id, tournamentId),
          eq(tournaments.organisationId, organisationId),
        ),
      )
      .limit(1);

    if (!tournament) {
      return c.json({ error: "Tournament not found in this organisation." }, 404);
    }

    // Get rounds
    const rounds = await db
      .select()
      .from(tournamentRounds)
      .where(eq(tournamentRounds.tournamentId, tournamentId))
      .orderBy(asc(tournamentRounds.roundNumber));

    // Build bracket structure
    const bracket = await Promise.all(
      rounds.map(async (round) => {
        const roundMatches = await db
          .select({
            id: matches.id,
            matchNumber: matches.matchNumber,
            status: matches.status,
            scheduledAt: matches.scheduledAt,
            stationName: matches.stationName,
            nextMatchId: matches.nextMatchId,
            nextMatchSlot: matches.nextMatchSlot,
          })
          .from(matches)
          .where(eq(matches.roundId, round.id))
          .orderBy(asc(matches.matchNumber));

        const enrichedMatches = await Promise.all(
          roundMatches.map(async (match) => {
            const participants = await db
              .select({
                slot: matchParticipants.slot,
                registrationId: matchParticipants.registrationId,
                seed: matchParticipants.seed,
                isWinner: matchParticipants.isWinner,
                teamName: teams.name,
                playerName: playerProfiles.displayName,
                gamerTag: playerProfiles.gamerTag,
              })
              .from(matchParticipants)
              .leftJoin(
                tournamentRegistrations,
                eq(matchParticipants.registrationId, tournamentRegistrations.id),
              )
              .leftJoin(teams, eq(tournamentRegistrations.teamId, teams.id))
              .leftJoin(
                playerProfiles,
                eq(tournamentRegistrations.participantUserId, playerProfiles.userId),
              )
              .where(eq(matchParticipants.matchId, match.id))
              .orderBy(asc(matchParticipants.slot));

            const [result] = await db
              .select({
                status: matchResults.status,
                winnerRegistrationId: matchResults.winnerRegistrationId,
                scoreData: matchResults.scoreData,
              })
              .from(matchResults)
              .where(eq(matchResults.matchId, match.id))
              .limit(1);

            return {
              ...match,
              participants,
              result: result || null,
            };
          }),
        );

        return {
          roundNumber: round.roundNumber,
          name: round.name,
          matches: enrichedMatches,
        };
      }),
    );

    return c.json({
      bracket,
      tournament: {
        id: tournament.id,
        name: tournament.name,
        format: tournament.format,
        game: tournament.game,
        status: tournament.status,
      },
    });
  },
);

export { routes as matchRoutes };
