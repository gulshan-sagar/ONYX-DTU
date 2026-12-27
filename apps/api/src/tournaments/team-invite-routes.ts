import { Hono } from "hono";
import { and, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import {
  db,
  events,
  organisationMemberships,
  playerProfiles,
  teamInvitations,
  teamMembers,
  teams,
  tournaments,
  user,
} from "@onyx/db";
import { auth } from "../auth/index.js";
import { requireOrganisationPermission } from "../auth/permissions.js";
import { isUuid } from "../auth/role-policy.js";
import { createNotification } from "../services/notifications.js";
import { isLikelyEmailAddress } from "./team-rules.js";

const routes = new Hono();
const viewTeams = requireOrganisationPermission("teams:view");
const createTeams = requireOrganisationPermission("teams:create");

async function getSession(headers: Headers) {
  return auth.api.getSession({ headers });
}

export async function isTeamEventLocked(
  organisationId: string,
  eventId: string | null | undefined,
  executor: Pick<typeof db, "select"> = db,
): Promise<boolean> {
  if (!eventId) return false;
  const [ev] = await executor
    .select({ status: events.status, startsAt: events.startsAt })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.organisationId, organisationId)))
    .limit(1);
  if (!ev) return false;
  if (ev.status === "in_progress" || ev.status === "completed") return true;
  if (ev.startsAt && ev.startsAt <= new Date()) return true;

  const activeTourneys = await executor
    .select({ id: tournaments.id })
    .from(tournaments)
    .where(
      and(
        eq(tournaments.organisationId, organisationId),
        eq(tournaments.eventId, eventId),
        inArray(tournaments.status, ["in_progress", "completed"]),
      ),
    )
    .limit(1);
  return activeTourneys.length > 0;
}

// Real-time player search for adding/inviting players to a team.
// SECURITY: Non-staff can ONLY search by username/gamerTag/name (NEVER by email, and email is never returned).
routes.get("/:organisationId/teams/candidate-search", viewTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const callerRole = c.get("organisationMembership")?.role;
  const isStaff =
    callerRole === "owner" || callerRole === "admin" || callerRole === "organiser";

  const orgId = c.get("organisation").id;
  const rawQuery = (c.req.query("q") || "").trim().replace(/^@/, "");
  const eventId = (c.req.query("eventId") || "").trim();
  const teamId = (c.req.query("teamId") || "").trim();

  if (rawQuery.length < 2) {
    return c.json({ users: [], emailSearchBlocked: false });
  }
  if (eventId && !isUuid(eventId)) {
    return c.json({ error: "Invalid eventId UUID." }, 400);
  }
  if (teamId && !isUuid(teamId)) {
    return c.json({ error: "Invalid teamId UUID." }, 400);
  }

  // Strictly block email searches for non-staff
  if (!isStaff && isLikelyEmailAddress(rawQuery)) {
    return c.json({
      users: [],
      emailSearchBlocked: true,
      message: "Search by username or gamer tag only (email search is restricted to staff).",
    });
  }

  const escaped = rawQuery.replace(/[\\%_]/g, "\\$&");
  const pattern = `%${escaped}%`;

  const searchPredicate = isStaff
    ? or(
        ilike(playerProfiles.gamerTag, pattern),
        ilike(playerProfiles.displayName, pattern),
        ilike(user.name, pattern),
        ilike(user.email, pattern),
      )
    : or(
        ilike(playerProfiles.gamerTag, pattern),
        ilike(playerProfiles.displayName, pattern),
        ilike(user.name, pattern),
      );

  const matched = await db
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
        searchPredicate,
        ne(user.id, session.user.id),
      ),
    )
    .limit(10);

  if (matched.length === 0) {
    return c.json({ users: [], emailSearchBlocked: false });
  }

  const userIds = matched.map((u) => u.userId);
  const alreadyInTeamSet = new Set<string>();
  const pendingInviteSet = new Set<string>();
  const inAnotherEventTeamSet = new Set<string>();

  if (teamId) {
    const [scopedTeam] = await db
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.id, teamId), eq(teams.organisationId, orgId)))
      .limit(1);
    if (!scopedTeam) {
      return c.json({ error: "Team not found in this organisation." }, 404);
    }

    const members = await db
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), inArray(teamMembers.userId, userIds)));
    for (const m of members) alreadyInTeamSet.add(m.userId);

    const invites = await db
      .select({ invitedUserId: teamInvitations.invitedUserId })
      .from(teamInvitations)
      .where(
        and(
          eq(teamInvitations.organisationId, orgId),
          eq(teamInvitations.teamId, teamId),
          eq(teamInvitations.status, "pending"),
          inArray(teamInvitations.invitedUserId, userIds),
        ),
      );
    for (const inv of invites) pendingInviteSet.add(inv.invitedUserId);
  }

  if (eventId) {
    const eventMembers = await db
      .select({ userId: teamMembers.userId, teamId: teamMembers.teamId })
      .from(teamMembers)
      .innerJoin(teams, eq(teamMembers.teamId, teams.id))
      .where(
        and(
          eq(teams.organisationId, orgId),
          eq(teams.eventId, eventId),
          inArray(teamMembers.userId, userIds),
        ),
      );
    for (const em of eventMembers) {
      if (!teamId || em.teamId !== teamId) {
        inAnotherEventTeamSet.add(em.userId);
      }
    }
  }

  return c.json({
    emailSearchBlocked: false,
    users: matched.map((u) => ({
      userId: u.userId,
      displayName: u.displayName || u.userName || "Player",
      gamerTag: u.gamerTag || null,
      avatarUrl: u.avatarUrl || null,
      ...(isStaff ? { email: u.email || null } : {}),
      alreadyInTeam: alreadyInTeamSet.has(u.userId),
      pendingInvite: pendingInviteSet.has(u.userId),
      inAnotherEventTeam: inAnotherEventTeamSet.has(u.userId),
    })),
  });
});

