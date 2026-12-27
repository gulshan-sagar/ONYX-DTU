/**
 * Double-elimination fixture generation engine.
 *
 * Generates Winners Bracket (WB), Losers Bracket (LB), and Grand Final (GF):
 * - Correct LB sizing: 2 * (wbRounds - 1) rounds, total 2 * bracketSize - 2 matches (for N >= 3).
 * - Populates bracketType ('winners' | 'losers' | 'grand_final'), nextMatchId/Slot,
 *   AND loserNextMatchId/Slot on every non-final Winners match.
 * - Handles byes cleanly so non-power-of-two brackets (3, 5, 6, 7, ...) never stall in LB.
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

export interface DEBracketSlotPlan {
  wbRounds: number;
  lbRounds: number;
  bracketSize: number;
  totalMatches: number;
  winners: Array<{ round: number; index: number; nextWinner?: { round: number; index: number; slot: 1 | 2 } | "gf_1"; nextLoser?: { lbRound: number; index: number; slot: 1 | 2 } | "gf_2" }>;
  losers: Array<{ lbRound: number; index: number; nextWinner: { lbRound: number; index: number; slot: 1 | 2 } | "gf_2" }>;
}

function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/**
 * Pure structural planner for double-elimination brackets (testable without DB).
 */
export function planDoubleEliminationBracket(entryCount: number): DEBracketSlotPlan {
  if (entryCount < 2) {
    throw new Error(`At least 2 confirmed registrations are required. Found: ${entryCount}`);
  }
  const bracketSize = nextPowerOfTwo(entryCount);
  const wbRounds = Math.ceil(Math.log2(bracketSize));

  if (wbRounds === 1) {
    // 2-entrant bracket: WB Final feeds winner -> GF slot 1, loser -> GF slot 2
    return {
      wbRounds: 1,
      lbRounds: 0,
      bracketSize: 2,
      totalMatches: 2,
      winners: [{ round: 1, index: 0, nextWinner: "gf_1", nextLoser: "gf_2" }],
      losers: [],
    };
  }

  const lbRounds = (wbRounds - 1) * 2;
  const winners: DEBracketSlotPlan["winners"] = [];
  const losers: DEBracketSlotPlan["losers"] = [];

  for (let w = 1; w <= wbRounds; w++) {
    const count = bracketSize / Math.pow(2, w);
    for (let m = 0; m < count; m++) {
      const nextWinner =
        w === wbRounds
          ? ("gf_1" as const)
          : { round: w + 1, index: Math.floor(m / 2), slot: ((m % 2) + 1) as 1 | 2 };

      let nextLoser: { lbRound: number; index: number; slot: 1 | 2 };
      if (w === 1) {
        // WB R1 losers pair up in LB R1
        nextLoser = { lbRound: 1, index: Math.floor(m / 2), slot: ((m % 2) + 1) as 1 | 2 };
      } else {
        // WB Rw (w >= 2) losers drop into even LB round 2*(w-1), slot 2 (reversed index avoids immediate rematches)
        const targetLbRound = 2 * (w - 1);
        nextLoser = { lbRound: targetLbRound, index: count - 1 - m, slot: 2 };
      }

      winners.push({ round: w, index: m, nextWinner, nextLoser });
    }
  }

  for (let l = 1; l <= lbRounds; l++) {
    const j = Math.ceil(l / 2);
    const count = bracketSize / Math.pow(2, j + 1);
    for (let m = 0; m < count; m++) {
      let nextWinner: { lbRound: number; index: number; slot: 1 | 2 } | "gf_2";
      if (l === lbRounds) {
        nextWinner = "gf_2";
      } else if (l % 2 === 1) {
        // Odd LB round winners advance straight into slot 1 of the paired even LB round
        nextWinner = { lbRound: l + 1, index: m, slot: 1 };
      } else {
        // Even LB round winners pair up in the next odd LB round
        nextWinner = { lbRound: l + 1, index: Math.floor(m / 2), slot: ((m % 2) + 1) as 1 | 2 };
      }
      losers.push({ lbRound: l, index: m, nextWinner });
    }
  }

  return {
    wbRounds,
    lbRounds,
    bracketSize,
    totalMatches: winners.length + losers.length + 1,
    winners,
    losers,
  };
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

  const plan = planDoubleEliminationBracket(entries.length);

  // Build round rows: WB 1..wbRounds, LB 1..lbRounds, GF
  type RoundDef = { roundNumber: number; name: string };
  const roundDefs: RoundDef[] = [];
  let rNum = 1;

  const wbRoundNumByIndex = new Map<number, number>();
  for (let w = 1; w <= plan.wbRounds; w++) {
    const name =
      w === plan.wbRounds
        ? "Winners Final"
        : w === plan.wbRounds - 1
          ? "Winners Semi-Final"
          : `Winners Round ${w}`;
    wbRoundNumByIndex.set(w, rNum);
    roundDefs.push({ roundNumber: rNum++, name });
  }

  const lbRoundNumByIndex = new Map<number, number>();
  for (let l = 1; l <= plan.lbRounds; l++) {
    const name =
      l === plan.lbRounds
        ? "Losers Final"
        : l === plan.lbRounds - 1
          ? "Losers Semi-Final"
          : `Losers Round ${l}`;
    lbRoundNumByIndex.set(l, rNum);
    roundDefs.push({ roundNumber: rNum++, name });
  }

  const gfRoundNumber = rNum;
  roundDefs.push({ roundNumber: rNum++, name: "Grand Final" });

  const createdRounds = new Map<number, string>();
  for (const rd of roundDefs) {
    const [inserted] = await tx
      .insert(tournamentRounds)
      .values({
        tournamentId,
        roundNumber: rd.roundNumber,
        name: rd.name,
        bracketVersion: 1,
      })
      .returning({ id: tournamentRounds.id });
    createdRounds.set(rd.roundNumber, inserted.id);
  }

  let matchCounter = 0;
  async function createMatch(
    roundId: string,
    bracketType: "winners" | "losers" | "grand_final",
    nextMatchId: string | null = null,
    nextMatchSlot: number | null = null,
    loserNextMatchId: string | null = null,
    loserNextMatchSlot: number | null = null,
    notes: string | null = null,
  ) {
    matchCounter++;
    const [m] = await tx
      .insert(matches)
      .values({
        tournamentId,
        organisationId,
        roundId,
        matchNumber: matchCounter,
        status: "scheduled",
        bracketType,
        nextMatchId,
        nextMatchSlot,
        loserNextMatchId,
        loserNextMatchSlot,
        notes,
      })
      .returning({ id: matches.id, matchNumber: matches.matchNumber });

    await tx.insert(matchResults).values({
      matchId: m.id,
      status: "pending",
    });

    return m;
  }

  // 1. Create Grand Final first so everything can link forward
  const gfMatch = await createMatch(
    createdRounds.get(gfRoundNumber)!,
    "grand_final",
    null,
    null,
    null,
    null,
    "Grand Final Championship",
  );

  // 2. Create Losers Bracket matches backward (from LF down to LB R1)
  const lbMatchMap = new Map<string, { id: string; matchNumber: number }>();
  for (let l = plan.lbRounds; l >= 1; l--) {
    const nodes = plan.losers.filter((x) => x.lbRound === l);
    const roundId = createdRounds.get(lbRoundNumByIndex.get(l)!)!;
    for (const node of nodes) {
      const next =
        node.nextWinner === "gf_2"
          ? { id: gfMatch.id, slot: 2 }
          : {
              id: lbMatchMap.get(`${node.nextWinner.lbRound}:${node.nextWinner.index}`)!.id,
              slot: node.nextWinner.slot,
            };
      const created = await createMatch(
        roundId,
        "losers",
        next.id,
        next.slot,
        null,
        null,
        `Losers Round ${l}`,
      );
      lbMatchMap.set(`${l}:${node.index}`, created);
    }
  }

  // 3. Create Winners Bracket matches backward (from WF down to WB R1)
  const wbMatchMap = new Map<string, { id: string; matchNumber: number }>();
  for (let w = plan.wbRounds; w >= 1; w--) {
    const nodes = plan.winners.filter((x) => x.round === w);
    const roundId = createdRounds.get(wbRoundNumByIndex.get(w)!)!;
    for (const node of nodes) {
      const nextW =
        node.nextWinner === "gf_1"
          ? { id: gfMatch.id, slot: 1 }
          : node.nextWinner
            ? {
                id: wbMatchMap.get(`${node.nextWinner.round}:${node.nextWinner.index}`)!.id,
                slot: node.nextWinner.slot,
              }
            : null;
      const nextL =
        node.nextLoser === "gf_2"
          ? { id: gfMatch.id, slot: 2 }
          : node.nextLoser
            ? {
                id: lbMatchMap.get(`${node.nextLoser.lbRound}:${node.nextLoser.index}`)!.id,
                slot: node.nextLoser.slot,
              }
            : null;

      const created = await createMatch(
        roundId,
        "winners",
        nextW?.id ?? null,
        nextW?.slot ?? null,
        nextL?.id ?? null,
        nextL?.slot ?? null,
        `Winners Round ${w}`,
      );
      wbMatchMap.set(`${w}:${node.index}`, created);
    }
  }

  // 4. Seed WB Round 1 (standard sequential fill + bye propagation)
  const wbR1Nodes = plan.winners.filter((x) => x.round === 1);
  let entryIdx = 0;
  let byesGiven = 0;
  const lbByeSlots = new Map<string, Set<number>>();

  for (const node of wbR1Nodes) {
    const match = wbMatchMap.get(`1:${node.index}`)!;
    const reg1 = entryIdx < entries.length ? entries[entryIdx++] : null;
    const reg2 = entryIdx < entries.length ? entries[entryIdx++] : null;

    if (reg1) {
      await tx.insert(matchParticipants).values({
        matchId: match.id,
        registrationId: reg1.id,
        seed: entryIdx - (reg2 ? 1 : 0),
        slot: 1,
      });
    }
    if (reg2) {
      await tx.insert(matchParticipants).values({
        matchId: match.id,
        registrationId: reg2.id,
        seed: entryIdx,
        slot: 2,
      });
    }

    if (reg1 && reg2) {
      await tx
        .update(matches)
        .set({ status: "ready" })
        .where(eq(matches.id, match.id));
    } else if (reg1 && !reg2) {
      byesGiven++;
      await tx
        .update(matches)
        .set({ status: "bye" })
        .where(eq(matches.id, match.id));

      await tx
        .update(matchParticipants)
        .set({ isWinner: true })
        .where(and(eq(matchParticipants.matchId, match.id), eq(matchParticipants.slot, 1)));

      // Advance bye winner to next WB match
      if (node.nextWinner && node.nextWinner !== "gf_1") {
        const nextWb = wbMatchMap.get(`${node.nextWinner.round}:${node.nextWinner.index}`)!;
        await tx.insert(matchParticipants).values({
          matchId: nextWb.id,
          registrationId: reg1.id,
          slot: node.nextWinner.slot,
        });
      }

      // Mark corresponding LB slot as a bye (no loser will ever drop from this WB bye)
      if (node.nextLoser && node.nextLoser !== "gf_2") {
        const key = `${node.nextLoser.lbRound}:${node.nextLoser.index}`;
        const set = lbByeSlots.get(key) ?? new Set<number>();
        set.add(node.nextLoser.slot);
        lbByeSlots.set(key, set);
      }
    }
  }

  // Record bye slot markers on affected LB R1 matches so real losers auto-advance instead of stalling
  for (const [key, slots] of lbByeSlots.entries()) {
    const lbMatch = lbMatchMap.get(key);
    if (!lbMatch) continue;
    if (slots.size >= 2) {
      await tx
        .update(matches)
        .set({ status: "bye", notes: "Double bye (no losers)" })
        .where(eq(matches.id, lbMatch.id));
    } else {
      const onlyByeSlot = [...slots][0];
      await tx
        .update(matches)
        .set({ notes: `bye_slot:${onlyByeSlot}` })
        .where(eq(matches.id, lbMatch.id));
    }
  }

  // Transition tournament status to in_progress
  await tx
    .update(tournaments)
    .set({ status: "in_progress", updatedAt: new Date() })
    .where(eq(tournaments.id, tournamentId));

  return {
    roundsCreated: roundDefs.length,
    matchesCreated: matchCounter,
    byeCount: byesGiven,
    totalEntries: entries.length,
  };
}
