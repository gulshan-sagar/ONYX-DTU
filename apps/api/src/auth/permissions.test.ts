process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://mock:mock@localhost:5432/mock";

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

describe("Granular Centralized Permission System", () => {
  describe("Role Default Permissions", () => {
    it("grants owner all permissions unconditionally", () => {
      const ownerPerms = resolveUserPermissions("owner");
      expect(ownerPerms.size).toBe(PERMISSIONS.length);
      for (const p of PERMISSIONS) {
        expect(hasPermission("owner", [], p)).toBe(true);
      }
    });

    it("grants admin full platform permissions EXCEPT owner-exclusive ones", () => {
      const adminPerms = resolveUserPermissions("admin");
      for (const ownerOnly of OWNER_EXCLUSIVE_PERMISSIONS) {
        expect(adminPerms.has(ownerOnly)).toBe(false);
        expect(hasPermission("admin", [], ownerOnly)).toBe(false);
      }

      // Admin has operational, event, tournament, station and match management permissions
      expect(adminPerms.has("events:create")).toBe(true);
      expect(adminPerms.has("tournaments:create")).toBe(true);
      expect(adminPerms.has("stations:manage")).toBe(true);
      expect(adminPerms.has("matches:score_verify")).toBe(true);
      expect(adminPerms.has("analytics:view_executive")).toBe(true);
    });

    it("grants organisers event and tournament management but not executive or deletion", () => {
      const orgPerms = resolveUserPermissions("organiser");
      expect(orgPerms.has("events:create")).toBe(true);
      expect(orgPerms.has("events:publish")).toBe(true);
      expect(orgPerms.has("events:delete_draft")).toBe(false);
      expect(orgPerms.has("analytics:view_executive")).toBe(false);
      expect(orgPerms.has("analytics:view_operational")).toBe(true);
      expect(orgPerms.has("members:invite")).toBe(false);
    });

    it("grants referee match ops, result entry/verification, disputes", () => {
      const refPerms = resolveUserPermissions("referee");
      expect(refPerms.has("matches:score_submit")).toBe(true);
      expect(refPerms.has("matches:score_verify")).toBe(true);
      expect(refPerms.has("matches:dispute")).toBe(true);
      expect(refPerms.has("tournaments:create")).toBe(false);
      expect(refPerms.has("events:create")).toBe(false);
      expect(refPerms.has("analytics:view_executive")).toBe(false);
    });

    it("grants volunteer ground-level ops, check-ins, attendance assistance", () => {
      const volPerms = resolveUserPermissions("volunteer");
      expect(volPerms.has("checkins:view")).toBe(true);
      expect(volPerms.has("checkins:record")).toBe(true);
      expect(volPerms.has("attendance:manage")).toBe(true);
      expect(volPerms.has("stations:assign")).toBe(true);
      expect(volPerms.has("stations:manage")).toBe(false);
      expect(volPerms.has("matches:score_verify")).toBe(false);
      expect(volPerms.has("analytics:view_executive")).toBe(false);
    });

    it("restricts participants to personal, team, registration and view operations", () => {
      const partPerms = resolveUserPermissions("participant");
      expect(partPerms.has("org:view")).toBe(true);
      expect(partPerms.has("events:view")).toBe(true);
      expect(partPerms.has("tournaments:view")).toBe(true);
      expect(partPerms.has("teams:create")).toBe(true);
      expect(partPerms.has("registrations:create")).toBe(true);
      expect(partPerms.has("registrations:view_own")).toBe(true);
      expect(partPerms.has("registrations:view_all")).toBe(false);
      expect(partPerms.has("checkins:record")).toBe(false);
      expect(partPerms.has("matches:score_verify")).toBe(false);
      expect(partPerms.has("analytics:view_executive")).toBe(false);
    });
  });

  describe("Custom Permission Overrides: Grants and Restrictions", () => {
    it("allows granting specific permissions to roles that normally lack them", () => {
      // Grant stations:manage to a volunteer
      const volPerms = resolveUserPermissions("volunteer", ["+stations:manage"]);
      expect(volPerms.has("stations:manage")).toBe(true);

      // Grant events:create to a referee
      const refPerms = resolveUserPermissions("referee", ["events:create"]);
      expect(refPerms.has("events:create")).toBe(true);
    });

    it("allows restricting specific permissions with '-' or '!' prefix", () => {
      // Revoke events:create from an organiser
      const orgPerms = resolveUserPermissions("organiser", ["-events:create"]);
      expect(orgPerms.has("events:create")).toBe(false);
      expect(orgPerms.has("events:update")).toBe(true); // other permissions retained

      // Revoke score verification with '!' prefix
      const refPerms = resolveUserPermissions("referee", ["!matches:score_verify"]);
      expect(refPerms.has("matches:score_verify")).toBe(false);
    });

    it("prevents granting owner-exclusive permissions to non-owners even via overrides", () => {
      for (const ownerOnly of OWNER_EXCLUSIVE_PERMISSIONS) {
        const adminPerms = resolveUserPermissions("admin", [`+${ownerOnly}`]);
        expect(adminPerms.has(ownerOnly)).toBe(false);
        expect(hasPermission("admin", [`+${ownerOnly}`], ownerOnly)).toBe(false);

        const orgPerms = resolveUserPermissions("organiser", [ownerOnly]);
        expect(orgPerms.has(ownerOnly)).toBe(false);
      }
    });

    it("ensures owner permissions cannot be restricted", () => {
      const ownerPerms = resolveUserPermissions("owner", ["-events:create", "-org:update"]);
      expect(ownerPerms.has("events:create")).toBe(true);
      expect(ownerPerms.has("org:update")).toBe(true);
    });
  });

  describe("Permission Overrides Validation", () => {
    it("validates valid permission overrides", () => {
      const result = validatePermissionOverrides("admin", ["+stations:manage", "-events:create"]);
      expect(result.valid).toBe(true);
    });

    it("rejects unknown permission identifiers", () => {
      const result = validatePermissionOverrides("admin", ["invalid:permission" as Permission]);
      expect(result.valid).toBe(false);
      expect(result.error).toContain("Invalid permission identifier");
    });

    it("rejects granting owner-exclusive permissions to non-owners", () => {
      const result = validatePermissionOverrides("admin", ["+members:manage_roles"]);
      expect(result.valid).toBe(false);
      expect(result.error).toContain("Owner-exclusive permission");
    });
  });

  describe("Default-Deny Policy", () => {
    it("denies access when a permission is not explicitly in the effective set", () => {
      expect(hasPermission("participant", [], "tournaments:create")).toBe(false);
      expect(hasPermission("volunteer", [], "analytics:view_executive")).toBe(false);
      expect(hasPermission("referee", [], "events:delete_draft")).toBe(false);
    });
  });
});
