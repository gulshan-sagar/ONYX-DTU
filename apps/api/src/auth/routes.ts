import { Hono } from "hono";
import { and, eq, ne, sql } from "drizzle-orm";
import { auth, authConfiguration } from "./index.js";
import {
  devLatestActions,
  getSenderAddress,
  resolveEmailProvider,
  verifySmtpConnection,
  sendTransactionalEmail,
  createActionEmailHtml,
  getSanitizedSmtpPass,
  DEFAULT_PLATFORM_EMAIL,
} from "./email.js";
import { db, organisationMemberships, organisations, playerProfiles, user } from "@onyx/db";
import { resolveUserPermissions } from "./permissions.js";
import { isDevUtilityEnabled } from "./dev-gate.js";
import { ensureDefaultOrganisationMembership } from "./org-onboarding.js";

const authRoutes = new Hono();

// Development-only authentication utilities: fail-closed unless explicitly enabled outside production
const isDevAuth = isDevUtilityEnabled(process.env, "ENABLE_DEV_AUTH_ROUTES");

if (isDevAuth) {
  // Development-only endpoint to check email provider status and configuration
  authRoutes.get("/api/auth/dev/email-status", (context) => {
    const provider = resolveEmailProvider();
    const smtpPassConfigured = Boolean(getSanitizedSmtpPass());
    const sender = getSenderAddress();

    return context.json({
      provider,
      smtp: {
        host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
        port: Number(process.env.SMTP_PORT || 465),
        secure: process.env.SMTP_SECURE !== undefined ? process.env.SMTP_SECURE === "true" : true,
        user: process.env.SMTP_USER?.trim() || DEFAULT_PLATFORM_EMAIL,
        passConfigured: smtpPassConfigured,
        from: sender,
      },
      resend: {
        configured: Boolean(process.env.RESEND_API_KEY?.trim()),
      },
    });
  });

  // Development-only endpoint to verify SMTP connection with Gmail
  authRoutes.post("/api/auth/dev/verify-smtp", async (context) => {
    const result = await verifySmtpConnection();
    return context.json(result, result.success ? 200 : 400);
  });

  // Development-only endpoint to test sending a real email to any inbox
  authRoutes.post("/api/auth/dev/send-test-email", async (context) => {
    const body = await context.req.json().catch(() => ({}));
    const to = typeof body.to === "string" ? body.to.trim() : "";
    if (!to || !to.includes("@")) {
      return context.json({ error: "Valid recipient email address is required." }, 400);
    }

    try {
      const webUrl = process.env.WEB_URL ?? "http://localhost:5173";
      const testActionUrl = `${webUrl}/reset-password?token=test-verification-token-${Date.now()}`;
      await sendTransactionalEmail({
        to,
        subject: "Test Email from ONYX Platform (Gmail SMTP)",
        html: createActionEmailHtml("ONYX Platform Email Test", testActionUrl, "Verify Platform Email"),
        directUrl: testActionUrl,
        type: "general",
      });
      return context.json({
        success: true,
        message: `Test email successfully dispatched to ${to}`,
        from: getSenderAddress(),
        provider: resolveEmailProvider(),
      });
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return context.json(
        {
          success: false,
          error: errorMsg,
        },
        500,
      );
    }
  });

  // Development-only endpoint to retrieve the latest reset or verification link for testing
  authRoutes.get("/api/auth/dev/latest-link", (context) => {
    const emailQuery = context.req.query("email")?.toLowerCase().trim();
    if (!emailQuery) {
      return context.json({ error: "Email query param is required." }, 400);
    }
    const record = devLatestActions.get(emailQuery);
    if (!record) {
      return context.json({ found: false, link: null });
    }
    return context.json({
      found: true,
      type: record.type,
      to: record.to,
      directUrl: record.directUrl,
      token: record.token,
      createdAt: record.createdAt,
    });
  });

  // Development-only manual email verification utility
  authRoutes.post("/api/auth/dev/verify-email", async (context) => {
    const { email } = await context.req.json().catch(() => ({}));
    if (!email || typeof email !== "string") {
      return context.json({ error: "Valid email is required." }, 400);
    }
    const [updated] = await db
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.email, email.trim().toLowerCase()))
      .returning();
    return context.json({ success: Boolean(updated), user: updated ?? null });
  });
} else {
  // In production: dev endpoints are completely disabled and return 404
  authRoutes.all("/api/auth/dev/*", (context) => {
    return context.json({ error: "Endpoint not found." }, 404);
  });
}

