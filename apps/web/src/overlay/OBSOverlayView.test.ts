import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  parseOverlayBgMode,
  parseOverlayMatchPayload,
} from "./OBSOverlayView";

const appTsxPath = path.resolve(__dirname, "../App.tsx");

describe("OBSOverlayView payload parsing and mode forwarding", () => {
  it("unwraps data.match, reads participant1Wins/participant2Wins, and resolves participantName", () => {
    const parsed = parseOverlayMatchPayload({
      match: {
        id: "match-1",
        matchNumber: 4,
        status: "in_progress",
        stationName: "Stage A",
        scheduledAt: "2026-12-26T12:00:00.000Z",
        roundName: "Semifinals",
        participants: [
          {
            id: "mp-1",
            registrationId: "reg-1",
            slot: 1,
            seed: 1,
            isWinner: null,
            teamName: null,
            participantName: "Arjun Sharma",
            gamerTag: "ArjunT7",
            avatarUrl: null,
          },
          {
            id: "mp-2",
            registrationId: "reg-2",
            slot: 2,
            seed: 4,
            isWinner: null,
            teamName: "DTU Titans",
            participantName: null,
            gamerTag: null,
            avatarUrl: null,
          },
        ],
        result: {
          id: "res-1",
          matchId: "match-1",
          status: "submitted",
          scoreData: {
            participant1Wins: 2,
            participant2Wins: 1,
          },
        },
      },
    });

    expect(parsed).toEqual({
      id: "match-1",
      matchNumber: 4,
      status: "in_progress",
      stationName: "Stage A",
      scheduledAt: "2026-12-26T12:00:00.000Z",
      roundName: "Semifinals",
      tournamentName: "ONYX Championship",
      game: "tekken7",
      p1: {
        name: "Arjun Sharma",
        tag: "ArjunT7",
        score: 2,
      },
      p2: {
        name: "DTU Titans",
        tag: null,
        score: 1,
      },
    });
  });

  it("supports FC26 goal scores inside data.match.result.scoreData", () => {
    const parsed = parseOverlayMatchPayload({
      match: {
        id: "match-fc",
        matchNumber: 2,
        status: "completed",
        stationName: null,
        scheduledAt: null,
        roundName: "Quarterfinals",
        participants: [
          { slot: 1, participantName: "Rohan", gamerTag: "RohanFC", teamName: null },
          { slot: 2, participantName: "Kabir", gamerTag: null, teamName: null },
        ],
        result: {
          scoreData: {
            participant1Goals: 3,
            participant2Goals: 2,
          },
        },
      },
    });

    expect(parsed?.p1).toEqual({ name: "Rohan", tag: "RohanFC", score: 3 });
    expect(parsed?.p2).toEqual({ name: "Kabir", tag: null, score: 2 });
  });

  it("handles missing result, empty participants, and null payloads gracefully", () => {
    expect(parseOverlayMatchPayload(null)).toBeNull();
    expect(parseOverlayMatchPayload({})).toBeNull();

    const emptyMatch = parseOverlayMatchPayload({
      match: {
        id: "match-empty",
        matchNumber: 1,
        status: "scheduled",
        stationName: null,
        scheduledAt: null,
        participants: [],
        result: null,
      },
    });

    expect(emptyMatch).toEqual({
      id: "match-empty",
      matchNumber: 1,
      status: "scheduled",
      stationName: null,
      scheduledAt: null,
      roundName: "Bracket Match",
      tournamentName: "ONYX Championship",
      game: "tekken7",
      p1: { name: "Player 1", tag: null, score: 0 },
      p2: { name: "Player 2", tag: null, score: 0 },
    });
  });

  it("parses valid overlay background modes and defaults invalid values to transparent", () => {
    expect(parseOverlayBgMode("chroma")).toBe("chroma");
    expect(parseOverlayBgMode("studio")).toBe("studio");
    expect(parseOverlayBgMode("transparent")).toBe("transparent");
    expect(parseOverlayBgMode("invalid")).toBe("transparent");
    expect(parseOverlayBgMode(null)).toBe("transparent");
  });

  it("forwards mode from URLSearchParams in App.tsx overlay route", () => {
    const appSource = readFileSync(appTsxPath, "utf8");
    const overlayBlockMatch = appSource.match(
      /if\s*\([^\n]*overlay=true[^\n]*\)\s*\{[\s\S]*?<OBSOverlayView[\s\S]*?\/>/,
    );
    expect(overlayBlockMatch).not.toBeNull();
    expect(overlayBlockMatch![0]).toContain('params.get("mode")');
    expect(overlayBlockMatch![0]).toContain("mode={");
  });
});
