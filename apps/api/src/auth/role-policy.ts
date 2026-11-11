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

export const GROUND_OPERATIONS_ROLES: MembershipRole[] = [
  "owner",
  "admin",
  "organiser",
  "referee",
  "volunteer",
];

export const EXECUTIVE_ROLES: MembershipRole[] = [
  "owner",
  "admin",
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

/**
 * Validates whether an actor can appoint a member with the target role.
 * Owner can appoint all non-owner roles (admin, organiser, referee, volunteer, participant).
 * Admins can only invite/appoint non-admin, non-owner members.
 * Appointing an admin is strictly Owner-exclusive.
 */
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

/**
 * Validates whether an actor can change an existing member's role or designation.
 * Strictly Owner-exclusive: Admins can NEVER change any member's role or designation.
 * Ownership itself cannot be transferred through ordinary role editing.
 */
export function canChangeMemberRole(
  actorRole: MembershipRole,
  currentRole: MembershipRole,
  targetRole: MembershipRole
): boolean {
  if (actorRole !== "owner") return false;
  if (currentRole === "owner") return false;
  if (targetRole === "owner") return false;
  return ALL_ORGANISATION_ROLES.includes(targetRole);
}

/**
 * Validates whether an actor can remove a member with the target role.
 * An owner cannot be removed.
 * Owner can remove any non-owner member, including administrators.
 * Admins can remove non-admin, non-owner members, but can NEVER remove an administrator.
 */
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

/**
 * Appointing or removing administrators is strictly Owner-exclusive.
 */
export function canManageAdmins(actorRole: MembershipRole): boolean {
  return actorRole === "owner";
}

/**
 * Transferring ownership is strictly Owner-exclusive.
 */
export function canTransferOwnership(actorRole: MembershipRole): boolean {
  return actorRole === "owner";
}

/**
 * Critical ownership and security settings are strictly Owner-exclusive.
 */
export function canManageSecuritySettings(actorRole: MembershipRole): boolean {
  return actorRole === "owner";
}

/**
 * Managing individual permission overrides is strictly Owner-exclusive.
 */
export function canManagePermissions(actorRole: MembershipRole): boolean {
  return actorRole === "owner";
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
