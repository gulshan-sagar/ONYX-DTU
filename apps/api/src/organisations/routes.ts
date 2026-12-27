import { Hono } from "hono";
import { and, desc, eq, ne, or, sql } from "drizzle-orm";
import { isValidSocialLinks } from "./social-links.js";
import { isValidDiscordWebhookUrl, sendDiscordNotification } from "../services/discord.js";
import {
  db, events, organisationMemberships, organisations, playerProfiles, tournaments, user,
  type MembershipRole,
} from "@onyx/db";
import {
  requireOrganisationPermission,
  requireOwner,
  validatePermissionOverrides,
} from "../auth/permissions.js";
import {
  ALL_ORGANISATION_ROLES,
  canAssignRole,
  canChangeMemberRole,
  canRemoveMember,
  canManageAdmins,
  canManageSecuritySettings,
  isUuid,
} from "../auth/role-policy.js";

const routes = new Hono();

// Shared middleware definitions
const viewOrg = requireOrganisationPermission("org:view");
const updateOrg = requireOrganisationPermission("org:update");
const viewMembers = requireOrganisationPermission("members:view");
const inviteMembers = requireOrganisationPermission("members:invite");
const removeMembers = requireOrganisationPermission("members:remove");
const manageRoles = requireOrganisationPermission("members:manage_roles");
const managePermissions = requireOrganisationPermission("members:manage_permissions");
const transferOwnership = requireOrganisationPermission("org:transfer_ownership");

const viewEvents = requireOrganisationPermission("events:view");
const createEvents = requireOrganisationPermission("events:create");
const updateEvents = requireOrganisationPermission("events:update");
const publishEvents = requireOrganisationPermission("events:publish");
const deleteDraftEvents = requireOrganisationPermission("events:delete_draft");
const manageIntegrations = requireOrganisationPermission("integrations:manage");

const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const hasOwn = (obj: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

/**
 * Shallow-merge incoming organisation settings onto existing settings so
 * server-managed keys (e.g. securitySettings, discordWebhookUrl) omitted from
 * partial PATCH payloads are preserved. Nested plain objects (not arrays) are
 * also merged one level deep so updating a single nested property preserves
 * sibling keys. Unsafe prototype-pollution keys are ignored at every level.
 */
export function mergeOrganisationSettings(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(existing)) {
    if (UNSAFE_OBJECT_KEYS.has(key)) continue;
    merged[key] = value;
  }
  for (const [key, value] of Object.entries(incoming)) {
    if (UNSAFE_OBJECT_KEYS.has(key) || value === undefined) continue;
    const prev = hasOwn(merged, key) ? merged[key] : undefined;
    if (isObject(prev) && isObject(value)) {
      const nested: Record<string, unknown> = {};
      for (const [pKey, pVal] of Object.entries(prev)) {
        if (!UNSAFE_OBJECT_KEYS.has(pKey)) nested[pKey] = pVal;
      }
      for (const [nKey, nVal] of Object.entries(value)) {
        if (!UNSAFE_OBJECT_KEYS.has(nKey) && nVal !== undefined) {
          nested[nKey] = nVal;
        }
      }
      merged[key] = nested;
    } else {
      merged[key] = value;
    }
  }
  return merged;
}

const slugify = (value: string) => value.normalize("NFKD").toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 180);

