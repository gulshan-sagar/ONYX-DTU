/**
 * Game-specific scoring validation and result determination.
 *
 * Each supported game has a validator that:
 * 1. Checks that the score payload is structurally valid.
 * 2. Determines the winner based on game rules.
 * 3. Returns a normalised result.
 *
 * Supported games:
 * - tekken7: Best-of-3 or best-of-5 (rounds won per player).
 * - mortal_kombat1: Best-of-3 or best-of-5 (games won per player).
 * - fc26: Goals per side + extra time + penalties. No draws in knockout.
 */

export interface ScoringValidationResult {
  valid: boolean;
  error?: string;
  winnerId?: string; // registration ID of the winner
  normalisedScore: Record<string, unknown>;
}

export interface FightingGameScore {
  participant1Wins: number;
  participant2Wins: number;
}

export interface FC26Score {
  participant1Goals: number;
  participant2Goals: number;
  extraTime?: boolean;
  penaltyShootout?: boolean;
  participant1PenaltyGoals?: number;
  participant2PenaltyGoals?: number;
}

// ── Tekken 7 ─────────────────────────────────────────────────────────

export function validateTekken7Score(
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  bestOf: number = 3,
): ScoringValidationResult {
  if (bestOf !== 3 && bestOf !== 5) {
    return { valid: false, error: "bestOf must be 3 or 5 for Tekken 7.", normalisedScore: {} };
  }

  const winsNeeded = Math.ceil(bestOf / 2);
  const p1Wins = Number(scoreData.participant1Wins);
  const p2Wins = Number(scoreData.participant2Wins);

  if (!Number.isInteger(p1Wins) || !Number.isInteger(p2Wins) || p1Wins < 0 || p2Wins < 0) {
    return { valid: false, error: "Wins must be non-negative integers.", normalisedScore: {} };
  }

  if (p1Wins !== winsNeeded && p2Wins !== winsNeeded) {
    return {
      valid: false,
      error: `Exactly one player must have ${winsNeeded} wins (best of ${bestOf}).`,
      normalisedScore: {},
    };
  }

  if (p1Wins === winsNeeded && p2Wins === winsNeeded) {
    return { valid: false, error: "Both players cannot win the set.", normalisedScore: {} };
  }

  if (p1Wins + p2Wins > bestOf) {
    return { valid: false, error: `Total games cannot exceed ${bestOf}.`, normalisedScore: {} };
  }

  const winnerId = p1Wins === winsNeeded ? participant1RegId : participant2RegId;

  return {
    valid: true,
    winnerId,
    normalisedScore: {
      game: "tekken7",
      bestOf,
      participant1Wins: p1Wins,
      participant2Wins: p2Wins,
      participant1RegistrationId: participant1RegId,
      participant2RegistrationId: participant2RegId,
    },
  };
}

// ── Mortal Kombat 1 ──────────────────────────────────────────────────

export function validateMortalKombat1Score(
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  bestOf: number = 3,
): ScoringValidationResult {
  if (bestOf !== 3 && bestOf !== 5) {
    return { valid: false, error: "bestOf must be 3 or 5 for Mortal Kombat 1.", normalisedScore: {} };
  }

  const winsNeeded = Math.ceil(bestOf / 2);
  const p1Wins = Number(scoreData.participant1Wins);
  const p2Wins = Number(scoreData.participant2Wins);

  if (!Number.isInteger(p1Wins) || !Number.isInteger(p2Wins) || p1Wins < 0 || p2Wins < 0) {
    return { valid: false, error: "Wins must be non-negative integers.", normalisedScore: {} };
  }

  if (p1Wins !== winsNeeded && p2Wins !== winsNeeded) {
    return {
      valid: false,
      error: `Exactly one player must have ${winsNeeded} wins (best of ${bestOf}).`,
      normalisedScore: {},
    };
  }

  if (p1Wins === winsNeeded && p2Wins === winsNeeded) {
    return { valid: false, error: "Both players cannot win the set.", normalisedScore: {} };
  }

  if (p1Wins + p2Wins > bestOf) {
    return { valid: false, error: `Total games cannot exceed ${bestOf}.`, normalisedScore: {} };
  }

  const winnerId = p1Wins === winsNeeded ? participant1RegId : participant2RegId;

  return {
    valid: true,
    winnerId,
    normalisedScore: {
      game: "mortal_kombat1",
      bestOf,
      participant1Wins: p1Wins,
      participant2Wins: p2Wins,
      participant1RegistrationId: participant1RegId,
      participant2RegistrationId: participant2RegId,
    },
  };
}