// Better Auth owns every endpoint under /api/auth/*.
authRoutes.on(["GET", "POST"], "/api/auth/*", async (context) => {
  try {
    return await auth.handler(context.req.raw);
  } catch (error) {
    console.error("[AUTH HANDLER ERROR]", {
      message: error instanceof Error ? error.message : "Unknown error",
    });

    return context.json(
      {
        error: "Authentication service temporarily unavailable.",
      },
      500,
    );
  }
});

// Public configuration only. OAuth secrets never leave the server.
authRoutes.get("/api/config/auth", (context) => {
  return context.json(authConfiguration);
});

async function fetchUserMemberships(userId: string) {
  return db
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
    .where(eq(organisationMemberships.userId, userId));
}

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

  let memberships = await fetchUserMemberships(session.user.id);

  if (memberships.length === 0) {
    try {
      const repairedOrgId = await ensureDefaultOrganisationMembership(session.user.id);
      if (repairedOrgId) {
        memberships = await fetchUserMemberships(session.user.id);
      }
    } catch (error) {
      console.error("[AUTH] Failed to repair default organisation membership in /api/me:", {
        userId: session.user.id,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const resolvedMemberships = memberships.map((m) => ({
    ...m,
    effectivePermissions: Array.from(resolveUserPermissions(m.role, m.permissions)),
  }));

  return context.json({
    user: session.user,
    profile: profile ?? null,
    memberships: resolvedMemberships,
  });
});

const GAMER_TAG_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[-_!@#%*/\\])[a-zA-Z0-9\-_!@#%*/\\]{6,16}$/;

authRoutes.get("/api/me/username-availability", async (context) => {
  const session = await auth.api.getSession({ headers: context.req.raw.headers });

  if (!session) {
    return context.json({ error: "Authentication required." }, 401);
  }

  const raw = context.req.query("gamerTag") ?? "";
  const trimmed = raw.trim();

  if (!trimmed || !GAMER_TAG_REGEX.test(trimmed)) {
    return context.json({ available: false, reason: "invalid" });
  }

  const [existing] = await db
    .select({ id: playerProfiles.id })
    .from(playerProfiles)
    .where(
      and(
        sql`lower(${playerProfiles.gamerTag}) = lower(${trimmed})`,
        ne(playerProfiles.userId, session.user.id),
      ),
    )
    .limit(1);

  return context.json({
    available: !existing,
    reason: existing ? "taken" : "available",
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
  const gamerTag = body.gamerTag;

  if (gamerTag === undefined) {
    return context.json({ error: "Invalid gamer tag." }, 400);
  }

  if (gamerTag !== null && typeof gamerTag !== "string") {
    return context.json({ error: "Gamer tag must be a valid string or null." }, 400);
  }

  if (gamerTag === null) {
    updates.gamerTag = null;
  } else {
    const trimmed = gamerTag.trim();
    if (!trimmed) {
      updates.gamerTag = null;
    } else if (!GAMER_TAG_REGEX.test(trimmed)) {
      return context.json(
        { error: "Gamer tag must be 6-16 chars with no spaces, including uppercase, lowercase, a number (0-9), and a special symbol (- _ ! @ # % * / \\)." },
        400,
      );
    } else {
      updates.gamerTag = trimmed;
    }
  }
}

if ("bio" in body) {
  const bio = body.bio;

  if (bio === undefined) {
    return context.json({ error: "Invalid bio." }, 400);
  }

  if (bio !== null && typeof bio !== "string") {
    return context.json({ error: "Bio must be 280 characters or fewer." }, 400);
  }

  if (typeof bio === "string" && bio.length > 280) {
    return context.json({ error: "Bio must be 280 characters or fewer." }, 400);
  }

  updates.bio = bio as string | null;
}


  if ("avatarUrl" in body) {
    if (body.avatarUrl !== null) {
      if (typeof body.avatarUrl !== "string") {
        return context.json({ error: "Avatar URL must be a valid image URL or data." }, 400);
      }
      const val = body.avatarUrl.trim();
      const isHttp = val.startsWith("http://") || val.startsWith("https://");
      const isSafeDataImg = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val) && val.length <= 256_000;
      const isRelative = val.startsWith("/") && !val.startsWith("//");
      const isPreset = val.startsWith("avatar:") || val.startsWith("preset:");
      if (!isHttp && !isSafeDataImg && !isRelative && !isPreset) {
        return context.json({ error: "Avatar must be a PNG/JPEG/WebP image under ~180KB, HTTPS URL, or preset avatar." }, 400);
      }
    }
    updates.avatarUrl = body.avatarUrl ? (body.avatarUrl as string).trim() : null;
  }

  const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  const SERVER_MANAGED_ACCOUNT_KEY_RE = /^(elorating|.*_elo|.*_wins|.*_losses|.*_draws|lastverifiedmatch|verified|rank)$/i;

  if ("gamingAccounts" in body) {
    const accounts = body.gamingAccounts;
    if (accounts !== null) {
      if (
        !accounts ||
        typeof accounts !== "object" ||
        Array.isArray(accounts) ||
        Object.entries(accounts).length > 10
      ) {
        return context.json({ error: "Gaming accounts must be an object with up to 10 short text entries." }, 400);
      }

      for (const [key, value] of Object.entries(accounts)) {
        if (UNSAFE_OBJECT_KEYS.has(key)) continue;
        if (!key || key.length > 40) {
          return context.json({ error: "Gaming accounts must be an object with up to 10 short text entries." }, 400);
        }
        if (value !== null && value !== undefined && (typeof value !== "string" || value.trim().length > 100)) {
          return context.json({ error: "Gaming accounts must be an object with up to 10 short text entries." }, 400);
        }
      }
    }

    const [existingProfile] = await db
      .select({ gamingAccounts: playerProfiles.gamingAccounts })
      .from(playerProfiles)
      .where(eq(playerProfiles.userId, session.user.id))
      .limit(1);

    if (!existingProfile) {
      return context.json({ error: "Player profile was not found." }, 404);
    }

    const existingAccounts =
      existingProfile.gamingAccounts &&
      typeof existingProfile.gamingAccounts === "object" &&
      !Array.isArray(existingProfile.gamingAccounts)
        ? (existingProfile.gamingAccounts as Record<string, unknown>)
        : {};

    // Shallow-merge onto existing gamingAccounts so server-managed keys (e.g. eloRating) and untouched accounts are preserved.
    const mergedAccounts: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(existingAccounts)) {
      if (!UNSAFE_OBJECT_KEYS.has(key)) {
        mergedAccounts[key] = value;
      }
    }
    if (accounts && typeof accounts === "object") {
      for (const [key, value] of Object.entries(accounts)) {
        if (UNSAFE_OBJECT_KEYS.has(key) || SERVER_MANAGED_ACCOUNT_KEY_RE.test(key)) continue;
        if (value === null || value === undefined) {
          delete mergedAccounts[key];
        } else if (typeof value === "string") {
          const trimmed = value.trim();
          if (!trimmed) {
            delete mergedAccounts[key];
          } else {
            mergedAccounts[key] = trimmed;
          }
        }
      }
    }

    updates.gamingAccounts = mergedAccounts as Record<string, string>;
  }

  if (Object.keys(updates).length === 1) {
    return context.json({ error: "Provide at least one profile field to update." }, 400);
  }

  try {
    const [updatedProfile] = await db
      .update(playerProfiles)
      .set(updates)
      .where(eq(playerProfiles.userId, session.user.id))
      .returning();

    if (!updatedProfile) {
      return context.json({ error: "Player profile was not found." }, 404);
    }

    return context.json({ profile: updatedProfile });
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";
    if (code === "23505") {
      return context.json(
        { error: "That gamer tag is already taken. Please choose a different handle." },
        409,
      );
    }
    throw error;
  }
});

export { authRoutes };
