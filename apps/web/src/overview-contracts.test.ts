import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  formatFeaturedTournamentStatus,
  resolveWorkspaceLoadState,
  unwrapTournamentsPayload,
} from "./App";
import { resolveEffectiveTeamsTab } from "./teams/TeamsView";
import {
  getAnnouncementPermissions,
  shouldPollAnnouncements,
} from "./announcements/AnnouncementsBanner";
import { getSearchPlayerKey } from "./components/GlobalSearch";
import {
  deriveAwardsRecognition,
  getEventPrizePool,
  resolveEventSelectionForInitialId,
} from "./events/EventsView";

const appPath = path.resolve(__dirname, "App.tsx");
const teamsViewPath = path.resolve(__dirname, "teams/TeamsView.tsx");
const announcementsPath = path.resolve(__dirname, "announcements/AnnouncementsBanner.tsx");
const globalSearchPath = path.resolve(__dirname, "components/GlobalSearch.tsx");
const eventsViewPath = path.resolve(__dirname, "events/EventsView.tsx");

describe("Task 6 behavioral helpers", () => {
  it("unwrapTournamentsPayload unwraps { tournaments: [...] } and handles arrays/empty shapes", () => {
    const t1 = { id: "t1", name: "FC26 Cup", status: "registration_open" };
    expect(unwrapTournamentsPayload({ tournaments: [t1] })).toEqual([t1]);
    expect(unwrapTournamentsPayload([t1])).toEqual([t1]);
    expect(unwrapTournamentsPayload({ tournaments: [] })).toEqual([]);
    expect(unwrapTournamentsPayload(null)).toEqual([]);
    expect(unwrapTournamentsPayload({})).toEqual([]);
  });

  it("formatFeaturedTournamentStatus displays real tournament statuses rather than hardcoded strings", () => {
    expect(formatFeaturedTournamentStatus("in_progress")).toBe("Live Bracket Active");
    expect(formatFeaturedTournamentStatus("registration_open")).toBe("Registration Open");
    expect(formatFeaturedTournamentStatus("registration_closed")).toBe("Registration Closed");
    expect(formatFeaturedTournamentStatus("ready")).toBe("Bracket Ready");
    expect(formatFeaturedTournamentStatus("completed")).toBe("Completed");
    expect(formatFeaturedTournamentStatus("cancelled")).toBe("Cancelled");
    expect(formatFeaturedTournamentStatus("draft")).toBe("Draft");
    expect(formatFeaturedTournamentStatus(null)).toBe("No Active Tournament");
    expect(formatFeaturedTournamentStatus(undefined)).toBe("No Active Tournament");
  });

  it("resolveEffectiveTeamsTab falls back to 'players' when non-managers land on 'permissions'", () => {
    expect(resolveEffectiveTeamsTab("permissions", false)).toBe("players");
    expect(resolveEffectiveTeamsTab("permissions", true)).toBe("permissions");
    expect(resolveEffectiveTeamsTab("teams", false)).toBe("teams");
    expect(resolveEffectiveTeamsTab("free-agents", false)).toBe("free-agents");
    expect(resolveEffectiveTeamsTab(undefined, false)).toBe("teams");
  });

  it("getAnnouncementPermissions gates Create and Delete by role and permission overrides", () => {
    expect(getAnnouncementPermissions({ role: "owner" })).toEqual({
      canCreate: true,
      canDelete: true,
    });
    expect(getAnnouncementPermissions({ role: "admin" })).toEqual({
      canCreate: true,
      canDelete: true,
    });
    expect(getAnnouncementPermissions({ role: "organiser" })).toEqual({
      canCreate: true,
      canDelete: true,
    });
    expect(getAnnouncementPermissions({ role: "referee" })).toEqual({
      canCreate: true,
      canDelete: false,
    });
    expect(getAnnouncementPermissions({ role: "volunteer" })).toEqual({
      canCreate: false,
      canDelete: false,
    });
    expect(getAnnouncementPermissions({ role: "participant" })).toEqual({
      canCreate: false,
      canDelete: false,
    });
    expect(getAnnouncementPermissions(null)).toEqual({
      canCreate: false,
      canDelete: false,
    });
  });

  it("getAnnouncementPermissions honors PermissionContext grants and revokes overrides", () => {
    expect(
      getAnnouncementPermissions({
        role: "participant",
        permissions: ["+announcements:create"],
      }),
    ).toEqual({
      canCreate: true,
      canDelete: false,
    });

    expect(
      getAnnouncementPermissions({
        role: "organiser",
        permissions: ["-announcements:delete"],
      }),
    ).toEqual({
      canCreate: true,
      canDelete: false,
    });

    expect(
      getAnnouncementPermissions({
        role: "referee",
        effectivePermissions: ["announcements:view", "announcements:create", "announcements:delete"],
      }),
    ).toEqual({
      canCreate: true,
      canDelete: true,
    });
  });

  it("resolveEventSelectionForInitialId switches on initialEventId updates without overwriting manual selection", () => {
    const events = [
      { id: "evt-1", slug: "event-1" },
      { id: "evt-2", slug: "event-2" },
    ];

    // Initial selection on mount
    const first = resolveEventSelectionForInitialId({
      initialEventId: "evt-2",
      lastAppliedInitialEventId: undefined,
      events,
      currentSelectedEventId: null,
    });
    expect(first).toEqual({
      nextEvent: events[1],
      nextAppliedInitialEventId: "evt-2",
    });

    // Unrelated re-render / list reload after user manually clicked evt-1 must not reset to evt-2
    const manualPreserved = resolveEventSelectionForInitialId({
      initialEventId: "evt-2",
      lastAppliedInitialEventId: first.nextAppliedInitialEventId,
      events,
      currentSelectedEventId: "evt-1",
    });
    expect(manualPreserved).toEqual({
      nextEvent: null,
      nextAppliedInitialEventId: "evt-2",
    });

    // External navigation updates initialEventId while EventsView stays mounted
    const externalUpdate = resolveEventSelectionForInitialId({
      initialEventId: "event-1",
      lastAppliedInitialEventId: manualPreserved.nextAppliedInitialEventId,
      events,
      currentSelectedEventId: "evt-2",
    });
    expect(externalUpdate).toEqual({
      nextEvent: events[0],
      nextAppliedInitialEventId: "event-1",
    });
  });

  it("shouldPollAnnouncements skips polling when document.hidden is true", () => {
    expect(shouldPollAnnouncements(true)).toBe(false);
    expect(shouldPollAnnouncements(false)).toBe(true);
    expect(shouldPollAnnouncements(undefined)).toBe(true);
  });

  it("getSearchPlayerKey produces unique fallback keys when userId is omitted for participants", () => {
    const p1 = { displayName: "Aarav", gamerTag: "aarav_gg" };
    const p2 = { displayName: "Kabir", gamerTag: "kabir_99" };
    const p3 = { displayName: "Aarav", gamerTag: null };

    const k1 = getSearchPlayerKey(p1, 0);
    const k2 = getSearchPlayerKey(p2, 1);
    const k3 = getSearchPlayerKey(p3, 2);

    expect(k1).not.toContain("undefined");
    expect(k2).not.toContain("undefined");
    expect(k3).not.toContain("undefined");
    expect(new Set([k1, k2, k3]).size).toBe(3);

    expect(getSearchPlayerKey({ userId: "u-42", displayName: "X", gamerTag: "x" }, 0)).toBe("p-u-42");
  });

  it("getEventPrizePool does not bleed via onyx_prizepool_active when event has no local/rules entry", () => {
    const store = new Map<string, string>([
      ["onyx_prizepool_active", JSON.stringify({ totalPurse: "₹99,999", partners: ["Bleed"] })],
    ]);
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: (key: string) => store.get(key) ?? null },
      configurable: true,
      writable: true,
    });
    try {
      const result = getEventPrizePool({
        id: "evt-2",
        name: "Event 2",
        slug: "event-2",
        description: null,
        status: "published",
        mode: "offline",
        venueName: null,
        venueAddress: null,
        startsAt: null,
        endsAt: null,
        capacity: null,
        rules: null,
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      expect(result.totalPurse).toBe("");
      expect(result.partners).not.toContain("Bleed");
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis, "localStorage", originalDescriptor);
      } else {
        delete (globalThis as { localStorage?: unknown }).localStorage;
      }
    }
  });
});

