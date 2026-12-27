/**
 * Winner progression engine.
 *
 * After a match result is verified:
 * - For single-elimination: advances the winner to the next match.
 * - For round-robin: updates standings (no bracket advancement needed).
 * - Checks if the tournament is complete.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import type { PostgresJsTransaction } from "drizzle-orm/postgres-js";
import {
  matches,
  matchParticipants,
  matchResults,
  tournaments,
} from "@onyx/db";

/**
 * After a match is verified in a single-elimination tournament,
 * advance the winner to the next match in the bracket.
 */
export async function advanceSingleEliminationWinner(
  tx: PostgresJsTransaction<any, any>,
  matchId: string,
  winnerRegistrationId: string,
): Promise<{ advanced: boolean; nextMatchId: string | null; tournamentComplete: boolean }> {
  // Get the current match with its next-match link
  const [match] = await tx
    .select()
    .from(matches)
    .where(eq(matches.id, matchId))
    .limit(1);

  if (!match) {
    throw new Error("Match not found.");
  }

  // Update match status to completed
  await tx
    .update(matches)
    .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
    .where(eq(matches.id, matchId));

  // Mark the winner in match_participants
  await tx
    .update(matchParticipants)
    .set({ isWinner: true })
    .where(
      and(
        eq(matchParticipants.matchId, matchId),
        eq(matchParticipants.registrationId, winnerRegistrationId),
      ),
    );

  // Mark the loser
  const participants = await tx
    .select()
    .from(matchParticipants)
    .where(eq(matchParticipants.matchId, matchId));

  for (const p of participants) {
    if (p.registrationId && p.registrationId !== winnerRegistrationId) {
      await tx
        .update(matchParticipants)
        .set({ isWinner: false })
        .where(eq(matchParticipants.id, p.id));
    }
  }

  let advanced = false;
  const nextMatchId = match.nextMatchId;

  // Advance to next match if there is one (not the final)
  if (nextMatchId && match.nextMatchSlot) {
    // Check if the winner is already placed in the next match
    const [existing] = await tx
      .select({ id: matchParticipants.id })
      .from(matchParticipants)
      .where(
        and(
          eq(matchParticipants.matchId, nextMatchId),
          eq(matchParticipants.slot, match.nextMatchSlot),
        ),
      )
      .limit(1);

    if (!existing) {
      await tx.insert(matchParticipants).values({
        matchId: nextMatchId,
        registrationId: winnerRegistrationId,
        slot: match.nextMatchSlot,
      });
      advanced = true;
    }

    // Check if the next match now has both participants → mark as "ready"
    const nextMatchParticipants = await tx
      .select()
      .from(matchParticipants)
      .where(eq(matchParticipants.matchId, nextMatchId));

    const filledSlots = nextMatchParticipants.filter((p) => p.registrationId !== null);
    if (filledSlots.length === 2) {
      await tx
        .update(matches)
        .set({ status: "ready", updatedAt: new Date() })
        .where(eq(matches.id, nextMatchId));
    }
  }

  // Check if tournament is complete (all matches in final round are completed)
  const tournamentComplete = await checkTournamentComplete(tx, match.tournamentId);

  if (tournamentComplete) {
    await tx
      .update(tournaments)
      .set({ status: "completed", updatedAt: new Date() })
      .where(eq(tournaments.id, match.tournamentId));
  }

  return { advanced, nextMatchId, tournamentComplete };
}

/**
 * Helper to place a registration into a downstream match slot idempotently
 * and mark the match "ready" when both slots are occupied (or auto-advance on LB bye_slot).
 */
