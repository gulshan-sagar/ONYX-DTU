import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("ScreenshotAnalyzerView referee review queue submission (Trade-Off #1)", () => {
  it("submits to /analytics/match-submissions and returns early on non-OK without mutating local Elo or bracket", () => {
    const src = readFileSync(path.resolve(__dirname, "ScreenshotAnalyzerView.tsx"), "utf-8");
    const fnStart = src.indexOf("const handleConfirmAndUpdateRating =");
    const fnEnd = src.indexOf("const togglePlayShoutcasterAudio =", fnStart);
    const fnBody = src.slice(fnStart, fnEnd);

    expect(fnBody).toContain("/analytics/match-submissions");
    expect(fnBody).not.toContain("/analyzer/verify-match");
    expect(fnBody).not.toContain("applyCustomRatingToLeaderboard(");
    expect(fnBody).not.toContain("onyx_tournament_match_advanced");

    const notOkGuardIdx = fnBody.indexOf("if (!res.ok)");
    const returnIdx = notOkGuardIdx >= 0 ? fnBody.indexOf("return;", notOkGuardIdx) : -1;
    const soundIdx = fnBody.indexOf("soundFX.playVictory()");
    expect(notOkGuardIdx).toBeGreaterThan(-1);
    expect(returnIdx).toBeGreaterThan(notOkGuardIdx);
    expect(returnIdx).toBeLessThan(soundIdx);
  });

  it("keeps platform system instructions server-side so user chat prompts never exceed the 4000-char limit", () => {
    const serviceSrc = readFileSync(path.resolve(__dirname, "gemmaAiService.ts"), "utf-8");
    expect(serviceSrc).not.toContain("ONYX_SYSTEM_INSTRUCTION");
    expect(serviceSrc).not.toContain("fallbackHeuristicAnalysis");
    expect(serviceSrc).not.toContain("applyCustomRatingToLeaderboard");
    expect(serviceSrc).not.toContain("onyx_leaderboard_custom_entries");
    expect(serviceSrc).not.toContain("generateOfflinePlatformAnswer");
    expect(serviceSrc).not.toMatch(/Academic Block\s*4/i);
    expect(serviceSrc).toContain("buildSampleMatchAnalysis");
  });
});
