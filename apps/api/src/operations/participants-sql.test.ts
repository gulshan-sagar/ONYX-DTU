import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MembershipRole } from "@onyx/db";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const TOURNEY_ID = "33333333-3333-4333-8333-333333333333";
const TEAM_ID = "44444444-4444-4444-8444-444444444444";
const REG_IND_ID = "55555555-5555-4555-8555-555555555555";
const REG_TEAM_ID = "66666666-6666-4666-8666-666666666666";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  getSession: vi.fn(),
  inArraySpy: vi.fn(),
  callerRole: "organiser" as MembershipRole,
}));

vi.mock("drizzle-orm", async () => {
  const actual = await vi.importActual<typeof import("drizzle-orm")>("drizzle-orm");
  return {
    ...actual,
    inArray: (...args: Parameters<typeof actual.inArray>) => {
      mocks.inArraySpy(...args);
      return actual.inArray(...args);
    },
  };
});

vi.mock("@onyx/db", () => ({
  db: {
    select: mocks.select,
  },
  gamingStations: { organisationId: "gaming_stations.organisation_id", name: "gaming_stations.name" },
  checkIns: { organisationId: "check_ins.organisation_id", eventId: "check_ins.event_id" },
  announcements: { organisationId: "announcements.organisation_id" },
  events: { id: "events.id", organisationId: "events.organisation_id" },
  organisationMemberships: { id: "organisation_memberships.id" },
  playerProfiles: {
    userId: "player_profiles.user_id",
    displayName: "player_profiles.display_name",
    gamerTag: "player_profiles.gamer_tag",
    avatarUrl: "player_profiles.avatar_url",
  },
  teamMembers: {
    id: "team_members.id",
    teamId: "team_members.team_id",
    userId: "team_members.user_id",
    role: "team_members.role",
    joinedAt: "team_members.joined_at",
  },
  teams: {
    id: "teams.id",
    organisationId: "teams.organisation_id",
    name: "teams.name",
    tag: "teams.tag",
    createdAt: "teams.created_at",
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
    c.set("hasPermission", () => true);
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

import { canViewParticipantEmail, operationsRoutes } from "./routes.js";
import { tournamentRoutes } from "../tournaments/routes.js";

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

describe("Raw SQL IN replacement & participant email PII guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
    mocks.callerRole = "organiser";
  });

  it("removes raw sql`... IN ${...}` fragments from tournaments and operations routes", () => {
    const tournamentsSrc = readFileSync(
      resolve(import.meta.dirname, "../tournaments/routes.ts"),
      "utf8",
    );
    const operationsSrc = readFileSync(
      resolve(import.meta.dirname, "./routes.ts"),
      "utf8",
    );

    expect(tournamentsSrc).not.toMatch(/sql`[^`]*\bIN\s*\$\{/i);
    expect(operationsSrc).not.toMatch(/sql`[^`]*\bIN\s*\$\{/i);
  });

  it("allows participant email viewing only for owner, admin, and organiser roles", () => {
    expect(canViewParticipantEmail("owner")).toBe(true);
    expect(canViewParticipantEmail("admin")).toBe(true);
    expect(canViewParticipantEmail("organiser")).toBe(true);

    expect(canViewParticipantEmail("referee")).toBe(false);
    expect(canViewParticipantEmail("volunteer")).toBe(false);
    expect(canViewParticipantEmail("participant")).toBe(false);
  });

  it("my-teams returns empty array early when user has no teams without calling inArray", async () => {
    mocks.select.mockReturnValueOnce(makeQueryChain([]));

    const res = await tournamentRoutes.request(`/${ORG_ID}/my-teams`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ teams: [] });
    expect(mocks.select).toHaveBeenCalledTimes(1);
    expect(mocks.inArraySpy).not.toHaveBeenCalled();
  });

  it("my-teams queries teams with Drizzle inArray when memberships exist", async () => {
    mocks.select
      .mockReturnValueOnce(makeQueryChain([{ teamId: TEAM_ID }]))
      .mockReturnValueOnce(
        makeQueryChain([
          { id: TEAM_ID, name: "Alpha Squad", tag: "ALP", captainUserId: "user-1" },
        ]),
      )
      .mockReturnValueOnce(
        makeQueryChain([
          {
            id: "member-1",
            userId: "user-1",
            role: "captain",
            joinedAt: "2026-01-01T00:00:00.000Z",
            displayName: "Player One",
            gamerTag: "P1",
            avatarUrl: null,
          },
        ]),
      );

    const res = await tournamentRoutes.request(`/${ORG_ID}/my-teams`);

    expect(res.status).toBe(200);
    const body = (await res.json()) as { teams: Array<{ id: string; isCaptain: boolean }> };
    expect(body.teams).toHaveLength(1);
    expect(body.teams[0].id).toBe(TEAM_ID);
    expect(body.teams[0].isCaptain).toBe(true);
    expect(mocks.inArraySpy).toHaveBeenCalledWith("teams.id", [TEAM_ID]);
  });

  it("events/:eventId/participants returns empty array early when event has no tournaments", async () => {
    mocks.select.mockReturnValueOnce(makeQueryChain([]));

    const res = await operationsRoutes.request(
      `/${ORG_ID}/events/${EVENT_ID}/participants`,
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ participants: [] });
    expect(mocks.select).toHaveBeenCalledTimes(1);
    expect(mocks.inArraySpy).not.toHaveBeenCalled();
  });

  it("events/:eventId/participants uses inArray and omits email PII for volunteer/referee/participant roles", async () => {
    mocks.callerRole = "volunteer";

    mocks.select
      .mockReturnValueOnce(
        makeQueryChain([{ id: TOURNEY_ID, name: "Tekken Open", entryType: "individual" }]),
      )
      .mockReturnValueOnce(
        makeQueryChain([
          {
            id: REG_IND_ID,
            tournamentId: TOURNEY_ID,
            entryType: "individual",
            participantUserId: "player-1",
            teamId: null,
          },
          {
            id: REG_TEAM_ID,
            tournamentId: TOURNEY_ID,
            entryType: "team",
            participantUserId: null,
            teamId: TEAM_ID,
          },
        ]),
      )
      .mockReturnValueOnce(makeQueryChain([]))
      .mockReturnValueOnce(
        makeQueryChain([
          {
            displayName: "Solo Fighter",
            gamerTag: "SOLO",
            name: "Solo",
            email: "solo@secret.test",
          },
        ]),
      )
      .mockReturnValueOnce(makeQueryChain([{ id: TEAM_ID, name: "DTU Titans", tag: "DTU" }]))
      .mockReturnValueOnce(
        makeQueryChain([
          {
            userId: "player-2",
            role: "captain",
            displayName: "Team Captain",
            gamerTag: "CAP",
            name: "Cap",
            email: "captain@secret.test",
          },
        ]),
      );

    const res = await operationsRoutes.request(
      `/${ORG_ID}/events/${EVENT_ID}/participants`,
    );

    expect(res.status).toBe(200);
    expect(mocks.inArraySpy).toHaveBeenCalledWith(
      "tournament_registrations.tournament_id",
      [TOURNEY_ID],
    );

    const body = (await res.json()) as {
      participants: Array<Record<string, unknown>>;
    };
    expect(body.participants).toHaveLength(2);
    for (const p of body.participants) {
      expect("email" in p).toBe(false);
      expect(p.email).toBeUndefined();
    }
  });

  it("events/:eventId/participants includes email for organiser/admin/owner roles", async () => {
    mocks.callerRole = "organiser";

    mocks.select
      .mockReturnValueOnce(
        makeQueryChain([{ id: TOURNEY_ID, name: "Tekken Open", entryType: "individual" }]),
      )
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
      .mockReturnValueOnce(makeQueryChain([]))
      .mockReturnValueOnce(
        makeQueryChain([
          {
            displayName: "Solo Fighter",
            gamerTag: "SOLO",
            name: "Solo",
            email: "solo@secret.test",
          },
        ]),
      );

    const res = await operationsRoutes.request(
      `/${ORG_ID}/events/${EVENT_ID}/participants`,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      participants: Array<Record<string, unknown>>;
    };
    expect(body.participants).toHaveLength(1);
    expect(body.participants[0].email).toBe("solo@secret.test");
  });
});
