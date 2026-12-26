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
