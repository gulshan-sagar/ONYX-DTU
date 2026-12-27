import { Hono } from "hono";
import { and, desc, eq, ilike, inArray, ne, or } from "drizzle-orm";
import {
  db,
  gamingStations,
  checkIns,
  announcements,
  events,
  organisationMemberships,
  playerProfiles,
  teamMembers,
  teams,
  tournamentRegistrations,
  tournaments,
  user,
  type MembershipRole,
} from "@onyx/db";
import { requireOrganisationPermission } from "../auth/permissions.js";
import { auth } from "../auth/index.js";
import { isUuid } from "../auth/role-policy.js";
import { notifyAnnouncement } from "../services/discord.js";
import { createNotification } from "../services/notifications.js";

const routes = new Hono();

// Permission Guards
const viewStations = requireOrganisationPermission("stations:view");
const manageStations = requireOrganisationPermission("stations:manage");
const assignStations = requireOrganisationPermission("stations:assign");

const viewCheckIns = requireOrganisationPermission("checkins:view");
const recordCheckIn = requireOrganisationPermission("checkins:record");
const manageAttendance = requireOrganisationPermission("attendance:manage");

const viewAnnouncements = requireOrganisationPermission("announcements:view");
const createAnnouncements = requireOrganisationPermission("announcements:create");
const deleteAnnouncements = requireOrganisationPermission("announcements:delete");

async function getSession(headers: Headers) {
  return auth.api.getSession({ headers });
}

export const VALID_STATION_STATUSES = [
  "available",
  "in_use",
  "maintenance",
  "offline",
] as const;
export type StationStatus = (typeof VALID_STATION_STATUSES)[number];

export const VALID_STATION_TYPES = [
  "console",
  "pc",
  "ps5",
  "xbox",
  "switch",
  "sim_rig",
] as const;
export type StationType = (typeof VALID_STATION_TYPES)[number];

export function isValidStationStatus(value: unknown): value is StationStatus {
  return (
    typeof value === "string" &&
    (VALID_STATION_STATUSES as readonly string[]).includes(value)
  );
}

export function isValidStationType(value: unknown): value is StationType {
  return (
    typeof value === "string" &&
    (VALID_STATION_TYPES as readonly string[]).includes(value)
  );
}

export interface EventCheckInCandidate {
  userId: string;
  gamerTag: string | null;
  email: string | null;
  tournamentId: string;
  registrationId: string;
}

export type ResolveEventCheckInResult =
  | { ok: true; participant: EventCheckInCandidate }
  | { ok: false; status: 404 | 409; error: string };

/**
 * Resolves a check-in target (exact userId or case-insensitive userId/gamerTag/email)
 * against confirmed participants registered in the target event.
 */
export function resolveEventCheckInParticipant(
  candidates: EventCheckInCandidate[],
  input: { userId?: string; query?: string },
): ResolveEventCheckInResult {
  const dedupedByUser = new Map<string, EventCheckInCandidate>();
  for (const candidate of candidates) {
    if (!dedupedByUser.has(candidate.userId)) {
      dedupedByUser.set(candidate.userId, candidate);
    }
  }
  const uniqueCandidates = Array.from(dedupedByUser.values());

  const targetUserId = input.userId?.trim() ?? "";
  if (targetUserId) {
    const match = uniqueCandidates.find((c) => c.userId === targetUserId);
    if (!match) {
      return {
        ok: false,
        status: 404,
        error: "Participant is not registered in this event.",
      };
    }
    return { ok: true, participant: match };
  }

  const rawQuery = input.query?.trim() ?? "";
  if (!rawQuery) {
    return {
      ok: false,
      status: 404,
      error: "No registered participant matched that query in this event.",
    };
  }

  const qLower = rawQuery.toLowerCase();
  const findMatches = (needleLower: string, rawNeedle: string) =>
    uniqueCandidates.filter((c) => {
      if (c.userId === rawNeedle) return true;
      if (c.gamerTag && c.gamerTag.trim().toLowerCase() === needleLower) return true;
      if (c.email && c.email.trim().toLowerCase() === needleLower) return true;
      return false;
    });

  let matches = findMatches(qLower, rawQuery);
  if (matches.length === 0 && qLower.startsWith("@") && qLower.length > 1) {
    const stripped = qLower.slice(1);
    matches = uniqueCandidates.filter(
      (c) => c.gamerTag && c.gamerTag.trim().toLowerCase() === stripped,
    );
  }

  if (matches.length === 0) {
    return {
      ok: false,
      status: 404,
      error: "No registered participant matched that query in this event.",
    };
  }

  if (matches.length > 1) {
    return {
      ok: false,
      status: 409,
      error: "Multiple participants matched that query. Please check in by userId or email.",
    };
  }

  return { ok: true, participant: matches[0] };
}