// List incoming pending invitations for the caller (and sent invites for teams they captain)
routes.get("/:organisationId/team-invitations", viewTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);
  const orgId = c.get("organisation").id;

  const incomingRows = await db
    .select({
      id: teamInvitations.id,
      teamId: teamInvitations.teamId,
      eventId: teamInvitations.eventId,
      status: teamInvitations.status,
      message: teamInvitations.message,
      createdAt: teamInvitations.createdAt,
      invitedByUserId: teamInvitations.invitedByUserId,
      teamName: teams.name,
      teamTag: teams.tag,
      targetSize: teams.targetSize,
      eventName: events.name,
      inviterDisplayName: playerProfiles.displayName,
      inviterGamerTag: playerProfiles.gamerTag,
      inviterName: user.name,
    })
    .from(teamInvitations)
    .innerJoin(teams, eq(teamInvitations.teamId, teams.id))
    .leftJoin(events, eq(teamInvitations.eventId, events.id))
    .leftJoin(playerProfiles, eq(teamInvitations.invitedByUserId, playerProfiles.userId))
    .leftJoin(user, eq(teamInvitations.invitedByUserId, user.id))
    .where(
      and(
        eq(teamInvitations.organisationId, orgId),
        eq(teamInvitations.invitedUserId, session.user.id),
        eq(teamInvitations.status, "pending"),
      ),
    )
    .orderBy(desc(teamInvitations.createdAt));

  // Batched lookup of member counts & event lock status (eliminates N+1 DB calls)
  const incomingTeamIds = Array.from(new Set(incomingRows.map((r) => r.teamId)));
  const incomingEventIds = Array.from(
    new Set(incomingRows.map((r) => r.eventId).filter((id): id is string => Boolean(id))),
  );

  const [memberRowsAll, eventRowsAll, activeTourneysAll] =
    incomingRows.length > 0
      ? await Promise.all([
          db
            .select({ teamId: teamMembers.teamId })
            .from(teamMembers)
            .where(inArray(teamMembers.teamId, incomingTeamIds)),
          incomingEventIds.length > 0
            ? db
                .select({ id: events.id, status: events.status, startsAt: events.startsAt })
                .from(events)
                .where(and(eq(events.organisationId, orgId), inArray(events.id, incomingEventIds)))
            : Promise.resolve([]),
          incomingEventIds.length > 0
            ? db
                .select({ eventId: tournaments.eventId })
                .from(tournaments)
                .where(
                  and(
                    eq(tournaments.organisationId, orgId),
                    inArray(tournaments.eventId, incomingEventIds),
                    inArray(tournaments.status, ["in_progress", "completed"]),
                  ),
                )
            : Promise.resolve([]),
        ])
      : [[], [], []];

  const memberCountByTeam = new Map<string, number>();
  for (const m of memberRowsAll) {
    memberCountByTeam.set(m.teamId, (memberCountByTeam.get(m.teamId) ?? 0) + 1);
  }
  const eventById = new Map(eventRowsAll.map((e) => [e.id, e]));
  const lockedEventIds = new Set(activeTourneysAll.map((t) => t.eventId));
  const now = new Date();

  const incoming = incomingRows.map((row) => {
    const ev = row.eventId ? eventById.get(row.eventId) : undefined;
    const locked = Boolean(
      row.eventId &&
        (lockedEventIds.has(row.eventId) ||
          ev?.status === "in_progress" ||
          ev?.status === "completed" ||
          (ev?.startsAt && ev.startsAt <= now)),
    );
    return {
      id: row.id,
      teamId: row.teamId,
      teamName: row.teamName,
      teamTag: row.teamTag,
      eventId: row.eventId,
      eventName: row.eventName,
      targetSize: row.targetSize,
      currentMemberCount: memberCountByTeam.get(row.teamId) ?? 0,
      eventLocked: locked,
      inviterName: row.inviterDisplayName || row.inviterName || "Captain",
      inviterGamerTag: row.inviterGamerTag || null,
      message: row.message,
      createdAt: row.createdAt,
    };
  });

  // Sent pending invites for teams this user captains
  const myCaptainTeams = await db
    .select({ id: teams.id })
    .from(teams)
    .where(and(eq(teams.organisationId, orgId), eq(teams.captainUserId, session.user.id)));
  const myCaptainIds = myCaptainTeams.map((t) => t.id);

  let sent: Array<Record<string, unknown>> = [];
  if (myCaptainIds.length > 0) {
    const sentRows = await db
      .select({
        id: teamInvitations.id,
        teamId: teamInvitations.teamId,
        teamName: teams.name,
        invitedUserId: teamInvitations.invitedUserId,
        status: teamInvitations.status,
        createdAt: teamInvitations.createdAt,
        displayName: playerProfiles.displayName,
        gamerTag: playerProfiles.gamerTag,
        userName: user.name,
      })
      .from(teamInvitations)
      .innerJoin(teams, eq(teamInvitations.teamId, teams.id))
      .leftJoin(playerProfiles, eq(teamInvitations.invitedUserId, playerProfiles.userId))
      .leftJoin(user, eq(teamInvitations.invitedUserId, user.id))
      .where(
        and(
          eq(teamInvitations.organisationId, orgId),
          inArray(teamInvitations.teamId, myCaptainIds),
          eq(teamInvitations.status, "pending"),
        ),
      )
      .orderBy(desc(teamInvitations.createdAt));

    sent = sentRows.map((r) => ({
      id: r.id,
      teamId: r.teamId,
      teamName: r.teamName,
      invitedUserId: r.invitedUserId,
      displayName: r.displayName || r.userName || "Player",
      gamerTag: r.gamerTag || null,
      status: r.status,
      createdAt: r.createdAt,
    }));
  }

  return c.json({ incoming, sent });
});

