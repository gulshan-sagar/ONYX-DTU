import { db, notifications, organisationMemberships, user, type Notification } from "@onyx/db";
import { and, desc, eq, inArray, sql } from "drizzle-orm";

export interface CreateNotificationInput {
  organisationId?: string | null;
  userId?: string | null;
  targetRole?: string | null; // "all" | "participant" | "referee" | "volunteer" | "organiser" | "admin" | "owner"
  type:
    | "match_verified"
    | "rank_promotion"
    | "dispute_update"
    | "station_booking"
    | "match_call"
    | "match_assignment"
    | "tournament_update"
    | "registration"
    | "announcement"
    | "team_invite"
    | "system";
  title: string;
  message: string;
  actionPage?: string;
  actionLabel?: string;
  actionPayload?: Record<string, unknown>;
}

// ── Real-time SSE Stream Connection Manager ─────────────────────────────

type SSEStreamWriter = (event: { event?: string; data: string; id?: string }) => void | Promise<void>;

class NotificationStreamManager {
  private userStreams = new Map<string, Set<SSEStreamWriter>>();

  addClient(userId: string, writer: SSEStreamWriter): () => void {
    if (!this.userStreams.has(userId)) {
      this.userStreams.set(userId, new Set());
    }
    const set = this.userStreams.get(userId)!;
    set.add(writer);

    return () => {
      set.delete(writer);
      if (set.size === 0) {
        this.userStreams.delete(userId);
      }
    };
  }

  async sendToUser(userId: string, eventName: string, payload: unknown) {
    const clients = this.userStreams.get(userId);
    if (!clients || clients.size === 0) return;

    const data = JSON.stringify(payload);
    for (const writer of Array.from(clients)) {
      try {
        await writer({ event: eventName, data });
      } catch {
        clients.delete(writer);
      }
    }
  }

  async sendToMultipleUsers(userIds: string[], eventName: string, payload: unknown) {
    for (const userId of userIds) {
      await this.sendToUser(userId, eventName, payload);
    }
  }
}

export const notificationStreamManager = new NotificationStreamManager();

// ── Database Operations ────────────────────────────────────────────────

export async function ensureDefaultNotifications(userId: string, organisationId?: string | null): Promise<void> {
  const existing = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(eq(notifications.userId, userId));

  const total = Number(existing[0]?.count || 0);
  if (total > 0) return;

  let resolvedOrgId = organisationId;
  if (!resolvedOrgId) {
    const membership = await db
      .select({ orgId: organisationMemberships.organisationId })
      .from(organisationMemberships)
      .where(eq(organisationMemberships.userId, userId))
      .limit(1);
    if (membership.length > 0) {
      resolvedOrgId = membership[0].orgId;
    }
  }

  const defaultItems = [
    {
      userId,
      organisationId: resolvedOrgId || null,
      type: "system",
      title: "Welcome to ONYX DTU Esports",
      message: "Official campus arena at Academic Block 4 is live. Upload match endscreens to calibrate your campus rating.",
      actionPage: "AI Match Analyzer",
      actionLabel: "Analyze Match",
      actionPayload: { feature: "ai-match-analyzer" },
      read: false,
      createdAt: new Date(Date.now() - 60000),
    },
    {
      userId,
      organisationId: resolvedOrgId || null,
      type: "tournament_update",
      title: "Tournament Directorate Active",
      message: "Lead Organizer Gulshan Sagar (+91 93196 97392 / onyxplatforms.gg@gmail.com) verified DTU Champions Cup rosters.",
      actionPage: "Tournaments",
      actionLabel: "View Brackets",
      actionPayload: { feature: "tournaments" },
      read: false,
      createdAt: new Date(Date.now() - 600000),
    },
    {
      userId,
      organisationId: resolvedOrgId || null,
      type: "station_booking",
      title: "Esports Lab Stations Online",
      message: "Stations 01-12 in Academic Block 4 Ground Floor are ready for practice scrims and tournament fixtures.",
      actionPage: "Gaming stations",
      actionLabel: "Book Station",
      actionPayload: { feature: "gaming-stations" },
      read: true,
      createdAt: new Date(Date.now() - 3600000),
    },
  ];

  for (const item of defaultItems) {
    await db.insert(notifications).values(item);
  }
}