// ── Gaming Stations ───────────────────────────────────────────────────

routes.get("/:organisationId/stations", viewStations, async (c) => {
  const orgId = c.get("organisation").id;
  const stations = await db
    .select()
    .from(gamingStations)
    .where(eq(gamingStations.organisationId, orgId))
    .orderBy(gamingStations.name);

  return c.json({ stations });
});

routes.post("/:organisationId/stations", manageStations, async (c) => {
  const orgId = c.get("organisation").id;
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Invalid JSON" }, 400); }
  if (!body || typeof body !== "object") return c.json({ error: "Invalid body" }, 400);

  const b = body as Record<string, unknown>;
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name || name.length > 80) return c.json({ error: "Station name must be 1 to 80 chars." }, 400);

  if (b.stationType !== undefined && !isValidStationType(b.stationType)) {
    return c.json(
      {
        error: `Invalid stationType. Must be one of: ${VALID_STATION_TYPES.join(", ")}.`,
      },
      400,
    );
  }
  const stationType = typeof b.stationType === "string" ? b.stationType : "console";
  const notes = typeof b.notes === "string" ? b.notes : null;

  try {
    const [station] = await db
      .insert(gamingStations)
      .values({
        organisationId: orgId,
        name,
        stationType,
        status: "available",
        notes,
      })
      .returning();

    return c.json({ station }, 201);
  } catch {
    return c.json({ error: "A station with this name already exists in this organisation." }, 409);
  }
});

// Ground-level staff (referee, volunteer, organiser, admin, owner) can update status, assign matches & add notes
routes.patch("/:organisationId/stations/:stationId", assignStations, async (c) => {
  const orgId = c.get("organisation").id;
  const stationId = c.req.param("stationId");
  if (!isUuid(stationId)) return c.json({ error: "Invalid station UUID" }, 400);

  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Invalid JSON" }, 400); }
  const b = (body || {}) as Record<string, unknown>;

  const updates: Record<string, unknown> = { updatedAt: new Date() };

  // Core configuration (renaming, changing hardware type) requires stations:manage
  if ("name" in b || "stationType" in b) {
    if (!c.get("hasPermission")("stations:manage")) {
      return c.json({ error: "You do not have permission to modify station configuration." }, 403);
    }
    if (typeof b.name === "string" && b.name.trim()) updates.name = b.name.trim();
    if ("stationType" in b && b.stationType !== undefined) {
      if (!isValidStationType(b.stationType)) {
        return c.json(
          {
            error: `Invalid stationType. Must be one of: ${VALID_STATION_TYPES.join(", ")}.`,
          },
          400,
        );
      }
      updates.stationType = b.stationType;
    }
  }

  if ("status" in b && b.status !== undefined) {
    if (!isValidStationStatus(b.status)) {
      return c.json(
        {
          error: `Invalid station status. Must be one of: ${VALID_STATION_STATUSES.join(", ")}.`,
        },
        400,
      );
    }
    updates.status = b.status;
  }
  if ("currentMatchId" in b) updates.currentMatchId = typeof b.currentMatchId === "string" && isUuid(b.currentMatchId) ? b.currentMatchId : null;
  if ("notes" in b) updates.notes = typeof b.notes === "string" ? b.notes : null;

  const [updated] = await db
    .update(gamingStations)
    .set(updates as never)
    .where(and(eq(gamingStations.id, stationId), eq(gamingStations.organisationId, orgId)))
    .returning();

  if (!updated) return c.json({ error: "Station not found" }, 404);

  if (updates.status || updates.currentMatchId) {
    createNotification({
      organisationId: orgId,
      targetRole: "all",
      type: "station_booking",
      title: `Station ${updated.name}: ${updated.status.toUpperCase()}`,
      message: updates.currentMatchId
        ? `Station ${updated.name} has been assigned to match fixture.`
        : `Station ${updated.name} status updated to ${updated.status}.`,
      actionPage: "Gaming stations",
      actionLabel: "View Stations",
      actionPayload: { stationId: updated.id, matchId: updated.currentMatchId },
    }).catch(() => {});
  }

  return c.json({ station: updated });
});

routes.delete("/:organisationId/stations/:stationId", manageStations, async (c) => {
  const orgId = c.get("organisation").id;
  const stationId = c.req.param("stationId");
  if (!isUuid(stationId)) return c.json({ error: "Invalid station UUID" }, 400);

  await db
    .delete(gamingStations)
    .where(and(eq(gamingStations.id, stationId), eq(gamingStations.organisationId, orgId)));

  return c.json({ success: true });
});