function parseDate(value: unknown): Date | null | undefined {
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

// Organisation profile is visible to all active members.
routes.get("/:organisationId", viewOrg, (c) => c.json({ organisation: c.get("organisation") }));

// Branding & settings updates. Security-critical settings require owner privilege.
routes.patch("/:organisationId", updateOrg, async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body)) return c.json({ error: "Request body must be a JSON object." }, 400);

  const actor = c.get("organisationMembership");
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  const limits: Record<string, number> = { displayName: 120, shortName: 40, tagline: 180, contactEmail: 255 };

  for (const [field, max] of Object.entries(limits)) {
    if (!(field in body)) continue;
    const value = body[field];
    if ((field === "displayName" && (typeof value !== "string" || !value.trim())) || (value !== null && (typeof value !== "string" || value.trim().length > max))) {
      return c.json({ error: `${field} must be valid text with at most ${max} characters.` }, 400);
    }
    updates[field] = typeof value === "string" ? value.trim() : null;
  }

  for (const field of ["primaryColor", "secondaryColor"] as const) {
    if (!(field in body)) continue;
    if (typeof body[field] !== "string" || !/^#[0-9a-fA-F]{6}$/.test(body[field] as string)) {
      return c.json({ error: `${field} must be a six-digit hex colour.` }, 400);
    }
    updates[field] = body[field];
  }

  for (const field of ["logoUrl", "websiteUrl"] as const) {
    if (!(field in body)) continue;
    const value = body[field];
    if (value !== null) {
      if (typeof value !== "string") return c.json({ error: `${field} must be a URL or null.` }, 400);
      try { const url = new URL(value); if (!["http:", "https:"].includes(url.protocol)) throw new Error(); }
      catch { return c.json({ error: `${field} must be a valid HTTP or HTTPS URL.` }, 400); }
    }
    updates[field] = value;
  }

  if ("socialLinks" in body) {
    if (!isValidSocialLinks(body.socialLinks)) {
      return c.json({
        error: "socialLinks must contain up to 10 valid HTTP or HTTPS URLs.",
      }, 400);
    }
    updates.socialLinks = body.socialLinks;
  }

  if ("settings" in body) {
    if (!isObject(body.settings)) {
      return c.json({
        error: "settings must be a valid JSON object.",
      }, 400);
    }

    const settingsKeys = Object.keys(body.settings);
    const settingsSize = JSON.stringify(body.settings).length;

    if (settingsKeys.length > 50 || settingsSize > 10000) {
      return c.json({
        error: "settings must contain at most 50 top-level keys and be no larger than 10 KB.",
      }, 400);
    }

    // Critical security settings check: only owner can modify security settings
    const criticalSecurityKeys = ["security", "securitySettings", "auth", "ownership", "allowedDomains", "ipAllowlist", "require2fa", "sso"];
    const hasSecuritySettings = settingsKeys.some((k) => criticalSecurityKeys.includes(k));

    if (hasSecuritySettings && !canManageSecuritySettings(actor.role)) {
      return c.json({ error: "Only organisation owners can modify organisation security settings." }, 403);
    }

    if ("discordWebhookUrl" in body.settings) {
      const hook = body.settings.discordWebhookUrl;
      if (typeof hook === "string" && hook.trim() && !isValidDiscordWebhookUrl(hook)) {
        return c.json(
          { error: "discordWebhookUrl must be a valid HTTPS Discord webhook URL." },
          400,
        );
      }
      if (hook !== undefined && hook !== null && typeof hook !== "string") {
        return c.json(
          { error: "discordWebhookUrl must be a valid HTTPS Discord webhook URL." },
          400,
        );
      }
    }

    const existingOrg = c.get("organisation");
    const existingSettings = isObject(existingOrg.settings)
      ? (existingOrg.settings as Record<string, unknown>)
      : {};
    const mergedSettings = mergeOrganisationSettings(existingSettings, body.settings);

    if (Object.keys(mergedSettings).length > 50 || JSON.stringify(mergedSettings).length > 10000) {
      return c.json({
        error: "settings must contain at most 50 top-level keys and be no larger than 10 KB.",
      }, 400);
    }

    updates.settings = mergedSettings;
  }

  if (Object.keys(updates).length === 1) {
    return c.json({ error: "Provide at least one supported field." }, 400);
  }

  const [organisation] = await db.update(organisations)
    .set(updates as never).where(eq(organisations.id, c.get("organisation").id)).returning();
  return c.json({ organisation });
});

