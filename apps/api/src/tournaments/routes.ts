import { Hono } from "hono";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import {
  db,
  events,
  organisationMemberships,
  playerProfiles,
  teamMembers,
  teams,
  tournamentRegistrations,
  tournamentRounds,
  tournaments,
  type Tournament,
} from "@onyx/db";
import { auth } from "../auth/index.js";
import { requireOrganisationPermission } from "../auth/permissions.js";
import { isUuid } from "../auth/role-policy.js";
import {
  isEntryType,
  isPlainObject,
  isSupportedFormat,
  isSupportedGame,
  parseOptionalDate,
  slugifyTournamentName,
  SUPPORTED_GAMES,
} from "./validation.js";
import { createNotification } from "../services/notifications.js";
import { isTeamEventLocked, teamInviteRoutes } from "./team-invite-routes.js";
import {
  describeTeamSizeRule,
  matchesTeamSizeRule,
  normalizeTeamSizeRule,
} from "./team-rules.js";

const routes = new Hono();
// Register static/invite sub-routes first so /teams/candidate-search always resolves cleanly
routes.route("/", teamInviteRoutes);
const viewTeams = requireOrganisationPermission("teams:view");
const createTeams = requireOrganisationPermission("teams:create");
const viewTournaments = requireOrganisationPermission("tournaments:view");
const createTournaments = requireOrganisationPermission("tournaments:create");
const updateTournaments = requireOrganisationPermission("tournaments:update");
const deleteTournaments = requireOrganisationPermission("tournaments:delete");
const viewAllRegistrations = requireOrganisationPermission("registrations:view_all");
const createRegistrations = requireOrganisationPermission("registrations:create");
const manageOrViewOwnRegistrations = requireOrganisationPermission(
  ["registrations:view_own", "registrations:manage"],
  { requireAll: false },
);

async function getSession(headers: Headers) {
  return auth.api.getSession({ headers });
}

function isUniqueViolation(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "23505",
  );
}

// Create a team within an organisation. The authenticated creator becomes captain.
routes.post("/:organisationId/teams", createTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) {
    return c.json({ error: "Authentication required." }, 401);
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

  const teamName = typeof body.name === "string" ? body.name.trim() : "";
  if (teamName.length < 2 || teamName.length > 80) {
    return c.json(
      { error: "Team name must contain 2 to 80 characters." },
      400,
    );
  }

  const teamTag =
    typeof body.tag === "string" && body.tag.trim()
      ? body.tag.trim()
      : null;

  if (
    body.tag !== undefined &&
    body.tag !== null &&
    (typeof body.tag !== "string" || body.tag.trim().length > 12)
  ) {
    return c.json(
      { error: "Team tag must be 12 characters or fewer." },
      400,
    );
  }

  const organisationId = c.get("organisation").id;

  const rawEventId = typeof body.eventId === "string" ? body.eventId.trim() : "";
  const rawTournamentId = typeof body.tournamentId === "string" ? body.tournamentId.trim() : "";
  let resolvedEventId: string | null = rawEventId || null;
  let targetSize: number | null =
    body.targetSize !== undefined && body.targetSize !== null ? Number(body.targetSize) : null;

  if (resolvedEventId && !isUuid(resolvedEventId)) {
    return c.json({ error: "eventId must be a valid UUID." }, 400);
  }
  if (rawTournamentId && !isUuid(rawTournamentId)) {
    return c.json({ error: "tournamentId must be a valid UUID." }, 400);
  }
  if (targetSize !== null && (!Number.isInteger(targetSize) || targetSize < 2 || targetSize > 20)) {
    return c.json({ error: "targetSize must be a whole number between 2 and 20." }, 400);
  }

  if (rawTournamentId) {
    const [tourney] = await db
      .select()
      .from(tournaments)
      .where(and(eq(tournaments.id, rawTournamentId), eq(tournaments.organisationId, organisationId)))
      .limit(1);
    if (!tourney) {
      return c.json({ error: "Tournament not found in this organisation." }, 404);
    }
    resolvedEventId = tourney.eventId;
    if (targetSize !== null) {
      const min = tourney.minTeamSize ?? 2;
      const max = tourney.maxTeamSize ?? 5;
      const rule = normalizeTeamSizeRule(
        (tourney.settings as Record<string, unknown> | null)?.teamSizeRule,
      );
      if (targetSize < min || targetSize > max || !matchesTeamSizeRule(targetSize, rule)) {
        return c.json(
          {
            error: `Selected team size must be between ${min} and ${max} (${describeTeamSizeRule(rule)}).`,
          },
          400,
        );
      }
    }
  }

  if (resolvedEventId) {
    const [existingInEvent] = await db
      .select({ teamName: teams.name })
      .from(teamMembers)
      .innerJoin(teams, eq(teamMembers.teamId, teams.id))
      .where(
        and(
          eq(teams.organisationId, organisationId),
          eq(teams.eventId, resolvedEventId),
          eq(teamMembers.userId, session.user.id),
        ),
      )
      .limit(1);
    if (existingInEvent) {
      return c.json(
        {
          error: `You are already on team "${existingInEvent.teamName}" for this event. You can only be in one team per event.`,
        },
        409,
      );
    }
  }

  try {
    const team = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(teams)
        .values({
          organisationId,
          eventId: resolvedEventId,
          name: teamName,
          tag: teamTag,
          targetSize,
          captainUserId: session.user.id,
          createdByUserId: session.user.id,
        })
        .returning();

      await tx.insert(teamMembers).values({
        teamId: created.id,
        userId: session.user.id,
        role: "captain",
      });

      return created;
    });

    return c.json({ team }, 201);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return c.json(
        { error: "A team with this name already exists in this organisation." },
        409,
      );
    }
    throw error;
  }
});