// ── Check-ins / Attendance ─────────────────────────────────────────────

// Ground-level staff (including volunteers) view check-ins (optionally filtered by tournamentId)
routes.get("/:organisationId/events/:eventId/check-ins", viewCheckIns, async (c) => {
  const orgId = c.get("organisation").id;
  const eventId = c.req.param("eventId");
  if (!isUuid(eventId)) return c.json({ error: "Invalid event UUID" }, 400);

  const tournamentIdParam = c.req.query("tournamentId")?.trim() || "";
  if (tournamentIdParam && !isUuid(tournamentIdParam)) {
    return c.json({ error: "Invalid tournament UUID" }, 400);
  }

  const callerRole = c.get("organisationMembership")?.role;
  const includeEmail = canViewParticipantEmail(callerRole);

  const conditions = [eq(checkIns.organisationId, orgId), eq(checkIns.eventId, eventId)];
  if (tournamentIdParam) {
    conditions.push(eq(checkIns.tournamentId, tournamentIdParam));
  }

  const list = await db
    .select({
      id: checkIns.id,
      userId: checkIns.userId,
      tournamentId: checkIns.tournamentId,
      registrationId: checkIns.registrationId,
      method: checkIns.method,
      checkedInAt: checkIns.checkedInAt,
      checkedInByUserId: checkIns.checkedInByUserId,
      notes: checkIns.notes,
      displayName: playerProfiles.displayName,
      gamerTag: playerProfiles.gamerTag,
      userName: user.name,
      userEmail: user.email,
      tournamentName: tournaments.name,
      entryType: tournamentRegistrations.entryType,
      teamName: teams.name,
    })
    .from(checkIns)
    .leftJoin(playerProfiles, eq(checkIns.userId, playerProfiles.userId))
    .leftJoin(user, eq(checkIns.userId, user.id))
    .leftJoin(tournaments, eq(checkIns.tournamentId, tournaments.id))
    .leftJoin(tournamentRegistrations, eq(checkIns.registrationId, tournamentRegistrations.id))
    .leftJoin(teams, eq(tournamentRegistrations.teamId, teams.id))
    .where(and(...conditions))
    .orderBy(desc(checkIns.checkedInAt));

  return c.json({
    checkIns: list.map((row) => ({
      id: row.id,
      userId: row.userId,
      tournamentId: row.tournamentId,
      tournamentName: row.tournamentName || null,
      registrationId: row.registrationId,
      entryType: row.entryType || null,
      teamName: row.teamName || null,
      method: row.method,
      checkedInAt: row.checkedInAt,
      checkedInByUserId: row.checkedInByUserId,
      notes: row.notes,
      displayName: row.displayName || row.userName || "Player",
      gamerTag: row.gamerTag || null,
      ...(includeEmail ? { email: row.userEmail || null } : {}),
    })),
  });
});

