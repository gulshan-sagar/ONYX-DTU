import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  buildMatchScorePayload,
  computeMatchMetrics,
  deriveMatchScoreFormState,
  filterMatchesByStatus,
  getMatchDisplayStatus,
  shouldApplyMatchesResponse,
  shouldClearFeedbackOnMatchOpen,
} from "./MatchesView";

const matchesViewPath = path.resolve(__dirname, "MatchesView.tsx");

describe("MatchesView pure helpers (behavioral)", () => {
  it("suppresses stale tournament match responses when sequence or tournament ID is outdated or aborted", () => {
    expect(
      shouldApplyMatchesResponse({
        requestSeq: 2,
        latestSeq: 2,
        requestedTournamentId: "tourney-b",
        activeTournamentId: "tourney-b",
        aborted: false,
      }),
    ).toBe(true);

    // Slower Tournament A resolves after Tournament B started
    expect(
      shouldApplyMatchesResponse({
        requestSeq: 1,
        latestSeq: 2,
        requestedTournamentId: "tourney-a",
        activeTournamentId: "tourney-b",
        aborted: false,
      }),
    ).toBe(false);

    // Aborted signal must never apply
    expect(
      shouldApplyMatchesResponse({
        requestSeq: 2,
        latestSeq: 2,
        requestedTournamentId: "tourney-b",
        activeTournamentId: "tourney-b",
        aborted: true,
      }),
    ).toBe(false);
  });

  it("resets FC26 extraTime, penaltyShootout, and penalty goals when switching matches", () => {
    // First match had FC26 extra time + penalties
    const fc26Penalties = deriveMatchScoreFormState({
      participant1Goals: 2,
      participant2Goals: 2,
      extraTime: true,
      penaltyShootout: true,
      participant1PenaltyGoals: 4,
      participant2PenaltyGoals: 5,
    });
    expect(fc26Penalties).toEqual({
      p1Score: 2,
      p2Score: 2,
      extraTime: true,
      penaltyShootout: true,
      p1Pens: 4,
      p2Pens: 5,
    });

    // Switching to an unplayed match resets all FC26 fields including p1Pens/p2Pens
    expect(deriveMatchScoreFormState(null)).toEqual({
      p1Score: 0,
      p2Score: 0,
      extraTime: false,
      penaltyShootout: false,
      p1Pens: 0,
      p2Pens: 0,
    });

    // Switching to a Tekken/MK1 match resets extraTime/penalties
    expect(
      deriveMatchScoreFormState({ participant1Wins: 2, participant2Wins: 1 }),
    ).toEqual({
      p1Score: 2,
      p2Score: 1,
      extraTime: false,
      penaltyShootout: false,
      p1Pens: 0,
      p2Pens: 0,
    });

    // Switching to a walkover match resets all numeric and boolean fields
    expect(deriveMatchScoreFormState({ walkover: true, reason: "No show" })).toEqual({
      p1Score: 0,
      p2Score: 0,
      extraTime: false,
      penaltyShootout: false,
      p1Pens: 0,
      p2Pens: 0,
    });
  });

  it("builds game-specific scoreData payloads consistently", () => {
    expect(
      buildMatchScorePayload("fc26", {
        p1Score: 2,
        p2Score: 2,
        extraTime: true,
        penaltyShootout: true,
        p1Pens: 5,
        p2Pens: 4,
      }),
    ).toEqual({
      participant1Goals: 2,
      participant2Goals: 2,
      extraTime: true,
      penaltyShootout: true,
      participant1PenaltyGoals: 5,
      participant2PenaltyGoals: 4,
    });

    expect(
      buildMatchScorePayload("tekken7", {
        p1Score: 2,
        p2Score: 1,
        extraTime: true,
        penaltyShootout: true,
        p1Pens: 4,
        p2Pens: 3,
      }),
    ).toEqual({
      participant1Wins: 2,
      participant2Wins: 1,
    });
  });

  it("reads result?.status for disputed and pending states even when match.status is completed or ready", () => {
    const disputedAfterCompletion = {
      id: "m1",
      matchNumber: 1,
      status: "completed",
      stationName: "Stage A",
      scheduledAt: null,
      startedAt: null,
      completedAt: null,
      roundNumber: 1,
      roundName: "Round 1",
      notes: null,
      participants: [],
      result: { status: "disputed", winnerRegistrationId: "r1", scoreData: {}, notes: null },
    };

    const resetPendingMatch = {
      id: "m2",
      matchNumber: 2,
      status: "ready",
      stationName: "Stage B",
      scheduledAt: null,
      startedAt: null,
      completedAt: null,
      roundNumber: 1,
      roundName: "Round 1",
      notes: null,
      participants: [],
      result: { status: "pending", winnerRegistrationId: null, scoreData: {}, notes: "Dispute resolved" },
    };

    const cleanCompleted = {
      id: "m3",
      matchNumber: 3,
      status: "completed",
      stationName: null,
      scheduledAt: null,
      startedAt: null,
      completedAt: null,
      roundNumber: 1,
      roundName: "Round 1",
      notes: null,
      participants: [],
      result: { status: "verified", winnerRegistrationId: "r2", scoreData: {}, notes: null },
    };

    expect(getMatchDisplayStatus(disputedAfterCompletion)).toEqual({
      key: "disputed",
      label: "DISPUTED",
      resultStatus: "disputed",
    });

    expect(getMatchDisplayStatus(resetPendingMatch)).toEqual({
      key: "ready",
      label: "READY",
      resultStatus: "pending",
    });

    const metrics = computeMatchMetrics([disputedAfterCompletion, resetPendingMatch, cleanCompleted]);
    expect(metrics).toEqual({
      total: 3,
      inProgress: 0,
      ready: 1,
      completed: 1,
      scheduled: 0,
      disputed: 1,
      activeStations: 1,
    });

    expect(filterMatchesByStatus([disputedAfterCompletion, resetPendingMatch, cleanCompleted], "disputed").map((m) => m.id)).toEqual(["m1"]);
    expect(filterMatchesByStatus([disputedAfterCompletion, resetPendingMatch, cleanCompleted], "completed").map((m) => m.id)).toEqual(["m3"]);
  });

  it("clears feedback only when opening a new match and preserves feedback on post-mutation refresh", () => {
    expect(shouldClearFeedbackOnMatchOpen(false)).toBe(true);
    expect(shouldClearFeedbackOnMatchOpen(true)).toBe(false);
  });
});

describe("MatchesView API wiring & RBAC contracts (no DOM renderer in @onyx/web)", () => {
  it("uses AbortController, surfaces pending/disputed result?.status, and wires correct-result & resolve-dispute", () => {
    const src = readFileSync(matchesViewPath, "utf-8");
    expect(src).toContain("AbortController");
    expect(src).toContain("shouldApplyMatchesResponse(");
    expect(src).toContain("shouldClearFeedbackOnMatchOpen(");
    expect(src).toContain("deriveMatchScoreFormState(");
    expect(src).toContain("/correct-result");
    expect(src).toContain("/resolve-dispute");
    expect(src).toContain('hasPermission(permCtx, "matches:correct")');
    expect(src).toContain('hasPermission(permCtx, "tournaments:update")');
    expect(src).toContain("m.result?.status");
    expect(src).not.toContain('m.result.status !== "pending"');
    // Feedback banner must render both on page and inside the Match Control modal
    const modalIdx = src.indexOf("6. Match Control Modal / Drawer");
    expect(modalIdx).toBeGreaterThan(-1);
    expect(src.slice(modalIdx)).toContain("renderFeedbackBanner()");
  });
});
