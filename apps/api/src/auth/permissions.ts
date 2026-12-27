import { createMiddleware } from "hono/factory";
import { and, eq } from "drizzle-orm";
import {
  db,
  organisationMemberships,
  organisations,
  type MembershipRole,
} from "@onyx/db";
import { auth } from "./index.js";
import { isUuid } from "./role-policy.js";

// ── Granular Centralized Permissions ─────────────────────────────────────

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
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<MembershipRole, readonly Permission[]> = {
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

/**
 * Resolves effective permissions for a member by taking default role permissions
 * and applying stored custom overrides (grants and restrictions).
 *
 * Rules:
 * 1. Owner always has all permissions; owner cannot be restricted.
 * 2. Overrides starting with '-' or '!' revoke that permission.
 * 3. Overrides starting with '+' or unprefixed grant that permission.
 * 4. Owner-exclusive permissions can NEVER be granted to non-owners, even via overrides.
 */
export function resolveUserPermissions(
  role: MembershipRole,
  customOverrides?: string[] | null,
): Set<Permission> {
  if (role === "owner") {
    return new Set<Permission>(PERMISSIONS);
  }

  const basePermissions = new Set<Permission>(DEFAULT_ROLE_PERMISSIONS[role] || []);

  if (!customOverrides || !Array.isArray(customOverrides)) {
    return basePermissions;
  }

  for (const rawEntry of customOverrides) {
    if (typeof rawEntry !== "string") continue;
    const trimmed = rawEntry.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith("-") || trimmed.startsWith("!")) {
      const permToRevoke = trimmed.slice(1) as Permission;
      basePermissions.delete(permToRevoke);
    } else {
      const permToGrant = (trimmed.startsWith("+") ? trimmed.slice(1) : trimmed) as Permission;
      // Owner-exclusive permissions cannot be granted to any non-owner
      if (OWNER_EXCLUSIVE_PERMISSIONS.includes(permToGrant)) {
        continue;
      }
      if (PERMISSIONS.includes(permToGrant)) {
        basePermissions.add(permToGrant);
      }
    }
  }

  return basePermissions;
}

/**
 * Checks whether a given role and overrides grant a specific permission.
 * Default-deny: returns false if not explicitly granted.
 */
export function hasPermission(
  role: MembershipRole,
  customOverrides: string[] | null | undefined,
  requiredPermission: Permission,
): boolean {
  if (role === "owner") return true;
  if (OWNER_EXCLUSIVE_PERMISSIONS.includes(requiredPermission)) return false;

  const permissions = resolveUserPermissions(role, customOverrides);
  return permissions.has(requiredPermission);
}

/**
 * Validates custom overrides to ensure all permissions exist and
 * no owner-exclusive permissions are being granted to a non-owner.
 */
export function validatePermissionOverrides(
  role: MembershipRole,
  overrides: string[],
): { valid: boolean; error?: string } {
  if (!Array.isArray(overrides)) {
    return { valid: false, error: "Permissions must be an array of strings." };
  }

  for (const item of overrides) {
    if (typeof item !== "string") {
      return { valid: false, error: "Each permission override must be a string." };
    }
    const clean = item.trim().replace(/^[-!+]/, "") as Permission;
    if (!PERMISSIONS.includes(clean)) {
      return { valid: false, error: `Invalid permission identifier: ${clean}` };
    }

    const isGrant = !item.trim().startsWith("-") && !item.trim().startsWith("!");
    if (isGrant && role !== "owner" && OWNER_EXCLUSIVE_PERMISSIONS.includes(clean)) {
      return {
        valid: false,
        error: `Owner-exclusive permission '${clean}' cannot be granted to role '${role}'.`,
      };
    }
  }

  return { valid: true };
}

// ── Context Variables ───────────────────────────────────────────────────

export type OrganisationAccessVariables = {
  organisationMembership: typeof organisationMemberships.$inferSelect;
  organisation: typeof organisations.$inferSelect;
  authenticatedUserId: string;
  effectivePermissions: Set<Permission>;
  hasPermission: (permission: Permission) => boolean;
};

// ── Middleware ──────────────────────────────────────────────────────────

/**
 * Centralized Granular Permission Middleware.
 * Enforces authentication, organisation active status, organisation membership,
 * and verifies that the effective permissions grant the required permission(s).
 * Default-deny: if permission is not granted, returns 403 Forbidden.
 */