// Only the captain can add an existing organisation member to their team.
routes.post("/:organisationId/teams/:teamId/members", createTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) {
    return c.json({ error: "Authentication required." }, 401);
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

  const memberUserId =
    typeof body.userId === "string" ? body.userId.trim() : "";

  if (memberUserId.length < 1 || memberUserId.length > 128) {
    return c.json({ error: "A valid userId is required." }, 400);
  }

  const teamId = c.req.param("teamId");
  if (!isUuid(teamId)) {
    return c.json({ error: "A valid teamId UUID is required." }, 400);
  }

  const organisationId = c.get("organisation").id;

  const [team] = await db
    .select()
    .from(teams)
    .where(
      and(
        eq(teams.id, teamId),
        eq(teams.organisationId, organisationId),
      ),
    )
    .limit(1);

  if (!team) {
    return c.json({ error: "Team not found in this organisation." }, 404);
  }

  const callerRole = c.get("organisationMembership")?.role;
  const isOwnerOrAdmin = callerRole === "owner" || callerRole === "admin";
  if (team.captainUserId !== session.user.id && !isOwnerOrAdmin) {
    return c.json(
      { error: "Only the team captain or Owner/Admin can add members." },
      403,
    );
  }

  if (!isOwnerOrAdmin && (await isTeamEventLocked(organisationId, team.eventId))) {
    return c.json(
      { error: "Event has already started — only an Owner or Admin can modify rosters now." },
      409,
    );
  }

  const currentMembers = await db
    .select({ userId: teamMembers.userId })
    .from(teamMembers)
    .where(eq(teamMembers.teamId, team.id));
  if (team.targetSize && currentMembers.length >= team.targetSize) {
    return c.json(
      { error: `Team is already full (${currentMembers.length}/${team.targetSize}).` },
      409,
    );
  }

  if (team.eventId) {
    const [existingInEvent] = await db
      .select({ teamName: teams.name })
      .from(teamMembers)
      .innerJoin(teams, eq(teamMembers.teamId, teams.id))
      .where(
        and(
          eq(teams.organisationId, organisationId),
          eq(teams.eventId, team.eventId),
          eq(teamMembers.userId, memberUserId),
        ),
      )
      .limit(1);
    if (existingInEvent) {
      return c.json(
        { error: `Player is already on team "${existingInEvent.teamName}" for this event.` },
        409,
      );
    }
  }

  const [membership] = await db
    .select({ id: organisationMemberships.id })
    .from(organisationMemberships)
    .where(
      and(
        eq(organisationMemberships.organisationId, organisationId),
        eq(organisationMemberships.userId, memberUserId),
      ),
    )
    .limit(1);

  if (!membership) {
    return c.json(
      {
        error:
          "The user must be an active member of this organisation before joining its team.",
      },
      400,
    );
  }

  try {
    const [member] = await db
      .insert(teamMembers)
      .values({
        teamId: team.id,
        userId: memberUserId,
        role: "member",
      })
      .returning();

    createNotification({
      userId: memberUserId,
      organisationId,
      type: "team_invite",
      title: `Added to Team ${team.name}`,
      message: `You were added to ${team.name} roster by team captain. Check your team status.`,
      actionPage: "Players",
      actionLabel: "View Team",
      actionPayload: { teamId: team.id, tab: "players" },
    }).catch(() => {});

    return c.json({ member }, 201);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return c.json({ error: "This user is already on the team." }, 409);
    }
    throw error;
  }
});

// Shared batched team enrichment helper (eliminates N+1 DB round-trips on /teams and /my-teams)
async function batchEnrichTeams(
  organisationId: string,
  teamRows: Array<typeof teams.$inferSelect>,
) {
  if (teamRows.length === 0) return [];

  const teamIds = teamRows.map((t) => t.id);
  const eventIds = Array.from(
    new Set(teamRows.map((t) => t.eventId).filter((id): id is string => Boolean(id))),
  );

  const [allMembers, eventRows, activeTourneys] = await Promise.all([
    db
      .select({
        teamId: teamMembers.teamId,
        id: teamMembers.id,
        userId: teamMembers.userId,
        role: teamMembers.role,
        joinedAt: teamMembers.joinedAt,
        displayName: playerProfiles.displayName,
        gamerTag: playerProfiles.gamerTag,
        avatarUrl: playerProfiles.avatarUrl,
      })
      .from(teamMembers)
      .leftJoin(playerProfiles, eq(teamMembers.userId, playerProfiles.userId))
      .where(inArray(teamMembers.teamId, teamIds)),
    eventIds.length > 0
      ? db
          .select({ id: events.id, name: events.name, status: events.status, startsAt: events.startsAt })
          .from(events)
          .where(and(eq(events.organisationId, organisationId), inArray(events.id, eventIds)))
      : Promise.resolve([]),
    eventIds.length > 0
      ? db
          .select({ eventId: tournaments.eventId })
          .from(tournaments)
          .where(
            and(
              eq(tournaments.organisationId, organisationId),
              inArray(tournaments.eventId, eventIds),
              inArray(tournaments.status, ["in_progress", "completed"]),
            ),
          )
      : Promise.resolve([]),
  ]);

  const membersByTeam = new Map<string, Array<Omit<(typeof allMembers)[number], "teamId">>>();
  for (const row of allMembers) {
    const { teamId, ...member } = row;
    let bucket = membersByTeam.get(teamId);
    if (!bucket) {
      bucket = [];
      membersByTeam.set(teamId, bucket);
    }
    bucket.push(member);
  }

  const eventById = new Map(eventRows.map((e) => [e.id, e]));
  const lockedEventIds = new Set(activeTourneys.map((t) => t.eventId));
  const now = new Date();

  return teamRows.map((t) => {
    const members = membersByTeam.get(t.id) ?? [];
    const captain = members.find((m) => m.userId === t.captainUserId);
    const ev = t.eventId ? eventById.get(t.eventId) : undefined;
    const eventLocked = Boolean(
      t.eventId &&
        (lockedEventIds.has(t.eventId) ||
          ev?.status === "in_progress" ||
          ev?.status === "completed" ||
          (ev?.startsAt && ev.startsAt <= now)),
    );

    return {
      ...t,
      eventName: ev?.name ?? null,
      eventLocked,
      captainName: captain?.displayName || "Captain",
      captainGamerTag: captain?.gamerTag,
      members,
      memberCount: members.length,
    };
  });
}

