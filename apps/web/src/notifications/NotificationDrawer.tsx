import { useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  TrendingUp,
  ShieldCheck,
  Gamepad2,
  Radio,
  Info,
  X,
  CheckCheck,
  Trash2,
  ArrowRight,
} from "lucide-react";
import {
  OnyxNotification,
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearAllNotifications,
} from "./notificationsStore";
import { soundFX } from "../audio/soundFX";

interface NotificationDrawerProps {
  onClose: () => void;
  onNavigate: (page: string) => void;
}

export function NotificationDrawer({ onClose, onNavigate }: NotificationDrawerProps) {
  const [notifications, setNotifications] = useState<OnyxNotification[]>(() => getNotifications());
  const [filter, setFilter] = useState<"all" | "unread">("all");

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<OnyxNotification[]>;
      if (custom.detail) setNotifications(custom.detail);
      else setNotifications(getNotifications());
    };
    window.addEventListener("onyx_notifications_updated", handleUpdate);
    return () => window.removeEventListener("onyx_notifications_updated", handleUpdate);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const displayed = filter === "unread" ? notifications.filter((n) => !n.read) : notifications;

  const getIcon = (type: OnyxNotification["type"]) => {
    switch (type) {
      case "match_verified":
        return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
      case "rank_promotion":
        return <TrendingUp className="w-4 h-4 text-emerald-300" />;
      case "dispute_update":
        return <ShieldCheck className="w-4 h-4 text-amber-400" />;
      case "station_booking":
        return <Gamepad2 className="w-4 h-4 text-blue-400" />;
      case "match_call":
        return <Radio className="w-4 h-4 text-rose-400 animate-pulse" />;
      default:
        return <Info className="w-4 h-4 text-zinc-400" />;
    }
  };

  const handleItemClick = (notif: OnyxNotification) => {
    soundFX.playClick();
    if (!notif.read) markNotificationAsRead(notif.id);
    if (notif.actionPage) {
      onNavigate(notif.actionPage);
      onClose();
    }
  };

  return (
    <div className="top-popover notification-popover animate-in fade-in zoom-in-95 duration-150">
      {/* Popover Header */}
      <div className="popover-title flex items-center justify-between border-b pb-2.5" style={{ borderColor: "var(--onyx-border)" }}>
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
          <strong style={{ color: "var(--onyx-text-primary)" }}>Notifications</strong>
          {unreadCount > 0 && (
            <span
              className="px-1.5 py-0.2 rounded-full text-[10px] font-bold font-mono text-white"
              style={{ backgroundColor: "var(--onyx-accent)" }}
            >
              {unreadCount} new
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                markAllNotificationsAsRead();
              }}
              title="Mark all as read"
              className="p-1 rounded transition text-[11px] flex items-center gap-1 hover:opacity-80"
              style={{ color: "var(--onyx-text-secondary)" }}
            >
              <CheckCheck className="w-3.5 h-3.5" />
            </button>
          )}
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                clearAllNotifications();
              }}
              title="Clear all notifications"
              className="p-1 rounded transition hover:opacity-80"
              style={{ color: "var(--onyx-text-secondary)" }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded transition hover:opacity-80"
            style={{ color: "var(--onyx-text-secondary)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 pt-2 px-1 text-xs border-b pb-2" style={{ borderColor: "var(--onyx-border-subtle)" }}>
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setFilter("all");
          }}
          className="px-2.5 py-1 rounded-lg text-xs font-medium transition"
          style={{
            backgroundColor: filter === "all" ? "var(--onyx-card-elevated)" : "transparent",
            color: filter === "all" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
            border: filter === "all" ? "1px solid var(--onyx-border-accent)" : "1px solid transparent",
          }}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setFilter("unread");
          }}
          className="px-2.5 py-1 rounded-lg text-xs font-medium transition"
          style={{
            backgroundColor: filter === "unread" ? "var(--onyx-card-elevated)" : "transparent",
            color: filter === "unread" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
            border: filter === "unread" ? "1px solid var(--onyx-border-accent)" : "1px solid transparent",
          }}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Notifications List */}
      <div className="max-h-[360px] overflow-y-auto space-y-1.5 py-2 scrollbar-thin">
        {displayed.length === 0 ? (
          <div className="notification-empty py-8 text-center space-y-2">
            <Bell className="w-6 h-6 mx-auto opacity-40" style={{ color: "var(--onyx-text-muted)" }} />
            <strong className="block text-xs" style={{ color: "var(--onyx-text-primary)" }}>You're all caught up!</strong>
            <p className="text-[11px] max-w-xs mx-auto" style={{ color: "var(--onyx-text-secondary)" }}>
              Match verifications, tournament announcements, and station alerts will appear here.
            </p>
          </div>
        ) : (
          displayed.map((n) => (
            <div
              key={n.id}
              onClick={() => handleItemClick(n)}
              className="p-2.5 rounded-xl border transition cursor-pointer flex items-start gap-2.5"
              style={{
                backgroundColor: n.read ? "var(--onyx-card-subtle)" : "var(--onyx-card-elevated)",
                borderColor: n.read ? "var(--onyx-border-subtle)" : "var(--onyx-border-accent)",
              }}
            >
              <div
                className="mt-0.5 p-1 rounded-lg shrink-0 border"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "var(--onyx-border-subtle)",
                }}
              >
                {getIcon(n.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <strong className="text-xs font-semibold truncate block" style={{ color: "var(--onyx-text-primary)" }}>
                    {n.title}
                  </strong>
                  <span className="text-[10px] font-mono shrink-0" style={{ color: "var(--onyx-text-muted)" }}>{n.timestamp}</span>
                </div>
                <p className="text-[11px] mt-0.5 leading-relaxed line-clamp-2" style={{ color: "var(--onyx-text-secondary)" }}>
                  {n.message}
                </p>
                {n.actionLabel && (
                  <div
                    className="flex items-center gap-1 text-[10px] font-semibold mt-1"
                    style={{ color: "var(--onyx-accent)" }}
                  >
                    <span>{n.actionLabel}</span>
                    <ArrowRight className="w-3 h-3" />
                  </div>
                )}
              </div>
              {!n.read && (
                <span
                  className="w-2 h-2 rounded-full shrink-0 self-center"
                  style={{ backgroundColor: "var(--onyx-accent)" }}
                />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
