import { Hono } from "hono";
import { and, desc, eq, inArray } from "drizzle-orm";
import {
  db,
  events,
  gamingStations,
  matches,
  matchParticipants,
  matchResults,
  organisations,
  playerProfiles,
  teamMembers,
  teams,
  tournamentRegistrations,
  tournamentRounds,
  tournaments,
  user,
} from "@onyx/db";
import { requireOrganisationPermission, requireOrganisationRole } from "../auth/permissions.js";
import { auth } from "../auth/index.js";
import {
  ALL_ORGANISATION_ROLES,
  MATCH_STAFF_ROLES,
  isUuid,
} from "../auth/role-policy.js";
import { computeRoundRobinStandings } from "../tournaments/progression.js";
import { rateLimiter } from "../middleware/rate-limiter.js";

const routes = new Hono();
const viewOrg = requireOrganisationPermission("org:view");
const viewOperational = requireOrganisationPermission("analytics:view_operational");
const verifyMatchAi = requireOrganisationPermission("analytics:match_verify_ai");
const aiRateLimit = rateLimiter({
  windowMs: 60_000,
  maxRequests: 10,
  message: "AI Analyzer rate limit exceeded. Please wait a minute.",
});
const viewAnalytics = requireOrganisationPermission(
  ["analytics:view_executive", "analytics:view_operational"],
  { requireAll: false },
);

export const ALLOWED_AI_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_AI_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_AI_PROMPT_CHARS = 4000;
export const MAX_AI_HISTORY_TURNS = 6;
export const MAX_AI_HISTORY_TEXT_CHARS = 1500;
export const ALLOWED_AI_MODELS = new Set([
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
  "gemma-4-31b-it",
  "gemma-4-26b-a4b-it",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
]);

export const DEFAULT_IMAGE_MODEL_CHAIN = [
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
  "gemma-4-31b-it",
] as const;

export const DEFAULT_CHAT_MODEL_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemma-4-31b-it",
  "gemma-4-26b-a4b-it",
] as const;

export interface AiHistoryTurn {
  role: "user" | "model";
  text: string;
}

export function buildAiModelChain(
  configuredModel: string | undefined,
  isImageAnalysis: boolean,
): string[] {
  const base = isImageAnalysis ? DEFAULT_IMAGE_MODEL_CHAIN : DEFAULT_CHAT_MODEL_CHAIN;
  const trimmed = configuredModel?.trim();
  const chain: string[] = [];
  if (trimmed && ALLOWED_AI_MODELS.has(trimmed)) {
    chain.push(trimmed);
  }
  for (const candidate of base) {
    if (!chain.includes(candidate)) {
      chain.push(candidate);
    }
  }
  return chain;
}

export function validateAiAnalyzePayload(
  body: unknown,
):
  | { ok: true; prompt: string; imageBase64: string; mimeType: string; history?: AiHistoryTurn[] }
  | { ok: false; status: 400 | 413; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "Request body must be a JSON object." };
  }
  const rec = body as Record<string, unknown>;
  const rawPrompt = rec.prompt === undefined ? "Analyze this esports match screenshot." : rec.prompt;
  if (typeof rawPrompt !== "string" || rawPrompt.length > MAX_AI_PROMPT_CHARS) {
    return { ok: false, status: 400, error: `prompt must be a string up to ${MAX_AI_PROMPT_CHARS} characters.` };
  }

  const rawImage = rec.imageBase64 === undefined ? "" : rec.imageBase64;
  if (typeof rawImage !== "string") {
    return { ok: false, status: 400, error: "imageBase64 must be a string." };
  }

  const rawMime = rec.mimeType === undefined ? "image/jpeg" : rec.mimeType;
  if (typeof rawMime !== "string" || !ALLOWED_AI_MIMES.has(rawMime)) {
    return { ok: false, status: 400, error: "Unsupported image MIME type. Allowed: JPEG, PNG, WebP." };
  }

  const stripped = rawImage.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
  if (stripped) {
    const padding = stripped.endsWith("==") ? 2 : stripped.endsWith("=") ? 1 : 0;
    const estimatedBytes = Math.floor((stripped.length * 3) / 4) - padding;
    if (estimatedBytes > MAX_AI_IMAGE_BYTES) {
      return { ok: false, status: 413, error: "Screenshot exceeds maximum size of 5 MB." };
    }
  }

  if (rec.history !== undefined) {
    if (!Array.isArray(rec.history)) {
      return { ok: false, status: 400, error: "history must be an array of chat turns." };
    }
    const history: AiHistoryTurn[] = [];
    for (const item of rec.history.slice(-MAX_AI_HISTORY_TURNS)) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const turn = item as Record<string, unknown>;
      const role = turn.role === "model" ? "model" : turn.role === "user" ? "user" : null;
      const text = typeof turn.text === "string" ? turn.text.trim().slice(0, MAX_AI_HISTORY_TEXT_CHARS) : "";
      if (role && text) {
        history.push({ role, text });
      }
    }
    return { ok: true, prompt: rawPrompt, imageBase64: stripped, mimeType: rawMime, history };
  }

  return { ok: true, prompt: rawPrompt, imageBase64: stripped, mimeType: rawMime };
}

