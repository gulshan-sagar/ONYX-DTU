import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  applyVerifiedMatchAdvance,
  formatCancellationMessage,
  getGameHeroAsset,
  resolveTournamentDetailEndpoints,
} from "./TournamentsView";
import { formatPodiumGameTitle } from "./PodiumModal";

const tournamentsViewPath = path.resolve(__dirname, "TournamentsView.tsx");
const podiumModalPath = path.resolve(__dirname, "PodiumModal.tsx");
const gameAssetsDir = path.resolve(__dirname, "../../public/assets/games");

describe("TournamentsView pure helpers (behavioral)", () => {
  it("maps every supported game to an existing hero SVG under public/assets/games", () => {
    const cases: Array<[string, string]> = [
      ["fc26", "/assets/games/fc26-hero.svg"],
      ["tekken7", "/assets/games/tekken7-hero.svg"],
      ["valorant", "/assets/games/valorant-hero.svg"],
      ["cs2", "/assets/games/cs2-hero.svg"],
      ["bgmi", "/assets/games/bgmi-hero.svg"],
      ["r6_siege", "/assets/games/r6siege-hero.svg"],
      ["f1_25", "/assets/games/f125-hero.svg"],
      ["mortal_kombat1", "/assets/games/mk1-hero.svg"],
    ];

    for (const [game, expectedPath] of cases) {
      const resolved = getGameHeroAsset(game);
      expect(resolved).toBe(expectedPath);
      const filename = path.basename(resolved);
      expect(existsSync(path.join(gameAssetsDir, filename))).toBe(true);
    }

    expect(getGameHeroAsset("unknown_title")).toBe("/assets/games/fc26-hero.svg");
  });

  it("routes double_elimination and single_elimination to /bracket and only round_robin to /standings", () => {
    expect(resolveTournamentDetailEndpoints("double_elimination", "t-de-1")).toEqual({
      defaultTab: "bracket",
      bracketEndpoint: "/tournaments/t-de-1/bracket",
      standingsEndpoint: null,
    });

    expect(resolveTournamentDetailEndpoints("single_elimination", "t-se-1")).toEqual({
      defaultTab: "bracket",
      bracketEndpoint: "/tournaments/t-se-1/bracket",
      standingsEndpoint: null,
    });

    expect(resolveTournamentDetailEndpoints("round_robin", "t-rr-1")).toEqual({
      defaultTab: "standings",
      bracketEndpoint: "/tournaments/t-rr-1/bracket",
      standingsEndpoint: "/tournaments/t-rr-1/standings",
    });
  });

  it("announces waitlist promotion only when promotedWaitlistEntry is present", () => {
    expect(
      formatCancellationMessage({
        promotedWaitlistEntry: { id: "reg-2", status: "confirmed" },
      }),
    ).toContain("promoted");

    expect(formatCancellationMessage({ promotedWaitlistEntry: null })).toBe(
      "Registration cancelled successfully.",
    );
    expect(formatCancellationMessage({})).toBe("Registration cancelled successfully.");
    expect(formatCancellationMessage(undefined)).toBe(
      "Registration cancelled successfully.",
    );
  });

  it("advances only the matching fixtureId without mutating round 1 or matchNumber 1 wildcards", () => {
    const initialBracket = [
      {
        roundNumber: 1,
        name: "Round 1",
        matches: [
          {
            id: "match-r1-1",
            matchNumber: 1,
            status: "scheduled",
            stationName: null,
            scheduledAt: null,
            participants: [],
            result: null,
          },
          {
            id: "match-r1-2",
            matchNumber: 2,
            status: "scheduled",
            stationName: null,
            scheduledAt: null,
            participants: [],
            result: null,
          },
        ],
      },
      {
        roundNumber: 2,
        name: "Final",
        matches: [
          {
            id: "match-r2-1",
            matchNumber: 1,
            status: "in_progress",
            stationName: null,
            scheduledAt: null,
            participants: [],
            result: null,
          },
          {
            id: "match-target",
            matchNumber: 2,
            status: "in_progress",
            stationName: null,
            scheduledAt: null,
            participants: [],
            result: null,
          },
        ],
      },
    ];

    const next = applyVerifiedMatchAdvance(initialBracket, {
      fixtureId: "match-target",
      winner: "reg-42",
      score: "2-1",
    });

    // Non-matching round 1 and matchNumber 1 fixtures must remain untouched
    expect(next[0].matches[0].status).toBe("scheduled");
    expect(next[0].matches[0].result).toBeNull();
    expect(next[0].matches[1].status).toBe("scheduled");
    expect(next[1].matches[0].status).toBe("in_progress");
    expect(next[1].matches[0].result).toBeNull();

    // Only the matching fixtureId is updated
    expect(next[1].matches[1].status).toBe("completed");
    expect(next[1].matches[1].result).toEqual({
      status: "completed",
      winnerRegistrationId: "reg-42",
      scoreData: { score: "2-1" },
    });
  });
});

describe("TournamentsView UI & API wiring contracts (no DOM renderer in @onyx/web)", () => {
  it("uses generate-fixtures endpoint and wires in-page registration, roster feedback, edit, and draft delete", () => {
    const src = readFileSync(tournamentsViewPath, "utf-8");
    expect(src).toContain('handleAction("generate-fixtures")');
    expect(src).not.toContain('handleAction("fixtures")');
    expect(src).toContain("resolveTournamentDetailEndpoints(");
    expect(src).toContain("formatCancellationMessage(");
    expect(src).toContain("applyVerifiedMatchAdvance(");
    expect(src).toContain("getGameHeroAsset(");
    expect(src).toContain("/register");
    expect(src).toContain("/registrations");
    expect(src).toContain('method: "PATCH"');
    expect(src).toContain('method: "DELETE"');
    expect(src).toContain("open-registration");
    expect(src).toContain("rosterFeedback");
    expect(src).toContain("Register Myself");
    expect(src).toContain("Register Team");
    expect(src).toContain("Withdraw");
    expect(src).not.toContain("m.matchNumber === 1");
    expect(src).not.toContain("round.roundNumber === 1");
  });
});

describe("PodiumModal contracts & game title mapping", () => {
  it("maps game titles cleanly without defaulting unknown games to Mortal Kombat 1", () => {
    expect(formatPodiumGameTitle("tekken7")).toBe("Tekken 7");
    expect(formatPodiumGameTitle("fc26")).toBe("EA SPORTS FC 26");
    expect(formatPodiumGameTitle("mortal_kombat1")).toBe("Mortal Kombat 1");
    expect(formatPodiumGameTitle("valorant")).toBe("Valorant");
    expect(formatPodiumGameTitle("cs2")).toBe("Counter-Strike 2");
    expect(formatPodiumGameTitle("bgmi")).toBe("BGMI");
    expect(formatPodiumGameTitle("r6_siege")).toBe("Rainbow Six Siege");
    expect(formatPodiumGameTitle("f1_25")).toBe("F1 25");
    expect(formatPodiumGameTitle("rocket_league")).not.toBe("Mortal Kombat 1");
  });

  it("checks res.ok on /podium fetch, tracks error state, and avoids duplicate inline certificate DOM", () => {
    const src = readFileSync(podiumModalPath, "utf-8");
    expect(src).toMatch(/if\s*\(\s*!r\.ok\s*\)/);
    expect(src).toContain("setError(");
    expect(src).not.toContain('id="printable-certificate"');
    expect(src).toContain("<CertificateModal");
  });
});
