/**
 * Winner progression engine.
 *
 * After a match result is verified:
 * - For single-elimination: advances the winner to the next match.
 * - For round-robin: updates standings (no bracket advancement needed).
 * - Checks if the tournament is complete.
 */
import { and, eq, sql } from "drizzle-orm";
import type { PostgresJsTransaction } from "drizzle-orm/postgres-js";
import {
  matches,
  matchParticipants,
  matchResults,
  tournamentRounds,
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
        eq(matchResults.status, "verified"),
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
