
import type { MembershipRole } from "@onyx/db";

export const ALL_ORGANISATION_ROLES: MembershipRole[] = [
  "owner",
  "admin",
  "organiser",
  "referee",
  "volunteer",
  "participant",
];

export const MANAGEMENT_ROLES: MembershipRole[] = [
  "owner",
  "admin",
];

export const EVENT_MANAGEMENT_ROLES: MembershipRole[] = [
  "owner",
  "admin",
  "organiser",
];

export const MATCH_STAFF_ROLES: MembershipRole[] = [
  "owner",
  "admin",
  "organiser",
  "referee",
];

export function canViewOrganisation(role: MembershipRole): boolean {
  return ALL_ORGANISATION_ROLES.includes(role);
}

export function canManageOrganisation(role: MembershipRole): boolean {
  return MANAGEMENT_ROLES.includes(role);
}

export function canManageEvents(role: MembershipRole): boolean {
  return EVENT_MANAGEMENT_ROLES.includes(role);
}

export function canDeleteDraftEvents(role: MembershipRole): boolean {
  return MANAGEMENT_ROLES.includes(role);
}

export function canAssignRole(
  actorRole: MembershipRole,
  targetRole: MembershipRole
): boolean {
  if (targetRole === "owner") return false;

  if (actorRole === "owner") return true;

  if (actorRole === "admin") {
    return targetRole !== "admin";
  }

  return false;
}

export function canRemoveMember(
  actorRole: MembershipRole,
  targetRole: MembershipRole
): boolean {
  if (targetRole === "owner") return false;

  if (actorRole === "owner") return true;

  if (actorRole === "admin") {
    return targetRole !== "admin";
  }

  return false;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
