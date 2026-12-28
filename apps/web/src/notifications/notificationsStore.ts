/**
 * ONYX DTU Esports - Production Real-Time Notification Store
 * Connects to Neon Postgres backend & SSE Real-Time stream.
 * Automatically synchronizes match verifications, rank promotions,
 * dispute updates, station bookings, match calls, and tournament announcements.
 */

import { soundFX } from "../audio/soundFX";

export interface OnyxNotification {
  id: string;
  organisationId?: string | null;
  userId?: string | null;
  targetRole?: string | null;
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
  timestamp: string;
  createdAt: number;
  read: boolean;
  actionPage?: string;
  actionLabel?: string;
  actionPayload?: Record<string, unknown>;
}

const STORAGE_KEY_PREFIX = "onyx_notifications_cache_v2";
const REDUCED_NOTIFICATIONS_KEY = "onyx_reduced_notifications";

export function getNotificationCacheKey(userId?: string | null): string | null {
  const trimmed = typeof userId === "string" ? userId.trim() : "";
  return trimmed ? `${STORAGE_KEY_PREFIX}:${trimmed}` : null;
}

export function mergeUnreadNotifications(
  cached: OnyxNotification[],
  unreadFromServer: OnyxNotification[],
): OnyxNotification[] {
  const unreadIds = new Set(unreadFromServer.map((n) => n.id));
  const retained = cached
    .filter((n) => !unreadIds.has(n.id))
    .map((n) => (n.read ? n : { ...n, read: true }));

  return [...unreadFromServer, ...retained]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50);
}