// STRICT RBAC: Only Owner, Admin, or Volunteer can search existing ONYX accounts for walk-in QR check-in
routes.get("/:organisationId/qr-checkin/user-search", viewCheckIns, async (c) => {
  const callerRole = c.get("organisationMembership")?.role;
  if (callerRole !== "owner" && callerRole !== "admin" && callerRole !== "volunteer") {
    return c.json(
      { error: "Only Organisation Owners, Administrators, and Volunteers can use QR user search." },
      403,
    );
  }

  const orgId = c.get("organisation").id;
  const rawQuery = (c.req.query("q") || "").trim().replace(/^@/, "");
  const eventId = (c.req.query("eventId") || "").trim();
  const tournamentId = (c.req.query("tournamentId") || "").trim();

  if (rawQuery.length < 2) {
    return c.json({ users: [] });
  }
  if (eventId && !isUuid(eventId)) {
    return c.json({ error: "Invalid event UUID." }, 400);
  }
  if (tournamentId && !isUuid(tournamentId)) {
    return c.json({ error: "Invalid tournament UUID." }, 400);
  }

  // Escape LIKE wildcards so special username chars (_, %, \) match literally
  const escaped = rawQuery.replace(/[\\%_]/g, "\\$&");
  const pattern = `%${escaped}%`;
  const includeEmail = canViewParticipantEmail(callerRole);

  const matchedUsers = await db
    .select({
      userId: user.id,
      userName: user.name,
      email: user.email,
      displayName: playerProfiles.displayName,
      gamerTag: playerProfiles.gamerTag,
      avatarUrl: playerProfiles.avatarUrl,
    })
    .from(organisationMemberships)
    .innerJoin(user, eq(user.id, organisationMemberships.userId))
    .leftJoin(playerProfiles, eq(playerProfiles.userId, user.id))
    .where(
      and(
        eq(organisationMemberships.organisationId, orgId),
        or(
          ilike(user.email, pattern),
          ilike(user.name, pattern),
          ilike(playerProfiles.displayName, pattern),
          ilike(playerProfiles.gamerTag, pattern),
          ilike(user.id, pattern),
        ),
      ),
    )
    .limit(8);

  if (matchedUsers.length === 0) {
    return c.json({ users: [] });
  }

  const userIds = matchedUsers.map((u) => u.userId);
  const checkedInSet = new Set<string>();
  const registeredSet = new Set<string>();

  if (eventId) {
    const existing = await db
      .select({ userId: checkIns.userId })
      .from(checkIns)
      .where(
        and(
          eq(checkIns.organisationId, orgId),
          eq(checkIns.eventId, eventId),
          inArray(checkIns.userId, userIds),
        ),
      );
    for (const row of existing) checkedInSet.add(row.userId);

    const eventTourneys = await db
      .select({ id: tournaments.id })
      .from(tournaments)
      .where(
        tournamentId
          ? and(eq(tournaments.organisationId, orgId), eq(tournaments.eventId, eventId), eq(tournaments.id, tournamentId))
          : and(eq(tournaments.organisationId, orgId), eq(tournaments.eventId, eventId)),
      );
    const tIds = eventTourneys.map((t) => t.id);
    if (tIds.length > 0) {
      const regs = await db
        .select({
          participantUserId: tournamentRegistrations.participantUserId,
          teamId: tournamentRegistrations.teamId,
        })
        .from(tournamentRegistrations)
        .where(
          and(
            eq(tournamentRegistrations.organisationId, orgId),
            inArray(tournamentRegistrations.tournamentId, tIds),
            eq(tournamentRegistrations.status, "confirmed"),
          ),
        );
      for (const r of regs) {
        if (r.participantUserId && userIds.includes(r.participantUserId)) {
          registeredSet.add(r.participantUserId);
        }
      }
      const teamIds = regs.map((r) => r.teamId).filter((id): id is string => Boolean(id));
      if (teamIds.length > 0) {
        const members = await db
          .select({ userId: teamMembers.userId })
          .from(teamMembers)
          .where(and(inArray(teamMembers.teamId, teamIds), inArray(teamMembers.userId, userIds)));
        for (const m of members) registeredSet.add(m.userId);
      }
    }
  }

  return c.json({
    users: matchedUsers.map((u) => ({
      userId: u.userId,
      displayName: u.displayName || u.userName || "Player",
      gamerTag: u.gamerTag || null,
      avatarUrl: u.avatarUrl || null,
      ...(includeEmail ? { email: u.email || null } : {}),
      isRegistered: registeredSet.has(u.userId),
      isCheckedIn: checkedInSet.has(u.userId),
    })),
  });
});

