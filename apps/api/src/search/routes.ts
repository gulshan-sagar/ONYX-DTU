import { Hono } from "hono";
import { and, desc, eq, ilike, ne, or, sql } from "drizzle-orm";
import {
  db,
  events,
  organisationMemberships,
  organisations,
  playerProfiles,
  tournaments,
  user,
} from "@onyx/db";
import { auth } from "../auth/index.js";
import { isUuid } from "../auth/role-policy.js";
import {
  requireOrganisationPermission,
  resolveUserPermissions,
} from "../auth/permissions.js";

export const searchRoutes = new Hono();

import {
  GAME_ALIASES,
  isSubsequence,
  detectGameAliases,
  computePlayerScore,
} from "./helpers.js";

export interface SearchOptions {
  allowFullPlayerInfo?: boolean;
  isManagement?: boolean;
}

/**
 * Shared authenticated search handler for both /:organisationId/search and /search.
 * Player results are sanitized unless the caller holds the 'search:players_full' permission.
 * Draft events and tournaments are hidden from non-management members (participants).
 */
// Short permission-scoped in-memory cache so repeated/backspaced searches return immediately
const SEARCH_TTL_MS = 10_000;
const SEARCH_CACHE_MAX = 120;
const apiSearchCache = new Map<string, { ts: number; payload: unknown }>();

