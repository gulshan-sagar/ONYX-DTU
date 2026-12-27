import { eq } from "drizzle-orm";
import { db, organisationMemberships, organisations } from "@onyx/db";

/**
 * Selects the default organisation ID to auto-join a newly created user into.
 *
 * Returns `configuredDefaultId` when it matches an active organisation; otherwise
 * falls back to the sole active organisation only when `activeOrgs.length === 1`.
 * Returns `null` when ambiguous or when no active organisations exist.
 */
export function selectDefaultOrganisationId(
  activeOrgs: readonly { id: string }[],
  configuredDefaultId?: string,
): string | null {
  const configured = configuredDefaultId?.trim();
  if (configured && activeOrgs.some((org) => org.id === configured)) {
    return configured;
  }

  if (activeOrgs.length === 1) {
    return activeOrgs[0].id;
  }

  return null;
}

/**
 * Idempotently assigns the default organisation membership to a user who currently
 * has zero memberships when `selectDefaultOrganisationId` resolves an active org.
 */
export async function ensureDefaultOrganisationMembership(
  userId: string,
  configuredDefaultId = process.env.DEFAULT_ORGANISATION_ID,
): Promise<string | null> {
  const existing = await db
    .select({ id: organisationMemberships.id })
    .from(organisationMemberships)
    .where(eq(organisationMemberships.userId, userId))
    .limit(1);

  if (existing.length > 0) {
    return null;
  }

  const activeOrgs = await db
    .select({ id: organisations.id })
    .from(organisations)
    .where(eq(organisations.status, "active"));

  const defaultOrgId = selectDefaultOrganisationId(
    activeOrgs,
    configuredDefaultId,
  );

  if (!defaultOrgId) {
    return null;
  }

  await db
    .insert(organisationMemberships)
    .values({
      organisationId: defaultOrgId,
      userId,
      role: "participant",
      permissions: [],
    })
    .onConflictDoNothing({
      target: [
        organisationMemberships.organisationId,
        organisationMemberships.userId,
      ],
    });

  return defaultOrgId;
}
