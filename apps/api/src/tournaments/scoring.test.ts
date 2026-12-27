import { describe, expect, it } from "vitest";
import {
  validateTekken7Score,
  validateMortalKombat1Score,
  validateFC26Score,
  validateGameScore,
} from "./scoring.js";

describe("Day 2 Game Scoring Validation", () => {
  const p1 = "11111111-1111-4111-8111-111111111111";
  const p2 = "22222222-2222-4222-8222-222222222222";

  describe("Tekken 7 scoring", () => {
    it("validates standard best-of-3 set win", () => {
      const res = validateTekken7Score(
        { participant1Wins: 2, participant2Wins: 1 },
        p1,
        p2,
        3
      );
      expect(res.valid).toBe(true);
      expect(res.winnerId).toBe(p1);
      expect(res.normalisedScore).toMatchObject({
        game: "tekken7",
        bestOf: 3,
        participant1Wins: 2,
        participant2Wins: 1,
      });
    });

    it("validates best-of-5 set win for participant 2", () => {
      const res = validateTekken7Score(
        { participant1Wins: 1, participant2Wins: 3 },
        p1,
        p2,
        5
      );
      expect(res.valid).toBe(true);
      expect(res.winnerId).toBe(p2);
    });

    it("rejects invalid win counts where nobody reached target", () => {
      const res = validateTekken7Score(
        { participant1Wins: 1, participant2Wins: 1 },
        p1,
        p2,
        3
      );
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Exactly one player must have 2 wins");
    });

    it("rejects impossible score where games exceed bestOf", () => {
      const res = validateTekken7Score(
        { participant1Wins: 2, participant2Wins: 2 },
        p1,
        p2,
        3
      );
      expect(res.valid).toBe(false);
    });

    it("rejects non-integer or negative win numbers", () => {
      const res = validateTekken7Score(
        { participant1Wins: -1, participant2Wins: 2 },
        p1,
        p2,
        3
      );
      expect(res.valid).toBe(false);
    });

    it("rejects empty strings, whitespace, null, booleans, NaN, and floats instead of coercing to 0 or 1", () => {
      const invalidInputs: unknown[] = ["", " ", null, false, true, Number.NaN, 1.5, undefined, []];
      for (const bad of invalidInputs) {
        const res1 = validateTekken7Score(
          { participant1Wins: bad, participant2Wins: 2 },
          p1,
          p2,
          3,
        );
        expect(res1.valid).toBe(false);

        const res2 = validateTekken7Score(
          { participant1Wins: 2, participant2Wins: bad },
          p1,
          p2,
          3,
        );
        expect(res2.valid).toBe(false);
      }
    });
  });

  describe("Mortal Kombat 1 scoring", () => {
    it("validates clean 2-0 best of 3 victory", () => {
      const res = validateMortalKombat1Score(
        { participant1Wins: 0, participant2Wins: 2 },
        p1,
        p2,
        3
      );
      expect(res.valid).toBe(true);
      expect(res.winnerId).toBe(p2);
    });

    it("validates 3-2 best of 5 victory", () => {
      const res = validateMortalKombat1Score(
        { participant1Wins: 3, participant2Wins: 2 },
        p1,
        p2,
        5
      );
      expect(res.valid).toBe(true);
      expect(res.winnerId).toBe(p1);
    });

    it("rejects coerced/non-integer values in MK1", () => {
      for (const bad of ["", " ", null, false, Number.NaN, 1.2]) {
        const res = validateMortalKombat1Score(
          { participant1Wins: bad, participant2Wins: 2 },
          p1,
          p2,
          3,
        );
        expect(res.valid).toBe(false);
      }
    });
  });

  describe("EA SPORTS FC 26 scoring", () => {
    it("validates standard 90 min regulation match with decisive winner", () => {
      const res = validateFC26Score(
        { participant1Goals: 3, participant2Goals: 1 },
        p1,
        p2,
        true
      );
      expect(res.valid).toBe(true);
      expect(res.winnerId).toBe(p1);
      expect(res.normalisedScore.extraTime).toBe(false);
    });

    it("rejects regulation draw in knockout / single-elimination", () => {
      const res = validateFC26Score(
        { participant1Goals: 2, participant2Goals: 2 },
        p1,
        p2,
        true
      );
      expect(res.valid).toBe(false);
      expect(res.error).toContain("cannot end in a draw");
    });

    it("allows regulation draw in round-robin format", () => {
      const res = validateFC26Score(
        { participant1Goals: 1, participant2Goals: 1 },
        p1,
        p2,
        false
      );
      expect(res.valid).toBe(true);
      expect(res.winnerId).toBeUndefined();
    });

    it("validates penalty shootout resolution after tied match", () => {
      const res = validateFC26Score(
        {
          participant1Goals: 2,
          participant2Goals: 2,
          extraTime: true,
          penaltyShootout: true,
          participant1PenaltyGoals: 4,
          participant2PenaltyGoals: 5,
        },
        p1,
        p2,
        true
      );
      expect(res.valid).toBe(true);
      expect(res.winnerId).toBe(p2);
      expect(res.normalisedScore.penaltyShootout).toBe(true);
    });

    it("rejects tied penalty shootout", () => {
      const res = validateFC26Score(
        {
          participant1Goals: 2,
          participant2Goals: 2,
          extraTime: true,
          penaltyShootout: true,
          participant1PenaltyGoals: 4,
          participant2PenaltyGoals: 4,
        },
        p1,
        p2,
        true
      );
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Penalty shootout must produce a winner");
    });

    it("rejects coerced/non-integer values for FC 26 regulation and penalty goals", () => {
      const invalidInputs: unknown[] = ["", " ", null, false, true, Number.NaN, 1.5, undefined];
      for (const bad of invalidInputs) {
        const regRes = validateFC26Score(
          { participant1Goals: bad, participant2Goals: 2 },
          p1,
          p2,
          true,
        );
        expect(regRes.valid).toBe(false);

        const penRes = validateFC26Score(
          {
            participant1Goals: 1,
            participant2Goals: 1,
            extraTime: true,
            penaltyShootout: true,
            participant1PenaltyGoals: bad,
            participant2PenaltyGoals: 3,
          },
          p1,
          p2,
          true,
        );
        expect(penRes.valid).toBe(false);
      }
    });
  });

  describe("Dispatcher validateGameScore", () => {
    it("dispatches tekken7 correctly", () => {
      const res = validateGameScore(
        "tekken7",
        { participant1Wins: 2, participant2Wins: 0 },
        p1,
        p2,
        { bestOf: 3 },
        true
      );
      expect(res.valid).toBe(true);
      expect(res.winnerId).toBe(p1);
    });

    it("rejects unsupported game", () => {
      const res = validateGameScore(
        "chess",
        {},
        p1,
        p2,
        {},
        true
      );
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Unsupported game");
    });
  });
});