// Transfer ownership flow: strictly Owner-exclusive
routes.post("/:organisationId/transfer-ownership", transferOwnership, async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body) || typeof body.newOwnerUserId !== "string" || !body.newOwnerUserId.trim()) {
    return c.json({ error: "newOwnerUserId is required." }, 400);
  }

  const actor = c.get("organisationMembership");
  const newOwnerUserId = (body.newOwnerUserId as string).trim();

  if (newOwnerUserId === actor.userId) {
    return c.json({ error: "Cannot transfer ownership to yourself." }, 400);
  }

  const orgId = c.get("organisation").id;

  const [targetMembership] = await db
    .select()
    .from(organisationMemberships)
    .where(
      and(
        eq(organisationMemberships.organisationId, orgId),
        eq(organisationMemberships.userId, newOwnerUserId),
      ),
    )
    .limit(1);

  if (!targetMembership) {
    return c.json({ error: "Target user is not a member of this organisation." }, 404);
  }

  await db.transaction(async (tx) => {
    // Elevate target to owner
    await tx
      .update(organisationMemberships)
      .set({ role: "owner", permissions: [] })
      .where(eq(organisationMemberships.id, targetMembership.id));

    // Demote current owner to admin
    await tx
      .update(organisationMemberships)
      .set({ role: "admin", permissions: [] })
      .where(eq(organisationMemberships.id, actor.id));
  });

  return c.json({
    success: true,
    message: "Ownership successfully transferred.",
    newOwnerUserId,
  });
});

// Member directory with roles and custom permissions; passwords/secrets never exposed.
routes.get("/:organisationId/members", viewMembers, async (c) => {
  const result = await db.select({
    membershipId: organisationMemberships.id,
    userId: organisationMemberships.userId,
    role: organisationMemberships.role,
    permissions: organisationMemberships.permissions,
    joinedAt: organisationMemberships.createdAt,
    displayName: playerProfiles.displayName,
    gamerTag: playerProfiles.gamerTag,
    avatarUrl: playerProfiles.avatarUrl,
  }).from(organisationMemberships)
    .leftJoin(playerProfiles, eq(playerProfiles.userId, organisationMemberships.userId))
    .where(eq(organisationMemberships.organisationId, c.get("organisation").id))
    .orderBy(desc(organisationMemberships.createdAt));
  return c.json({ members: result });
});

// Safe player directory accessible to all organisation members
routes.get("/:organisationId/players", viewOrg, async (c) => {
  const result = await db.select({
    userId: organisationMemberships.userId,
    role: organisationMemberships.role,
    joinedAt: organisationMemberships.createdAt,
    displayName: playerProfiles.displayName,
    gamerTag: playerProfiles.gamerTag,
    avatarUrl: playerProfiles.avatarUrl,
    bio: playerProfiles.bio,
    name: user.name,
  }).from(organisationMemberships)
    .innerJoin(user, eq(user.id, organisationMemberships.userId))
    .leftJoin(playerProfiles, eq(playerProfiles.userId, organisationMemberships.userId))
    .where(eq(organisationMemberships.organisationId, c.get("organisation").id))
    .orderBy(desc(organisationMemberships.createdAt));

  return c.json({ players: result });
});

