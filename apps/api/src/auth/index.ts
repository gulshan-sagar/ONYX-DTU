
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import {
  db,
  organisationMemberships,
  organisations,
  playerProfiles,
  user,
} from "@onyx/db";
import { sendTransactionalEmail, createActionEmailHtml } from "./email.js";
import { selectDefaultOrganisationId } from "./org-onboarding.js";

const webUrl = process.env.WEB_URL ?? "http://localhost:5173";
const isProduction = process.env.NODE_ENV === "production";
const requireEmailVerification =
  process.env.REQUIRE_EMAIL_VERIFICATION === "true";

const googleIsConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
);

const discordIsConfigured = Boolean(
  process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET,
);

if (
  !process.env.BETTER_AUTH_SECRET ||
  process.env.BETTER_AUTH_SECRET.length < 32
) {
  throw new Error(
    "BETTER_AUTH_SECRET must be set and contain at least 32 characters.",
  );
}

export const auth = betterAuth({
  appName: "ONYX Platform",

  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:8787",
  secret: process.env.BETTER_AUTH_SECRET,

  trustedOrigins: (process.env.WEB_URL ?? "http://localhost:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),

  database: drizzleAdapter(db, { provider: "pg" }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification,

    sendResetPassword: async ({ user: authUser, url, token }) => {
      if (!authUser.email) {
        throw new Error("Password reset recipient email is missing.");
      }

      const webResetUrl = token
        ? `${webUrl}/reset-password?token=${token}`
        : url;

      console.info("[AUTH] Password reset email requested.");

      await sendTransactionalEmail({
        to: authUser.email,
        subject: "Reset your ONYX Platform password",
        html: createActionEmailHtml(
          "Reset your password",
          webResetUrl,
          "Reset password",
        ),
        directUrl: webResetUrl,
        token,
        type: "reset-password",
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: false,
    autoSignInAfterVerification: true,

    sendVerificationEmail: async ({ user: authUser, url, token }) => {
      if (!authUser.email) {
        throw new Error("Verification recipient email is missing.");
      }

      console.info("[AUTH] Verification email requested.");

      await sendTransactionalEmail({
        to: authUser.email,
        subject: "Verify your ONYX Platform email",
        html: createActionEmailHtml(
          "Verify your email address",
          url,
          "Verify email",
        ),
        directUrl: url,
        token,
        type: "verify-email",
      });
    },
  },

  account: {
    accountLinking: {
      enabled: true,
      allowDifferentEmails: false,
    },
    encryptOAuthTokens: true,
  },

  socialProviders: {
    ...(googleIsConfigured
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            requireEmailVerification: true,
          },
        }
      : {}),

    ...(discordIsConfigured
      ? {
          discord: {
            clientId: process.env.DISCORD_CLIENT_ID!,
            clientSecret: process.env.DISCORD_CLIENT_SECRET!,
            requireEmailVerification: true,
          },
        }
      : {}),
  },

  advanced: {
    defaultCookieAttributes: {
      sameSite: isProduction ? "none" : "lax",
      secure: isProduction,
      httpOnly: true,
    },
  },

  databaseHooks: {
    user: {
      create: {
        after: async (newUser) => {
          if (!requireEmailVerification) {
            await db
              .update(user)
              .set({ emailVerified: true })
              .where(eq(user.id, newUser.id));
          }

          const email =
            typeof newUser.email === "string" ? newUser.email : "";

          const name =
            typeof newUser.name === "string" ? newUser.name : "";

          const displayName =
            name.trim() || email.split("@")[0] || "Player";

          await db
            .insert(playerProfiles)
            .values({
              userId: newUser.id,
              displayName: displayName.slice(0, 80),
            })
            .onConflictDoNothing({
              target: playerProfiles.userId,
            });

          try {
            const activeOrgs = await db
              .select({ id: organisations.id })
              .from(organisations)
              .where(eq(organisations.status, "active"));

            const defaultOrgId = selectDefaultOrganisationId(
              activeOrgs,
              process.env.DEFAULT_ORGANISATION_ID,
            );

            if (defaultOrgId) {
              await db
                .insert(organisationMemberships)
                .values({
                  organisationId: defaultOrgId,
                  userId: newUser.id,
                  role: "participant",
                  permissions: [],
                })
                .onConflictDoNothing({
                  target: [
                    organisationMemberships.organisationId,
                    organisationMemberships.userId,
                  ],
                });
            }
          } catch (error) {
            console.error("[AUTH] Failed to assign default organisation membership during signup:", {
              userId: newUser.id,
              message: error instanceof Error ? error.message : String(error),
            });
          }
        },
      },
    },
  },
});

export const authConfiguration = {
  googleEnabled: googleIsConfigured,
  discordEnabled: discordIsConfigured,
  requireEmailVerification,
};
