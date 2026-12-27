import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MiddlewareHandler } from "hono";

const ORG_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "55555555-5555-4555-8555-555555555555";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  update: vi.fn(),
  insert: vi.fn(),
  deleteFn: vi.fn(),
  getSession: vi.fn(),
  role: "owner" as "owner" | "admin" | "organiser" | "participant",
  orgSettings: {} as Record<string, unknown>,
}));

vi.mock("@onyx/db", () => ({
  db: {
    select: mocks.select,
    update: mocks.update,
    insert: mocks.insert,
    delete: mocks.deleteFn,
  },
  events: { id: "events.id", organisationId: "events.organisation_id", slug: "events.slug", status: "events.status", createdAt: "events.created_at" },
  notifications: {
    id: "notifications.id",
    userId: "notifications.user_id",
    organisationId: "notifications.organisation_id",
    read: "notifications.read",
    createdAt: "notifications.created_at",
  },
  organisationMemberships: {
    id: "organisation_memberships.id",
    organisationId: "organisation_memberships.organisation_id",
    userId: "organisation_memberships.user_id",
    role: "organisation_memberships.role",
    permissions: "organisation_memberships.permissions",
    createdAt: "organisation_memberships.created_at",
  },
  organisations: {
    id: "organisations.id",
    displayName: "organisations.display_name",
    slug: "organisations.slug",
    settings: "organisations.settings",
  },
  playerProfiles: {
    id: "player_profiles.id",
    userId: "player_profiles.user_id",
    displayName: "player_profiles.display_name",
    gamerTag: "player_profiles.gamer_tag",
    avatarUrl: "player_profiles.avatar_url",
    bio: "player_profiles.bio",
    gamingAccounts: "player_profiles.gaming_accounts",
  },
  tournaments: { id: "tournaments.id", eventId: "tournaments.event_id", organisationId: "tournaments.organisation_id", status: "tournaments.status", createdAt: "tournaments.created_at" },
  user: { id: "user.id", email: "user.email", name: "user.name" },
}));

vi.mock("../auth/index.js", () => ({
  auth: {
    api: { getSession: mocks.getSession },
    handler: vi.fn(),
  },
  authConfiguration: { googleEnabled: false, discordEnabled: false },
}));

vi.mock("../services/discord.js", () => ({
  isValidDiscordWebhookUrl: vi.fn((url: string) => url.startsWith("https://discord.com/api/webhooks/")),
  sendDiscordNotification: vi.fn(async () => ({ success: true })),
}));

vi.mock("../auth/permissions.js", () => {
  const middleware: MiddlewareHandler = async (c, next) => {
    c.set("organisation" as never, {
      id: ORG_ID,
      displayName: "ONYX DTU",
      settings: mocks.orgSettings,
    } as never);
    c.set("organisationMembership" as never, {
      id: "mem-1",
      organisationId: ORG_ID,
      userId: USER_ID,
      role: mocks.role,
      permissions: [],
    } as never);
    c.set("hasPermission" as never, (() => true) as never);
    await next();
  };

  return {
    requireOrganisationPermission: () => middleware,
    requireOwner: () => middleware,
    validatePermissionOverrides: () => ({ valid: true }),
    resolveUserPermissions: () => new Set(),
  };
});

import { authRoutes } from "../auth/routes.js";
import { mergeOrganisationSettings, organisationRoutes } from "../organisations/routes.js";
import { getUserNotifications } from "../services/notifications.js";

