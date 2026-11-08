/**
 * Round-robin fixture generation engine.
 *
 * Generates a full schedule where every entry plays every other entry exactly once:
 * - Handles odd participant counts with a "bye" entry per round.
 * - Avoids duplicate pairings.
 * - Creates all rounds and match records in a single transaction.
 * - Is idempotent: rejects generation if fixtures already exist.
 *
 * Uses the "circle method" (rotation algorithm) for scheduling.
 */
import { and, eq, sql } from "drizzle-orm";
import type { PostgresJsTransaction } from "drizzle-orm/postgres-js";
import {
  matches,
  matchParticipants,
  matchResults,
  tournamentRegistrations,
  tournamentRounds,
  tournaments,
} from "@onyx/db";

export interface RoundRobinResult {
  roundsCreated: number;
  matchesCreated: number;
  byeMatchesPerRound: number;
  totalEntries: number;
}

/**
 * Generate a round-robin schedule inside a transaction.
 *
 * @param tx - The Drizzle transaction handle.
 * @param tournamentId - The tournament to generate fixtures for.
 * @param organisationId - Scoping for tenant isolation.
 * @returns Fixture generation summary.
 */
export async function generateRoundRobinFixtures(
  tx: PostgresJsTransaction<any, any>,
  tournamentId: string,
  organisationId: string,
): Promise<RoundRobinResult> {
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

  if (tournament.format !== "round_robin") {
    throw new Error("This tournament is not round-robin format.");
  }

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

  // ── 4. Sort entries deterministically ──────────────────────
  const entries = [...confirmedRegs].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const n = entries.length;
  const isOdd = n % 2 !== 0;
  const effectiveN = isOdd ? n + 1 : n; // Add a phantom "bye" entry for odd counts
  const totalRounds = effectiveN - 1;
  const matchesPerRound = effectiveN / 2;

  // ── 5. Circle-method scheduling ────────────────────────────
  // Fix entry 0 at position 0; rotate the rest.
  // Indices 0..n-1 are real entries; index n (if odd) is the bye.
  const indices: number[] = [];
  for (let i = 0; i < effectiveN; i++) indices.push(i);

  let matchCounter = 0;
  let totalByeMatches = 0;

  for (let r = 0; r < totalRounds; r++) {
    const roundNumber = r + 1;

    // Create round record
    const [round] = await tx
      .insert(tournamentRounds)
      .values({
        tournamentId,
        roundNumber,
        name: `Round ${roundNumber}`,
        bracketVersion: 1,
      })
      .returning({ id: tournamentRounds.id });

    // Generate pairings for this round using the current rotation
    for (let m = 0; m < matchesPerRound; m++) {
      const idx1 = indices[m];
      const idx2 = indices[effectiveN - 1 - m];

      // Skip if both are the bye slot (shouldn't happen, but safety)
      if (idx1 >= n && idx2 >= n) continue;

      matchCounter++;
      const isByeMatch = idx1 >= n || idx2 >= n;

      const entry1 = idx1 < n ? entries[idx1] : null;
      const entry2 = idx2 < n ? entries[idx2] : null;

      const [match] = await tx
        .insert(matches)
        .values({
          tournamentId,
          organisationId,
          roundId: round.id,
          matchNumber: matchCounter,
          status: isByeMatch ? "bye" : "scheduled",
          completedAt: isByeMatch ? new Date() : null,
        })
        .returning({ id: matches.id });

      // Insert participants
      if (entry1) {
        await tx.insert(matchParticipants).values({
          matchId: match.id,
          registrationId: entry1.id,
          seed: idx1 + 1,
          slot: 1,
          isWinner: isByeMatch ? true : null,
        });
      }

      if (entry2) {
        await tx.insert(matchParticipants).values({
          matchId: match.id,
          registrationId: entry2.id,
          seed: idx2 + 1,
          slot: 2,
          isWinner: isByeMatch ? true : null,
        });
      }

      // Create result record
      const advancingEntry = isByeMatch ? (entry1 || entry2) : null;
      await tx.insert(matchResults).values({
        matchId: match.id,
        winnerRegistrationId: advancingEntry?.id ?? null,
        status: isByeMatch ? "verified" : "pending",
        verifiedAt: isByeMatch ? new Date() : null,
      });

      if (isByeMatch) totalByeMatches++;
    }

    // Rotate: fix index 0, rotate 1..effectiveN-1
    const last = indices[effectiveN - 1];
    for (let i = effectiveN - 1; i > 1; i--) {
      indices[i] = indices[i - 1];
    }
    indices[1] = last;
  }

  // ── 6. Update tournament status to in_progress ─────────────
  await tx
    .update(tournaments)
    .set({ status: "in_progress", updatedAt: new Date() })
    .where(eq(tournaments.id, tournamentId));

  return {
    roundsCreated: totalRounds,
    matchesCreated: matchCounter,
    byeMatchesPerRound: isOdd ? 1 : 0,
    totalEntries: n,
  };
}