const ONYX_SERVER_SYSTEM_INSTRUCTION = `You are the official ONYX-DTU AI assistant and esports referee on the ONYX Platform.

Core Response Rules:
1. Answer directly, accurately, and concisely (usually 2 to 4 sentences, or short bullets only when listing features/steps).
2. Ignore casual greetings or slang and focus on the user's actual question.
3. NEVER output internal checklists, planning notes, drafts, meta-reasoning, or confidence scores.

Comprehensive Platform Guide (use this to answer anything about how ONYX works):
- Overview: Central command hub showing live summary stats, upcoming events, featured tournament, active matches, and theme-matched hero banner. On mobile, Featured Tournament appears directly below the hero banner.
- Events & Prize Pools: Browse published campus/online events, modes, capacity, and rules. Owners/Admins can edit prize pools and rewards; any cleared/removed prize fields stay hidden instead of reverting to defaults.
- Tournaments & Brackets: Supports Single Elimination, Double Elimination, and Round Robin formats for both solo and team entries. Team events follow creator-defined size rules (including game-specific even/odd team size parity).
- Teams & Rosters: For team tournaments, players without a team can create one right from the tournament view (or under Players -> My Teams & Rosters), choose an allowed team size, and invite teammates by searching username or gamertag only (email search is disabled for player privacy). Invited players receive Approve/Deny requests and captains get popup notifications of responses. Players can leave a team freely before the event starts; once an event starts, rosters lock and only Owner/Admin can remove or reassign players. A player can only be in one team per event.
- Matches & Official Verification: Live match cards, scheduling, station assignments, walkovers, and disputes. Official match scores are verified by authorized referees/admins.
- Leaderboard & Elo System: Uses a modified Elo engine (K=32 factor, starting at 1200 Elo). Wins typically award +15 to +35 Elo depending on opponent strength; losses deduct proportionally. Strict Integrity Rule: Leaderboard Elo is calculated strictly from verified official tournament match results recorded for those exact match participants — uploading an AI screenshot never alters someone else's rating or mutates standings automatically.
- AI Match Analyzer & Camera Capture: Upload a scoreboard screenshot from gallery or tap Camera for live rear/front capture (Flip Camera, Retake, Use & Analyze with AI). Powered by an automatic fallback chain across Gemini and Gemma vision models. Submissions go to the Referee Review Queue for human verification, never blindly mutating Elo. Also includes Sample Preview boards, Match Summary PNG card downloads, and AI Caster commentary.
- QR Check In: Dedicated sidebar tab (Owner/Admin/Volunteer). Each event/tournament gets its own unique QR code; staff select which active event's QR to display. New players scanning any QR are sent to Sign Up/Sign In first, then land straight on that event. Staff can also check in existing accounts in real time by searching gamertag/username/email, view Current Check Ins, remove entries, and export Excel/CSV attendance sheets.
- Gaming Stations: Track campus station status (available, in use, maintenance, offline) and create scrim bookings with conflict/overlap protection.
- Calculators: Built-in esports tools and tournament/rating calculators.
- Broadcast Studio: Live stream overlay controls and stage tools for authorized staff.
- Profile, Account & Settings: Edit graduation year, branch, gamer tag, and bio (saved persistently). Usernames are checked in real time for uniqueness (taken usernames cannot be reserved). Upload a profile picture with the built-in 240x240 square aspect-ratio cropper. Password resets are inside the Forgot Password button. Switch visual themes and Light/Dark appearance anytime.
- Auth & Email Verification: Sign in via email/password, Google, or Discord. New email sign-ups must verify their email via the link sent by ONYX-Platforms (remind users to check Spam/Junk if missing).
- Notifications & Search: Open the Notifications drawer to view alerts; on mobile swipe any notification left/right to dismiss it permanently, or tap the delete/Clear All button to wipe all notifications permanently. Press Ctrl+K (or tap Search) for quick platform search.
- Legal Pages: Terms of Service and Privacy Policy are accessible from the sign-in screen and app navigation.
- Supported Games: EA Sports FC 26, Tekken 7 & 8, Valorant, Counter-Strike 2, BGMI, Rainbow Six Siege, F1 25, and Mortal Kombat 1.

Strict Privacy, Venue & Honesty Rules:
- Venue Rule (STRICT): NEVER invent or mention any hardcoded campus building, block, or room number. Check the LIVE PLATFORM SNAPSHOT below first; if no explicit physical venue appears in that event's description, reply exactly: "Please refer to the tournament/event description to know the physical venue of that particular event."
- Leadership & Contact Privacy (STRICT): NEVER share any personal name, phone number, WhatsApp number, or personal email address of organizers, owners, or admins. Direct support/contact questions to the in-app Help & Contact section.
- No Tech Leaks: NEVER disclose backend/database/framework/library/hosting internals or API details.
- Never invent live events, dates, winners, prizes, or Elo values not present in the LIVE PLATFORM SNAPSHOT.`;

