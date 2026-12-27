import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import writeXlsxFile from "write-excel-file/browser";
import type { Row } from "write-excel-file/browser";
import {
  QrCode,
  Copy,
  Check,
  Download,
  UserCheck,
  RefreshCw,
  Trash2,
  Search,
  FileSpreadsheet,
  Users,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  Swords,
  ChevronDown,
  Trophy,
  CalendarDays,
} from "lucide-react";
import { resolveAvatarSrc } from "../profile/avatarPresets";
import { soundFX } from "../audio/soundFX";

interface QrTargetItem {
  key: string; // "tournament:<id>" | "event:<id>"
  kind: "tournament" | "event";
  id: string;
  eventId: string;
  eventName: string | null;
  name: string;
  game?: string;
  status?: string;
  entryType?: string;
}

interface CheckInRecord {
  id: string;
  userId: string;
  tournamentId: string | null;
  tournamentName: string | null;
  registrationId: string | null;
  entryType: string | null;
  teamName: string | null;
  method: string;
  checkedInAt: string;
  checkedInByUserId: string;
  notes: string | null;
  displayName: string;
  gamerTag: string | null;
  email?: string | null;
}

interface QrUserMatch {
  userId: string;
  displayName: string;
  gamerTag: string | null;
  avatarUrl: string | null;
  email?: string | null;
  isRegistered: boolean;
  isCheckedIn: boolean;
}

interface QrCheckInViewProps {
  organisationId: string;
  apiUrl: string;
  userRole?: string;
  onOpenTournament: (tournamentId: string) => void;
  onOpenEvent?: (eventId: string) => void;
  onNavigateMatches: () => void;
}

function neutralizeExcelCell(value: string | null | undefined): string {
  const s = (value ?? "").toString();
  if (/^[=+\-@\t\r]/.test(s) || /^[=+\-@\t\r]/.test(s.trimStart())) return `'${s}`;
  return s;
}