export function requireOrganisationPermission(
  requiredPermissions: Permission | Permission[],
  options?: { requireAll?: boolean },
) {
  const perms = Array.isArray(requiredPermissions) ? requiredPermissions : [requiredPermissions];
  const requireAll = options?.requireAll ?? true;

  return createMiddleware<{ Variables: OrganisationAccessVariables }>(async (context, next) => {
    const session = await auth.api.getSession({ headers: context.req.raw.headers });

    if (!session) {
      return context.json({ error: "Authentication required." }, 401);
    }

    const organisationId = context.req.param("organisationId");
    if (!organisationId || !isUuid(organisationId)) {
      return context.json({ error: "A valid organisation UUID is required in the route." }, 400);
    }

    const [organisation] = await db
      .select()
      .from(organisations)
      .where(eq(organisations.id, organisationId))
      .limit(1);

    if (!organisation || organisation.status !== "active") {
      return context.json({ error: "Organisation not found or inactive." }, 404);
    }

    const [membership] = await db
      .select()
      .from(organisationMemberships)
      .where(
        and(
          eq(organisationMemberships.organisationId, organisationId),
          eq(organisationMemberships.userId, session.user.id),
        ),
      )
      .limit(1);

    if (!membership) {
      return context.json({ error: "You are not a member of this organisation." }, 403);
    }

    const effectivePermissions = resolveUserPermissions(membership.role, membership.permissions);
    const hasPermFn = (p: Permission) => effectivePermissions.has(p);

    const isAuthorized = requireAll
      ? perms.every((p) => effectivePermissions.has(p))
      : perms.some((p) => effectivePermissions.has(p));

    if (!isAuthorized) {
      return context.json({ error: "You do not have permission to access this organisation resource." }, 403);
    }

    context.set("organisationMembership", membership);
    context.set("organisation", organisation);
    context.set("authenticatedUserId", session.user.id);
    context.set("effectivePermissions", effectivePermissions);
    context.set("hasPermission", hasPermFn);
    await next();
  });
}

/**
 * Protect an organisation route using the signed-in user's membership role,
 * while ALSO enforcing stored custom permissions (grants and restrictions).
 *
 * If `requiredPermission` is provided:
 *   The user's effective permissions must include that permission.
 * If `requiredPermission` is not provided:
 *   The user's role must be in `allowedRoles`.
 */
export function requireOrganisationRole(
  allowedRoles: MembershipRole[],
  requiredPermission?: Permission,
) {
  return createMiddleware<{ Variables: OrganisationAccessVariables }>(async (context, next) => {
    const session = await auth.api.getSession({ headers: context.req.raw.headers });

    if (!session) {
      return context.json({ error: "Authentication required." }, 401);
    }

    const organisationId = context.req.param("organisationId");
    if (!organisationId || !isUuid(organisationId)) {
      return context.json({ error: "A valid organisation UUID is required in the route." }, 400);
    }

    const [organisation] = await db
      .select()
      .from(organisations)
      .where(eq(organisations.id, organisationId))
      .limit(1);

    if (!organisation || organisation.status !== "active") {
      return context.json({ error: "Organisation not found or inactive." }, 404);
    }

    const [membership] = await db
      .select()
      .from(organisationMemberships)
      .where(
        and(
          eq(organisationMemberships.organisationId, organisationId),
          eq(organisationMemberships.userId, session.user.id),
        ),
      )
      .limit(1);

    if (!membership) {
      return context.json({ error: "You are not a member of this organisation." }, 403);
    }

    const effectivePermissions = resolveUserPermissions(membership.role, membership.permissions);
    const hasPermFn = (p: Permission) => effectivePermissions.has(p);

    if (requiredPermission) {
      // Granular permission check: stored custom permissions enforced
      if (!effectivePermissions.has(requiredPermission)) {
        return context.json({ error: "You do not have permission to access this organisation resource." }, 403);
      }
    } else {
      // Role-based check
      if (!allowedRoles.includes(membership.role)) {
        return context.json({ error: "You do not have permission to access this organisation resource." }, 403);
      }
    }

    context.set("organisationMembership", membership);
    context.set("organisation", organisation);
    context.set("authenticatedUserId", session.user.id);
    context.set("effectivePermissions", effectivePermissions);
    context.set("hasPermission", hasPermFn);
    await next();
  });
}

/**
 * Strictly Owner-Exclusive Middleware.
 */
export function requireOwner() {
  return createMiddleware<{ Variables: OrganisationAccessVariables }>(async (context, next) => {
    const session = await auth.api.getSession({ headers: context.req.raw.headers });

    if (!session) {
      return context.json({ error: "Authentication required." }, 401);
    }

    const organisationId = context.req.param("organisationId");
    if (!organisationId || !isUuid(organisationId)) {
      return context.json({ error: "A valid organisation UUID is required in the route." }, 400);
    }

    const [organisation] = await db
      .select()
      .from(organisations)
      .where(eq(organisations.id, organisationId))
      .limit(1);

    if (!organisation || organisation.status !== "active") {
      return context.json({ error: "Organisation not found or inactive." }, 404);
    }

    const [membership] = await db
      .select()
      .from(organisationMemberships)
      .where(
        and(
          eq(organisationMemberships.organisationId, organisationId),
          eq(organisationMemberships.userId, session.user.id),
        ),
      )
      .limit(1);

    if (!membership || membership.role !== "owner") {
      return context.json({ error: "This operation is strictly reserved for the organisation owner." }, 403);
    }

    const effectivePermissions = resolveUserPermissions("owner", []);

    context.set("organisationMembership", membership);
    context.set("organisation", organisation);
    context.set("authenticatedUserId", session.user.id);
    context.set("effectivePermissions", effectivePermissions);
    context.set("hasPermission", (p: Permission) => effectivePermissions.has(p));
    await next();
  });
}