async function placeParticipantInMatch(
  tx: PostgresJsTransaction<any, any>,
  targetMatchId: string,
  slot: number,
  registrationId: string,
): Promise<{ placed: boolean; autoAdvancedFromMatchId?: string }> {
  const [existing] = await tx
    .select({ id: matchParticipants.id })
    .from(matchParticipants)
    .where(
      and(
        eq(matchParticipants.matchId, targetMatchId),
        eq(matchParticipants.slot, slot),
      ),
    )
    .limit(1);

  let placed = false;
  if (!existing) {
    await tx.insert(matchParticipants).values({
      matchId: targetMatchId,
      registrationId,
      slot,
    });
    placed = true;
  }

  const [targetMatch] = await tx
    .select()
    .from(matches)
    .where(eq(matches.id, targetMatchId))
    .limit(1);

  if (!targetMatch) {
    return { placed };
  }

  // If this LB R1 match had a bye on the opposite slot, auto-advance this entrant immediately
  if (
    targetMatch.bracketType === "losers" &&
    typeof targetMatch.notes === "string" &&
    targetMatch.notes.startsWith("bye_slot:") &&
    targetMatch.status !== "completed" &&
    targetMatch.status !== "bye"
  ) {
    const byeSlot = Number(targetMatch.notes.split(":")[1]);
    if (byeSlot !== slot) {
      await tx
        .update(matches)
        .set({ status: "bye", completedAt: new Date(), updatedAt: new Date() })
        .where(eq(matches.id, targetMatchId));
      await tx
        .update(matchParticipants)
        .set({ isWinner: true })
        .where(
          and(
            eq(matchParticipants.matchId, targetMatchId),
            eq(matchParticipants.registrationId, registrationId),
          ),
        );
      if (targetMatch.nextMatchId && targetMatch.nextMatchSlot) {
        await placeParticipantInMatch(
          tx,
          targetMatch.nextMatchId,
          targetMatch.nextMatchSlot,
          registrationId,
        );
      }
      return { placed, autoAdvancedFromMatchId: targetMatchId };
    }
  }

  const targetParticipants = await tx
    .select()
    .from(matchParticipants)
    .where(eq(matchParticipants.matchId, targetMatchId));

  const filledSlots = targetParticipants.filter((p) => p.registrationId !== null);
  if (filledSlots.length === 2 && targetMatch.status === "scheduled") {
    await tx
      .update(matches)
      .set({ status: "ready", updatedAt: new Date() })
      .where(eq(matches.id, targetMatchId));
  }

  return { placed };
}

/**
 * After a match is verified in a double-elimination tournament:
 * - Advance winner to nextMatchId/nextMatchSlot
 * - Drop loser to loserNextMatchId/loserNextMatchSlot (if winners bracket match)
 * - Auto-advance through LB bye_slot markers so non-power-of-two brackets never stall
 * - Complete tournament when all non-bye/cancelled matches (including Grand Final) finish
 */
export async function advanceDoubleEliminationResult(
  tx: PostgresJsTransaction<any, any>,
  matchId: string,
  winnerRegistrationId: string,
): Promise<{
  advanced: boolean;
  nextMatchId: string | null;
  loserDroppedToMatchId: string | null;
  tournamentComplete: boolean;
}> {
  const [match] = await tx
    .select()
    .from(matches)
    .where(eq(matches.id, matchId))
    .limit(1);

  if (!match) {
    throw new Error("Match not found.");
  }

  await tx
    .update(matches)
    .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
    .where(eq(matches.id, matchId));

  const participants = await tx
    .select()
    .from(matchParticipants)
    .where(eq(matchParticipants.matchId, matchId));

  let loserRegistrationId: string | null = null;
  for (const p of participants) {
    if (!p.registrationId) continue;
    const isWin = p.registrationId === winnerRegistrationId;
    if (!isWin) {
      loserRegistrationId = p.registrationId;
    }
    await tx
      .update(matchParticipants)
      .set({ isWinner: isWin })
      .where(eq(matchParticipants.id, p.id));
  }

  let advanced = false;
  if (match.nextMatchId && match.nextMatchSlot) {
    const res = await placeParticipantInMatch(
      tx,
      match.nextMatchId,
      match.nextMatchSlot,
      winnerRegistrationId,
    );
    advanced = res.placed;
  }

  let loserDroppedToMatchId: string | null = null;
  if (loserRegistrationId && match.loserNextMatchId && match.loserNextMatchSlot) {
    await placeParticipantInMatch(
      tx,
      match.loserNextMatchId,
      match.loserNextMatchSlot,
      loserRegistrationId,
    );
    loserDroppedToMatchId = match.loserNextMatchId;
  }

  const tournamentComplete = await checkTournamentComplete(tx, match.tournamentId);
  if (tournamentComplete) {
    await tx
      .update(tournaments)
      .set({ status: "completed", updatedAt: new Date() })
      .where(eq(tournaments.id, match.tournamentId));
  }

  return {
    advanced,
    nextMatchId: match.nextMatchId,
    loserDroppedToMatchId,
    tournamentComplete,
  };
}