// Add an existing user to this organisation with a specific role
routes.post("/:organisationId/members", inviteMembers, async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body)) return c.json({ error: "Invalid body" }, 400);

  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  if (!identifier) {
    return c.json({ error: "User email or ID is required." }, 400);
  }
  const role = typeof body.role === "string" && ALL_ORGANISATION_ROLES.includes(body.role as MembershipRole)
    ? (body.role as MembershipRole)
    : "participant";

  const actor = c.get("organisationMembership");

  if (role === "owner") {
    return c.json({ error: "Ownership cannot be assigned directly. Use ownership transfer." }, 403);
  }

  if (role === "admin" && !canManageAdmins(actor.role)) {
    return c.json({ error: "Only organisation owners can appoint administrators." }, 403);
  }

  if (!canAssignRole(actor.role, role)) {
    return c.json({ error: "You cannot assign this role." }, 403);
  }

  let customPermissions: string[] = [];
  if ("permissions" in body && Array.isArray(body.permissions)) {
    if (actor.role !== "owner") {
      return c.json({ error: "Only organisation owners can configure custom permission overrides." }, 403);
    }
    const validation = validatePermissionOverrides(role, body.permissions);
    if (!validation.valid) {
      return c.json({ error: validation.error || "Invalid permission overrides." }, 400);
    }
    customPermissions = body.permissions;
  }

  const normalizedEmail = identifier.toLowerCase();
  // Look up user by email (case-insensitive) or user id
  const [foundUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(or(eq(user.id, identifier), sql`lower(${user.email}) = ${normalizedEmail}`))
    .limit(1);

  if (!foundUser) {
    return c.json({ error: "No user found with that email or ID." }, 404);
  }

  const orgId = c.get("organisation").id;

  try {
    const [created] = await db
      .insert(organisationMemberships)
      .values({
        organisationId: orgId,
        userId: foundUser.id,
        role,
        permissions: customPermissions,
      })
      .returning();

    return c.json({ membership: created }, 201);
  } catch (err: any) {
    if (err?.code === "23505") {
      return c.json({ error: "User is already a member of this organisation." }, 409);
    }
    return c.json({ error: "Failed to add member." }, 500);
  }
});

// Changing member's role or designation: strictly Owner-exclusive
routes.patch("/:organisationId/members/:membershipId/role", manageRoles, async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body) || typeof body.role !== "string" || !ALL_ORGANISATION_ROLES.includes(body.role as MembershipRole)) {
    return c.json({ error: "A valid membership role is required." }, 400);
  }
  const nextRole = body.role as MembershipRole;
  const actor = c.get("organisationMembership");

  if (actor.role !== "owner") {
    return c.json({ error: "Only organisation owners can change member roles or designations." }, 403);
  }

  if (nextRole === "owner") {
    return c.json({ error: "Cannot assign owner role directly. Use ownership transfer." }, 403);
  }

  const [target] = await db.select().from(organisationMemberships).where(and(
    eq(organisationMemberships.id, c.req.param("membershipId")),
    eq(organisationMemberships.organisationId, c.get("organisation").id),
  )).limit(1);

  if (!target) return c.json({ error: "Membership not found in this organisation." }, 404);

  if (target.role === "owner") {
    return c.json({ error: "Cannot modify owner's role directly. Use ownership transfer." }, 403);
  }

  if (!canChangeMemberRole(actor.role, target.role, nextRole)) {
    return c.json({ error: "You cannot change this member's role." }, 403);
  }

  const [membership] = await db.update(organisationMemberships).set({ role: nextRole })
    .where(eq(organisationMemberships.id, target.id))
    .returning({ id: organisationMemberships.id, role: organisationMemberships.role, permissions: organisationMemberships.permissions });
  return c.json({ membership });
});

// Owner-controlled individual permission overrides: strictly Owner-exclusive
routes.patch("/:organisationId/members/:membershipId/permissions", managePermissions, async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body) || !Array.isArray(body.permissions)) {
    return c.json({ error: "permissions must be an array of permission strings." }, 400);
  }

  const actor = c.get("organisationMembership");
  if (actor.role !== "owner") {
    return c.json({ error: "Only organisation owners can manage permission overrides." }, 403);
  }

  const [target] = await db.select().from(organisationMemberships).where(and(
    eq(organisationMemberships.id, c.req.param("membershipId")),
    eq(organisationMemberships.organisationId, c.get("organisation").id),
  )).limit(1);

  if (!target) return c.json({ error: "Membership not found in this organisation." }, 404);

  if (target.role === "owner") {
    return c.json({ error: "Owner permissions cannot be overridden." }, 400);
  }

  const validation = validatePermissionOverrides(target.role, body.permissions);
  if (!validation.valid) {
    return c.json({ error: validation.error || "Invalid permission overrides." }, 400);
  }

  const [membership] = await db
    .update(organisationMemberships)
    .set({ permissions: body.permissions })
    .where(eq(organisationMemberships.id, target.id))
    .returning({ id: organisationMemberships.id, role: organisationMemberships.role, permissions: organisationMemberships.permissions });

  return c.json({ membership });
});

