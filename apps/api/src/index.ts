import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { verifyDatabaseConnection } from "@onyx/db";
import { authRoutes } from "./auth/routes";
import { organisationRoutes } from "./organisations/routes";
import { tournamentRoutes } from "./tournaments/routes";
import { matchRoutes } from "./tournaments/match-routes";
import { operationsRoutes } from "./operations/routes";
import { analyticsRoutes } from "./analytics/routes";

const app = new Hono();
const webUrl = process.env.WEB_URL ?? "http://localhost:5173";

app.use(
  "*",
  cors({
    origin: webUrl,
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);

app.route("/", authRoutes);
app.route("/api/organisations", organisationRoutes);
app.route("/api/organisations", tournamentRoutes);
app.route("/api/organisations", matchRoutes);
app.route("/api/organisations", operationsRoutes);
app.route("/api/organisations", analyticsRoutes);

app.get("/", (c) =>
  c.json({
    name: "ONYX-DTU API",
    version: "0.3.0",
    status: "operational",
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

const port = Number(process.env.PORT ?? 8787);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`ONYX API listening on http://localhost:${info.port}`);
});

export type AppType = typeof app;