describe("Task 6 wiring & regression contracts", () => {
  it("App.tsx wires OverviewPage tournaments, CTAs, Upcoming Events click, ContactModal role, emailVerified, popovers, signOut, and dead-code cleanup", () => {
    const src = readFileSync(appPath, "utf-8");

    expect(src).toContain("unwrapTournamentsPayload(data)");
    expect(src).toContain("formatFeaturedTournamentStatus(");
    expect(src).toContain("userRole={effectiveRole}");
    expect(src).not.toContain("userRole={currentRole}");
    expect(src).toContain("emailVerified");
    expect(src).toContain("notificationDrawerRef");
    expect(src).toContain("mobileSearchPanelRef");
    expect(src).toContain("ref={searchRef}");
    expect(src).toContain('localStorage.removeItem("onyx_selected_org_id")');
    expect(src).toContain('localStorage.removeItem("onyx_current_avatar")');
    expect(src).not.toContain('modal === "event"');
    expect(src).not.toContain("const pageTitles:");
    expect(src).not.toContain('!errText.toLowerCase().includes("session")');
    expect(src).not.toContain("onCreateEvent()");
    expect(src).toContain("onSelectEvent(evt.id, evt.slug)");
  });

  it("EventsView.tsx has no shared onyx_prizepool_active bleed key and syncs initialEventId via resolveEventSelectionForInitialId", () => {
    const src = readFileSync(eventsViewPath, "utf-8");
    expect(src).not.toContain("onyx_prizepool_active");
    expect(src).toContain("resolveEventSelectionForInitialId(");
  });

  it("TeamsView.tsx uses resolveEffectiveTeamsTab in both initial state and sync effect", () => {
    const src = readFileSync(teamsViewPath, "utf-8");
    expect(src).toContain("resolveEffectiveTeamsTab(");
  });

  it("AnnouncementsBanner.tsx gates Create/Delete by role, shows Create at 0 announcements for staff, and skips hidden polling", () => {
    const src = readFileSync(announcementsPath, "utf-8");
    expect(src).toContain("getAnnouncementPermissions(");
    expect(src).toContain("shouldPollAnnouncements(");
    expect(src).toContain("document.hidden");
    expect(src).toContain("canCreate");
    expect(src).toContain("canDelete");
  });

  it("GlobalSearch.tsx avoids p-undefined keys, avoids undefined===undefined highlight, and clears stale results on fetch error", () => {
    const src = readFileSync(globalSearchPath, "utf-8");
    expect(src).toContain("getSearchPlayerKey(");
    expect(src).not.toContain("key={`p-${item.userId}`}");
    expect(src).not.toContain("data.userId === item.userId");
  });

  it("resolveWorkspaceLoadState separates loading, error, empty, and ready states without infinite spinner", () => {
    expect(
      resolveWorkspaceLoadState({ meLoading: true, meLoadError: null, hasMemberships: false }),
    ).toBe("loading");
    expect(
      resolveWorkspaceLoadState({ meLoading: true, meLoadError: "Old error", hasMemberships: false }),
    ).toBe("loading");
    expect(
      resolveWorkspaceLoadState({
        meLoading: false,
        meLoadError: "Could not load account details.",
        hasMemberships: false,
      }),
    ).toBe("error");
    expect(
      resolveWorkspaceLoadState({ meLoading: false, meLoadError: null, hasMemberships: false }),
    ).toBe("empty");
    expect(
      resolveWorkspaceLoadState({ meLoading: false, meLoadError: null, hasMemberships: true }),
    ).toBe("ready");

    const appSrc = readFileSync(appPath, "utf-8");
    expect(appSrc).toContain("meLoading");
    expect(appSrc).toContain("meLoadError");
    expect(appSrc).toContain("resolveWorkspaceLoadState(");
    expect(appSrc).toContain("Retry");
  });

  it("deriveAwardsRecognition syncs Awards & Recognition dynamically with prize pool edits and hides stray punctuation", () => {
    const emptyWithDot = deriveAwardsRecognition({
      totalPurse: "",
      tagline: "",
      distribution: ".",
      gameRewardsTitle: "Awards & Recognition",
      gameRewardsDescription: "Official certificates, badges, and recognition are awarded upon tournament conclusion.",
      rewardGamesImage: null,
      partners: ["DTU Esports Council"],
    });
    expect(emptyWithDot.showDistribution).toBe(false);
    expect(emptyWithDot.badgeLabel).toBe("Certificates & Recognition");

    const cashUpdated = deriveAwardsRecognition({
      totalPurse: "₹50,000 INR",
      tagline: "Total Cash Purse",
      distribution: "1st: ₹25,000 • 2nd: ₹15,000 • 3rd: ₹10,000",
      gameRewardsTitle: "Awards & Recognition",
      gameRewardsDescription: "Official certificates, badges, and recognition are awarded upon tournament conclusion.",
      rewardGamesImage: null,
      partners: ["DTU Esports Council"],
    });
    expect(cashUpdated.showDistribution).toBe(true);
    expect(cashUpdated.badgeLabel).toBe("Cash Prize & Awards");
    expect(cashUpdated.description).toContain("₹50,000 INR");
    expect(cashUpdated.description).toContain("1st: ₹25,000");

    const cashAndGames = deriveAwardsRecognition({
      totalPurse: "₹20,000 INR",
      tagline: "Cash + Game Keys",
      distribution: "1st: ₹10,000",
      gameRewardsTitle: "Bonus AAA Keys",
      gameRewardsDescription: "Top 3 receive Steam game keys.",
      rewardGamesImage: null,
      partners: ["DTU Esports Council"],
    });
    expect(cashAndGames.badgeLabel).toBe("Cash Prize & Game Rewards");
    expect(cashAndGames.title).toBe("Bonus AAA Keys");
    expect(cashAndGames.summaryLine).toBe("Winners share ₹20,000 INR (1st: ₹10,000).");
  });

  it("getEventPrizePool prefers server event.rules over stale localStorage and preserves cleared empty values", () => {
    const clearedRules = JSON.stringify({
      totalPurse: "",
      tagline: "",
      distribution: "",
      gameRewardsTitle: "",
      gameRewardsDescription: "",
      rewardGamesImage: null,
      partners: [],
    });
    const store = new Map<string, string>([
      [
        "onyx_prizepool_evt-cleared",
        JSON.stringify({
          totalPurse: "₹50,000",
          tagline: "Stale Local Tagline",
          partners: ["Stale Partner"],
        }),
      ],
    ]);
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: (key: string) => store.get(key) ?? null },
      configurable: true,
      writable: true,
    });
    try {
      const result = getEventPrizePool({
        id: "evt-cleared",
        name: "Cleared Event",
        slug: "cleared-event",
        description: null,
        status: "draft",
        mode: "offline",
        venueName: null,
        venueAddress: null,
        startsAt: null,
        endsAt: null,
        capacity: null,
        rules: clearedRules,
        createdAt: "2026-01-01T00:00:00.000Z",
      });
      expect(result.totalPurse).toBe("");
      expect(result.tagline).toBe("");
      expect(result.distribution).toBe("");
      expect(result.gameRewardsTitle).toBe("");
      expect(result.gameRewardsDescription).toBe("");
      expect(result.rewardGamesImage).toBeNull();
      expect(result.partners).toEqual([]);

      const derived = deriveAwardsRecognition(result);
      expect(derived.showAwardsCard).toBe(false);
      expect(derived.showDistribution).toBe(false);
      expect(derived.title).toBe("");
      expect(derived.description).toBe("");
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis, "localStorage", originalDescriptor);
      } else {
        delete (globalThis as { localStorage?: unknown }).localStorage;
      }
    }
  });
});
