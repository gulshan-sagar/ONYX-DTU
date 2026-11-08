/**
 * ONYX DTU Esports - Interactive Notification Center Store
 * Manages live in-app notifications for match verifications,
 * rank promotions, dispute reviews, station bookings, and match calls.
 */

export interface OnyxNotification {
  id: string;
  type: "match_verified" | "rank_promotion" | "dispute_update" | "station_booking" | "match_call" | "system";
  title: string;
  message: string;
  timestamp: string;
  createdAt: number;
  read: boolean;
  actionPage?: string;
  actionLabel?: string;
}

const STORAGE_KEY = "onyx_notifications_v1";

const DEFAULT_NOTIFICATIONS: OnyxNotification[] = [
  {
    id: "notif-welcome",
    type: "system",
    title: "Welcome to ONYX DTU Esports",
    message: "Official campus arena at Academic Block 4 is live. Upload match endscreens to calibrate your campus rating.",
    timestamp: "Just now",
    createdAt: Date.now() - 60000,
    read: false,
    actionPage: "AI Match Analyzer",
    actionLabel: "Analyze Match",
  },
  {
    id: "notif-president",
    type: "system",
    title: "Tournament Directorate Active",
    message: "Lead Organizer Gulshan Sagar (+91 93196 97392 / onyxplatforms.gg@gmail.com) verified DTU Champions Cup rosters.",
    timestamp: "10m ago",
    createdAt: Date.now() - 600000,
    read: false,
    actionPage: "Tournaments",
    actionLabel: "View Brackets",
  },
  {
    id: "notif-station",
    type: "station_booking",
    title: "Esports Lab Stations Online",
    message: "Stations 01-12 in Academic Block 4 Ground Floor are ready for practice scrims and tournament fixtures.",
    timestamp: "1h ago",
    createdAt: Date.now() - 3600000,
    read: true,
    actionPage: "Gaming stations",
    actionLabel: "Book Station",
  },
];

export function getNotifications(): OnyxNotification[] {
  if (typeof window === "undefined") return DEFAULT_NOTIFICATIONS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_NOTIFICATIONS));
      return DEFAULT_NOTIFICATIONS;
    }
    return JSON.parse(raw);
  } catch {
    return DEFAULT_NOTIFICATIONS;
  }
}

export function saveNotifications(list: OnyxNotification[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent("onyx_notifications_updated", { detail: list }));
  } catch {}
}

export function addNotification(
  notif: Omit<OnyxNotification, "id" | "createdAt" | "read" | "timestamp"> & { timestamp?: string }
): OnyxNotification {
  const current = getNotifications();
  const newNotif: OnyxNotification = {
    ...notif,
    id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    createdAt: Date.now(),
    timestamp: notif.timestamp || "Just now",
    read: false,
  };
  const updated = [newNotif, ...current].slice(0, 50); // keep recent 50
  saveNotifications(updated);
  return newNotif;
}

export function markNotificationAsRead(id: string) {
  const current = getNotifications();
  const updated = current.map((n) => (n.id === id ? { ...n, read: true } : n));
  saveNotifications(updated);
}

export function markAllNotificationsAsRead() {
  const current = getNotifications();
  const updated = current.map((n) => ({ ...n, read: true }));
  saveNotifications(updated);
}

export function clearAllNotifications() {
  saveNotifications([]);
}
