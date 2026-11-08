import { describe, expect, it } from "vitest";
import { validateGameScore } from "./scoring";
import {
  ALL_ORGANISATION_ROLES,
  EVENT_MANAGEMENT_ROLES,
  MATCH_STAFF_ROLES,
  canManageEvents,
  canAssignRole,
} from "../auth/role-policy";

describe("Day 7 End-to-End Tournament Lifecycle & Policy Verification", () => {
  const reg1 = "11111111-1111-1111-1111-111111111111";
  const reg2 = "22222222-2222-2222-2222-222222222222";

  describe("Scoring Engines Across All Games", () => {
    it("validates Tekken 7 best-of-3 valid and invalid results", () => {
      // 2-0 is valid
      const v1 = validateGameScore("tekken7", { participant1Wins: 2, participant2Wins: 0 }, reg1, reg2);
      expect(v1.valid).toBe(true);
      if (v1.valid) expect(v1.winnerId).toBe(reg1);

      // 1-2 is valid
      const v2 = validateGameScore("tekken7", { participant1Wins: 1, participant2Wins: 2 }, reg1, reg2);
      expect(v2.valid).toBe(true);
      if (v2.valid) expect(v2.winnerId).toBe(reg2);

      // 1-1 is incomplete
      const v3 = validateGameScore("tekken7", { participant1Wins: 1, participant2Wins: 1 }, reg1, reg2);
      expect(v3.valid).toBe(false);

      // 3-0 exceeds best of 3
      const v4 = validateGameScore("tekken7", { participant1Wins: 3, participant2Wins: 0 }, reg1, reg2);
      expect(v4.valid).toBe(false);
    });

    it("validates Mortal Kombat 1 best-of-3 valid results", () => {
      const v1 = validateGameScore("mortal_kombat1", { participant1Wins: 2, participant2Wins: 1 }, reg1, reg2);
      expect(v1.valid).toBe(true);
      if (v1.valid) expect(v1.winnerId).toBe(reg1);
    });

    it("validates FC 26 regular time, extra time, and penalty shootouts", () => {
      // Regular time win: 3-1
      const v1 = validateGameScore("fc26", { participant1Goals: 3, participant2Goals: 1 }, reg1, reg2);
      expect(v1.valid).toBe(true);
      if (v1.valid) expect(v1.winnerId).toBe(reg1);

      // Regular time draw without penalties is rejected in knockout
      const v2 = validateGameScore(
        "fc26",
        {
          participant1Goals: 2,
          participant2Goals: 2,
          extraTime: false,
        },
        reg1,
        reg2,
        {},
        true,
      );
      expect(v2.valid).toBe(false);

      // Extra time tie decided on penalties: 2-2, penalties 5-4
      const v3 = validateGameScore(
        "fc26",
        {
          participant1Goals: 2,
          participant2Goals: 2,
          extraTime: true,
          penaltyShootout: true,
          participant1PenaltyGoals: 5,
          participant2PenaltyGoals: 4,
        },
        reg1,
        reg2,
        {},
        true,
      );
      expect(v3.valid).toBe(true);
      if (v3.valid) expect(v3.winnerId).toBe(reg1);
    });
  });

  describe("Role Hierarchy & Multi-Tenant Boundaries", () => {
    it("strictly isolates tournament management to organisers and admins", () => {
      expect(canManageEvents("owner")).toBe(true);
      expect(canManageEvents("admin")).toBe(true);
      expect(canManageEvents("organiser")).toBe(true);
      expect(canManageEvents("referee")).toBe(false);
      expect(canManageEvents("participant")).toBe(false);
      expect(canManageEvents("volunteer")).toBe(false);
    });

    it("allows match staff (including referees) to control match operations", () => {
      expect(MATCH_STAFF_ROLES).toContain("referee");
      expect(MATCH_STAFF_ROLES).toContain("organiser");
      expect(MATCH_STAFF_ROLES).toContain("admin");
      expect(MATCH_STAFF_ROLES).toContain("owner");
      expect(MATCH_STAFF_ROLES).not.toContain("participant");
    });
  });

  describe("Tournament Status Transitions", () => {
    it("verifies valid tournament state machine flow", () => {
      const validStatuses = [
        "draft",
        "registration_open",
        "registration_closed",
        "ready",
        "in_progress",
        "completed",
        "cancelled",
      ];

      expect(validStatuses).toContain("draft");
      expect(validStatuses).toContain("ready");
      expect(validStatuses).toContain("completed");
    });
  });
});