// ── EA SPORTS FC 26 ──────────────────────────────────────────────────

export function validateFC26Score(
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  isKnockout: boolean = true,
): ScoringValidationResult {
  const p1Goals = Number(scoreData.participant1Goals);
  const p2Goals = Number(scoreData.participant2Goals);

  if (!Number.isInteger(p1Goals) || !Number.isInteger(p2Goals) || p1Goals < 0 || p2Goals < 0) {
    return { valid: false, error: "Goals must be non-negative integers.", normalisedScore: {} };
  }

  const extraTime = Boolean(scoreData.extraTime);
  const penaltyShootout = Boolean(scoreData.penaltyShootout);

  // If there's a penalty shootout, extra time must also be true
  if (penaltyShootout && !extraTime) {
    return {
      valid: false,
      error: "Penalty shootout cannot occur without extra time.",
      normalisedScore: {},
    };
  }

  let winnerId: string | undefined;

  if (p1Goals !== p2Goals) {
    // Clear winner from regulation/extra time goals
    winnerId = p1Goals > p2Goals ? participant1RegId : participant2RegId;
  } else if (penaltyShootout) {
    // Goals are tied in regulation+ET, resolve via penalties
    const p1Pens = Number(scoreData.participant1PenaltyGoals);
    const p2Pens = Number(scoreData.participant2PenaltyGoals);

    if (!Number.isInteger(p1Pens) || !Number.isInteger(p2Pens) || p1Pens < 0 || p2Pens < 0) {
      return { valid: false, error: "Penalty goals must be non-negative integers.", normalisedScore: {} };
    }

    if (p1Pens === p2Pens) {
      return {
        valid: false,
        error: "Penalty shootout must produce a winner (penalties cannot be tied).",
        normalisedScore: {},
      };
    }

    winnerId = p1Pens > p2Pens ? participant1RegId : participant2RegId;
  } else if (isKnockout) {
    // In knockout, a draw is not allowed
    return {
      valid: false,
      error: "FC 26 knockout matches cannot end in a draw. Use extra time and/or penalties.",
      normalisedScore: {},
    };
  }
  // In round-robin, a draw is acceptable (no winnerId)

  return {
    valid: true,
    winnerId,
    normalisedScore: {
      game: "fc26",
      participant1Goals: p1Goals,
      participant2Goals: p2Goals,
      extraTime,
      penaltyShootout,
      participant1PenaltyGoals: penaltyShootout ? Number(scoreData.participant1PenaltyGoals) : undefined,
      participant2PenaltyGoals: penaltyShootout ? Number(scoreData.participant2PenaltyGoals) : undefined,
      participant1RegistrationId: participant1RegId,
      participant2RegistrationId: participant2RegId,
    },
  };
}

// ── Dispatcher ───────────────────────────────────────────────────────

export function validateGameScore(
  game: string,
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  settings: Record<string, unknown> = {},
  isKnockout: boolean = true,
): ScoringValidationResult {
  const bestOf = typeof settings.bestOf === "number" ? settings.bestOf : 3;

  switch (game) {
    case "tekken7":
      return validateTekken7Score(scoreData, participant1RegId, participant2RegId, bestOf);
    case "mortal_kombat1":
      return validateMortalKombat1Score(scoreData, participant1RegId, participant2RegId, bestOf);
    case "fc26":
      return validateFC26Score(scoreData, participant1RegId, participant2RegId, isKnockout);
    default:
      return { valid: false, error: `Unsupported game: ${game}`, normalisedScore: {} };
  }
}
