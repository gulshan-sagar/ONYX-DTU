/* =========================================================================
   ONYX 2.0 — ADAPTIVE GAME THEME ENGINE
   Central typed configuration for contextual game identities.
   Each game provides accent colours, approved artwork paths, and metadata.
   Game themes overlay onto the global appearance (Light/Dark/System)
   without overriding global semantic states or ONYX brand elements.
   ========================================================================= */

export interface GameThemeConfig {
  /** Stable identifier matching the database/API game field */
  id: string;
  /** Human-readable display name */
  displayName: string;
  /** Compact 2-3 letter mark for tight spaces */
  shortMark: string;
  /** Hero artwork path */
  heroArtworkDark: string;
  heroArtworkLight: string;
  /** Primary contextual accent */
  accentLight: string;
  accentDark: string;
  /** Hover state of the accent */
  accentHoverLight: string;
  accentHoverDark: string;
  /** Subtle background accent area for the game */
  bgGradientLight: string;
  bgGradientDark: string;
  /** Border accent */
  borderLight: string;
  borderDark: string;
  /** Subtle glow */
  glowColor: string;
  /** Optional CSS filter or texture hint */
  texture?: string;
  /** Description for tooltips */
  description: string;
}

/**
 * Central game theme registry for all 8 supported games.
 */