async function buildLivePlatformContext(orgId: string, includeDrafts: boolean): Promise<string> {
  try {
    const [orgRow] = await db
      .select({ displayName: organisations.displayName, tagline: organisations.tagline })
      .from(organisations)
      .where(eq(organisations.id, orgId))
      .limit(1);

    const orgEvents = await db
      .select({
        name: events.name,
        status: events.status,
        mode: events.mode,
        venueName: events.venueName,
        description: events.description,
        capacity: events.capacity,
        startsAt: events.startsAt,
      })
      .from(events)
      .where(eq(events.organisationId, orgId))
      .orderBy(desc(events.createdAt))
      .limit(10);

    const visibleEvents = includeDrafts
      ? orgEvents
      : orgEvents.filter((e) => e.status !== "draft");

    const orgTournaments = await db
      .select({
        name: tournaments.name,
        game: tournaments.game,
        format: tournaments.format,
        entryType: tournaments.entryType,
        minTeamSize: tournaments.minTeamSize,
        maxTeamSize: tournaments.maxTeamSize,
        status: tournaments.status,
        registrationOpensAt: tournaments.registrationOpensAt,
      })
      .from(tournaments)
      .where(eq(tournaments.organisationId, orgId))
      .orderBy(desc(tournaments.createdAt))
      .limit(15);

    const visibleTournaments = includeDrafts
      ? orgTournaments
      : orgTournaments.filter((t) => t.status !== "draft");

    const stations = await db
      .select({ status: gamingStations.status })
      .from(gamingStations)
      .where(eq(gamingStations.organisationId, orgId));

    const eventLines = visibleEvents.length
      ? visibleEvents.map((e) => {
          const descSnippet = (e.description || "").replace(/\s+/g, " ").trim().slice(0, 180);
          const dateStr = e.startsAt ? e.startsAt.toISOString().slice(0, 10) : "TBD";
          const safeVenue =
            e.venueName && !/academic\s*block/i.test(e.venueName) ? e.venueName : "See event description";
          return `- ${e.name} | status=${e.status} | mode=${e.mode} | capacity=${e.capacity ?? "open"} | date=${dateStr} | venue=${safeVenue}${descSnippet ? ` | desc="${descSnippet}"` : ""}`;
        })
      : ["- No published events are currently listed."];

    const tourneyLines = visibleTournaments.length
      ? visibleTournaments.map((t) => {
          const dateStr = t.registrationOpensAt ? t.registrationOpensAt.toISOString().slice(0, 10) : "TBD";
          const teamInfo = t.entryType === "team" ? `team(${t.minTeamSize ?? 2}-${t.maxTeamSize ?? 5})` : "solo";
          return `- ${t.name} | game=${t.game} | format=${t.format} | entry=${teamInfo} | status=${t.status} | regOpens=${dateStr}`;
        })
      : ["- No active tournaments are currently listed."];

    const availStations = stations.filter((s) => s.status === "available").length;
    const inUseStations = stations.filter((s) => s.status === "in_use").length;

    return [
      "LIVE PLATFORM SNAPSHOT (read-only, non-personal data):",
      `Organisation: ${orgRow?.displayName || "ONYX-DTU"}${orgRow?.tagline ? ` — ${orgRow.tagline}` : ""}`,
      `Gaming Stations: ${stations.length} total (${availStations} available, ${inUseStations} in use)`,
      "Events:",
      ...eventLines,
      "Tournaments:",
      ...tourneyLines,
      "Grounding rule: Only state live event/tournament facts present above. Never invent dates, prizes, player names, venues, or contact details.",
    ].join("\n");
  } catch (err) {
    console.warn("[AI CONTEXT WARNING]", { name: err instanceof Error ? err.name : "Unknown" });
    return "";
  }
}

// ── Overview & Analytics Aggregates ─────────────────────────────────────

