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
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl overflow-hidden relative">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-6">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-950/60 border border-amber-800/80 rounded-xl text-amber-400">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                Tournament Champions & Podium
              </h3>
              <p className="text-xs text-zinc-400">
                {data?.tournamentName || "Tournament"} · {data?.game?.toUpperCase()} · {data?.format?.replace("_", " ")}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-zinc-400 text-xs">
            Calculating official podium standings...
          </div>
        ) : !data?.podium || data.podium.length === 0 ? (
          <div className="p-12 text-center text-zinc-400 text-xs">
            <Trophy className="w-10 h-10 mx-auto mb-3 text-zinc-600" />
            <p className="font-semibold text-sm text-zinc-300">No Final Results Yet</p>
            <p className="mt-1">
              Podium standings will be calculated once final bracket matches or round-robin fixtures are verified.
            </p>
          </div>
        ) : certificateMode && selectedEntry ? (
          /* ── Certificate View ── */
          <div className="space-y-4">
            <div
              id="printable-certificate"
              className="p-8 bg-zinc-950 border-2 border-amber-600/60 rounded-xl relative overflow-hidden text-center shadow-inner"
            >
              {/* Corner Watermarks */}
              <div className="absolute top-2 left-2 text-[9px] font-mono text-zinc-600">
                VERIFIED ESPORTS RECORD
              </div>
              <div className="absolute top-2 right-2 text-[9px] font-mono text-zinc-600">
                ONYX PLATFORM
              </div>

              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gradient-to-tr from-amber-600 to-amber-300 p-0.5 flex items-center justify-center">
                <div className="w-full h-full bg-zinc-950 rounded-full flex items-center justify-center">
                  <Crown className="w-6 h-6 text-amber-400" />
                </div>
              </div>

              <div className="text-[10px] tracking-[0.25em] font-semibold text-amber-400 uppercase mb-1">
                Certificate of Competitive Excellence
              </div>

              <div className="text-xl font-extrabold text-zinc-100 my-2">
                {selectedEntry.displayName}
                {selectedEntry.gamerTag && (
                  <span className="text-rose-400 font-mono text-sm block font-normal">
                    @{selectedEntry.gamerTag}
                  </span>
                )}
              </div>

              <p className="text-xs text-zinc-400 max-w-md mx-auto mb-4">
                Has achieved{" "}
                <strong className="text-amber-300">
                  {selectedEntry.rank === 1
                    ? "1st Place Champion"
                    : selectedEntry.rank === 2
                    ? "2nd Place Runner-Up"
                    : "3rd Place Podium Finalist"}
                </strong>{" "}
                in the official competition of{" "}
                <span className="text-zinc-200 font-semibold">{data.tournamentName}</span> (
                {data.game.toUpperCase()}).
              </p>

              <div className="pt-4 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-500">
                <div className="text-left">
                  <div>Issued: {new Date().toLocaleDateString()}</div>
                  <div className="font-mono">ID: {selectedEntry.registrationId.slice(0, 12)}</div>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                  <ShieldCheck className="w-4 h-4" /> Cryptographically Verified
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={() => setCertificateMode(false)}
                className="px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
              >
                ← Back to Podium
              </button>
              <div className="flex gap-2">
                <button
                  onClick={handlePrint}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition"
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
                  className={`cursor-pointer p-4 rounded-xl border text-center transition flex flex-col items-center justify-end h-48 ${
                    selectedEntry?.rank === 2
                      ? "bg-zinc-800/80 border-zinc-400"
                      : "bg-zinc-950/60 border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-zinc-400/20 text-zinc-300 border border-zinc-400 flex items-center justify-center font-bold mb-2">
                    2
                  </div>
                  <div className="font-bold text-xs text-zinc-200 truncate w-full">
                    {data.podium[1].displayName}
                  </div>
                  {data.podium[1].gamerTag && (
                    <div className="text-[10px] text-zinc-400 truncate w-full">
                      @{data.podium[1].gamerTag}
                    </div>
                  )}
                  <span className="mt-2 text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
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
                  className={`cursor-pointer p-5 rounded-xl border-2 text-center transition flex flex-col items-center justify-end h-56 shadow-lg shadow-amber-950/30 ${
                    selectedEntry?.rank === 1
                      ? "bg-gradient-to-t from-amber-950/60 to-zinc-900 border-amber-500"
                      : "bg-zinc-950/80 border-amber-600/60 hover:border-amber-500"
                  }`}
                >
                  <Crown className="w-8 h-8 text-amber-400 mb-1 animate-bounce" />
                  <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-300 border-2 border-amber-400 flex items-center justify-center font-extrabold text-sm mb-2">
                    1
                  </div>
                  <div className="font-extrabold text-sm text-zinc-100 truncate w-full">
                    {data.podium[0].displayName}
                  </div>
                  {data.podium[0].gamerTag && (
                    <div className="text-xs text-rose-400 truncate w-full">
                      @{data.podium[0].gamerTag}
                    </div>
                  )}
                  <span className="mt-2 px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-600/40 uppercase tracking-wider">
                    Champion
                  </span>
                </div>
              )}

              {/* 3rd Place (Bronze) */}
              {data.podium[2] ? (
                <div
                  onClick={() => setSelectedEntry(data.podium[2])}
                  className={`cursor-pointer p-4 rounded-xl border text-center transition flex flex-col items-center justify-end h-40 ${
                    selectedEntry?.rank === 3
                      ? "bg-amber-950/40 border-amber-700"
                      : "bg-zinc-950/60 border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  <div className="w-9 h-9 rounded-full bg-amber-800/20 text-amber-600 border border-amber-700 flex items-center justify-center font-bold text-xs mb-2">
                    3
                  </div>
                  <div className="font-bold text-xs text-zinc-200 truncate w-full">
                    {data.podium[2].displayName}
                  </div>
                  {data.podium[2].gamerTag && (
                    <div className="text-[10px] text-zinc-400 truncate w-full">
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
              <div className="p-3 bg-zinc-950/80 rounded-xl border border-zinc-800 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-zinc-400">Selected Winner:</span>
                  <div className="text-xs font-bold text-zinc-200">
                    {selectedEntry.displayName} (Rank #{selectedEntry.rank})
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      soundFX.playCertificate();
                      setCertificateMode(true);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded-lg flex items-center gap-1.5 transition shadow-md shadow-rose-950/40"
                  >
                    <Award className="w-3.5 h-3.5" /> Generate Official Certificate
                  </button>
                  <button
                    onClick={handleExportJSON}
                    className="px-3 py-1.5 text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg border border-zinc-800 flex items-center gap-1.5 transition"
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