// STRICT RBAC: Only Owner, Admin, or Volunteer can grant instant direct entry to an existing ONYX account
routes.post("/:organisationId/events/:eventId/direct-check-in", recordCheckIn, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required" }, 401);

  const callerRole = c.get("organisationMembership")?.role;
  if (callerRole !== "owner" && callerRole !== "admin" && callerRole !== "volunteer") {
    return c.json(
      { error: "Only Organisation Owners, Administrators, and Volunteers can grant direct check-in entry." },
      403,
    );
  }

  const orgId = c.get("organisation").id;
  const eventId = c.req.param("eventId");
  if (!isUuid(eventId)) return c.json({ error: "Invalid event UUID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }
  const b = (body || {}) as Record<string, unknown>;
  const targetUserId = typeof b.userId === "string" ? b.userId.trim() : "";
  const requestedTournamentId = typeof b.tournamentId === "string" ? b.tournamentId.trim() : "";

  if (!targetUserId) {
    return c.json({ error: "Target userId is required." }, 400);
  }
  if (requestedTournamentId && !isUuid(requestedTournamentId)) {
    return c.json({ error: "Invalid tournament UUID." }, 400);
  }

  const [event] = await db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.organisationId, orgId)))
    .limit(1);
  if (!event) {
    return c.json({ error: "Event not found." }, 404);
  }

  // Strictly verify the user already has an ONYX account AND belongs to this organisation
  const [targetUser] = await db
    .select({ id: user.id, name: user.name })
    .from(organisationMemberships)
    .innerJoin(user, eq(user.id, organisationMemberships.userId))
    .where(
      and(
        eq(organisationMemberships.organisationId, orgId),
        eq(user.id, targetUserId),
      ),
    )
    .limit(1);
  if (!targetUser) {
    return c.json({ error: "No organisation member account found for this user. Players must join the organisation first." }, 404);
  }

  let resolvedTournamentId: string | null = null;
  let resolvedRegistrationId: string | null = null;

  if (requestedTournamentId) {
    const regOutcome = await db.transaction(async (tx) => {
      const [tourney] = await tx
        .select({
          id: tournaments.id,
          entryType: tournaments.entryType,
          status: tournaments.status,
          capacity: tournaments.capacity,
          registrationOpensAt: tournaments.registrationOpensAt,
          registrationClosesAt: tournaments.registrationClosesAt,
        })
        .from(tournaments)
        .where(
          and(
            eq(tournaments.id, requestedTournamentId),
            eq(tournaments.eventId, eventId),
            eq(tournaments.organisationId, orgId),
          ),
        )
        .for("update")
        .limit(1);
      if (!tourney) {
        return { error: "Tournament not found for this event.", status: 404 as const };
      }

      const [existingReg] = await tx
        .select({ id: tournamentRegistrations.id, status: tournamentRegistrations.status })
        .from(tournamentRegistrations)
        .where(
          and(
            eq(tournamentRegistrations.organisationId, orgId),
            eq(tournamentRegistrations.tournamentId, tourney.id),
            eq(tournamentRegistrations.participantUserId, targetUserId),
          ),
        )
        .limit(1);

      if (existingReg && existingReg.status !== "cancelled") {
        return { tournamentId: tourney.id, registrationId: existingReg.id };
      }

      if (tourney.entryType === "individual") {
        if (tourney.status === "completed" || tourney.status === "cancelled") {
          return { error: "Tournament is no longer accepting check-ins.", status: 409 as const };
        }
        const activeRegs = await tx
          .select({ id: tournamentRegistrations.id })
          .from(tournamentRegistrations)
          .where(
            and(
              eq(tournamentRegistrations.organisationId, orgId),
              eq(tournamentRegistrations.tournamentId, tourney.id),
              ne(tournamentRegistrations.status, "cancelled"),
            ),
          );
        if (tourney.capacity !== null && activeRegs.length >= tourney.capacity) {
          return { error: "Tournament has reached full capacity.", status: 409 as const };
        }
        const [createdReg] = await tx
          .insert(tournamentRegistrations)
          .values({
            organisationId: orgId,
            tournamentId: tourney.id,
            entryType: "individual",
            participantUserId: targetUserId,
            status: "confirmed",
            registeredByUserId: session.user.id,
          })
          .returning({ id: tournamentRegistrations.id });
        return { tournamentId: tourney.id, registrationId: createdReg?.id ?? null };
      }

      return { tournamentId: tourney.id, registrationId: null };
    });

    if ("error" in regOutcome) {
      return c.json({ error: regOutcome.error }, regOutcome.status);
    }
    resolvedTournamentId = regOutcome.tournamentId;
    resolvedRegistrationId = regOutcome.registrationId;
  }

  try {
    const [entry] = await db
      .insert(checkIns)
      .values({
        organisationId: orgId,
        eventId,
        tournamentId: resolvedTournamentId,
        registrationId: resolvedRegistrationId,
        userId: targetUserId,
        method: "manual",
        checkedInByUserId: session.user.id,
        notes: "Direct walk-in entry granted from QR Check In search.",
      })
      .returning();

    return c.json({ checkIn: entry, autoRegistered: Boolean(resolvedRegistrationId) }, 201);
  } catch (err: any) {
    if (err?.code === "23505") {
      return c.json({ error: "Player is already checked in for this event." }, 409);
    }
    return c.json({ error: "Failed to record direct check-in." }, 500);
  }
});

// Ground-level staff (including volunteers) remove a check-in
routes.delete("/:organisationId/events/:eventId/check-ins/:checkInId", viewCheckIns, async (c) => {
  const callerRole = c.get("organisationMembership")?.role;
  if (callerRole !== "owner" && callerRole !== "admin" && callerRole !== "volunteer") {
    return c.json(
      { error: "Only Organisation Owners, Administrators, and Volunteers can remove check-ins." },
      403,
    );
  }

  const orgId = c.get("organisation").id;
  const eventId = c.req.param("eventId");
  const checkInId = c.req.param("checkInId");
  if (!isUuid(eventId) || !isUuid(checkInId)) {
    return c.json({ error: "Invalid event or check-in UUID." }, 400);
  }

  const deleted = await db
    .delete(checkIns)
    .where(
      and(
        eq(checkIns.id, checkInId),
        eq(checkIns.eventId, eventId),
        eq(checkIns.organisationId, orgId),
      ),
    )
    .returning({ id: checkIns.id });

  if (!deleted.length) {
    return c.json({ error: "Check-in record not found." }, 404);
  }

  return c.json({ success: true, removedId: checkInId });
});