export async function createNotification(input: CreateNotificationInput): Promise<Notification[]> {
  const orgId = input.organisationId || null;
  const targetRole = input.targetRole || null;
  const targetUserIds: string[] = [];

  if (input.userId) {
    targetUserIds.push(input.userId);
  } else if (orgId) {
    if (!targetRole || targetRole === "all") {
      const members = await db
        .select({ userId: organisationMemberships.userId })
        .from(organisationMemberships)
        .where(eq(organisationMemberships.organisationId, orgId));
      for (const m of members) targetUserIds.push(m.userId);
    } else {
      let allowedRoles: string[] = [targetRole];
      if (targetRole === "referee" || targetRole === "volunteer" || targetRole === "organiser") {
        allowedRoles = [targetRole, "admin", "owner"];
      } else if (targetRole === "admin") {
        allowedRoles = ["admin", "owner"];
      }

      const members = await db
        .select({ userId: organisationMemberships.userId })
        .from(organisationMemberships)
        .where(
          and(
            eq(organisationMemberships.organisationId, orgId),
            inArray(organisationMemberships.role, allowedRoles as any),
          ),
        );
      for (const m of members) targetUserIds.push(m.userId);
    }
  }

  // Deduplicate
  const uniqueUserIds = Array.from(new Set(targetUserIds));
  if (uniqueUserIds.length === 0) return [];

  const createdNotifications: Notification[] = [];

  for (const uid of uniqueUserIds) {
    try {
      const [inserted] = await db
        .insert(notifications)
        .values({
          organisationId: orgId,
          userId: uid,
          targetRole,
          type: input.type,
          title: input.title,
          message: input.message,
          read: false,
          actionPage: input.actionPage || null,
          actionLabel: input.actionLabel || null,
          actionPayload: input.actionPayload || {},
        })
        .returning();

      if (inserted) {
        createdNotifications.push(inserted);

        // Get unread count for real-time dispatch
        const [unreadRow] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(notifications)
          .where(and(eq(notifications.userId, uid), eq(notifications.read, false)));

        const unreadCount = Number(unreadRow?.count || 1);

        // Stream real-time update to this user
        notificationStreamManager.sendToUser(uid, "notification", {
          action: "new",
          notification: {
            ...inserted,
            timestamp: "Just now",
          },
          unreadCount,
        }).catch(() => {});
      }
    } catch (e) {
      console.error(`Failed to create notification for user ${uid}:`, e);
    }
  }

  return createdNotifications;
}

export async function getUserNotifications(
  userId: string,
  options: { filter?: "all" | "unread"; limit?: number; organisationId?: string } = {},
) {
  const { filter = "all", limit = 50, organisationId } = options;

  const conditions = [eq(notifications.userId, userId)];
  if (organisationId) {
    conditions.push(eq(notifications.organisationId, organisationId));
  }
  if (filter === "unread") {
    conditions.push(eq(notifications.read, false));
  }

  const items = await db
    .select()
    .from(notifications)
    .where(and(...conditions))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);

  const unreadConditions = [eq(notifications.userId, userId), eq(notifications.read, false)];
  if (organisationId) {
    unreadConditions.push(eq(notifications.organisationId, organisationId));
  }

  const [unreadRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(...unreadConditions));

  const unreadCount = Number(unreadRow?.count || 0);

  return {
    notifications: items,
    unreadCount,
    totalCount: items.length,
  };
}

export async function markNotificationAsRead(id: string, userId: string): Promise<boolean> {
  const [updated] = await db
    .update(notifications)
    .set({ read: true, updatedAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
    .returning();

  if (!updated) return false;

  const [unreadRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));

  const unreadCount = Number(unreadRow?.count || 0);

  notificationStreamManager.sendToUser(userId, "notification", {
    action: "read",
    id,
    unreadCount,
  }).catch(() => {});

  return true;
}

export async function markAllNotificationsAsRead(userId: string, organisationId?: string): Promise<number> {
  const conditions = [eq(notifications.userId, userId), eq(notifications.read, false)];
  if (organisationId) {
    conditions.push(eq(notifications.organisationId, organisationId));
  }

  const updated = await db
    .update(notifications)
    .set({ read: true, updatedAt: new Date() })
    .where(and(...conditions))
    .returning();

  notificationStreamManager.sendToUser(userId, "notification", {
    action: "read_all",
    unreadCount: 0,
  }).catch(() => {});

  return updated.length;
}

export async function deleteNotification(id: string, userId: string): Promise<boolean> {
  const deleted = await db
    .delete(notifications)
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
    .returning();

  if (deleted.length === 0) return false;

  const [unreadRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));

  const unreadCount = Number(unreadRow?.count || 0);

  notificationStreamManager.sendToUser(userId, "notification", {
    action: "delete",
    id,
    unreadCount,
  }).catch(() => {});

  return true;
}

export async function clearAllNotifications(userId: string, organisationId?: string): Promise<number> {
  const conditions = [eq(notifications.userId, userId)];
  if (organisationId) {
    conditions.push(eq(notifications.organisationId, organisationId));
  }

  const deleted = await db
    .delete(notifications)
    .where(and(...conditions))
    .returning();

  notificationStreamManager.sendToUser(userId, "notification", {
    action: "clear_all",
    unreadCount: 0,
  }).catch(() => {});

  return deleted.length;
}
