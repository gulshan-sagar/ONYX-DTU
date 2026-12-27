import { useEffect, useState } from "react";
import {
  Megaphone,
  Radio,
  AlertTriangle,
  X,
  Plus,
  Pin,
  Send,
  Trash2,
  Tv,
} from "lucide-react";
import { hasPermission, type PermissionContext } from "../auth/permissions";

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: "broadcast" | "match_call" | "emergency";
  isPinned: boolean;
  createdAt: string;
}

export function getAnnouncementPermissions(
  ctx?: PermissionContext | string | null,
): { canCreate: boolean; canDelete: boolean } {
  if (!ctx) {
    return { canCreate: false, canDelete: false };
  }
  return {
    canCreate: hasPermission(ctx, "announcements:create"),
    canDelete: hasPermission(ctx, "announcements:delete"),
  };
}

export function shouldPollAnnouncements(isHidden?: boolean): boolean {
  return !isHidden;
}

interface AnnouncementsBannerProps {
  organisationId: string;
  apiUrl: string;
  userRole?: string;
  permissionContext?: PermissionContext;
}

export function AnnouncementsBanner({
  organisationId,
  apiUrl,
  userRole,
  permissionContext,
}: AnnouncementsBannerProps) {
  const { canCreate, canDelete } = getAnnouncementPermissions(permissionContext ?? userRole);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const dismissedStorageKey = organisationId
    ? `onyx_announcements_dismissed_${organisationId}`
    : "";
  const bannerHiddenStorageKey = organisationId
    ? `onyx_announcements_hidden_${organisationId}`
    : "";

  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    if (!organisationId || typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(`onyx_announcements_dismissed_${organisationId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [bannerHidden, setBannerHidden] = useState<boolean>(() => {
    if (!organisationId || typeof window === "undefined") return false;
    try {
      return localStorage.getItem(`onyx_announcements_hidden_${organisationId}`) === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!organisationId || typeof window === "undefined") {
      setDismissedIds([]);
      setBannerHidden(false);
      return;
    }
    try {
      const raw = localStorage.getItem(dismissedStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setDismissedIds(Array.isArray(parsed) ? parsed : []);
      setBannerHidden(localStorage.getItem(bannerHiddenStorageKey) === "true");
    } catch {
      setDismissedIds([]);
      setBannerHidden(false);
    }
  }, [organisationId, dismissedStorageKey, bannerHiddenStorageKey]);

  const handleDismissBanner = () => {
    const allIds = Array.from(new Set([...dismissedIds, ...announcements.map((a) => a.id)]));
    setDismissedIds(allIds);
    setBannerHidden(true);
    try {
      if (dismissedStorageKey) {
        localStorage.setItem(dismissedStorageKey, JSON.stringify(allIds));
      }
      if (bannerHiddenStorageKey) {
        localStorage.setItem(bannerHiddenStorageKey, "true");
      }
    } catch {
      // Ignore storage errors
    }
  };

  // Create form
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [type, setType] = useState<"broadcast" | "match_call" | "emergency">("broadcast");
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const api = async (path: string, options: RequestInit = {}) => {
    const res = await fetch(`${apiUrl}/api/organisations/${organisationId}${path}`, {
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  };

  const loadAnnouncements = async () => {
    if (!organisationId) return;
    try {
      const res = await api("/announcements");
      setAnnouncements(res.announcements || []);
    } catch {
      // Graceful fallback
    }
  };

  useEffect(() => {
    if (!organisationId) {
      setAnnouncements([]);
      return;
    }
    loadAnnouncements();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && !shouldPollAnnouncements(document.hidden)) {
        return;
      }
      loadAnnouncements();
    }, 12000);
    return () => clearInterval(interval);
  }, [organisationId]);

  const activeAnnouncements = announcements.filter((a) => !dismissedIds.includes(a.id));

  // If a brand-new announcement arrives, automatically unhide the banner
  useEffect(() => {
    if (activeAnnouncements.length > 0 && bannerHidden) {
      setBannerHidden(false);
      try {
        if (bannerHiddenStorageKey) {
          localStorage.removeItem(bannerHiddenStorageKey);
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [activeAnnouncements.length, bannerHidden, bannerHiddenStorageKey]);

  // Cycle through active announcements
  useEffect(() => {
    if (activeAnnouncements.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % activeAnnouncements.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [activeAnnouncements.length]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate || !title.trim() || !content.trim()) return;
    try {
      setSubmitting(true);
      await api("/announcements", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          type,
          isPinned,
        }),
      });
      setTitle("");
      setContent("");
      setIsPinned(false);
      setModalOpen(false);
      await loadAnnouncements();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to post announcement");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    try {
      await api(`/announcements/${id}`, { method: "DELETE" });
      await loadAnnouncements();
    } catch {
      // Ignored
    }
  };

  if (activeAnnouncements.length === 0 && !modalOpen && (!canCreate || bannerHidden)) {
    return null;
  }

  const currentItem = activeAnnouncements[currentIdx % (activeAnnouncements.length || 1)];

  return (
    <>
      {(activeAnnouncements.length > 0 || (canCreate && !bannerHidden)) && (
        <div className="onyx-announcements-bar bg-[var(--onyx-bg-surface)] border-b border-[var(--onyx-border)] px-4 py-2 flex items-center justify-between text-xs gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.25)] shrink-0">
              <Radio className="w-3 h-3 text-[var(--onyx-accent)] onyx-beacon-live" />
              Live Alert
            </div>

            {currentItem ? (
              <div className="flex items-center gap-2 truncate">
                {currentItem.type === "match_call" && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--onyx-info-bg)] text-[var(--onyx-info)] border border-[var(--onyx-info-border)] shrink-0">
                    <Tv className="w-2.5 h-2.5 inline mr-1" /> Match Call
                  </span>
                )}
                {currentItem.type === "emergency" && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)] shrink-0">
                    <AlertTriangle className="w-2.5 h-2.5 inline mr-1" /> Alert
                  </span>
                )}
                <span className="font-semibold text-[var(--onyx-text-primary)]">{currentItem.title}:</span>
                <span className="text-[var(--onyx-text-secondary)] truncate">{currentItem.content}</span>
              </div>
            ) : (
              <span className="text-[var(--onyx-text-tertiary)] truncate">
                No active live announcements
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeAnnouncements.length > 1 && (
              <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
                {(currentIdx % activeAnnouncements.length) + 1}/{activeAnnouncements.length}
              </span>
            )}

            {canCreate && (
              <button
                onClick={() => setModalOpen(true)}
                className="px-2.5 py-1 text-[11px] font-semibold bg-[var(--onyx-bg-elevated)] hover:bg-[var(--onyx-accent-bg)] hover:text-[var(--onyx-accent)] text-[var(--onyx-text-secondary)] rounded border border-[var(--onyx-border)] transition flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Broadcast Alert
              </button>
            )}

            <button
              type="button"
              onClick={handleDismissBanner}
              className="text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-text-primary)] p-1 rounded transition bg-transparent border-0 cursor-pointer shrink-0"
              title="Dismiss live alert banner"
              aria-label="Dismiss live alert banner"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Broadcast Modal */}
      {modalOpen && canCreate && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <Megaphone className="w-5 h-5 text-rose-500" />
                Broadcast Event Announcement
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-zinc-500 hover:text-zinc-300">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1">
                  Type of Announcement
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setType("broadcast")}
                    className={`py-1.5 text-xs rounded border transition font-medium ${
                      type === "broadcast"
                        ? "bg-rose-950/80 border-rose-700 text-rose-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    Broadcast
                  </button>
                  <button
                    type="button"
                    onClick={() => setType("match_call")}
                    className={`py-1.5 text-xs rounded border transition font-medium ${
                      type === "match_call"
                        ? "bg-blue-950/80 border-blue-700 text-blue-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    Match Call
                  </button>
                  <button
                    type="button"
                    onClick={() => setType("emergency")}
                    className={`py-1.5 text-xs rounded border transition font-medium ${
                      type === "emergency"
                        ? "bg-amber-950/80 border-amber-700 text-amber-300"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    Urgent Alert
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1">Headline / Title</label>
                <input
                  type="text"
                  placeholder="e.g. Tekken 7 Semifinalists Report to Station 3"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-zinc-400 block mb-1">Details / Instructions</label>
                <textarea
                  placeholder="Provide instructions for players, stage assignments, or schedule updates..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={3}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-rose-500"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="pin-announcement"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="rounded bg-zinc-950 border-zinc-800 text-rose-600 focus:ring-0"
                />
                <label htmlFor="pin-announcement" className="text-xs text-zinc-300 cursor-pointer flex items-center gap-1">
                  <Pin className="w-3 h-3 text-zinc-400" /> Pin to top of ticker
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !title.trim() || !content.trim()}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Send className="w-3 h-3" /> Post Broadcast
                </button>
              </div>
            </form>

            {/* Existing Announcements List to Delete */}
            {announcements.length > 0 && (
              <div className="mt-5 pt-4 border-t border-zinc-800">
                <h4 className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">
                  Active Announcements ({announcements.length})
                </h4>
                <div className="max-h-36 overflow-y-auto space-y-1.5 divide-y divide-zinc-800/40">
                  {announcements.map((a) => (
                    <div key={a.id} className="pt-1.5 flex items-center justify-between text-xs">
                      <div className="truncate mr-2">
                        <span className="font-semibold text-zinc-200">{a.title}</span>
                        <span className="text-zinc-500 text-[10px] ml-2 font-mono">
                          {new Date(a.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      {canDelete && (
                        <button
                          onClick={() => handleDelete(a.id)}
                          className="text-zinc-500 hover:text-rose-400 p-1"
                          title="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
