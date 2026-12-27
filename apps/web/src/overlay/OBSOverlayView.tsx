import { useEffect, useState } from "react";
import {
  Copy,
  Check,
  Radio,
  Sliders,
} from "lucide-react";

export type OverlayBgMode = "transparent" | "chroma" | "studio";

interface OBSOverlayViewProps {
  organisationId: string;
  apiUrl: string;
  initialTournamentId?: string;
  initialMatchId?: string;
  mode?: OverlayBgMode;
  onClose?: () => void;
}

export interface MatchDetail {
  id: string;
  matchNumber: number;
  status: string;
  stationName: string | null;
  scheduledAt: string | null;
  roundName?: string;
  tournamentName?: string;
  game?: string;
  p1: { name: string; tag: string | null; score: number };
  p2: { name: string; tag: string | null; score: number };
}

export function parseOverlayBgMode(rawMode: string | null | undefined): OverlayBgMode {
  if (rawMode === "chroma" || rawMode === "studio" || rawMode === "transparent") {
    return rawMode;
  }
  return "transparent";
}

function readOverlayScores(scoreData: Record<string, unknown>): { p1Score: number; p2Score: number } {
  if (scoreData.participant1Wins !== undefined || scoreData.participant2Wins !== undefined) {
    return {
      p1Score: Number(scoreData.participant1Wins) || 0,
      p2Score: Number(scoreData.participant2Wins) || 0,
    };
  }
  if (scoreData.participant1Goals !== undefined || scoreData.participant2Goals !== undefined) {
    return {
      p1Score: Number(scoreData.participant1Goals) || 0,
      p2Score: Number(scoreData.participant2Goals) || 0,
    };
  }
  if (scoreData.participant1Rounds !== undefined || scoreData.participant2Rounds !== undefined) {
    return {
      p1Score: Number(scoreData.participant1Rounds) || 0,
      p2Score: Number(scoreData.participant2Rounds) || 0,
    };
  }
  return { p1Score: 0, p2Score: 0 };
}

export function parseOverlayMatchPayload(data: unknown): MatchDetail | null {
  if (!data || typeof data !== "object") return null;
  const raw = data as Record<string, any>;
  const m = raw.match && typeof raw.match === "object" ? raw.match : null;
  if (!m || typeof m.id !== "string") return null;

  const resultObj =
    (m.result && typeof m.result === "object" ? m.result : null) ??
    (raw.result && typeof raw.result === "object" ? raw.result : null);
  const scoreData =
    resultObj?.scoreData && typeof resultObj.scoreData === "object"
      ? (resultObj.scoreData as Record<string, unknown>)
      : {};
  const { p1Score, p2Score } = readOverlayScores(scoreData);

  const participants = Array.isArray(m.participants)
    ? m.participants
    : Array.isArray(raw.participants)
    ? raw.participants
    : [];
  const p1Part = participants.find((p: any) => p?.slot === 1);
  const p2Part = participants.find((p: any) => p?.slot === 2);

  return {
    id: m.id,
    matchNumber: typeof m.matchNumber === "number" ? m.matchNumber : Number(m.matchNumber) || 0,
    status: typeof m.status === "string" ? m.status : "scheduled",
    stationName: typeof m.stationName === "string" ? m.stationName : null,
    scheduledAt: typeof m.scheduledAt === "string" ? m.scheduledAt : null,
    roundName: m.roundName || raw.round?.name || "Bracket Match",
    tournamentName: m.tournamentName || raw.tournament?.name || "ONYX Championship",
    game: m.game || raw.tournament?.game || "tekken7",
    p1: {
      name: p1Part?.participantName || p1Part?.teamName || p1Part?.displayName || "Player 1",
      tag: p1Part?.gamerTag || null,
      score: p1Score,
    },
    p2: {
      name: p2Part?.participantName || p2Part?.teamName || p2Part?.displayName || "Player 2",
      tag: p2Part?.gamerTag || null,
      score: p2Score,
    },
  };
}

