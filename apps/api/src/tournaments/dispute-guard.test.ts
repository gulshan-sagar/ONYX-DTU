import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MembershipRole } from "@onyx/db";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const TOURNAMENT_ID = "22222222-2222-4222-8222-222222222222";
const MATCH_ID = "33333333-3333-4333-8333-333333333333";
const TEAM_ID = "44444444-4444-4444-8444-444444444444";

const mocks = vi.hoisted(() => {
  const state = {
    userId: "user-participant-1",
    role: "participant" as MembershipRole,
    permissions: [] as string[],
    isMember: true,
    txSelectQueue: [] as unknown[][],
  };

  const organisationsTable = { __table: "organisations", id: "organisations.id" };
  const membershipsTable = {
    __table: "organisation_memberships",
    organisationId: "organisation_memberships.organisation_id",
    userId: "organisation_memberships.user_id",
  };

  function makeSelectChain(queue: unknown[][], tableResolver?: (tbl: unknown) => unknown[] | null) {
    let resolvedRows: unknown[] | null = null;
    const chain: Record<string, unknown> = {
      then(onFulfilled: (v: unknown[]) => unknown, onRejected?: (e: unknown) => unknown) {
        const rows = resolvedRows ?? queue.shift() ?? [];
        return Promise.resolve(rows).then(onFulfilled, onRejected);
      },
    };
    chain.from = vi.fn((tbl: unknown) => {
      if (tableResolver) {
        const override = tableResolver(tbl);
        if (override !== null) {
          resolvedRows = override;
        }
      }
      return chain;
    });
    chain.innerJoin = vi.fn(() => chain);
    chain.leftJoin = vi.fn(() => chain);
    chain.where = vi.fn(() => chain);
    chain.orderBy = vi.fn(() => chain);
    chain.limit = vi.fn(async () => {
      if (resolvedRows !== null) return resolvedRows;
      return queue.shift() ?? [];
    });
    return chain;
  }

  const dbSelect = vi.fn(() =>
    makeSelectChain([], (tbl) => {
      if (tbl === organisationsTable) {
        return [{ id: ORG_ID, status: "active", displayName: "ONYX DTU" }];
      }
      if (tbl === membershipsTable) {
        return state.isMember
          ? [
              {
                id: "mem-1",
                organisationId: ORG_ID,
                userId: state.userId,
                role: state.role,
                permissions: state.permissions,
              },
            ]
          : [];
      }
      return null;
    }),
  );

  const tx = {
    execute: vi.fn(async () => undefined),
    select: vi.fn(() => makeSelectChain(state.txSelectQueue)),
    update: vi.fn(() => {
      const where = vi.fn(async () => undefined);
      const set = vi.fn(() => ({ where }));
      return { set, where };
    }),
    insert: vi.fn(() => ({
      values: vi.fn(async () => undefined),
    })),
  };

  return {
    state,
    organisationsTable,
    membershipsTable,
    dbSelect,
    tx,
    transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    getSession: vi.fn(),
    createNotification: vi.fn(async () => undefined),
  };
});

vi.mock("@onyx/db", () => ({
  db: {
    select: mocks.dbSelect,
    transaction: mocks.transaction,
  },
  organisations: mocks.organisationsTable,
  organisationMemberships: mocks.membershipsTable,
  matches: { id: "matches.id", tournamentId: "matches.tournament_id", organisationId: "matches.organisation_id", status: "matches.status" },
  matchParticipants: { id: "match_participants.id", matchId: "match_participants.match_id", registrationId: "match_participants.registration_id" },
  matchResults: { id: "match_results.id", matchId: "match_results.match_id", status: "match_results.status" },
  playerProfiles: {},
  resultAuditLog: {},
  teamMembers: { id: "team_members.id", teamId: "team_members.team_id", userId: "team_members.user_id" },
  teams: { id: "teams.id", captainUserId: "teams.captain_user_id" },
  tournamentRegistrations: {
    id: "tournament_registrations.id",
    participantUserId: "tournament_registrations.participant_user_id",
    teamId: "tournament_registrations.team_id",
  },
  tournamentRounds: {},
  tournaments: { id: "tournaments.id", organisationId: "tournaments.organisation_id" },
}));

vi.mock("../auth/index.js", () => ({
  auth: {
    api: {
      getSession: mocks.getSession,
    },
  },
}));

vi.mock("../services/notifications.js", () => ({
  createNotification: mocks.createNotification,
}));

import { matchRoutes } from "./match-routes.js";

