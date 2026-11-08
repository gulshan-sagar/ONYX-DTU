export type ID = string;

export type OrganisationBranding = {
  displayName: string;
  shortName?: string;
  logoUrl?: string;
  tagline?: string;
  primaryColor: string;
  secondaryColor: string;
};

export type ApiError = {
  error: {
    code: string;
    message: string;
    requestId?: string;
  };
};

export const ORGANISATION_ROLES = [
  "owner",
  "admin",
  "organiser",
  "referee",
  "volunteer",
  "participant",
] as const;

export type OrganisationRole = (typeof ORGANISATION_ROLES)[number];
