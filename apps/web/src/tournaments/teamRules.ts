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

export function formatTeamSizeRuleLabel(rule: TeamSizeRule): string {
  if (rule === "even") return "Even Only";
  if (rule === "odd") return "Odd Only";
  return "Any Size";
}