/**
 * Sync downstream slots when an admin corrects a previously verified SE/DE match result.
 * Blocks correction with an explicit error if either downstream match has already completed.
 */
export async function syncDownstreamOnResultCorrection(
  tx: PostgresJsTransaction<any, any>,
  matchId: string,
  newWinnerRegistrationId: string,
): Promise<{ synced: boolean; error?: string }> {
  const [match] = await tx
    .select()
    .from(matches)
    .where(eq(matches.id, matchId))
    .limit(1);

  if (!match) return { synced: false };

  const participants = await tx
    .select()
    .from(matchParticipants)
    .where(eq(matchParticipants.matchId, matchId));

  const newLoserRegId =
    participants.find((p) => p.registrationId && p.registrationId !== newWinnerRegistrationId)
      ?.registrationId ?? null;

  // Check downstream matches aren't already completed
  for (const downstreamId of [match.nextMatchId, match.loserNextMatchId]) {
    if (!downstreamId) continue;
    const [down] = await tx
      .select({ status: matches.status })
      .from(matches)
      .where(eq(matches.id, downstreamId))
      .limit(1);
    if (down && down.status === "completed") {
      return {
        synced: false,
        error: "Cannot change winner because a downstream bracket match has already completed.",
      };
    }
  }

  // Flip isWinner flags on the corrected match
  for (const p of participants) {
    if (!p.registrationId) continue;
    await tx
      .update(matchParticipants)
      .set({ isWinner: p.registrationId === newWinnerRegistrationId })
      .where(eq(matchParticipants.id, p.id));
  }

  // Replace downstream winner slot
  if (match.nextMatchId && match.nextMatchSlot) {
    await tx
      .update(matchParticipants)
      .set({ registrationId: newWinnerRegistrationId })
      .where(
        and(
          eq(matchParticipants.matchId, match.nextMatchId),
          eq(matchParticipants.slot, match.nextMatchSlot),
        ),
      );
  }

  // Replace downstream loser slot (DE)
  if (newLoserRegId && match.loserNextMatchId && match.loserNextMatchSlot) {
    await tx
      .update(matchParticipants)
      .set({ registrationId: newLoserRegId })
      .where(
        and(
          eq(matchParticipants.matchId, match.loserNextMatchId),
          eq(matchParticipants.slot, match.loserNextMatchSlot),
        ),
      );
  }

  return { synced: true };
}

/**
 * Check whether all non-bye matches in a tournament are completed.
 */
async function checkTournamentComplete(
  tx: PostgresJsTransaction<any, any>,
  tournamentId: string,
): Promise<boolean> {
  const incompleteMatches = await tx
    .select({ id: matches.id })
    .from(matches)
    .where(
      and(
        eq(matches.tournamentId, tournamentId),
        sql`${matches.status} NOT IN ('completed', 'bye', 'cancelled')`,
      ),
    )
    .limit(1);

  return incompleteMatches.length === 0;
}

/**
 * Compute round-robin standings for a tournament.
 * Recalculated from verified match results, never from client-submitted totals.
 */
