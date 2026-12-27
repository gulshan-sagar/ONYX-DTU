import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
} from "lucide-react";
import { soundFX } from "../audio/soundFX";

interface TournamentItem {
  id: string;
  eventId: string;
  eventName?: string | null;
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

interface QrCheckInViewProps {
  organisationId: string;
  apiUrl: string;
  userRole?: string;
  onOpenTournament: (tournamentId: string) => void;
  onNavigateMatches: () => void;
}

function neutralizeExcelCell(value: string | null | undefined): string {
  const s = (value ?? "").toString();
  if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
  return s;
}

export function QrCheckInView({
  organisationId,
  apiUrl,
  onOpenTournament,
  onNavigateMatches,
}: QrCheckInViewProps) {
  const [activeTab, setActiveTab] = useState<"qr" | "current">("qr");
  const [tournaments, setTournaments] = useState<TournamentItem[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>("");
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const [loadingTournaments, setLoadingTournaments] = useState(false);
  const [loadingCheckIns, setLoadingCheckIns] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [checkInInput, setCheckInInput] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const loadTournaments = useCallback(async () => {
    if (!organisationId || !apiUrl) return;
    try {
      setLoadingTournaments(true);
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
      const eventNameMap = new Map<string, string>();
      for (const ev of eData?.events || []) {
        if (ev?.id && ev?.name) eventNameMap.set(String(ev.id), String(ev.name));
      }
      const list: TournamentItem[] = (Array.isArray(tData?.tournaments) ? tData.tournaments : []).map(
        (t: any) => ({
          id: t.id,
          eventId: t.eventId,
          eventName: eventNameMap.get(String(t.eventId)) || null,
          name: t.name,
          game: t.game,
          status: t.status,
          entryType: t.entryType,
        }),
      );
      setTournaments(list);
      setSelectedTournamentId((prev) =>
        prev && list.some((t) => t.id === prev) ? prev : list[0]?.id || "",
      );
    } finally {
      setLoadingTournaments(false);
    }
  }, [organisationId, apiUrl]);

  useEffect(() => {
    loadTournaments();
  }, [loadTournaments]);

  const selected = useMemo(
    () => tournaments.find((t) => t.id === selectedTournamentId) || null,
    [tournaments, selectedTournamentId],
  );

  const loadCheckIns = useCallback(async () => {
    if (!organisationId || !apiUrl || !selected) {
      setCheckIns([]);
      return;
    }
    try {
      setLoadingCheckIns(true);
      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/events/${selected.eventId}/check-ins?tournamentId=${encodeURIComponent(selected.id)}`,
        { credentials: "include" },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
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
  }, [organisationId, apiUrl, selected]);

  useEffect(() => {
    loadCheckIns();
  }, [loadCheckIns]);

  const qrUrl =
    selected && typeof window !== "undefined"
      ? `${window.location.origin}/?joinTournament=${encodeURIComponent(selected.id)}&checkin=1`
      : "";

  useEffect(() => {
    if (activeTab !== "qr" || !canvasRef.current || !qrUrl) return;
    QRCode.toCanvas(
      canvasRef.current,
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
            tournamentId: selected.id,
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
        { value: neutralizeExcelCell(ci.tournamentName || selected.name), type: String },
        { value: neutralizeExcelCell(selected.eventName || ""), type: String },
        { value: neutralizeExcelCell(ci.teamName || ci.entryType || "Solo"), type: String },
        { value: neutralizeExcelCell((ci.method || "manual").toUpperCase()), type: String },
        { value: neutralizeExcelCell(ci.checkedInAt ? new Date(ci.checkedInAt).toLocaleString() : ""), type: String },
        { value: neutralizeExcelCell(ci.userId), type: String },
      ]);

      const safeName = selected.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tournament";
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
              Generate unique tournament-specific QR codes for simultaneous events, manage live check-ins, remove entries, and export the Excel attendance sheet.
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
                loadTournaments();
                loadCheckIns();
              }}
              disabled={loadingTournaments || loadingCheckIns}
              className="onyx-btn-secondary !rounded-full text-xs px-3.5 py-2 inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingTournaments || loadingCheckIns ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </div>
        </div>

        {/* Tournament Selector Control (Shared across both tabs) */}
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
                Active Tournament QR Selection
              </span>
              <span className="text-[11px] text-[var(--onyx-text-tertiary)] block truncate">
                Each event/tournament generates its own unique QR code.
              </span>
            </div>
          </div>

          <select
            value={selectedTournamentId}
            onChange={(e) => {
              soundFX.playClick();
              setSelectedTournamentId(e.target.value);
              setFeedback(null);
            }}
            className="onyx-select !rounded-full text-xs font-semibold cursor-pointer min-w-[260px]"
          >
            {tournaments.length === 0 ? (
              <option value="">No tournaments available</option>
            ) : (
              tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.eventName ? ` · ${t.eventName}` : ""}
                  {t.game ? ` (${t.game.toUpperCase()})` : ""}
                </option>
              ))
            )}
          </select>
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
              No tournaments found yet. Create a tournament first to generate its unique check-in QR code.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Unique Scannable QR Card */}
              <div className="lg:col-span-5 onyx-card p-6 flex flex-col items-center text-center space-y-4">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[var(--onyx-accent)] font-bold block">
                    UNIQUE TOURNAMENT QR CODE
                  </span>
                  <h2 className="text-lg font-bold text-[var(--onyx-text-primary)] mt-1">
                    {selected.name}
                  </h2>
                  {selected.eventName && (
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
                  <form onSubmit={handleQuickCheckIn} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      placeholder="Enter gamer tag, email, or User ID..."
                      value={checkInInput}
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
                        Verified for this QR tournament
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
                      Tournament Pairings &amp; Fixtures
                    </span>
                    <div className="flex flex-wrap gap-2">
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
              <Search className="w-4 h-4 text-[var(--onyx-text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search checked-in player, tag, email, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="onyx-input !rounded-full w-full pl-9 pr-3 py-2 text-xs"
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
                      <strong>{selected?.name || "this tournament"}</strong> yet.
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
