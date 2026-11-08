/**
 * Double-elimination fixture generation engine.
 *
 * Generates Winners Bracket, Losers Bracket, and Grand Finals:
 * - Assigns confirmed entrants to Winners Bracket Round 1.
 * - Handles byes for non-powers of two.
 * - Links Winners matches forward to Winners rounds and Grand Finals.
 * - Creates Losers rounds and Grand Finals.
 * - Fully scoped by organisationId.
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

export interface DoubleEliminationResult {
  roundsCreated: number;
  matchesCreated: number;
  byeCount: number;
  totalEntries: number;
}

function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

export async function generateDoubleEliminationFixtures(
  tx: PostgresJsTransaction<any, any>,
  tournamentId: string,
  organisationId: string,
): Promise<DoubleEliminationResult> {
  // 1. Lock and validate tournament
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

  if (tournament.format !== "double_elimination") {
    throw new Error("This tournament is not double-elimination format.");
  }

  if (tournament.status !== "ready" && tournament.status !== "registration_closed") {
    throw new Error(
      `Fixtures can only be generated when tournament status is 'ready' or 'registration_closed'. Current status: ${tournament.status}`,
    );
  }

  // 2. Check for existing fixtures
  const existingRounds = await tx
    .select({ id: tournamentRounds.id })
    .from(tournamentRounds)
    .where(eq(tournamentRounds.tournamentId, tournamentId))
    .limit(1);

  if (existingRounds.length > 0) {
    throw new Error("Fixtures already exist for this tournament.");
  }

  // 3. Confirmed registrations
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
    throw new Error(`At least 2 confirmed registrations are required. Found: ${confirmedRegs.length}`);
  }

  const entries = [...confirmedRegs].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const n = entries.length;
  const bracketSize = nextPowerOfTwo(n);
  const byeCount = bracketSize - n;

  // We structure rounds:
  // 1: Winners Round 1
  // 2: Winners Finals (or Semis/Finals based on size)
  // 3: Losers Round 1
  // 4: Losers Finals
  // 5: Grand Final
  const wbRounds = Math.ceil(Math.log2(bracketSize));

  type RoundDef = { roundNumber: number; name: string };
  const roundDefs: RoundDef[] = [];
  let rNum = 1;

  // Winners rounds
  for (let w = 1; w <= wbRounds; w++) {
    const name = w === wbRounds ? "Winners Final" : w === wbRounds - 1 ? "Winners Semi-Final" : `Winners Round ${w}`;
    roundDefs.push({ roundNumber: rNum++, name });
  }

  // Losers rounds
  const lbRounds = Math.max(1, (wbRounds - 1) * 2);
  for (let l = 1; l <= lbRounds; l++) {
    const name = l === lbRounds ? "Losers Final" : l === lbRounds - 1 ? "Losers Semi-Final" : `Losers Round ${l}`;
    roundDefs.push({ roundNumber: rNum++, name });
  }

  // Grand Final
  const gfRoundNumber = rNum;
  roundDefs.push({ roundNumber: rNum++, name: "Grand Final" });

  // Insert all round records
  const createdRounds: { id: string; roundNumber: number; name: string | null }[] = [];
  for (const rd of roundDefs) {
    const [inserted] = await tx
      .insert(tournamentRounds)
      .values({
        tournamentId,
        roundNumber: rd.roundNumber,
        name: rd.name,
        bracketVersion: 1,
      })
      .returning({ id: tournamentRounds.id, roundNumber: tournamentRounds.roundNumber, name: tournamentRounds.name });
    createdRounds.push(inserted);
  }

  const getRound = (num: number) => createdRounds.find((r) => r.roundNumber === num)!;

  let matchCounter = 0;

  // Helper to create match with result row
  async function createMatch(roundId: string, nextMatchId: string | null = null, nextMatchSlot: number | null = null, notes: string | null = null) {
    matchCounter++;
    const [m] = await tx
      .insert(matches)
      .values({
        tournamentId,
        organisationId,
        roundId,
        matchNumber: matchCounter,
        status: "scheduled",
        nextMatchId,
        nextMatchSlot,
        notes,
      })
      .returning({ id: matches.id, matchNumber: matches.matchNumber });

    await tx.insert(matchResults).values({
      matchId: m.id,
      status: "pending",
    });

    return m;
  }

  // 1. Create Grand Final
  const gfRound = getRound(gfRoundNumber);
  const gfMatch = await createMatch(gfRound.id, null, null, "Grand Final Championship");

  // 2. Create Losers Finals
  const lfRound = getRound(gfRoundNumber - 1);
  const lfMatch = await createMatch(lfRound.id, gfMatch.id, 2, "Losers Final (Feeds into Grand Final Slot 2)");

  // 3. Create Winners Finals
  const wfRound = getRound(wbRounds);
  const wfMatch = await createMatch(wfRound.id, gfMatch.id, 1, "Winners Final (Feeds into Grand Final Slot 1)");

  // 4. Create remaining Winners Bracket working backward from WF
  const wbMatchesByRound: Map<number, Array<{ id: string; matchNumber: number }>> = new Map();
  wbMatchesByRound.set(wbRounds, [wfMatch]);

  for (let r = wbRounds - 1; r >= 1; r--) {
    const countInRound = bracketSize / Math.pow(2, r);
    const parentRoundMatches = wbMatchesByRound.get(r + 1)!;
    const currentRound = getRound(r);
    const currentMatches: Array<{ id: string; matchNumber: number }> = [];

    for (let m = 0; m < countInRound; m++) {
      const parentMatch = parentRoundMatches[Math.floor(m / 2)];
      const parentSlot = (m % 2) + 1;
      const created = await createMatch(currentRound.id, parentMatch.id, parentSlot, `Winners Round ${r}`);
      currentMatches.push(created);
    }
    wbMatchesByRound.set(r, currentMatches);
  }

  // 5. Create Losers Bracket Rounds working backward from LF
  const lbStartRoundNum = wbRounds + 1;
  const lbEndRoundNum = gfRoundNumber - 1;
  const lbMatchesByRound: Map<number, Array<{ id: string; matchNumber: number }>> = new Map();
  lbMatchesByRound.set(lbEndRoundNum, [lfMatch]);

  for (let r = lbEndRoundNum - 1; r >= lbStartRoundNum; r--) {
    const parentMatches = lbMatchesByRound.get(r + 1)!;
    const currentRound = getRound(r);
    const currentMatches: Array<{ id: string; matchNumber: number }> = [];
    // Number of matches in this loser round
    const matchesCount = Math.max(1, parentMatches.length);

    for (let m = 0; m < matchesCount; m++) {
      const parent = parentMatches[m % parentMatches.length];
      const slot = (m % 2) + 1;
      const created = await createMatch(currentRound.id, parent.id, slot, `Losers Bracket Match`);
      currentMatches.push(created);
    }
    lbMatchesByRound.set(r, currentMatches);
  }

  // 6. Seed Round 1 of Winners Bracket with entrants & byes
  const wbR1Matches = wbMatchesByRound.get(1)!;
  let entryIdx = 0;
  let byesGiven = 0;

  for (let i = 0; i < wbR1Matches.length; i++) {
    const match = wbR1Matches[i];

    // Slot 1
    if (entryIdx < entries.length) {
      await tx.insert(matchParticipants).values({
        matchId: match.id,
        registrationId: entries[entryIdx].id,
        seed: entryIdx + 1,
        slot: 1,
      });
      entryIdx++;
    }

    // Slot 2
    if (entryIdx < entries.length) {
      await tx.insert(matchParticipants).values({
        matchId: match.id,
        registrationId: entries[entryIdx].id,
        seed: entryIdx + 1,
        slot: 2,
      });
      entryIdx++;
    } else {
      // Bye given to Slot 1 participant
      byesGiven++;
      await tx
        .update(matches)
        .set({ status: "bye" })
        .where(eq(matches.id, match.id));

      // Advance slot 1 winner directly to WB R2
      const [p1] = await tx
        .select()
        .from(matchParticipants)
        .where(and(eq(matchParticipants.matchId, match.id), eq(matchParticipants.slot, 1)))
        .limit(1);

      if (p1 && p1.registrationId) {
        await tx
          .update(matchParticipants)
          .set({ isWinner: true })
          .where(eq(matchParticipants.id, p1.id));

        const [currMatch] = await tx.select().from(matches).where(eq(matches.id, match.id)).limit(1);
        if (currMatch?.nextMatchId && currMatch.nextMatchSlot) {
          await tx.insert(matchParticipants).values({
            matchId: currMatch.nextMatchId,
            registrationId: p1.registrationId,
            slot: currMatch.nextMatchSlot,
          });
        }
      }
    }
  }

  // Transition tournament status to in_progress
  await tx
    .update(tournaments)
    .set({ status: "in_progress", updatedAt: new Date() })
    .where(eq(tournaments.id, tournamentId));

  return {
    roundsCreated: createdRounds.length,
    matchesCreated: matchCounter,
    byeCount: byesGiven,
    totalEntries: entries.length,
  };
}
