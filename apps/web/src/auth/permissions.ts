/**
 * ONYX-DTU Centralized Role-Based Access Control (RBAC) & Visibility Safeguards
 *
 * Source of truth for frontend permission enforcement, aligned 1:1 with the backend API.
 * Uses a strict default-deny approach: any action or resource not explicitly permitted
 * remains hidden and forbidden.
 */

export const ORGANISATION_ROLES = [
  "owner",
  "admin",
  "organiser",
  "referee",
  "volunteer",
  "participant",
] as const;

export type OrganisationRole = (typeof ORGANISATION_ROLES)[number];

// Centralized Granular Permissions (Exact match with backend)
export const PERMISSIONS = [
  // Organisation
  "org:view",
  "org:update",
  "org:manage_security",
  "org:transfer_ownership",
  "org:delete",

  // Members & Roles
  "members:view",
  "members:view_players",
  "members:invite",
  "members:remove",
  "members:manage_roles",
  "members:manage_admins",
  "members:manage_permissions",

  // Events
  "events:view",
  "events:create",
  "events:update",
  "events:delete_draft",
  "events:publish",

  // Tournaments
  "tournaments:view",
  "tournaments:create",
  "tournaments:update",
  "tournaments:publish",
  "tournaments:delete",

  // Teams
  "teams:view",
  "teams:create",
  "teams:manage",

  // Registrations
  "registrations:view_own",
  "registrations:view_all",
  "registrations:create",
  "registrations:manage",

  // Matches & Fixtures
  "matches:view",
  "matches:generate_fixtures",
  "matches:reschedule",
  "matches:score_submit",
  "matches:score_verify",
  "matches:dispute",
  "matches:correct",

  // Stations & Ground Operations
  "stations:view",
  "stations:manage",
  "stations:assign",

  // Check-ins & Attendance
  "checkins:view",
  "checkins:record",
  "attendance:manage",

  // Announcements
  "announcements:view",
  "announcements:create",
  "announcements:delete",

  // Analytics & Reports
  "analytics:view_executive",
  "analytics:view_operational",
  "analytics:match_verify_ai",

  // Search
  "search:query",
  "search:players_full",

  // Integrations
  "integrations:manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/**
 * Operations strictly restricted to organisation owners.
 * These can NEVER be granted to administrators or other members via custom overrides.
 */
export const OWNER_EXCLUSIVE_PERMISSIONS: readonly Permission[] = [
  "org:manage_security",
  "org:transfer_ownership",
  "org:delete",
  "members:manage_roles",
  "members:manage_admins",
  "members:manage_permissions",
] as const;

/**
 * Default permissions granted by role before individual overrides.
 * Matches backend `DEFAULT_ROLE_PERMISSIONS` 1:1.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<OrganisationRole, readonly Permission[]> = {
  owner: PERMISSIONS,
  admin: [
    "org:view",
    "org:update",
    "members:view",
    "members:view_players",
    "members:invite",
    "members:remove",
    "events:view",
    "events:create",
    "events:update",
    "events:delete_draft",
    "events:publish",
    "tournaments:view",
    "tournaments:create",
    "tournaments:update",
    "tournaments:publish",
    "tournaments:delete",
    "teams:view",
    "teams:create",
    "teams:manage",
    "registrations:view_own",
    "registrations:view_all",
    "registrations:create",
    "registrations:manage",
    "matches:view",
    "matches:generate_fixtures",
    "matches:reschedule",
    "matches:score_submit",
    "matches:score_verify",
    "matches:dispute",
    "matches:correct",
    "stations:view",
    "stations:manage",
    "stations:assign",
    "checkins:view",
    "checkins:record",
    "attendance:manage",
    "announcements:view",
    "announcements:create",
    "announcements:delete",
    "analytics:view_executive",
    "analytics:view_operational",
    "analytics:match_verify_ai",
    "search:query",
    "search:players_full",
    "integrations:manage",
  ],
  organiser: [
    "org:view",
    "members:view_players",
    "events:view",
    "events:create",
    "events:update",
    "events:publish",
    "tournaments:view",
    "tournaments:create",
    "tournaments:update",
    "tournaments:publish",
    "tournaments:delete",
    "teams:view",
    "teams:create",
    "teams:manage",
    "registrations:view_own",
    "registrations:view_all",
    "registrations:create",
    "registrations:manage",
    "matches:view",
    "matches:generate_fixtures",
    "matches:reschedule",
    "matches:score_submit",
    "matches:score_verify",
    "matches:dispute",
    "stations:view",
    "stations:manage",
    "stations:assign",
    "checkins:view",
    "checkins:record",
    "attendance:manage",
    "announcements:view",
    "announcements:create",
    "announcements:delete",
    "analytics:view_operational",
    "analytics:match_verify_ai",
    "search:query",
    "search:players_full",
  ],
  referee: [
    "org:view",
    "members:view_players",
    "events:view",
    "tournaments:view",
    "teams:view",
    "teams:create",
    "registrations:view_own",
    "registrations:view_all",
    "registrations:create",
    "matches:view",
    "matches:reschedule",
    "matches:score_submit",
    "matches:score_verify",
    "matches:dispute",
    "stations:view",
    "stations:assign",
    "checkins:view",
    "announcements:view",
    "announcements:create",
    "analytics:view_operational",
    "analytics:match_verify_ai",
    "search:query",
    "search:players_full",
  ],
  volunteer: [
    "org:view",
    "members:view_players",
    "events:view",
    "tournaments:view",
    "teams:view",
    "teams:create",
    "registrations:view_own",
    "registrations:create",
    "matches:view",
    "stations:view",
    "stations:assign",
    "checkins:view",
    "checkins:record",
    "attendance:manage",
    "announcements:view",
    "analytics:view_operational",
    "search:query",
    "search:players_full",
  ],
  participant: [
    "org:view",
    "members:view_players",
    "events:view",
    "tournaments:view",
    "teams:view",
    "teams:create",
    "registrations:view_own",
    "registrations:create",
    "matches:view",
    "matches:dispute",
    "stations:view",
    "announcements:view",
    "search:query",
  ],
};

export interface PermissionContext {
  role?: string | null;
  permissions?: string[] | null;
  effectivePermissions?: string[] | null;
}

/**
 * Strict role normalization without loose substring matching.
 * Arbitrary role strings containing 'admin' or random input are NOT normalized into admin privileges.
 * Unknown or empty roles strictly fall back to 'participant'.
 */
export function normalizeRole(role?: string | null): OrganisationRole {
  if (!role) return "participant";
  const r = role.toLowerCase().trim();
  if (r === "owner") return "owner";
  if (r === "admin") return "admin";
  if (r === "organiser" || r === "organizer") return "organiser";
  if (r === "referee") return "referee";
  if (r === "volunteer") return "volunteer";
  if (r === "participant") return "participant";
  // Default deny: any other role string is treated as standard participant
  return "participant";
}

/**
 * Extracts a normalized role and permission arrays from either a PermissionContext object
 * or a raw role string.
 */
function extractContext(ctx: PermissionContext | string | null | undefined): {
  role: OrganisationRole;
  customOverrides?: string[] | null;
  backendEffective?: string[] | null;
} {
  if (!ctx) {
    return { role: "participant" };
  }
  if (typeof ctx === "string") {
    return { role: normalizeRole(ctx) };
  }
  return {
    role: normalizeRole(ctx.role),
    customOverrides: ctx.permissions,
    backendEffective: ctx.effectivePermissions,
  };
}

/**
 * Resolves effective permissions for a member by combining base role permissions,
 * custom overrides, or using backend-provided effective permissions with security guards.
 */
export function resolveEffectivePermissions(
  role: OrganisationRole,
  customOverrides?: string[] | null,
  backendEffective?: string[] | null,
): Set<Permission> {
  if (role === "owner") {
    return new Set<Permission>(PERMISSIONS);
  }

  // If backend provided effective permissions, sanitize them against owner-exclusive rules
  if (backendEffective && Array.isArray(backendEffective) && backendEffective.length > 0) {
    const validSet = new Set<Permission>();
    for (const p of backendEffective) {
      if ((PERMISSIONS as readonly string[]).includes(p)) {
        // Owner-exclusive permissions can NEVER be granted to non-owners
        if (!(OWNER_EXCLUSIVE_PERMISSIONS as readonly string[]).includes(p)) {
          validSet.add(p as Permission);
        }
      }
    }
    return validSet;
  }

  // Otherwise, compute from base role and overrides
  const base = new Set<Permission>(DEFAULT_ROLE_PERMISSIONS[role] || DEFAULT_ROLE_PERMISSIONS.participant);

  if (!customOverrides || !Array.isArray(customOverrides)) {
    return base;
  }

  for (const raw of customOverrides) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("-") || trimmed.startsWith("!")) {
      base.delete(trimmed.slice(1) as Permission);
    } else {
      const grant = (trimmed.startsWith("+") ? trimmed.slice(1) : trimmed) as Permission;
      if (!(OWNER_EXCLUSIVE_PERMISSIONS as readonly string[]).includes(grant)) {
        if ((PERMISSIONS as readonly string[]).includes(grant)) {
          base.add(grant);
        }
      }
    }
  }

  return base;
}

