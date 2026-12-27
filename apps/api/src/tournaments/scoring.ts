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

/**
 * Strictly parses a non-negative integer without coercing strings, booleans, or null to 0.
 */
function parseStrictNonNegativeInt(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    return null;
  }
  return value;
}

function validateBestOfWinsScore(
  game: "tekken7" | "mortal_kombat1",
  gameLabel: string,
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  bestOf: number,
): ScoringValidationResult {
  if (bestOf !== 3 && bestOf !== 5) {
    return { valid: false, error: `bestOf must be 3 or 5 for ${gameLabel}.`, normalisedScore: {} };
  }

  const winsNeeded = Math.ceil(bestOf / 2);
  const p1Wins = parseStrictNonNegativeInt(scoreData.participant1Wins);
  const p2Wins = parseStrictNonNegativeInt(scoreData.participant2Wins);

  if (p1Wins === null || p2Wins === null) {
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
      game,
      bestOf,
      participant1Wins: p1Wins,
      participant2Wins: p2Wins,
      participant1RegistrationId: participant1RegId,
      participant2RegistrationId: participant2RegId,
    },
  };
}

// ── Tekken 7 ─────────────────────────────────────────────────────────

export function validateTekken7Score(
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  bestOf: number = 3,
): ScoringValidationResult {
  return validateBestOfWinsScore(
    "tekken7",
    "Tekken 7",
    scoreData,
    participant1RegId,
    participant2RegId,
    bestOf,
  );
}

// ── Mortal Kombat 1 ──────────────────────────────────────────────────

export function validateMortalKombat1Score(
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  bestOf: number = 3,
): ScoringValidationResult {
  return validateBestOfWinsScore(
    "mortal_kombat1",
    "Mortal Kombat 1",
    scoreData,
    participant1RegId,
    participant2RegId,
    bestOf,
  );
}

// ── EA SPORTS FC 26 ──────────────────────────────────────────────────

export function validateFC26Score(
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  isKnockout: boolean = true,
): ScoringValidationResult {
  const p1Goals = parseStrictNonNegativeInt(scoreData.participant1Goals);
  const p2Goals = parseStrictNonNegativeInt(scoreData.participant2Goals);

  if (p1Goals === null || p2Goals === null) {
    return { valid: false, error: "Goals must be non-negative integers.", normalisedScore: {} };
  }

  if (scoreData.extraTime !== undefined && typeof scoreData.extraTime !== "boolean") {
    return { valid: false, error: "extraTime must be a boolean.", normalisedScore: {} };
  }

  if (scoreData.penaltyShootout !== undefined && typeof scoreData.penaltyShootout !== "boolean") {
    return { valid: false, error: "penaltyShootout must be a boolean.", normalisedScore: {} };
  }

  const extraTime = scoreData.extraTime === true;
  const penaltyShootout = scoreData.penaltyShootout === true;

  // If there's a penalty shootout, extra time must also be true
  if (penaltyShootout && !extraTime) {
    return {
      valid: false,
      error: "Penalty shootout cannot occur without extra time.",
      normalisedScore: {},
    };
  }

  if (penaltyShootout && p1Goals !== p2Goals) {
    return {
      valid: false,
      error: "Penalty shootout can only occur when goals are tied.",
      normalisedScore: {},
    };
  }

  let winnerId: string | undefined;
  let p1Pens: number | undefined;
  let p2Pens: number | undefined;

  if (p1Goals !== p2Goals) {
    // Clear winner from regulation/extra time goals
    winnerId = p1Goals > p2Goals ? participant1RegId : participant2RegId;
  } else if (penaltyShootout) {
    // Goals are tied in regulation+ET, resolve via penalties
    const parsedP1Pens = parseStrictNonNegativeInt(scoreData.participant1PenaltyGoals);
    const parsedP2Pens = parseStrictNonNegativeInt(scoreData.participant2PenaltyGoals);

    if (parsedP1Pens === null || parsedP2Pens === null) {
      return { valid: false, error: "Penalty goals must be non-negative integers.", normalisedScore: {} };
    }

    if (parsedP1Pens === parsedP2Pens) {
      return {
        valid: false,
        error: "Penalty shootout must produce a winner (penalties cannot be tied).",
        normalisedScore: {},
      };
    }

    p1Pens = parsedP1Pens;
    p2Pens = parsedP2Pens;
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
      participant1PenaltyGoals: penaltyShootout ? p1Pens : undefined,
      participant2PenaltyGoals: penaltyShootout ? p2Pens : undefined,
      participant1RegistrationId: participant1RegId,
      participant2RegistrationId: participant2RegId,
    },
  };
}

