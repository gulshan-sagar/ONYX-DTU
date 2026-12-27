import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { auth } from "../auth/index.js";
import { isUuid } from "../auth/role-policy.js";
import { isDevUtilityEnabled } from "../auth/dev-gate.js";
import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  clearAllNotifications,
  createNotification,
  notificationStreamManager,
  type CreateNotificationInput,
} from "../services/notifications.js";

export const notificationRoutes = new Hono();

async function getSession(headers: Headers) {
  try {
    return await auth.api.getSession({ headers });
  } catch {
    return null;
  }
}

// ── GET /api/notifications ─────────────────────────────────────────────
// Returns list of notifications for the authenticated user, unread count
notificationRoutes.get("/", async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const filter = c.req.query("filter") === "unread" ? "unread" : "all";
  const limitParam = c.req.query("limit");
  const parsedLimit = limitParam ? parseInt(limitParam, 10) : 50;
  const limit = Number.isFinite(parsedLimit) ? Math.min(100, Math.max(1, parsedLimit)) : 50;
  const orgId = c.req.query("organisationId");

  const result = await getUserNotifications(session.user.id, {
    filter,
    limit,
    organisationId: orgId && isUuid(orgId) ? orgId : undefined,
  });

  return c.json(result);
});

// ── GET /api/notifications/unread-count ─────────────────────────────────
// Lightweight endpoint to get current unread count
notificationRoutes.get("/unread-count", async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const result = await getUserNotifications(session.user.id, { limit: 1 });
  return c.json({ unreadCount: result.unreadCount });
});

// ── PATCH /api/notifications/:id/read ──────────────────────────────────
// Mark a single notification as read
notificationRoutes.patch("/:id/read", async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const id = c.req.param("id");
  if (!isUuid(id)) {
    return c.json({ error: "Invalid notification ID" }, 400);
  }

  const success = await markNotificationAsRead(id, session.user.id);
  if (!success) {
    return c.json({ error: "Notification not found" }, 404);
  }

  return c.json({ success: true, id });
});

// ── POST /api/notifications/mark-all-read ──────────────────────────────
// Mark all notifications for the authenticated user as read
notificationRoutes.post("/mark-all-read", async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  let body: any = {};
  try {
    body = await c.req.json();
  } catch {}

  const orgId = body?.organisationId && isUuid(body.organisationId) ? body.organisationId : undefined;
  const count = await markAllNotificationsAsRead(session.user.id, orgId);

  return c.json({ success: true, markedCount: count });
});

// ── DELETE /api/notifications/clear-all ────────────────────────────────
// IMPORTANT: Register static /clear-all BEFORE /:id so Hono never captures "clear-all" as :id.
// Clear all notifications for the authenticated user (including org-less ones when no orgId filter is given)
notificationRoutes.delete("/clear-all", async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  let body: any = {};
  try {
    body = await c.req.json();
  } catch {}

  const rawOrgId = c.req.query("organisationId") ?? body?.organisationId;
  const orgId = rawOrgId && isUuid(rawOrgId) ? rawOrgId : undefined;
  const count = await clearAllNotifications(session.user.id, orgId);

  return c.json({ success: true, clearedCount: count });
});

// ── DELETE /api/notifications/:id ──────────────────────────────────────
// Delete a single notification
notificationRoutes.delete("/:id", async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const id = c.req.param("id");
  if (!isUuid(id)) {
    return c.json({ error: "Invalid notification ID" }, 400);
  }

  const success = await deleteNotification(id, session.user.id);
  if (!success) {
    return c.json({ error: "Notification not found" }, 404);
  }

  return c.json({ success: true, id });
});

// ── GET /api/notifications/stream ──────────────────────────────────────
// Real-time Server-Sent Events (SSE) stream for instant updates
notificationRoutes.get("/stream", async (c) => {
  const session = await getSession(c.req.raw.headers);
  if (!session?.user) {
    return c.text("Unauthorized", 401);
  }

  const userId = session.user.id;

  return streamSSE(c, async (stream) => {
    // Register client in the connection manager
    const removeClient = notificationStreamManager.addClient(userId, async (evt) => {
      await stream.writeSSE({
        event: evt.event || "notification",
        data: evt.data,
      });
    });

    // Send initial connection event with current unread count
    try {
      const stats = await getUserNotifications(userId, { limit: 1 });
      await stream.writeSSE({
        event: "connected",
        data: JSON.stringify({
          status: "connected",
          userId,
          unreadCount: stats.unreadCount,
          timestamp: new Date().toISOString(),
        }),
      });
    } catch {}

    // Setup periodic ping heartbeat every 20 seconds
    const pingInterval = setInterval(async () => {
      try {
        await stream.writeSSE({
          event: "ping",
          data: JSON.stringify({ t: Date.now() }),
        });
      } catch {
        clearInterval(pingInterval);
        removeClient();
      }
    }, 20000);

    // Clean up on disconnect / abort
    stream.onAbort(() => {
      clearInterval(pingInterval);
      removeClient();
    });

    // Keep stream open
    await new Promise<void>((resolve) => {
      stream.onAbort(() => resolve());
    });
  });
});

// ── POST /api/notifications/test-trigger ───────────────────────────────
// Utility endpoint (fail-closed outside explicit dev opt-in)
notificationRoutes.post("/test-trigger", async (c) => {
  if (!isDevUtilityEnabled(process.env, "ENABLE_DEV_TEST_ROUTES")) {
    return c.json({ error: "Not found" }, 404);
  }
  const session = await getSession(c.req.raw.headers);
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  let body: any = {};
  try {
    body = await c.req.json();
  } catch {}

  const input: CreateNotificationInput = {
    userId: session.user.id,
    organisationId: body.organisationId || null,
    type: body.type || "system",
    title: body.title || "Campus Fixture Alert",
    message: body.message || "New scrimmage scheduled in Academic Block 4 Arena.",
    actionPage: body.actionPage || "Matches",
    actionLabel: body.actionLabel || "View Match",
    actionPayload: body.actionPayload || {},
  };

  const created = await createNotification(input);
  return c.json({ success: true, notification: created[0] });
});
