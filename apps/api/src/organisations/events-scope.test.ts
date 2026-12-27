import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MiddlewareHandler } from "hono";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const EVENT_ID = "22222222-2222-4222-8222-222222222222";
const TOURNAMENT_PUB_ID = "33333333-3333-4333-8333-333333333333";
const TOURNAMENT_DRAFT_ID = "44444444-4444-4444-8444-444444444444";
const USER_ID = "55555555-5555-4555-8555-555555555555";

const mocks = vi.hoisted(() => {
  return {
    select: vi.fn(),
    update: vi.fn(),
    insert: vi.fn(),
    deleteFn: vi.fn(),
    role: "participant" as "owner" | "admin" | "organiser" | "referee" | "volunteer" | "participant",
    grants: new Set<string>(),
    revokes: new Set<string>(),
  };
});

vi.mock("@onyx/db", () => ({
  db: {
    select: mocks.select,
    update: mocks.update,
    insert: mocks.insert,
    delete: mocks.deleteFn,
  },
  events: {
    id: "events.id",
    organisationId: "events.organisation_id",
    slug: "events.slug",
    status: "events.status",
    createdAt: "events.created_at",
  },
  organisationMemberships: {
    id: "organisation_memberships.id",
    organisationId: "organisation_memberships.organisation_id",
    userId: "organisation_memberships.user_id",
    role: "organisation_memberships.role",
    permissions: "organisation_memberships.permissions",
    createdAt: "organisation_memberships.created_at",
  },
  organisations: { id: "organisations.id" },
  playerProfiles: { userId: "player_profiles.user_id" },
  tournaments: {
    id: "tournaments.id",
    eventId: "tournaments.event_id",
    organisationId: "tournaments.organisation_id",
    status: "tournaments.status",
    createdAt: "tournaments.created_at",
  },
  user: {
    id: "user.id",
    email: "user.email",
    name: "user.name",
  },
}));

vi.mock("../services/discord.js", () => ({
  isValidDiscordWebhookUrl: vi.fn(() => true),
  sendDiscordNotification: vi.fn(async () => ({ success: true })),
}));

vi.mock("../auth/permissions.js", () => {
  const defaultMgmt = new Set(["owner", "admin", "organiser"]);
  const middleware: MiddlewareHandler = async (c, next) => {
    const membership = {
      id: "mem-1",
      organisationId: ORG_ID,
      userId: "actor-1",
      role: mocks.role,
      permissions: [],
    };
    const hasPermission = (perm: string) => {
      if (mocks.role === "owner") return true;
      if (mocks.revokes.has(perm)) return false;
      if (mocks.grants.has(perm)) return true;
      if (perm.startsWith("events:") || perm.startsWith("tournaments:")) {
        return defaultMgmt.has(mocks.role);
      }
      return true;
    };
    c.set("organisation" as never, { id: ORG_ID, displayName: "ONYX DTU" } as never);
    c.set("organisationMembership" as never, membership as never);
    c.set("hasPermission" as never, hasPermission as never);
    await next();
  };

  return {
    requireOrganisationPermission: () => middleware,
    requireOwner: () => middleware,
    validatePermissionOverrides: () => ({ valid: true }),
  };
});

import { organisationRoutes } from "./routes.js";

function makeSelectChain(rows: unknown[], opts?: { captureWhere?: (arg: unknown) => void }) {
  const chain: Record<string, unknown> = {};
  chain.from = vi.fn(() => chain);
  chain.where = vi.fn((arg: unknown) => {
    opts?.captureWhere?.(arg);
    return chain;
  });
  chain.orderBy = vi.fn(async () => rows);
  chain.limit = vi.fn(async () => rows);
  return chain;
}

function makeUpdateChain(returningRows: unknown[]) {
  let capturedSet: Record<string, unknown> | null = null;
  const returning = vi.fn(async () => returningRows);
  const where = vi.fn(() => ({ returning }));
  const set = vi.fn((values: Record<string, unknown>) => {
    capturedSet = values;
    return { where };
  });
  return { set, where, returning, getCapturedSet: () => capturedSet };
}

function makeInsertChain(returningRows: unknown[]) {
  const returning = vi.fn(async () => returningRows);
  const values = vi.fn(() => ({ returning }));
  return { values, returning };
}