export const GAME_THEMES: Record<string, GameThemeConfig> = {
  /* --- EA SPORTS FC 26 ------------------------------------------------- */
  fc26: {
    id: "fc26",
    displayName: "EA SPORTS FC 26",
    shortMark: "FC",
    heroArtworkDark: "/assets/games/fc26-hero.svg",
    heroArtworkLight: "/assets/games/fc26-hero.svg",
    accentLight: "#0E8A73",
    accentDark: "#06B6D4",
    accentHoverLight: "#0B7463",
    accentHoverDark: "#22D3EE",
    bgGradientLight: "linear-gradient(135deg, rgba(6,182,212,0.06) 0%, transparent 60%)",
    bgGradientDark: "linear-gradient(135deg, rgba(6,182,212,0.08) 0%, transparent 60%)",
    borderLight: "rgba(14,138,115,0.25)",
    borderDark: "rgba(6,182,212,0.25)",
    glowColor: "rgba(6,182,212,0.25)",
    description: "UEFA Champions League electric stadium cyan & pitch turf emerald",
  },

  /* --- Valorant -------------------------------------------------------- */
  valorant: {
    id: "valorant",
    displayName: "Valorant",
    shortMark: "VAL",
    heroArtworkDark: "/assets/games/valorant-hero.svg",
    heroArtworkLight: "/assets/games/valorant-hero.svg",
    accentLight: "#C63E4A",
    accentDark: "#FF4655",
    accentHoverLight: "#B5343F",
    accentHoverDark: "#FF6B77",
    bgGradientLight: "linear-gradient(135deg, rgba(198,62,74,0.06) 0%, transparent 60%)",
    bgGradientDark: "linear-gradient(135deg, rgba(255,70,85,0.08) 0%, transparent 60%)",
    borderLight: "rgba(198,62,74,0.25)",
    borderDark: "rgba(255,70,85,0.25)",
    glowColor: "rgba(255,70,85,0.25)",
    description: "Riot Games Radiant Strike crimson & tactical gunmetal",
  },

  /* --- Counter-Strike 2 ------------------------------------------------ */
  cs2: {
    id: "cs2",
    displayName: "Counter-Strike 2",
    shortMark: "CS2",
    heroArtworkDark: "/assets/games/cs2-hero.svg",
    heroArtworkLight: "/assets/games/cs2-hero.svg",
    accentLight: "#B8920A",
    accentDark: "#EAB308",
    accentHoverLight: "#A5830A",
    accentHoverDark: "#FACC15",
    bgGradientLight: "linear-gradient(135deg, rgba(184,146,10,0.06) 0%, transparent 60%)",
    bgGradientDark: "linear-gradient(135deg, rgba(234,179,8,0.08) 0%, transparent 60%)",
    borderLight: "rgba(184,146,10,0.25)",
    borderDark: "rgba(234,179,8,0.25)",
    glowColor: "rgba(234,179,8,0.25)",
    description: "Valve Source 2 tactical amber gold & defuse site Kevlar",
  },

  /* --- BGMI ------------------------------------------------------------- */
  bgmi: {
    id: "bgmi",
    displayName: "BGMI",
    shortMark: "BG",
    heroArtworkDark: "/assets/games/bgmi-hero.svg",
    heroArtworkLight: "/assets/games/bgmi-hero.svg",
    accentLight: "#5E9B12",
    accentDark: "#84CC16",
    accentHoverLight: "#4E8410",
    accentHoverDark: "#A3E635",
    bgGradientLight: "linear-gradient(135deg, rgba(94,155,18,0.06) 0%, transparent 60%)",
    bgGradientDark: "linear-gradient(135deg, rgba(132,204,22,0.08) 0%, transparent 60%)",
    borderLight: "rgba(94,155,18,0.25)",
    borderDark: "rgba(132,204,22,0.25)",
    glowColor: "rgba(132,204,22,0.25)",
    description: "Battlegrounds Erangel airdrop amber & victor camouflage",
  },

  /* --- Tekken 7 -------------------------------------------------------- */
  tekken7: {
    id: "tekken7",
    displayName: "Tekken 7",
    shortMark: "TK",
    heroArtworkDark: "/assets/games/tekken7-hero.svg",
    heroArtworkLight: "/assets/games/tekken7-hero.svg",
    accentLight: "#C78A0A",
    accentDark: "#F59E0B",
    accentHoverLight: "#B57D09",
    accentHoverDark: "#FBBF24",
    bgGradientLight: "linear-gradient(135deg, rgba(199,138,10,0.06) 0%, transparent 60%)",
    bgGradientDark: "linear-gradient(135deg, rgba(245,158,11,0.08) 0%, transparent 60%)",
    borderLight: "rgba(199,138,10,0.25)",
    borderDark: "rgba(245,158,11,0.25)",
    glowColor: "rgba(245,158,11,0.25)",
    description: "Mishima electric golden lightning & Iron Fist volcanic ember",
  },

  /* --- Rainbow Six Siege ----------------------------------------------- */
  r6_siege: {
    id: "r6_siege",
    displayName: "Rainbow Six Siege",
    shortMark: "R6",
    heroArtworkDark: "/assets/games/r6siege-hero.svg",
    heroArtworkLight: "/assets/games/r6siege-hero.svg",
    accentLight: "#0271A8",
    accentDark: "#0284C7",
    accentHoverLight: "#016290",
    accentHoverDark: "#38BDF8",
    bgGradientLight: "linear-gradient(135deg, rgba(2,113,168,0.06) 0%, transparent 60%)",
    bgGradientDark: "linear-gradient(135deg, rgba(2,132,199,0.08) 0%, transparent 60%)",
    borderLight: "rgba(2,113,168,0.25)",
    borderDark: "rgba(2,132,199,0.25)",
    glowColor: "rgba(2,132,199,0.25)",
    description: "Special forces breach navy & tactical defuser cyan",
  },

  /* --- F1 25 ------------------------------------------------------------ */
  f1_25: {
    id: "f1_25",
    displayName: "F1 25",
    shortMark: "F1",
    heroArtworkDark: "/assets/games/f125-hero.svg",
    heroArtworkLight: "/assets/games/f125-hero.svg",
    accentLight: "#B81840",
    accentDark: "#E11D48",
    accentHoverLight: "#A31538",
    accentHoverDark: "#F43F5E",
    bgGradientLight: "linear-gradient(135deg, rgba(184,24,64,0.06) 0%, transparent 60%)",
    bgGradientDark: "linear-gradient(135deg, rgba(225,29,72,0.08) 0%, transparent 60%)",
    borderLight: "rgba(184,24,64,0.25)",
    borderDark: "rgba(225,29,72,0.25)",
    glowColor: "rgba(225,29,72,0.25)",
    description: "Grand Prix pitlane carbon fiber, Pirelli racing red & aerodynamic velocity",
  },

  /* --- Mortal Kombat 1 ------------------------------------------------- */
  mortal_kombat1: {
    id: "mortal_kombat1",
    displayName: "Mortal Kombat 1",
    shortMark: "MK",
    heroArtworkDark: "/assets/games/mk1-hero.svg",
    heroArtworkLight: "/assets/games/mk1-hero.svg",
    accentLight: "#B32020",
    accentDark: "#DC2626",
    accentHoverLight: "#9E1B1B",
    accentHoverDark: "#EF4444",
    bgGradientLight: "linear-gradient(135deg, rgba(179,32,32,0.06) 0%, transparent 60%)",
    bgGradientDark: "linear-gradient(135deg, rgba(220,38,38,0.08) 0%, transparent 60%)",
    borderLight: "rgba(179,32,32,0.25)",
    borderDark: "rgba(220,38,38,0.25)",
    glowColor: "rgba(220,38,38,0.25)",
    description: "NetherRealm dragon blood, obsidian dragon smoke & crimson steel",
  },
};