// List all teams in an organisation with their members and captain
routes.get("/:organisationId/teams", viewTeams, async (c) => {
  const organisationId = c.get("organisation").id;

  const orgTeams = await db
    .select()
    .from(teams)
    .where(eq(teams.organisationId, organisationId))
    .orderBy(desc(teams.createdAt));

  const enrichedTeams = await batchEnrichTeams(organisationId, orgTeams);
  return c.json({ teams: enrichedTeams });
});

// List teams belonging to the authenticated caller
routes.get("/:organisationId/my-teams", viewTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const organisationId = c.get("organisation").id;

  const memberships = await db
    .select({ teamId: teamMembers.teamId })
    .from(teamMembers)
    .innerJoin(teams, eq(teamMembers.teamId, teams.id))
    .where(
      and(
        eq(teamMembers.userId, session.user.id),
        eq(teams.organisationId, organisationId),
      ),
    );

  const teamIds = memberships.map((m) => m.teamId);
  if (teamIds.length === 0) {
    return c.json({ teams: [] });
  }

  const userTeams = await db
    .select()
    .from(teams)
    .where(inArray(teams.id, teamIds))
    .orderBy(desc(teams.createdAt));

  const enriched = (await batchEnrichTeams(organisationId, userTeams)).map((t) => ({
    ...t,
    isCaptain: t.captainUserId === session.user.id,
  }));

  return c.json({ teams: enriched });
});

// Captain removes a member from their team
routes.delete("/:organisationId/teams/:teamId/members/:memberUserId", createTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const organisationId = c.get("organisation").id;
  const teamId = c.req.param("teamId");
  const memberUserId = c.req.param("memberUserId");

  if (!isUuid(teamId)) return c.json({ error: "Valid teamId is required." }, 400);

  const [team] = await db
    .select()
    .from(teams)
    .where(and(eq(teams.id, teamId), eq(teams.organisationId, organisationId)))
    .limit(1);

  const callerRole = c.get("organisationMembership")?.role;
  const isOwnerOrAdmin = callerRole === "owner" || callerRole === "admin";

  if (!team) return c.json({ error: "Team not found." }, 404);
  if (team.captainUserId !== session.user.id && !isOwnerOrAdmin) {
    return c.json({ error: "Only the team captain or Owner/Admin can remove members." }, 403);
  }
  if (!isOwnerOrAdmin) {
    const locked = await isTeamEventLocked(organisationId, team.eventId);
    if (locked) {
      return c.json(
        { error: "Event has started — only an Owner or Admin can remove members now." },
        409,
      );
    }
  }
  if (memberUserId === team.captainUserId) {
    return c.json({ error: "The captain cannot be removed from the team." }, 400);
  }

  await db
    .delete(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, memberUserId)));

  return c.json({ success: true, message: "Member removed from team." });
});