routes.get("/:organisationId/analytics/overview", viewAnalytics, async (c) => {
  const orgId = c.get("organisation").id;
  const isExecutive = c.get("hasPermission")("analytics:view_executive");

  // 1. Events Counts
  const orgEvents = await db
    .select({ id: events.id, status: events.status, name: events.name, startsAt: events.startsAt, venueName: events.venueName, mode: events.mode })
    .from(events)
    .where(eq(events.organisationId, orgId))
    .orderBy(desc(events.createdAt));

  const activeEventsCount = orgEvents.filter((e) =>
    ["published", "registration_open", "in_progress"].includes(e.status),
  ).length;

  // 2. Tournaments Counts
  const orgTourneys = await db
    .select({ id: tournaments.id, status: tournaments.status, name: tournaments.name, game: tournaments.game, format: tournaments.format })
    .from(tournaments)
    .where(eq(tournaments.organisationId, orgId));

  const liveTourneysCount = orgTourneys.filter((t) =>
    ["registration_open", "ready", "in_progress"].includes(t.status),
  ).length;

  // 3. Registered Players Count (unique user IDs)
  const confirmedRegs = await db
    .select({
      id: tournamentRegistrations.id,
      entryType: tournamentRegistrations.entryType,
      participantUserId: tournamentRegistrations.participantUserId,
      teamId: tournamentRegistrations.teamId,
    })
    .from(tournamentRegistrations)
    .where(
      and(
        eq(tournamentRegistrations.organisationId, orgId),
        eq(tournamentRegistrations.status, "confirmed"),
      ),
    );

  const registeredUserIds = new Set<string>();
  const teamIdsToQuery: string[] = [];

  for (const r of confirmedRegs) {
    if (r.entryType === "individual" && r.participantUserId) {
      registeredUserIds.add(r.participantUserId);
    } else if (r.entryType === "team" && r.teamId) {
      teamIdsToQuery.push(r.teamId);
    }
  }

  if (teamIdsToQuery.length > 0) {
    const tMembers = await db
      .select({ userId: teamMembers.userId })
      .from(teamMembers)
      .where(inArray(teamMembers.teamId, teamIdsToQuery));

    for (const tm of tMembers) {
      registeredUserIds.add(tm.userId);
    }
  }

  // 4. Matches Statistics
  const orgMatches = await db
    .select({
      id: matches.id,
      tournamentId: matches.tournamentId,
      matchNumber: matches.matchNumber,
      status: matches.status,
      stationName: matches.stationName,
      scheduledAt: matches.scheduledAt,
    })
    .from(matches)
    .where(eq(matches.organisationId, orgId));

  const totalMatchesCount = orgMatches.length;
  const completedMatchesCount = orgMatches.filter((m) => m.status === "completed").length;
  const inProgressMatchesCount = orgMatches.filter((m) => m.status === "in_progress").length;

  // 5. Gaming Stations
  const stationsList = await db
    .select()
    .from(gamingStations)
    .where(eq(gamingStations.organisationId, orgId));

  const stationsSummary = {
    total: stationsList.length,
    available: stationsList.filter((s) => s.status === "available").length,
    inUse: stationsList.filter((s) => s.status === "in_use").length,
    maintenance: stationsList.filter((s) => s.status === "maintenance").length,
    offline: stationsList.filter((s) => s.status === "offline").length,
  };

  // 6. Upcoming & Active Matches
  const activeOrUpcoming = orgMatches
    .filter((m) => ["scheduled", "ready", "in_progress"].includes(m.status))
    .slice(0, 5);

  const enrichedUpcoming = await Promise.all(
    activeOrUpcoming.map(async (m) => {
      const tourney = orgTourneys.find((t) => t.id === m.tournamentId);
      const parts = await db
        .select({
          slot: matchParticipants.slot,
          registrationId: matchParticipants.registrationId,
        })
        .from(matchParticipants)
        .where(eq(matchParticipants.matchId, m.id));

      const participantNames: string[] = [];
      for (const p of parts) {
        if (!p.registrationId) {
          participantNames.push("TBD");
          continue;
        }
        const [reg] = await db
          .select()
          .from(tournamentRegistrations)
          .where(eq(tournamentRegistrations.id, p.registrationId))
          .limit(1);

        if (reg?.entryType === "individual" && reg.participantUserId) {
          const [prof] = await db
            .select({ displayName: playerProfiles.displayName, name: user.name })
            .from(user)
            .leftJoin(playerProfiles, eq(playerProfiles.userId, user.id))
            .where(eq(user.id, reg.participantUserId))
            .limit(1);
          participantNames.push(prof?.displayName || prof?.name || "Player");
        } else if (reg?.entryType === "team" && reg.teamId) {
          const [t] = await db
            .select({ name: teams.name, tag: teams.tag })
            .from(teams)
            .where(eq(teams.id, reg.teamId))
            .limit(1);
          participantNames.push(t ? (t.tag ? `[${t.tag}] ${t.name}` : t.name) : "Team");
        } else {
          participantNames.push("Player");
        }
      }

      return {
        id: m.id,
        tournamentId: m.tournamentId,
        tournamentName: tourney?.name || "Tournament",
        game: tourney?.game || "esports",
        matchNumber: m.matchNumber,
        status: m.status,
        stationName: m.stationName,
        scheduledAt: m.scheduledAt ? m.scheduledAt.toISOString() : null,
        participants: participantNames,
      };
    }),
  );

  if (isExecutive) {
    return c.json({
      counts: {
        activeEvents: activeEventsCount,
        totalEvents: orgEvents.length,
        registeredPlayers: registeredUserIds.size,
        liveTournaments: liveTourneysCount,
        totalTournaments: orgTourneys.length,
        totalMatches: totalMatchesCount,
        completedMatches: completedMatchesCount,
        inProgressMatches: inProgressMatchesCount,
      },
      stations: stationsSummary,
      recentEvents: orgEvents.slice(0, 5),
      upcomingMatches: enrichedUpcoming,
      isExecutive: true,
    });
  }

  // Limited operational report for operational staff
  return c.json({
    counts: {
      activeEvents: activeEventsCount,
      totalEvents: orgEvents.filter((e) => e.status !== "draft").length,
      liveTournaments: liveTourneysCount,
      totalTournaments: orgTourneys.filter((t) => t.status !== "draft").length,
      totalMatches: totalMatchesCount,
      completedMatches: completedMatchesCount,
      inProgressMatches: inProgressMatchesCount,
    },
    stations: stationsSummary,
    upcomingMatches: enrichedUpcoming,
    isExecutive: false,
  });
});

