import { describe, expect, it } from "vitest";
import { GAME_CATALOG, SUPPORTED_GAMES, isSupportedGameId } from "@onyx/shared";
import { planDoubleEliminationBracket } from "./fixture-engine-de.js";
import { isSupportedGame } from "./validation.js";
import { validateGameScore } from "./scoring.js";

describe("Phase 1B — Unified 8-game catalog", () => {
  it("supports all 8 canonical games in @onyx/shared and API validation", () => {
    const expected = [
      "tekken7",
      "fc26",
      "mortal_kombat1",
      "valorant",
      "cs2",
      "bgmi",
      "r6_siege",
      "f1_25",
    ] as const;
    expect([...SUPPORTED_GAMES]).toEqual(expected);
    for (const game of expected) {
      expect(isSupportedGameId(game)).toBe(true);
      expect(isSupportedGame(game)).toBe(true);
      expect(GAME_CATALOG[game].heroAsset).toMatch(/^\/assets\/games\/.+-hero\.svg$/);
      expect(GAME_CATALOG[game].label.length).toBeGreaterThan(0);
    }
    expect(isSupportedGame("chess")).toBe(false);
    expect(isSupportedGame("")).toBe(false);
  });
});

describe("Phase 1B — Scoring validation for newly enabled titles", () => {
  const p1 = "11111111-1111-4111-8111-111111111111";
  const p2 = "22222222-2222-4222-8222-222222222222";

  it("validates round-based tactical shooters (valorant, cs2, r6_siege)", () => {
    for (const game of ["valorant", "cs2", "r6_siege"] as const) {
      const ok = validateGameScore(
        game,
        { participant1Rounds: 13, participant2Rounds: 7 },
        p1,
        p2,
        {},
        true,
      );
      expect(ok.valid).toBe(true);
      expect(ok.winnerId).toBe(p1);
      expect(ok.normalisedScore.participant1Wins).toBe(13);
      expect(ok.normalisedScore.participant2Wins).toBe(7);

      const tieKo = validateGameScore(
        game,
        { participant1Rounds: 12, participant2Rounds: 12 },
        p1,
        p2,
        {},
        true,
      );
      expect(tieKo.valid).toBe(false);

      const tieRr = validateGameScore(
        game,
        { participant1Rounds: 12, participant2Rounds: 12 },
        p1,
        p2,
        {},
        false,
      );
      expect(tieRr.valid).toBe(true);
      expect(tieRr.winnerId).toBeUndefined();

      const bad = validateGameScore(
        game,
        { participant1Rounds: "", participant2Rounds: null },
        p1,
        p2,
        {},
        true,
      );
      expect(bad.valid).toBe(false);
    }
  });

  it("validates points-based games (bgmi, f1_25)", () => {
    for (const game of ["bgmi", "f1_25"] as const) {
      const ok = validateGameScore(
        game,
        { participant1Points: 42, participant2Points: 65 },
        p1,
        p2,
        {},
        true,
      );
      expect(ok.valid).toBe(true);
      expect(ok.winnerId).toBe(p2);

      const tieKo = validateGameScore(
        game,
        { participant1Points: 25, participant2Points: 25 },
        p1,
        p2,
        {},
        true,
      );
      expect(tieKo.valid).toBe(false);

      const bad = validateGameScore(
        game,
        { participant1Points: false, participant2Points: 10 },
        p1,
        p2,
        {},
        true,
      );
      expect(bad.valid).toBe(false);
    }
  });
});

describe("Phase 1B — Double-elimination structural planner", () => {
  it("rejects fewer than 2 entrants", () => {
    expect(() => planDoubleEliminationBracket(1)).toThrow(/At least 2/);
  });

  it("plans a 2-entrant bracket (WB Final -> GF slot 1, loser -> GF slot 2)", () => {
    const plan = planDoubleEliminationBracket(2);
    expect(plan.bracketSize).toBe(2);
    expect(plan.wbRounds).toBe(1);
    expect(plan.lbRounds).toBe(0);
    expect(plan.totalMatches).toBe(2);
    expect(plan.winners[0].nextWinner).toBe("gf_1");
    expect(plan.winners[0].nextLoser).toBe("gf_2");
  });

  it.each([
    { entries: 3, bracketSize: 4, wbRounds: 2, lbRounds: 2, totalMatches: 6 },
    { entries: 4, bracketSize: 4, wbRounds: 2, lbRounds: 2, totalMatches: 6 },
    { entries: 5, bracketSize: 8, wbRounds: 3, lbRounds: 4, totalMatches: 14 },
    { entries: 8, bracketSize: 8, wbRounds: 3, lbRounds: 4, totalMatches: 14 },
    { entries: 16, bracketSize: 16, wbRounds: 4, lbRounds: 6, totalMatches: 30 },
  ])(
    "plans valid $entries-entrant DE bracket ($totalMatches matches, full loser drops)",
    ({ entries, bracketSize, wbRounds, lbRounds, totalMatches }) => {
      const plan = planDoubleEliminationBracket(entries);
      expect(plan.bracketSize).toBe(bracketSize);
      expect(plan.wbRounds).toBe(wbRounds);
      expect(plan.lbRounds).toBe(lbRounds);
      expect(plan.totalMatches).toBe(totalMatches);

      const lbKeys = new Set(plan.losers.map((l) => `${l.lbRound}:${l.index}`));
      const wbKeys = new Set(plan.winners.map((w) => `${w.round}:${w.index}`));

      // Every WB match has a valid nextWinner and nextLoser target
      for (const w of plan.winners) {
        if (w.nextWinner !== "gf_1") {
          expect(wbKeys.has(`${w.nextWinner!.round}:${w.nextWinner!.index}`)).toBe(true);
        }
        expect(w.nextLoser).toBeDefined();
        if (w.nextLoser !== "gf_2") {
          expect(lbKeys.has(`${w.nextLoser!.lbRound}:${w.nextLoser!.index}`)).toBe(true);
        }
      }

      // Track every LB slot is filled by exactly one feeder (no collisions or orphans!)
      const filledLbSlots = new Set<string>();
      for (const w of plan.winners) {
        if (w.nextLoser && w.nextLoser !== "gf_2") {
          const slotKey = `${w.nextLoser.lbRound}:${w.nextLoser.index}:${w.nextLoser.slot}`;
          expect(filledLbSlots.has(slotKey)).toBe(false);
          filledLbSlots.add(slotKey);
        }
      }
      for (const l of plan.losers) {
        if (l.nextWinner !== "gf_2") {
          expect(lbKeys.has(`${l.nextWinner.lbRound}:${l.nextWinner.index}`)).toBe(true);
          const slotKey = `${l.nextWinner.lbRound}:${l.nextWinner.index}:${l.nextWinner.slot}`;
          expect(filledLbSlots.has(slotKey)).toBe(false);
          filledLbSlots.add(slotKey);
        }
      }
      // Every LB match has 2 unique feeders -> exact count = losers.length * 2
      expect(filledLbSlots.size).toBe(plan.losers.length * 2);
    },
  );
});