// Ground-level staff (including volunteers) record check-in
routes.post("/:organisationId/events/:eventId/check-in", recordCheckIn, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required" }, 401);

  const orgId = c.get("organisation").id;
  const eventId = c.req.param("eventId");
  if (!isUuid(eventId)) return c.json({ error: "Invalid event UUID" }, 400);

  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Invalid JSON" }, 400); }
  const b = (body || {}) as Record<string, unknown>;

  const rawUserId = typeof b.userId === "string" ? b.userId.trim() : "";
  const rawQuery = typeof b.query === "string" ? b.query.trim() : "";
  if (!rawUserId && !rawQuery) {
    return c.json({ error: "Target userId or query is required" }, 400);
  }

  const [event] = await db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.organisationId, orgId)))
    .limit(1);

  if (!event) {
    return c.json({ error: "Event not found." }, 404);
  }

  const eventTourneys = await db
    .select({ id: tournaments.id })
    .from(tournaments)
    .where(and(eq(tournaments.organisationId, orgId), eq(tournaments.eventId, eventId)));

  const tourneyIds = eventTourneys.map((t) => t.id);
  if (tourneyIds.length === 0) {
    return c.json({ error: "Participant is not registered in this event." }, 404);
  }

  const regs = await db
    .select({
      id: tournamentRegistrations.id,
      tournamentId: tournamentRegistrations.tournamentId,
      entryType: tournamentRegistrations.entryType,
      participantUserId: tournamentRegistrations.participantUserId,
      teamId: tournamentRegistrations.teamId,
    })
    .from(tournamentRegistrations)
    .where(
      and(
        eq(tournamentRegistrations.organisationId, orgId),
        inArray(tournamentRegistrations.tournamentId, tourneyIds),
        eq(tournamentRegistrations.status, "confirmed"),
      ),
    );

  if (regs.length === 0) {
    return c.json({ error: "Participant is not registered in this event." }, 404);
  }

  const userRegMap = new Map<string, { tournamentId: string; registrationId: string }>();
  const teamRegs: Array<{ teamId: string; tournamentId: string; registrationId: string }> = [];

  for (const reg of regs) {
    if (reg.entryType === "individual" && reg.participantUserId) {
      if (!userRegMap.has(reg.participantUserId)) {
        userRegMap.set(reg.participantUserId, {
          tournamentId: reg.tournamentId,
          registrationId: reg.id,
        });
      }
    } else if (reg.entryType === "team" && reg.teamId) {
      teamRegs.push({
        teamId: reg.teamId,
        tournamentId: reg.tournamentId,
        registrationId: reg.id,
      });
    }
  }

  if (teamRegs.length > 0) {
    const teamIds = Array.from(new Set(teamRegs.map((tr) => tr.teamId)));
    const teamRegByTeamId = new Map(teamRegs.map((tr) => [tr.teamId, tr]));
    const members = await db
      .select({ teamId: teamMembers.teamId, userId: teamMembers.userId })
      .from(teamMembers)
      .where(inArray(teamMembers.teamId, teamIds));

    for (const member of members) {
      const regInfo = teamRegByTeamId.get(member.teamId);
      if (regInfo && !userRegMap.has(member.userId)) {
        userRegMap.set(member.userId, {
          tournamentId: regInfo.tournamentId,
          registrationId: regInfo.registrationId,
        });
      }
    }
  }

  const eligibleUserIds = Array.from(userRegMap.keys());
  if (eligibleUserIds.length === 0) {
    return c.json({ error: "Participant is not registered in this event." }, 404);
  }

  const userRows = await db
    .select({
      userId: user.id,
      email: user.email,
      gamerTag: playerProfiles.gamerTag,
    })
    .from(user)
    .leftJoin(playerProfiles, eq(playerProfiles.userId, user.id))
    .where(inArray(user.id, eligibleUserIds));

  const candidates: EventCheckInCandidate[] = userRows.map((row) => {
    const regInfo = userRegMap.get(row.userId)!;
    return {
      userId: row.userId,
      email: row.email ?? null,
      gamerTag: row.gamerTag ?? null,
      tournamentId: regInfo.tournamentId,
      registrationId: regInfo.registrationId,
    };
  });

  const resolved = resolveEventCheckInParticipant(candidates, {
    userId: rawUserId,
    query: rawQuery,
  });

  if (!resolved.ok) {
    const failure = resolved as { ok: false; error: string; status: 400 | 404 | 409 };
    return c.json({ error: failure.error }, failure.status);
  }

  const method = typeof b.method === "string" && ["manual", "qr"].includes(b.method) ? b.method : "manual";
  const notes = typeof b.notes === "string" ? b.notes : null;
  const tournamentId =
    typeof b.tournamentId === "string" && isUuid(b.tournamentId) && tourneyIds.includes(b.tournamentId)
      ? b.tournamentId
      : resolved.participant.tournamentId;
  // Always bind the check-in to the server-resolved participant registration (prevent cross-org ID spoofing)
  const registrationId = resolved.participant.registrationId;

  try {
    const [entry] = await db
      .insert(checkIns)
      .values({
        organisationId: orgId,
        eventId,
        tournamentId,
        registrationId,
        userId: resolved.participant.userId,
        method,
        checkedInByUserId: session.user.id,
        notes,
      })
      .returning();

    return c.json({ checkIn: entry }, 201);
  } catch (err: any) {
    if (err?.code === "23505") {
      return c.json({ error: "Player is already checked in for this event." }, 409);
    }
    return c.json({ error: "Failed to record check-in." }, 500);
  }
});

