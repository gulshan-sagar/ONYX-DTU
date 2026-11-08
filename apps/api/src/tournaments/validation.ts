export const SUPPORTED_GAMES = ["tekken7", "fc26", "mortal_kombat1"] as const;
export const SUPPORTED_FORMATS = ["single_elimination", "round_robin", "double_elimination"] as const;
export const ENTRY_TYPES = ["individual", "team"] as const;

export type SupportedGame = (typeof SUPPORTED_GAMES)[number];
export type SupportedFormat = (typeof SUPPORTED_FORMATS)[number];
export type EntryType = (typeof ENTRY_TYPES)[number];

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function slugifyTournamentName(value: string): string {
  return value.normalize("NFKD").toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 140);
}

export function parseOptionalDate(value: unknown): Date | null | undefined {
  if (value === undefined) return null;
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function isSupportedGame(value: unknown): value is SupportedGame {
  return typeof value === "string" && (SUPPORTED_GAMES as readonly string[]).includes(value);
}

export function isSupportedFormat(value: unknown): value is SupportedFormat {
  return typeof value === "string" && (SUPPORTED_FORMATS as readonly string[]).includes(value);
}

export function isEntryType(value: unknown): value is EntryType {
  return typeof value === "string" && (ENTRY_TYPES as readonly string[]).includes(value);
}
