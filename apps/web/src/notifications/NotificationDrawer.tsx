import { useEffect, useState, useRef } from "react";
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
  Trophy,
  UserCheck,
  Users,
  Megaphone,
} from "lucide-react";
import {
  OnyxNotification,
  getNotifications,
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  clearAllNotifications,
} from "./notificationsStore";
import { soundFX } from "../audio/soundFX";

export interface NotificationNavigateTarget {
  page: string;
  tournamentId?: string;
  matchId?: string;
  eventId?: string;
  userId?: string;
  stationId?: string;
  teamId?: string;
  tab?: string;
}

interface NotificationDrawerProps {
  onClose: () => void;
  onNavigate: (page: string) => void;
  onNavigateTarget?: (target: NotificationNavigateTarget) => void;
  apiUrl?: string;
  organisationId?: string;
}

export function NotificationDrawer({
  onClose,
  onNavigate,
  onNavigateTarget,
  apiUrl,
  organisationId,
}: NotificationDrawerProps) {
  const [notifications, setNotifications] = useState<OnyxNotification[]>(() => getNotifications());
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [isClearing, setIsClearing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initial fetch from backend DB
    fetchNotifications(apiUrl, organisationId, filter).then((data) => {
      if (Array.isArray(data)) setNotifications(data);
    });

    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<OnyxNotification[]>;
      if (custom.detail) setNotifications(custom.detail);
      else setNotifications(getNotifications());
    };

    window.addEventListener("onyx_notifications_updated", handleUpdate);
    return () => window.removeEventListener("onyx_notifications_updated", handleUpdate);
  }, [apiUrl, organisationId, filter]);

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
      case "match_assignment":
        return <Gamepad2 className="w-4 h-4 text-rose-400" />;
      case "tournament_update":
        return <Trophy className="w-4 h-4 text-amber-400" />;
      case "registration":
        return <UserCheck className="w-4 h-4 text-emerald-400" />;
      case "team_invite":
        return <Users className="w-4 h-4 text-purple-400" />;
      case "announcement":
        return <Megaphone className="w-4 h-4 text-cyan-400" />;
      default:
        return <Info className="w-4 h-4 text-zinc-400" />;
    }
  };

  const handleItemClick = async (notif: OnyxNotification) => {
    soundFX.playClick();
    if (!notif.read) {
      await markNotificationAsRead(notif.id);
    }

    const targetPage = notif.actionPage || "Overview";
    const payload = notif.actionPayload || {};

    if (onNavigateTarget) {
      onNavigateTarget({
        page: targetPage,
        tournamentId: (payload.tournamentId as string) || undefined,
        matchId: (payload.matchId as string) || undefined,
        eventId: (payload.eventId as string) || undefined,
        userId: (payload.userId as string) || undefined,
        stationId: (payload.stationId as string) || undefined,
        teamId: (payload.teamId as string) || undefined,
        tab: (payload.tab as string) || undefined,
      });
    } else {
      onNavigate(targetPage);
    }
    onClose();
  };

  const handleDeleteItem = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    soundFX.playClick();
    setDeletingIds((prev) => new Set(prev).add(id));

    setTimeout(async () => {
      await deleteNotification(id);
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 220);
  };

  const handleClearAll = async () => {
    soundFX.playClick();
    setIsClearing(true);

    setTimeout(async () => {
      await clearAllNotifications();
      setIsClearing(false);
    }, 220);
  };

  const handleMarkAllRead = async () => {
    soundFX.playClick();
    await markAllNotificationsAsRead();
  };

  return (
    <div
      ref={containerRef}
      className="top-popover notification-popover animate-in fade-in zoom-in-95 duration-150"
    >
      {/* Popover Header */}
      <div
        className="popover-title flex items-center justify-between border-b pb-2.5"
        style={{ borderColor: "var(--onyx-border)" }}
      >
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
              onClick={handleMarkAllRead}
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
              onClick={handleClearAll}
              title="Clear all notifications"
              className="p-1 rounded transition hover:opacity-80 hover:text-rose-400"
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
      <div
        className="flex items-center gap-2 pt-2 px-1 text-xs border-b pb-2"
        style={{ borderColor: "var(--onyx-border-subtle)" }}
      >
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setFilter("all");
          }}
          className="px-3 py-1 rounded-full text-xs font-medium transition"
          style={{
            background: filter === "all" ? "linear-gradient(180deg, rgba(0,0,0,0.14) 0%, rgba(255,255,255,0.04) 60%, rgba(255,255,255,0.09) 100%)" : "transparent",
            color: filter === "all" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
            border: filter === "all" ? "1px solid rgba(255, 255, 255, 0.20)" : "1px solid transparent",
            boxShadow: filter === "all" ? "inset 0 2px 5px rgba(0,0,0,0.30), inset 0 -1px 0 rgba(255,255,255,0.18), inset 0 -2px 6px color-mix(in srgb, var(--onyx-accent) 18%, transparent)" : "none",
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
          className="px-3 py-1 rounded-full text-xs font-medium transition"
          style={{
            background: filter === "unread" ? "linear-gradient(180deg, rgba(0,0,0,0.14) 0%, rgba(255,255,255,0.04) 60%, rgba(255,255,255,0.09) 100%)" : "transparent",
            color: filter === "unread" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
            border: filter === "unread" ? "1px solid rgba(255, 255, 255, 0.20)" : "1px solid transparent",
            boxShadow: filter === "unread" ? "inset 0 2px 5px rgba(0,0,0,0.30), inset 0 -1px 0 rgba(255,255,255,0.18), inset 0 -2px 6px color-mix(in srgb, var(--onyx-accent) 18%, transparent)" : "none",
          }}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Notifications List */}
      <div className="onyx-tactile-scroll max-h-[360px] overflow-y-auto space-y-1.5 py-2 pr-1">
        {displayed.length === 0 ? (
          <div className="notification-empty py-8 text-center space-y-2">
            {filter === "unread" ? (
              <>
                <CheckCheck className="w-6 h-6 mx-auto opacity-40 text-emerald-400" />
                <strong className="block text-xs" style={{ color: "var(--onyx-text-primary)" }}>
                  No unread notifications
                </strong>
                <p className="text-[11px] max-w-xs mx-auto" style={{ color: "var(--onyx-text-secondary)" }}>
                  You have caught up with all match updates and tournament alerts.
                </p>
              </>
            ) : (
              <>
                <Bell className="w-6 h-6 mx-auto opacity-40" style={{ color: "var(--onyx-text-muted)" }} />
                <strong className="block text-xs" style={{ color: "var(--onyx-text-primary)" }}>
                  You're all caught up!
                </strong>
                <p className="text-[11px] max-w-xs mx-auto" style={{ color: "var(--onyx-text-secondary)" }}>
                  Match verifications, tournament announcements, and station alerts will appear here.
                </p>
              </>
            )}
          </div>
        ) : (
          displayed.map((n) => {
            const isDeleting = deletingIds.has(n.id);
            const isClearingItem = isClearing;

            return (
              <div
                key={n.id}
                onClick={() => handleItemClick(n)}
                className={`group relative p-2.5 rounded-xl border transition cursor-pointer flex items-start gap-2.5 notification-item ${
                  isDeleting ? "notification-item-deleting" : ""
                } ${isClearingItem ? "notification-item-clearing" : ""}`}
                style={{
                  background: n.read
                    ? "linear-gradient(180deg, rgba(0, 0, 0, 0.14) 0%, rgba(255, 255, 255, 0.03) 100%)"
                    : "linear-gradient(180deg, rgba(0, 0, 0, 0.12) 0%, color-mix(in srgb, var(--onyx-accent) 12%, transparent) 100%)",
                  borderColor: n.read ? "rgba(255, 255, 255, 0.10)" : "color-mix(in srgb, var(--onyx-accent) 34%, rgba(255, 255, 255, 0.16))",
                  backdropFilter: "blur(14px) saturate(180%)",
                  WebkitBackdropFilter: "blur(14px) saturate(180%)",
                  boxShadow: n.read
                    ? "inset 0 1.5px 4px rgba(0, 0, 0, 0.24)"
                    : "inset 0 1.5px 4px rgba(0, 0, 0, 0.24), inset 0 -2px 8px color-mix(in srgb, var(--onyx-accent) 18%, transparent)",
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

                <div className="flex-1 min-w-0 pr-1">
                  <div className="flex items-center justify-between gap-1">
                    <strong
                      className="text-xs font-semibold truncate block"
                      style={{ color: "var(--onyx-text-primary)" }}
                    >
                      {n.title}
                    </strong>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-mono" style={{ color: "var(--onyx-text-muted)" }}>
                        {n.timestamp}
                      </span>
                      {/* Individual Delete Button on hover */}
                      <button
                        type="button"
                        onClick={(e) => handleDeleteItem(e, n.id)}
                        title="Delete notification"
                        className="opacity-0 group-hover:opacity-100 hover:text-rose-400 p-0.5 rounded transition-all"
                        style={{ color: "var(--onyx-text-muted)" }}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <p
                    className="text-[11px] mt-0.5 leading-relaxed line-clamp-2"
                    style={{ color: "var(--onyx-text-secondary)" }}
                  >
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
            );
          })
        )}
      </div>
    </div>
  );
}