// Remove a member. Owner can remove any non-owner. Admins cannot remove other admins.
routes.delete("/:organisationId/members/:membershipId", removeMembers, async (c) => {
  const actor = c.get("organisationMembership");
  const [target] = await db.select().from(organisationMemberships).where(and(
    eq(organisationMemberships.id, c.req.param("membershipId")),
    eq(organisationMemberships.organisationId, c.get("organisation").id),
  )).limit(1);

  if (!target) return c.json({ error: "Membership not found in this organisation." }, 404);

  if (target.role === "owner") {
    return c.json({ error: "The organisation owner cannot be removed." }, 403);
  }

  if (target.role === "admin" && actor.role !== "owner") {
    return c.json({ error: "Only organisation owners can remove administrators." }, 403);
  }

  if (!canRemoveMember(actor.role, target.role)) {
    return c.json({ error: "You cannot remove this member." }, 403);
  }

  await db.delete(organisationMemberships).where(eq(organisationMemberships.id, target.id));
  return c.json({ success: true });
});

// Events routes scoped by organisation and permission-checked
routes.get("/:organisationId/events", viewEvents, async (c) => {
  const actor = c.get("organisationMembership");
  const orgId = c.get("organisation").id;

  // Non-management members (participants) can only view published events
  const hasPerm = c.get("hasPermission");
  const isManagement = hasPerm
    ? hasPerm("events:create") || hasPerm("events:update")
    : ["owner", "admin", "organiser"].includes(actor.role);
  const conditions = [eq(events.organisationId, orgId)];
  if (!isManagement) {
    conditions.push(ne(events.status, "draft"));
  }

  const result = await db.select().from(events)
    .where(and(...conditions))
    .orderBy(desc(events.createdAt));
  return c.json({ events: result });
});

routes.post("/:organisationId/events", createEvents, async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body) || typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 160) {
    return c.json({ error: "Event name must contain 2 to 160 characters." }, 400);
  }
  const slug = slugify(typeof body.slug === "string" ? body.slug : body.name);
  if (!slug) return c.json({ error: "A valid event slug is required." }, 400);
  const mode = body.mode ?? "offline";
  if (!["online", "offline", "hybrid"].includes(mode as string)) return c.json({ error: "Mode must be online, offline or hybrid." }, 400);
  const startsAt = body.startsAt === undefined ? null : parseDate(body.startsAt);
  const endsAt = body.endsAt === undefined ? null : parseDate(body.endsAt);
  if (startsAt === undefined || endsAt === undefined) return c.json({ error: "Event dates must be valid ISO strings or null." }, 400);
  if (startsAt && endsAt && endsAt < startsAt) return c.json({ error: "Event end must be after its start." }, 400);
  if (body.capacity !== undefined && body.capacity !== null && (!Number.isInteger(body.capacity) || Number(body.capacity) < 1)) {
    return c.json({ error: "Capacity must be a positive whole number or null." }, 400);
  }
  const orgId = c.get("organisation").id;
  const [duplicate] = await db.select({ id: events.id }).from(events).where(and(
    eq(events.organisationId, orgId), eq(events.slug, slug),
  )).limit(1);
  if (duplicate) return c.json({ error: "An event with this slug already exists." }, 409);
  const [event] = await db.insert(events).values({
    organisationId: orgId, name: body.name.trim(), slug,
    description: typeof body.description === "string" ? body.description.slice(0, 10000) : null,
    mode: mode as "online" | "offline" | "hybrid",
    venueName: typeof body.venueName === "string" ? body.venueName.slice(0, 180) : null,
    venueAddress: typeof body.venueAddress === "string" ? body.venueAddress.slice(0, 2000) : null,
    startsAt, endsAt,
    capacity: body.capacity === undefined ? null : body.capacity as number | null,
    rules: typeof body.rules === "string" ? body.rules.slice(0, 10000) : null,
    status: "draft",
  }).returning();
  return c.json({ event }, 201);
});