export async function computeRoundRobinStandings(
  tx: PostgresJsTransaction<any, any>,
  tournamentId: string,
): Promise<StandingEntry[]> {
  // Fetch all verified results
  const verifiedResults = await tx
    .select({
      matchId: matchResults.matchId,
      winnerRegistrationId: matchResults.winnerRegistrationId,
      scoreData: matchResults.scoreData,
    })
    .from(matchResults)
    .innerJoin(matches, eq(matchResults.matchId, matches.id))
    .where(
      and(
        eq(matches.tournamentId, tournamentId),
        inArray(matchResults.status, ["verified", "corrected"]),
        sql`${matches.status} != 'bye'`,
      ),
    );

  // Fetch all match participants for those matches
  const allParticipants = await tx
    .select({
      matchId: matchParticipants.matchId,
      registrationId: matchParticipants.registrationId,
    })
    .from(matchParticipants)
    .innerJoin(matches, eq(matchParticipants.matchId, matches.id))
    .where(
      and(
        eq(matches.tournamentId, tournamentId),
        sql`${matches.status} NOT IN ('bye', 'cancelled')`,
      ),
    );

  // Build standings map
  const standings = new Map<string, StandingEntry>();

  // Group participants by match
  const participantsByMatch = new Map<string, string[]>();
  for (const p of allParticipants) {
    if (!p.registrationId) continue;
    const list = participantsByMatch.get(p.matchId) || [];
    list.push(p.registrationId);
    participantsByMatch.set(p.matchId, list);
  }

  // Initialize standings for all participants
  for (const pList of participantsByMatch.values()) {
    for (const regId of pList) {
      if (!standings.has(regId)) {
        standings.set(regId, {
          registrationId: regId,
          played: 0,
          wins: 0,
          losses: 0,
          draws: 0,
          points: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          goalDifference: 0,
        });
      }
    }
  }

  // Process each verified result
  for (const result of verifiedResults) {
    const matchParts = participantsByMatch.get(result.matchId);
    if (!matchParts || matchParts.length !== 2) continue;

    const [reg1, reg2] = matchParts;
    const entry1 = standings.get(reg1);
    const entry2 = standings.get(reg2);
    if (!entry1 || !entry2) continue;

    entry1.played++;
    entry2.played++;

    if (result.winnerRegistrationId) {
      if (result.winnerRegistrationId === reg1) {
        entry1.wins++;
        entry1.points += 3;
        entry2.losses++;
      } else {
        entry2.wins++;
        entry2.points += 3;
        entry1.losses++;
      }
    } else {
      // Draw (possible in round-robin FC 26)
      entry1.draws++;
      entry2.draws++;
      entry1.points += 1;
      entry2.points += 1;
    }

    // Extract goals if available (for FC 26)
    const scoreData = result.scoreData as Record<string, unknown>;
    if (scoreData.game === "fc26") {
      const g1 = Number(scoreData.participant1Goals) || 0;
      const g2 = Number(scoreData.participant2Goals) || 0;

      // Determine which participant is which based on scoreData IDs
      if (scoreData.participant1RegistrationId === reg1) {
        entry1.goalsFor += g1;
        entry1.goalsAgainst += g2;
        entry2.goalsFor += g2;
        entry2.goalsAgainst += g1;
      } else {
        entry1.goalsFor += g2;
        entry1.goalsAgainst += g1;
        entry2.goalsFor += g1;
        entry2.goalsAgainst += g2;
      }
    }
  }

  // Calculate goal difference
  for (const entry of standings.values()) {
    entry.goalDifference = entry.goalsFor - entry.goalsAgainst;
  }

  // Sort standings: points (desc), goal difference (desc), goals for (desc), wins (desc)
  const sorted = [...standings.values()].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return b.wins - a.wins;
  });

  return sorted;
}

export interface StandingEntry {
  registrationId: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
}