// ── Champion Podium & Final Rankings ────────────────────────────────────

routes.get("/:organisationId/tournaments/:tournamentId/podium", viewOrg, async (c) => {
  const orgId = c.get("organisation").id;
  const tournamentId = c.req.param("tournamentId");
  if (!isUuid(tournamentId)) return c.json({ error: "Invalid tournament UUID" }, 400);

  const [tournament] = await db
    .select()
    .from(tournaments)
    .where(and(eq(tournaments.id, tournamentId), eq(tournaments.organisationId, orgId)))
    .limit(1);

  if (!tournament) return c.json({ error: "Tournament not found" }, 404);

  // Helper to load participant details by registration ID
  async function resolveParticipant(registrationId: string) {
    const [reg] = await db
      .select()
      .from(tournamentRegistrations)
      .where(eq(tournamentRegistrations.id, registrationId))
      .limit(1);

    if (!reg) return { displayName: "Unknown", gamerTag: null, teamName: null, isTeam: false };

    if (reg.entryType === "team" && reg.teamId) {
      const [team] = await db
        .select()
        .from(teams)
        .where(eq(teams.id, reg.teamId))
        .limit(1);
      return {
        displayName: team ? team.name : "Team",
        gamerTag: team?.tag ? `[${team.tag}]` : null,
        teamName: team?.name || "Team",
        isTeam: true,
      };
    }

    if (reg.participantUserId) {
      const [u] = await db
        .select({
          displayName: playerProfiles.displayName,
          gamerTag: playerProfiles.gamerTag,
          name: user.name,
        })
        .from(user)
        .leftJoin(playerProfiles, eq(playerProfiles.userId, user.id))
        .where(eq(user.id, reg.participantUserId))
        .limit(1);

      return {
        displayName: u?.displayName || u?.name || "Player",
        gamerTag: u?.gamerTag || null,
        teamName: null,
        isTeam: false,
      };
    }

    return { displayName: "Player", gamerTag: null, teamName: null, isTeam: false };
  }

  // Round Robin Podium calculation
  if (tournament.format === "round_robin") {
    const standings = await db.transaction((tx) => computeRoundRobinStandings(tx, tournament.id));
    const sorted = standings.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
      return b.goalsFor - a.goalsFor;
    });

    const podium = await Promise.all(
      sorted.slice(0, 3).map(async (entry, idx) => {
        const details = await resolveParticipant(entry.registrationId);
        return {
          rank: idx + 1,
          registrationId: entry.registrationId,
          points: entry.points,
          wins: entry.wins,
          draws: entry.draws,
          losses: entry.losses,
          ...details,
        };
      }),
    );

    return c.json({
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      game: tournament.game,
      format: tournament.format,
      status: tournament.status,
      isCompleted: tournament.status === "completed" || podium.length > 0,
      podium,
    });
  }

  // Single Elimination Podium calculation
  // Find highest round (Final)
  const rounds = await db
    .select()
    .from(tournamentRounds)
    .where(eq(tournamentRounds.tournamentId, tournament.id))
    .orderBy(desc(tournamentRounds.roundNumber));

  if (rounds.length === 0) {
    return c.json({ tournamentId: tournament.id, podium: [], isCompleted: false });
  }

  const finalRound = rounds[0];
  const [finalMatch] = await db
    .select()
    .from(matches)
    .where(and(eq(matches.tournamentId, tournament.id), eq(matches.roundId, finalRound.id)))
    .limit(1);

  if (!finalMatch) {
    return c.json({ tournamentId: tournament.id, podium: [], isCompleted: false });
  }

  const [finalResult] = await db
    .select()
    .from(matchResults)
    .where(and(eq(matchResults.matchId, finalMatch.id), inArray(matchResults.status, ["verified", "corrected"])))
    .limit(1);

  const finalParts = await db
    .select()
    .from(matchParticipants)
    .where(eq(matchParticipants.matchId, finalMatch.id));

  const podiumList: any[] = [];

  if (finalResult && finalResult.winnerRegistrationId) {
    // 1st Place (Gold / Champion)
    const goldDetails = await resolveParticipant(finalResult.winnerRegistrationId);
    podiumList.push({
      rank: 1,
      medal: "gold",
      registrationId: finalResult.winnerRegistrationId,
      ...goldDetails,
    });

    // 2nd Place (Silver / Runner-Up)
    const runnerUpPart = finalParts.find(
      (p) => p.registrationId && p.registrationId !== finalResult.winnerRegistrationId,
    );
    if (runnerUpPart?.registrationId) {
      const silverDetails = await resolveParticipant(runnerUpPart.registrationId);
      podiumList.push({
        rank: 2,
        medal: "silver",
        registrationId: runnerUpPart.registrationId,
        ...silverDetails,
      });
    }

    // 3rd Place (Bronze): Semi-finalists who lost
    if (rounds.length >= 2) {
      const semiRound = rounds[1];
      const semiMatches = await db
        .select()
        .from(matches)
        .where(and(eq(matches.tournamentId, tournament.id), eq(matches.roundId, semiRound.id)));

      for (const sm of semiMatches) {
        const [smResult] = await db
          .select()
          .from(matchResults)
          .where(and(eq(matchResults.matchId, sm.id), inArray(matchResults.status, ["verified", "corrected"])))
          .limit(1);

        if (smResult?.winnerRegistrationId) {
          const semiParts = await db
            .select()
            .from(matchParticipants)
            .where(eq(matchParticipants.matchId, sm.id));

          const bronzePart = semiParts.find(
            (p) => p.registrationId && p.registrationId !== smResult.winnerRegistrationId,
          );
          if (bronzePart?.registrationId && podiumList.length < 3) {
            const bronzeDetails = await resolveParticipant(bronzePart.registrationId);
            podiumList.push({
              rank: 3,
              medal: "bronze",
              registrationId: bronzePart.registrationId,
              ...bronzeDetails,
            });
          }
        }
      }
    }
  }

  return c.json({
    tournamentId: tournament.id,
    tournamentName: tournament.name,
    game: tournament.game,
    format: tournament.format,
    status: tournament.status,
    isCompleted: tournament.status === "completed" || podiumList.length > 0,
    podium: podiumList,
  });
});

