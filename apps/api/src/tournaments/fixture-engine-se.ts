/**
 * Single-elimination fixture generation engine.
 *
 * Generates a complete bracket from confirmed registrations:
 * - Handles non-power-of-two participant counts with byes.
 * - Assigns byes fairly to top-seeded entries.
 * - Creates all rounds and match records in a single transaction.
 * - Links matches via nextMatchId/nextMatchSlot for progression.
 * - Is idempotent: rejects generation if fixtures already exist.
 */
import { and, eq, ne, sql } from "drizzle-orm";
import type { PostgresJsTransaction } from "drizzle-orm/postgres-js";
import {
  matches,
  matchParticipants,
  matchResults,
  tournamentRegistrations,
  tournamentRounds,
  tournaments,
} from "@onyx/db";

export interface FixtureGenerationResult {
  roundsCreated: number;
  matchesCreated: number;
  byeCount: number;
  totalEntries: number;
}

/**
 * Compute the next power of two >= n.
 */
function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/**
 * Compute how many rounds are needed for n entries.
 */
function roundCount(n: number): number {
  return Math.ceil(Math.log2(n));
}

/**
 * Generate a single-elimination bracket inside a transaction.
 *
 * @param tx - The Drizzle transaction handle.
 * @param tournamentId - The tournament to generate fixtures for.
 * @param organisationId - Scoping for tenant isolation.
 * @returns Fixture generation summary.
 */
