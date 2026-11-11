import { describe, it, expect } from "vitest";
import {
  ORGANISATION_ROLES,
  PERMISSIONS,
  OWNER_EXCLUSIVE_PERMISSIONS,
  normalizeRole,
  resolveEffectivePermissions,
  hasPermission,
  canAccessPage,
  canCreateEvents,
  canCreateTournaments,
  canAccessBroadcast,
  canManageStaff,
  canManageRoles,
  canManageAdmins,
  canManagePermissions,
  canTransferOwnership,
  canEditPrizePool,
  canAccessGamingStations,
  canManageGamingStations,
  canAccessAnalytics,
  canAccessCalculators,
  canVerifyMatches,
  canRecordAttendance,
  canReviewDisputes,
  isParticipantOnly,
  getRoleBadgeLabel,
} from "./permissions";

describe("Frontend RBAC & Permission Enforcement", () => {
  describe("Role Normalization (Default-Deny)", () => {
    it("strictly maps standard roles", () => {
      expect(normalizeRole("owner")).toBe("owner");
      expect(normalizeRole("admin")).toBe("admin");
      expect(normalizeRole("organiser")).toBe("organiser");
      expect(normalizeRole("organizer")).toBe("organiser");
      expect(normalizeRole("referee")).toBe("referee");
      expect(normalizeRole("volunteer")).toBe("volunteer");
      expect(normalizeRole("participant")).toBe("participant");
    });

    it("does NOT normalize arbitrary strings containing 'admin' into admin privileges", () => {
      expect(normalizeRole("Esports Administrator")).toBe("participant");
      expect(normalizeRole("administrator")).toBe("participant");
      expect(normalizeRole("sysadmin")).toBe("participant");
      expect(normalizeRole("admin_guest")).toBe("participant");
    });

    it("defaults empty, null, or unknown roles to participant", () => {
      expect(normalizeRole(null)).toBe("participant");
      expect(normalizeRole(undefined)).toBe("participant");
      expect(normalizeRole("")).toBe("participant");
      expect(normalizeRole("random_role")).toBe("participant");
    });
  });

  describe("Owner Interface & Permissions", () => {
    const ownerCtx = { role: "owner" as const };

    it("has access to all permissions and every module", () => {
      for (const perm of PERMISSIONS) {
        expect(hasPermission(ownerCtx, perm)).toBe(true);
      }
    });

    it("has access to all owner-exclusive permissions", () => {
      for (const ownerPerm of OWNER_EXCLUSIVE_PERMISSIONS) {
        expect(hasPermission(ownerCtx, ownerPerm)).toBe(true);
      }
      expect(canManageRoles(ownerCtx)).toBe(true);
      expect(canManageAdmins(ownerCtx)).toBe(true);
      expect(canManagePermissions(ownerCtx)).toBe(true);
      expect(canTransferOwnership(ownerCtx)).toBe(true);
    });

    it("can access every single platform page without restriction", () => {
      const allPages = [
        "Overview",
        "Broadcast Studio",
        "Events",
        "Tournaments",
        "Leaderboard",
        "AI Match Analyzer",
        "Players",
        "Matches",
        "Gaming stations",
        "Calculators",
        "Team & permissions",
        "Analytics",
        "Settings",
        "Playground",
        "Terms of Service",
        "Privacy Policy",
      ];
      for (const page of allPages) {
        expect(canAccessPage(ownerCtx, page)).toBe(true);
      }
    });
  });

  describe("Admin Interface & Permissions", () => {
    const adminCtx = { role: "admin" as const };

    it("has complete administrative and operational access", () => {
      expect(canCreateEvents(adminCtx)).toBe(true);
      expect(canCreateTournaments(adminCtx)).toBe(true);
      expect(canAccessBroadcast(adminCtx)).toBe(true);
      expect(canManageStaff(adminCtx)).toBe(true);
      expect(canAccessAnalytics(adminCtx)).toBe(true);
      expect(canAccessCalculators(adminCtx)).toBe(true);
      expect(canAccessGamingStations(adminCtx)).toBe(true);
      expect(canVerifyMatches(adminCtx)).toBe(true);
      expect(canEditPrizePool(adminCtx)).toBe(true);
    });

    it("is strictly EXCLUDED from owner-exclusive features", () => {
      for (const ownerPerm of OWNER_EXCLUSIVE_PERMISSIONS) {
        expect(hasPermission(adminCtx, ownerPerm)).toBe(false);
      }
      expect(canManageRoles(adminCtx)).toBe(false);
      expect(canManageAdmins(adminCtx)).toBe(false);
      expect(canManagePermissions(adminCtx)).toBe(false);
      expect(canTransferOwnership(adminCtx)).toBe(false);
    });

    it("cannot receive owner-exclusive permissions even via custom overrides", () => {
      const overrides = ["+org:transfer_ownership", "+members:manage_admins", "+members:manage_roles"];
      const permissions = resolveEffectivePermissions("admin", overrides);
      for (const ownerPerm of OWNER_EXCLUSIVE_PERMISSIONS) {
        expect(permissions.has(ownerPerm)).toBe(false);
      }
    });
  });

  describe("Organiser Interface & Permissions", () => {
    const orgCtx = { role: "organiser" as const };

    it("can access event and tournament operations, broadcast, and calculators", () => {
      expect(canCreateEvents(orgCtx)).toBe(true);
      expect(canCreateTournaments(orgCtx)).toBe(true);
      expect(canAccessBroadcast(orgCtx)).toBe(true);
      expect(canAccessCalculators(orgCtx)).toBe(true);
      expect(canVerifyMatches(orgCtx)).toBe(true);
      expect(canAccessGamingStations(orgCtx)).toBe(true);
      expect(canReviewDisputes(orgCtx)).toBe(true);
    });

    it("is strictly forbidden from staff permissions, executive analytics, and owner-exclusive features", () => {
      expect(canManageStaff(orgCtx)).toBe(false);
      expect(canManageRoles(orgCtx)).toBe(false);
      expect(canManageAdmins(orgCtx)).toBe(false);
      expect(canAccessAnalytics(orgCtx)).toBe(false);
      expect(canEditPrizePool(orgCtx)).toBe(false);

      expect(canAccessPage(orgCtx, "Team & permissions")).toBe(false);
      expect(canAccessPage(orgCtx, "Analytics")).toBe(false);
    });
  });

  describe("Referee Interface & Permissions", () => {
    const refCtx = { role: "referee" as const };

    it("can access match desk, result verification, dispute review, and assigned stations", () => {
      expect(canVerifyMatches(refCtx)).toBe(true);
      expect(canReviewDisputes(refCtx)).toBe(true);
      expect(canAccessGamingStations(refCtx)).toBe(true);
      expect(canAccessPage(refCtx, "Matches")).toBe(true);
      expect(canAccessPage(refCtx, "AI Match Analyzer")).toBe(true);
      expect(canAccessPage(refCtx, "Tournaments")).toBe(true);
    });

    it("is strictly forbidden from tournament creation, broadcast desk, staff management, analytics, and calculators", () => {
      expect(canCreateEvents(refCtx)).toBe(false);
      expect(canCreateTournaments(refCtx)).toBe(false);
      expect(canAccessBroadcast(refCtx)).toBe(false);
      expect(canManageStaff(refCtx)).toBe(false);
      expect(canAccessAnalytics(refCtx)).toBe(false);
      expect(canAccessCalculators(refCtx)).toBe(false);
      expect(canManageGamingStations(refCtx)).toBe(false);

      expect(canAccessPage(refCtx, "Broadcast Studio")).toBe(false);
      expect(canAccessPage(refCtx, "Team & permissions")).toBe(false);
      expect(canAccessPage(refCtx, "Analytics")).toBe(false);
      expect(canAccessPage(refCtx, "Calculators")).toBe(false);
    });
  });

  describe("Volunteer Interface & Permissions", () => {
    const volCtx = { role: "volunteer" as const };

    it("can access gaming stations, player check-in, attendance, and player rosters", () => {
      expect(canAccessGamingStations(volCtx)).toBe(true);
      expect(canRecordAttendance(volCtx)).toBe(true);
      expect(canAccessPage(volCtx, "Gaming stations")).toBe(true);
      expect(canAccessPage(volCtx, "Matches")).toBe(true);
      expect(canAccessPage(volCtx, "Players")).toBe(true);
    });

    it("is strictly forbidden from verifying matches, broadcast, staff management, analytics, calculators, and creation", () => {
      expect(canVerifyMatches(volCtx)).toBe(false);
      expect(canCreateEvents(volCtx)).toBe(false);
      expect(canCreateTournaments(volCtx)).toBe(false);
      expect(canAccessBroadcast(volCtx)).toBe(false);
      expect(canManageStaff(volCtx)).toBe(false);
      expect(canAccessAnalytics(volCtx)).toBe(false);
      expect(canAccessCalculators(volCtx)).toBe(false);
      expect(canManageGamingStations(volCtx)).toBe(false);

      expect(canAccessPage(volCtx, "Broadcast Studio")).toBe(false);
      expect(canAccessPage(volCtx, "Team & permissions")).toBe(false);
      expect(canAccessPage(volCtx, "Analytics")).toBe(false);
      expect(canAccessPage(volCtx, "Calculators")).toBe(false);
    });
  });

  describe("Participant Interface & Permissions", () => {
    const partCtx = { role: "participant" as const };

    it("has a player-focused experience (discovery, registrations, personal matches, leaderboard, teams)", () => {
      expect(isParticipantOnly(partCtx)).toBe(true);
      expect(canAccessPage(partCtx, "Overview")).toBe(true);
      expect(canAccessPage(partCtx, "Events")).toBe(true);
      expect(canAccessPage(partCtx, "Tournaments")).toBe(true);
      expect(canAccessPage(partCtx, "Matches")).toBe(true);
      expect(canAccessPage(partCtx, "Leaderboard")).toBe(true);
      expect(canAccessPage(partCtx, "Players")).toBe(true);
      expect(canAccessPage(partCtx, "Settings")).toBe(true);
      expect(canAccessPage(partCtx, "Terms of Service")).toBe(true);
      expect(canAccessPage(partCtx, "Privacy Policy")).toBe(true);
    });

    it("must NOT see or access administrative and operational modules", () => {
      expect(canAccessBroadcast(partCtx)).toBe(false);
      expect(canManageStaff(partCtx)).toBe(false);
      expect(canAccessGamingStations(partCtx)).toBe(false);
      expect(canAccessCalculators(partCtx)).toBe(false);
      expect(canAccessAnalytics(partCtx)).toBe(false);
      expect(canCreateEvents(partCtx)).toBe(false);
      expect(canCreateTournaments(partCtx)).toBe(false);
      expect(canVerifyMatches(partCtx)).toBe(false);
      expect(canEditPrizePool(partCtx)).toBe(false);

      // Route guard checks
      expect(canAccessPage(partCtx, "Broadcast Studio")).toBe(false);
      expect(canAccessPage(partCtx, "Team & permissions")).toBe(false);
      expect(canAccessPage(partCtx, "Gaming stations")).toBe(false);
      expect(canAccessPage(partCtx, "Calculators")).toBe(false);
      expect(canAccessPage(partCtx, "Analytics")).toBe(false);
    });
  });

  describe("Multi-Tenant Organisation Switching", () => {
    const memberships = [
      {
        organisationId: "org-alpha-owner",
        role: "owner",
        organisationName: "Alpha Esports (DTU)",
      },
      {
        organisationId: "org-beta-participant",
        role: "participant",
        organisationName: "Beta Gaming Hub",
      },
    ];

    it("evaluates permissions dynamically based on the selected organisation membership", () => {
      // User active in Org Alpha (Owner)
      const activeAlpha = memberships.find((m) => m.organisationId === "org-alpha-owner")!;
      const alphaRole = normalizeRole(activeAlpha.role);
      const alphaCtx = { role: alphaRole };

      expect(canManageStaff(alphaCtx)).toBe(true);
      expect(canAccessBroadcast(alphaCtx)).toBe(true);
      expect(canAccessPage(alphaCtx, "Broadcast Studio")).toBe(true);
      expect(canAccessPage(alphaCtx, "Analytics")).toBe(true);

      // User switches to Org Beta (Participant)
      const activeBeta = memberships.find((m) => m.organisationId === "org-beta-participant")!;
      const betaRole = normalizeRole(activeBeta.role);
      const betaCtx = { role: betaRole };

      // Immediately denied administrative & operational access
      expect(canManageStaff(betaCtx)).toBe(false);
      expect(canAccessBroadcast(betaCtx)).toBe(false);
      expect(canAccessPage(betaCtx, "Broadcast Studio")).toBe(false);
      expect(canAccessPage(betaCtx, "Analytics")).toBe(false);
      expect(canAccessPage(betaCtx, "Team & permissions")).toBe(false);
      expect(isParticipantOnly(betaCtx)).toBe(true);
    });
  });

  describe("Direct Navigation Route Guard (Default-Deny)", () => {
    it("blocks unauthorized routes for participant when accessed directly", () => {
      const partCtx = { role: "participant" as const };
      const restrictedRoutes = [
        "Broadcast Studio",
        "Team & permissions",
        "Gaming stations",
        "Calculators",
        "Analytics",
      ];
      for (const route of restrictedRoutes) {
        expect(canAccessPage(partCtx, route)).toBe(false);
      }
    });

    it("denies access to completely unknown pages (default-deny)", () => {
      const ownerCtx = { role: "owner" as const };
      const partCtx = { role: "participant" as const };
      expect(canAccessPage(ownerCtx, "NonExistentPage")).toBe(false);
      expect(canAccessPage(partCtx, "SecretAdminModule")).toBe(false);
    });
  });

  describe("Role Badges & Display Labels", () => {
    it("returns professional role labels", () => {
      expect(getRoleBadgeLabel("owner")).toBe("Organisation Owner");
      expect(getRoleBadgeLabel("admin")).toBe("Administrator");
      expect(getRoleBadgeLabel("organiser")).toBe("Tournament Organiser");
      expect(getRoleBadgeLabel("referee")).toBe("Official Referee");
      expect(getRoleBadgeLabel("volunteer")).toBe("Operations Volunteer");
      expect(getRoleBadgeLabel("participant")).toBe("Campus Competitor");
      expect(getRoleBadgeLabel("unknown")).toBe("Campus Competitor");
    });
  });
});