// ── Tactical Shooters (Rounds) & Points-Based Games ─────────────────

function validateRoundsScore(
  game: "valorant" | "cs2" | "r6_siege",
  label: string,
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  isKnockout: boolean = true,
): ScoringValidationResult {
  const p1Rounds = parseStrictNonNegativeInt(
    scoreData.participant1Rounds ?? scoreData.participant1Wins,
  );
  const p2Rounds = parseStrictNonNegativeInt(
    scoreData.participant2Rounds ?? scoreData.participant2Wins,
  );

  if (p1Rounds === null || p2Rounds === null) {
    return {
      valid: false,
      error: `${label} rounds must be non-negative integers.`,
      normalisedScore: {},
    };
  }

  if (isKnockout && p1Rounds === p2Rounds) {
    return {
      valid: false,
      error: `${label} knockout matches cannot end in a tie.`,
      normalisedScore: {},
    };
  }

  const winnerId =
    p1Rounds === p2Rounds
      ? undefined
      : p1Rounds > p2Rounds
        ? participant1RegId
        : participant2RegId;

  return {
    valid: true,
    winnerId,
    normalisedScore: {
      game,
      participant1Rounds: p1Rounds,
      participant2Rounds: p2Rounds,
      participant1Wins: p1Rounds,
      participant2Wins: p2Rounds,
      participant1RegistrationId: participant1RegId,
      participant2RegistrationId: participant2RegId,
    },
  };
}

function validatePointsScore(
  game: "bgmi" | "f1_25",
  label: string,
  scoreData: Record<string, unknown>,
  participant1RegId: string,
  participant2RegId: string,
  isKnockout: boolean = true,
): ScoringValidationResult {
  const p1Points = parseStrictNonNegativeInt(
    scoreData.participant1Points ?? scoreData.participant1Wins,
  );
  const p2Points = parseStrictNonNegativeInt(
    scoreData.participant2Points ?? scoreData.participant2Wins,
  );

  if (p1Points === null || p2Points === null) {
    return {
      valid: false,
      error: `${label} points must be non-negative integers.`,
      normalisedScore: {},
    };
  }

  if (isKnockout && p1Points === p2Points) {
    return {
      valid: false,
      error: `${label} knockout matches cannot end in a tie.`,
      normalisedScore: {},
    };
  }

  const winnerId =
    p1Points === p2Points
      ? undefined
      : p1Points > p2Points
        ? participant1RegId
        : participant2RegId;

  return {
    valid: true,
    winnerId,
    normalisedScore: {
      game,
      participant1Points: p1Points,
      participant2Points: p2Points,
      participant1Wins: p1Points,
      participant2Wins: p2Points,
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
    case "valorant":
      return validateRoundsScore("valorant", "VALORANT", scoreData, participant1RegId, participant2RegId, isKnockout);
    case "cs2":
      return validateRoundsScore("cs2", "Counter-Strike 2", scoreData, participant1RegId, participant2RegId, isKnockout);
    case "r6_siege":
      return validateRoundsScore("r6_siege", "Rainbow Six Siege", scoreData, participant1RegId, participant2RegId, isKnockout);
    case "bgmi":
      return validatePointsScore("bgmi", "BGMI", scoreData, participant1RegId, participant2RegId, isKnockout);
    case "f1_25":
      return validatePointsScore("f1_25", "F1 25", scoreData, participant1RegId, participant2RegId, isKnockout);
    default:
      return { valid: false, error: `Unsupported game: ${game}`, normalisedScore: {} };
  }
}
