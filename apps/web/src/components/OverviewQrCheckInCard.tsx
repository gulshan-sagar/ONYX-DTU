import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  QrCode,
  Copy,
  Check,
  Download,
  UserCheck,
  RefreshCw,
  ArrowRight,
  Swords,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";

interface TournamentSummary {
  id: string;
  eventId: string;
  name: string;
  game?: string;
  status?: string;
  entryType?: string;
}

interface OverviewQrCheckInCardProps {
  organisationId: string;
  apiUrl: string;
  onNavigateMatches: () => void;
  onOpenTournament: (tournamentId: string) => void;
}

export function OverviewQrCheckInCard({
  organisationId,
  apiUrl,
  onNavigateMatches,
  onOpenTournament,
}: OverviewQrCheckInCardProps) {
  const [tournaments, setTournaments] = useState<TournamentSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const [checkInInput, setCheckInInput] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [copied, setCopied] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const loadTournaments = async () => {
    if (!organisationId || !apiUrl) return;
    try {
      setLoading(true);
      const res = await fetch(`${apiUrl}/api/organisations/${organisationId}/tournaments`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: TournamentSummary[] = Array.isArray(data?.tournaments) ? data.tournaments : [];
      setTournaments(list);
      setSelectedId((prev) => (prev && list.some((t) => t.id === prev) ? prev : list[0]?.id || ""));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTournaments();
  }, [organisationId, apiUrl]);

  const selected = tournaments.find((t) => t.id === selectedId) || null;
  const qrUrl =
    selected && typeof window !== "undefined"
      ? `${window.location.origin}/?joinTournament=${encodeURIComponent(selected.id)}&checkin=1`
      : "";

  useEffect(() => {
    if (!canvasRef.current || !qrUrl) return;
    QRCode.toCanvas(
      canvasRef.current,
      qrUrl,
      {
        width: 156,
        margin: 2,
        errorCorrectionLevel: "M",
        color: {
          dark: "#0B1118",
          light: "#FFFFFF",
        },
      },
      () => {},
    );
  }, [qrUrl]);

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
    link.download = `onyx-qr-${selected.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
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
          body: JSON.stringify({ query: checkInInput.trim(), method: "qr" }),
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
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : "Check-in failed",
        type: "error",
      });
    } finally {
      setCheckingIn(false);
    }
  };

  return (
    <section className="onyx-card p-5 sm:p-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[var(--onyx-accent)] text-[10px] font-bold uppercase tracking-widest font-mono">
            <QrCode className="w-3.5 h-3.5" />
            REAL-TIME TOURNAMENT QR &amp; CHECK-IN
          </div>
          <h2 className="text-base sm:text-lg font-bold text-[var(--onyx-text-primary)] mt-0.5">
            Instant QR Generator &amp; User ID Check-In
          </h2>
          <p className="text-xs text-[var(--onyx-text-secondary)] mt-0.5">
            Share a live QR code for a tournament so new players can scan, register, and check in directly — or check players in manually below.
          </p>
        </div>

        <button
          type="button"
          onClick={loadTournaments}
          disabled={loading}
          className="onyx-btn-secondary !rounded-full text-xs px-3 py-1.5 inline-flex items-center gap-1.5 self-start sm:self-center shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {tournaments.length === 0 ? (
        <div
          className="p-6 rounded-2xl border border-dashed text-center text-xs text-[var(--onyx-text-secondary)]"
          style={{
            background: "color-mix(in srgb, var(--onyx-text-primary) 3%, transparent)",
            borderColor: "color-mix(in srgb, var(--onyx-text-primary) 14%, transparent)",
          }}
        >
          No tournaments found yet. Create a tournament to generate its live check-in QR code.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-5 items-center">
          {/* Left: Live QR Canvas */}
          <div
            className="flex flex-col items-center gap-2.5 p-4 rounded-2xl border shrink-0 mx-auto lg:mx-0"
            style={{
              background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
              borderColor: "color-mix(in srgb, var(--onyx-text-primary) 12%, transparent)",
            }}
          >
            <div className="p-2 rounded-xl bg-white shadow-md">
              <canvas ref={canvasRef} width={156} height={156} className="block rounded-md" />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="onyx-btn-secondary !rounded-full !px-3 !py-1 !text-[11px] inline-flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3 text-[var(--onyx-success)]" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied!" : "Copy Link"}
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="onyx-btn-secondary !rounded-full !px-3 !py-1 !text-[11px] inline-flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                PNG
              </button>
            </div>
          </div>

          {/* Right: Controls & Instant Check-In */}
          <div className="space-y-4 min-w-0">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--onyx-text-secondary)] mb-1.5">
                Target Tournament (QR &amp; Check-In)
              </label>
              <select
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setFeedback(null);
                }}
                className="onyx-select !rounded-full w-full text-xs cursor-pointer"
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.game ? `(${t.game.toUpperCase()})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleQuickCheckIn} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                placeholder="Enter gamer tag, email, or User ID to check in..."
                value={checkInInput}
                onChange={(e) => setCheckInInput(e.target.value)}
                className="onyx-input !rounded-full flex-1 text-xs"
              />
              <button
                type="submit"
                disabled={checkingIn || !checkInInput.trim() || !selected}
                className="onyx-btn-primary shrink-0 text-xs py-2 px-5 font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {checkingIn ? "Checking In..." : "Record Check In"}
              </button>
            </form>

            {feedback && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  feedback.type === "success"
                    ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
                    : "bg-[var(--onyx-error-bg)] border-[var(--onyx-error-border)] text-[var(--onyx-error)]"
                }`}
              >
                {feedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {selected && (
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    onOpenTournament(selected.id);
                  }}
                  className="onyx-btn-secondary !rounded-full text-xs px-3.5 py-1.5 inline-flex items-center gap-1.5"
                >
                  Open Tournament &amp; Fixtures
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  onNavigateMatches();
                }}
                className="onyx-btn-secondary !rounded-full text-xs px-3.5 py-1.5 inline-flex items-center gap-1.5"
              >
                <Swords className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                Manage Match Pairings / Swap Rivals
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
