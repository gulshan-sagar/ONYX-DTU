import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

import {
  buildGamingAccountsPatch,
  compactStringRecord,
  GAMER_TAG_REGEX,
  isValidGamerTag,
} from "./SettingsView";
import {
  fetchNotifications,
  getNotificationCacheKey,
  getNotifications,
  initNotificationStream,
  mergeUnreadNotifications,
  setNotificationConfig,
  destroyNotificationStream,
  type OnyxNotification,
} from "../notifications/notificationsStore";
import { computeStationBreakdown } from "../analytics/AnalyticsView";

const passwordResetPath = path.resolve(__dirname, "../components/PasswordResetSection.tsx");
const notificationsStorePath = path.resolve(__dirname, "../notifications/notificationsStore.ts");
const settingsViewPath = path.resolve(__dirname, "./SettingsView.tsx");
const analyticsViewPath = path.resolve(__dirname, "../analytics/AnalyticsView.tsx");
const appPath = path.resolve(__dirname, "../App.tsx");

describe("Task 8 Honesty & Trade-Off #2 source contracts", () => {
  it("PasswordResetSection.tsx has no preview-mode fake success, no /api/auth/dev/latest-link polling, and requires currentPassword", () => {
    const src = readFileSync(passwordResetPath, "utf-8");

    expect(src).not.toContain("preview session");
    expect(src).not.toContain("[Preview Mode]");
    expect(src).not.toContain("preview-test-token");
    expect(src).not.toContain("/api/auth/dev/latest-link");
    expect(src).toMatch(/if\s*\(\s*!currentPassword\b/);
  });

  it("notificationsStore.ts removes /api/notifications/test-trigger (Trade-Off #2) and prevents recursive initNotificationStream onerror stacking", () => {
    const src = readFileSync(notificationsStorePath, "utf-8");

    expect(src).not.toContain("/api/notifications/test-trigger");
    // onerror must not recursively invoke initNotificationStream (which stacks visibilitychange listeners)
    const onErrorMatch = src.match(/\.onerror\s*=\s*\(\)\s*=>\s*\{[\s\S]*?\};/);
    expect(onErrorMatch).not.toBeNull();
    expect(onErrorMatch![0]).not.toContain("initNotificationStream(");
  });

  it("SettingsView.tsx surfaces password errors, omits null on empty gaming/social JSONB, uses backend Discord test proxy, enforces gamerTag regex, renders missing inputs, and is honest on DPDP deletion", () => {
    const src = readFileSync(settingsViewPath, "utf-8");

    // No silent password error swallow
    expect(src).not.toContain('!errText.toLowerCase().includes("session")');
    expect(src).toContain("if (!settingsCurrentPassword)");

    // Uses backend proxy for Discord webhook test & checks res.ok
    expect(src).toContain("/integrations/discord/test");
    expect(src).not.toContain("fetch(discordWebhookUrl");
    expect(src).toContain("if (res.ok)");

    // Uses regex validation for usernameValid
    expect(src).toContain("GAMER_TAG_REGEX");
    expect(src).not.toContain("const usernameValid = gamerTag.length >= 3;");

    // No null on empty gamingAccounts / socialLinks
    expect(src).not.toContain("Object.keys(gamingAccounts).length > 0 ? gamingAccounts : null");
    expect(src).not.toContain("Object.keys(socialLinks).length > 0 ? socialLinks : null");

    // Renders previously unrendered state inputs
    expect(src).toContain("setXboxGamertag(");
    expect(src).toContain("setLogoUrl(");
    expect(src).toContain("setPrimaryColor(");
    expect(src).toContain("setSecondaryColor(");
    expect(src).toContain("setDiscordLink(");
    expect(src).toContain("setTwitterLink(");
    expect(src).toContain("setInstagramLink(");
    expect(src).toContain("setYoutubeLink(");
    expect(src).toContain("setTwitchLink(");
    expect(src).toContain("setNewSponsorUrl(");

    // Count occurrences: state setter used in input onChange as well as loadData
    expect(src.split("setXboxGamertag").length).toBeGreaterThanOrEqual(3);
    expect(src.split("setNewSponsorUrl").length).toBeGreaterThanOrEqual(4);
    expect(src.split("setLogoUrl").length).toBeGreaterThanOrEqual(3);
    expect(src.split("setPrimaryColor").length).toBeGreaterThanOrEqual(3);
    expect(src.split("setDiscordLink").length).toBeGreaterThanOrEqual(3);

    // DPDP account deletion must NOT fake ticket registration or email dispatch
    expect(src).not.toContain("A confirmation email has been dispatched");
    expect(src).not.toContain("Deletion Request Recorded");
  });

  it("AnalyticsView.tsx checks res.ok, guards stations, and routes Active Events card to Events", () => {
    const src = readFileSync(analyticsViewPath, "utf-8");
    const appSrc = readFileSync(appPath, "utf-8");

    expect(src).toContain("if (!res.ok)");
    expect(src).not.toContain("data?.stations.total");
    expect(src).not.toContain("data?.stations.available");
    expect(src).not.toContain("data?.stations.inUse");
    expect(src).not.toContain("data?.stations.maintenance");
    expect(src).not.toContain("data?.stations.offline");
    expect(src).toContain("onNavigateToEvents");
    expect(appSrc).toContain('onNavigateToEvents={() => navigate("Events")}');
  });
});

describe("Task 8 pure helpers (behavioral)", () => {
  it("compactStringRecord omits blank keys, trims values, and returns {} instead of null", () => {
    expect(
      compactStringRecord({
        steam: "  ",
        psn: "",
        xbox: "\t",
        discord: undefined,
        riot: null,
      }),
    ).toEqual({});

    expect(
      compactStringRecord({
        steam: "  my_steam  ",
        riot: "Zenith#DTU",
        xbox: "",
      }),
    ).toEqual({
      steam: "my_steam",
      riot: "Zenith#DTU",
    });
  });

  it("buildGamingAccountsPatch omits already-blank fields, sends '' for cleared previously-saved keys, and preserves untouched keys", () => {
    // All optional fields initially blank and left blank -> {}
    expect(
      buildGamingAccountsPatch(
        { steam: " ", psn: "", xbox: "", discord: "", riot: "" },
        {},
      ),
    ).toEqual({});

    // Previously saved steam cleared to "", riot updated, others untouched/blank
    expect(
      buildGamingAccountsPatch(
        { steam: "", psn: "", xbox: "", discord: "", riot: "  NewTag#DTU  " },
        { steam: "old_steam", riot: "OldTag#DTU" },
      ),
    ).toEqual({
      steam: "",
      riot: "NewTag#DTU",
    });

    // Previously saved steam kept, nothing cleared
    expect(
      buildGamingAccountsPatch(
        { steam: "old_steam", psn: "", xbox: "", discord: "", riot: "" },
        { steam: "old_steam" },
      ),
    ).toEqual({
      steam: "old_steam",
    });
  });

  it("isValidGamerTag and GAMER_TAG_REGEX enforce 6-16 chars, upper, lower, digit, symbol, no spaces", () => {
    expect(GAMER_TAG_REGEX.source).toBe(
      "^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[-_!@#%*/\\\\])[a-zA-Z0-9\\-_!@#%*/\\\\]{6,16}$",
    );
    expect(isValidGamerTag("Zen@1a")).toBe(true);
    expect(isValidGamerTag("Onyx_DTU#2026")).toBe(true);
    expect(isValidGamerTag("Aa1!/-\\*#%@")).toBe(true);
    expect(isValidGamerTag("Aa1!" + "x".repeat(12))).toBe(true);
    expect(isValidGamerTag("Aa1!x")).toBe(false);
    expect(isValidGamerTag("Aa1!" + "x".repeat(13))).toBe(false);
    expect(isValidGamerTag("alllower1!")).toBe(false);
    expect(isValidGamerTag("ALLUPPER1!")).toBe(false);
    expect(isValidGamerTag("NoNumber!")).toBe(false);
    expect(isValidGamerTag("NoSymbol1")).toBe(false);
    expect(isValidGamerTag("Has Sp1!")).toBe(false);
    expect(isValidGamerTag("")).toBe(false);
  });

  it("getNotificationCacheKey scopes localStorage cache by userId", () => {
    expect(getNotificationCacheKey("user-1")).toBe("onyx_notifications_cache_v2:user-1");
    expect(getNotificationCacheKey("user-2")).toBe("onyx_notifications_cache_v2:user-2");
    expect(getNotificationCacheKey("user-1")).not.toBe(getNotificationCacheKey("user-2"));
    expect(getNotificationCacheKey("")).toBeNull();
    expect(getNotificationCacheKey(null)).toBeNull();
    expect(getNotificationCacheKey(undefined)).toBeNull();
  });

  it("mergeUnreadNotifications preserves read items in cache when unread fetch returns a subset", () => {
    const cached: OnyxNotification[] = [
      {
        id: "n-read",
        type: "system",
        title: "Old Read",
        message: "Already read",
        timestamp: "1h ago",
        createdAt: 1000,
        read: true,
      },
      {
        id: "n-unread-1",
        type: "match_call",
        title: "Match Call",
        message: "Report to station",
        timestamp: "5m ago",
        createdAt: 2000,
        read: false,
      },
    ];
    const unreadFromServer: OnyxNotification[] = [
      {
        id: "n-unread-2",
        type: "tournament_update",
        title: "New Bracket",
        message: "Round 2 live",
        timestamp: "Just now",
        createdAt: 3000,
        read: false,
      },
    ];

    const merged = mergeUnreadNotifications(cached, unreadFromServer);
    const ids = merged.map((n) => n.id);
    expect(ids).toContain("n-read");
    expect(ids).toContain("n-unread-2");
    expect(merged.find((n) => n.id === "n-read")?.read).toBe(true);
  });

  it("computeStationBreakdown handles undefined or partial stations safely", () => {
    expect(computeStationBreakdown(undefined)).toEqual({
      total: 0,
      available: 0,
      inUse: 0,
      maintenance: 0,
      offline: 0,
      availPct: 0,
      inUsePct: 0,
      maintPct: 0,
      offlinePct: 0,
    });

    expect(
      computeStationBreakdown({ total: 10, available: 5, inUse: 3, maintenance: 1, offline: 1 }),
    ).toEqual({
      total: 10,
      available: 5,
      inUse: 3,
      maintenance: 1,
      offline: 1,
      availPct: 50,
      inUsePct: 30,
      maintPct: 10,
      offlinePct: 10,
    });
  });
});

describe("notificationsStore runtime isolation & SSE cleanup", () => {
  let storeMap: Map<string, string>;
  let origLocalStorage: PropertyDescriptor | undefined;
  let origWindow: PropertyDescriptor | undefined;
  let origDocument: PropertyDescriptor | undefined;
  let origFetch: typeof globalThis.fetch;
  let origEventSource: unknown;

  beforeEach(() => {
    storeMap = new Map();
    origLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    origWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    origDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
    origFetch = globalThis.fetch;
    origEventSource = (globalThis as { EventSource?: unknown }).EventSource;

    const mockStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => { storeMap.set(k, v); },
      removeItem: (k: string) => { storeMap.delete(k); },
    };
    Object.defineProperty(globalThis, "localStorage", {
      value: mockStorage,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: {
        dispatchEvent: vi.fn(),
        matchMedia: () => ({ matches: false }),
      },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    destroyNotificationStream();
    globalThis.fetch = origFetch;
    if (origEventSource !== undefined) {
      (globalThis as { EventSource?: unknown }).EventSource = origEventSource;
    } else {
      delete (globalThis as { EventSource?: unknown }).EventSource;
    }
    if (origLocalStorage) Object.defineProperty(globalThis, "localStorage", origLocalStorage);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
    if (origWindow) Object.defineProperty(globalThis, "window", origWindow);
    else delete (globalThis as { window?: unknown }).window;
    if (origDocument) Object.defineProperty(globalThis, "document", origDocument);
    else delete (globalThis as { document?: unknown }).document;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("isolates localStorage cache by userId and does not overwrite full cache on unread fetch", async () => {
    const now = "2026-12-26T10:00:00.000Z";
    globalThis.fetch = vi.fn(async (url: string | URL | Request) => {
      const urlStr = String(url);
      if (urlStr.includes("filter=unread")) {
        return new Response(
          JSON.stringify({
            notifications: [
              { id: "u1-2", type: "match_call", title: "Unread", message: "Go", read: false, createdAt: now },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          notifications: [
            { id: "u1-1", type: "system", title: "Read", message: "Done", read: true, createdAt: now },
            { id: "u1-2", type: "match_call", title: "Unread", message: "Go", read: false, createdAt: now },
          ],
        }),
        { status: 200 },
      );
    }) as typeof fetch;

    setNotificationConfig("http://localhost:8787", "org-1", "user-1");
    await fetchNotifications("http://localhost:8787", "org-1", "all");
    expect(getNotifications().map((n) => n.id)).toEqual(["u1-1", "u1-2"]);
    expect(storeMap.has("onyx_notifications_cache_v2:user-1")).toBe(true);

    // Fetching "unread" must not overwrite the read item in cache
    const unreadRes = await fetchNotifications("http://localhost:8787", "org-1", "unread");
    expect(unreadRes.map((n) => n.id)).toEqual(["u1-2"]);
    expect(getNotifications().map((n) => n.id)).toContain("u1-1");
    expect(getNotifications().map((n) => n.id)).toContain("u1-2");

    // Switching to user-2 must clear user-1's cached notifications from memory
    setNotificationConfig("http://localhost:8787", "org-1", "user-2");
    expect(getNotifications()).toEqual([]);
  });

  it("discards stale fetchNotifications responses after switching users or signing out", async () => {
    const now = "2026-12-26T10:00:00.000Z";
    let resolveUserAFetch!: (res: Response) => void;
    let resolveUserCFetch!: (res: Response) => void;

    globalThis.fetch = vi.fn((url: string | URL | Request) => {
      const urlStr = String(url);
      if (urlStr.includes("organisationId=org-a")) {
        return new Promise<Response>((resolve) => {
          resolveUserAFetch = resolve;
        });
      }
      return new Promise<Response>((resolve) => {
        resolveUserCFetch = resolve;
      });
    }) as typeof fetch;

    setNotificationConfig("http://localhost:8787", "org-a", "user-a");
    const pendingUserA = fetchNotifications("http://localhost:8787", "org-a", "all");

    // Switch to user-b before user-a's fetch resolves
    setNotificationConfig("http://localhost:8787", "org-b", "user-b");
    const dispatchMock = (globalThis as unknown as { window: { dispatchEvent: ReturnType<typeof vi.fn> } }).window
      .dispatchEvent;
    dispatchMock.mockClear();

    resolveUserAFetch(
      new Response(
        JSON.stringify({
          notifications: [
            {
              id: "ua-secret-1",
              organisationId: "org-a",
              userId: "user-a",
              type: "system",
              title: "User A Private",
              message: "Should never leak to user B",
              read: false,
              createdAt: now,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const resolvedAfterSwitch = await pendingUserA;
    expect(resolvedAfterSwitch).toEqual([]);
    expect(getNotifications()).toEqual([]);
    expect(storeMap.get("onyx_notifications_cache_v2:user-b")).toBeUndefined();
    expect(dispatchMock).not.toHaveBeenCalled();

    // Sign-out before pending fetch resolves must also discard the response
    setNotificationConfig("http://localhost:8787", "org-c", "user-c");
    const pendingUserC = fetchNotifications("http://localhost:8787", "org-c", "all");
    setNotificationConfig("http://localhost:8787", undefined, undefined);
    dispatchMock.mockClear();

    resolveUserCFetch(
      new Response(
        JSON.stringify({
          notifications: [
            {
              id: "uc-secret-1",
              organisationId: "org-c",
              userId: "user-c",
              type: "system",
              title: "User C Private",
              message: "Should never persist after sign-out",
              read: false,
              createdAt: now,
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const resolvedAfterSignOut = await pendingUserC;
    expect(resolvedAfterSignOut).toEqual([]);
    expect(getNotifications()).toEqual([]);
    expect(storeMap.has("onyx_notifications_cache_v2:user-c")).toBe(false);
    expect(dispatchMock).not.toHaveBeenCalled();
  });

  it("does not stack visibilitychange or SSE onerror listeners across reconnects", () => {
    vi.useFakeTimers();

    const addDocListener = vi.fn();
    const removeDocListener = vi.fn();
    Object.defineProperty(globalThis, "document", {
      value: {
        visibilityState: "visible",
        addEventListener: addDocListener,
        removeEventListener: removeDocListener,
      },
      configurable: true,
      writable: true,
    });
    (globalThis as unknown as { window: Record<string, unknown> }).window.EventSource = true;

    const instances: Array<{
      onerror: (() => void) | null;
      close: ReturnType<typeof vi.fn>;
      addEventListener: ReturnType<typeof vi.fn>;
    }> = [];

    class MockEventSource {
      onerror: (() => void) | null = null;
      close = vi.fn();
      addEventListener = vi.fn();
      constructor(_url: string, _opts?: unknown) {
        instances.push(this);
      }
    }

    (globalThis as { EventSource?: unknown }).EventSource = MockEventSource;
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ notifications: [] }), { status: 200 })) as typeof fetch;

    const cleanup = initNotificationStream("http://localhost:8787", "org-1", "user-1");
    expect(instances).toHaveLength(1);
    expect(addDocListener).toHaveBeenCalledTimes(1);

    // Simulate SSE error -> reconnect timer -> second EventSource created
    instances[0].onerror?.();
    expect(instances[0].close).toHaveBeenCalledTimes(1);
    expect(instances[0].onerror).toBeNull();

    vi.advanceTimersByTime(5000);
    expect(instances).toHaveLength(2);
    // Still only ONE visibilitychange listener registered (no stacking!)
    expect(addDocListener).toHaveBeenCalledTimes(1);

    cleanup();
    expect(removeDocListener).toHaveBeenCalledTimes(1);
    expect(instances[1].close).toHaveBeenCalledTimes(1);
  });

  it("deleteNotification and clearAllNotifications bump fetch token and omit DELETE body on clear-all", () => {
    const storeSrc = readFileSync(notificationsStorePath, "utf-8");
    expect(storeSrc).toMatch(/export async function deleteNotification[\s\S]*?currentFetchToken\+\+/);
    expect(storeSrc).toMatch(/export async function clearAllNotifications[\s\S]*?currentFetchToken\+\+/);
    expect(storeSrc).not.toMatch(/\/api\/notifications\/clear-all[\s\S]{0,160}body:/);
  });
});