// Organisers create tournaments attached to an event in the same organisation.
routes.post("/:organisationId/tournaments", createTournaments, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) {
    return c.json({ error: "Authentication required." }, 401);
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

  const eventId = typeof body.eventId === "string" ? body.eventId : "";
  if (!isUuid(eventId)) {
    return c.json({ error: "A valid eventId UUID is required." }, 400);
  }

  const tournamentName =
    typeof body.name === "string" ? body.name.trim() : "";
  if (tournamentName.length < 2 || tournamentName.length > 120) {
    return c.json(
      { error: "Tournament name must contain 2 to 120 characters." },
      400,
    );
  }

  if (!isSupportedGame(body.game)) {
    return c.json(
      {
        error:
          `Unsupported game. Use one of: ${SUPPORTED_GAMES.join(", ")}.`,
      },
      400,
    );
  }

  if (!isSupportedFormat(body.format)) {
    return c.json({ error: "Unsupported tournament format." }, 400);
  }

  if (!isEntryType(body.entryType)) {
    return c.json(
      { error: "entryType must be individual or team." },
      400,
    );
  }

  const slug = slugifyTournamentName(
    typeof body.slug === "string" ? body.slug : tournamentName,
  );

  if (!slug) {
    return c.json({ error: "A valid tournament slug is required." }, 400);
  }

  if (
    body.capacity !== undefined &&
    body.capacity !== null &&
    (!Number.isInteger(body.capacity) ||
      Number(body.capacity) < 2 ||
      Number(body.capacity) > 10000)
  ) {
    return c.json(
      {
        error:
          "Capacity must be a whole number from 2 to 10,000, or null.",
      },
      400,
    );
  }

  if (
    body.status !== undefined &&
    body.status !== "draft" &&
    body.status !== "registration_open"
  ) {
    return c.json(
      {
        error:
          "Tournament status must be draft or registration_open when created.",
      },
      400,
    );
  }

  if (
    body.settings !== undefined &&
    (!isPlainObject(body.settings) ||
      Object.keys(body.settings).length > 50 ||
      JSON.stringify(body.settings).length > 10000)
  ) {
    return c.json(
      {
        error:
          "settings must be an object with at most 50 keys and no more than 10 KB.",
      },
      400,
    );
  }

  const opensAt = parseOptionalDate(body.registrationOpensAt);
  const closesAt = parseOptionalDate(body.registrationClosesAt);

  if (opensAt === undefined || closesAt === undefined) {
    return c.json(
      {
        error:
          "Registration dates must be valid ISO date strings or null.",
      },
      400,
    );
  }

  if (opensAt && closesAt && closesAt <= opensAt) {
    return c.json(
      { error: "Registration closing time must be after opening time." },
      400,
    );
  }

  let minTeamSize: number | null = null;
  let maxTeamSize: number | null = null;

  if (body.entryType === "team") {
    minTeamSize =
      body.minTeamSize === undefined ? 2 : Number(body.minTeamSize);
    maxTeamSize =
      body.maxTeamSize === undefined ? 5 : Number(body.maxTeamSize);

    if (
      !Number.isInteger(minTeamSize) ||
      !Number.isInteger(maxTeamSize) ||
      minTeamSize < 2 ||
      maxTeamSize < minTeamSize ||
      maxTeamSize > 20
    ) {
      return c.json(
        {
          error:
            "Team size must be valid: minimum at least 2, maximum no greater than 20.",
        },
        400,
      );
    }
  }

  const organisationId = c.get("organisation").id;

  const [event] = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.id, eventId),
        eq(events.organisationId, organisationId),
      ),
    )
    .limit(1);

  if (!event) {
    return c.json(
      { error: "Event not found in this organisation." },
      404,
    );
  }

  if (
    event.status === "draft" ||
    event.status === "cancelled" ||
    event.status === "archived"
  ) {
    return c.json(
      {
        error:
          "A tournament can only be attached to a published or active event.",
      },
      409,
    );
  }

  try {
    const [tournament] = await db
      .insert(tournaments)
      .values({
        organisationId,
        eventId: event.id,
        name: tournamentName,
        slug,
        game: body.game,
        format: body.format,
        entryType: body.entryType,
        status:
          body.status === "registration_open"
            ? "registration_open"
            : "draft",
        capacity:
          body.capacity === undefined
            ? null
            : (body.capacity as number | null),
        minTeamSize,
        maxTeamSize,
        registrationOpensAt: opensAt,
        registrationClosesAt: closesAt,
        settings: isPlainObject(body.settings) ? body.settings : {},
        createdByUserId: session.user.id,
        publishedAt:
          body.status === "registration_open" ? new Date() : null,
      })
      .returning();

    if (tournament.status === "registration_open") {
      createNotification({
        organisationId: tournament.organisationId,
        targetRole: "all",
        type: "tournament_update",
        title: `Tournament Open: ${tournament.name}`,
        message: `Registrations are now live for ${tournament.name} (${tournament.game.toUpperCase()}). Secure your bracket spot!`,
        actionPage: "Tournaments",
        actionLabel: "View Brackets",
        actionPayload: { tournamentId: tournament.id },
      }).catch(() => {});
    }

    return c.json({ tournament }, 201);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return c.json(
        {
          error:
            "A tournament with this slug already exists in this organisation.",
        },
        409,
      );
    }
    throw error;
  }
});

// Organisation members can view tournaments belonging to their organisation.
routes.get("/:organisationId/tournaments", viewTournaments, async (c) => {
  const isStaff =
    c.get("hasPermission")("tournaments:update") ||
    c.get("hasPermission")("tournaments:create");
  const conditions = [eq(tournaments.organisationId, c.get("organisation").id)];
  if (!isStaff) {
    conditions.push(ne(tournaments.status, "draft"));
  }

  const result = await db
    .select()
    .from(tournaments)
    .where(and(...conditions))
    .orderBy(desc(tournaments.createdAt));

  return c.json({ tournaments: result });
});

// View a single tournament scoped to the organisation; drafts are hidden from non-staff.
routes.get("/:organisationId/tournaments/:tournamentId", viewTournaments, async (c) => {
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
    return c.json(
      { error: "Tournament not found in this organisation." },
      404,
    );
  }

  const isStaff =
    c.get("hasPermission")("tournaments:update") ||
    c.get("hasPermission")("tournaments:create");
  if (!isStaff && tournament.status === "draft") {
    return c.json(
      { error: "Tournament not found in this organisation." },
      404,
    );
  }

  return c.json({ tournament });
});