// Send "Request to join Your Team" invitation (captain or owner/admin)
routes.post("/:organisationId/teams/:teamId/invitations", createTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const callerRole = c.get("organisationMembership")?.role;
  const isOwnerOrAdmin = callerRole === "owner" || callerRole === "admin";
  const orgId = c.get("organisation").id;
  const teamId = c.req.param("teamId");
  if (!isUuid(teamId)) return c.json({ error: "Valid teamId UUID is required." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON." }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return c.json({ error: "Request body must be a JSON object." }, 400);
  }
  const b = body as Record<string, unknown>;
  const targetUserId = typeof b.userId === "string" ? b.userId.trim() : "";
  if (!targetUserId) {
    return c.json({ error: "A valid target userId is required." }, 400);
  }

  const [team] = await db
    .select()
    .from(teams)
    .where(and(eq(teams.id, teamId), eq(teams.organisationId, orgId)))
    .limit(1);
  if (!team) return c.json({ error: "Team not found." }, 404);
  if (team.captainUserId !== session.user.id && !isOwnerOrAdmin) {
    return c.json({ error: "Only the team captain or Owner/Admin can invite players." }, 403);
  }

  if (!isOwnerOrAdmin && (await isTeamEventLocked(orgId, team.eventId))) {
    return c.json(
      { error: "Event has already started — rosters are locked unless an Owner or Admin updates them." },
      409,
    );
  }

  if (targetUserId === team.captainUserId) {
    return c.json({ error: "The team captain is already on this team." }, 400);
  }

  // Verify target user is an active member of this organisation (prevents cross-tenant invites & org auto-provisioning)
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
    return c.json({ error: "Player must be a member of this organisation before receiving a team invite." }, 404);
  }

  // Check current team size vs targetSize
  const currentMembers = await db
    .select({ userId: teamMembers.userId })
    .from(teamMembers)
    .where(eq(teamMembers.teamId, teamId));
  if (currentMembers.some((m) => m.userId === targetUserId)) {
    return c.json({ error: "This player is already on your team." }, 409);
  }
  if (team.targetSize && currentMembers.length >= team.targetSize) {
    return c.json(
      { error: `Team is already full (${currentMembers.length}/${team.targetSize}).` },
      409,
    );
  }

  // Enforce 1 team per user per event
  if (team.eventId) {
    const [existingInEvent] = await db
      .select({ teamId: teamMembers.teamId, teamName: teams.name })
      .from(teamMembers)
      .innerJoin(teams, eq(teamMembers.teamId, teams.id))
      .where(
        and(
          eq(teams.organisationId, orgId),
          eq(teams.eventId, team.eventId),
          eq(teamMembers.userId, targetUserId),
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

  const [inviterProfile] = await db
    .select({ displayName: playerProfiles.displayName })
    .from(playerProfiles)
    .where(eq(playerProfiles.userId, session.user.id))
    .limit(1);
  const inviterName = inviterProfile?.displayName || session.user.name || "A captain";
  const inviteMessage = `Would you like to join ${inviterName}'s ${team.name} team?`;

  try {
    const [invitation] = await db
      .insert(teamInvitations)
      .values({
        organisationId: orgId,
        teamId: team.id,
        eventId: team.eventId,
        invitedUserId: targetUserId,
        invitedByUserId: session.user.id,
        status: "pending",
        message: inviteMessage,
      })
      .returning();

    // Small 50ms stagger so simultaneous competing invites arrive clearly ordered for user decision
    await new Promise((resolve) => setTimeout(resolve, 50));

    await createNotification({
      organisationId: orgId,
      userId: targetUserId,
      type: "team_invite",
      title: `Team Invite: ${team.name}`,
      message: inviteMessage,
      actionPage: "Players",
      actionLabel: "Review Invite",
      actionPayload: {
        invitationId: invitation.id,
        teamId: team.id,
        teamName: team.name,
        eventId: team.eventId,
        inviterName,
      },
    }).catch(() => {});

    return c.json({ invitation }, 201);
  } catch (err: any) {
    if (err?.code === "23505") {
      return c.json({ error: "A pending invitation already exists for this player." }, 409);
    }
    throw err;
  }
});

// Target player approves or denies a pending team invitation
routes.post("/:organisationId/team-invitations/:invitationId/respond", viewTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const orgId = c.get("organisation").id;
  const invitationId = c.req.param("invitationId");
  if (!isUuid(invitationId)) return c.json({ error: "Invalid invitationId UUID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON." }, 400);
  }
  const decision = (body as Record<string, unknown>)?.decision;
  if (decision !== "accept" && decision !== "decline") {
    return c.json({ error: 'decision must be "accept" or "decline".' }, 400);
  }

  const [responderProfile] = await db
    .select({ displayName: playerProfiles.displayName, gamerTag: playerProfiles.gamerTag })
    .from(playerProfiles)
    .where(eq(playerProfiles.userId, session.user.id))
    .limit(1);
  const responderLabel = responderProfile?.displayName || session.user.name || "Player";

  const result = await db.transaction(async (tx) => {
    const [inv] = await tx
      .select()
      .from(teamInvitations)
      .where(
        and(
          eq(teamInvitations.id, invitationId),
          eq(teamInvitations.organisationId, orgId),
        ),
      )
      .for("update")
      .limit(1);

    if (!inv) return { error: "Invitation not found.", status: 404 as const };
    if (inv.invitedUserId !== session.user.id) {
      return { error: "Only the invited player can respond to this invitation.", status: 403 as const };
    }
    if (inv.status !== "pending") {
      return { error: `Invitation has already been ${inv.status}.`, status: 409 as const };
    }

    const [team] = await tx
      .select()
      .from(teams)
      .where(and(eq(teams.id, inv.teamId), eq(teams.organisationId, orgId)))
      .for("update")
      .limit(1);
    if (!team) return { error: "Team no longer exists.", status: 404 as const };

    if (decision === "decline") {
      await tx
        .update(teamInvitations)
        .set({ status: "declined", respondedAt: new Date() })
        .where(and(eq(teamInvitations.id, inv.id), eq(teamInvitations.status, "pending")));
      return {
        ok: true as const,
        decision: "declined" as const,
        teamId: team.id,
        teamName: team.name,
        captainUserId: team.captainUserId,
        cancelledCompeting: 0,
      };
    }

    if (await isTeamEventLocked(orgId, team.eventId, tx)) {
      return {
        error: "Event has already started — you can no longer join this team.",
        status: 409 as const,
      };
    }

    // Serialize accept decisions for this (user, event) to prevent joining two teams in the same event
    if (team.eventId) {
      const lockKey = `${session.user.id}:${team.eventId}`;
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`);

      const [alreadyInEvent] = await tx
        .select({ teamId: teamMembers.teamId, teamName: teams.name })
        .from(teamMembers)
        .innerJoin(teams, eq(teamMembers.teamId, teams.id))
        .where(
          and(
            eq(teams.organisationId, orgId),
            eq(teams.eventId, team.eventId),
            eq(teamMembers.userId, session.user.id),
          ),
        )
        .limit(1);
      if (alreadyInEvent) {
        return {
          error: `You are already on team "${alreadyInEvent.teamName}" for this event. Choose one team per event.`,
          status: 409 as const,
        };
      }
    }

    // Verify team capacity
    const members = await tx
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(eq(teamMembers.teamId, team.id));
    if (team.targetSize && members.length >= team.targetSize) {
      return { error: `Team "${team.name}" is already full.`, status: 409 as const };
    }

    // Ensure user is an org member (so they appear in My Teams & Rosters)
    const [existingOrgMember] = await tx
      .select({ id: organisationMemberships.id })
      .from(organisationMemberships)
      .where(
        and(
          eq(organisationMemberships.organisationId, orgId),
          eq(organisationMemberships.userId, session.user.id),
        ),
      )
      .limit(1);
    if (!existingOrgMember) {
      await tx.insert(organisationMemberships).values({
        organisationId: orgId,
        userId: session.user.id,
        role: "participant",
      });
    }

    if (!members.some((m) => m.userId === session.user.id)) {
      await tx
        .insert(teamMembers)
        .values({
          teamId: team.id,
          userId: session.user.id,
          role: "member",
        })
        .onConflictDoNothing();
    }

    await tx
      .update(teamInvitations)
      .set({ status: "accepted", respondedAt: new Date() })
      .where(eq(teamInvitations.id, inv.id));

    // Automatically cancel any competing pending invites for the same event so 1 team per event holds cleanly
    let cancelledCompeting = 0;
    if (team.eventId) {
      const cancelled = await tx
        .update(teamInvitations)
        .set({ status: "cancelled", respondedAt: new Date() })
        .where(
          and(
            eq(teamInvitations.organisationId, orgId),
            eq(teamInvitations.eventId, team.eventId),
            eq(teamInvitations.invitedUserId, session.user.id),
            eq(teamInvitations.status, "pending"),
            ne(teamInvitations.id, inv.id),
          ),
        )
        .returning({ id: teamInvitations.id });
      cancelledCompeting = cancelled.length;
    }

    return {
      ok: true as const,
      decision: "accepted" as const,
      teamId: team.id,
      teamName: team.name,
      captainUserId: team.captainUserId,
      cancelledCompeting,
    };
  });

  if ("error" in result) {
    return c.json({ error: result.error }, result.status);
  }

  // Notify captain immediately of Accept or Decline
  await createNotification({
    organisationId: orgId,
    userId: result.captainUserId,
    type: "team_invite",
    title:
      result.decision === "accepted"
        ? `${responderLabel} Joined ${result.teamName}`
        : `${responderLabel} Declined Invite`,
    message:
      result.decision === "accepted"
        ? `${responderLabel} approved your invite and joined ${result.teamName}!`
        : `${responderLabel} didn't accept your invite to join ${result.teamName}.`,
    actionPage: "Players",
    actionLabel: "View Team",
    actionPayload: { teamId: result.teamId, teamName: result.teamName },
  }).catch(() => {});

  return c.json(result);
});

// Member voluntarily leaves a team (ALLOWED ONLY before the event starts)
routes.delete("/:organisationId/teams/:teamId/leave", viewTeams, async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session) return c.json({ error: "Authentication required." }, 401);

  const orgId = c.get("organisation").id;
  const teamId = c.req.param("teamId");
  if (!isUuid(teamId)) return c.json({ error: "Valid teamId UUID is required." }, 400);

  const [team] = await db
    .select()
    .from(teams)
    .where(and(eq(teams.id, teamId), eq(teams.organisationId, orgId)))
    .limit(1);
  if (!team) return c.json({ error: "Team not found." }, 404);

  if (team.captainUserId === session.user.id) {
    return c.json(
      { error: "Captains cannot leave their own team. Ask an Owner/Admin to manage roster changes." },
      400,
    );
  }

  const locked = await isTeamEventLocked(orgId, team.eventId);
  if (locked) {
    return c.json(
      { error: "Event has already started — you cannot leave this team unless an Owner or Admin removes you." },
      409,
    );
  }

  const deleted = await db
    .delete(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, session.user.id)))
    .returning({ id: teamMembers.id });

  if (deleted.length === 0) {
    return c.json({ error: "You are not a member of this team." }, 404);
  }

  await createNotification({
    organisationId: orgId,
    userId: team.captainUserId,
    type: "team_invite",
    title: `Member Left ${team.name}`,
    message: `${session.user.name || "A player"} left your team ${team.name} before the event started.`,
    actionPage: "Players",
    actionLabel: "View Team",
    actionPayload: { teamId: team.id },
  }).catch(() => {});

  return c.json({ success: true, message: `You have left ${team.name}.` });
});

