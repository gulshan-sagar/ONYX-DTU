import { describe, expect, it } from "vitest";
import {
  isEntryType,
  isPlainObject,
  isSupportedFormat,
  isSupportedGame,
  parseOptionalDate,
  slugifyTournamentName,
} from "./validation.js";

describe("tournament input validation helpers", () => {
  it("accepts only plain JSON objects", () => {
    expect(isPlainObject({ name: "ONYX" })).toBe(true);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(null)).toBe(false);
    expect(isPlainObject("text")).toBe(false);
  });

  it("accepts the eight canonical games only", () => {
    expect(isSupportedGame("tekken7")).toBe(true);
    expect(isSupportedGame("fc26")).toBe(true);
    expect(isSupportedGame("mortal_kombat1")).toBe(true);
    expect(isSupportedGame("valorant")).toBe(true);
    expect(isSupportedGame("cs2")).toBe(true);
    expect(isSupportedGame("bgmi")).toBe(true);
    expect(isSupportedGame("r6_siege")).toBe(true);
    expect(isSupportedGame("f1_25")).toBe(true);
    expect(isSupportedGame("chess")).toBe(false);
  });

  it("accepts supported tournament formats", () => {
    expect(isSupportedFormat("single_elimination")).toBe(true);
    expect(isSupportedFormat("round_robin")).toBe(true);
    expect(isSupportedFormat("double_elimination")).toBe(true);
    expect(isSupportedFormat("swiss")).toBe(false);
  });

  it("accepts individual and team entry types", () => {
    expect(isEntryType("individual")).toBe(true);
    expect(isEntryType("team")).toBe(true);
    expect(isEntryType("duo")).toBe(false);
  });

  it("normalises tournament slugs", () => {
    expect(slugifyTournamentName("  ONYX FC 26 Championship! ")).toBe("onyx-fc-26-championship");
  });

  it("parses optional dates safely", () => {
    expect(parseOptionalDate(undefined)).toBeNull();
    expect(parseOptionalDate(null)).toBeNull();
    expect(parseOptionalDate("not-a-date")).toBeUndefined();
    expect(parseOptionalDate("2026-12-01T10:00:00.000Z")).toBeInstanceOf(Date);
  });
});
