/**
 * ONYX-DTU Role-Based Access Control (RBAC) & Visibility Safeguards
 * 
 * Strict permission rules ensuring participants and volunteers cannot
 * create events or tournaments, and cannot access owner/admin operational tools.
 */

export type OnyxRole =
  | "owner"
  | "admin"
  | "organiser"
  | "referee"
  | "volunteer"
  | "participant"
  | "Esports Administrator"
  | "No organisation role"
  | string;

export function normalizeRole(role?: string | null): string {
  if (!role) return "participant";
  const r = role.toLowerCase().trim();
  if (r.includes("admin") || r.includes("administrator")) return "admin";
  if (r === "owner") return "owner";
  if (r === "organiser" || r === "organizer") return "organiser";
  if (r === "referee") return "referee";
  if (r === "volunteer") return "volunteer";
  if (r === "participant") return "participant";
  return r;
}

/**
 * Event & Tournament Creation:
 * ONLY Owner, Admin, and Organiser can create events or tournaments.
 * Participants and Volunteers are strictly FORBIDDEN.
 */
export function canCreateEvents(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "owner" || r === "admin" || r === "organiser";
}

/**
 * Broadcast Studio & OBS Overlays:
 * Restricted to Owner, Admin, Organiser, and dedicated production crew.
 * Participants and Volunteers cannot access broadcast desk controls.
 */
export function canAccessBroadcast(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "owner" || r === "admin" || r === "organiser";
}

/**
 * Organization Staff & Role Management:
 * Exclusively for Owner and Administrator.
 */
export function canManageStaff(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "owner" || r === "admin";
}

/**
 * Event Prize Pool & Reward Editing:
 * Exclusively for Owner and Administrator.
 * Participants, volunteers, referees, and organizers can view the prize pool
 * and reward games image, but only Owner and Admin can edit and upload rewards.
 */
export function canEditPrizePool(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "owner" || r === "admin";
}

/**
 * Physical Gaming Station Operations:
 * Accessible to Staff & Volunteers for LAN Arena assistance and player check-ins.
 * Hidden from general participants.
 */
export function canAccessGamingStations(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "owner" || r === "admin" || r === "organiser" || r === "volunteer" || r === "referee";
}

/**
 * Executive Analytics & Reports:
 * Exclusively for Owner and Administrator.
 */
export function canAccessAnalytics(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "owner" || r === "admin";
}

/**
 * Operational Calculators:
 * Exclusively for Staff (Owner, Admin, Organiser).
 */
export function canAccessCalculators(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "owner" || r === "admin" || r === "organiser";
}

/**
 * Match Result Verification & Bracket Progression:
 * Staff only (Owner, Admin, Organiser, Referee).
 * Participants can submit scores and dispute, but cannot verify their own brackets.
 */
export function canVerifyMatches(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "owner" || r === "admin" || r === "organiser" || r === "referee";
}

/**
 * Check if the user is a Participant (or unassigned campus player).
 */
export function isParticipantOnly(role?: string | null): boolean {
  const r = normalizeRole(role);
  return r === "participant" || r === "no organisation role" || !role;
}

/**
 * Formatted display title for a given role.
 */
export function getRoleBadgeLabel(role?: string | null): string {
  const r = normalizeRole(role);
  switch (r) {
    case "owner":
      return "Organisation Owner";
    case "admin":
      return "Administrator";
    case "organiser":
      return "Tournament Organiser";
    case "referee":
      return "Official Referee";
    case "volunteer":
      return "Operations Volunteer";
    case "participant":
    default:
      return "Campus Competitor";
  }
}