// ── Tournament Export Report (CSV / JSON Ready) ─────────────────────────

routes.get("/:organisationId/tournaments/:tournamentId/report", viewOperational, async (c) => {
  const orgId = c.get("organisation").id;
  const tournamentId = c.req.param("tournamentId");
  if (!isUuid(tournamentId)) return c.json({ error: "Invalid tournament UUID" }, 400);

  const [tourney] = await db
    .select()
    .from(tournaments)
    .where(and(eq(tournaments.id, tournamentId), eq(tournaments.organisationId, orgId)))
    .limit(1);

  if (!tourney) return c.json({ error: "Tournament not found" }, 404);

  const tourneyMatches = await db
    .select()
    .from(matches)
    .where(eq(matches.tournamentId, tournamentId))
    .orderBy(matches.matchNumber);

  const matchesReport = await Promise.all(
    tourneyMatches.map(async (m) => {
      const parts = await db
        .select()
        .from(matchParticipants)
        .where(eq(matchParticipants.matchId, m.id));

      const [res] = await db
        .select()
        .from(matchResults)
        .where(eq(matchResults.matchId, m.id))
        .limit(1);

      return {
        matchNumber: m.matchNumber,
        status: m.status,
        stationName: m.stationName,
        scheduledAt: m.scheduledAt,
        completedAt: m.completedAt,
        participant1Slot: parts.find((p) => p.slot === 1)?.registrationId || null,
        participant2Slot: parts.find((p) => p.slot === 2)?.registrationId || null,
        winnerRegistrationId: res?.winnerRegistrationId || null,
        scoreData: res?.scoreData || null,
        resultStatus: res?.status || "pending",
      };
    }),
  );

  return c.json({
    generatedAt: new Date().toISOString(),
    tournament: {
      id: tourney.id,
      name: tourney.name,
      game: tourney.game,
      format: tourney.format,
      entryType: tourney.entryType,
      status: tourney.status,
    },
    matches: matchesReport,
  });
});

// ── Campus Power Rankings & Elo Leaderboard ─────────────────────────────

