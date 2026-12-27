import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MembershipRole } from "@onyx/db";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const TOURNAMENT_ID = "33333333-3333-4333-8333-333333333333";
const MATCH_ID = "44444444-4444-4444-8444-444444444444";
const RESULT_ID = "55555555-5555-4555-8555-555555555555";
const REG1_ID = "66666666-6666-4666-8666-666666666666";
const REG2_ID = "77777777-7777-4777-8777-777777777777";

const mocks = vi.hoisted(() => {
  const state = {
    role: "organiser" as MembershipRole,
    permissions: [] as string[],
    orgStatus: "active" as "active" | "suspended",
    isMember: true,
    dbSelectQueue: [] as unknown[][],
    txSelectQueue: [] as unknown[][],
    updatedRows: [] as unknown[],
    deletedRows: [] as unknown[],
    txUpdateError: null as unknown,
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
    chain.for = vi.fn(() => chain);
    chain.limit = vi.fn(async () => {
      if (resolvedRows !== null) return resolvedRows;
      return queue.shift() ?? [];
    });
    return chain;
  }

  const dbSelect = vi.fn(() =>
    makeSelectChain(state.dbSelectQueue, (tbl) => {
      if (tbl === organisationsTable) {
        return [{ id: ORG_ID, status: state.orgStatus, displayName: "ONYX DTU" }];
      }
      if (tbl === membershipsTable) {
        return state.isMember
          ? [{
              id: "mem-1",
              organisationId: ORG_ID,
              userId: "user-1",
              role: state.role,
              permissions: state.permissions,
            }]
          : [];
      }
      return null;
    }),
  );

  const dbUpdate = vi.fn(() => {
    const returning = vi.fn(async () => state.updatedRows);
    const where = vi.fn(() => ({ returning }));
    const set = vi.fn(() => ({ where }));
    return { set, where, returning };
  });

  const dbDelete = vi.fn(() => {
    const returning = vi.fn(async () => state.deletedRows);
    const where = vi.fn(() => ({ returning }));
    return { where, returning };
  });

  const tx = {
    execute: vi.fn(async () => undefined),
    select: vi.fn(() => makeSelectChain(state.txSelectQueue)),
    update: vi.fn(() => {
      const returning = vi.fn(async () => {
        if (state.txUpdateError) throw state.txUpdateError;
        return state.updatedRows;
      });
      const where = vi.fn(() => ({
        returning,
        then(onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) {
          if (state.txUpdateError) {
            return Promise.reject(state.txUpdateError).then(onFulfilled, onRejected);
          }
          return Promise.resolve(undefined).then(onFulfilled, onRejected);
        },
      }));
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
    dbUpdate,
    dbDelete,
    tx,
    transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    getSession: vi.fn(),
    createNotification: vi.fn(async () => undefined),
    advanceSingleEliminationWinner: vi.fn(async () => ({
      advanced: true,
      nextMatchId: null,
      tournamentComplete: false,
    })),
  };
});

vi.mock("@onyx/db", () => ({
  db: {
    select: mocks.dbSelect,
    update: mocks.dbUpdate,
    delete: mocks.dbDelete,
    transaction: mocks.transaction,
  },
  organisations: mocks.organisationsTable,
  organisationMemberships: mocks.membershipsTable,
  events: { id: "events.id", organisationId: "events.organisation_id" },
  playerProfiles: { userId: "player_profiles.user_id", displayName: "player_profiles.display_name", gamerTag: "player_profiles.gamer_tag", avatarUrl: "player_profiles.avatar_url" },
  teamMembers: { id: "team_members.id", teamId: "team_members.team_id", userId: "team_members.user_id" },
  teams: { id: "teams.id", organisationId: "teams.organisation_id", name: "teams.name" },
  tournamentRegistrations: {
    id: "tournament_registrations.id",
    organisationId: "tournament_registrations.organisation_id",
    tournamentId: "tournament_registrations.tournament_id",
    entryType: "tournament_registrations.entry_type",
    teamId: "tournament_registrations.team_id",
    participantUserId: "tournament_registrations.participant_user_id",
    status: "tournament_registrations.status",
    createdAt: "tournament_registrations.created_at",
  },
  tournamentRounds: {
    id: "tournament_rounds.id",
    tournamentId: "tournament_rounds.tournament_id",
    roundNumber: "tournament_rounds.round_number",
  },
  tournaments: {
    id: "tournaments.id",
    organisationId: "tournaments.organisation_id",
    eventId: "tournaments.event_id",
    status: "tournaments.status",
    createdAt: "tournaments.created_at",
  },
  matches: {
    id: "matches.id",
    tournamentId: "matches.tournament_id",
    organisationId: "matches.organisation_id",
    status: "matches.status",
  },
  matchParticipants: {
    id: "match_participants.id",
    matchId: "match_participants.match_id",
    registrationId: "match_participants.registration_id",
  },
  matchResults: {
    id: "match_results.id",
    matchId: "match_results.match_id",
    status: "match_results.status",
  },
  resultAuditLog: {},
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

vi.mock("./progression.js", () => ({
  advanceSingleEliminationWinner: mocks.advanceSingleEliminationWinner,
  computeRoundRobinStandings: vi.fn(async () => []),
}));

import { tournamentRoutes } from "./routes.js";
import { matchRoutes } from "./match-routes.js";

function makeTournament(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: TOURNAMENT_ID,
    organisationId: ORG_ID,
    eventId: EVENT_ID,
    name: "Tekken 7 Open",
    slug: "tekken-7-open",
    game: "tekken7",
    format: "single_elimination",
    entryType: "individual",
    status: "draft",
    capacity: 16,
    minTeamSize: null,
    maxTeamSize: null,
    registrationOpensAt: null,
    registrationClosesAt: null,
    settings: {},
    createdByUserId: "user-1",
    publishedAt: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

describe("Tournament CRUD, open-registration, and RBAC alignment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.role = "organiser";
    mocks.state.permissions = [];
    mocks.state.orgStatus = "active";
    mocks.state.isMember = true;
    mocks.state.dbSelectQueue = [];
    mocks.state.txSelectQueue = [];
    mocks.state.updatedRows = [];
    mocks.state.deletedRows = [{ id: TOURNAMENT_ID }];
    mocks.state.txUpdateError = null;
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
  });

  describe("GET /:organisationId/tournaments/:tournamentId", () => {
    it("returns 404 when tournament is outside organisation scope", async () => {
      mocks.state.dbSelectQueue.push([]);

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`);
      expect(res.status).toBe(404);
    });

    it("hides draft tournaments from non-staff roles (404)", async () => {
      mocks.state.role = "participant";
      mocks.state.dbSelectQueue.push([makeTournament({ status: "draft" })]);

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`);
      expect(res.status).toBe(404);
    });

    it("allows staff and members with +tournaments:update override to view draft tournaments", async () => {
      mocks.state.role = "referee";
      mocks.state.permissions = ["+tournaments:update"];
      const draft = makeTournament({ status: "draft" });
      mocks.state.dbSelectQueue.push([draft]);

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { tournament: { id: string; status: string } };
      expect(body.tournament.id).toBe(TOURNAMENT_ID);
      expect(body.tournament.status).toBe("draft");
    });

    it("allows participants to view non-draft tournaments", async () => {
      mocks.state.role = "participant";
      const open = makeTournament({ status: "registration_open" });
      mocks.state.dbSelectQueue.push([open]);

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { tournament: { id: string; status: string } };
      expect(body.tournament.status).toBe("registration_open");
    });
  });

  describe("PATCH /:organisationId/tournaments/:tournamentId", () => {
    it("enforces tournaments:update permission including custom overrides", async () => {
      mocks.state.role = "participant";
      const deniedRes = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Updated Name" }),
      });
      expect(deniedRes.status).toBe(403);

      mocks.state.role = "organiser";
      mocks.state.permissions = ["-tournaments:update"];
      const revokedRes = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Updated Name" }),
      });
      expect(revokedRes.status).toBe(403);
    });

    it("validates name, capacity, team sizes, and registration dates", async () => {
      mocks.state.txSelectQueue.push([makeTournament()]);
      const badName = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "A" }),
      });
      expect(badName.status).toBe(400);

      mocks.state.txSelectQueue.push([makeTournament()]);
      const badCapacity = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capacity: 1 }),
      });
      expect(badCapacity.status).toBe(400);

      mocks.state.txSelectQueue.push([makeTournament({ entryType: "team", minTeamSize: 2, maxTeamSize: 5 })]);
      const badTeamSize = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minTeamSize: 6, maxTeamSize: 4 }),
      });
      expect(badTeamSize.status).toBe(400);

      mocks.state.txSelectQueue.push([makeTournament()]);
      const badDates = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationOpensAt: "2026-05-10T10:00:00.000Z",
          registrationClosesAt: "2026-05-09T10:00:00.000Z",
        }),
      });
      expect(badDates.status).toBe(400);
    });

    it("locks format, game, and entryType with 409 once registrations or fixtures exist", async () => {
      // Registrations exist
      mocks.state.txSelectQueue.push([makeTournament({ format: "single_elimination" })]);
      mocks.state.txSelectQueue.push([{ id: REG1_ID }]);
      const lockedByReg = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format: "round_robin" }),
      });
      expect(lockedByReg.status).toBe(409);

      // No registrations, but fixtures exist
      mocks.state.txSelectQueue.push([makeTournament({ game: "tekken7" })]);
      mocks.state.txSelectQueue.push([]);
      mocks.state.txSelectQueue.push([{ id: "round-1" }]);
      const lockedByFixtures = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ game: "fc26" }),
      });
      expect(lockedByFixtures.status).toBe(409);
    });

    it("updates allowed fields inside a locked transaction when valid", async () => {
      const existing = makeTournament({ status: "registration_open" });
      const updated = { ...existing, name: "Tekken 7 Pro Cup", capacity: 32 };
      mocks.state.txSelectQueue.push([existing]);
      mocks.state.updatedRows = [updated];

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Tekken 7 Pro Cup", capacity: 32 }),
      });
      expect(res.status).toBe(200);
      expect(mocks.transaction).toHaveBeenCalledTimes(1);
      const selectChain = mocks.tx.select.mock.results[0]?.value as { for?: ReturnType<typeof vi.fn> };
      expect(selectChain.for).toHaveBeenCalledWith("update");
      const body = (await res.json()) as { tournament: { name: string; capacity: number } };
      expect(body.tournament.name).toBe("Tekken 7 Pro Cup");
      expect(body.tournament.capacity).toBe(32);
    });

    it("validates partial registrationClosesAt against the locked row's registrationOpensAt", async () => {
      const existing = makeTournament({
        registrationOpensAt: new Date("2026-05-10T10:00:00.000Z"),
        registrationClosesAt: new Date("2026-05-20T10:00:00.000Z"),
      });
      mocks.state.txSelectQueue.push([existing]);

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationClosesAt: "2026-05-09T10:00:00.000Z" }),
      });
      expect(res.status).toBe(400);
      expect(mocks.transaction).toHaveBeenCalledTimes(1);
      expect(mocks.tx.update).not.toHaveBeenCalled();
    });

    it("returns 409 when PATCH hits a unique slug violation (23505) inside the transaction", async () => {
      mocks.state.txSelectQueue.push([makeTournament()]);
      mocks.state.txUpdateError = { code: "23505" };

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "duplicate-slug" }),
      });
      expect(res.status).toBe(409);
    });
  });

  describe("DELETE /:organisationId/tournaments/:tournamentId", () => {
    it("enforces tournaments:delete permission", async () => {
      mocks.state.role = "referee";
      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "DELETE",
      });
      expect(res.status).toBe(403);
    });

    it("deletes draft tournament and returns 200", async () => {
      mocks.state.dbSelectQueue.push([makeTournament({ status: "draft" })]);

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "DELETE",
      });
      expect(res.status).toBe(200);
      expect(mocks.dbDelete).toHaveBeenCalledTimes(1);
      expect(await res.json()).toEqual({ success: true });
    });

    it("rejects deleting non-draft tournaments with 409", async () => {
      mocks.state.dbSelectQueue.push([makeTournament({ status: "registration_open" })]);

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "DELETE",
      });
      expect(res.status).toBe(409);
      expect(mocks.dbDelete).not.toHaveBeenCalled();
    });

    it("returns 409 when tournament transitions out of draft concurrently before DELETE executes (TOCTOU)", async () => {
      mocks.state.dbSelectQueue.push([makeTournament({ status: "draft" })]);
      mocks.state.deletedRows = [];

      const res = await tournamentRoutes.request(`/${ORG_ID}/tournaments/${TOURNAMENT_ID}`, {
        method: "DELETE",
      });
      expect(res.status).toBe(409);
      expect(mocks.dbDelete).toHaveBeenCalledTimes(1);
    });
  });

  describe("POST /:organisationId/tournaments/:tournamentId/open-registration", () => {
    it("enforces tournaments:update permission", async () => {
      mocks.state.role = "referee";
      const res = await tournamentRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/open-registration`,
        { method: "POST" },
      );
      expect(res.status).toBe(403);
    });

    it("transitions draft -> registration_open", async () => {
      const existing = makeTournament({ status: "draft" });
      const updated = { ...existing, status: "registration_open" };
      mocks.state.dbSelectQueue.push([existing]);
      mocks.state.updatedRows = [updated];

      const res = await tournamentRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/open-registration`,
        { method: "POST" },
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as { tournament: { status: string } };
      expect(body.tournament.status).toBe("registration_open");
    });

    it("transitions registration_closed -> registration_open", async () => {
      const existing = makeTournament({ status: "registration_closed" });
      const updated = { ...existing, status: "registration_open" };
      mocks.state.dbSelectQueue.push([existing]);
      mocks.state.updatedRows = [updated];

      const res = await tournamentRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/open-registration`,
        { method: "POST" },
      );
      expect(res.status).toBe(200);
      const body = (await res.json()) as { tournament: { status: string } };
      expect(body.tournament.status).toBe("registration_open");
    });

    it("rejects in_progress and completed tournaments with 409", async () => {
      mocks.state.dbSelectQueue.push([makeTournament({ status: "in_progress" })]);
      const inProgressRes = await tournamentRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/open-registration`,
        { method: "POST" },
      );
      expect(inProgressRes.status).toBe(409);

      mocks.state.dbSelectQueue.push([makeTournament({ status: "completed" })]);
      const completedRes = await tournamentRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/open-registration`,
        { method: "POST" },
      );
      expect(completedRes.status).toBe(409);
    });
  });

  describe("GET /:organisationId/tournaments/:tournamentId/registrations", () => {
    it("allows referee/organiser and blocks participant, respecting overrides", async () => {
      mocks.state.role = "participant";
      const denied = await tournamentRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/registrations`,
      );
      expect(denied.status).toBe(403);

      mocks.state.role = "referee";
      mocks.state.dbSelectQueue.push([{ id: TOURNAMENT_ID }], []);
      const allowed = await tournamentRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/registrations`,
      );
      expect(allowed.status).toBe(200);

      mocks.state.role = "referee";
      mocks.state.permissions = ["-registrations:view_all"];
      const revoked = await tournamentRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/registrations`,
      );
      expect(revoked.status).toBe(403);
    });
  });

  describe("Match RBAC alignment & referee permissions", () => {
    it("allows referee on verify-result and respects custom permission overrides", async () => {
      mocks.state.role = "referee";
      mocks.state.txSelectQueue.push(
        [{ id: MATCH_ID, tournamentId: TOURNAMENT_ID, organisationId: ORG_ID, status: "in_progress" }],
        [{ id: RESULT_ID, matchId: MATCH_ID, status: "submitted", winnerRegistrationId: REG1_ID, scoreData: {} }],
        [makeTournament({ format: "single_elimination" })],
      );

      const allowed = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/verify-result`,
        { method: "POST" },
      );
      expect(allowed.status).toBe(200);

      // Revoking matches:score_verify from referee blocks verify-result
      mocks.state.permissions = ["-matches:score_verify"];
      const revoked = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/verify-result`,
        { method: "POST" },
      );
      expect(revoked.status).toBe(403);

      // Participant is blocked
      mocks.state.role = "participant";
      mocks.state.permissions = [];
      const participantRes = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/verify-result`,
        { method: "POST" },
      );
      expect(participantRes.status).toBe(403);

      // Participant with +matches:score_verify override is allowed
      mocks.state.permissions = ["+matches:score_verify"];
      mocks.state.txSelectQueue.push(
        [{ id: MATCH_ID, tournamentId: TOURNAMENT_ID, organisationId: ORG_ID, status: "in_progress" }],
        [{ id: RESULT_ID, matchId: MATCH_ID, status: "submitted", winnerRegistrationId: REG1_ID, scoreData: {} }],
        [makeTournament({ format: "single_elimination" })],
      );
      const granted = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/verify-result`,
        { method: "POST" },
      );
      expect(granted.status).toBe(200);
    });

    it("allows referee on walkover and blocks participant or revoked referee", async () => {
      mocks.state.role = "referee";
      mocks.state.txSelectQueue.push(
        [{ id: MATCH_ID, tournamentId: TOURNAMENT_ID, organisationId: ORG_ID, status: "ready" }],
        [{ registrationId: REG1_ID }, { registrationId: REG2_ID }],
        [],
        [makeTournament({ format: "single_elimination" })],
      );

      const allowed = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/walkover`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ winnerRegistrationId: REG1_ID, reason: "No show" }),
        },
      );
      expect(allowed.status).toBe(200);

      mocks.state.permissions = ["-matches:score_verify"];
      const revoked = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/walkover`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ winnerRegistrationId: REG1_ID }),
        },
      );
      expect(revoked.status).toBe(403);
    });

    it("restricts correct-result to roles with matches:correct (blocks referee and organiser)", async () => {
      mocks.state.role = "referee";
      const refRes = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/correct-result`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scoreData: { participant1Wins: 2, participant2Wins: 0 }, reason: "Score entry fix" }),
        },
      );
      expect(refRes.status).toBe(403);

      mocks.state.role = "organiser";
      const orgRes = await matchRoutes.request(
        `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/correct-result`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scoreData: { participant1Wins: 2, participant2Wins: 0 }, reason: "Score entry fix" }),
        },
      );
      expect(orgRes.status).toBe(403);
    });
  });
});
