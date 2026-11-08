import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { auth, authConfiguration } from "./index";
import { db, organisationMemberships, organisations, playerProfiles } from "@onyx/db";

const authRoutes = new Hono();

// Better Auth owns every endpoint under /api/auth/*.
authRoutes.on(["GET", "POST"], "/api/auth/*", (context) => {
  return auth.handler(context.req.raw);
});

// Public configuration only. OAuth secrets never leave the server.
authRoutes.get("/api/config/auth", (context) => {
  return context.json(authConfiguration);
});

// Return the current account and its memberships. The user ID always comes from the session.
authRoutes.get("/api/me", async (context) => {
  const session = await auth.api.getSession({ headers: context.req.raw.headers });

  if (!session) {
    return context.json({ error: "Authentication required." }, 401);
  }

  const [profile] = await db
    .select()
    .from(playerProfiles)
    .where(eq(playerProfiles.userId, session.user.id))
    .limit(1);

  const memberships = await db
    .select({
      id: organisationMemberships.id,
      organisationId: organisationMemberships.organisationId,
      role: organisationMemberships.role,
      permissions: organisationMemberships.permissions,
      organisationName: organisations.displayName,
      organisationSlug: organisations.slug,
    })
    .from(organisationMemberships)
    .innerJoin(
      organisations,
      eq(organisationMemberships.organisationId, organisations.id),
    )
    .where(eq(organisationMemberships.userId, session.user.id));

  return context.json({
    user: session.user,
    profile: profile ?? null,
    memberships,
  });
});

authRoutes.patch("/api/me/profile", async (context) => {
  const session = await auth.api.getSession({ headers: context.req.raw.headers });

  if (!session) {
    return context.json({ error: "Authentication required." }, 401);
  }

  let parsedBody: unknown;
  try {
    parsedBody = await context.req.json();
  } catch {
    return context.json({ error: "Request body must be valid JSON." }, 400);
  }

  if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
    return context.json({ error: "Request body must be a JSON object." }, 400);
  }

  const body = parsedBody as Record<string, unknown>;
  const updates: Partial<typeof playerProfiles.$inferInsert> = { updatedAt: new Date() };

  if ("displayName" in body) {
    if (typeof body.displayName !== "string" || body.displayName.trim().length < 1 || body.displayName.length > 80) {
      return context.json({ error: "Display name must contain 1 to 80 characters." }, 400);
    }
    updates.displayName = body.displayName.trim();
  }

  if ("gamerTag" in body) {
    if (body.gamerTag !== null && (typeof body.gamerTag !== "string" || body.gamerTag.length > 40)) {
      return context.json({ error: "Gamer tag must be 40 characters or fewer." }, 400);
    }
    updates.gamerTag = body.gamerTag;
  }

  if ("bio" in body) {
    if (body.bio !== null && (typeof body.bio !== "string" || body.bio.length > 280)) {
      return context.json({ error: "Bio must be 280 characters or fewer." }, 400);
    }
    updates.bio = body.bio;
  }

  if ("avatarUrl" in body) {
    if (body.avatarUrl !== null) {
      if (typeof body.avatarUrl !== "string") {
        return context.json({ error: "Avatar URL must be a valid image URL or data." }, 400);
      }
      const val = body.avatarUrl.trim();
      const isHttp = val.startsWith("http://") || val.startsWith("https://");
      const isDataImg = val.startsWith("data:image/");
      const isRelative = val.startsWith("/");
      const isPreset = val.startsWith("avatar:") || val.startsWith("preset:");
      if (!isHttp && !isDataImg && !isRelative && !isPreset) {
        return context.json({ error: "Avatar URL must be a valid image URL, uploaded image, or preset avatar." }, 400);
      }
    }
    updates.avatarUrl = body.avatarUrl ? (body.avatarUrl as string).trim() : null;
  }

  if ("gamingAccounts" in body) {
    const accounts = body.gamingAccounts;
    if (
      !accounts ||
      typeof accounts !== "object" ||
      Array.isArray(accounts) ||
      Object.entries(accounts).length > 10 ||
      Object.entries(accounts).some(([key, value]) => key.length > 40 || typeof value !== "string" || value.length > 100)
    ) {
      return context.json({ error: "Gaming accounts must be an object with up to 10 short text entries." }, 400);
    }
    updates.gamingAccounts = accounts as Record<string, string>;
  }

  if (Object.keys(updates).length === 1) {
    return context.json({ error: "Provide at least one profile field to update." }, 400);
  }

  const [updatedProfile] = await db
    .update(playerProfiles)
    .set(updates)
    .where(eq(playerProfiles.userId, session.user.id))
    .returning();

  if (!updatedProfile) {
    return context.json({ error: "Player profile was not found." }, 404);
  }

  return context.json({ profile: updatedProfile });
});

export { authRoutes };