export async function performGlobalSearch(
  rawQuery: string,
  orgId: string,
  limit: number = 15,
  options: SearchOptions = {},
) {
  const query = rawQuery.trim().slice(0, 100);
  const lowerQuery = query.toLowerCase();

  if (!query) {
    return {
      query: "",
      counts: { events: 0, tournaments: 0, players: 0, total: 0 },
      results: { events: [], tournaments: [], players: [] },
    };
  }

  const cacheKey = `${orgId}|${options.allowFullPlayerInfo ? 1 : 0}|${options.isManagement ? 1 : 0}|${limit}|${lowerQuery}`;
  const cached = apiSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < SEARCH_TTL_MS) {
    return cached.payload as {
      query: string;
      counts: { events: number; tournaments: number; players: number; total: number };
      results: { events: any[]; tournaments: any[]; players: any[] };
    };
  }

  const words = lowerQuery.split(/\s+/).filter(Boolean);
  const escapeLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");
  const term = `%${escapeLike(lowerQuery)}%`;

  // Detect which game(s) or keywords the user is searching for
  const { detectedGames, detectedKeywords } = detectGameAliases(lowerQuery, words);

  // --- 1. EVENTS SEARCH ---
  const eventConditions = [
    ilike(events.name, term),
    ilike(events.slug, term),
    ilike(events.description, term),
    ilike(events.venueName, term),
    ilike(events.rules, term),
  ];

  for (const w of words) {
    if (w.length >= 2) {
      eventConditions.push(
        ilike(events.name, `%${w}%`),
        ilike(events.description, `%${w}%`),
        ilike(events.venueName, `%${w}%`),
      );
    }
  }

  for (const kw of detectedKeywords) {
    eventConditions.push(
      ilike(events.name, `%${kw}%`),
      ilike(events.description, `%${kw}%`),
    );
  }

  const baseEventFilters = [
    eq(events.organisationId, orgId),
    or(...eventConditions),
  ];

  // Non-management members can only view non-draft events
  if (!options.isManagement) {
    baseEventFilters.push(ne(events.status, "draft"));
  }

  const eventsQuery = db
    .select({
      id: events.id,
      organisationId: events.organisationId,
      name: events.name,
      slug: events.slug,
      description: events.description,
      status: events.status,
      mode: events.mode,
      venueName: events.venueName,
      venueAddress: events.venueAddress,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      capacity: events.capacity,
      publishedAt: events.publishedAt,
    })
    .from(events)
    .where(and(...baseEventFilters))
    .limit(limit);

  // --- 2. TOURNAMENTS SEARCH ---
  const tournamentConditions = [
    ilike(tournaments.name, term),
    ilike(tournaments.slug, term),
    sql`${tournaments.game}::text ILIKE ${term}`,
    sql`${tournaments.settings}::text ILIKE ${term}`,
  ];

  for (const w of words) {
    if (w.length >= 2) {
      tournamentConditions.push(
        ilike(tournaments.name, `%${w}%`),
        sql`${tournaments.settings}::text ILIKE ${`%${w}%`}`,
      );
    }
  }

  for (const g of detectedGames) {
    tournamentConditions.push(sql`${tournaments.game}::text = ${g}`);
  }

  for (const kw of detectedKeywords) {
    tournamentConditions.push(
      ilike(tournaments.name, `%${kw}%`),
      sql`${tournaments.settings}::text ILIKE ${`%${kw}%`}`,
    );
  }

  const baseTournamentFilters = [
    eq(tournaments.organisationId, orgId),
    or(
      ...tournamentConditions,
      ilike(events.name, term),
    ),
  ];

  // Non-management members can only view non-draft tournaments
  if (!options.isManagement) {
    baseTournamentFilters.push(ne(tournaments.status, "draft"));
  }

  const tournamentsQuery = db
    .select({
      id: tournaments.id,
      organisationId: tournaments.organisationId,
      eventId: tournaments.eventId,
      name: tournaments.name,
      slug: tournaments.slug,
      game: tournaments.game,
      format: tournaments.format,
      entryType: tournaments.entryType,
      status: tournaments.status,
      capacity: tournaments.capacity,
      minTeamSize: tournaments.minTeamSize,
      maxTeamSize: tournaments.maxTeamSize,
      registrationOpensAt: tournaments.registrationOpensAt,
      registrationClosesAt: tournaments.registrationClosesAt,
      settings: tournaments.settings,
      eventName: events.name,
    })
    .from(tournaments)
    .leftJoin(events, eq(events.id, tournaments.eventId))
    .where(and(...baseTournamentFilters))
    .limit(limit);

  // --- 3. PLAYERS SEARCH (runs concurrently with events & tournaments!) ---
  const playersQuery =
    query.length >= 2
      ? db
          .select({
            userId: organisationMemberships.userId,
            role: organisationMemberships.role,
            name: user.name,
            displayName: sql<string>`COALESCE(${playerProfiles.displayName}, ${user.name})`,
            gamerTag: playerProfiles.gamerTag,
            avatarUrl: playerProfiles.avatarUrl,
            bio: playerProfiles.bio,
            gamingAccounts: playerProfiles.gamingAccounts,
          })
          .from(organisationMemberships)
          .innerJoin(user, eq(user.id, organisationMemberships.userId))
          .leftJoin(playerProfiles, eq(playerProfiles.userId, organisationMemberships.userId))
          .where(eq(organisationMemberships.organisationId, orgId))
      : Promise.resolve([]);

  const [rawEvents, rawTournaments, rawPlayers] = await Promise.all([
    eventsQuery,
    tournamentsQuery,
    playersQuery,
  ]);

  let playersList: any[] = [];
  if (query.length >= 2) {
    playersList = rawPlayers
      .map((p) => {
        const score = computePlayerScore(lowerQuery, words, p);
        if (options.allowFullPlayerInfo) {
          return { ...p, score };
        }
        // Sanitize for ordinary participants: hide internal userId, role, and private accounts
        return {
          displayName: p.displayName,
          gamerTag: p.gamerTag,
          avatarUrl: p.avatarUrl,
          bio: p.bio,
          score,
        };
      })
      .filter((p) => p.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  // Score & sort events
  const scoredEvents = rawEvents
    .map((e) => {
      const eName = e.name.toLowerCase();
      const eDesc = (e.description || "").toLowerCase();
      let score = 0;
      if (eName === lowerQuery) score += 100;
      else if (eName.startsWith(lowerQuery)) score += 60;
      else if (eName.includes(lowerQuery)) score += 40;
      else if (words.every((w) => eName.includes(w) || eDesc.includes(w))) score += 30;
      else score += 10;
      return { ...e, score };
    })
    .sort((a, b) => b.score - a.score);

  // Score & sort tournaments
  const scoredTournaments = rawTournaments
    .map((t) => {
      const tName = t.name.toLowerCase();
      const tGame = t.game.toLowerCase();
      const settingsStr = JSON.stringify(t.settings || {}).toLowerCase();
      let score = 0;
      if (tName === lowerQuery) score += 100;
      else if (tName.startsWith(lowerQuery)) score += 60;
      else if (tName.includes(lowerQuery)) score += 40;
      else if (detectedGames.includes(t.game)) score += 35;
      else if (words.every((w) => tName.includes(w) || settingsStr.includes(w) || tGame.includes(w))) score += 30;
      else score += 10;

      let gameTitle = t.game as string;
      if (t.settings && typeof t.settings === "object" && "gameTitle" in t.settings) {
        gameTitle = String(t.settings.gameTitle);
      } else if (t.game === "tekken7") {
        gameTitle = "Tekken 7";
      } else if (t.game === "fc26") {
        gameTitle = "EA Sports FC 26";
      } else if (t.game === "mortal_kombat1") {
        gameTitle = "Mortal Kombat 1";
      }

      return { ...t, gameTitle, score };
    })
    .sort((a, b) => b.score - a.score);

  const payload = {
    query,
    counts: {
      events: scoredEvents.length,
      tournaments: scoredTournaments.length,
      players: playersList.length,
      total: scoredEvents.length + scoredTournaments.length + playersList.length,
    },
    results: {
      events: scoredEvents,
      tournaments: scoredTournaments,
      players: playersList,
    },
  };

  if (apiSearchCache.size >= SEARCH_CACHE_MAX) {
    const oldest = apiSearchCache.keys().next().value;
    if (oldest !== undefined) apiSearchCache.delete(oldest);
  }
  apiSearchCache.set(cacheKey, { ts: Date.now(), payload });

  return payload;
}

// 1. Scoped route: GET /api/organisations/:organisationId/search?q=...
searchRoutes.get("/:organisationId/search", requireOrganisationPermission("search:query"), async (c) => {
  const org = c.get("organisation");
  const membership = c.get("organisationMembership");
  const hasFullPlayerInfo = c.get("hasPermission")("search:players_full");
  const isManagement = ["owner", "admin", "organiser"].includes(membership.role);

  const q = c.req.query("q") ?? "";
  const parsedLimit = Number(c.req.query("limit") ?? 15);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(1, Math.floor(parsedLimit)), 50) : 15;

  const data = await performGlobalSearch(q, org.id, limit, {
    allowFullPlayerInfo: hasFullPlayerInfo,
    isManagement,
  });

  return c.json(data);
});