// Update tournament details. Structural fields (game/format/entryType) lock once registrations or fixtures exist.
routes.patch("/:organisationId/tournaments/:tournamentId", updateTournaments, async (c) => {
  const tournamentId = c.req.param("tournamentId");
  if (!isUuid(tournamentId)) {
    return c.json({ error: "A valid tournamentId UUID is required." }, 400);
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

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(tournaments)
        .where(
          and(
            eq(tournaments.id, tournamentId),
            eq(tournaments.organisationId, organisationId),
          ),
        )
        .for("update");

      if (!existing) {
        return {
          error: "Tournament not found in this organisation.",
          status: 404 as const,
        };
      }

      if ("game" in body && !isSupportedGame(body.game)) {
        return {
          error: `Unsupported game. Use one of: ${SUPPORTED_GAMES.join(", ")}.`,
          status: 400 as const,
        };
      }

      if ("format" in body && !isSupportedFormat(body.format)) {
        return {
          error: "Unsupported tournament format.",
          status: 400 as const,
        };
      }

      if ("entryType" in body && !isEntryType(body.entryType)) {
        return {
          error: "entryType must be individual or team.",
          status: 400 as const,
        };
      }

      const structuralChanged =
        ("game" in body && body.game !== existing.game) ||
        ("format" in body && body.format !== existing.format) ||
        ("entryType" in body && body.entryType !== existing.entryType);

      if (structuralChanged) {
        const [existingReg] = await tx
          .select({ id: tournamentRegistrations.id })
          .from(tournamentRegistrations)
          .where(
            and(
              eq(tournamentRegistrations.tournamentId, existing.id),
              ne(tournamentRegistrations.status, "cancelled"),
            ),
          )
          .limit(1);

        if (existingReg) {
          return {
            error:
              "Cannot change game, format, or entryType once registrations or fixtures exist.",
            status: 409 as const,
          };
        }

        const [existingRound] = await tx
          .select({ id: tournamentRounds.id })
          .from(tournamentRounds)
          .where(eq(tournamentRounds.tournamentId, existing.id))
          .limit(1);

        if (existingRound) {
          return {
            error:
              "Cannot change game, format, or entryType once registrations or fixtures exist.",
            status: 409 as const,
          };
        }
      }

      const updates: Record<string, unknown> = { updatedAt: new Date() };

      if ("name" in body) {
        const tournamentName =
          typeof body.name === "string" ? body.name.trim() : "";
        if (tournamentName.length < 2 || tournamentName.length > 120) {
          return {
            error: "Tournament name must contain 2 to 120 characters.",
            status: 400 as const,
          };
        }
        updates.name = tournamentName;
      }

      if ("slug" in body) {
        const slug =
          typeof body.slug === "string" ? slugifyTournamentName(body.slug) : "";
        if (!slug) {
          return {
            error: "A valid tournament slug is required.",
            status: 400 as const,
          };
        }
        updates.slug = slug;
      }

      if ("game" in body) updates.game = body.game;
      if ("format" in body) updates.format = body.format;
      if ("entryType" in body) updates.entryType = body.entryType;

      if ("capacity" in body) {
        if (
          body.capacity !== null &&
          (!Number.isInteger(body.capacity) ||
            Number(body.capacity) < 2 ||
            Number(body.capacity) > 10000)
        ) {
          return {
            error:
              "Capacity must be a whole number from 2 to 10,000, or null.",
            status: 400 as const,
          };
        }
        updates.capacity = body.capacity as number | null;
      }

      if ("settings" in body) {
        if (
          !isPlainObject(body.settings) ||
          Object.keys(body.settings).length > 50 ||
          JSON.stringify(body.settings).length > 10000
        ) {
          return {
            error:
              "settings must be an object with at most 50 keys and no more than 10 KB.",
            status: 400 as const,
          };
        }
        updates.settings = body.settings;
      }

      let nextOpensAt = existing.registrationOpensAt;
      if ("registrationOpensAt" in body) {
        const parsed = parseOptionalDate(body.registrationOpensAt);
        if (parsed === undefined) {
          return {
            error:
              "Registration dates must be valid ISO date strings or null.",
            status: 400 as const,
          };
        }
        nextOpensAt = parsed;
        updates.registrationOpensAt = parsed;
      }

      let nextClosesAt = existing.registrationClosesAt;
      if ("registrationClosesAt" in body) {
        const parsed = parseOptionalDate(body.registrationClosesAt);
        if (parsed === undefined) {
          return {
            error:
              "Registration dates must be valid ISO date strings or null.",
            status: 400 as const,
          };
        }
        nextClosesAt = parsed;
        updates.registrationClosesAt = parsed;
      }

      if (nextOpensAt && nextClosesAt && nextClosesAt <= nextOpensAt) {
        return {
          error: "Registration closing time must be after opening time.",
          status: 400 as const,
        };
      }

      const effectiveEntryType = (updates.entryType ?? existing.entryType) as
        | "individual"
        | "team";

      if (effectiveEntryType === "team") {
        if (
          "minTeamSize" in body ||
          "maxTeamSize" in body ||
          updates.entryType === "team"
        ) {
          const minTeamSize =
            "minTeamSize" in body
              ? Number(body.minTeamSize)
              : (existing.minTeamSize ?? 2);
          const maxTeamSize =
            "maxTeamSize" in body
              ? Number(body.maxTeamSize)
              : (existing.maxTeamSize ?? 5);

          if (
            !Number.isInteger(minTeamSize) ||
            !Number.isInteger(maxTeamSize) ||
            minTeamSize < 2 ||
            maxTeamSize < minTeamSize ||
            maxTeamSize > 20
          ) {
            return {
              error:
                "Team size must be valid: minimum at least 2, maximum no greater than 20.",
              status: 400 as const,
            };
          }

          updates.minTeamSize = minTeamSize;
          updates.maxTeamSize = maxTeamSize;
        }
      } else {
        if (
          ("minTeamSize" in body &&
            body.minTeamSize !== null &&
            body.minTeamSize !== undefined) ||
          ("maxTeamSize" in body &&
            body.maxTeamSize !== null &&
            body.maxTeamSize !== undefined)
        ) {
          return {
            error: "Team size applies only to team tournaments.",
            status: 400 as const,
          };
        }
        if (updates.entryType === "individual") {
          updates.minTeamSize = null;
          updates.maxTeamSize = null;
        }
      }

      if (Object.keys(updates).length === 1) {
        return {
          error: "Provide at least one supported tournament field to update.",
          status: 400 as const,
        };
      }

      const [updated] = await tx
        .update(tournaments)
        .set(updates as never)
        .where(
          and(
            eq(tournaments.id, existing.id),
            eq(tournaments.organisationId, organisationId),
          ),
        )
        .returning();

      return { tournament: updated };
    });

    if ("error" in result) {
      return c.json({ error: result.error }, result.status);
    }

    return c.json({ tournament: result.tournament });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return c.json(
        {
          error:
            "A tournament with this slug already exists in this organisation.",
        },
        409,
      );
    }
    throw error;
  }
});

