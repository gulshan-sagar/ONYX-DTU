// Game aliases and keywords mapping for intelligent matching
export interface GameAlias {
  games?: string[];
  keywords: string[];
  displayName: string;
}

export const GAME_ALIASES: Record<string, GameAlias> = {
  tekken: {
    games: ["tekken7"],
    keywords: ["tekken", "tekken 7", "tekken7", "iron fist"],
    displayName: "Tekken 7",
  },
  fc: {
    games: ["fc26"],
    keywords: ["fc26", "fc 26", "ea fc", "fifa", "premier league", "soccer", "football"],
    displayName: "EA Sports FC 26",
  },
  mk: {
    games: ["mortal_kombat1"],
    keywords: ["mk1", "mk", "mortal kombat", "mortal kombat 1", "mk 1"],
    displayName: "Mortal Kombat 1",
  },
  valorant: {
    keywords: ["valorant", "val", "vct", "spike rush"],
    displayName: "Valorant",
  },
  bgmi: {
    keywords: ["bgmi", "pubg", "battleground", "battlegrounds mobile india"],
    displayName: "BGMI",
  },
  cs2: {
    keywords: ["cs2", "cs:go", "csgo", "counter strike", "counter-strike", "counter strike 2"],
    displayName: "Counter-Strike 2",
  },
};

/**
 * Subsequence matching: returns true if all characters of needle appear in haystack in order
 */
export function isSubsequence(needle: string, haystack: string): boolean {
  if (!needle) return true;
  if (!haystack) return false;
  let nIdx = 0;
  let hIdx = 0;
  while (nIdx < needle.length && hIdx < haystack.length) {
    if (needle[nIdx] === haystack[hIdx]) {
      nIdx++;
    }
    hIdx++;
  }
  return nIdx === needle.length;
}

/**
 * Detect game aliases and keywords from a search query
 */
export function detectGameAliases(lowerQuery: string, words: string[]): { detectedGames: string[]; detectedKeywords: string[] } {
  const detectedGames: string[] = [];
  const detectedKeywords: string[] = [];

  for (const [, alias] of Object.entries(GAME_ALIASES)) {
    const matchesKeyword = alias.keywords.some((kw) =>
      lowerQuery.includes(kw) || words.some((w) => kw.includes(w) || w.includes(kw))
    );
    if (matchesKeyword) {
      if (alias.games) {
        detectedGames.push(...alias.games);
      }
      detectedKeywords.push(...alias.keywords);
    }
  }

  return { detectedGames, detectedKeywords };
}

/**
 * Compute player match score for ranking
 */
export function computePlayerScore(
  query: string,
  words: string[],
  player: { displayName?: string | null; gamerTag?: string | null; name?: string | null; bio?: string | null }
): number {
  const lowerQuery = query.toLowerCase();
  const handleQuery = lowerQuery.startsWith("@") ? lowerQuery.slice(1) : lowerQuery;
  const dName = (player.displayName || "").toLowerCase();
  const uName = (player.name || "").toLowerCase();
  const gTag = (player.gamerTag || "").toLowerCase();
  const bio = (player.bio || "").toLowerCase();

  let score = 0;

  // Exact match (supports optional leading '@' for unique usernames)
  if (
    dName === lowerQuery ||
    gTag === lowerQuery ||
    (handleQuery && gTag === handleQuery) ||
    uName === lowerQuery
  ) {
    score += 100;
  }
  // Starts with match
  else if (
    dName.startsWith(lowerQuery) ||
    gTag.startsWith(lowerQuery) ||
    (handleQuery && gTag.startsWith(handleQuery)) ||
    uName.startsWith(lowerQuery)
  ) {
    score += 60;
  }
  // Substring match
  else if (
    dName.includes(lowerQuery) ||
    gTag.includes(lowerQuery) ||
    (handleQuery && gTag.includes(handleQuery)) ||
    uName.includes(lowerQuery)
  ) {
    score += 40;
  }
  // Word matches
  else if (words.length > 0 && words.every((w) => dName.includes(w) || gTag.includes(w) || uName.includes(w))) {
    score += 30;
  }
  // Subsequence match (e.g. initials or partial sequences)
  else if (isSubsequence(lowerQuery, dName) || isSubsequence(lowerQuery, gTag) || isSubsequence(lowerQuery, uName)) {
    score += 20;
  }
  // Bio match
  else if (bio.includes(lowerQuery)) {
    score += 10;
  }

  return score;
}
