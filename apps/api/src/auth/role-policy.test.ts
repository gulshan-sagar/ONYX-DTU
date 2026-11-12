import { describe, expect, it } from "vitest";

import {
  ALL_ORGANISATION_ROLES,
  EVENT_MANAGEMENT_ROLES,
  EXECUTIVE_ROLES,
  GROUND_OPERATIONS_ROLES,
  MANAGEMENT_ROLES,
  MATCH_STAFF_ROLES,
  canAssignRole,
  canChangeMemberRole,
  canDeleteDraftEvents,
  canManageAdmins,
  canManageEvents,
  canManageOrganisation,
  canManagePermissions,
  canManageSecuritySettings,
  canRemoveMember,
  canTransferOwnership,
  canViewOrganisation,
  isUuid,
} from "./role-policy.js";

describe("ONYX Organisation Role-Based Access Control", () => {
  describe("Organisation visibility", () => {
    it("allows all six roles to view organisation resources", () => {
      for (const role of ALL_ORGANISATION_ROLES) {
        expect(canViewOrganisation(role)).toBe(true);
      }
    });
  });

  describe("Organisation management", () => {
    it("allows only owners and admins to manage organisation settings", () => {
      expect(canManageOrganisation("owner")).toBe(true);
      expect(canManageOrganisation("admin")).toBe(true);
      expect(canManageOrganisation("organiser")).toBe(false);
      expect(canManageOrganisation("referee")).toBe(false);
      expect(canManageOrganisation("volunteer")).toBe(false);
      expect(canManageOrganisation("participant")).toBe(false);
    });
  });

  describe("Event management", () => {
    it("allows owners, admins and organisers to manage events", () => {
      expect(canManageEvents("owner")).toBe(true);
      expect(canManageEvents("admin")).toBe(true);
      expect(canManageEvents("organiser")).toBe(true);
      expect(canManageEvents("referee")).toBe(false);
      expect(canManageEvents("volunteer")).toBe(false);
      expect(canManageEvents("participant")).toBe(false);
    });

    it("allows only owners and admins to delete draft events", () => {
      expect(canDeleteDraftEvents("owner")).toBe(true);
      expect(canDeleteDraftEvents("admin")).toBe(true);
      expect(canDeleteDraftEvents("organiser")).toBe(false);
      expect(canDeleteDraftEvents("referee")).toBe(false);
      expect(canDeleteDraftEvents("volunteer")).toBe(false);
      expect(canDeleteDraftEvents("participant")).toBe(false);
    });
  });

  describe("Role appointment upon member creation", () => {
    it("allows owners to assign non-owner roles, including admin", () => {
      expect(canAssignRole("owner", "admin")).toBe(true);
      expect(canAssignRole("owner", "organiser")).toBe(true);
      expect(canAssignRole("owner", "referee")).toBe(true);
      expect(canAssignRole("owner", "volunteer")).toBe(true);
      expect(canAssignRole("owner", "participant")).toBe(true);
    });

    it("prevents assigning owner through ordinary role editing", () => {
      expect(canAssignRole("owner", "owner")).toBe(false);
      expect(canAssignRole("admin", "owner")).toBe(false);
    });

    it("prevents admins from assigning admin privileges", () => {
      expect(canAssignRole("admin", "admin")).toBe(false);
      expect(canAssignRole("admin", "organiser")).toBe(true);
      expect(canAssignRole("admin", "referee")).toBe(true);
      expect(canAssignRole("admin", "volunteer")).toBe(true);
      expect(canAssignRole("admin", "participant")).toBe(true);
    });

    it("prevents non-management roles from assigning roles", () => {
      expect(canAssignRole("organiser", "participant")).toBe(false);
      expect(canAssignRole("referee", "volunteer")).toBe(false);
      expect(canAssignRole("volunteer", "participant")).toBe(false);
      expect(canAssignRole("participant", "volunteer")).toBe(false);
    });
  });

  describe("Owner-exclusive: Changing member roles and designations", () => {
    it("allows owner to change designations of any non-owner member", () => {
      expect(canChangeMemberRole("owner", "participant", "volunteer")).toBe(true);
      expect(canChangeMemberRole("owner", "volunteer", "referee")).toBe(true);
      expect(canChangeMemberRole("owner", "referee", "organiser")).toBe(true);
      expect(canChangeMemberRole("owner", "organiser", "admin")).toBe(true);
      expect(canChangeMemberRole("owner", "admin", "organiser")).toBe(true);
    });

    it("prevents admins from changing ANY member's role or designation", () => {
      expect(canChangeMemberRole("admin", "participant", "volunteer")).toBe(false);
      expect(canChangeMemberRole("admin", "volunteer", "referee")).toBe(false);
      expect(canChangeMemberRole("admin", "referee", "organiser")).toBe(false);
      expect(canChangeMemberRole("admin", "organiser", "participant")).toBe(false);
      expect(canChangeMemberRole("admin", "admin", "organiser")).toBe(false);
    });

    it("prevents non-owners from changing designations", () => {
      expect(canChangeMemberRole("organiser", "participant", "volunteer")).toBe(false);
      expect(canChangeMemberRole("referee", "participant", "volunteer")).toBe(false);
      expect(canChangeMemberRole("volunteer", "participant", "volunteer")).toBe(false);
      expect(canChangeMemberRole("participant", "participant", "volunteer")).toBe(false);
    });

    it("prevents changing role to or from owner through role modification", () => {
      expect(canChangeMemberRole("owner", "owner", "admin")).toBe(false);
      expect(canChangeMemberRole("owner", "admin", "owner")).toBe(false);
    });
  });

  describe("Member removal", () => {
    it("allows owners to remove non-owner members, including admins", () => {
      expect(canRemoveMember("owner", "admin")).toBe(true);
      expect(canRemoveMember("owner", "organiser")).toBe(true);
      expect(canRemoveMember("owner", "referee")).toBe(true);
      expect(canRemoveMember("owner", "volunteer")).toBe(true);
      expect(canRemoveMember("owner", "participant")).toBe(true);
    });

    it("prevents removing the owner", () => {
      expect(canRemoveMember("owner", "owner")).toBe(false);
      expect(canRemoveMember("admin", "owner")).toBe(false);
    });

    it("prevents admins from removing other admins", () => {
      expect(canRemoveMember("admin", "admin")).toBe(false);
      expect(canRemoveMember("admin", "organiser")).toBe(true);
      expect(canRemoveMember("admin", "referee")).toBe(true);
      expect(canRemoveMember("admin", "volunteer")).toBe(true);
      expect(canRemoveMember("admin", "participant")).toBe(true);
    });

    it("prevents non-management roles from removing members", () => {
      expect(canRemoveMember("organiser", "participant")).toBe(false);
      expect(canRemoveMember("referee", "participant")).toBe(false);
      expect(canRemoveMember("volunteer", "participant")).toBe(false);
      expect(canRemoveMember("participant", "volunteer")).toBe(false);
    });
  });

  describe("Owner-exclusive Operations", () => {
    it("allows only owner to manage administrators", () => {
      expect(canManageAdmins("owner")).toBe(true);
      expect(canManageAdmins("admin")).toBe(false);
      expect(canManageAdmins("organiser")).toBe(false);
      expect(canManageAdmins("participant")).toBe(false);
    });

    it("allows only owner to transfer ownership", () => {
      expect(canTransferOwnership("owner")).toBe(true);
      expect(canTransferOwnership("admin")).toBe(false);
      expect(canTransferOwnership("organiser")).toBe(false);
      expect(canTransferOwnership("participant")).toBe(false);
    });

    it("allows only owner to manage critical security settings", () => {
      expect(canManageSecuritySettings("owner")).toBe(true);
      expect(canManageSecuritySettings("admin")).toBe(false);
      expect(canManageSecuritySettings("organiser")).toBe(false);
      expect(canManageSecuritySettings("participant")).toBe(false);
    });

    it("allows only owner to manage individual permission overrides", () => {
      expect(canManagePermissions("owner")).toBe(true);
      expect(canManagePermissions("admin")).toBe(false);
      expect(canManagePermissions("organiser")).toBe(false);
      expect(canManagePermissions("participant")).toBe(false);
    });
  });

  describe("Role Groups", () => {
    it("defines ground operations roles including volunteer", () => {
      expect(GROUND_OPERATIONS_ROLES).toContain("volunteer");
      expect(GROUND_OPERATIONS_ROLES).toContain("referee");
      expect(GROUND_OPERATIONS_ROLES).toContain("organiser");
      expect(GROUND_OPERATIONS_ROLES).toContain("admin");
      expect(GROUND_OPERATIONS_ROLES).toContain("owner");
      expect(GROUND_OPERATIONS_ROLES).not.toContain("participant");
    });

    it("defines executive roles strictly as owner and admin", () => {
      expect(EXECUTIVE_ROLES).toEqual(["owner", "admin"]);
    });
  });

  describe("Organisation UUID validation", () => {
    it("accepts a valid UUID", () => {
      expect(isUuid("483ccec2-efca-442f-a534-4f0bed1587b9")).toBe(true);
    });

    it("rejects organisation slugs", () => {
      expect(isUuid("onyx-dtu")).toBe(false);
    });

    it("rejects malformed UUIDs", () => {
      expect(isUuid("not-a-uuid")).toBe(false);
      expect(isUuid("")).toBe(false);
      expect(isUuid("12345")).toBe(false);
    });
  });
});