// Delete a draft tournament. Non-draft tournaments cannot be deleted.
routes.delete("/:organisationId/tournaments/:tournamentId", deleteTournaments, async (c) => {
  const tournamentId = c.req.param("tournamentId");
  if (!isUuid(tournamentId)) {
    return c.json({ error: "A valid tournamentId UUID is required." }, 400);
  }

  const organisationId = c.get("organisation").id;
  const [existing] = await db
    .select()
    .from(tournaments)
    .where(
      and(
        eq(tournaments.id, tournamentId),
        eq(tournaments.organisationId, organisationId),
      ),
    )
    .limit(1);

  if (!existing) {
    return c.json(
      { error: "Tournament not found in this organisation." },
      404,
    );
  }

  if (existing.status !== "draft") {
    return c.json({ error: "Only draft tournaments can be deleted." }, 409);
  }

  const deleted = await db
    .delete(tournaments)
    .where(
      and(
        eq(tournaments.id, existing.id),
        eq(tournaments.organisationId, organisationId),
        eq(tournaments.status, "draft"),
      ),
    )
    .returning({ id: tournaments.id });

  if (deleted.length === 0) {
    return c.json({ error: "Only draft tournaments can be deleted." }, 409);
  }

  return c.json({ success: true });
});

// Transition tournament from draft or registration_closed -> registration_open.
routes.post(
  "/:organisationId/tournaments/:tournamentId/open-registration",
  updateTournaments,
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
      return c.json(
        { error: "Tournament not found in this organisation." },
        404,
      );
    }

    if (
      tournament.status !== "draft" &&
      tournament.status !== "registration_closed"
    ) {
      return c.json(
        {
          error: `Cannot open registration. Current status: ${tournament.status}`,
        },
        409,
      );
    }

    const [updated] = await db
      .update(tournaments)
      .set({
        status: "registration_open",
        publishedAt: tournament.publishedAt ?? new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(tournaments.id, tournament.id),
          eq(tournaments.organisationId, organisationId),
        ),
      )
      .returning();

    createNotification({
      organisationId: updated.organisationId,
      targetRole: "all",
      type: "tournament_update",
      title: `Tournament Open: ${updated.name}`,
      message: `Registrations are now live for ${updated.name} (${updated.game.toUpperCase()}). Secure your bracket spot!`,
      actionPage: "Tournaments",
      actionLabel: "View Brackets",
      actionPayload: { tournamentId: updated.id },
    }).catch(() => {});

    return c.json({ tournament: updated });
  },
);

// Admin/organiser/referee registration list. Account identifiers are not returned.
routes.get(
  "/:organisationId/tournaments/:tournamentId/registrations",
  viewAllRegistrations,
  async (c) => {
    const tournamentId = c.req.param("tournamentId");
    if (!isUuid(tournamentId)) {
      return c.json({ error: "A valid tournamentId UUID is required." }, 400);
    }

    const [tournament] = await db
      .select({ id: tournaments.id })
      .from(tournaments)
      .where(
        and(
          eq(tournaments.id, tournamentId),
          eq(tournaments.organisationId, c.get("organisation").id),
        ),
      )
      .limit(1);

    if (!tournament) {
      return c.json(
        { error: "Tournament not found in this organisation." },
        404,
      );
    }

    const registrations = await db
      .select({
        id: tournamentRegistrations.id,
        entryType: tournamentRegistrations.entryType,
        teamId: tournamentRegistrations.teamId,
        teamName: teams.name,
        status: tournamentRegistrations.status,
        createdAt: tournamentRegistrations.createdAt,
        participantName: playerProfiles.displayName,
        gamerTag: playerProfiles.gamerTag,
        avatarUrl: playerProfiles.avatarUrl,
      })
      .from(tournamentRegistrations)
      .leftJoin(
        teams,
        eq(tournamentRegistrations.teamId, teams.id),
      )
      .leftJoin(
        playerProfiles,
        eq(
          tournamentRegistrations.participantUserId,
          playerProfiles.userId,
        ),
      )
      .where(eq(tournamentRegistrations.tournamentId, tournament.id))
      .orderBy(desc(tournamentRegistrations.createdAt));

    return c.json({ registrations });
  },
);