describe("POST /:organisationId/tournaments/:tournamentId/matches/:matchId/dispute guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.userId = "user-participant-1";
    mocks.state.role = "participant";
    mocks.state.permissions = [];
    mocks.state.isMember = true;
    mocks.state.txSelectQueue.length = 0;
    mocks.getSession.mockImplementation(async () => ({ user: { id: mocks.state.userId } }));
  });

  it("allows an individual match participant to dispute their own match", async () => {
    mocks.state.txSelectQueue.push(
      [{ id: MATCH_ID, status: "in_progress" }],
      [{ participantUserId: "user-participant-1", teamId: null, captainUserId: null }],
      [],
    );

    const res = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Opponent disconnected mid-round" }),
      },
    );

    expect(res.status).toBe(200);
    expect(mocks.tx.insert).toHaveBeenCalled();
  });

  it("allows a participating team member or captain to dispute their team match", async () => {
    mocks.state.userId = "user-team-member";
    mocks.state.txSelectQueue.push(
      [{ id: MATCH_ID, status: "completed" }],
      [{ participantUserId: null, teamId: TEAM_ID, captainUserId: "user-captain" }],
      [{ id: "tm-1" }],
      [{ id: "res-1", matchId: MATCH_ID, status: "verified" }],
    );

    const res = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Incorrect final score recorded" }),
      },
    );

    expect(res.status).toBe(200);
  });

  it("rejects a non-participant regular member with 403 when trying to dispute someone else's match", async () => {
    mocks.state.userId = "user-outsider";
    mocks.state.role = "participant";
    mocks.state.txSelectQueue.push(
      [{ id: MATCH_ID, status: "in_progress" }],
      [{ participantUserId: "user-participant-1", teamId: null, captainUserId: null }],
    );

    const res = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Trying to troll another match" }),
      },
    );

    expect(res.status).toBe(403);
    expect(mocks.tx.insert).not.toHaveBeenCalled();
    expect(mocks.tx.update).not.toHaveBeenCalled();
  });

  it("rejects a non-participant volunteer with 403", async () => {
    mocks.state.userId = "user-volunteer";
    mocks.state.role = "volunteer";

    const res = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Unauthorized dispute attempt" }),
      },
    );

    expect(res.status).toBe(403);
    expect(mocks.tx.insert).not.toHaveBeenCalled();
  });

  it("rejects a non-participant volunteer even with +matches:dispute override when not in match", async () => {
    mocks.state.userId = "user-volunteer";
    mocks.state.role = "volunteer";
    mocks.state.permissions = ["+matches:dispute"];
    mocks.state.txSelectQueue.push(
      [{ id: MATCH_ID, status: "in_progress" }],
      [{ participantUserId: "user-participant-1", teamId: null, captainUserId: null }],
    );

    const res = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Volunteer non-participant override check" }),
      },
    );

    expect(res.status).toBe(403);
    expect(mocks.tx.insert).not.toHaveBeenCalled();
  });

  it("respects -matches:dispute permission revocation for participants", async () => {
    mocks.state.userId = "user-participant-1";
    mocks.state.role = "participant";
    mocks.state.permissions = ["-matches:dispute"];

    const res = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Revoked participant dispute" }),
      },
    );

    expect(res.status).toBe(403);
  });

  it("allows match staff (referee, organiser, admin, owner) to dispute any active match", async () => {
    for (const staffRole of ["referee", "organiser", "admin", "owner"] as MembershipRole[]) {
      mocks.state.userId = `user-${staffRole}`;
      mocks.state.role = staffRole;
      mocks.state.permissions = [];
      mocks.state.txSelectQueue.push([{ id: MATCH_ID, status: "in_progress" }], []);

      const res = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "Staff flagged technical issue" }),
        },
      );

      expect(res.status).toBe(200);
    }
  });

  it("honors -matches:score_verify override on referee/organiser when not a match participant (403)", async () => {
    for (const staffRole of ["referee", "organiser"] as MembershipRole[]) {
      mocks.state.userId = `user-revoked-${staffRole}`;
      mocks.state.role = staffRole;
      mocks.state.permissions = ["-matches:score_verify"];
      mocks.state.txSelectQueue.push(
        [{ id: MATCH_ID, status: "in_progress" }],
        [{ participantUserId: "user-participant-1", teamId: null, captainUserId: null }],
      );

      const res = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "Revoked staff non-participant dispute check" }),
        },
      );

      expect(res.status).toBe(403);
      expect(mocks.tx.insert).not.toHaveBeenCalled();
    }
  });

  it("rejects bye and cancelled matches with 409", async () => {
    mocks.state.role = "referee";
    mocks.state.userId = "user-referee";

    mocks.state.txSelectQueue.push([{ id: MATCH_ID, status: "bye" }]);
    const byeRes = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Cannot dispute a bye match" }),
      },
    );
    expect(byeRes.status).toBe(409);

    mocks.state.txSelectQueue.push([{ id: MATCH_ID, status: "cancelled" }]);
    const cancelledRes = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Cannot dispute a cancelled match" }),
      },
    );
    expect(cancelledRes.status).toBe(409);
  });
});
