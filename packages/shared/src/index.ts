export type ID = string;

export type OrganisationBranding = {
  displayName: string;
  shortName?: string;
  logoUrl?: string;
  tagline?: string;
  primaryColor: string;
  secondaryColor: string;
};

export type ApiError = {
  error: {
    code: string;
    message: string;
    requestId?: string;
  };
};

export const ORGANISATION_ROLES = [
  "owner",
  "admin",
  "organiser",
  "referee",
  "volunteer",
  "participant",
] as const;

export type OrganisationRole = (typeof ORGANISATION_ROLES)[number];

export const SUPPORTED_GAMES = [
  "tekken7",
  "fc26",
  "mortal_kombat1",
  "valorant",
  "cs2",
  "bgmi",
  "r6_siege",
  "f1_25",
] as const;

export type SupportedGame = (typeof SUPPORTED_GAMES)[number];

export interface GameCatalogEntry {
  id: SupportedGame;
  label: string;
  heroAsset: string;
  scoringKind: "best_of" | "goals" | "rounds" | "points";
}

export const GAME_CATALOG: Record<SupportedGame, GameCatalogEntry> = {
  tekken7: {
    id: "tekken7",
    label: "Tekken 7",
    heroAsset: "/assets/games/tekken7-hero.svg",
    scoringKind: "best_of",
  },
  fc26: {
    id: "fc26",
    label: "EA Sports FC 26",
    heroAsset: "/assets/games/fc26-hero.svg",
    scoringKind: "goals",
  },
  mortal_kombat1: {
    id: "mortal_kombat1",
    label: "Mortal Kombat 1",
    heroAsset: "/assets/games/mk1-hero.svg",
    scoringKind: "best_of",
  },
  valorant: {
    id: "valorant",
    label: "VALORANT",
    heroAsset: "/assets/games/valorant-hero.svg",
    scoringKind: "rounds",
  },
  cs2: {
    id: "cs2",
    label: "Counter-Strike 2",
    heroAsset: "/assets/games/cs2-hero.svg",
    scoringKind: "rounds",
  },
  bgmi: {
    id: "bgmi",
    label: "BGMI",
    heroAsset: "/assets/games/bgmi-hero.svg",
    scoringKind: "points",
  },
  r6_siege: {
    id: "r6_siege",
    label: "Rainbow Six Siege",
    heroAsset: "/assets/games/r6siege-hero.svg",
    scoringKind: "rounds",
  },
  f1_25: {
    id: "f1_25",
    label: "F1 25",
    heroAsset: "/assets/games/f125-hero.svg",
    scoringKind: "points",
  },
};

export function isSupportedGameId(value: unknown): value is SupportedGame {
  return (
    typeof value === "string" &&
    (SUPPORTED_GAMES as readonly string[]).includes(value)
  );
}