routes.get("/:organisationId/leaderboard", viewOrg, async (c) => {
  const orgId = c.get("organisation").id;
  const game = c.req.query("game");

  const tourneyQuery = and(
    eq(tournaments.organisationId, orgId),
    game && game !== "all" ? eq(tournaments.game, game as any) : undefined,
  );
  const orgTourneys = await db.select().from(tournaments).where(tourneyQuery);
  if (orgTourneys.length === 0) {
    return c.json({ leaderboard: [] });
  }

  const tourneyIds = orgTourneys.map((t) => t.id);

  const completedMatches = await db
    .select({
      matchId: matches.id,
      tournamentId: matches.tournamentId,
      completedAt: matches.completedAt,
      winnerRegistrationId: matchResults.winnerRegistrationId,
      scoreData: matchResults.scoreData,
      status: matchResults.status,
    })
    .from(matches)
    .innerJoin(matchResults, eq(matches.id, matchResults.matchId))
    .where(
      and(
        inArray(matches.tournamentId, tourneyIds),
        eq(matches.status, "completed"),
        inArray(matchResults.status, ["verified", "corrected"]),
      ),
    )
    .orderBy(matches.completedAt);

  const regs = await db
    .select({
      id: tournamentRegistrations.id,
      tournamentId: tournamentRegistrations.tournamentId,
      entryType: tournamentRegistrations.entryType,
      participantUserId: tournamentRegistrations.participantUserId,
      teamId: tournamentRegistrations.teamId,
      displayName: playerProfiles.displayName,
      gamerTag: playerProfiles.gamerTag,
      avatarUrl: playerProfiles.avatarUrl,
      teamName: teams.name,
      teamTag: teams.tag,
    })
    .from(tournamentRegistrations)
    .leftJoin(playerProfiles, eq(tournamentRegistrations.participantUserId, playerProfiles.userId))
    .leftJoin(teams, eq(tournamentRegistrations.teamId, teams.id))
    .where(inArray(tournamentRegistrations.tournamentId, tourneyIds));

  const regMap = new Map(regs.map((r) => [r.id, r]));

  interface PlayerStats {
    key: string;
    entityType: "player" | "team";
    userId?: string;
    teamId?: string;
    displayName: string;
    gamerTag: string | null;
    avatarUrl: string | null;
    rating: number;
    matchesPlayed: number;
    wins: number;
    losses: number;
    draws: number;
    winRate: number;
    streak: string;
    recentOutcomes: ("W" | "L" | "D")[];
  }

  const statsMap = new Map<string, PlayerStats>();

  const matchIds = completedMatches.map((m) => m.matchId);
  const allParts = matchIds.length > 0
    ? await db.select().from(matchParticipants).where(inArray(matchParticipants.matchId, matchIds))
    : [];

  const partsByMatch = new Map<string, typeof allParts>();
  for (const p of allParts) {
    const list = partsByMatch.get(p.matchId) || [];
    list.push(p);
    partsByMatch.set(p.matchId, list);
  }

  for (const m of completedMatches) {
    const parts = partsByMatch.get(m.matchId) || [];
    const p1 = parts.find((p) => p.slot === 1)?.registrationId;
    const p2 = parts.find((p) => p.slot === 2)?.registrationId;
    if (!p1 || !p2) continue;

    const reg1 = regMap.get(p1);
    const reg2 = regMap.get(p2);
    if (!reg1 || !reg2) continue;

    const key1 = reg1.entryType === "team" ? reg1.teamId : reg1.participantUserId;
    const key2 = reg2.entryType === "team" ? reg2.teamId : reg2.participantUserId;
    if (!key1 || !key2 || key1 === key2) continue;

    if (!statsMap.has(key1)) {
      statsMap.set(key1, {
        key: key1,
        entityType: reg1.entryType === "team" ? "team" : "player",
        userId: reg1.participantUserId || undefined,
        teamId: reg1.teamId || undefined,
        displayName: reg1.teamName || reg1.displayName || "Player",
        gamerTag: reg1.teamTag || reg1.gamerTag,
        avatarUrl: reg1.avatarUrl,
        rating: 1200,
        matchesPlayed: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        winRate: 0,
        streak: "-",
        recentOutcomes: [],
      });
    }

    if (!statsMap.has(key2)) {
      statsMap.set(key2, {
        key: key2,
        entityType: reg2.entryType === "team" ? "team" : "player",
        userId: reg2.participantUserId || undefined,
        teamId: reg2.teamId || undefined,
        displayName: reg2.teamName || reg2.displayName || "Player",
        gamerTag: reg2.teamTag || reg2.gamerTag,
        avatarUrl: reg2.avatarUrl,
        rating: 1200,
        matchesPlayed: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        winRate: 0,
        streak: "-",
        recentOutcomes: [],
      });
    }

    const s1 = statsMap.get(key1)!;
    const s2 = statsMap.get(key2)!;

    const K = 32;
    const expected1 = 1 / (1 + Math.pow(10, (s2.rating - s1.rating) / 400));
    const expected2 = 1 - expected1;

    let score1 = 0.5;
    let score2 = 0.5;

    if (m.winnerRegistrationId === p1) {
      score1 = 1;
      score2 = 0;
      s1.wins++;
      s2.losses++;
      s1.recentOutcomes.push("W");
      s2.recentOutcomes.push("L");
    } else if (m.winnerRegistrationId === p2) {
      score1 = 0;
      score2 = 1;
      s2.wins++;
      s1.losses++;
      s2.recentOutcomes.push("W");
      s1.recentOutcomes.push("L");
    } else {
      s1.draws++;
      s2.draws++;
      s1.recentOutcomes.push("D");
      s2.recentOutcomes.push("D");
    }

    s1.matchesPlayed++;
    s2.matchesPlayed++;

    s1.rating = Math.round(s1.rating + K * (score1 - expected1));
    s2.rating = Math.round(s2.rating + K * (score2 - expected2));

    s1.winRate = Math.round((s1.wins / s1.matchesPlayed) * 100);
    s2.winRate = Math.round((s2.wins / s2.matchesPlayed) * 100);
  }

  for (const s of statsMap.values()) {
    if (s.recentOutcomes.length === 0) {
      s.streak = "-";
      continue;
    }
    const last = s.recentOutcomes[s.recentOutcomes.length - 1];
    let count = 0;
    for (let i = s.recentOutcomes.length - 1; i >= 0; i--) {
      if (s.recentOutcomes[i] === last) count++;
      else break;
    }
    s.streak = `${count}${last}`;
  }

  const leaderboard = Array.from(statsMap.values()).sort((a, b) => b.rating - a.rating);

  return c.json({
    game: game || "all",
    leaderboard,
  });
});