// 2. Global route: GET /api/search?q=...&organisationId=...
// Strictly authenticated and requires membership in the specified organisationId.
export const globalSearchRoutes = new Hono();

globalSearchRoutes.get("/search", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Authentication required." }, 401);
  }

  const orgId = c.req.query("organisationId");
  if (!orgId || !isUuid(orgId)) {
    return c.json({ error: "A valid organisationId query parameter is required." }, 400);
  }

  const [organisation] = await db
    .select({ id: organisations.id, status: organisations.status })
    .from(organisations)
    .where(eq(organisations.id, orgId))
    .limit(1);

  if (!organisation || organisation.status !== "active") {
    return c.json({ error: "Organisation not found or inactive." }, 404);
  }

  const [membership] = await db
    .select()
    .from(organisationMemberships)
    .where(
      and(
        eq(organisationMemberships.organisationId, orgId),
        eq(organisationMemberships.userId, session.user.id),
      ),
    )
    .limit(1);

  if (!membership) {
    return c.json({ error: "You are not a member of this organisation." }, 403);
  }

  const permissions = resolveUserPermissions(membership.role, membership.permissions);
  if (!permissions.has("search:query")) {
    return c.json({ error: "You do not have permission to search in this organisation." }, 403);
  }

  const hasFullPlayerInfo = permissions.has("search:players_full");
  const isManagement = ["owner", "admin", "organiser"].includes(membership.role);

  const q = c.req.query("q") ?? "";
  const parsedLimit = Number(c.req.query("limit") ?? 15);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(1, Math.floor(parsedLimit)), 50) : 15;

  const data = await performGlobalSearch(q, orgId, limit, {
    allowFullPlayerInfo: hasFullPlayerInfo,
    isManagement,
  });

  return c.json(data);
});
