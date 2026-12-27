export type TeamSizeRule = "any" | "even" | "odd";

export function normalizeTeamSizeRule(value: unknown): TeamSizeRule {
  if (value === "even" || value === "odd") return value;
  return "any";
}

export function matchesTeamSizeRule(size: number, rule: TeamSizeRule): boolean {
  if (rule === "even") return size % 2 === 0;
  if (rule === "odd") return size % 2 === 1;
  return true;
}

export function getValidTeamSizes(min: number, max: number, rule: TeamSizeRule): number[] {
  const safeMin = Math.max(2, Math.floor(min));
  const safeMax = Math.max(safeMin, Math.floor(max));
  const result: number[] = [];
  for (let n = safeMin; n <= safeMax; n += 1) {
    if (matchesTeamSizeRule(n, rule)) {
      result.push(n);
    }
  }
  return result;
}

export function describeTeamSizeRule(rule: TeamSizeRule): string {
  if (rule === "even") return "Even numbers only (e.g., 2, 4, 6)";
  if (rule === "odd") return "Odd numbers only (e.g., 3, 5, 7)";
  return "Any count within range";
}

export function isLikelyEmailAddress(query: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(query.trim());
}