/**
 * Checks whether a given role/context grants a specific permission.
 * Default-deny: returns false if not explicitly granted.
 */
export function hasPermission(
  ctx: PermissionContext | string | null | undefined,
  requiredPermission: Permission,
): boolean {
  const { role, customOverrides, backendEffective } = extractContext(ctx);

  if (role === "owner") {
    return true;
  }

  // Owner-exclusive permissions can never be accessed by non-owners
  if (OWNER_EXCLUSIVE_PERMISSIONS.includes(requiredPermission)) {
    return false;
  }

  const effective = resolveEffectivePermissions(role, customOverrides, backendEffective);
  return effective.has(requiredPermission);
}

/**
 * Checks whether the context has ANY of the specified permissions.
 */
export function hasAnyPermission(
  ctx: PermissionContext | string | null | undefined,
  required: Permission[],
): boolean {
  return required.some((p) => hasPermission(ctx, p));
}

/**
 * Checks whether the context has ALL of the specified permissions.
 */
export function hasAllPermissions(
  ctx: PermissionContext | string | null | undefined,
  required: Permission[],
): boolean {
  return required.every((p) => hasPermission(ctx, p));
}

/**
 * Helper to get the normalized role from context or string.
 */
export function getRole(ctx: PermissionContext | string | null | undefined): OrganisationRole {
  return extractContext(ctx).role;
}

