import { describe, expect, it } from "vitest";
import {
  MATCH_STAFF_ROLES,
  EVENT_MANAGEMENT_ROLES,
  ALL_ORGANISATION_ROLES,
  canAssignRole,
} from "../auth/role-policy";

describe("Offline Operations & Check-in Policies", () => {
  it("allows referees, organisers, admins, and owners to act as match staff", () => {
    expect(MATCH_STAFF_ROLES).toContain("referee");
    expect(MATCH_STAFF_ROLES).toContain("organiser");
    expect(MATCH_STAFF_ROLES).toContain("admin");
    expect(MATCH_STAFF_ROLES).toContain("owner");
    expect(MATCH_STAFF_ROLES).not.toContain("participant");
    expect(MATCH_STAFF_ROLES).not.toContain("volunteer");
  });

  it("restricts event management to organisers, admins, and owners", () => {
    expect(EVENT_MANAGEMENT_ROLES).toContain("organiser");
    expect(EVENT_MANAGEMENT_ROLES).toContain("admin");
    expect(EVENT_MANAGEMENT_ROLES).toContain("owner");
    expect(EVENT_MANAGEMENT_ROLES).not.toContain("referee");
    expect(EVENT_MANAGEMENT_ROLES).not.toContain("participant");
  });

  it("verifies role assignment hierarchy", () => {
    // Owner can assign admin, organiser, referee, volunteer, participant
    expect(canAssignRole("owner", "admin")).toBe(true);
    expect(canAssignRole("owner", "referee")).toBe(true);
    expect(canAssignRole("owner", "owner")).toBe(false); // cannot duplicate ownership directly

    // Admin cannot assign owner or admin
    expect(canAssignRole("admin", "owner")).toBe(false);
    expect(canAssignRole("admin", "admin")).toBe(false);
    expect(canAssignRole("admin", "referee")).toBe(true);
    expect(canAssignRole("admin", "participant")).toBe(true);

    // Referee cannot assign any roles
    expect(canAssignRole("referee", "participant")).toBe(false);
  });
});