export function canViewParticipantEmail(
  role: MembershipRole | undefined | null,
): boolean {
  return role === "owner" || role === "admin" || role === "organiser";
}

// Ground-level staff (including volunteers) view participant attendance & player assistance
routes.get("/:organisationId/events/:eventId/participants", manageAttendance, async (c) => {
  const orgId = c.get("organisation").id;
  const eventId = c.req.param("eventId");
  if (!isUuid(eventId)) return c.json({ error: "Invalid event UUID" }, 400);

  const eventTourneys = await db
    .select({ id: tournaments.id, name: tournaments.name, entryType: tournaments.entryType })
    .from(tournaments)
    .where(and(eq(tournaments.organisationId, orgId), eq(tournaments.eventId, eventId)));

  const tourneyIds = eventTourneys.map((t) => t.id);
  if (tourneyIds.length === 0) {
    return c.json({ participants: [] });
  }

  const tourneyMap = new Map(eventTourneys.map((t) => [t.id, t]));
  const callerRole = c.get("organisationMembership")?.role;
  const includeEmail = canViewParticipantEmail(callerRole);

  const regs = await db
    .select()
    .from(tournamentRegistrations)
    .where(
      and(
        eq(tournamentRegistrations.organisationId, orgId),
        inArray(tournamentRegistrations.tournamentId, tourneyIds),
        eq(tournamentRegistrations.status, "confirmed"),
      ),
    );

  const existingCheckIns = await db
    .select()
    .from(checkIns)
    .where(and(eq(checkIns.organisationId, orgId), eq(checkIns.eventId, eventId)));

  const checkInMap = new Map(existingCheckIns.map((ci) => [ci.userId, ci]));

  const participants: Array<{
    userId: string;
    registrationId: string;
    tournamentId: string;
    tournamentName: string;
    entryType: "individual" | "team";
    teamId?: string | null;
    teamName?: string | null;
    displayName: string;
    gamerTag: string | null;
    email?: string | null;
    isCheckedIn: boolean;
    checkedInAt: string | null;
    checkInMethod: string | null;
  }> = [];

  for (const reg of regs) {
    const t = tourneyMap.get(reg.tournamentId);
    if (!t) continue;

    if (reg.entryType === "individual" && reg.participantUserId) {
      const [u] = await db
        .select({
          displayName: playerProfiles.displayName,
          gamerTag: playerProfiles.gamerTag,
          name: user.name,
          email: user.email,
        })
        .from(user)
        .leftJoin(playerProfiles, eq(playerProfiles.userId, user.id))
        .where(eq(user.id, reg.participantUserId))
        .limit(1);

      const ci = checkInMap.get(reg.participantUserId);
      participants.push({
        userId: reg.participantUserId,
        registrationId: reg.id,
        tournamentId: reg.tournamentId,
        tournamentName: t.name,
        entryType: "individual",
        displayName: u?.displayName || u?.name || "Player",
        gamerTag: u?.gamerTag || null,
        ...(includeEmail ? { email: u?.email || null } : {}),
        isCheckedIn: Boolean(ci),
        checkedInAt: ci?.checkedInAt ? ci.checkedInAt.toISOString() : null,
        checkInMethod: ci?.method || null,
      });
    } else if (reg.entryType === "team" && reg.teamId) {
      const [team] = await db
        .select({ id: teams.id, name: teams.name, tag: teams.tag })
        .from(teams)
        .where(eq(teams.id, reg.teamId))
        .limit(1);

      const members = await db
        .select({
          userId: teamMembers.userId,
          role: teamMembers.role,
          displayName: playerProfiles.displayName,
          gamerTag: playerProfiles.gamerTag,
          name: user.name,
          email: user.email,
        })
        .from(teamMembers)
        .innerJoin(user, eq(user.id, teamMembers.userId))
        .leftJoin(playerProfiles, eq(playerProfiles.userId, teamMembers.userId))
        .where(eq(teamMembers.teamId, reg.teamId));

      for (const m of members) {
        const ci = checkInMap.get(m.userId);
        participants.push({
          userId: m.userId,
          registrationId: reg.id,
          tournamentId: reg.tournamentId,
          tournamentName: t.name,
          entryType: "team",
          teamId: reg.teamId,
          teamName: team?.name ? (team.tag ? `[${team.tag}] ${team.name}` : team.name) : "Team",
          displayName: m.displayName || m.name || "Player",
          gamerTag: m.gamerTag || null,
          ...(includeEmail ? { email: m.email || null } : {}),
          isCheckedIn: Boolean(ci),
          checkedInAt: ci?.checkedInAt ? ci.checkedInAt.toISOString() : null,
          checkInMethod: ci?.method || null,
        });
      }
    }
  }

  return c.json({ participants });
});