export async function generateSingleEliminationFixtures(
  tx: PostgresJsTransaction<any, any>,
  tournamentId: string,
  organisationId: string,
): Promise<FixtureGenerationResult> {
  // ── 1. Lock and validate tournament ────────────────────────
  await tx.execute(
    sql`SELECT id FROM tournaments WHERE id = ${tournamentId} AND organisation_id = ${organisationId} FOR UPDATE`,
  );

  const [tournament] = await tx
    .select()
    .from(tournaments)
    .where(
      and(
        eq(tournaments.id, tournamentId),
        eq(tournaments.organisationId, organisationId),
      ),
    )
    .limit(1);

  if (!tournament) {
    throw new Error("Tournament not found in this organisation.");
  }

  if (tournament.format !== "single_elimination") {
    throw new Error("This tournament is not single-elimination format.");
  }

  // Only allow fixture generation when status is 'ready' or 'registration_closed'
  if (tournament.status !== "ready" && tournament.status !== "registration_closed") {
    throw new Error(
      `Fixtures can only be generated when tournament status is 'ready' or 'registration_closed'. Current status: ${tournament.status}`,
    );
  }

  // ── 2. Check for existing fixtures ─────────────────────────
  const existingRounds = await tx
    .select({ id: tournamentRounds.id })
    .from(tournamentRounds)
    .where(eq(tournamentRounds.tournamentId, tournamentId))
    .limit(1);

  if (existingRounds.length > 0) {
    throw new Error(
      "Fixtures already exist for this tournament. Cannot regenerate fixtures after they have been created.",
    );
  }

  // ── 3. Fetch confirmed registrations ───────────────────────
  const confirmedRegs = await tx
    .select()
    .from(tournamentRegistrations)
    .where(
      and(
        eq(tournamentRegistrations.tournamentId, tournamentId),
        eq(tournamentRegistrations.status, "confirmed"),
      ),
    );

  if (confirmedRegs.length < 2) {
    throw new Error(
      `At least 2 confirmed registrations are required. Found: ${confirmedRegs.length}`,
    );
  }

  // ── 4. Seed entries (order by registration time for determinism) ──
  const entries = [...confirmedRegs].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const n = entries.length;
  const bracketSize = nextPowerOfTwo(n);
  const totalRounds = roundCount(bracketSize);
  const byeCount = bracketSize - n;

  // ── 5. Create round records ────────────────────────────────
  const roundRecords: { id: string; roundNumber: number }[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    let roundName: string;
    if (r === totalRounds) roundName = "Final";
    else if (r === totalRounds - 1 && totalRounds > 1) roundName = "Semi-Final";
    else if (r === totalRounds - 2 && totalRounds > 2) roundName = "Quarter-Final";
    else roundName = `Round ${r}`;

    const [round] = await tx
      .insert(tournamentRounds)
      .values({
        tournamentId,
        roundNumber: r,
        name: roundName,
        bracketVersion: 1,
      })
      .returning({ id: tournamentRounds.id, roundNumber: tournamentRounds.roundNumber });

    roundRecords.push(round);
  }

  // ── 6. Build bracket structure ─────────────────────────────
  // We build matches from the final working backwards so we can
  // link nextMatchId. Then we assign entries to the first round.

  type MatchRecord = {
    id: string;
    matchNumber: number;
    roundNumber: number;
    roundId: string;
    nextMatchId: string | null;
    nextMatchSlot: number | null;
  };

  const allMatches: MatchRecord[] = [];
  const matchesByRound: Map<number, MatchRecord[]> = new Map();

  // Total matches in bracket = bracketSize - 1
  let matchCounter = 0;

  // Generate matches round by round from final to first
  for (let r = totalRounds; r >= 1; r--) {
    const matchesInRound = bracketSize / Math.pow(2, r);
    const roundRecord = roundRecords.find((rr) => rr.roundNumber === r)!;
    const roundMatches: MatchRecord[] = [];

    for (let m = 0; m < matchesInRound; m++) {
      matchCounter++;

      // Find next match (the match in the next round this feeds into)
      let nextMatchId: string | null = null;
      let nextMatchSlot: number | null = null;

      if (r < totalRounds) {
        const nextRoundMatches = matchesByRound.get(r + 1)!;
        const nextMatchIndex = Math.floor(m / 2);
        nextMatchId = nextRoundMatches[nextMatchIndex].id;
        nextMatchSlot = (m % 2) + 1; // slot 1 or 2
      }

      const [match] = await tx
        .insert(matches)
        .values({
          tournamentId,
          organisationId,
          roundId: roundRecord.id,
          matchNumber: matchCounter,
          status: "scheduled",
          nextMatchId,
          nextMatchSlot,
        })
        .returning({
          id: matches.id,
          matchNumber: matches.matchNumber,
        });

      // Create a pending result record for each match
      await tx.insert(matchResults).values({
        matchId: match.id,
        status: "pending",
      });

      const record: MatchRecord = {
        id: match.id,
        matchNumber: match.matchNumber,
        roundNumber: r,
        roundId: roundRecord.id,
        nextMatchId,
        nextMatchSlot,
      };

      roundMatches.push(record);
      allMatches.push(record);
    }

    matchesByRound.set(r, roundMatches);
  }

  // ── 7. Assign entries to first-round matches ───────────────
  // Byes go to the top seeds (earliest registrations) so they
  // auto-advance to round 2.
  const firstRoundMatches = matchesByRound.get(1)!;
  const firstRoundSlots = firstRoundMatches.length * 2; // = bracketSize

  // Build the seeding order: byes at the bottom of the bracket
  // Entries 0..n-1 are real; slots n..bracketSize-1 are byes
  const bracketSlots: (typeof entries[0] | null)[] = [];
  for (let i = 0; i < bracketSize; i++) {
    bracketSlots.push(i < n ? entries[i] : null);
  }

  // Place entries into first-round matches
  let byesProcessed = 0;
  for (let m = 0; m < firstRoundMatches.length; m++) {
    const match = firstRoundMatches[m];
    const slot1Entry = bracketSlots[m * 2];
    const slot2Entry = bracketSlots[m * 2 + 1];

    // Insert slot 1 participant
    if (slot1Entry) {
      await tx.insert(matchParticipants).values({
        matchId: match.id,
        registrationId: slot1Entry.id,
        seed: m * 2 + 1,
        slot: 1,
      });
    }

    // Insert slot 2 participant
    if (slot2Entry) {
      await tx.insert(matchParticipants).values({
        matchId: match.id,
        registrationId: slot2Entry.id,
        seed: m * 2 + 2,
        slot: 2,
      });
    }

    // If one side is a bye, mark it and auto-advance
    if (!slot1Entry || !slot2Entry) {
      byesProcessed++;
      const advancingEntry = slot1Entry || slot2Entry;

      // Mark match as a bye
      await tx
        .update(matches)
        .set({ status: "bye", completedAt: new Date(), updatedAt: new Date() })
        .where(eq(matches.id, match.id));

      // Update the result
      await tx
        .update(matchResults)
        .set({
          winnerRegistrationId: advancingEntry!.id,
          status: "verified",
          verifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(matchResults.matchId, match.id));

      // If there's a winner participant, mark it
      if (advancingEntry) {
        // Set is_winner on the existing participant
        await tx
          .update(matchParticipants)
          .set({ isWinner: true })
          .where(
            and(
              eq(matchParticipants.matchId, match.id),
              eq(matchParticipants.registrationId, advancingEntry.id),
            ),
          );

        // Advance to next match
        if (match.nextMatchId && match.nextMatchSlot) {
          await tx.insert(matchParticipants).values({
            matchId: match.nextMatchId,
            registrationId: advancingEntry.id,
            seed: m * 2 + 1,
            slot: match.nextMatchSlot,
          });
        }
      }
    }
  }

  // ── 8. Update tournament status to in_progress ─────────────
  await tx
    .update(tournaments)
    .set({ status: "in_progress", updatedAt: new Date() })
    .where(eq(tournaments.id, tournamentId));

  return {
    roundsCreated: totalRounds,
    matchesCreated: allMatches.length,
    byeCount: byesProcessed,
    totalEntries: n,
  };
}
