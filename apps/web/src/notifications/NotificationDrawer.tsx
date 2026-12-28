import { useEffect, useState, useRef } from "react";
import { useSlidingPill } from "../hooks/useSlidingPill";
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
  const { containerRef: filterTrackRef, pillStyle: filterPillStyle, animate: filterPillAnimate } =
    useSlidingPill(filter);
  const [exitingItems, setExitingItems] = useState<
    Record<string, { item: OnyxNotification; direction: "left" | "right" }>
  >({});
  const [clearingSnapshot, setClearingSnapshot] = useState<OnyxNotification[] | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{ id: string; dx: number } | null>(null);
  const swipeRef = useRef<{
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    width: number;
    axis: "none" | "horizontal" | "vertical";
    dx: number;
  } | null>(null);
  const suppressClickRef = useRef<string | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const deleteTimersRef = useRef<Map<string, number>>(new Map());
  const [respondingInvId, setRespondingInvId] = useState<string | null>(null);
  const [inviteStatusMap, setInviteStatusMap] = useState<
    Record<string, { text: string; tone: "success" | "muted" | "error" }>
  >({});
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      for (const t of deleteTimersRef.current.values()) window.clearTimeout(t);
      deleteTimersRef.current.clear();
    };
  }, []);

  const handleRespondToTeamInvite = async (
    e: React.MouseEvent,
    notif: OnyxNotification,
    decision: "accept" | "decline",
  ) => {
    e.stopPropagation();
    const invitationId = notif.actionPayload?.invitationId as string | undefined;
    if (!invitationId || !apiUrl || !organisationId) return;
    soundFX.playClick();
    setRespondingInvId(invitationId);
    try {
      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/team-invitations/${invitationId}/respond`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setInviteStatusMap((prev) => ({
          ...prev,
          [invitationId]: {
            text: data?.error || "Unable to respond",
            tone: "error",
          },
        }));
        return;
      }
      if (decision === "accept") soundFX.playRankUp();
      setInviteStatusMap((prev) => ({
        ...prev,
        [invitationId]: {
          text: decision === "accept" ? "Approved — Joined!" : "Declined",
          tone: decision === "accept" ? "success" : "muted",
        },
      }));
      await markNotificationAsRead(notif.id);
      window.dispatchEvent(new CustomEvent("onyx_teams_updated"));
    } finally {
      setRespondingInvId(null);
    }
  };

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
  const baseDisplayed = filter === "unread" ? notifications.filter((n) => !n.read) : notifications;
  const displayed = (() => {
    if (isClearing && clearingSnapshot) return clearingSnapshot;
    const merged = [...baseDisplayed];
    const presentIds = new Set(merged.map((n) => n.id));
    for (const [id, entry] of Object.entries(exitingItems)) {
      if (!presentIds.has(id)) {
        merged.push(entry.item);
      }
    }
    return merged.sort((a, b) => b.createdAt - a.createdAt);
  })();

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
    if (suppressClickRef.current === notif.id) {
      suppressClickRef.current = null;
      return;
    }
    if (exitingItems[notif.id] || isClearing) return;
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

  const dismissNotification = (notif: OnyxNotification, direction: "left" | "right") => {
    if (exitingItems[notif.id] || isClearing) return;
    setActionError(null);
    setDragState((prev) => (prev?.id === notif.id ? null : prev));
    setExitingItems((prev) => ({
      ...prev,
      [notif.id]: { item: notif, direction },
    }));

    // Persist deletion immediately so closing/refreshing never resurrects the notification.
    void deleteNotification(notif.id).then((ok) => {
      if (!ok) {
        setActionError("Could not delete notification. Please check connection and retry.");
        setExitingItems((prev) => {
          const next = { ...prev };
          delete next[notif.id];
          return next;
        });
      }
    });

    const existingTimer = deleteTimersRef.current.get(notif.id);
    if (existingTimer !== undefined) window.clearTimeout(existingTimer);
    const timer = window.setTimeout(() => {
      deleteTimersRef.current.delete(notif.id);
      setExitingItems((prev) => {
        if (!prev[notif.id]) return prev;
        const next = { ...prev };
        delete next[notif.id];
        return next;
      });
    }, 240);
    deleteTimersRef.current.set(notif.id, timer);
  };

  const handleDeleteItem = (e: React.MouseEvent, notif: OnyxNotification) => {
    e.stopPropagation();
    soundFX.playClick();
    dismissNotification(notif, "right");
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>, notif: OnyxNotification) => {
    if (isClearing || exitingItems[notif.id]) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button")) return;

    const rect = e.currentTarget.getBoundingClientRect();
    swipeRef.current = {
      id: notif.id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      width: rect.width || 300,
      axis: "none",
      dx: 0,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>, notif: OnyxNotification) => {
    const s = swipeRef.current;
    if (!s || s.id !== notif.id || s.pointerId !== e.pointerId) return;

    const dx = e.clientX - s.startX;
    const dy = e.clientY - s.startY;

    if (s.axis === "none") {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        // User is vertically scrolling the notification list — release gesture.
        swipeRef.current = null;
        return;
      }
      s.axis = "horizontal";
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
    }

    if (s.axis === "horizontal") {
      s.dx = dx;
      setDragState({ id: notif.id, dx });
    }
  };

  const finishSwipe = (e: React.PointerEvent<HTMLDivElement>, notif: OnyxNotification, cancelled = false) => {
    const s = swipeRef.current;
    if (!s || s.id !== notif.id || s.pointerId !== e.pointerId) return;
    swipeRef.current = null;

    if (s.axis === "horizontal") {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {}
      suppressClickRef.current = notif.id;
      window.setTimeout(() => {
        if (suppressClickRef.current === notif.id) {
          suppressClickRef.current = null;
        }
      }, 250);

      const elapsed = Math.max(1, performance.now() - s.startTime);
      const velocity = Math.abs(s.dx) / elapsed;
      const threshold = Math.min(96, s.width * 0.3);

      if (!cancelled && (Math.abs(s.dx) >= threshold || (velocity >= 0.45 && Math.abs(s.dx) >= 44))) {
        soundFX.playClick();
        dismissNotification(notif, s.dx < 0 ? "left" : "right");
        return;
      }
    }

    setDragState((prev) => (prev?.id === notif.id ? null : prev));
  };

  const handleClearAll = async () => {
    if (isClearing || notifications.length === 0) return;
    soundFX.playClick();
    setActionError(null);

    const snapshot = baseDisplayed.length > 0 ? [...baseDisplayed] : [...notifications];
    setClearingSnapshot(snapshot);
    setIsClearing(true);

    // Fire DELETE /api/notifications/clear-all immediately so closing/refreshing never restores items.
    const clearPromise = clearAllNotifications();

    // Staggered left-slide exit animation (capped for long lists)
    const count = Math.min(Math.max(snapshot.length, 1), 10);
    const totalDelayMs = 320 + (count - 1) * 70;

    if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
    clearTimerRef.current = window.setTimeout(() => {
      clearTimerRef.current = null;
      setClearingSnapshot(null);
      setIsClearing(false);
    }, totalDelayMs);

    const ok = await clearPromise;
    if (!ok) {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
        clearTimerRef.current = null;
      }
      setClearingSnapshot(null);
      setIsClearing(false);
      setActionError("Could not clear notifications. Please check connection and try again.");
    }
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
              disabled={isClearing}
              title="Clear all notifications"
              className="p-1 rounded transition hover:opacity-80 hover:text-rose-400 disabled:opacity-40"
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

      {/* Filter Tabs with Smooth Sliding Liquid Glass Pill */}
      <div
        ref={filterTrackRef}
        className="relative flex items-center gap-1.5 pt-2 px-1 text-xs border-b pb-2"
        style={{ borderColor: "var(--onyx-border-subtle)" }}
      >
        <div
          aria-hidden="true"
          className={`onyx-nav-sliding-pill ${filterPillAnimate ? "animate" : ""}`}
          style={filterPillStyle}
        />
        <button
          type="button"
          data-pill-active={filter === "all" ? "true" : "false"}
          onClick={() => {
            soundFX.playClick();
            setFilter("all");
          }}
          className="relative z-[1] px-3 py-1 rounded-full text-xs font-medium transition-colors border border-transparent bg-transparent"
          style={{
            color: filter === "all" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
          }}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          data-pill-active={filter === "unread" ? "true" : "false"}
          onClick={() => {
            soundFX.playClick();
            setFilter("unread");
          }}
          className="relative z-[1] px-3 py-1 rounded-full text-xs font-medium transition-colors border border-transparent bg-transparent"
          style={{
            color: filter === "unread" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
          }}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {actionError && (
        <div className="mx-1 mt-2 px-3 py-2 rounded-xl border border-rose-500/35 bg-rose-500/15 text-[11px] text-rose-200 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="text-rose-200/80 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Notifications List */}
      <div className="onyx-tactile-scroll max-h-[360px] overflow-y-auto overflow-x-hidden space-y-1.5 py-2 pr-1">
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
          displayed.map((n, index) => {
            const exiting = exitingItems[n.id];
            const isClearingItem = isClearing;
            const staggerDelayMs = isClearingItem ? Math.min(index, 9) * 70 : 0;
            const isDraggingThis = dragState?.id === n.id;
            const dragDx = isDraggingThis ? dragState.dx : 0;
            const dragOpacity = isDraggingThis
              ? Math.max(0.2, 1 - Math.abs(dragDx) / 260)
              : undefined;
            const deletingClass = exiting
              ? exiting.direction === "left"
                ? "notification-item-deleting-left"
                : "notification-item-deleting-right"
              : "";

            return (
              <div key={n.id} className="notification-swipe-wrap">
                <div
                  aria-hidden="true"
                  className={`notification-swipe-bg ${
                    isDraggingThis && Math.abs(dragDx) > 12 ? "visible" : ""
                  }`}
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <Trash2 className="w-4 h-4 shrink-0" />
                </div>
                <div
                  onClick={() => handleItemClick(n)}
                  onPointerDown={(e) => handlePointerDown(e, n)}
                  onPointerMove={(e) => handlePointerMove(e, n)}
                  onPointerUp={(e) => finishSwipe(e, n, false)}
                  onPointerCancel={(e) => finishSwipe(e, n, true)}
                  className={`group relative p-3 rounded-2xl border cursor-pointer flex items-start gap-2.5 notification-item ${
                    n.read ? "hover:bg-white/[0.06]" : ""
                  } ${isDraggingThis ? "notification-item-dragging" : ""} ${deletingClass} ${
                    isClearingItem ? "notification-item-clearing" : ""
                  }`}
                  style={
                    {
                      "--onyx-clear-delay": isClearingItem ? `${staggerDelayMs}ms` : "0ms",
                      ...(isDraggingThis
                        ? {
                            transform: `translate3d(${dragDx}px, 0, 0)`,
                            opacity: dragOpacity,
                          }
                        : {}),
                      background: n.read
                        ? "rgba(255, 255, 255, 0.035)"
                        : "linear-gradient(180deg, rgba(0, 0, 0, 0.10) 0%, color-mix(in srgb, var(--onyx-accent) 14%, transparent) 100%)",
                      borderColor: n.read
                        ? "rgba(255, 255, 255, 0.08)"
                        : "color-mix(in srgb, var(--onyx-accent) 34%, rgba(255, 255, 255, 0.18))",
                      boxShadow: n.read
                        ? "none"
                        : "inset 0 1.5px 4px rgba(0, 0, 0, 0.20), inset 0 -2px 8px color-mix(in srgb, var(--onyx-accent) 18%, transparent)",
                    } as React.CSSProperties
                  }
                >
                <div
                  className="mt-0.5 p-1.5 rounded-xl shrink-0 border"
                  style={{
                    backgroundColor: "rgba(255, 255, 255, 0.05)",
                    borderColor: "rgba(255, 255, 255, 0.10)",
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
                      {/* Individual Delete Button (visible subtly on touch, hover-reveal on desktop) */}
                      <button
                        type="button"
                        onClick={(e) => handleDeleteItem(e, n)}
                        title="Delete notification"
                        aria-label="Delete notification"
                        className="opacity-70 md:opacity-0 md:group-hover:opacity-100 hover:text-rose-400 p-0.5 rounded transition-all"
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

                  {n.type === "team_invite" && typeof n.actionPayload?.invitationId === "string" && (() => {
                    const invId = n.actionPayload.invitationId as string;
                    const resolved = inviteStatusMap[invId];
                    const busy = respondingInvId === invId;
                    if (resolved) {
                      const toneClass =
                        resolved.tone === "success"
                          ? "text-[var(--onyx-success)]"
                          : resolved.tone === "error"
                            ? "text-[var(--onyx-error)]"
                            : "text-[var(--onyx-text-secondary)]";
                      return (
                        <div className={`mt-2 text-[10px] font-bold ${toneClass}`}>
                          {resolved.text}
                        </div>
                      );
                    }
                    return (
                      <div className="flex items-center gap-1.5 mt-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => handleRespondToTeamInvite(e, n, "accept")}
                          className="onyx-btn-primary !rounded-full !px-3 !py-1 !text-[10px] font-bold disabled:opacity-50"
                        >
                          {busy ? "..." : "Approve"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => handleRespondToTeamInvite(e, n, "decline")}
                          className="onyx-btn-secondary !rounded-full !px-3 !py-1 !text-[10px] font-semibold disabled:opacity-50"
                        >
                          Deny
                        </button>
                      </div>
                    );
                  })()}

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
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