// A signed-in user registers themselves or a team they captain.
// Locking the tournament row serialises capacity checks for concurrent submissions.
routes.post(
  "/:organisationId/tournaments/:tournamentId/register",
  createRegistrations,
  async (c) => {
    const session = await getSession(c.req.raw.headers);
    if (!session) {
      return c.json({ error: "Authentication required." }, 401);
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

    const tournamentId = c.req.param("tournamentId");
    const organisationId = c.req.param("organisationId");

    if (!isUuid(tournamentId) || !isUuid(organisationId)) {
      return c.json(
        { error: "Valid organisation and tournament UUIDs are required." },
        400,
      );
    }

    const requestedTeamId =
      typeof body.teamId === "string" ? body.teamId : null;

    if (
      body.teamId !== undefined &&
      (requestedTeamId === null || !isUuid(requestedTeamId))
    ) {
      return c.json({ error: "teamId must be a valid UUID." }, 400);
    }

    try {
      const registration = await db.transaction(async (tx) => {
        await tx.execute(
          sql`SELECT id FROM tournaments WHERE id = ${tournamentId} AND organisation_id = ${organisationId} FOR UPDATE`,
        );

        const [tournament] = await tx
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
          return {
            error: "Tournament not found in this organisation.",
            status: 404 as const,
          };
        }

        if (tournament.status !== "registration_open") {
          return {
            error: "Registration is not open.",
            status: 409 as const,
          };
        }

        const now = new Date();

        if (
          tournament.registrationOpensAt &&
          tournament.registrationOpensAt > now
        ) {
          return {
            error: "Registration has not opened yet.",
            status: 409 as const,
          };
        }

        if (
          tournament.registrationClosesAt &&
          tournament.registrationClosesAt <= now
        ) {
          return {
            error: "Registration has closed.",
            status: 409 as const,
          };
        }

        let participantUserId: string | null = null;
        let teamId: string | null = null;

        if (tournament.entryType === "individual") {
          if (body.teamId !== undefined) {
            return {
              error: "This tournament accepts individual registrations only.",
              status: 400 as const,
            };
          }

          participantUserId = session.user.id;
        } else {
          if (!requestedTeamId) {
            return {
              error: "teamId is required for team registration.",
              status: 400 as const,
            };
          }

          const [team] = await tx
            .select()
            .from(teams)
            .where(
              and(
                eq(teams.id, requestedTeamId),
                eq(teams.organisationId, tournament.organisationId),
              ),
            )
            .limit(1);

          if (!team) {
            return {
              error: "Team not found in this organisation.",
              status: 404 as const,
            };
          }

          if (team.captainUserId !== session.user.id) {
            return {
              error: "Only the team captain can register this team.",
              status: 403 as const,
            };
          }

          const members = await tx
            .select({ userId: teamMembers.userId })
            .from(teamMembers)
            .where(eq(teamMembers.teamId, team.id));

          const minSize = tournament.minTeamSize ?? 2;
          const maxSize = tournament.maxTeamSize ?? 5;
          const sizeRule = normalizeTeamSizeRule(
            (tournament.settings as Record<string, unknown> | null)?.teamSizeRule,
          );

          if (
            members.length < minSize ||
            members.length > maxSize ||
            !matchesTeamSizeRule(members.length, sizeRule)
          ) {
            return {
              error: `Team must have ${minSize} to ${maxSize} members (${describeTeamSizeRule(sizeRule)}). Currently ${members.length}.`,
              status: 400 as const,
            };
          }

          // Enforce 1 team per player per event across registered teams
          const memberIds = members.map((m) => m.userId);
          if (memberIds.length > 0) {
            const eventTourneys = await tx
              .select({ id: tournaments.id })
              .from(tournaments)
              .where(
                and(
                  eq(tournaments.organisationId, organisationId),
                  eq(tournaments.eventId, tournament.eventId),
                ),
              );
            const eventTourneyIds = eventTourneys.map((et) => et.id);
            if (eventTourneyIds.length > 0) {
              const otherRegs = await tx
                .select({ teamId: tournamentRegistrations.teamId })
                .from(tournamentRegistrations)
                .where(
                  and(
                    eq(tournamentRegistrations.organisationId, organisationId),
                    inArray(tournamentRegistrations.tournamentId, eventTourneyIds),
                    eq(tournamentRegistrations.entryType, "team"),
                    ne(tournamentRegistrations.status, "cancelled"),
                  ),
                );
              const otherTeamIds = otherRegs
                .map((r) => r.teamId)
                .filter((id): id is string => Boolean(id) && id !== team.id);
              if (otherTeamIds.length > 0) {
                const conflicts = await tx
                  .select({ userId: teamMembers.userId })
                  .from(teamMembers)
                  .where(
                    and(
                      inArray(teamMembers.teamId, otherTeamIds),
                      inArray(teamMembers.userId, memberIds),
                    ),
                  )
                  .limit(1);
                if (conflicts.length > 0) {
                  return {
                    error: "One or more members of your team are already registered on another team for this event.",
                    status: 409 as const,
                  };
                }
              }
            }
          }

          teamId = team.id;
        }

        const existing = await tx
          .select({ id: tournamentRegistrations.id })
          .from(tournamentRegistrations)
          .where(
            and(
              eq(tournamentRegistrations.tournamentId, tournament.id),
              participantUserId
                ? eq(
                    tournamentRegistrations.participantUserId,
                    participantUserId,
                  )
                : eq(tournamentRegistrations.teamId, teamId!),
              ne(tournamentRegistrations.status, "cancelled"),
            ),
          )
          .limit(1);

        if (existing.length > 0) {
          return {
            error: "This participant or team is already registered.",
            status: 409 as const,
          };
        }

        const activeRegistrations = await tx
          .select({ id: tournamentRegistrations.id })
          .from(tournamentRegistrations)
          .where(
            and(
              eq(tournamentRegistrations.tournamentId, tournament.id),
              ne(tournamentRegistrations.status, "cancelled"),
            ),
          );

        const isFull =
          tournament.capacity !== null &&
          activeRegistrations.length >= tournament.capacity;

        const [created] = await tx
          .insert(tournamentRegistrations)
          .values({
            organisationId: tournament.organisationId,
            tournamentId: tournament.id,
            entryType: tournament.entryType,
            participantUserId,
            teamId,
            status: isFull ? "waitlisted" : "confirmed",
            registeredByUserId: session.user.id,
          })
          .returning();

        return {
          registration: created,
          tournament,
          status: isFull ? (202 as const) : (201 as const),
        };
      });

      if ("error" in registration) {
        return c.json({ error: registration.error }, registration.status);
      }

      const reg = registration.registration;
      const targetTournament = registration.tournament;
      createNotification({
        userId: session.user.id,
        organisationId: targetTournament.organisationId,
        type: "registration",
        title: `Registration ${reg.status === "confirmed" ? "Confirmed" : "Waitlisted"}`,
        message: `You are registered for ${targetTournament.name}. Entry type: ${reg.entryType}. Status: ${reg.status}.`,
        actionPage: "Tournaments",
        actionLabel: "View Tournament",
        actionPayload: { tournamentId: targetTournament.id, registrationId: reg.id },
      }).catch(() => {});

      return c.json(
        { registration: registration.registration },
        registration.status,
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        return c.json(
          { error: "This participant or team is already registered." },
          409,
        );
      }
      throw error;
    }
  },
);

// ── Participant Registrations & Cancellation ──────────────────────────