export function isReducedNotificationsEnabled(): boolean {
  try {
    if (typeof window === "undefined") return false;
    const stored = localStorage.getItem(REDUCED_NOTIFICATIONS_KEY);
    if (stored !== null) return stored === "true";
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function setReducedNotifications(enabled: boolean): void {
  try {
    localStorage.setItem(REDUCED_NOTIFICATIONS_KEY, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function formatRelativeTime(dateInput: string | number | Date): string {
  const d = new Date(dateInput);
  const now = Date.now();
  const diffSec = Math.max(0, Math.floor((now - d.getTime()) / 1000));

  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDays = Math.floor(diffHour / 24);
  return `${diffDays}d ago`;
}

// In-memory cache
let inMemoryNotifications: OnyxNotification[] = [];
let configuredApiUrl: string = typeof window !== "undefined" && (window as any).__ONYX_API_URL__
  ? (window as any).__ONYX_API_URL__
  : import.meta.env?.VITE_API_URL || "http://localhost:8787";
let configuredOrgId: string | undefined = undefined;
let configuredUserId: string | undefined = undefined;
let eventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let currentStreamToken = 0;
let currentFetchToken = 0;
let activeVisibilityHandler: (() => void) | null = null;
const pendingDeleteIds = new Set<string>();
let isClearAllInFlight = false;

function loadCacheForUser(userId?: string): OnyxNotification[] {
  const key = getNotificationCacheKey(userId);
  if (!key || typeof localStorage === "undefined") {
    return [];
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

function persistCache(list: OnyxNotification[]) {
  inMemoryNotifications = list;
  const key = getNotificationCacheKey(configuredUserId);
  if (key && typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {}
  }
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(new CustomEvent("onyx_notifications_updated", { detail: list }));
    } catch {}
  }
}

export function getNotifications(): OnyxNotification[] {
  return inMemoryNotifications;
}

export function getUnreadCount(): number {
  return inMemoryNotifications.filter((n) => !n.read).length;
}

/**
 * Add a notification to the local store cache (no unauthenticated/dev test-trigger call).
 */
export function addNotification(
  notif: Omit<OnyxNotification, "id" | "createdAt" | "read" | "timestamp"> & { timestamp?: string },
): OnyxNotification {
  const newNotif: OnyxNotification = {
    ...notif,
    id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    createdAt: Date.now(),
    timestamp: notif.timestamp || "Just now",
    read: false,
  };
  const updated = [newNotif, ...inMemoryNotifications].slice(0, 50);
  persistCache(updated);
  return newNotif;
}

/**
 * Configure API parameters for notification requests
 */
export function setNotificationConfig(apiUrl: string, orgId?: string, userId?: string) {
  configuredApiUrl = apiUrl;
  configuredOrgId = orgId;
  const normalizedUserId = userId?.trim() || undefined;
  if (normalizedUserId !== configuredUserId) {
    currentFetchToken += 1;
    pendingDeleteIds.clear();
    isClearAllInFlight = false;
    configuredUserId = normalizedUserId;
    inMemoryNotifications = loadCacheForUser(configuredUserId);
    if (typeof window !== "undefined") {
      try {
        window.dispatchEvent(
          new CustomEvent("onyx_notifications_updated", { detail: inMemoryNotifications }),
        );
      } catch {}
    }
  }
}

/**
 * Fetch notifications from the backend database
 */
export async function fetchNotifications(
  apiUrl?: string,
  orgId?: string,
  filter?: "all" | "unread",
): Promise<OnyxNotification[]> {
  const targetUrl = apiUrl || configuredApiUrl;
  const targetOrg = orgId || configuredOrgId;
  const requestUserId = configuredUserId;
  const requestToken = ++currentFetchToken;

  const isStaleRequest = () =>
    !configuredUserId ||
    requestUserId !== configuredUserId ||
    requestToken !== currentFetchToken;

  try {
    const params = new URLSearchParams();
    if (targetOrg) params.set("organisationId", targetOrg);
    if (filter) params.set("filter", filter);
    params.set("limit", "50");

    const res = await fetch(`${targetUrl}/api/notifications?${params.toString()}`, {
      credentials: "include",
    });

    if (isStaleRequest() || !res.ok || isClearAllInFlight) {
      return inMemoryNotifications;
    }

    const data = await res.json();
    if (isStaleRequest() || isClearAllInFlight) {
      return inMemoryNotifications;
    }

    if (Array.isArray(data.notifications)) {
      const mapped: OnyxNotification[] = data.notifications
        .filter((row: any) => !pendingDeleteIds.has(row.id))
        .map((row: any) => ({
          id: row.id,
          organisationId: row.organisationId,
          userId: row.userId,
          targetRole: row.targetRole,
          type: row.type,
          title: row.title,
          message: row.message,
          read: Boolean(row.read),
          actionPage: row.actionPage || undefined,
          actionLabel: row.actionLabel || undefined,
          actionPayload: row.actionPayload || {},
          createdAt: new Date(row.createdAt).getTime(),
          timestamp: formatRelativeTime(row.createdAt),
        }));

      if (filter === "unread") {
        const merged = mergeUnreadNotifications(inMemoryNotifications, mapped);
        persistCache(merged);
        return mapped;
      }

      persistCache(mapped);
      return mapped;
    }
  } catch (err) {
    console.warn("[ONYX Notifications] Failed to fetch from backend, using cache:", err);
  }

  return inMemoryNotifications;
}

/**
 * Mark a single notification as read (persisted in DB)
 */
export async function markNotificationAsRead(id: string): Promise<void> {
  const updated = inMemoryNotifications.map((n) => (n.id === id ? { ...n, read: true } : n));
  persistCache(updated);

  try {
    await fetch(`${configuredApiUrl}/api/notifications/${id}/read`, {
      method: "PATCH",
      credentials: "include",
    });
  } catch (e) {
    console.error("[ONYX Notifications] Failed to persist read state:", e);
  }
}

/**
 * Mark all notifications as read (persisted in DB)
 */
export async function markAllNotificationsAsRead(): Promise<void> {
  const updated = inMemoryNotifications.map((n) => ({ ...n, read: true }));
  persistCache(updated);

  try {
    await fetch(`${configuredApiUrl}/api/notifications/mark-all-read`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organisationId: configuredOrgId }),
      credentials: "include",
    });
  } catch (e) {
    console.error("[ONYX Notifications] Failed to persist mark all as read:", e);
  }
}

/**
 * Delete a single notification (persisted permanently in DB).
 * Bumps currentFetchToken so any in-flight GET cannot resurrect the deleted item.
 */
export async function deleteNotification(id: string): Promise<boolean> {
  currentFetchToken++;
  pendingDeleteIds.add(id);
  const previous = inMemoryNotifications;
  const updated = inMemoryNotifications.filter((n) => n.id !== id);
  persistCache(updated);

  try {
    const res = await fetch(`${configuredApiUrl}/api/notifications/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok && res.status !== 404) {
      pendingDeleteIds.delete(id);
      persistCache(previous);
      console.error("[ONYX Notifications] Delete rejected by server:", res.status);
      return false;
    }
    pendingDeleteIds.delete(id);
    return true;
  } catch (e) {
    pendingDeleteIds.delete(id);
    persistCache(previous);
    console.error("[ONYX Notifications] Failed to persist notification delete:", e);
    return false;
  }
}

/**
 * Clear all notifications for the user (persisted permanently in DB).
 * Bumps currentFetchToken and guards against concurrent refetches so cleared items never reappear.
 * Omits organisationId filter so null-org welcome notifications are cleared too.
 */
export async function clearAllNotifications(): Promise<boolean> {
  currentFetchToken++;
  isClearAllInFlight = true;
  const previous = inMemoryNotifications;
  persistCache([]);

  try {
    const res = await fetch(`${configuredApiUrl}/api/notifications/clear-all`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) {
      isClearAllInFlight = false;
      persistCache(previous);
      console.error("[ONYX Notifications] Clear-all rejected by server:", res.status);
      return false;
    }
    currentFetchToken++;
    isClearAllInFlight = false;
    persistCache([]);
    return true;
  } catch (e) {
    isClearAllInFlight = false;
    persistCache(previous);
    console.error("[ONYX Notifications] Failed to persist clear all:", e);
    return false;
  }
}

/**
 * Real-time Server-Sent Events (SSE) Stream Manager
 */
export function initNotificationStream(apiUrl: string, orgId?: string, userId?: string): () => void {
  destroyNotificationStream();

  if (userId !== undefined) {
    setNotificationConfig(apiUrl, orgId, userId);
  } else {
    configuredApiUrl = apiUrl;
    configuredOrgId = orgId;
  }

  const streamToken = ++currentStreamToken;

  // Initial fetch from DB
  fetchNotifications(apiUrl, orgId);

  // Setup SSE
  if (typeof window === "undefined" || typeof EventSource === "undefined") {
    return () => {};
  }

  const connectSse = () => {
    if (streamToken !== currentStreamToken) return;

    if (eventSource) {
      eventSource.onerror = null;
      eventSource.close();
      eventSource = null;
    }

    try {
      const sseUrl = `${apiUrl}/api/notifications/stream`;
      const es = new EventSource(sseUrl, { withCredentials: true });
      eventSource = es;

      es.addEventListener("connected", () => {
        if (streamToken !== currentStreamToken) return;
        // Refresh notifications upon clean connection
        fetchNotifications(apiUrl, orgId);
      });

      es.addEventListener("notification", (evt: MessageEvent) => {
        if (streamToken !== currentStreamToken) return;
        try {
          const payload = JSON.parse(evt.data);

          if (payload.action === "new" && payload.notification) {
            const raw = payload.notification;
            const mapped: OnyxNotification = {
              id: raw.id,
              organisationId: raw.organisationId,
              userId: raw.userId,
              targetRole: raw.targetRole,
              type: raw.type,
              title: raw.title,
              message: raw.message,
              read: Boolean(raw.read),
              actionPage: raw.actionPage || undefined,
              actionLabel: raw.actionLabel || undefined,
              actionPayload: raw.actionPayload || {},
              createdAt: new Date(raw.createdAt).getTime(),
              timestamp: formatRelativeTime(raw.createdAt),
            };

            const filtered = inMemoryNotifications.filter((n) => n.id !== mapped.id);
            persistCache([mapped, ...filtered]);
            if (!isReducedNotificationsEnabled() || mapped.type === "match_call" || mapped.type === "dispute_update") {
              soundFX.playNotification();
            }
          } else if (payload.action === "read" && payload.id) {
            const updated = inMemoryNotifications.map((n) =>
              n.id === payload.id ? { ...n, read: true } : n,
            );
            persistCache(updated);
          } else if (payload.action === "read_all") {
            const updated = inMemoryNotifications.map((n) => ({ ...n, read: true }));
            persistCache(updated);
          } else if (payload.action === "delete" && payload.id) {
            const updated = inMemoryNotifications.filter((n) => n.id !== payload.id);
            persistCache(updated);
          } else if (payload.action === "clear_all") {
            persistCache([]);
          }
        } catch (err) {
          console.warn("[ONYX Notifications] Failed to process real-time event:", err);
        }
      });

      es.onerror = () => {
        es.onerror = null;
        es.close();
        if (eventSource === es) {
          eventSource = null;
        }
        if (streamToken !== currentStreamToken) return;
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          connectSse();
        }, 5000);
      };
    } catch (err) {
      console.warn("[ONYX Notifications] Failed to initialize SSE stream:", err);
    }
  };

  connectSse();

  // Handle visibility change (reconnect / fetch on foreground tab focus)
  if (typeof document !== "undefined") {
    activeVisibilityHandler = () => {
      if (document.visibilityState === "visible" && streamToken === currentStreamToken) {
        fetchNotifications(apiUrl, orgId);
      }
    };
    document.addEventListener("visibilitychange", activeVisibilityHandler);
  }

  return () => {
    if (streamToken === currentStreamToken) {
      destroyNotificationStream();
    }
  };
}

export function destroyNotificationStream(): void {
  currentStreamToken += 1;
  if (typeof document !== "undefined" && activeVisibilityHandler) {
    document.removeEventListener("visibilitychange", activeVisibilityHandler);
    activeVisibilityHandler = null;
  }
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (eventSource) {
    eventSource.onerror = null;
    eventSource.close();
    eventSource = null;
  }
}
