import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("ScreenshotAnalyzerView verify-match error handling", () => {
  it("returns early on non-OK verify-match responses before mutating local rating or bracket state", () => {
    const src = readFileSync(path.resolve(__dirname, "ScreenshotAnalyzerView.tsx"), "utf-8");
    const fnStart = src.indexOf("const handleConfirmAndUpdateRating =");
    const fnEnd = src.indexOf("const togglePlayShoutcasterAudio =", fnStart);
    const fnBody = src.slice(fnStart, fnEnd);

    const notOkGuardIdx = fnBody.indexOf("if (!res.ok)");
    const returnIdx = notOkGuardIdx >= 0 ? fnBody.indexOf("return;", notOkGuardIdx) : -1;
    const leaderboardCallIdx = fnBody.indexOf("applyCustomRatingToLeaderboard(");
    const soundIdx = fnBody.indexOf("soundFX.playVictory()");
    const dispatchIdx = fnBody.indexOf("onyx_tournament_match_advanced");

    expect(notOkGuardIdx).toBeGreaterThan(-1);
    expect(returnIdx).toBeGreaterThan(notOkGuardIdx);
    expect(returnIdx).toBeLessThan(leaderboardCallIdx);
    expect(returnIdx).toBeLessThan(soundIdx);
    expect(returnIdx).toBeLessThan(dispatchIdx);
  });
});