// STRICT RBAC: Owner or Admin moves a player from one team to another (works even after event starts!)
routes.post("/:organisationId/teams/:teamId/reassign-member", createTeams, async (c) => {
  const callerRole = c.get("organisationMembership")?.role;
  if (callerRole !== "owner" && callerRole !== "admin") {
    return c.json(
      { error: "Only Organisation Owners and Administrators can reassign players between teams." },
      403,
    );
  }

  const orgId = c.get("organisation").id;
  const sourceTeamId = c.req.param("teamId");
  if (!isUuid(sourceTeamId)) return c.json({ error: "Valid teamId UUID is required." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON." }, 400);
  }
  const b = (body || {}) as Record<string, unknown>;
  const memberUserId = typeof b.memberUserId === "string" ? b.memberUserId.trim() : "";
  const targetTeamId = typeof b.targetTeamId === "string" ? b.targetTeamId.trim() : "";

  if (!memberUserId || !isUuid(targetTeamId)) {
    return c.json({ error: "Valid memberUserId and targetTeamId UUID are required." }, 400);
  }
  if (sourceTeamId === targetTeamId) {
    return c.json({ error: "Target team must be different from current team." }, 400);
  }

  const [sourceTeam] = await db
    .select()
    .from(teams)
    .where(and(eq(teams.id, sourceTeamId), eq(teams.organisationId, orgId)))
    .limit(1);
  const [targetTeam] = await db
    .select()
    .from(teams)
    .where(and(eq(teams.id, targetTeamId), eq(teams.organisationId, orgId)))
    .limit(1);

  if (!sourceTeam || !targetTeam) {
    return c.json({ error: "Source or target team not found in this organisation." }, 404);
  }
  if (sourceTeam.captainUserId === memberUserId) {
    return c.json({ error: "Cannot move the team captain directly." }, 400);
  }

  const moveResult = await db.transaction(async (tx) => {
    const [lockedTarget] = await tx
      .select()
      .from(teams)
      .where(and(eq(teams.id, targetTeamId), eq(teams.organisationId, orgId)))
      .for("update")
      .limit(1);
    if (!lockedTarget) {
      return { error: "Target team not found in this organisation.", status: 404 as const };
    }

    // Verify player belongs to the organisation
    const [orgMember] = await tx
      .select({ id: organisationMemberships.id })
      .from(organisationMemberships)
      .where(
        and(
          eq(organisationMemberships.organisationId, orgId),
          eq(organisationMemberships.userId, memberUserId),
        ),
      )
      .limit(1);
    if (!orgMember) {
      return { error: "Player must be a member of this organisation.", status: 400 as const };
    }

    // Verify player is actually on the source team before moving
    const [removed] = await tx
      .delete(teamMembers)
      .where(and(eq(teamMembers.teamId, sourceTeamId), eq(teamMembers.userId, memberUserId)))
      .returning({ id: teamMembers.id });
    if (!removed) {
      return { error: "Player is not a member of the source team.", status: 404 as const };
    }

    // Check target team capacity
    const targetMembers = await tx
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(eq(teamMembers.teamId, targetTeamId));
    if (targetMembers.some((m) => m.userId === memberUserId)) {
      return { error: `Player is already on ${lockedTarget.name}.`, status: 409 as const };
    }
    if (lockedTarget.targetSize && targetMembers.length >= lockedTarget.targetSize) {
      return {
        error: `Target team "${lockedTarget.name}" is already full (${targetMembers.length}/${lockedTarget.targetSize}).`,
        status: 409 as const,
      };
    }

    // Enforce 1 team per user per event on target team (source membership already removed in this tx)
    if (lockedTarget.eventId) {
      const [conflict] = await tx
        .select({ teamName: teams.name })
        .from(teamMembers)
        .innerJoin(teams, eq(teamMembers.teamId, teams.id))
        .where(
          and(
            eq(teams.organisationId, orgId),
            eq(teams.eventId, lockedTarget.eventId),
            eq(teamMembers.userId, memberUserId),
          ),
        )
        .limit(1);
      if (conflict) {
        throw Object.assign(
          new Error(`Player is already on team "${conflict.teamName}" for this event.`),
          { httpStatus: 409 },
        );
      }
    }

    await tx.insert(teamMembers).values({
      teamId: targetTeamId,
      userId: memberUserId,
      role: "member",
    });

    return { ok: true as const };
  }).catch((err: any) => {
    if (err?.httpStatus === 409) {
      return { error: err.message as string, status: 409 as const };
    }
    throw err;
  });

  if ("error" in moveResult) {
    return c.json({ error: moveResult.error }, moveResult.status);
  }

  return c.json({
    success: true,
    message: `Player moved from ${sourceTeam.name} to ${targetTeam.name}.`,
  });
});

export { routes as teamInviteRoutes };