// ── Specific Feature & Module Guards ────────────────────────────────────────

/**
 * Event Creation & Management
 * Allowed: Owner, Admin, Organiser
 */
export function canCreateEvents(ctx: PermissionContext | string | null | undefined): boolean {
  return hasPermission(ctx, "events:create");
}

export function canManageEvents(ctx: PermissionContext | string | null | undefined): boolean {
  return hasPermission(ctx, "events:update");
}

/**
 * Tournament Creation & Management
 * Allowed: Owner, Admin, Organiser
 */
export function canCreateTournaments(ctx: PermissionContext | string | null | undefined): boolean {
  return hasPermission(ctx, "tournaments:create");
}

export function canManageTournaments(ctx: PermissionContext | string | null | undefined): boolean {
  return hasPermission(ctx, "tournaments:update");
}

/**
 * Live Broadcast Studio & OBS Overlays Desk
 * Allowed: Owner, Admin, Organiser
 * Forbidden: Referee, Volunteer, Participant
 */
export function canAccessBroadcast(ctx: PermissionContext | string | null | undefined): boolean {
  const role = getRole(ctx);
  if (role === "participant" || role === "volunteer" || role === "referee") {
    return false;
  }
  return hasPermission(ctx, "tournaments:update");
}

/**
 * Staff & Organisation Team Management Tab
 * Allowed: Owner, Admin
 * Forbidden: Organiser, Referee, Volunteer, Participant
 */
export function canManageStaff(ctx: PermissionContext | string | null | undefined): boolean {
  const role = getRole(ctx);
  if (role !== "owner" && role !== "admin") {
    return false;
  }
  return hasPermission(ctx, "members:invite") || hasPermission(ctx, "members:manage_roles");
}

/**
 * Role Designation Changes & Permissions Overrides
 * STRICTLY OWNER ONLY. Admins cannot change roles or designations.
 */
export function canManageRoles(ctx: PermissionContext | string | null | undefined): boolean {
  return getRole(ctx) === "owner" && hasPermission(ctx, "members:manage_roles");
}

/**
 * Administrator Appointment & Removal
 * STRICTLY OWNER ONLY. Admins cannot appoint or remove other admins.
 */
export function canManageAdmins(ctx: PermissionContext | string | null | undefined): boolean {
  return getRole(ctx) === "owner" && hasPermission(ctx, "members:manage_admins");
}

/**
 * Custom Permission Overrides Configuration
 * STRICTLY OWNER ONLY.
 */
export function canManagePermissions(ctx: PermissionContext | string | null | undefined): boolean {
  return getRole(ctx) === "owner" && hasPermission(ctx, "members:manage_permissions");
}

/**
 * Organisation Ownership Transfer & Deletion
 * STRICTLY OWNER ONLY.
 */
export function canTransferOwnership(ctx: PermissionContext | string | null | undefined): boolean {
  return getRole(ctx) === "owner" && hasPermission(ctx, "org:transfer_ownership");
}

/**
 * Event Prize Pool & Reward Editing
 * Allowed: Owner and Admin only.
 * Organisers, Referees, Volunteers, and Participants can VIEW rewards but cannot edit them.
 */