function makeSelectChain(rows: unknown[], opts?: { captureWhere?: (arg: unknown) => void }) {
  const chain: Record<string, unknown> = {};
  chain.from = vi.fn(() => chain);
  chain.where = vi.fn((arg: unknown) => {
    opts?.captureWhere?.(arg);
    return chain;
  });
  chain.orderBy = vi.fn(() => chain);
  chain.limit = vi.fn(async () => rows);
  chain.then = (resolve: (val: unknown) => void) => Promise.resolve(rows).then(resolve);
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

describe("Task 8 API JSONB merge, gamerTag regex, and notification seeding/org filtering", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.role = "owner";
    mocks.orgSettings = {};
    mocks.getSession.mockResolvedValue({
      user: { id: USER_ID, name: "Player", email: "player@dtu.ac.in" },
    });
  });

  describe("PATCH /api/me/profile", () => {
    it("shallow-merges gamingAccounts so server-managed keys like eloRating and untouched accounts are preserved", async () => {
      const existingAccounts = {
        eloRating: 1540,
        steam: "existing_steam",
        riot: "OldTag#DTU",
      };
      mocks.select.mockReturnValueOnce(
        makeSelectChain([{ id: "prof-1", userId: USER_ID, gamingAccounts: existingAccounts }]),
      );
      const updateChain = makeUpdateChain([
        {
          id: "prof-1",
          userId: USER_ID,
          gamingAccounts: { eloRating: 1540, steam: "existing_steam", riot: "NewTag#DTU" },
        },
      ]);
      mocks.update.mockReturnValueOnce(updateChain);

      const res = await authRoutes.request("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gamingAccounts: { riot: "NewTag#DTU" } }),
      });

      expect(res.status).toBe(200);
      expect(updateChain.getCapturedSet()?.gamingAccounts).toEqual({
        eloRating: 1540,
        steam: "existing_steam",
        riot: "NewTag#DTU",
      });
    });

    it("accepts empty {} or null gamingAccounts without 400 and preserves existing server-managed keys", async () => {
      const existingAccounts = { eloRating: 1500, discord: "player_onyx" };

      mocks.select.mockReturnValueOnce(
        makeSelectChain([{ id: "prof-1", userId: USER_ID, gamingAccounts: existingAccounts }]),
      );
      const updateEmpty = makeUpdateChain([{ id: "prof-1", gamingAccounts: existingAccounts }]);
      mocks.update.mockReturnValueOnce(updateEmpty);

      const resEmpty = await authRoutes.request("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Player One", gamingAccounts: {} }),
      });
      expect(resEmpty.status).toBe(200);
      expect(updateEmpty.getCapturedSet()?.gamingAccounts).toEqual(existingAccounts);

      mocks.select.mockReturnValueOnce(
        makeSelectChain([{ id: "prof-1", userId: USER_ID, gamingAccounts: existingAccounts }]),
      );
      const updateNull = makeUpdateChain([{ id: "prof-1", gamingAccounts: existingAccounts }]);
      mocks.update.mockReturnValueOnce(updateNull);

      const resNull = await authRoutes.request("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: "Player One", gamingAccounts: null }),
      });
      expect(resNull.status).toBe(200);
      expect(updateNull.getCapturedSet()?.gamingAccounts).toEqual(existingAccounts);
    });

    it("deletes explicitly cleared gaming account keys ('' or null) while preserving eloRating and untouched keys", async () => {
      const existingAccounts = { eloRating: 1580, steam: "old_steam", riot: "Zenith#DTU", discord: "player_onyx" };

      mocks.select.mockReturnValueOnce(
        makeSelectChain([{ id: "prof-1", userId: USER_ID, gamingAccounts: existingAccounts }]),
      );
      const updateEmptyStr = makeUpdateChain([
        { id: "prof-1", gamingAccounts: { eloRating: 1580, riot: "Zenith#DTU", discord: "player_onyx" } },
      ]);
      mocks.update.mockReturnValueOnce(updateEmptyStr);

      const resClearStr = await authRoutes.request("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gamingAccounts: { steam: "" } }),
      });
      expect(resClearStr.status).toBe(200);
      expect(updateEmptyStr.getCapturedSet()?.gamingAccounts).toEqual({
        eloRating: 1580,
        riot: "Zenith#DTU",
        discord: "player_onyx",
      });

      mocks.select.mockReturnValueOnce(
        makeSelectChain([{ id: "prof-1", userId: USER_ID, gamingAccounts: existingAccounts }]),
      );
      const updateNullKey = makeUpdateChain([
        { id: "prof-1", gamingAccounts: { eloRating: 1580, riot: "Zenith#DTU", discord: "player_onyx" } },
      ]);
      mocks.update.mockReturnValueOnce(updateNullKey);

      const resClearNull = await authRoutes.request("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gamingAccounts: { steam: null } }),
      });
      expect(resClearNull.status).toBe(200);
      expect(updateNullKey.getCapturedSet()?.gamingAccounts).toEqual({
        eloRating: 1580,
        riot: "Zenith#DTU",
        discord: "player_onyx",
      });
    });

    it("ignores __proto__, constructor, and prototype keys in gamingAccounts without mutating prototypes", async () => {
      const existingAccounts = { eloRating: 1540, riot: "Zenith#DTU" };
      mocks.select.mockReturnValueOnce(
        makeSelectChain([{ id: "prof-1", userId: USER_ID, gamingAccounts: existingAccounts }]),
      );
      const updateChain = makeUpdateChain([{ id: "prof-1", gamingAccounts: existingAccounts }]);
      mocks.update.mockReturnValueOnce(updateChain);

      const maliciousJson =
        '{"gamingAccounts":{"__proto__":{"polluted":true},"constructor":"bad","prototype":"bad","steam":"new_steam"}}';

      const res = await authRoutes.request("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: maliciousJson,
      });

      expect(res.status).toBe(200);
      expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
      const saved = updateChain.getCapturedSet()?.gamingAccounts as Record<string, unknown>;
      expect(saved).toEqual({ eloRating: 1540, riot: "Zenith#DTU", steam: "new_steam" });
      expect(Object.prototype.hasOwnProperty.call(saved, "__proto__")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(saved, "constructor")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(saved, "prototype")).toBe(false);
    });

    it("validates gamerTag against 6-16 char complexity regex (no spaces) when non-null/non-empty", async () => {
      for (const badTag of [
        "Ab1!x",
        "a".repeat(17),
        "alllower1!",
        "ALLUPPER1!",
        "NoNumber!",
        "NoSymbol1",
        "Has Sp1!",
      ]) {
        const res = await authRoutes.request("/api/me/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ gamerTag: badTag }),
        });
        expect(res.status).toBe(400);
      }

      const updateChain = makeUpdateChain([{ id: "prof-1", gamerTag: "Zenith@1" }]);
      mocks.update.mockReturnValueOnce(updateChain);

      const resOk = await authRoutes.request("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gamerTag: "Zenith@1" }),
      });
      expect(resOk.status).toBe(200);
      expect(updateChain.getCapturedSet()?.gamerTag).toBe("Zenith@1");

      const updateClear = makeUpdateChain([{ id: "prof-1", gamerTag: null }]);
      mocks.update.mockReturnValueOnce(updateClear);
      const resClear = await authRoutes.request("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gamerTag: "" }),
      });
      expect(resClear.status).toBe(200);
      expect(updateClear.getCapturedSet()?.gamerTag).toBeNull();
    });
  });

  describe("PATCH /:organisationId", () => {
    it("shallow-merges organisations.settings preserving server-managed keys like securitySettings and discordWebhookUrl", async () => {
      mocks.orgSettings = {
        securitySettings: { require2fa: true, allowedDomains: ["dtu.ac.in"] },
        discordWebhookUrl: "https://discord.com/api/webhooks/123/abc",
      };
      const updateChain = makeUpdateChain([{ id: ORG_ID }]);
      mocks.update.mockReturnValueOnce(updateChain);

      const res = await organisationRoutes.request(`/${ORG_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          socialLinks: {},
          settings: {
            sponsors: [{ name: "Red Bull", tier: "Title Partner" }],
          },
        }),
      });

      expect(res.status).toBe(200);
      expect(updateChain.getCapturedSet()?.socialLinks).toEqual({});
      expect(updateChain.getCapturedSet()?.settings).toEqual({
        securitySettings: { require2fa: true, allowedDomains: ["dtu.ac.in"] },
        discordWebhookUrl: "https://discord.com/api/webhooks/123/abc",
        sponsors: [{ name: "Red Bull", tier: "Title Partner" }],
      });
    });

    it("preserves sibling nested keys inside securitySettings when owner updates one nested key", async () => {
      mocks.role = "owner";
      mocks.orgSettings = {
        securitySettings: { require2fa: true, allowedDomains: ["dtu.ac.in"] },
        discordWebhookUrl: "https://discord.com/api/webhooks/123/abc",
      };
      const updateChain = makeUpdateChain([{ id: ORG_ID }]);
      mocks.update.mockReturnValueOnce(updateChain);

      const res = await organisationRoutes.request(`/${ORG_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            securitySettings: { require2fa: false },
          },
        }),
      });

      expect(res.status).toBe(200);
      expect(updateChain.getCapturedSet()?.settings).toEqual({
        securitySettings: { require2fa: false, allowedDomains: ["dtu.ac.in"] },
        discordWebhookUrl: "https://discord.com/api/webhooks/123/abc",
      });
    });

    it("ignores __proto__, constructor, and prototype keys in mergeOrganisationSettings and PATCH settings without mutating prototypes", async () => {
      const existing = {
        securitySettings: { require2fa: true },
        discordWebhookUrl: "https://discord.com/api/webhooks/123/abc",
      };
      const maliciousNested = JSON.parse(
        '{"__proto__":{"pollutedOuter":true},"constructor":"bad","prototype":"bad","securitySettings":{"__proto__":{"pollutedInner":true},"constructor":"bad","prototype":"bad","require2fa":false}}',
      ) as Record<string, unknown>;

      const merged = mergeOrganisationSettings(existing, maliciousNested);
      expect(({} as { pollutedOuter?: unknown }).pollutedOuter).toBeUndefined();
      expect(({} as { pollutedInner?: unknown }).pollutedInner).toBeUndefined();
      expect(Object.prototype.hasOwnProperty.call(merged, "__proto__")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(merged, "constructor")).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(merged, "prototype")).toBe(false);
      expect(merged).toEqual({
        securitySettings: { require2fa: false },
        discordWebhookUrl: "https://discord.com/api/webhooks/123/abc",
      });

      mocks.role = "owner";
      mocks.orgSettings = existing;
      const updateChain = makeUpdateChain([{ id: ORG_ID }]);
      mocks.update.mockReturnValueOnce(updateChain);

      const res = await organisationRoutes.request(`/${ORG_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: maliciousNested }),
      });
      expect(res.status).toBe(200);
      expect(({} as { pollutedOuter?: unknown }).pollutedOuter).toBeUndefined();
      expect(({} as { pollutedInner?: unknown }).pollutedInner).toBeUndefined();
      expect(updateChain.getCapturedSet()?.settings).toEqual({
        securitySettings: { require2fa: false },
        discordWebhookUrl: "https://discord.com/api/webhooks/123/abc",
      });
    });
  });

  describe("getUserNotifications", () => {
    it("does not re-seed 3 fake notifications when count is 0 and honors options.organisationId", async () => {
      let capturedItemsWhere: unknown = null;
      let capturedUnreadWhere: unknown = null;

      mocks.select
        .mockReturnValueOnce(
          makeSelectChain([], { captureWhere: (w) => { capturedItemsWhere = w; } }),
        )
        .mockReturnValueOnce(
          makeSelectChain([{ count: 0 }], { captureWhere: (w) => { capturedUnreadWhere = w; } }),
        );

      const result = await getUserNotifications(USER_ID, {
        organisationId: ORG_ID,
        filter: "all",
        limit: 50,
      });

      expect(mocks.insert).not.toHaveBeenCalled();
      expect(result).toEqual({ notifications: [], unreadCount: 0, totalCount: 0 });
      expect(JSON.stringify(capturedItemsWhere)).toContain(ORG_ID);
      expect(JSON.stringify(capturedUnreadWhere)).toContain(ORG_ID);
    });
  });
});
