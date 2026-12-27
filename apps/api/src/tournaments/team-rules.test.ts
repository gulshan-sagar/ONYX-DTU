import { describe, expect, it } from "vitest";
import {
  getValidTeamSizes,
  isLikelyEmailAddress,
  matchesTeamSizeRule,
  normalizeTeamSizeRule,
} from "./team-rules.js";

describe("team-rules", () => {
  it("normalizes invalid parity rules to any", () => {
    expect(normalizeTeamSizeRule("even")).toBe("even");
    expect(normalizeTeamSizeRule("odd")).toBe("odd");
    expect(normalizeTeamSizeRule("other")).toBe("any");
    expect(normalizeTeamSizeRule(undefined)).toBe("any");
  });

  it("filters allowed team sizes strictly by min, max, and even/odd rule", () => {
    expect(getValidTeamSizes(2, 6, "even")).toEqual([2, 4, 6]);
    expect(getValidTeamSizes(2, 6, "odd")).toEqual([3, 5]);
    expect(getValidTeamSizes(2, 5, "any")).toEqual([2, 3, 4, 5]);
    expect(matchesTeamSizeRule(4, "even")).toBe(true);
    expect(matchesTeamSizeRule(3, "even")).toBe(false);
    expect(matchesTeamSizeRule(5, "odd")).toBe(true);
    expect(matchesTeamSizeRule(4, "odd")).toBe(false);
  });

  it("detects email addresses without blocking gamer tags containing @", () => {
    expect(isLikelyEmailAddress("player@dtu.ac.in")).toBe(true);
    expect(isLikelyEmailAddress("test.user+1@gmail.com")).toBe(true);
    expect(isLikelyEmailAddress("Gullu123!@#")).toBe(false);
    expect(isLikelyEmailAddress("@ProPlayer99!")).toBe(false);
  });
});
