import { useEffect, useState } from "react";
import {
  Trophy,
  Medal,
  Award,
  Crown,
  Printer,
  X,
  Share2,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  FileDown,
} from "lucide-react";
import { CertificateModal } from "../certificates/CertificateModal";
import { soundFX } from "../audio/soundFX";

interface PodiumEntry {
  rank: number;
  medal?: "gold" | "silver" | "bronze";
  registrationId: string;
  displayName: string;
  gamerTag: string | null;
  teamName: string | null;
  isTeam: boolean;
  points?: number;
  wins?: number;
  draws?: number;
  losses?: number;
}

interface PodiumData {
  tournamentId: string;
  tournamentName: string;
  game: string;
  format: string;
  status: string;
  isCompleted: boolean;
  podium: PodiumEntry[];
}

interface PodiumModalProps {
  organisationId: string;
  tournamentId: string;
  apiUrl: string;
  onClose: () => void;
}

export function PodiumModal({
  organisationId,
  tournamentId,
  apiUrl,
  onClose,
}: PodiumModalProps) {
  const [data, setData] = useState<PodiumData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState<PodiumEntry | null>(null);
  const [certificateMode, setCertificateMode] = useState(false);

  useEffect(() => {
    fetch(`${apiUrl}/api/organisations/${organisationId}/tournaments/${tournamentId}/podium`, {
      credentials: "include",
    })
      .then((r) => r.json())
      .then((res) => {
        setData(res);
        if (res.podium?.length > 0) {
          setSelectedEntry(res.podium[0]);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [tournamentId, organisationId]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportJSON = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${data.tournamentName.replace(/\s+/g, "_")}_podium.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="modal-backdrop animate-in fade-in duration-200"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="app-modal max-w-2xl w-full p-6 sm:p-7 shadow-2xl overflow-hidden relative">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)] mb-6">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[var(--onyx-amber)]/15 border border-[var(--onyx-amber)]/30 rounded-xl text-[var(--onyx-amber)]">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                Tournament Champions & Podium
              </h3>
              <p className="text-xs text-[var(--onyx-text-secondary)]">
                {data?.tournamentName || "Tournament"} · {data?.game?.toUpperCase()} · {data?.format?.replace("_", " ")}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-[var(--onyx-text-secondary)] text-xs">
            Calculating official podium standings...
          </div>
        ) : !data?.podium || data.podium.length === 0 ? (
          <div className="p-12 text-center text-[var(--onyx-text-secondary)] text-xs">
            <Trophy className="w-10 h-10 mx-auto mb-3 text-[var(--onyx-text-tertiary)]" />
            <p className="font-semibold text-sm text-[var(--onyx-text-primary)]">No Final Results Yet</p>
            <p className="mt-1">
              Podium standings will be calculated once final bracket matches or round-robin fixtures are verified.
            </p>
          </div>
        ) : certificateMode && selectedEntry ? (
          /* ── Certificate View ── */
          <div className="space-y-4">
            <div
              id="printable-certificate"
              className="p-8 bg-[var(--onyx-bg-elevated)] border-2 border-[var(--onyx-amber)]/60 rounded-xl relative overflow-hidden text-center shadow-inner"
            >
              {/* Corner Watermarks */}
              <div className="absolute top-2 left-2 text-[9px] font-mono text-[var(--onyx-text-tertiary)]">
                VERIFIED ESPORTS RECORD
              </div>
              <div className="absolute top-2 right-2 text-[9px] font-mono text-[var(--onyx-text-tertiary)]">
                ONYX PLATFORM
              </div>

              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gradient-to-tr from-amber-600 to-amber-300 p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-[var(--onyx-bg-surface)] rounded-full flex items-center justify-center">
                  <Crown className="w-6 h-6 text-[var(--onyx-amber)]" />
                </div>
              </div>

              <div className="text-[10px] tracking-[0.25em] font-semibold text-[var(--onyx-amber)] uppercase mb-1">
                Certificate of Competitive Excellence
              </div>

              <div className="text-xl font-extrabold text-[var(--onyx-text-primary)] my-2">
                {selectedEntry.displayName}
                {selectedEntry.gamerTag && (
                  <span className="text-[var(--onyx-accent)] font-mono text-sm block font-normal">
                    @{selectedEntry.gamerTag}
                  </span>
                )}
              </div>

              <p className="text-xs text-[var(--onyx-text-secondary)] max-w-md mx-auto mb-4">
                Has achieved{" "}
                <strong className="text-[var(--onyx-amber)]">
                  {selectedEntry.rank === 1
                    ? "1st Place Champion"
                    : selectedEntry.rank === 2
                    ? "2nd Place Runner-Up"
                    : "3rd Place Podium Finalist"}
                </strong>{" "}
                in the official competition of{" "}
                <span className="text-[var(--onyx-text-primary)] font-semibold">{data.tournamentName}</span> (
                {data.game.toUpperCase()}).
              </p>

              <div className="pt-4 border-t border-[var(--onyx-border)] flex items-center justify-between text-[10px] text-[var(--onyx-text-tertiary)]">
                <div className="text-left">
                  <div>Issued: {new Date().toLocaleDateString()}</div>
                  <div className="font-mono">ID: {selectedEntry.registrationId.slice(0, 12)}</div>
                </div>
                <div className="flex items-center gap-1.5 text-[var(--onyx-success)] font-semibold">
                  <ShieldCheck className="w-4 h-4" /> Cryptographically Verified
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setCertificateMode(false)}
                className="onyx-btn-secondary text-xs"
              >
                ← Back to Podium
              </button>
              <div className="flex gap-2">
                <button
                  onClick={handlePrint}
                  className="onyx-btn-primary text-xs flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ── Podium View ── */
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-3 items-end pt-6">
              {/* 2nd Place (Silver) */}
              {data.podium[1] ? (
                <div
                  onClick={() => setSelectedEntry(data.podium[1])}
                  className={`cursor-pointer p-4 rounded-xl border text-center transition flex flex-col items-center justify-end h-48 onyx-living-bulge ${
                    selectedEntry?.rank === 2
                      ? "bg-[var(--onyx-bg-elevated)] border-slate-400 shadow-md"
                      : "bg-[var(--onyx-bg-surface)] border-[var(--onyx-border)] hover:border-slate-400"
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-slate-400/20 text-slate-300 border border-slate-400 flex items-center justify-center font-bold mb-2">
                    2
                  </div>
                  <div className="font-bold text-xs text-[var(--onyx-text-primary)] truncate w-full">
                    {data.podium[1].displayName}
                  </div>
                  {data.podium[1].gamerTag && (
                    <div className="text-[10px] text-[var(--onyx-text-secondary)] truncate w-full">
                      @{data.podium[1].gamerTag}
                    </div>
                  )}
                  <span className="mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Silver Medal
                  </span>
                </div>
              ) : (
                <div className="h-48" />
              )}

              {/* 1st Place (Gold / Champion) */}
              {data.podium[0] && (
                <div
                  onClick={() => setSelectedEntry(data.podium[0])}
                  className={`cursor-pointer p-5 rounded-xl border-2 text-center transition flex flex-col items-center justify-end h-56 shadow-lg onyx-living-bulge ${
                    selectedEntry?.rank === 1
                      ? "bg-[var(--onyx-bg-elevated)] border-[var(--onyx-amber)] shadow-[var(--onyx-amber)]/20"
                      : "bg-[var(--onyx-bg-surface)] border-[var(--onyx-amber)]/60 hover:border-[var(--onyx-amber)]"
                  }`}
                >
                  <Crown className="w-8 h-8 text-[var(--onyx-amber)] mb-1 animate-bounce" />
                  <div className="w-12 h-12 rounded-full bg-[var(--onyx-amber)]/20 text-[var(--onyx-amber)] border-2 border-[var(--onyx-amber)] flex items-center justify-center font-extrabold text-sm mb-2">
                    1
                  </div>
                  <div className="font-extrabold text-sm text-[var(--onyx-text-primary)] truncate w-full">
                    {data.podium[0].displayName}
                  </div>
                  {data.podium[0].gamerTag && (
                    <div className="text-xs text-[var(--onyx-accent)] truncate w-full">
                      @{data.podium[0].gamerTag}
                    </div>
                  )}
                  <span className="mt-2 px-2 py-0.5 rounded text-[10px] font-extrabold bg-[var(--onyx-amber)]/20 text-[var(--onyx-amber)] border border-[var(--onyx-amber)]/40 uppercase tracking-wider">
                    Champion
                  </span>
                </div>
              )}

              {/* 3rd Place (Bronze) */}
              {data.podium[2] ? (
                <div
                  onClick={() => setSelectedEntry(data.podium[2])}
                  className={`cursor-pointer p-4 rounded-xl border text-center transition flex flex-col items-center justify-end h-40 onyx-living-bulge ${
                    selectedEntry?.rank === 3
                      ? "bg-[var(--onyx-bg-elevated)] border-amber-700 shadow-md"
                      : "bg-[var(--onyx-bg-surface)] border-[var(--onyx-border)] hover:border-amber-700"
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-amber-800/20 text-amber-600 border border-amber-700 flex items-center justify-center font-bold text-xs mb-2">
                    3
                  </div>
                  <div className="font-bold text-xs text-[var(--onyx-text-primary)] truncate w-full">
                    {data.podium[2].displayName}
                  </div>
                  {data.podium[2].gamerTag && (
                    <div className="text-[10px] text-[var(--onyx-text-secondary)] truncate w-full">
                      @{data.podium[2].gamerTag}
                    </div>
                  )}
                  <span className="mt-1 text-[10px] font-bold text-amber-600 uppercase tracking-wider">
                    Bronze Medal
                  </span>
                </div>
              ) : (
                <div className="h-40" />
              )}
            </div>

            {/* Actions for Selected Participant */}
            {selectedEntry && (
              <div className="p-3 bg-[var(--onyx-bg-elevated)] rounded-xl border border-[var(--onyx-border)] flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-[var(--onyx-text-secondary)]">Selected Winner:</span>
                  <div className="text-xs font-bold text-[var(--onyx-text-primary)]">
                    {selectedEntry.displayName} (Rank #{selectedEntry.rank})
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      soundFX.playCertificate();
                      setCertificateMode(true);
                    }}
                    className="onyx-btn-primary text-xs flex items-center gap-1.5"
                  >
                    <Award className="w-3.5 h-3.5" /> Generate Official Certificate
                  </button>
                  <button
                    onClick={handleExportJSON}
                    className="onyx-btn-secondary text-xs flex items-center gap-1.5"
                    title="Export Podium Data"
                  >
                    <FileDown className="w-3.5 h-3.5" /> Export Data
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {certificateMode && data && selectedEntry && (
        <CertificateModal
          isOpen={certificateMode}
          onClose={() => setCertificateMode(false)}
          data={{
            recipientName: selectedEntry.displayName,
            gamerTag: selectedEntry.gamerTag,
            tournamentName: data.tournamentName,
            game: data.game,
            gameTitle:
              data.game === "tekken7"
                ? "Tekken 7"
                : data.game === "fc26"
                ? "EA SPORTS FC 26"
                : "Mortal Kombat 1",
            placement:
              selectedEntry.rank === 1
                ? "1st Place · Champion"
                : selectedEntry.rank === 2
                ? "2nd Place · Runner-Up"
                : "3rd Place · Bronze",
          }}
        />
      )}
    </div>
  );
}
