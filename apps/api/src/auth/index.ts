import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db, playerProfiles } from "@onyx/db";
import { sendTransactionalEmail, createActionEmailHtml } from "./email";

const webUrl = process.env.WEB_URL ?? "http://localhost:5173";
const isProduction = process.env.NODE_ENV === "production";
const googleIsConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
);

type EmailAction = { user: { email: string }; url: string };
type NewAuthUser = { id: string; name: string; email: string };

if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) {
  throw new Error("BETTER_AUTH_SECRET must be set and contain at least 32 characters.");
}

export const auth = betterAuth({
  appName: "ONYX Platform",
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:8787",
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [webUrl],
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }: EmailAction) => {
      await sendTransactionalEmail({
        to: user.email,
        subject: "Reset your ONYX Platform password",
        html: createActionEmailHtml("Reset your password", url, "Reset password"),
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }: EmailAction) => {
      await sendTransactionalEmail({
        to: user.email,
        subject: "Verify your ONYX Platform email",
        html: createActionEmailHtml("Verify your email address", url, "Verify email"),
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
  socialProviders: googleIsConfigured
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          requireEmailVerification: true,
        },
      }
    : {},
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
        after: async (user: NewAuthUser) => {
          const displayName = user.name.trim() || user.email.split("@")[0] || "Player";
          await db
            .insert(playerProfiles)
            .values({ userId: user.id, displayName: displayName.slice(0, 80) })
            .onConflictDoNothing({ target: playerProfiles.userId });
        },
      },
    },
  },
});

export const authConfiguration = {
  googleEnabled: googleIsConfigured,
};

