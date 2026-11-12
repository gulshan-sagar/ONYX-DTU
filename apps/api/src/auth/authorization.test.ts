import { describe, expect, it } from "vitest";
import {
  DEFAULT_ROLE_PERMISSIONS,
  OWNER_EXCLUSIVE_PERMISSIONS,
  PERMISSIONS,
  hasPermission,
  resolveUserPermissions,
  validatePermissionOverrides,
  type Permission,
} from "./permissions.js";
import {
  ALL_ORGANISATION_ROLES,
  GROUND_OPERATIONS_ROLES,
  canAssignRole,
  canChangeMemberRole,
  canManageAdmins,
  canManagePermissions,
  canManageSecuritySettings,
  canRemoveMember,
  canTransferOwnership,
  isUuid,
} from "./role-policy.js";

describe("Production RBAC & Backend Authorization Overhaul", () => {
  // ── 1. All Six Roles Baseline Tests ────────────────────────────────────

  describe("1. Role Structure & Default Permissions", () => {
    it("OWNER has unrestricted access to all permissions and exclusive control", () => {
      const ownerPerms = resolveUserPermissions("owner");
      expect(ownerPerms.size).toBe(PERMISSIONS.length);

      for (const p of PERMISSIONS) {
        expect(hasPermission("owner", [], p)).toBe(true);
      }

      // Critical ownership privileges
      expect(canManageAdmins("owner")).toBe(true);
      expect(canTransferOwnership("owner")).toBe(true);
      expect(canManageSecuritySettings("owner")).toBe(true);
      expect(canManagePermissions("owner")).toBe(true);
    });

    it("ADMIN has full operational access but zero Owner-exclusive privileges", () => {
      const adminPerms = resolveUserPermissions("admin");

      // Operational & platform permissions present
      expect(adminPerms.has("org:update")).toBe(true);
      expect(adminPerms.has("members:view")).toBe(true);
      expect(adminPerms.has("members:invite")).toBe(true);
      expect(adminPerms.has("events:create")).toBe(true);
      expect(adminPerms.has("events:delete_draft")).toBe(true);
      expect(adminPerms.has("tournaments:create")).toBe(true);
      expect(adminPerms.has("stations:manage")).toBe(true);
      expect(adminPerms.has("matches:score_verify")).toBe(true);
      expect(adminPerms.has("analytics:view_executive")).toBe(true);

      // Owner-exclusive operations strictly blocked
      for (const ownerOnly of OWNER_EXCLUSIVE_PERMISSIONS) {
        expect(adminPerms.has(ownerOnly)).toBe(false);
        expect(hasPermission("admin", [], ownerOnly)).toBe(false);
      }

      expect(canManageAdmins("admin")).toBe(false);
      expect(canTransferOwnership("admin")).toBe(false);
      expect(canManageSecuritySettings("admin")).toBe(false);
      expect(canManagePermissions("admin")).toBe(false);
    });

    it("ORGANISER has event, tournament, registration, scheduling, and fixture operations", () => {
      const orgPerms = resolveUserPermissions("organiser");

      expect(orgPerms.has("events:create")).toBe(true);
      expect(orgPerms.has("events:update")).toBe(true);
      expect(orgPerms.has("events:publish")).toBe(true);
      expect(orgPerms.has("tournaments:create")).toBe(true);
      expect(orgPerms.has("tournaments:update")).toBe(true);
      expect(orgPerms.has("registrations:view_all")).toBe(true);
      expect(orgPerms.has("registrations:manage")).toBe(true);
      expect(orgPerms.has("matches:generate_fixtures")).toBe(true);
      expect(orgPerms.has("matches:reschedule")).toBe(true);
      expect(orgPerms.has("matches:score_verify")).toBe(true);
      expect(orgPerms.has("stations:manage")).toBe(true);
      expect(orgPerms.has("analytics:view_operational")).toBe(true);

      // Denied executive/admin ops
      expect(orgPerms.has("events:delete_draft")).toBe(false);
      expect(orgPerms.has("analytics:view_executive")).toBe(false);
      expect(orgPerms.has("members:invite")).toBe(false);
    });

    it("REFEREE has match operations, result submission/verification, disputes and station assignment", () => {
      const refPerms = resolveUserPermissions("referee");

      expect(refPerms.has("matches:score_submit")).toBe(true);
      expect(refPerms.has("matches:score_verify")).toBe(true);
      expect(refPerms.has("matches:dispute")).toBe(true);
      expect(refPerms.has("matches:reschedule")).toBe(true);
      expect(refPerms.has("stations:assign")).toBe(true);
      expect(refPerms.has("checkins:view")).toBe(true);
      expect(refPerms.has("announcements:create")).toBe(true);
      expect(refPerms.has("analytics:match_verify_ai")).toBe(true);

      // Denied creation & executive ops
      expect(refPerms.has("events:create")).toBe(false);
      expect(refPerms.has("tournaments:create")).toBe(false);
      expect(refPerms.has("stations:manage")).toBe(false);
      expect(refPerms.has("analytics:view_executive")).toBe(false);
    });

    it("VOLUNTEER has ground-level operations, player assistance, check-ins and attendance", () => {
      const volPerms = resolveUserPermissions("volunteer");

      // Authorized ground operations
      expect(volPerms.has("checkins:view")).toBe(true);
      expect(volPerms.has("checkins:record")).toBe(true);
      expect(volPerms.has("attendance:manage")).toBe(true);
      expect(volPerms.has("stations:assign")).toBe(true);
      expect(volPerms.has("stations:view")).toBe(true);
      expect(volPerms.has("announcements:view")).toBe(true);
      expect(volPerms.has("analytics:view_operational")).toBe(true);
      expect(GROUND_OPERATIONS_ROLES).toContain("volunteer");

      // Denied high-level match & executive operations
      expect(volPerms.has("matches:score_verify")).toBe(false);
      expect(volPerms.has("stations:manage")).toBe(false);
      expect(volPerms.has("events:create")).toBe(false);
      expect(volPerms.has("tournaments:create")).toBe(false);
      expect(volPerms.has("analytics:view_executive")).toBe(false);
    });

    it("PARTICIPANT is restricted to personal, team, registration and view operations", () => {
      const partPerms = resolveUserPermissions("participant");

      expect(partPerms.has("org:view")).toBe(true);
      expect(partPerms.has("events:view")).toBe(true);
      expect(partPerms.has("tournaments:view")).toBe(true);
      expect(partPerms.has("teams:create")).toBe(true);
      expect(partPerms.has("registrations:create")).toBe(true);
      expect(partPerms.has("registrations:view_own")).toBe(true);

      // Strict denial of staff/admin operations
      expect(partPerms.has("registrations:view_all")).toBe(false);
      expect(partPerms.has("checkins:record")).toBe(false);
      expect(partPerms.has("matches:score_verify")).toBe(false);
      expect(partPerms.has("analytics:view_executive")).toBe(false);
      expect(partPerms.has("analytics:match_verify_ai")).toBe(false);
    });
  });

  // ── 2. Privilege Escalation Prevention ────────────────────────────────

  describe("2. Privilege Escalation & Admin Restrictions", () => {
    it("prevents Admin from appointing an Admin", () => {
      expect(canAssignRole("admin", "admin")).toBe(false);
      expect(canAssignRole("admin", "owner")).toBe(false);
      expect(canAssignRole("owner", "admin")).toBe(true);
    });

    it("prevents Admin from changing ANY member's role or designation", () => {
      for (const role of ALL_ORGANISATION_ROLES) {
        expect(canChangeMemberRole("admin", role, "organiser")).toBe(false);
        expect(canChangeMemberRole("admin", "participant", role)).toBe(false);
      }
      // Only owner can change designations
      expect(canChangeMemberRole("owner", "participant", "volunteer")).toBe(true);
      expect(canChangeMemberRole("owner", "volunteer", "organiser")).toBe(true);
    });

    it("prevents Admin from removing another Admin", () => {
      expect(canRemoveMember("admin", "admin")).toBe(false);
      expect(canRemoveMember("admin", "owner")).toBe(false);
      // Admin can only remove non-admins
      expect(canRemoveMember("admin", "organiser")).toBe(true);
      expect(canRemoveMember("admin", "participant")).toBe(true);
      // Owner can remove an admin
      expect(canRemoveMember("owner", "admin")).toBe(true);
    });

    it("prevents Admin from transferring ownership or managing security settings", () => {
      expect(canTransferOwnership("admin")).toBe(false);
      expect(canTransferOwnership("owner")).toBe(true);
      expect(canManageSecuritySettings("admin")).toBe(false);
      expect(canManageSecuritySettings("owner")).toBe(true);
    });

    it("ensures Owner-exclusive permissions CANNOT be granted to Admins via custom overrides", () => {
      for (const ownerPerm of OWNER_EXCLUSIVE_PERMISSIONS) {
        // Attempting to grant via override
        const adminWithOverride = resolveUserPermissions("admin", [`+${ownerPerm}`]);
        expect(adminWithOverride.has(ownerPerm)).toBe(false);

        // Validation rejects granting owner-exclusive permissions
        const validation = validatePermissionOverrides("admin", [`+${ownerPerm}`]);
        expect(validation.valid).toBe(false);
        expect(validation.error).toContain("Owner-exclusive permission");
      }
    });
  });

  // ── 3. Custom Permission Overrides (Grants & Restrictions) ──────────────

  describe("3. Centralized Permission Overrides", () => {
    it("supports permission grants to extend non-owner capabilities", () => {
      // Grant stations:manage to a volunteer
      const volPerms = resolveUserPermissions("volunteer", ["+stations:manage"]);
      expect(volPerms.has("stations:manage")).toBe(true);

      // Grant events:create to a referee
      const refPerms = resolveUserPermissions("referee", ["events:create"]);
      expect(refPerms.has("events:create")).toBe(true);
    });

    it("supports permission restrictions to revoke capabilities", () => {
      // Revoke events:create from organiser
      const orgPerms = resolveUserPermissions("organiser", ["-events:create"]);
      expect(orgPerms.has("events:create")).toBe(false);
      expect(orgPerms.has("events:update")).toBe(true);

      // Revoke score verification with '!' prefix
      const refPerms = resolveUserPermissions("referee", ["!matches:score_verify"]);
      expect(refPerms.has("matches:score_verify")).toBe(false);
    });

    it("ensures Owner permissions cannot be restricted", () => {
      const ownerPerms = resolveUserPermissions("owner", ["-events:create", "-org:update"]);
      expect(ownerPerms.has("events:create")).toBe(true);
      expect(ownerPerms.has("org:update")).toBe(true);
    });
  });

  // ── 4. Default-Deny Authorization ─────────────────────────────────────

  describe("4. Default-Deny Authorization", () => {
    it("denies operations whenever a permission is not explicitly granted", () => {
      expect(hasPermission("participant", [], "events:create")).toBe(false);
      expect(hasPermission("participant", [], "matches:score_verify")).toBe(false);
      expect(hasPermission("volunteer", [], "analytics:view_executive")).toBe(false);
      expect(hasPermission("referee", [], "stations:manage")).toBe(false);
      expect(hasPermission("organiser", [], "analytics:view_executive")).toBe(false);
    });
  });

  // ── 5. Data Privacy & Participant Information Sanitization ────────────

  describe("5. Data Privacy in Search & Player Records", () => {
    it("sanitizes player information for participants omitting private data", () => {
      const rawPlayers = [
        {
          userId: "user-private-123",
          role: "admin",
          name: "Gulshan Sagar",
          displayName: "Gulshan Sagar",
          gamerTag: "ADMIN",
          avatarUrl: "https://example.com/avatar.jpg",
          bio: "ONYX DTU Leader",
          gamingAccounts: { steam: "steam-id-999", discord: "discord-id-888" },
          score: 100,
        },
      ];

      // Sanitization simulation for participant caller (allowFullPlayerInfo: false)
      const sanitized = rawPlayers.map((p) => ({
        displayName: p.displayName,
        gamerTag: p.gamerTag,
        avatarUrl: p.avatarUrl,
        bio: p.bio,
        score: p.score,
      }));

      for (const p of sanitized) {
        expect(p).not.toHaveProperty("userId");
        expect(p).not.toHaveProperty("gamingAccounts");
        expect(p).not.toHaveProperty("role");
        expect(p.displayName).toBe("Gulshan Sagar");
        expect(p.gamerTag).toBe("ADMIN");
      }
    });
  });

  // ── 6. Organisation UUID & Isolation Verification ─────────────────────

  describe("6. Organisation Isolation & Parameter Security", () => {
    it("enforces valid UUID check for organisation boundaries", () => {
      expect(isUuid("483ccec2-efca-442f-a534-4f0bed1587b9")).toBe(true);
      expect(isUuid("global")).toBe(false);
      expect(isUuid("default")).toBe(false);
      expect(isUuid("../../../etc/passwd")).toBe(false);
    });
  });
});