routes.patch("/:organisationId/events/:eventId", updateEvents, async (c) => {
  const orgId = c.get("organisation").id;
  const eventIdParam = c.req.param("eventId");
  if (!isUuid(eventIdParam)) return c.json({ error: "Invalid eventId UUID." }, 400);
  const [existing] = await db.select().from(events).where(and(
    eq(events.id, eventIdParam), eq(events.organisationId, orgId),
  )).limit(1);
  if (!existing) return c.json({ error: "Event not found in this organisation." }, 404);
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body)) return c.json({ error: "Request body must be a JSON object." }, 400);
  const hasCoreEdits = ["name", "description", "mode", "startsAt", "endsAt"].some((k) => k in body);
  if (existing.status !== "draft" && hasCoreEdits) return c.json({ error: "Only draft events can have core schedule and name edited." }, 409);
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if ("name" in body) {
    if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 160) return c.json({ error: "Event name must contain 2 to 160 characters." }, 400);
    updates.name = body.name.trim();
  }
  if ("description" in body) {
    if (body.description !== null && (typeof body.description !== "string" || body.description.length > 10000)) return c.json({ error: "Description must be text up to 10,000 characters or null." }, 400);
    updates.description = body.description;
  }
  if ("slug" in body) {
    if (typeof body.slug !== "string") return c.json({ error: "A valid event slug is required." }, 400);
    const nextSlug = slugify(body.slug);
    if (!nextSlug) return c.json({ error: "A valid event slug is required." }, 400);
    if (nextSlug !== existing.slug) {
      const [duplicate] = await db.select({ id: events.id }).from(events).where(and(
        eq(events.organisationId, orgId), eq(events.slug, nextSlug), ne(events.id, existing.id),
      )).limit(1);
      if (duplicate) return c.json({ error: "An event with this slug already exists." }, 409);
    }
    updates.slug = nextSlug;
  }
  if ("venueName" in body) {
    const venueName = body.venueName;
    if (venueName === null) {
      updates.venueName = null;
    } else if (typeof venueName !== "string" || venueName.trim().length > 180) {
      return c.json({ error: "venueName must be text up to 180 characters or null." }, 400);
    } else {
      updates.venueName = venueName.trim() || null;
    }
  }
  if ("venueAddress" in body) {
    const venueAddress = body.venueAddress;
    if (venueAddress === null) {
      updates.venueAddress = null;
    } else if (typeof venueAddress !== "string" || venueAddress.trim().length > 2000) {
      return c.json({ error: "venueAddress must be text up to 2,000 characters or null." }, 400);
    } else {
      updates.venueAddress = venueAddress.trim() || null;
    }
  }
  if ("capacity" in body) {
    if (body.capacity !== null && (typeof body.capacity !== "number" || !Number.isInteger(body.capacity) || body.capacity < 1)) {
      return c.json({ error: "Capacity must be a positive whole number or null." }, 400);
    }
    updates.capacity = body.capacity;
  }
  if ("rules" in body) {
    if (body.rules !== null && (typeof body.rules !== "string" || body.rules.length > 10000)) {
      return c.json({ error: "Rules must be text up to 10,000 characters or null." }, 400);
    }
    if (existing.status !== "draft") {
      const callerRole = c.get("organisationMembership")?.role;
      if (callerRole !== "owner" && callerRole !== "admin") {
        return c.json({ error: "Only Organisation Owners and Administrators can update rules/prize pool on live events." }, 403);
      }
    }
    updates.rules = body.rules;
  }
  if ("mode" in body) {
    if (!["online", "offline", "hybrid"].includes(body.mode as string)) return c.json({ error: "Invalid event mode." }, 400);
    updates.mode = body.mode;
  }
  for (const field of ["startsAt", "endsAt"] as const) {
    if (!(field in body)) continue;
    const date = parseDate(body[field]);
    if (date === undefined) return c.json({ error: `${field} must be a valid date or null.` }, 400);
    updates[field] = date;
  }
  if (Object.keys(updates).length === 1) return c.json({ error: "Provide at least one supported event field." }, 400);
  const effectiveStart = (updates.startsAt as Date | null | undefined) ?? existing.startsAt;
  const effectiveEnd = (updates.endsAt as Date | null | undefined) ?? existing.endsAt;
  if (effectiveStart && effectiveEnd && effectiveEnd < effectiveStart) return c.json({ error: "Event end must be after its start." }, 400);
  const [event] = await db.update(events).set(updates as never).where(eq(events.id, existing.id)).returning();
  return c.json({ event });
});