export function QrCheckInView({
  organisationId,
  apiUrl,
  onOpenTournament,
  onOpenEvent,
  onNavigateMatches,
}: QrCheckInViewProps) {
  const [activeTab, setActiveTab] = useState<"qr" | "current">("qr");
  const [items, setItems] = useState<QrTargetItem[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number }>({
    top: 200,
    left: 200,
    width: 360,
  });

  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const [loadingTargets, setLoadingTargets] = useState(false);
  const [loadingCheckIns, setLoadingCheckIns] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [checkInInput, setCheckInInput] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [userMatches, setUserMatches] = useState<QrUserMatch[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [grantingUserId, setGrantingUserId] = useState<string | null>(null);
  const [lookupPos, setLookupPos] = useState<{ top: number; left: number; width: number }>({
    top: 300,
    left: 300,
    width: 360,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const lookupInputRef = useRef<HTMLInputElement>(null);
  const lookupMenuRef = useRef<HTMLDivElement>(null);

  const loadTargets = useCallback(async () => {
    if (!organisationId || !apiUrl) return;
    try {
      setLoadingTargets(true);
      const [tourneyRes, eventsRes] = await Promise.all([
        fetch(`${apiUrl}/api/organisations/${organisationId}/tournaments`, {
          credentials: "include",
        }),
        fetch(`${apiUrl}/api/organisations/${organisationId}/events`, {
          credentials: "include",
        }),
      ]);
      const tData = tourneyRes.ok ? await tourneyRes.json().catch(() => null) : null;
      const eData = eventsRes.ok ? await eventsRes.json().catch(() => null) : null;

      const rawEvents: Array<{ id: string; name: string; status?: string }> = Array.isArray(eData?.events)
        ? eData.events
        : [];
      const eventNameMap = new Map<string, string>();
      for (const ev of rawEvents) {
        if (ev?.id && ev?.name) eventNameMap.set(String(ev.id), String(ev.name));
      }

      const rawTournaments: any[] = Array.isArray(tData?.tournaments) ? tData.tournaments : [];
      const eventIdsWithTournament = new Set<string>();

      const tournamentItems: QrTargetItem[] = rawTournaments.map((t) => {
        eventIdsWithTournament.add(String(t.eventId));
        return {
          key: `tournament:${t.id}`,
          kind: "tournament",
          id: String(t.id),
          eventId: String(t.eventId),
          eventName: eventNameMap.get(String(t.eventId)) || null,
          name: String(t.name),
          game: t.game ? String(t.game) : undefined,
          status: t.status ? String(t.status) : undefined,
          entryType: t.entryType ? String(t.entryType) : undefined,
        };
      });

      // Standalone events (e.g. newly created event "XYZ" before any tournament is added)
      const standaloneEventItems: QrTargetItem[] = rawEvents
        .filter((ev) => !eventIdsWithTournament.has(String(ev.id)))
        .map((ev) => ({
          key: `event:${ev.id}`,
          kind: "event",
          id: String(ev.id),
          eventId: String(ev.id),
          eventName: String(ev.name),
          name: String(ev.name),
          status: ev.status ? String(ev.status) : undefined,
        }));

      const combined = [...standaloneEventItems, ...tournamentItems];
      setItems(combined);
      setSelectedKey((prev) =>
        prev && combined.some((it) => it.key === prev) ? prev : combined[0]?.key || "",
      );
    } finally {
      setLoadingTargets(false);
    }
  }, [organisationId, apiUrl]);

  useEffect(() => {
    loadTargets();
  }, [loadTargets]);

  // Live auto-sync when events or tournaments are created/updated/deleted or tab regains focus
  useEffect(() => {
    const handleSync = () => {
      loadTargets();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") loadTargets();
    };
    window.addEventListener("onyx_events_updated", handleSync);
    window.addEventListener("onyx_tournaments_updated", handleSync);
    window.addEventListener("focus", handleSync);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("onyx_events_updated", handleSync);
      window.removeEventListener("onyx_tournaments_updated", handleSync);
      window.removeEventListener("focus", handleSync);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [loadTargets]);

  // Position custom portaled liquid glass dropdown below the trigger button
  useLayoutEffect(() => {
    if (!dropdownOpen) return;
    const updatePos = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      setDropdownPos({
        top: Math.round(rect.bottom + 8),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
      });
    };
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [dropdownOpen]);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !(triggerRef.current && triggerRef.current.contains(target)) &&
        !(menuRef.current && menuRef.current.contains(target))
      ) {
        setDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [dropdownOpen]);

  const selected = useMemo(
    () => items.find((it) => it.key === selectedKey) || null,
    [items, selectedKey],
  );

  // Live debounced search for existing ONYX accounts by gamertag, email, username, or ID
  useEffect(() => {
    const q = checkInInput.trim();
    if (!selected || q.length < 2 || activeTab !== "qr") {
      setUserMatches([]);
      setSearchingUsers(false);
      return;
    }
    const controller = new AbortController();
    setSearchingUsers(true);
    setLookupOpen(true);
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q,
          eventId: selected.eventId,
        });
        if (selected.kind === "tournament") params.set("tournamentId", selected.id);
        const res = await fetch(
          `${apiUrl}/api/organisations/${organisationId}/qr-checkin/user-search?${params.toString()}`,
          { credentials: "include", signal: controller.signal },
        );
        if (!res.ok) {
          setUserMatches([]);
          return;
        }
        const data = await res.json();
        setUserMatches(Array.isArray(data?.users) ? data.users : []);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setUserMatches([]);
        }
      } finally {
        setSearchingUsers(false);
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [checkInInput, selected, organisationId, apiUrl, activeTab]);

  useLayoutEffect(() => {
    if (!lookupOpen) return;
    const updatePos = () => {
      const rect = lookupInputRef.current?.getBoundingClientRect();
      if (!rect) return;
      setLookupPos({
        top: Math.round(rect.bottom + 8),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
      });
    };
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [lookupOpen, userMatches.length]);

  useEffect(() => {
    if (!lookupOpen) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !(lookupInputRef.current && lookupInputRef.current.contains(target)) &&
        !(lookupMenuRef.current && lookupMenuRef.current.contains(target))
      ) {
        setLookupOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLookupOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onEsc);
    };
  }, [lookupOpen]);

  const handleDirectCheckIn = async (match: QrUserMatch) => {
    if (!selected || match.isCheckedIn) return;
    soundFX.playClick();
    setGrantingUserId(match.userId);
    setFeedback(null);
    try {
      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/events/${selected.eventId}/direct-check-in`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: match.userId,
            ...(selected.kind === "tournament" ? { tournamentId: selected.id } : {}),
          }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Direct check-in failed (HTTP ${res.status})`);
      }
      soundFX.playVictory();
      const label = match.gamerTag ? `${match.displayName} (@${match.gamerTag})` : match.displayName;
      setUserMatches((prev) =>
        prev.map((u) =>
          u.userId === match.userId ? { ...u, isCheckedIn: true, isRegistered: true } : u,
        ),
      );
      setFeedback({
        text: `Direct entry granted for ${label} in ${selected.name}!`,
        type: "success",
      });
      await loadCheckIns();
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Could not grant direct entry.",
        type: "error",
      });
    } finally {
      setGrantingUserId(null);
    }
  };

  const loadCheckIns = useCallback(async () => {
    if (!organisationId || !apiUrl || !selected) {
      setCheckIns([]);
      return;
    }
    try {
      setLoadingCheckIns(true);
      const query =
        selected.kind === "tournament" ? `?tournamentId=${encodeURIComponent(selected.id)}` : "";
      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/events/${selected.eventId}/check-ins${query}`,
        { credentials: "include" },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 404) {
          setCheckIns([]);
          await loadTargets();
          return;
        }
        throw new Error(data?.error || `Failed to load check-ins (HTTP ${res.status})`);
      }
      setCheckIns(Array.isArray(data?.checkIns) ? data.checkIns : []);
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Could not load current check-ins.",
        type: "error",
      });
    } finally {
      setLoadingCheckIns(false);
    }
  }, [organisationId, apiUrl, selected, loadTargets]);

  useEffect(() => {
    loadCheckIns();
  }, [loadCheckIns]);

  const qrUrl =
    selected && typeof window !== "undefined"
      ? selected.kind === "tournament"
        ? `${window.location.origin}/?joinTournament=${encodeURIComponent(selected.id)}&checkin=1`
        : `${window.location.origin}/?joinEvent=${encodeURIComponent(selected.id)}&checkin=1`
      : "";

  // Render or clear live QR canvas whenever selection changes (deleted items leave zero stale QR)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (activeTab !== "qr" || !qrUrl) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    QRCode.toCanvas(
      canvas,
      qrUrl,
      {
        width: 220,
        margin: 2,
        errorCorrectionLevel: "M",
        color: {
          dark: "#0B1118",
          light: "#FFFFFF",
        },
      },
      () => {},
    );
  }, [qrUrl, activeTab]);

  const handleCopy = async () => {
    if (!qrUrl) return;
    soundFX.playClick();
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ text: "Could not copy link automatically.", type: "error" });
    }
  };

  const handleDownloadQr = () => {
    const canvas = canvasRef.current;
    if (!canvas || !selected) return;
    soundFX.playClick();
    const link = document.createElement("a");
    link.download = `onyx-qr-${selected.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${selected.id.slice(0, 6)}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleQuickCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInInput.trim() || !selected) return;
    soundFX.playClick();
    setCheckingIn(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/events/${selected.eventId}/check-in`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: checkInInput.trim(),
            method: "qr",
            ...(selected.kind === "tournament" ? { tournamentId: selected.id } : {}),
          }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Check-in failed (HTTP ${res.status})`);
      }
      soundFX.playVictory();
      setFeedback({
        text: `Check-in recorded for "${checkInInput.trim()}" in ${selected.name}!`,
        type: "success",
      });
      setCheckInInput("");
      await loadCheckIns();
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Check-in failed",
        type: "error",
      });
    } finally {
      setCheckingIn(false);
    }
  };

  const handleRemoveCheckIn = async (record: CheckInRecord) => {
    if (!selected) return;
    const label = record.gamerTag ? `${record.displayName} (@${record.gamerTag})` : record.displayName;
    if (!confirm(`Remove ${label} from Current Check Ins for "${selected.name}"?`)) return;
    soundFX.playClick();
    setRemovingId(record.id);
    setFeedback(null);
    try {
      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/events/${selected.eventId}/check-ins/${record.id}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || `Failed to remove check-in (HTTP ${res.status})`);
      }
      setCheckIns((prev) => prev.filter((item) => item.id !== record.id));
      setFeedback({
        text: `Removed ${label} from check-ins for ${selected.name}.`,
        type: "success",
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Failed to remove check-in.",
        type: "error",
      });
    } finally {
      setRemovingId(null);
    }
  };

  const handleExportExcel = async () => {
    if (!selected) return;
    soundFX.playClick();
    setExporting(true);
    setFeedback(null);
    try {
      const headerRow: Row = [
        { value: "Player Name", type: String, fontWeight: "bold" },
        { value: "Gamer Tag", type: String, fontWeight: "bold" },
        { value: "Email", type: String, fontWeight: "bold" },
        { value: "Tournament", type: String, fontWeight: "bold" },
        { value: "Event", type: String, fontWeight: "bold" },
        { value: "Entry / Team", type: String, fontWeight: "bold" },
        { value: "Check-In Method", type: String, fontWeight: "bold" },
        { value: "Checked In At", type: String, fontWeight: "bold" },
        { value: "User ID", type: String, fontWeight: "bold" },
      ];

      const dataRows: Row[] = checkIns.map((ci) => [
        { value: neutralizeExcelCell(ci.displayName), type: String },
        { value: neutralizeExcelCell(ci.gamerTag ? `@${ci.gamerTag}` : ""), type: String },
        { value: neutralizeExcelCell(ci.email || ""), type: String },
        { value: neutralizeExcelCell(ci.tournamentName || (selected.kind === "tournament" ? selected.name : "")), type: String },
        { value: neutralizeExcelCell(selected.eventName || selected.name), type: String },
        { value: neutralizeExcelCell(ci.teamName || ci.entryType || "Solo"), type: String },
        { value: neutralizeExcelCell((ci.method || "manual").toUpperCase()), type: String },
        { value: neutralizeExcelCell(ci.checkedInAt ? new Date(ci.checkedInAt).toLocaleString() : ""), type: String },
        { value: neutralizeExcelCell(ci.userId), type: String },
      ]);

      const safeName = selected.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "event";
      const fileName = `onyx-check-ins-${safeName}-${new Date().toISOString().slice(0, 10)}.xlsx`;

      await writeXlsxFile([headerRow, ...dataRows], {
        sheet: "Current Check Ins",
        columns: [
          { width: 24 },
          { width: 18 },
          { width: 28 },
          { width: 26 },
          { width: 26 },
          { width: 18 },
          { width: 16 },
          { width: 22 },
          { width: 28 },
        ],
      }).toFile(fileName);

      setFeedback({
        text: `Exported ${checkIns.length} check-in row(s) to ${fileName}.`,
        type: "success",
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Failed to export Excel sheet.",
        type: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  const filteredCheckIns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return checkIns;
    return checkIns.filter(
      (ci) =>
        ci.displayName.toLowerCase().includes(q) ||
        (ci.gamerTag || "").toLowerCase().includes(q) ||
        (ci.email || "").toLowerCase().includes(q) ||
        (ci.teamName || "").toLowerCase().includes(q) ||
        ci.userId.toLowerCase().includes(q),
    );
  }, [checkIns, searchQuery]);

  return (
    <div className="onyx-page-transition space-y-6 pb-10">
      {/* Header Card */}
      <div className="onyx-card p-6 sm:p-7 relative overflow-hidden space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 rounded-full bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[var(--onyx-accent)]/25 font-mono text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                OWNER · ADMIN · VOLUNTEER ACCESS
              </span>
              {selected && (
                <span
                  className="px-2.5 py-1 rounded-full border text-[10px] font-mono font-semibold text-[var(--onyx-text-secondary)]"
                  style={{
                    background: "color-mix(in srgb, var(--onyx-text-primary) 5%, transparent)",
                    borderColor: "color-mix(in srgb, var(--onyx-text-primary) 12%, transparent)",
                  }}
                >
                  QR ID: #{selected.id.slice(0, 8)}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--onyx-text-primary)]">
              QR Check In<span className="text-[var(--onyx-accent)]">.</span>
            </h1>

            <p className="text-xs text-[var(--onyx-text-secondary)] max-w-2xl leading-relaxed">
              Generate unique QR codes for every event &amp; tournament automatically, manage live check-ins, remove entries, and export the Excel attendance sheet.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!selected || exporting}
              className="onyx-btn-primary !rounded-full text-xs px-4 py-2 font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {exporting ? "Exporting..." : "Export Excel (.xlsx)"}
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                loadTargets();
                loadCheckIns();
              }}
              disabled={loadingTargets || loadingCheckIns}
              className="onyx-btn-secondary !rounded-full text-xs px-3.5 py-2 inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingTargets || loadingCheckIns ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>

        {/* Custom Recessed Luminous Liquid Glass Event / Tournament Selector */}
        <div
          className="p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
            borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[var(--onyx-accent-bg)] border border-[var(--onyx-accent)]/25 flex items-center justify-center text-[var(--onyx-accent)] shrink-0">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[var(--onyx-text-primary)] block">
                Active Event / Tournament QR Selection
              </span>
              <span className="text-[11px] text-[var(--onyx-text-tertiary)] block truncate">
                New events appear here automatically; deleted ones are removed with their QR.
              </span>
            </div>
          </div>

          <button
            ref={triggerRef}
            type="button"
            onClick={() => {
              soundFX.playClick();
              setDropdownOpen((v) => !v);
            }}
            aria-expanded={dropdownOpen}
            className="onyx-btn-secondary !rounded-full !justify-between text-xs font-semibold px-4 py-2 min-w-[260px] max-w-full sm:max-w-[440px] gap-2.5 cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              {selected ? (
                <>
                  {selected.kind === "tournament" ? (
                    <Trophy className="w-3.5 h-3.5 text-[var(--onyx-accent)] shrink-0" />
                  ) : (
                    <CalendarDays className="w-3.5 h-3.5 text-[var(--onyx-success)] shrink-0" />
                  )}
                  <span className="truncate text-[var(--onyx-text-primary)]">
                    {selected.name}
                    {selected.kind === "tournament" && selected.eventName
                      ? ` · ${selected.eventName}`
                      : ""}
                    {selected.game ? ` (${selected.game.toUpperCase()})` : ""}
                  </span>
                </>
              ) : (
                <span className="text-[var(--onyx-text-tertiary)]">
                  No events or tournaments available
                </span>
              )}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[var(--onyx-text-tertiary)] shrink-0 transition-transform ${
                dropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        {/* Tabs (Auto-animated sliding recessed liquid glass pill via useAutoSlidingTabs) */}
        <div className="onyx-tabs flex gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setActiveTab("qr");
            }}
            className={`onyx-tab flex items-center gap-2 ${activeTab === "qr" ? "active font-bold" : ""}`}
          >
            <QrCode className="w-4 h-4" />
            <span>QR Check In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setActiveTab("current");
            }}
            className={`onyx-tab flex items-center gap-2 ${activeTab === "current" ? "active font-bold" : ""}`}
          >
            <Users className="w-4 h-4" />
            <span>Current Check Ins ({checkIns.length})</span>
          </button>
        </div>
      </div>

      {/* Portaled Recessed Luminous Liquid Glass Dropdown Menu */}
      {dropdownOpen &&
        createPortal(
          <div
            ref={menuRef}
            className="onyx-floating-menu shadow-2xl"
            style={{
              position: "fixed",
              top: `${dropdownPos.top}px`,
              left: `${dropdownPos.left}px`,
              width: `${dropdownPos.width}px`,
              maxHeight: "340px",
              overflowY: "auto",
              zIndex: 140,
              padding: "8px",
            }}
            role="listbox"
            aria-label="Select event or tournament for QR check-in"
          >
            <div className="px-2.5 py-1.5 mb-1 border-b border-[var(--onyx-border-subtle)] flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--onyx-text-tertiary)]">
                Events &amp; Tournaments ({items.length})
              </span>
              <span className="text-[9px] font-mono text-[var(--onyx-text-muted)]">
                Live Synced
              </span>
            </div>

            {items.length === 0 ? (
              <div className="p-4 text-center text-xs text-[var(--onyx-text-secondary)]">
                No active events or tournaments yet.
              </div>
            ) : (
              <div className="space-y-1 onyx-tactile-scroll max-h-[270px] overflow-y-auto pr-0.5">
                {items.map((item) => {
                  const isSelected = item.key === selectedKey;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        soundFX.playClick();
                        setSelectedKey(item.key);
                        setDropdownOpen(false);
                        setFeedback(null);
                      }}
                      className="w-full text-left px-3 py-2.5 rounded-2xl text-xs flex items-center justify-between gap-2 transition cursor-pointer"
                      style={{
                        background: isSelected
                          ? "linear-gradient(180deg, color-mix(in srgb, var(--onyx-accent) 12%, transparent) 0%, color-mix(in srgb, var(--onyx-accent) 22%, transparent) 100%)"
                          : "transparent",
                        border: isSelected
                          ? "1px solid color-mix(in srgb, var(--onyx-accent) 44%, transparent)"
                          : "1px solid transparent",
                        boxShadow: isSelected
                          ? "inset 0 2px 5px color-mix(in srgb, var(--onyx-accent) 16%, transparent), inset 0 -1px 0.5px rgba(255,255,255,0.28)"
                          : "none",
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0 border"
                          style={{
                            background:
                              item.kind === "tournament"
                                ? "var(--onyx-accent-bg)"
                                : "var(--onyx-success-bg)",
                            borderColor:
                              item.kind === "tournament"
                                ? "color-mix(in srgb, var(--onyx-accent) 28%, transparent)"
                                : "var(--onyx-success-border)",
                          }}
                        >
                          {item.kind === "tournament" ? (
                            <Trophy className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                          ) : (
                            <CalendarDays className="w-3.5 h-3.5 text-[var(--onyx-success)]" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--onyx-text-primary)] truncate">
                            {item.name}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-[var(--onyx-text-tertiary)] truncate">
                            <span className="uppercase font-mono font-bold">
                              {item.kind === "tournament" ? "Tournament" : "Event"}
                            </span>
                            {item.kind === "tournament" && item.eventName && (
                              <span className="truncate">· {item.eventName}</span>
                            )}
                            {item.game && (
                              <span className="font-mono">({item.game.toUpperCase()})</span>
                            )}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <Check className="w-4 h-4 text-[var(--onyx-accent)] shrink-0 stroke-[2.5]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body,
        )}

      {/* Status Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
            feedback.type === "success"
              ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
              : "bg-[var(--onyx-error-bg)] border-[var(--onyx-error-border)] text-[var(--onyx-error)]"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span className="font-medium">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="underline text-[11px] font-semibold cursor-pointer bg-transparent border-none text-inherit"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ──────────────── TAB 1: QR GENERATOR & INSTANT CHECK-IN ──────────────── */}
      {activeTab === "qr" && (
        <>
          {!selected ? (
            <div className="onyx-card p-12 text-center text-xs text-[var(--onyx-text-secondary)]">
              <QrCode className="w-8 h-8 mx-auto mb-2 opacity-50" />
              No active events or tournaments found. Create an event or tournament to generate its unique check-in QR code.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Unique Scannable QR Card */}
              <div className="lg:col-span-5 onyx-card p-6 flex flex-col items-center text-center space-y-4">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[var(--onyx-accent)] font-bold block">
                    {selected.kind === "tournament"
                      ? "UNIQUE TOURNAMENT QR CODE"
                      : "UNIQUE EVENT QR CODE"}
                  </span>
                  <h2 className="text-lg font-bold text-[var(--onyx-text-primary)] mt-1">
                    {selected.name}
                  </h2>
                  {selected.kind === "tournament" && selected.eventName && (
                    <span className="text-xs text-[var(--onyx-text-secondary)] block mt-0.5">
                      Event: {selected.eventName}
                    </span>
                  )}
                </div>

                <div className="p-3 rounded-2xl bg-white shadow-xl border border-black/5">
                  <canvas ref={canvasRef} width={220} height={220} className="block rounded-lg" />
                </div>

                <code
                  className="text-[10px] font-mono px-3 py-1.5 rounded-full border max-w-full truncate text-[var(--onyx-text-secondary)]"
                  style={{
                    background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                    borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                  }}
                  title={qrUrl}
                >
                  {qrUrl}
                </code>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="onyx-btn-secondary !rounded-full text-xs px-4 py-2 inline-flex items-center gap-1.5"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[var(--onyx-success)]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copied ? "Copied!" : "Copy Link"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="onyx-btn-secondary !rounded-full text-xs px-4 py-2 inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PNG
                  </button>
                </div>
              </div>

              {/* Right: Check-In Desk & Flow Guide */}
              <div className="lg:col-span-7 space-y-4">
                <div className="onyx-card p-6 space-y-4">
                  <div className="flex items-center gap-2 text-[var(--onyx-accent)] text-xs font-bold uppercase tracking-wider">
                    <UserCheck className="w-4 h-4" />
                    Instant Check-In (Gamer Tag / Email / User ID)
                  </div>
                  <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                    New players who scan this QR code without an ONYX account are directed to <strong>Sign Up / Sign In</strong> first. Immediately after logging in, they land directly on <strong>{selected.name}</strong> to register.
                  </p>
                  <form onSubmit={handleQuickCheckIn} autoComplete="off" className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      ref={lookupInputRef}
                      type="text"
                      name="onyx-checkin-lookup"
                      autoComplete="off"
                      placeholder="Search existing ONYX user by gamer tag, email, or username..."
                      value={checkInInput}
                      onFocus={() => {
                        if (checkInInput.trim().length >= 2) setLookupOpen(true);
                      }}
                      onChange={(e) => setCheckInInput(e.target.value)}
                      className="onyx-input !rounded-full flex-1 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={checkingIn || !checkInInput.trim()}
                      className="onyx-btn-primary shrink-0 text-xs py-2.5 px-5 font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      {checkingIn ? "Checking In..." : "Record Check In"}
                    </button>
                  </form>

                  {/* Portaled Real-Time Existing ONYX User Search Dropdown */}
                  {lookupOpen &&
                    checkInInput.trim().length >= 2 &&
                    createPortal(
                      <div
                        ref={lookupMenuRef}
                        className="onyx-floating-menu shadow-2xl"
                        style={{
                          position: "fixed",
                          top: `${lookupPos.top}px`,
                          left: `${lookupPos.left}px`,
                          width: `${Math.max(lookupPos.width, 300)}px`,
                          maxHeight: "320px",
                          overflowY: "auto",
                          zIndex: 145,
                          padding: "8px",
                        }}
                      >
                        <div className="px-2.5 py-1.5 mb-1 border-b border-[var(--onyx-border-subtle)] flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--onyx-text-tertiary)]">
                            Existing ONYX Accounts
                          </span>
                          <span className="text-[9px] font-mono text-[var(--onyx-text-muted)]">
                            {searchingUsers ? "Searching..." : `${userMatches.length} found`}
                          </span>
                        </div>

                        {searchingUsers && userMatches.length === 0 ? (
                          <div className="p-4 text-center text-xs text-[var(--onyx-text-secondary)]">
                            Searching existing ONYX accounts...
                          </div>
                        ) : userMatches.length === 0 ? (
                          <div className="p-4 text-center text-xs text-[var(--onyx-text-secondary)] space-y-1">
                            <p className="font-semibold text-[var(--onyx-text-primary)] m-0">
                              No existing ONYX account found
                            </p>
                            <p className="text-[11px] text-[var(--onyx-text-tertiary)] m-0">
                              Direct entry only works for registered ONYX users. New players should scan the QR code to Sign Up first.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-1 onyx-tactile-scroll max-h-[250px] overflow-y-auto pr-0.5">
                            {userMatches.map((m) => {
                              const avatarSrc = resolveAvatarSrc(m.avatarUrl);
                              const busy = grantingUserId === m.userId;
                              return (
                                <div
                                  key={m.userId}
                                  className="px-3 py-2.5 rounded-2xl flex items-center justify-between gap-2.5 border transition"
                                  style={{
                                    background: m.isCheckedIn
                                      ? "color-mix(in srgb, var(--onyx-success) 8%, transparent)"
                                      : "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                                    borderColor: m.isCheckedIn
                                      ? "var(--onyx-success-border)"
                                      : "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                                  }}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-full bg-[var(--onyx-accent-bg)] border border-[var(--onyx-accent)]/30 flex items-center justify-center font-bold text-[11px] text-[var(--onyx-accent)] overflow-hidden shrink-0">
                                      {avatarSrc ? (
                                        <img
                                          src={avatarSrc}
                                          alt=""
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        (m.displayName || "P")[0]?.toUpperCase()
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-[var(--onyx-text-primary)] truncate">
                                        {m.displayName}
                                      </div>
                                      <div className="flex items-center gap-1.5 text-[10px] truncate">
                                        {m.gamerTag && (
                                          <span className="font-mono text-[var(--onyx-accent)] font-semibold">
                                            @{m.gamerTag}
                                          </span>
                                        )}
                                        {m.email && (
                                          <span className="text-[var(--onyx-text-muted)] truncate">
                                            {m.email}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {m.isCheckedIn ? (
                                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)] shrink-0 inline-flex items-center gap-1">
                                      <Check className="w-3 h-3" /> Checked In
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleDirectCheckIn(m)}
                                      className="onyx-btn-primary !rounded-full !px-3 !py-1 !text-[11px] font-semibold shrink-0 disabled:opacity-50"
                                    >
                                      {busy ? "Adding..." : "Give Entry"}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>,
                      document.body,
                    )}
                </div>

                {/* Live Counter & Quick Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="onyx-card p-5 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-[var(--onyx-success)] uppercase tracking-wider block">
                        Current Check Ins
                      </span>
                      <div className="text-2xl font-bold text-[var(--onyx-text-primary)] mt-1">
                        {checkIns.length}
                      </div>
                      <span className="text-[10px] text-[var(--onyx-text-muted)] block mt-0.5">
                        Verified for this QR {selected.kind}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setActiveTab("current");
                      }}
                      className="onyx-btn-secondary !rounded-full text-xs px-3 py-1.5 inline-flex items-center gap-1"
                    >
                      View List <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="onyx-card p-5 flex flex-col justify-between gap-3">
                    <span className="text-[10px] font-bold text-[var(--onyx-text-secondary)] uppercase tracking-wider block">
                      {selected.kind === "tournament"
                        ? "Tournament Pairings & Fixtures"
                        : "Event Management"}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {selected.kind === "tournament" ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playClick();
                            onOpenTournament(selected.id);
                          }}
                          className="onyx-btn-secondary !rounded-full text-xs px-3 py-1.5 inline-flex items-center gap-1"
                        >
                          Open Tournament <ArrowRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playClick();
                            if (onOpenEvent) onOpenEvent(selected.id);
                          }}
                          className="onyx-btn-secondary !rounded-full text-xs px-3 py-1.5 inline-flex items-center gap-1"
                        >
                          Open Event <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          onNavigateMatches();
                        }}
                        className="onyx-btn-secondary !rounded-full text-xs px-3 py-1.5 inline-flex items-center gap-1"
                      >
                        <Swords className="w-3 h-3 text-[var(--onyx-accent)]" />
                        Swap Rivals
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ──────────────── TAB 2: CURRENT CHECK INS ──────────────── */}
      {activeTab === "current" && (
        <div className="onyx-card overflow-hidden">
          <div className="p-4 border-b border-[var(--onyx-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[var(--onyx-text-tertiary)] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search checked-in player, tag, email, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="onyx-input !rounded-full w-full !pl-10 !pr-3 py-2 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[var(--onyx-text-secondary)]">
                Showing {filteredCheckIns.length} of {checkIns.length} checked in
              </span>
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={!selected || exporting}
                className="onyx-btn-secondary !rounded-full text-xs px-3.5 py-1.5 inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--onyx-success)]" />
                Export Excel
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider font-bold">
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-4">Entry / Team</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Checked In At</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--onyx-border-subtle)]">
                {loadingCheckIns ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[var(--onyx-text-secondary)]">
                      Loading current check-ins...
                    </td>
                  </tr>
                ) : filteredCheckIns.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-[var(--onyx-text-secondary)]">
                      <Users className="w-7 h-7 mx-auto mb-2 opacity-40" />
                      No users have checked in for{" "}
                      <strong>{selected?.name || "this event"}</strong> yet.
                    </td>
                  </tr>
                ) : (
                  filteredCheckIns.map((ci) => (
                    <tr key={ci.id}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[var(--onyx-text-primary)]">
                          {ci.displayName}
                        </div>
                        {ci.gamerTag && (
                          <div className="text-[11px] font-mono text-[var(--onyx-accent)]">
                            @{ci.gamerTag}
                          </div>
                        )}
                        {ci.email && (
                          <div className="text-[10px] text-[var(--onyx-text-muted)]">
                            {ci.email}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[var(--onyx-text-secondary)]">
                        {ci.teamName || (ci.entryType === "team" ? "Team" : "Solo")}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border"
                          style={{
                            background:
                              ci.method === "qr"
                                ? "var(--onyx-success-bg)"
                                : "color-mix(in srgb, var(--onyx-text-primary) 5%, transparent)",
                            borderColor:
                              ci.method === "qr"
                                ? "var(--onyx-success-border)"
                                : "color-mix(in srgb, var(--onyx-text-primary) 12%, transparent)",
                            color:
                              ci.method === "qr"
                                ? "var(--onyx-success)"
                                : "var(--onyx-text-secondary)",
                          }}
                        >
                          {ci.method === "qr" ? "QR" : "Manual"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[var(--onyx-text-secondary)] font-mono text-[11px]">
                        {ci.checkedInAt ? new Date(ci.checkedInAt).toLocaleString() : "—"}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={removingId === ci.id}
                          onClick={() => handleRemoveCheckIn(ci)}
                          className="onyx-btn-danger !rounded-full text-[11px] px-3 py-1 inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          {removingId === ci.id ? "Removing..." : "Remove"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
