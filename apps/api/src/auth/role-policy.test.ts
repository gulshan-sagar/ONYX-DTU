
import { describe, expect, it } from "vitest";

import {
  ALL_ORGANISATION_ROLES,
  canAssignRole,
  canDeleteDraftEvents,
  canManageEvents,
  canManageOrganisation,
  canRemoveMember,
  canViewOrganisation,
  isUuid,
} from "./role-policy";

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

  describe("Role assignment", () => {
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
      expect(canAssignRole("admin", "participant")).toBe(true);
    });

    it("prevents non-management roles from assigning roles", () => {
      expect(canAssignRole("organiser", "participant")).toBe(false);
      expect(canAssignRole("referee", "volunteer")).toBe(false);
      expect(canAssignRole("participant", "volunteer")).toBe(false);
    });
  });

  describe("Member removal", () => {
    it("allows owners to remove non-owner members", () => {
      expect(canRemoveMember("owner", "admin")).toBe(true);
      expect(canRemoveMember("owner", "organiser")).toBe(true);
      expect(canRemoveMember("owner", "participant")).toBe(true);
    });

    it("prevents removing the owner", () => {
      expect(canRemoveMember("owner", "owner")).toBe(false);
      expect(canRemoveMember("admin", "owner")).toBe(false);
    });

    it("prevents admins from removing other admins", () => {
      expect(canRemoveMember("admin", "admin")).toBe(false);
      expect(canRemoveMember("admin", "organiser")).toBe(true);
      expect(canRemoveMember("admin", "participant")).toBe(true);
    });

    it("prevents non-management roles from removing members", () => {
      expect(canRemoveMember("organiser", "participant")).toBe(false);
      expect(canRemoveMember("volunteer", "participant")).toBe(false);
      expect(canRemoveMember("participant", "volunteer")).toBe(false);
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