// List caller's active tournament registrations across the organisation
routes.get("/:organisationId/my-registrations", manageOrViewOwnRegistrations, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const orgId = c.get("organisation").id;

  // Individual registrations
  const individualRegs = await db
    .select({
      id: tournamentRegistrations.id,
      tournamentId: tournamentRegistrations.tournamentId,
      entryType: tournamentRegistrations.entryType,
      status: tournamentRegistrations.status,
      createdAt: tournamentRegistrations.createdAt,
      tournamentName: tournaments.name,
      game: tournaments.game,
      format: tournaments.format,
      tournamentStatus: tournaments.status,
    })
    .from(tournamentRegistrations)
    .innerJoin(tournaments, eq(tournamentRegistrations.tournamentId, tournaments.id))
    .where(
      and(
        eq(tournamentRegistrations.organisationId, orgId),
        eq(tournamentRegistrations.participantUserId, session.user.id),
        ne(tournamentRegistrations.status, "cancelled"),
      ),
    );

  // Teams where user is a member
  const userTeams = await db
    .select({ teamId: teamMembers.teamId })
    .from(teamMembers)
    .where(eq(teamMembers.userId, session.user.id));

  const teamIds = userTeams.map((t) => t.teamId);

  let teamRegs: any[] = [];
  if (teamIds.length > 0) {
    teamRegs = await db
      .select({
        id: tournamentRegistrations.id,
        tournamentId: tournamentRegistrations.tournamentId,
        entryType: tournamentRegistrations.entryType,
        teamId: tournamentRegistrations.teamId,
        status: tournamentRegistrations.status,
        createdAt: tournamentRegistrations.createdAt,
        tournamentName: tournaments.name,
        game: tournaments.game,
        format: tournaments.format,
        tournamentStatus: tournaments.status,
      })
      .from(tournamentRegistrations)
      .innerJoin(tournaments, eq(tournamentRegistrations.tournamentId, tournaments.id))
      .where(
        and(
          eq(tournamentRegistrations.organisationId, orgId),
          inArray(tournamentRegistrations.teamId, teamIds),
          ne(tournamentRegistrations.status, "cancelled"),
        ),
      );
  }

  return c.json({ registrations: [...individualRegs, ...teamRegs] });
});

// Cancel a registration and automatically promote the next waitlisted entry
routes.post(
  "/:organisationId/tournaments/:tournamentId/registrations/:registrationId/cancel",
  manageOrViewOwnRegistrations,
  async (c) => {
    const session = await getSession(c.req.raw.headers);
    if (!session) return c.json({ error: "Authentication required." }, 401);

    const orgId = c.get("organisation").id;
    const tournamentId = c.req.param("tournamentId");
    const registrationId = c.req.param("registrationId");

    if (!isUuid(tournamentId) || !isUuid(registrationId)) {
      return c.json({ error: "Invalid UUID." }, 400);
    }

    const canManageRegistrations = c.get("hasPermission")("registrations:manage");

    // Lock tournament row and perform authorization, cancellation, and waitlist promotion atomically
    const result = await db.transaction(async (tx) => {
      const [tournament] = await tx
        .select()
        .from(tournaments)
        .where(and(eq(tournaments.id, tournamentId), eq(tournaments.organisationId, orgId)))
        .for("update")
        .limit(1);

      if (!tournament) {
        return { error: "Tournament not found.", status: 404 as const };
      }
      if (tournament.status === "in_progress" || tournament.status === "completed") {
        return { error: "Cannot cancel registrations once matches have begun.", status: 409 as const };
      }

      const [targetReg] = await tx
        .select()
        .from(tournamentRegistrations)
        .where(
          and(
            eq(tournamentRegistrations.id, registrationId),
            eq(tournamentRegistrations.tournamentId, tournamentId),
            eq(tournamentRegistrations.organisationId, orgId),
          ),
        )
        .for("update")
        .limit(1);

      if (!targetReg) {
        return { error: "Registration not found.", status: 404 as const };
      }
      if (targetReg.status === "cancelled") {
        return { error: "Registration is already cancelled.", status: 409 as const };
      }

      let isAuthorized = canManageRegistrations || targetReg.participantUserId === session.user.id;
      if (!isAuthorized && targetReg.entryType === "team" && targetReg.teamId) {
        const [team] = await tx
          .select({ captainUserId: teams.captainUserId })
          .from(teams)
          .where(and(eq(teams.id, targetReg.teamId), eq(teams.organisationId, orgId)))
          .limit(1);
        if (team?.captainUserId === session.user.id) isAuthorized = true;
      }
      if (!isAuthorized) {
        return { error: "You are not authorized to cancel this registration.", status: 403 as const };
      }

      const wasConfirmed = targetReg.status === "confirmed";

      // 1. Mark target registration as cancelled
      await tx
        .update(tournamentRegistrations)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(
          and(
            eq(tournamentRegistrations.id, registrationId),
            eq(tournamentRegistrations.organisationId, orgId),
          ),
        );

      // 2. If it was confirmed, find earliest waitlisted entry with row lock and promote it
      let promotedRegistration = null;
      if (wasConfirmed) {
        const [earliestWaitlist] = await tx
          .select()
          .from(tournamentRegistrations)
          .where(
            and(
              eq(tournamentRegistrations.organisationId, orgId),
              eq(tournamentRegistrations.tournamentId, tournamentId),
              eq(tournamentRegistrations.status, "waitlisted"),
            ),
          )
          .orderBy(tournamentRegistrations.createdAt)
          .for("update", { skipLocked: true })
          .limit(1);

        if (earliestWaitlist) {
          const [promoted] = await tx
            .update(tournamentRegistrations)
            .set({ status: "confirmed", updatedAt: new Date() })
            .where(eq(tournamentRegistrations.id, earliestWaitlist.id))
            .returning();
          promotedRegistration = promoted;
        }
      }

      return { promotedRegistration };
    });

    if ("error" in result) {
      return c.json({ error: result.error }, result.status);
    }

    return c.json({
      success: true,
      message: "Registration cancelled successfully.",
      promotedWaitlistEntry: result.promotedRegistration,
    });
  },
);

export { routes as tournamentRoutes };