// ── Live Announcements & Callouts ─────────────────────────────────────

routes.get("/:organisationId/announcements", viewAnnouncements, async (c) => {
  const orgId = c.get("organisation").id;
  const eventId = c.req.query("eventId");
  const tournamentId = c.req.query("tournamentId");

  const conditions = [eq(announcements.organisationId, orgId)];
  if (eventId && isUuid(eventId)) {
    conditions.push(eq(announcements.eventId, eventId));
  }
  if (tournamentId && isUuid(tournamentId)) {
    conditions.push(eq(announcements.tournamentId, tournamentId));
  }

  const list = await db
    .select()
    .from(announcements)
    .where(and(...conditions))
    .orderBy(desc(announcements.isPinned), desc(announcements.createdAt));

  return c.json({ announcements: list });
});

routes.post("/:organisationId/announcements", createAnnouncements, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required" }, 401);

  const orgId = c.get("organisation").id;
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Invalid JSON" }, 400); }
  const b = (body || {}) as Record<string, unknown>;

  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (!title || title.length > 140) {
    return c.json({ error: "Announcement title must be 1 to 140 characters." }, 400);
  }

  const content = typeof b.content === "string" ? b.content.trim() : "";
  if (!content) {
    return c.json({ error: "Announcement content is required." }, 400);
  }

  const type = typeof b.type === "string" && ["broadcast", "match_call", "emergency"].includes(b.type)
    ? b.type
    : "broadcast";

  const isPinned = Boolean(b.isPinned);
  const eventId = typeof b.eventId === "string" && isUuid(b.eventId) ? b.eventId : null;
  const tournamentId = typeof b.tournamentId === "string" && isUuid(b.tournamentId) ? b.tournamentId : null;

  const [announcement] = await db
    .insert(announcements)
    .values({
      organisationId: orgId,
      eventId,
      tournamentId,
      title,
      content,
      type,
      isPinned,
      createdByUserId: session.user.id,
    })
    .returning();

  notifyAnnouncement(orgId, announcement).catch(() => {});

  createNotification({
    organisationId: orgId,
    targetRole: "all",
    type: type === "match_call" ? "match_call" : type === "emergency" ? "system" : "announcement",
    title: announcement.title,
    message: announcement.content,
    actionPage: announcement.tournamentId ? "Tournaments" : announcement.eventId ? "Events" : "Overview",
    actionLabel: announcement.tournamentId ? "View Tournament" : announcement.eventId ? "View Event" : "View Announcement",
    actionPayload: {
      announcementId: announcement.id,
      tournamentId: announcement.tournamentId,
      eventId: announcement.eventId,
    },
  }).catch(() => {});

  return c.json({ announcement }, 201);
});

routes.delete("/:organisationId/announcements/:announcementId", deleteAnnouncements, async (c) => {
  const orgId = c.get("organisation").id;
  const id = c.req.param("announcementId");
  if (!isUuid(id)) return c.json({ error: "Invalid announcement UUID" }, 400);

  await db
    .delete(announcements)
    .where(and(eq(announcements.id, id), eq(announcements.organisationId, orgId)));

  return c.json({ success: true });
});

export { routes as operationsRoutes };
