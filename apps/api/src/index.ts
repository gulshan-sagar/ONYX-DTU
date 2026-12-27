
import { Hono } from "hono";
import { cors } from "hono/cors";
import { compress } from "hono/compress";
import { secureHeaders } from "hono/secure-headers";
import { logger } from "hono/logger";
import { verifyDatabaseConnection } from "@onyx/db";
import { authRoutes } from "./auth/routes.js";
import { organisationRoutes } from "./organisations/routes.js";
import { tournamentRoutes } from "./tournaments/routes.js";
import { matchRoutes } from "./tournaments/match-routes.js";
import { operationsRoutes } from "./operations/routes.js";
import { phase2Routes } from "./operations/phase2-routes.js";
import { analyticsRoutes } from "./analytics/routes.js";
import { searchRoutes, globalSearchRoutes } from "./search/routes.js";
import { notificationRoutes } from "./notifications/routes.js";
import { rateLimiter } from "./middleware/rate-limiter.js";

const app = new Hono();

// Debug mode configuration
const isDebug = process.env.DEBUG === "true" || process.env.NODE_ENV === "development";

if (isDebug) {
  app.use("*", logger());
}

// 1. Security Headers (nosniff, X-Frame-Options, XSS protection, HSTS, referrer policy)
app.use(
  "*",
  secureHeaders({
    xContentTypeOptions: "nosniff",
    xFrameOptions: "DENY",
    xXssProtection: "1; mode=block",
    referrerPolicy: "strict-origin-when-cross-origin",
  }),
);

// 1.5 HTTP compression (gzip/deflate) for JSON payloads; skip SSE streams so events flush immediately
const compressMiddleware = compress();
app.use("*", async (c, next) => {
  const accept = c.req.header("accept") || "";
  if (accept.includes("text/event-stream") || c.req.path.endsWith("/stream")) {
    return next();
  }
  return compressMiddleware(c, next);
});

// 2. Multi-origin CORS handling
const allowedOrigins = (process.env.WEB_URL ?? "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

// Always permit local dev origins when in development
if (process.env.NODE_ENV === "development") {
  if (!allowedOrigins.includes("http://localhost:5173")) allowedOrigins.push("http://localhost:5173");
  if (!allowedOrigins.includes("http://localhost:4173")) allowedOrigins.push("http://localhost:4173");
  if (!allowedOrigins.includes("http://127.0.0.1:5173")) allowedOrigins.push("http://127.0.0.1:5173");
}

app.use(
  "*",
  cors({
    origin: (origin) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) return allowedOrigins[0] || "*";
      if (allowedOrigins.includes(origin)) return origin;
      return null;
    },
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    exposeHeaders: ["X-RateLimit-Limit", "X-RateLimit-Remaining", "Retry-After"],
  }),
);

// 3. Rate Limiting Middleware
// Global: 180 requests per minute
app.use("/api/*", rateLimiter({ windowMs: 60 * 1000, maxRequests: 180 }));
// Sensitive Auth Mutations: 20 requests per minute (skip read-only get-session checks so shared campus NAT stays smooth)
const authMutationLimiter = rateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 20,
  message: "Too many authentication attempts. Please try again in a minute.",
});
app.use("/api/auth/*", async (c, next) => {
  if (c.req.method === "GET" && c.req.path.endsWith("/get-session")) {
    return next();
  }
  return authMutationLimiter(c, next);
});

// 4. Centralized Production Error Handler (avoids leaking stack traces)
app.onError((err, c) => {
  console.error("API Unhandled Error:", err);
  if (isDebug) {
    return c.json(
      {
        error: "Internal Server Error",
        message: err.message,
        stack: err.stack,
      },
      500,
    );
  }
  return c.json(
    {
      error: "Internal Server Error",
      message: "An unexpected error occurred. Please contact the ONYX administrator.",
    },
    500,
  );
});

app.route("/", authRoutes);
app.route("/api/organisations", organisationRoutes);
app.route("/api/organisations", tournamentRoutes);
app.route("/api/organisations", matchRoutes);
app.route("/api/organisations", operationsRoutes);
app.route("/api/organisations", phase2Routes);
app.route("/api/organisations", analyticsRoutes);
app.route("/api/organisations", searchRoutes);
app.route("/api", globalSearchRoutes);
app.route("/api/notifications", notificationRoutes);

app.get("/", (c) =>
  c.json({
    name: "ONYX-DTU API",
    version: "0.3.0",
    status: "operational",
    debug: isDebug,
  }),
);

app.get("/health", (c) =>
  c.json({
    status: "ok",
    service: "onyx-api",
    timestamp: new Date().toISOString(),
  }),
);

app.get("/health/db", async (c) => {
  try {
    await verifyDatabaseConnection();
    return c.json({
      status: "ok",
      service: "onyx-api",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Database health check failed:", error);
    return c.json(
      {
        status: "error",
        service: "onyx-api",
        database: "disconnected",
        timestamp: new Date().toISOString(),
      },
      503,
    );
  }
});

export type AppType = typeof app;

export default app;