describe("Task 6 organisationRoutes event & member contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.role = "participant";
    mocks.grants = new Set();
    mocks.revokes = new Set();
  });

  describe("GET /:organisationId/events", () => {
    it("filters draft events for non-management callers", async () => {
      mocks.role = "participant";
      let capturedEventsWhere: unknown = null;
      mocks.select.mockReturnValueOnce(
        makeSelectChain([], { captureWhere: (w) => { capturedEventsWhere = w; } }),
      );

      const res = await organisationRoutes.request(`/${ORG_ID}/events`);
      expect(res.status).toBe(200);
      const serialized = JSON.stringify(capturedEventsWhere);
      expect(serialized).toContain("events.organisation_id");
      expect(serialized).toContain("events.status");
      expect(serialized).toContain("draft");
    });

    it("allows management callers to view draft events", async () => {
      mocks.role = "organiser";
      let capturedEventsWhere: unknown = null;
      mocks.select.mockReturnValueOnce(
        makeSelectChain([{ id: EVENT_ID, organisationId: ORG_ID, status: "draft" }], {
          captureWhere: (w) => { capturedEventsWhere = w; },
        }),
      );

      const res = await organisationRoutes.request(`/${ORG_ID}/events`);
      expect(res.status).toBe(200);
      const serialized = JSON.stringify(capturedEventsWhere);
      expect(serialized).toContain("events.organisation_id");
      expect(serialized).not.toContain("draft");
    });
  });

  describe("GET /:organisationId/events/:eventId", () => {
    it("returns 404 when event does not belong to organisation", async () => {
      mocks.select.mockReturnValueOnce(makeSelectChain([]));

      const res = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`);
      expect(res.status).toBe(404);
    });

    it("hides draft event from non-management caller", async () => {
      mocks.role = "participant";
      mocks.select.mockReturnValueOnce(
        makeSelectChain([{ id: EVENT_ID, organisationId: ORG_ID, status: "draft" }]),
      );

      const res = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`);
      expect(res.status).toBe(404);
    });

    it("scopes tournaments query to org and hides draft tournaments from non-management callers", async () => {
      mocks.role = "participant";
      let capturedTournamentWhere: unknown = null;
      const eventChain = makeSelectChain([
        { id: EVENT_ID, organisationId: ORG_ID, status: "published" },
      ]);
      const tourneyChain = makeSelectChain(
        [{ id: TOURNAMENT_PUB_ID, eventId: EVENT_ID, organisationId: ORG_ID, status: "registration_open" }],
        { captureWhere: (w) => { capturedTournamentWhere = w; } },
      );

      mocks.select.mockReturnValueOnce(eventChain).mockReturnValueOnce(tourneyChain);

      const res = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`);
      expect(res.status).toBe(200);
      const serialized = JSON.stringify(capturedTournamentWhere);
      expect(serialized).toContain("tournaments.organisation_id");
      expect(serialized).toContain("tournaments.status");
      expect(serialized).toContain("draft");
    });

    it("honors permission overrides when revealing draft tournaments", async () => {
      mocks.role = "organiser";
      mocks.revokes.add("tournaments:update");
      mocks.revokes.add("tournaments:create");

      let capturedTournamentWhere: unknown = null;
      mocks.select
        .mockReturnValueOnce(makeSelectChain([{ id: EVENT_ID, organisationId: ORG_ID, status: "published" }]))
        .mockReturnValueOnce(
          makeSelectChain([], { captureWhere: (w) => { capturedTournamentWhere = w; } }),
        );

      const res = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`);
      expect(res.status).toBe(200);
      const serialized = JSON.stringify(capturedTournamentWhere);
      expect(serialized).toContain("draft");
    });

    it("allows management callers with tournament permissions to view draft tournaments", async () => {
      mocks.role = "organiser";
      let capturedTournamentWhere: unknown = null;
      mocks.select
        .mockReturnValueOnce(makeSelectChain([{ id: EVENT_ID, organisationId: ORG_ID, status: "published" }]))
        .mockReturnValueOnce(
          makeSelectChain(
            [{ id: TOURNAMENT_DRAFT_ID, eventId: EVENT_ID, organisationId: ORG_ID, status: "draft" }],
            { captureWhere: (w) => { capturedTournamentWhere = w; } },
          ),
        );

      const res = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`);
      expect(res.status).toBe(200);
      const serialized = JSON.stringify(capturedTournamentWhere);
      expect(serialized).toContain("tournaments.organisation_id");
      expect(serialized).not.toContain("draft");
    });
  });

  describe("PATCH /:organisationId/events/:eventId", () => {
    it("persists venueName, venueAddress, capacity, and validated slug", async () => {
      mocks.role = "organiser";
      const existing = {
        id: EVENT_ID,
        organisationId: ORG_ID,
        status: "draft",
        slug: "old-slug",
        startsAt: null,
        endsAt: null,
      };
      const updateChain = makeUpdateChain([{ ...existing, venueName: "BR Auditorium", capacity: 128, slug: "new-slug" }]);
      mocks.select
        .mockReturnValueOnce(makeSelectChain([existing]))
        .mockReturnValueOnce(makeSelectChain([]));
      mocks.update.mockReturnValueOnce(updateChain);

      const res = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venueName: "  BR Auditorium  ",
          venueAddress: "DTU Campus",
          capacity: 128,
          slug: "New Slug!",
        }),
      });

      expect(res.status).toBe(200);
      const setArgs = updateChain.getCapturedSet();
      expect(setArgs).toMatchObject({
        venueName: "BR Auditorium",
        venueAddress: "DTU Campus",
        capacity: 128,
        slug: "new-slug",
      });
    });

    it("rejects rules exceeding 10,000 characters and invalid capacity", async () => {
      mocks.role = "organiser";
      const existing = {
        id: EVENT_ID,
        organisationId: ORG_ID,
        status: "published",
        slug: "dtu-cup",
        startsAt: null,
        endsAt: null,
      };

      mocks.select.mockReturnValueOnce(makeSelectChain([existing]));
      const resLongRules = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules: "x".repeat(10_001) }),
      });
      expect(resLongRules.status).toBe(400);

      // Valid rules on a published event are restricted to owner/admin
      mocks.select.mockReturnValueOnce(makeSelectChain([existing]));
      const resForbiddenRules = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules: "Updated prize pool" }),
      });
      expect(resForbiddenRules.status).toBe(403);

      mocks.select.mockReturnValueOnce(makeSelectChain([existing]));
      const resBadCap = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capacity: 0 }),
      });
      expect(resBadCap.status).toBe(400);

      mocks.select.mockReturnValueOnce(makeSelectChain([existing]));
      const resNegCap = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capacity: -1 }),
      });
      expect(resNegCap.status).toBe(400);
    });

    it("rejects duplicate slug with 409 and clears whitespace-only venueName/venueAddress to null", async () => {
      mocks.role = "organiser";
      const existing = {
        id: EVENT_ID,
        organisationId: ORG_ID,
        status: "draft",
        slug: "old-slug",
        startsAt: null,
        endsAt: null,
      };

      mocks.select
        .mockReturnValueOnce(makeSelectChain([existing]))
        .mockReturnValueOnce(makeSelectChain([{ id: "99999999-9999-4999-8999-999999999999" }]));
      const resDup = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "taken-slug" }),
      });
      expect(resDup.status).toBe(409);

      const updateChain = makeUpdateChain([{ ...existing, venueName: null, venueAddress: null }]);
      mocks.select.mockReturnValueOnce(makeSelectChain([existing]));
      mocks.update.mockReturnValueOnce(updateChain);

      const resClear = await organisationRoutes.request(`/${ORG_ID}/events/${EVENT_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ venueName: "   ", venueAddress: "\t " }),
      });
      expect(resClear.status).toBe(200);
      expect(updateChain.getCapturedSet()).toMatchObject({
        venueName: null,
        venueAddress: null,
      });
    });
  });

  describe("POST /:organisationId/members", () => {
    it("rejects empty or whitespace identifier with 400", async () => {
      mocks.role = "owner";
      const res = await organisationRoutes.request(`/${ORG_ID}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: "   ", role: "participant" }),
      });
      expect(res.status).toBe(400);
      expect(mocks.select).not.toHaveBeenCalled();
    });
    it("looks up user emails case-insensitively", async () => {
      mocks.role = "owner";
      let capturedUserWhere: unknown = null;
      const userChain = makeSelectChain([{ id: USER_ID }], {
        captureWhere: (w) => { capturedUserWhere = w; },
      });
      const insertChain = makeInsertChain([
        { id: "mem-new", organisationId: ORG_ID, userId: USER_ID, role: "participant", permissions: [] },
      ]);

      mocks.select.mockReturnValueOnce(userChain);
      mocks.insert.mockReturnValueOnce(insertChain);

      const res = await organisationRoutes.request(`/${ORG_ID}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: "Player.One@DTU.ac.in", role: "participant" }),
      });

      expect(res.status).toBe(201);
      const serialized = JSON.stringify(capturedUserWhere).toLowerCase();
      expect(serialized).toContain("player.one@dtu.ac.in");
    });
  });
});