/**
 * Resolves a game string (from tournament data, user selection, etc.)
 * to its theme configuration. Performs normalized matching against
 * both theme IDs and display names.
 */
export function resolveGameTheme(gameString: string | null | undefined): GameThemeConfig | null {
  if (!gameString) return null;

  const normalized = gameString.toLowerCase().trim();

  // Direct ID match
  if (GAME_THEMES[normalized]) return GAME_THEMES[normalized];

  // Fuzzy matching for common variations
  const matchMap: Record<string, string> = {
    "ea sports fc": "fc26",
    "ea fc": "fc26",
    "eafc": "fc26",
    "fc 26": "fc26",
    "ea sports fc 26": "fc26",
    fifa: "fc26",
    "counter strike": "cs2",
    "counter-strike": "cs2",
    counterstrike: "cs2",
    "counter strike 2": "cs2",
    csgo: "cs2",
    "battlegrounds mobile": "bgmi",
    "battlegrounds mobile india": "bgmi",
    "pubg mobile": "bgmi",
    pubg: "bgmi",
    tekken: "tekken7",
    "tekken 7": "tekken7",
    "rainbow six": "r6_siege",
    "rainbow six siege": "r6_siege",
    "r6 siege": "r6_siege",
    r6s: "r6_siege",
    siege: "r6_siege",
    "f1 25": "f1_25",
    "f1 2025": "f1_25",
    "formula 1": "f1_25",
    formula1: "f1_25",
    "mortal kombat": "mortal_kombat1",
    "mortal kombat 1": "mortal_kombat1",
    mk1: "mortal_kombat1",
    "mk 1": "mortal_kombat1",
  };

  for (const [key, themeId] of Object.entries(matchMap)) {
    if (normalized.includes(key)) return GAME_THEMES[themeId];
  }

  // Match against display names
  for (const theme of Object.values(GAME_THEMES)) {
    if (theme.displayName.toLowerCase().includes(normalized) ||
        normalized.includes(theme.displayName.toLowerCase())) {
      return theme;
    }
  }

  return null;
}

/**
 * Applies game theme CSS custom properties to a target element.
 * Call with null to clear game theming.
 */
export function applyGameThemeVars(
  element: HTMLElement,
  theme: GameThemeConfig | null,
  appearance: "light" | "dark"
) {
  if (!theme) {
    element.style.removeProperty("--onyx-game-accent");
    element.style.removeProperty("--onyx-game-accent-hover");
    element.style.removeProperty("--onyx-game-bg");
    element.style.removeProperty("--onyx-game-border");
    element.style.removeProperty("--onyx-game-glow");
    return;
  }

  const isLight = appearance === "light";
  element.style.setProperty("--onyx-game-accent", isLight ? theme.accentLight : theme.accentDark);
  element.style.setProperty("--onyx-game-accent-hover", isLight ? theme.accentHoverLight : theme.accentHoverDark);
  element.style.setProperty("--onyx-game-bg", isLight ? theme.bgGradientLight : theme.bgGradientDark);
  element.style.setProperty("--onyx-game-border", isLight ? theme.borderLight : theme.borderDark);
  element.style.setProperty("--onyx-game-glow", theme.glowColor);
}
