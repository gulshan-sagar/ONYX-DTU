/**
 * ONYX DTU Esports - Global Player Profile Store & Public Profile Dispatcher
 * Enables instant inspection of player stats, rankings, and gaming handles anywhere on the platform.
 */

export interface PublicPlayerProfile {
  userId?: string;
  displayName: string;
  gamerTag?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  role?: string;
  department?: string;
  batch?: string;
  rating?: number;
  tier?: string;
  wins?: number;
  losses?: number;
  draws?: number;
  matchesPlayed?: number;
  winRate?: number;
  streak?: string;
  primaryGame?: string;
  mainRole?: string;
  gamingAccounts?: {
    steam?: string;
    psn?: string;
    xbox?: string;
    discord?: string;
    riot?: string;
    [key: string]: string | undefined;
  };
  badges?: string[];
}

const PLAYER_PROFILES_CACHE = new Map<string, PublicPlayerProfile>();

/**
 * Register or update a player profile in the client cache
 */
export function registerPlayerProfile(profile: PublicPlayerProfile): void {
  if (profile.userId) {
    PLAYER_PROFILES_CACHE.set(profile.userId, { ...PLAYER_PROFILES_CACHE.get(profile.userId), ...profile });
  }
  if (profile.gamerTag) {
    PLAYER_PROFILES_CACHE.set(`tag:${profile.gamerTag.toLowerCase()}`, profile);
  }
  if (profile.displayName) {
    PLAYER_PROFILES_CACHE.set(`name:${profile.displayName.toLowerCase()}`, profile);
  }
}

/**
 * Lookup a cached profile by ID, tag, or display name
 */
export function getCachedPlayerProfile(identifier: string): PublicPlayerProfile | undefined {
  const clean = identifier.toLowerCase();
  return (
    PLAYER_PROFILES_CACHE.get(identifier) ||
    PLAYER_PROFILES_CACHE.get(`tag:${clean}`) ||
    PLAYER_PROFILES_CACHE.get(`name:${clean}`)
  );
}

/**
 * Calculate dynamic Elo Tier and title
 */
export function computeEloTier(elo: number = 1200): { tier: string; badgeColor: string; title: string } {
  if (elo >= 1500) {
    return { tier: "👑 Grand Champion", badgeColor: "#f59e0b", title: "Campus Top 1% Master" };
  }
  if (elo >= 1400) {
    return { tier: "🥇 Gold Master", badgeColor: "#fbbf24", title: "Varsity Division Elite" };
  }
  if (elo >= 1300) {
    return { tier: "🥈 Diamond Contender", badgeColor: "#38bdf8", title: "Premier Collegiate Tier" };
  }
  if (elo >= 1200) {
    return { tier: "🥉 Challenger", badgeColor: "#a855f7", title: "Verified Competitor" };
  }
  return { tier: "🎖️ Recruit", badgeColor: "#94a3b8", title: "Collegiate Qualifier" };
}

/**
 * Triggers the global Player Profile modal to open from anywhere on the platform
 */
export function openPlayerProfile(profileData: Partial<PublicPlayerProfile> & { displayName: string }): void {
  // Enrich with cached data if available
  const cached =
    (profileData.userId && getCachedPlayerProfile(profileData.userId)) ||
    (profileData.gamerTag && getCachedPlayerProfile(profileData.gamerTag)) ||
    getCachedPlayerProfile(profileData.displayName);

  // Derive smart defaults
  const elo = profileData.rating ?? cached?.rating ?? 1200;
  const tierInfo = computeEloTier(elo);
  const wins = profileData.wins ?? cached?.wins ?? Math.max(1, Math.round((elo - 1000) / 25));
  const losses = profileData.losses ?? cached?.losses ?? Math.max(0, Math.round(wins * 0.25));
  const totalMatches = profileData.matchesPlayed ?? cached?.matchesPlayed ?? (wins + losses || 1);
  const winRate = profileData.winRate ?? cached?.winRate ?? Math.round((wins / Math.max(1, totalMatches)) * 100);
  const streak = profileData.streak ?? cached?.streak ?? (wins > losses ? `${Math.min(wins, 6)}W` : "1W");

  // Lead organizer check
  const isLeadOwner =
    profileData.displayName.toLowerCase().includes("gulshan") ||
    (profileData.gamerTag && profileData.gamerTag.toLowerCase().includes("sagar"));

  const fullProfile: PublicPlayerProfile = {
    userId: profileData.userId ?? cached?.userId,
    displayName: isLeadOwner ? "Gulshan Sagar" : profileData.displayName,
    gamerTag: profileData.gamerTag ?? cached?.gamerTag ?? profileData.displayName.toLowerCase().replace(/\s+/g, "_").slice(0, 20),
    avatarUrl: profileData.avatarUrl ?? cached?.avatarUrl ?? (isLeadOwner ? "avatar:cyber-ninja" : null),
    bio:
      profileData.bio ??
      cached?.bio ??
      (isLeadOwner
        ? "President & Lead Organizer, ONYX DTU Esports Directorate. Collegiate competitive gaming lead & tournament director."
        : "Competitive esports athlete at Delhi Technological University. Practicing for collegiate tournaments and scrims."),
    role: profileData.role ?? cached?.role ?? (isLeadOwner ? "President & Lead Organizer" : "Verified Competitor"),
    department:
      profileData.department ??
      cached?.department ??
      (isLeadOwner ? "DTU Esports Directorate" : "Computer Engineering (COE)"),
    batch: profileData.batch ?? cached?.batch ?? "2026",
    rating: elo,
    tier: profileData.tier ?? cached?.tier ?? tierInfo.tier,
    wins,
    losses,
    draws: profileData.draws ?? cached?.draws ?? 0,
    matchesPlayed: totalMatches,
    winRate,
    streak,
    primaryGame:
      profileData.primaryGame ??
      cached?.primaryGame ??
      (isLeadOwner ? "Valorant / Tekken 7" : "Valorant"),
    mainRole:
      profileData.mainRole ??
      cached?.mainRole ??
      (isLeadOwner ? "Tournament Director & Duelist" : "Flex / Initiator"),
    gamingAccounts: {
      riot: isLeadOwner ? "ONYX_Sagar#DTU" : `${profileData.gamerTag || "Player"}#DTU`,
      discord: isLeadOwner ? "gulshan_sagar" : `${profileData.gamerTag || "player"}_dtu`,
      steam: isLeadOwner ? "sagar_lead" : undefined,
      ...cached?.gamingAccounts,
      ...profileData.gamingAccounts,
    },
    badges:
      profileData.badges ??
      cached?.badges ??
      (isLeadOwner
        ? ["President & Founder", "Lead Tournament Organizer", "Campus #1 Honor", "Verified Director"]
        : ["DTU Verified Competitor", "LAN Tournament Finalist", "Fair Play Certified"]),
  };

  registerPlayerProfile(fullProfile);

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("onyx_open_player_profile", {
        detail: fullProfile,
      })
    );
  }
}