export function canEditPrizePool(ctx: PermissionContext | string | null | undefined): boolean {
  const role = getRole(ctx);
  return (role === "owner" || role === "admin") && hasPermission(ctx, "tournaments:update");
}

/**
 * Physical Gaming Station Operations & LAN Desk
 * Allowed: Owner, Admin, Organiser, Referee, Volunteer
 * Forbidden: Participant
 */
export function canAccessGamingStations(ctx: PermissionContext | string | null | undefined): boolean {
  const role = getRole(ctx);
  if (role === "participant") return false;
  return hasAnyPermission(ctx, ["stations:view", "stations:manage", "stations:assign"]);
}

export function canManageGamingStations(ctx: PermissionContext | string | null | undefined): boolean {
  return hasPermission(ctx, "stations:manage");
}

/**
 * Executive Analytics & Financial Reports
 * Allowed: Owner and Admin only.
 */
export function canAccessAnalytics(ctx: PermissionContext | string | null | undefined): boolean {
  return hasPermission(ctx, "analytics:view_executive");
}

/**
 * Operational Calculators
 * Allowed: Staff (Owner, Admin, Organiser).
 */
export function canAccessCalculators(ctx: PermissionContext | string | null | undefined): boolean {
  const role = getRole(ctx);
  if (role === "participant" || role === "volunteer" || role === "referee") {
    return false;
  }
  return hasPermission(ctx, "matches:generate_fixtures");
}

/**
 * Match Verification & Bracket Progression
 * Allowed: Owner, Admin, Organiser, Referee.
 * Forbidden: Volunteer, Participant.
 */
export function canVerifyMatches(ctx: PermissionContext | string | null | undefined): boolean {
  return hasPermission(ctx, "matches:score_verify");
}

/**
 * QR Check In Desk & Current Check Ins Manager
 * Strictly allowed: Owner, Admin, Volunteer ONLY.
 */
export function canAccessQrCheckIn(ctx: PermissionContext | string | null | undefined): boolean {
  const role = getRole(ctx);
  return role === "owner" || role === "admin" || role === "volunteer";
}

/**
 * Attendance & Player Check-ins
 * Allowed: Volunteer, Organiser, Admin, Owner.
 */
export function canRecordAttendance(ctx: PermissionContext | string | null | undefined): boolean {
  return hasAnyPermission(ctx, ["checkins:record", "attendance:manage"]);
}

/**
 * AI Match Analyzer Dispute Review & Resolution
 * Allowed: Owner, Admin, Organiser, Referee.
 */
export function canReviewDisputes(ctx: PermissionContext | string | null | undefined): boolean {
  return hasPermission(ctx, "analytics:match_verify_ai");
}

/**
 * Check if the user is strictly a Participant.
 */
export function isParticipantOnly(ctx: PermissionContext | string | null | undefined): boolean {
  return getRole(ctx) === "participant";
}

/**
 * Page-level Access Control (Centralized Route Guard)
 * Default-deny: returns false if not explicitly allowed for the role/context.
 */
export function canAccessPage(
  ctx: PermissionContext | string | null | undefined,
  page: string,
): boolean {
  switch (page) {
    case "Overview":
    case "Events":
    case "Tournaments":
    case "Matches":
    case "Leaderboard":
    case "Players":
    case "AI Match Analyzer":
    case "Settings":
    case "Playground":
    case "Terms of Service":
    case "Privacy Policy":
      return true;
    case "Broadcast Studio":
      return canAccessBroadcast(ctx);
    case "Team & permissions":
      return canManageStaff(ctx);
    case "Gaming stations":
      return canAccessGamingStations(ctx);
    case "QR Check In":
      return canAccessQrCheckIn(ctx);
    case "Calculators":
      return canAccessCalculators(ctx);
    case "Analytics":
      return canAccessAnalytics(ctx);
    default:
      return false;
  }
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

/**
 * Human-readable description of role scope for access-denied screens and tooltips.
 */
export function getRequiredRoleDescription(page: string): string {
  switch (page) {
    case "Broadcast Studio":
      return "Broadcast Directors, Tournament Organisers & Administrators";
    case "Team & permissions":
      return "Organisation Owners and Administrators";
    case "Analytics":
      return "Organisation Owners & Administrators";
    case "Gaming stations":
      return "Tournament Staff, Referees & Operations Volunteers";
    case "QR Check In":
      return "Organisation Owners, Administrators & Volunteers";
    case "Calculators":
      return "Tournament Organisers & Administrators";
    default:
      return "Authorised Organisation Staff";
  }
}
