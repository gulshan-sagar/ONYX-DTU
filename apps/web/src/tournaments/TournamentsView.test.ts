import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getGameHeroAsset } from "./TournamentsView";
import { formatPodiumGameTitle } from "./PodiumModal";

const tournamentsViewPath = path.resolve(__dirname, "TournamentsView.tsx");
const podiumModalPath = path.resolve(__dirname, "PodiumModal.tsx");
const gameAssetsDir = path.resolve(__dirname, "../../public/assets/games");

describe("TournamentsView contracts & helpers", () => {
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

  it("uses generate-fixtures endpoint instead of legacy fixtures endpoint", () => {
    const src = readFileSync(tournamentsViewPath, "utf-8");
    expect(src).toContain('handleAction("generate-fixtures")');
    expect(src).not.toContain('handleAction("fixtures")');
  });

  it("reads res.promotedWaitlistEntry instead of res.promoted on registration cancellation", () => {
    const src = readFileSync(tournamentsViewPath, "utf-8");
    expect(src).toContain("res.promotedWaitlistEntry");
    expect(src).not.toMatch(/\bres\.promoted\b(?!WaitlistEntry)/);
  });

  it("wires in-page /register, roster /registrations, PATCH edit, DELETE draft, and open-registration", () => {
    const src = readFileSync(tournamentsViewPath, "utf-8");
    expect(src).toContain("/register");
    expect(src).toContain("/registrations");
    expect(src).toContain('method: "PATCH"');
    expect(src).toContain('method: "DELETE"');
    expect(src).toContain("open-registration");
    expect(src).toContain("Register Myself");
    expect(src).toContain("Register Team");
    expect(src).toContain("Withdraw");
  });

  it("does not mutate round 1 or matchNumber 1 wildcard matches on AI match advanced event", () => {
    const src = readFileSync(tournamentsViewPath, "utf-8");
    expect(src).not.toContain("m.matchNumber === 1");
    expect(src).not.toContain("round.roundNumber === 1");
  });

  it("routes double_elimination tournaments to /bracket rather than /standings", () => {
    const src = readFileSync(tournamentsViewPath, "utf-8");
    const fnStart = src.indexOf("const loadTournamentDetails =");
    const fnEnd = src.indexOf("};", fnStart);
    const fnBody = src.slice(fnStart, fnEnd);

    expect(fnBody).toContain('t.format === "round_robin"');
    expect(fnBody).not.toContain('if (t.format === "single_elimination")');
  });

  it("uses getGameHeroAsset helper for hero artwork instead of raw template interpolation", () => {
    const src = readFileSync(tournamentsViewPath, "utf-8");
    expect(src).not.toContain("${selectedTournament.game}-hero.svg");
    expect(src).not.toContain("${reg.game}-hero.svg");
    expect(src).toContain("getGameHeroAsset(");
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

  it("checks res.ok on /podium fetch and renders an error state on failure", () => {
    const src = readFileSync(podiumModalPath, "utf-8");
    expect(src).toMatch(/if\s*\(\s*!r\.ok\s*\)/);
    expect(src).toContain("setError(");
  });

  it("does not mount duplicate inline certificate DOM alongside CertificateModal", () => {
    const src = readFileSync(podiumModalPath, "utf-8");
    expect(src).not.toContain('id="printable-certificate"');
    expect(src).toContain("<CertificateModal");
  });
});