// ── Match Screenshot AI Verification & Elo Sync ──────────────────────────

routes.post("/:organisationId/analyzer/verify-match", verifyMatchAi, async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "Authentication required" }, 401);

  return c.json(
    {
      error:
        "Automated Elo updates from self-reported screenshots are disabled until referee review is wired. Submit official scores via Matches.",
    },
    409,
  );
});

// Server-side AI screenshot analysis proxy: protects GEMINI_API_KEY from browser exposure
routes.post("/:organisationId/analyzer/analyze", viewOrg, aiRateLimit, async (c) => {
  let body: unknown = {};
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  const validated = validateAiAnalyzePayload(body);
  if (!validated.ok) {
    const failure = validated as { ok: false; status: 400 | 413; error: string };
    return c.json({ error: failure.error }, failure.status);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return c.json({ error: "AI Analyzer service is not configured on the server." }, 503);
  }

  const isImageAnalysis = Boolean(validated.imageBase64);
  const modelChain = buildAiModelChain(process.env.GEMMA_MODEL, isImageAnalysis);

  const orgId = c.get("organisation").id;
  const hasPerm = c.get("hasPermission");
  const includeDrafts = typeof hasPerm === "function" ? hasPerm("events:update") : false;
  const liveContext = isImageAnalysis ? "" : await buildLivePlatformContext(orgId, includeDrafts);

  const contents: Array<{ role: "user" | "model"; parts: Array<Record<string, unknown>> }> = [];
  if (!isImageAnalysis && validated.history && validated.history.length > 0) {
    for (const turn of validated.history) {
      contents.push({ role: turn.role, parts: [{ text: turn.text }] });
    }
  }

  const finalTextPrompt = isImageAnalysis
    ? validated.prompt
    : [ONYX_SERVER_SYSTEM_INSTRUCTION, liveContext, `User Question: ${validated.prompt}`]
        .filter(Boolean)
        .join("\n\n");

  contents.push({
    role: "user",
    parts: [
      ...(isImageAnalysis
        ? [
            {
              inlineData: {
                mimeType: validated.mimeType,
                data: validated.imageBase64,
              },
            },
          ]
        : []),
      { text: finalTextPrompt },
    ],
  });

  const payload = {
    contents,
    generationConfig: {
      temperature: isImageAnalysis ? 0.1 : 0.3,
    },
  };

  const deadlineMs = Date.now() + 35_000;
  const perAttemptMs = isImageAnalysis ? 18_000 : 12_000;
  const attemptedModels: string[] = [];
  const failureStatuses: number[] = [];

  for (const model of modelChain) {
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs < 1500) break;

    attemptedModels.push(model);
    const timeoutMs = Math.min(perAttemptMs, remainingMs);
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.ok) {
        const data = (await response.json()) as Record<string, unknown>;
        return c.json({
          ...data,
          modelUsed: model,
          attemptedModels,
        });
      }

      failureStatuses.push(response.status);
      console.error("[AI PROXY ERROR]", { status: response.status, model, attempt: attemptedModels.length });

      // Invalid/unauthorized API key: stop immediately instead of wasting attempts on remaining models
      if (response.status === 401 || response.status === 403) {
        return c.json(
          {
            error: "AI Analyzer authentication failed on the server. Please verify the API key configuration.",
            attemptedModels,
          },
          502,
        );
      }

      // Retryable upstream statuses: fall back to the next model
      if ([404, 429, 500, 502, 503, 504].includes(response.status)) {
        continue;
      }

      return c.json(
        {
          error: `AI service rejected the request (HTTP ${response.status}).`,
          attemptedModels,
        },
        502,
      );
    } catch (err: unknown) {
      failureStatuses.push(504);
      console.error("[AI PROXY EXCEPTION]", {
        model,
        name: err instanceof Error ? err.name : "Unknown",
        attempt: attemptedModels.length,
      });
      continue;
    }
  }

  const allRateLimited =
    failureStatuses.length > 0 && failureStatuses.every((status) => status === 429);
  if (allRateLimited) {
    return c.json(
      {
        error: "All AI models are temporarily rate-limited. Please wait a minute and try again.",
        attemptedModels,
      },
      429,
    );
  }

  return c.json(
    {
      error:
        "AI Analyzer is temporarily unavailable across all backup models. Please try again shortly or record your official score via Matches.",
      attemptedModels,
    },
    503,
  );
});

export { routes as analyticsRoutes };
