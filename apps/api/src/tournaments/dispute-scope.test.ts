import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const TOURNAMENT_ID = "22222222-2222-4222-8222-222222222222";
const MATCH_ID = "33333333-3333-4333-8333-333333333333";
const RESULT_ID = "44444444-4444-4444-8444-444444444444";

const mocks = vi.hoisted(() => {
  const tx = {
    select: vi.fn(),
    update: vi.fn(),
    insert: vi.fn(),
  };
  return {
    tx,
    transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    getSession: vi.fn(),
    createNotification: vi.fn(async () => undefined),
  };
});

vi.mock("@onyx/db", () => ({
  db: {
    transaction: mocks.transaction,
    select: vi.fn(),
  },
  matches: { id: "matches.id", tournamentId: "matches.tournament_id", organisationId: "matches.organisation_id" },
  matchParticipants: {},
  matchResults: { id: "match_results.id", matchId: "match_results.match_id", status: "match_results.status" },
  playerProfiles: {},
  resultAuditLog: {},
  teamMembers: {},
  teams: {},
  tournamentRegistrations: {},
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

vi.mock("../auth/permissions.js", () => {
  const passThrough = () => async (_c: unknown, next: () => Promise<void>) => {
    await next();
  };
  return {
    requireOrganisationPermission: passThrough,
    requireOrganisationRole: passThrough,
  };
});

vi.mock("../services/notifications.js", () => ({
  createNotification: mocks.createNotification,
}));

import { matchRoutes } from "./match-routes.js";

function makeSelectChain(rows: unknown[]) {
  const chain: Record<string, unknown> = {};
  chain.from = vi.fn(() => chain);
  chain.innerJoin = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.limit = vi.fn(async () => rows);
  return chain;
}

function makeUpdateChain() {
  const where = vi.fn(async () => undefined);
  const set = vi.fn(() => ({ where }));
  return { set, where };
}

function makeInsertChain() {
  const values = vi.fn(async () => undefined);
  return { values };
}

describe("POST /:organisationId/tournaments/:tournamentId/matches/:matchId/resolve-dispute scoping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "user-owner" } });
  });

  it("returns 404 and performs no writes when match is outside organisation or tournament scope", async () => {
    const matchLookup = makeSelectChain([]);
    mocks.tx.select.mockReturnValueOnce(matchLookup);

    const res = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/resolve-dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolution: "Reviewed VOD evidence", action: "reset" }),
      },
    );

    expect(res.status).toBe(404);
    expect(matchLookup.innerJoin).toHaveBeenCalledTimes(1);
    expect(mocks.tx.update).not.toHaveBeenCalled();
    expect(mocks.tx.insert).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("updates disputed result, match, and audit log when match belongs to org and tournament", async () => {
    const matchLookup = makeSelectChain([{ id: MATCH_ID }]);
    const resultLookup = makeSelectChain([{ id: RESULT_ID, matchId: MATCH_ID, status: "disputed" }]);
    const resultUpdate = makeUpdateChain();
    const matchUpdate = makeUpdateChain();
    const auditInsert = makeInsertChain();

    mocks.tx.select.mockReturnValueOnce(matchLookup).mockReturnValueOnce(resultLookup);
    mocks.tx.update.mockReturnValueOnce(resultUpdate).mockReturnValueOnce(matchUpdate);
    mocks.tx.insert.mockReturnValueOnce(auditInsert);

    const res = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/resolve-dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolution: "Verified rematch required", action: "reset" }),
      },
    );

    expect(res.status).toBe(200);
    expect(matchLookup.innerJoin).toHaveBeenCalledTimes(1);
    expect(mocks.tx.update).toHaveBeenCalledTimes(2);
    expect(mocks.tx.insert).toHaveBeenCalledTimes(1);
  });

  it("returns generic 500 error message without leaking raw exception details", async () => {
    mocks.transaction.mockRejectedValueOnce(new Error("SECRET_DB_STACK_DETAIL"));
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await matchRoutes.request(
      `/${ORG_ID}/tournaments/${TOURNAMENT_ID}/matches/${MATCH_ID}/resolve-dispute`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolution: "Checked logs carefully", action: "affirm" }),
      },
    );

    consoleSpy.mockRestore();
    expect(res.status).toBe(500);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("Dispute resolution failed.");
  });
});