export function OBSOverlayView({
  organisationId,
  apiUrl,
  initialTournamentId,
  initialMatchId,
  mode,
  onClose,
}: OBSOverlayViewProps) {
  const [bgMode, setBgMode] = useState<OverlayBgMode>(() => parseOverlayBgMode(mode));
  const [hudType, setHudType] = useState<"scoreboard" | "ticker">("scoreboard");
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [hideControls, setHideControls] = useState(false);
  const [matchData, setMatchData] = useState<MatchDetail | null>(null);
  const [announcements, setAnnouncements] = useState<string[]>([]);

  // Load live match data
  const fetchLiveMatch = async () => {
    try {
      if (!initialTournamentId || !initialMatchId) return;

      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/tournaments/${initialTournamentId}/matches/${initialMatchId}`,
        { credentials: "include" },
      );

      if (res.ok) {
        const data = await res.json();
        const parsed = parseOverlayMatchPayload(data);
        if (parsed) {
          setMatchData(parsed);
        }
      }
    } catch {
      // Keep previous data on transient errors
    }
  };

  // Load announcements for ticker
  const fetchAnnouncements = async () => {
    try {
      const res = await fetch(`${apiUrl}/api/organisations/${organisationId}/announcements`, {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        if (data.announcements?.length) {
          setAnnouncements(data.announcements.map((a: any) => `[${a.type.toUpperCase()}] ${a.title}: ${a.content}`));
        }
      }
    } catch {
      // Fallback announcement
      setAnnouncements(["ONYX-DTU ESPORTS CHAMPIONSHIP • LIVE STREAM ON YOUTUBE & TWITCH"]);
    }
  };

  useEffect(() => {
    fetchLiveMatch();
    fetchAnnouncements();

    // Auto-poll every 3 seconds for live stream updating
    const interval = setInterval(() => {
      fetchLiveMatch();
    }, 3000);

    return () => clearInterval(interval);
  }, [organisationId, initialTournamentId, initialMatchId]);

  const copyOBSLink = () => {
    const url = `${window.location.origin}?overlay=true&orgId=${organisationId}&tId=${initialTournamentId || ""}&mId=${initialMatchId || ""}&mode=${bgMode}`;
    navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const bgStyle =
    bgMode === "transparent"
      ? "bg-transparent"
      : bgMode === "chroma"
      ? "bg-[#00FF00]"
      : "bg-[#0a0a0f] bg-radial-gradient";

  return (
    <div className={`relative w-full min-h-screen ${bgStyle} select-none overflow-hidden font-sans`}>
      {/* Top Streamer Control Bar (Hidden when toggled off for clean OBS capture) */}
      {!hideControls && (
        <div className="absolute top-0 left-0 right-0 z-50 p-3 bg-zinc-950/90 border-b border-zinc-800 backdrop-blur-md flex items-center justify-between text-xs text-zinc-300">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 font-bold text-rose-500 uppercase tracking-wider">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              OBS Studio Caster HUD
            </span>
            <span className="text-zinc-600">|</span>
            <div className="flex items-center gap-1 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
              <button
                onClick={() => setBgMode("transparent")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                  bgMode === "transparent" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Transparent (OBS)
              </button>
              <button
                onClick={() => setBgMode("chroma")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                  bgMode === "chroma" ? "bg-emerald-800 text-white" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Chroma Key (Green)
              </button>
              <button
                onClick={() => setBgMode("studio")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                  bgMode === "studio" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Dark Studio
              </button>
            </div>
            <div className="flex items-center gap-1 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
              <button
                onClick={() => setHudType("scoreboard")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                  hudType === "scoreboard" ? "bg-rose-600 text-white" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Match Scoreboard
              </button>
              <button
                onClick={() => setHudType("ticker")}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold transition ${
                  hudType === "ticker" ? "bg-rose-600 text-white" : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Lower-Third Ticker
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={copyOBSLink}
              className="inline-flex items-center gap-1.5 px-3 py-1 font-semibold rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? "Copied OBS URL!" : "Copy Browser Source URL"}
            </button>
            <button
              onClick={() => setHideControls(true)}
              className="px-2.5 py-1 font-semibold rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100 transition"
              title="Hide bar (Press Esc or hover top-right to restore)"
            >
              Hide Controls
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="px-2.5 py-1 font-semibold rounded-lg bg-rose-950/60 text-rose-300 border border-rose-900/60 hover:bg-rose-900 transition"
              >
                Close HUD
              </button>
            )}
          </div>
        </div>
      )}

      {/* Unhide handle if controls are hidden */}
      {hideControls && (
        <button
          onClick={() => setHideControls(false)}
          className="absolute top-2 right-2 z-50 p-2 rounded-lg bg-black/60 text-zinc-400 hover:text-zinc-100 border border-zinc-800 backdrop-blur opacity-20 hover:opacity-100 transition"
          title="Restore Controls"
        >
          <Sliders className="w-4 h-4" />
        </button>
      )}

      {/* ── MODE 1: ESPORTS BROADCAST MATCH SCOREBOARD ── */}
      {hudType === "scoreboard" && (
        <div className="absolute top-8 left-1/2 -translate-x-1/2 z-40 w-full max-w-4xl px-4">
          <div className="relative flex items-center justify-between bg-zinc-950/95 border-2 border-rose-500/80 rounded-2xl shadow-2xl shadow-rose-950/50 backdrop-blur-xl overflow-hidden p-3.5">
            {/* Top Brand Bar */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-rose-600 via-amber-500 to-rose-600" />

            {/* Left Competitor Card */}
            <div className="flex-1 flex items-center justify-between pr-6 border-r border-zinc-800">
              <div className="truncate">
                <span className="text-[10px] font-bold text-rose-400 uppercase tracking-widest block font-mono">
                  {matchData?.p1.tag ? `[${matchData.p1.tag}]` : "PLAYER 1"}
                </span>
                <h3 className="text-xl font-black text-white tracking-wide truncate">
                  {matchData?.p1.name || "Player 1"}
                </h3>
              </div>
              <div className="text-4xl font-black text-white font-mono px-4 py-1 rounded-xl bg-zinc-900 border border-zinc-800 shadow-inner">
                {matchData?.p1.score ?? 0}
              </div>
            </div>

            {/* Center Match Metadata & VS Emblem */}
            <div className="px-6 flex flex-col items-center justify-center shrink-0">
              <div className="w-8 h-8 rounded-full bg-rose-600 flex items-center justify-center font-black text-xs text-white shadow-lg shadow-rose-950/60 mb-1">
                VS
              </div>
              <span className="text-[10px] font-extrabold text-zinc-300 uppercase tracking-widest">
                {matchData?.roundName || "SEMIFINALS"}
              </span>
              <span className="text-[9px] text-zinc-500 font-mono">
                {matchData?.stationName ? `STATION: ${matchData.stationName.toUpperCase()}` : "MAIN STAGE"}
              </span>
            </div>

            {/* Right Competitor Card */}
            <div className="flex-1 flex items-center justify-between pl-6 border-l border-zinc-800">
              <div className="text-4xl font-black text-white font-mono px-4 py-1 rounded-xl bg-zinc-900 border border-zinc-800 shadow-inner">
                {matchData?.p2.score ?? 0}
              </div>
              <div className="text-right truncate">
                <span className="text-[10px] font-bold text-rose-400 uppercase tracking-widest block font-mono">
                  {matchData?.p2.tag ? `[${matchData.p2.tag}]` : "PLAYER 2"}
                </span>
                <h3 className="text-xl font-black text-white tracking-wide truncate">
                  {matchData?.p2.name || "Player 2"}
                </h3>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODE 2: BROADCAST LOWER-THIRD TICKER ── */}
      {hudType === "ticker" && (
        <div className="absolute bottom-6 left-6 right-6 z-40">
          <div className="bg-zinc-950/95 border-2 border-rose-500 rounded-xl p-3 shadow-2xl backdrop-blur-xl flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1 bg-rose-600 rounded-lg text-white font-black text-xs uppercase tracking-wider shrink-0 shadow">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              LIVE TICKER
            </div>
            <div className="overflow-hidden whitespace-nowrap text-xs font-semibold text-zinc-200">
              <div className="inline-block animate-marquee space-x-12">
                {announcements.map((msg, i) => (
                  <span key={i} className="inline-block">
                    {msg}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
