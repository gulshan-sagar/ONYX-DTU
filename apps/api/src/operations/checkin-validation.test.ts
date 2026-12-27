import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MembershipRole } from "@onyx/db";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const TOURNEY_ID = "33333333-3333-4333-8333-333333333333";
const TEAM_ID = "44444444-4444-4444-8444-444444444444";
const STATION_ID = "77777777-7777-4777-8777-777777777777";
const REG_IND_ID = "55555555-5555-4555-8555-555555555555";
const REG_TEAM_ID = "66666666-6666-4666-8666-666666666666";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  getSession: vi.fn(),
  callerRole: "organiser" as MembershipRole,
  hasPermission: vi.fn(() => true),
}));

vi.mock("@onyx/db", () => ({
  db: {
    select: mocks.select,
    insert: mocks.insert,
    update: mocks.update,
    delete: mocks.delete,
  },
  gamingStations: {
    id: "gaming_stations.id",
    organisationId: "gaming_stations.organisation_id",
    name: "gaming_stations.name",
    stationType: "gaming_stations.station_type",
    status: "gaming_stations.status",
  },
  checkIns: {
    id: "check_ins.id",
    organisationId: "check_ins.organisation_id",
    eventId: "check_ins.event_id",
    userId: "check_ins.user_id",
    checkedInAt: "check_ins.checked_in_at",
  },
  announcements: { organisationId: "announcements.organisation_id" },
  events: { id: "events.id", organisationId: "events.organisation_id" },
  playerProfiles: {
    userId: "player_profiles.user_id",
    displayName: "player_profiles.display_name",
    gamerTag: "player_profiles.gamer_tag",
  },
  teamMembers: {
    teamId: "team_members.team_id",
    userId: "team_members.user_id",
  },
  teams: {
    id: "teams.id",
    name: "teams.name",
    tag: "teams.tag",
  },
  tournamentRegistrations: {
    id: "tournament_registrations.id",
    organisationId: "tournament_registrations.organisation_id",
    tournamentId: "tournament_registrations.tournament_id",
    status: "tournament_registrations.status",
  },
  tournaments: {
    id: "tournaments.id",
    organisationId: "tournaments.organisation_id",
    eventId: "tournaments.event_id",
    name: "tournaments.name",
    entryType: "tournaments.entry_type",
  },
  user: {
    id: "user.id",
    name: "user.name",
    email: "user.email",
  },
}));

vi.mock("../auth/index.js", () => ({
  auth: {
    api: {
      getSession: mocks.getSession,
    },
  },
}));

vi.mock("../auth/permissions.js", () => {
  const attachContext = async (
    c: { set: (key: string, value: unknown) => void },
    next: () => Promise<void>,
  ) => {
    c.set("organisation", { id: ORG_ID });
    c.set("organisationMembership", { role: mocks.callerRole });
    c.set("hasPermission", mocks.hasPermission);
    await next();
  };
  return {
    requireOrganisationPermission: () => attachContext,
    requireOrganisationRole: () => attachContext,
  };
});

vi.mock("../services/discord.js", () => ({
  notifyAnnouncement: vi.fn(async () => undefined),
}));

vi.mock("../services/notifications.js", () => ({
  createNotification: vi.fn(async () => undefined),
}));

import {
  isValidStationStatus,
  isValidStationType,
  operationsRoutes,
  resolveEventCheckInParticipant,
} from "./routes.js";

function makeQueryChain(rows: unknown[]) {
  const promise = Promise.resolve(rows);
  const chain: Record<string, unknown> = {
    then: promise.then.bind(promise),
    catch: promise.catch.bind(promise),
    finally: promise.finally.bind(promise),
  };
  chain.from = vi.fn(() => chain);
  chain.innerJoin = vi.fn(() => chain);
  chain.leftJoin = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.orderBy = vi.fn(() => chain);
  chain.limit = vi.fn(async () => rows);
  return chain;
}

function makeMutationChain(rows: unknown[], rejectError?: unknown) {
  const returning = rejectError
    ? vi.fn(async () => {
        throw rejectError;
      })
    : vi.fn(async () => rows);
  const where = vi.fn(() => ({ returning }));
  const set = vi.fn(() => ({ where }));
  const values = vi.fn(() => ({ returning }));
  return { values, set, where, returning };
}