routes.post("/:organisationId/events/:eventId/publish", publishEvents, async (c) => {
  const [existing] = await db.select().from(events).where(and(
    eq(events.id, c.req.param("eventId")), eq(events.organisationId, c.get("organisation").id),
  )).limit(1);
  if (!existing) return c.json({ error: "Event not found in this organisation." }, 404);
  if (existing.status !== "draft") return c.json({ error: "Only draft events can be published." }, 409);
  const [event] = await db.update(events).set({ status: "published", publishedAt: new Date(), updatedAt: new Date() })
    .where(eq(events.id, existing.id)).returning();
  return c.json({ event });
});

routes.get("/:organisationId/events/:eventId", viewEvents, async (c) => {
  const orgId = c.get("organisation").id;
  const eventId = c.req.param("eventId");
  const actor = c.get("organisationMembership");

  const [event] = await db.select().from(events).where(and(
    eq(events.id, eventId), eq(events.organisationId, orgId),
  )).limit(1);

  if (!event) return c.json({ error: "Event not found in this organisation." }, 404);

  const hasPerm = c.get("hasPermission");
  const canManageEvents = hasPerm
    ? hasPerm("events:create") || hasPerm("events:update")
    : ["owner", "admin", "organiser"].includes(actor.role);
  const canManageTournaments = hasPerm
    ? hasPerm("tournaments:create") || hasPerm("tournaments:update")
    : ["owner", "admin", "organiser"].includes(actor.role);

  if (!canManageEvents && event.status === "draft") {
    return c.json({ error: "Event not found in this organisation." }, 404);
  }

  const tournamentConditions = [
    eq(tournaments.eventId, event.id),
    eq(tournaments.organisationId, orgId),
  ];
  if (!canManageTournaments) {
    tournamentConditions.push(ne(tournaments.status, "draft"));
  }

  const eventTournaments = await db
    .select()
    .from(tournaments)
    .where(and(...tournamentConditions))
    .orderBy(desc(tournaments.createdAt));

  return c.json({ event, tournaments: eventTournaments });
});

routes.delete("/:organisationId/events/:eventId", deleteDraftEvents, async (c) => {
  const [existing] = await db.select().from(events).where(and(
    eq(events.id, c.req.param("eventId")), eq(events.organisationId, c.get("organisation").id),
  )).limit(1);
  if (!existing) return c.json({ error: "Event not found in this organisation." }, 404);
  if (existing.status !== "draft") return c.json({ error: "Only draft events can be deleted." }, 409);
  await db.delete(events).where(eq(events.id, existing.id));
  return c.json({ success: true });
});

routes.post("/:organisationId/integrations/discord/test", manageIntegrations, async (c) => {
  const org = c.get("organisation");
  const res = await sendDiscordNotification(org.id, {
    title: "🔔 ONYX Test Ping",
    description: `Discord Webhook integration is working properly for **${org.displayName}**!`,
    fields: [
      { name: "Status", value: "Verified Active", inline: true },
      { name: "Organisation", value: org.displayName, inline: true },
    ],
  });
  if (!res.success) {
    return c.json({ error: res.error || "Failed to deliver Discord notification." }, 400);
  }
  return c.json({ success: true, message: "Discord test message delivered successfully!" });
});

export { routes as organisationRoutes };
