import { Hono } from "hono";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { isValidSocialLinks } from "./social-links";
import { sendDiscordNotification } from "../services/discord";
import {
  db, events, organisationMemberships, organisations, playerProfiles, tournaments, user,
  type MembershipRole,
} from "@onyx/db";
import { requireOrganisationRole } from "../auth/permissions";
import {
  ALL_ORGANISATION_ROLES,
  MANAGEMENT_ROLES,
  EVENT_MANAGEMENT_ROLES,
  canAssignRole,
  canRemoveMember,
} from "../auth/role-policy";

const routes = new Hono();
const members = requireOrganisationRole(ALL_ORGANISATION_ROLES);
const manage = requireOrganisationRole(MANAGEMENT_ROLES);
const manageEvents = requireOrganisationRole(EVENT_MANAGEMENT_ROLES);

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const slugify = (value: string) => value.normalize("NFKD").toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 180);

function parseDate(value: unknown): Date | null | undefined {
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

// Organisation profile is visible only to active members.
routes.get("/:organisationId", members, (c) => c.json({ organisation: c.get("organisation") }));

// Branding updates are limited to owners and admins. Internal ID and slug are immutable.
routes.patch("/:organisationId", manage, async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body)) return c.json({ error: "Request body must be a JSON object." }, 400);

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

  updates.settings = body.settings;
}

if (Object.keys(updates).length === 1) {
  return c.json({ error: "Provide at least one supported field." }, 400);
}
  const [organisation] = await db.update(organisations)
    .set(updates as never).where(eq(organisations.id, c.get("organisation").id)).returning();
  return c.json({ organisation });
});

// Manager-only directory; no email addresses or authentication secrets are exposed.
routes.get("/:organisationId/members", manage, async (c) => {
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
routes.get("/:organisationId/players", members, async (c) => {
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
routes.post("/:organisationId/members", manage, async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body)) return c.json({ error: "Invalid body" }, 400);

  const identifier = typeof body.identifier === "string" ? body.identifier.trim() : "";
  const role = typeof body.role === "string" && ALL_ORGANISATION_ROLES.includes(body.role as MembershipRole)
    ? (body.role as MembershipRole)
    : "participant";

  const actor = c.get("organisationMembership");
  if (!canAssignRole(actor.role, role)) {
    return c.json({ error: "You cannot assign this role." }, 403);
  }

  // Look up user by email or user id
  const [foundUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(or(eq(user.id, identifier), eq(user.email, identifier)))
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

// Only owners can appoint admins. Ownership itself needs a separate transfer flow.
routes.patch("/:organisationId/members/:membershipId/role", manage, async (c) => {
  let body: unknown;
  try { body = await c.req.json(); } catch { return c.json({ error: "Request body must be valid JSON." }, 400); }
  if (!isObject(body) || typeof body.role !== "string" || !ALL_ORGANISATION_ROLES.includes(body.role as MembershipRole)) {
    return c.json({ error: "A valid membership role is required." }, 400);
  }
  const nextRole = body.role as MembershipRole;
  const actor = c.get("organisationMembership");
  if (!canAssignRole(actor.role, nextRole)) {
    return c.json({ error: "You cannot assign that membership role." }, 403);
  }
  const [target] = await db.select().from(organisationMemberships).where(and(
    eq(organisationMemberships.id, c.req.param("membershipId")),
    eq(organisationMemberships.organisationId, c.get("organisation").id),
  )).limit(1);
  if (!target) return c.json({ error: "Membership not found in this organisation." }, 404);
  if (!canAssignRole(actor.role, target.role)) {
    return c.json({ error: "You cannot modify this member's role." }, 403);
  }
  const [membership] = await db.update(organisationMemberships).set({ role: nextRole })
    .where(eq(organisationMemberships.id, target.id))
    .returning({ id: organisationMemberships.id, role: organisationMemberships.role });
  return c.json({ membership });
});

routes.delete("/:organisationId/members/:membershipId", manage, async (c) => {
  const actor = c.get("organisationMembership");
  const [target] = await db.select().from(organisationMemberships).where(and(
    eq(organisationMemberships.id, c.req.param("membershipId")),
    eq(organisationMemberships.organisationId, c.get("organisation").id),
  )).limit(1);
  if (!target) return c.json({ error: "Membership not found in this organisation." }, 404);
  if (!canRemoveMember(actor.role, target.role)) {
    return c.json({ error: "You cannot remove this member." }, 403);
  }
  await db.delete(organisationMemberships).where(eq(organisationMemberships.id, target.id));
  return c.json({ success: true });
});

// Every event query is scoped by the organisation loaded from the membership guard.
routes.get("/:organisationId/events", members, async (c) => {
  const result = await db.select().from(events)
    .where(eq(events.organisationId, c.get("organisation").id))
    .orderBy(desc(events.createdAt));
  return c.json({ events: result });
});

routes.post("/:organisationId/events", manageEvents, async (c) => {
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

routes.patch("/:organisationId/events/:eventId", manageEvents, async (c) => {
  const orgId = c.get("organisation").id;
  const [existing] = await db.select().from(events).where(and(
    eq(events.id, c.req.param("eventId")), eq(events.organisationId, orgId),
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
  if ("rules" in body) {
    if (body.rules !== null && typeof body.rules !== "string") return c.json({ error: "Rules must be a string or null." }, 400);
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

routes.post("/:organisationId/events/:eventId/publish", manageEvents, async (c) => {
  const [existing] = await db.select().from(events).where(and(
    eq(events.id, c.req.param("eventId")), eq(events.organisationId, c.get("organisation").id),
  )).limit(1);
  if (!existing) return c.json({ error: "Event not found in this organisation." }, 404);
  if (existing.status !== "draft") return c.json({ error: "Only draft events can be published." }, 409);
  const [event] = await db.update(events).set({ status: "published", publishedAt: new Date(), updatedAt: new Date() })
    .where(eq(events.id, existing.id)).returning();
  return c.json({ event });
});

routes.get("/:organisationId/events/:eventId", members, async (c) => {
  const orgId = c.get("organisation").id;
  const eventId = c.req.param("eventId");

  const [event] = await db.select().from(events).where(and(
    eq(events.id, eventId), eq(events.organisationId, orgId),
  )).limit(1);

  if (!event) return c.json({ error: "Event not found in this organisation." }, 404);

  const eventTournaments = await db
    .select()
    .from(tournaments)
    .where(eq(tournaments.eventId, event.id))
    .orderBy(desc(tournaments.createdAt));

  return c.json({ event, tournaments: eventTournaments });
});

routes.delete("/:organisationId/events/:eventId", manage, async (c) => {
  const [existing] = await db.select().from(events).where(and(
    eq(events.id, c.req.param("eventId")), eq(events.organisationId, c.get("organisation").id),
  )).limit(1);
  if (!existing) return c.json({ error: "Event not found in this organisation." }, 404);
  if (existing.status !== "draft") return c.json({ error: "Only draft events can be deleted." }, 409);
  await db.delete(events).where(eq(events.id, existing.id));
  return c.json({ success: true });
});

routes.post("/:organisationId/integrations/discord/test", manage, async (c) => {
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