describe("Station enum validation (pure helpers & route handlers)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "staff-1" } });
    mocks.callerRole = "organiser";
    mocks.hasPermission.mockReturnValue(true);
  });

  it("validates allowed station statuses and rejects arbitrary strings", () => {
    for (const valid of ["in_use", "available", "maintenance", "offline"]) {
      expect(isValidStationStatus(valid)).toBe(true);
    }
    for (const invalid of ["occupied", "broken", "active", "", "AVAILABLE", null, 123]) {
      expect(isValidStationStatus(invalid)).toBe(false);
    }
  });

  it("validates allowed station types and rejects arbitrary strings", () => {
    for (const valid of ["console", "pc", "ps5", "xbox", "switch", "sim_rig"]) {
      expect(isValidStationType(valid)).toBe(true);
    }
    for (const invalid of ["atari", "arcade", "", "PC", null, 42]) {
      expect(isValidStationType(invalid)).toBe(false);
    }
  });

  it("PATCH /stations/:stationId allows valid status values", async () => {
    for (const status of ["in_use", "available", "maintenance", "offline"]) {
      const chain = makeMutationChain([
        { id: STATION_ID, name: "Stage PS5", status, stationType: "ps5", currentMatchId: null },
      ]);
      mocks.update.mockReturnValueOnce(chain);

      const res = await operationsRoutes.request(`/${ORG_ID}/stations/${STATION_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      expect(res.status).toBe(200);
      const body = (await res.json()) as { station: { status: string } };
      expect(body.station.status).toBe(status);
    }
  });

  it("PATCH /stations/:stationId rejects arbitrary status string with 400", async () => {
    const res = await operationsRoutes.request(`/${ORG_ID}/stations/${STATION_ID}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "arbitrarily_broken" }),
    });

    expect(res.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("PATCH /stations/:stationId allows valid stationType and rejects arbitrary stationType with 400", async () => {
    const validChain = makeMutationChain([
      { id: STATION_ID, name: "Rig 1", status: "available", stationType: "sim_rig", currentMatchId: null },
    ]);
    mocks.update.mockReturnValueOnce(validChain);

    const okRes = await operationsRoutes.request(`/${ORG_ID}/stations/${STATION_ID}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stationType: "sim_rig" }),
    });
    expect(okRes.status).toBe(200);

    const badRes = await operationsRoutes.request(`/${ORG_ID}/stations/${STATION_ID}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stationType: "spaceship" }),
    });
    expect(badRes.status).toBe(400);
    expect(mocks.update).toHaveBeenCalledTimes(1);
  });

  it("POST /stations rejects arbitrary stationType with 400", async () => {
    const res = await operationsRoutes.request(`/${ORG_ID}/stations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Station X", stationType: "invalid_type" }),
    });

    expect(res.status).toBe(400);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});

describe("Event check-in scoping and query resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "staff-1" } });
    mocks.callerRole = "volunteer";
    mocks.hasPermission.mockReturnValue(true);
  });

  it("resolves participant by userId, gamerTag, or email case-insensitively and flags ambiguity", () => {
    const candidates = [
      {
        userId: "u-1",
        gamerTag: "KazuyaKing",
        email: "Arjun@dtu.ac.in",
        tournamentId: TOURNEY_ID,
        registrationId: REG_IND_ID,
      },
      {
        userId: "u-1",
        gamerTag: "KazuyaKing",
        email: "Arjun@dtu.ac.in",
        tournamentId: "88888888-8888-4888-8888-888888888888",
        registrationId: "99999999-9999-4999-8999-999999999999",
      },
      {
        userId: "u-2",
        gamerTag: "ShadowFox",
        email: "shadow@dtu.ac.in",
        tournamentId: TOURNEY_ID,
        registrationId: REG_TEAM_ID,
      },
      {
        userId: "u-3",
        gamerTag: "shadowfox",
        email: "other@dtu.ac.in",
        tournamentId: TOURNEY_ID,
        registrationId: REG_TEAM_ID,
      },
    ];

    expect(resolveEventCheckInParticipant(candidates, { query: "kazuyaking" })).toMatchObject({
      ok: true,
      participant: { userId: "u-1" },
    });
    expect(resolveEventCheckInParticipant(candidates, { query: "arjun@DTU.ac.in" })).toMatchObject({
      ok: true,
      participant: { userId: "u-1" },
    });
    expect(resolveEventCheckInParticipant(candidates, { userId: "u-2" })).toMatchObject({
      ok: true,
      participant: { userId: "u-2" },
    });
    expect(resolveEventCheckInParticipant(candidates, { query: "ShadowFox" })).toMatchObject({
      ok: false,
      status: 409,
    });
    expect(resolveEventCheckInParticipant(candidates, { query: "missing@dtu.ac.in" })).toMatchObject({
      ok: false,
      status: 404,
    });
  });

  it("POST /events/:eventId/check-in returns 404 when eventId does not belong to organisationId", async () => {
    mocks.select.mockReturnValueOnce(makeQueryChain([]));

    const res = await operationsRoutes.request(`/${ORG_ID}/events/${EVENT_ID}/check-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "player-1", method: "manual" }),
    });

    expect(res.status).toBe(404);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("POST /events/:eventId/check-in resolves { query } by case-insensitive gamerTag within that event", async () => {
    mocks.select
      .mockReturnValueOnce(makeQueryChain([{ id: EVENT_ID }]))
      .mockReturnValueOnce(makeQueryChain([{ id: TOURNEY_ID }]))
      .mockReturnValueOnce(
        makeQueryChain([
          {
            id: REG_IND_ID,
            tournamentId: TOURNEY_ID,
            entryType: "individual",
            participantUserId: "player-1",
            teamId: null,
          },
        ]),
      )
      .mockReturnValueOnce(
        makeQueryChain([
          {
            userId: "player-1",
            email: "player1@dtu.ac.in",
            gamerTag: "DTU_Mishima",
          },
        ]),
      );

    const insertChain = makeMutationChain([
      { id: "ci-1", eventId: EVENT_ID, userId: "player-1", method: "qr" },
    ]);
    mocks.insert.mockReturnValueOnce(insertChain);

    const res = await operationsRoutes.request(`/${ORG_ID}/events/${EVENT_ID}/check-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "dtu_mishima", method: "qr" }),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as { checkIn: { userId: string; method: string } };
    expect(body.checkIn.userId).toBe("player-1");
    expect(insertChain.values).toHaveBeenCalledWith(
      expect.objectContaining({
        organisationId: ORG_ID,
        eventId: EVENT_ID,
        tournamentId: TOURNEY_ID,
        registrationId: REG_IND_ID,
        userId: "player-1",
        method: "qr",
      }),
    );
  });

  it("POST /events/:eventId/check-in resolves { query } by case-insensitive email for a team member", async () => {
    mocks.select
      .mockReturnValueOnce(makeQueryChain([{ id: EVENT_ID }]))
      .mockReturnValueOnce(makeQueryChain([{ id: TOURNEY_ID }]))
      .mockReturnValueOnce(
        makeQueryChain([
          {
            id: REG_TEAM_ID,
            tournamentId: TOURNEY_ID,
            entryType: "team",
            participantUserId: null,
            teamId: TEAM_ID,
          },
        ]),
      )
      .mockReturnValueOnce(
        makeQueryChain([{ teamId: TEAM_ID, userId: "team-player-1" }]),
      )
      .mockReturnValueOnce(
        makeQueryChain([
          {
            userId: "team-player-1",
            email: "Captain@DTU.ac.in",
            gamerTag: "CapDTU",
          },
        ]),
      );

    const insertChain = makeMutationChain([
      { id: "ci-2", eventId: EVENT_ID, userId: "team-player-1", method: "qr" },
    ]);
    mocks.insert.mockReturnValueOnce(insertChain);

    const res = await operationsRoutes.request(`/${ORG_ID}/events/${EVENT_ID}/check-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "captain@dtu.ac.in", method: "qr" }),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as { checkIn: { userId: string } };
    expect(body.checkIn.userId).toBe("team-player-1");
  });

  it("POST /events/:eventId/check-in rejects unregistered userId or query with 404", async () => {
    mocks.select
      .mockReturnValueOnce(makeQueryChain([{ id: EVENT_ID }]))
      .mockReturnValueOnce(makeQueryChain([{ id: TOURNEY_ID }]))
      .mockReturnValueOnce(
        makeQueryChain([
          {
            id: REG_IND_ID,
            tournamentId: TOURNEY_ID,
            entryType: "individual",
            participantUserId: "player-1",
            teamId: null,
          },
        ]),
      )
      .mockReturnValueOnce(
        makeQueryChain([
          {
            userId: "player-1",
            email: "player1@dtu.ac.in",
            gamerTag: "DTU_Mishima",
          },
        ]),
      );

    const res = await operationsRoutes.request(`/${ORG_ID}/events/${EVENT_ID}/check-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "outsider-999", method: "manual" }),
    });

    expect(res.status).toBe(404);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("POST /events/:eventId/check-in returns 409 when player is already checked in", async () => {
    mocks.select
      .mockReturnValueOnce(makeQueryChain([{ id: EVENT_ID }]))
      .mockReturnValueOnce(makeQueryChain([{ id: TOURNEY_ID }]))
      .mockReturnValueOnce(
        makeQueryChain([
          {
            id: REG_IND_ID,
            tournamentId: TOURNEY_ID,
            entryType: "individual",
            participantUserId: "player-1",
            teamId: null,
          },
        ]),
      )
      .mockReturnValueOnce(
        makeQueryChain([
          {
            userId: "player-1",
            email: "player1@dtu.ac.in",
            gamerTag: "DTU_Mishima",
          },
        ]),
      );

    const dupError = Object.assign(new Error("duplicate key"), { code: "23505" });
    mocks.insert.mockReturnValueOnce(makeMutationChain([], dupError));

    const res = await operationsRoutes.request(`/${ORG_ID}/events/${EVENT_ID}/check-in`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "player-1", method: "manual" }),
    });

    expect(res.status).toBe(409);
  });
});
