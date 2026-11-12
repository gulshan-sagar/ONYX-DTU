import { describe, expect, it } from "vitest";
import {
  isSubsequence,
  detectGameAliases,
  computePlayerScore,
  GAME_ALIASES,
} from "./helpers.js";

describe("Search Helper Matching and Aliases Tests", () => {
  it("detects game aliases for Valorant", () => {
    const { detectedKeywords } = detectGameAliases("val", ["val"]);
    expect(detectedKeywords).toContain("valorant");
    expect(detectedKeywords).toContain("val");
  });

  it("detects game aliases for Tekken 7", () => {
    const { detectedGames, detectedKeywords } = detectGameAliases("tekken", ["tekken"]);
    expect(detectedGames).toContain("tekken7");
    expect(detectedKeywords).toContain("tekken");
  });

  it("detects game aliases for FC26 / FIFA", () => {
    const { detectedGames, detectedKeywords } = detectGameAliases("fc26", ["fc26"]);
    expect(detectedGames).toContain("fc26");
    expect(detectedKeywords).toContain("fc26");
  });

  it("detects game aliases for CS2", () => {
    const { detectedKeywords } = detectGameAliases("cs2", ["cs2"]);
    expect(detectedKeywords).toContain("cs2");
  });

  it("detects game aliases for BGMI", () => {
    const { detectedKeywords } = detectGameAliases("bgmi", ["bgmi"]);
    expect(detectedKeywords).toContain("bgmi");
  });

  it("performs partial subsequence matching for fuzzy character sequences", () => {
    expect(isSubsequence("gs", "gulshan sagar")).toBe(true);
    expect(isSubsequence("sgr", "sagrixx. gg")).toBe(true);
    expect(isSubsequence("adm", "admin")).toBe(true);
    expect(isSubsequence("xyz", "gulshan sagar")).toBe(false);
  });

  it("computes ranking score properly for exact, partial, and tag matches", () => {
    const player1 = {
      displayName: "Gulshan Sagar",
      gamerTag: "ADMIN",
      name: "Gulshan Sagar",
      bio: "President of ONYX DTU",
    };

    // Exact match on tag
    const scoreExact = computePlayerScore("admin", ["admin"], player1);
    expect(scoreExact).toBe(100);

    // Starts with match
    const scoreStart = computePlayerScore("gul", ["gul"], player1);
    expect(scoreStart).toBe(60);

    // Substring match
    const scoreSubstring = computePlayerScore("sag", ["sag"], player1);
    expect(scoreSubstring).toBe(40);

    // Subsequence match (e.g. initials "gs")
    const scoreSubsequence = computePlayerScore("gs", ["gs"], player1);
    expect(scoreSubsequence).toBe(20);

    // Non-match
    const scoreNone = computePlayerScore("zebra", ["zebra"], player1);
    expect(scoreNone).toBe(0);
  });
});
