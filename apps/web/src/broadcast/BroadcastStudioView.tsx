import { useState } from "react";
import { useSlidingPill } from "../hooks/useSlidingPill";
import {
  Copy,
  Check,
  ExternalLink,
  Volume2,
  Sliders,
  Eye,
  VolumeX,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";

interface BroadcastStudioViewProps {
  organisationId: string;
  apiUrl: string;
}

export function BroadcastStudioView({ organisationId }: BroadcastStudioViewProps) {
  // Live Scorebug States
  const [teamAName, setTeamAName] = useState("Team Alpha");
  const [teamBName, setTeamBName] = useState("Team Bravo");
  const [teamAScore, setTeamAScore] = useState(0);
  const [teamBScore, setTeamBScore] = useState(0);
  const [matchTitle, setMatchTitle] = useState("Match Fixture · Bo3");
  const [gameTitle, setGameTitle] = useState("Live Match");
  const [tickerText, setTickerText] = useState(
    "ONYX DTU ESPORTS OPERATIONS • OFFICIAL LIVE CAMPUS BROADCAST • DTU ESPORTS ARENA"
  );

  // Broadcast Director Controls
  const [activeCam, setActiveCam] = useState<"game" | "caster" | "lan_arena" | "bracket">("game");
  const { containerRef: camTrackRef, pillStyle: camPillStyle, animate: camPillAnimate } =
    useSlidingPill(activeCam);
  const [viewers] = useState(0);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedChromaUrl, setCopiedChromaUrl] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [masterVolume, setMasterVolume] = useState(82);
  const [obsConnected, setObsConnected] = useState(false);

  const handleCopyOBS = (mode: "transparent" | "chroma") => {
    soundFX.playClick();
    const url = `${window.location.origin}?overlay=true&orgId=${organisationId}&mode=${mode}`;
    navigator.clipboard.writeText(url);
    if (mode === "transparent") {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } else {
      setCopiedChromaUrl(true);
      setTimeout(() => setCopiedChromaUrl(false), 2000);
    }
  };

  const handleLaunchPopup = () => {
    soundFX.playClick();
    window.open(
      `?overlay=true&orgId=${organisationId}`,
      "OBS_OVERLAY",
      "width=1920,height=1080,menubar=no,toolbar=no,location=no,status=no"
    );
  };

  return (
    <div className="onyx-page-transition space-y-6">
      {/* 1. Header: Recessed Luminous Liquid Glass broadcast control deck */}
      <div className="onyx-card p-6 sm:p-7 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Refined LIVE status pill */}
              <span
                className="px-3 py-1 rounded-full font-mono text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5 border"
                style={{
                  background: "linear-gradient(180deg, rgba(255, 38, 63, 0.24) 0%, rgba(255, 38, 63, 0.12) 100%)",
                  borderColor: "rgba(255, 75, 95, 0.45)",
                  color: "var(--onyx-accent)",
                  boxShadow: "inset 0 1px 3px rgba(0, 0, 0, 0.22), inset 0 -1px 4px rgba(255, 38, 63, 0.22)",
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-accent)] onyx-beacon-live" />
                ON AIR · OBS STUDIO
              </span>

              <span
                className="px-3 py-1 rounded-full border text-xs font-mono font-medium flex items-center gap-1.5"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  borderColor: "var(--onyx-border)",
                  color: "var(--onyx-text-secondary)",
                }}
              >
                <Eye className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                {viewers.toLocaleString()} Campus Spectators
              </span>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setObsConnected((prev) => !prev);
                }}
                className="px-3 py-1 rounded-full border text-xs font-mono font-medium flex items-center gap-1.5 cursor-pointer hover:border-[var(--onyx-accent)] transition-all"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  borderColor: "var(--onyx-border)",
                  color: "var(--onyx-text-secondary)",
                }}
                title="Toggle OBS WebSocket status"
              >
                <span className={`w-2 h-2 rounded-full ${obsConnected ? "bg-[var(--onyx-success)]" : "bg-[var(--onyx-error)]"}`} />
                OBS WebSocket: {obsConnected ? "Connected" : "Disconnected"}
              </button>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--onyx-text-primary)] tracking-tight">
              Broadcast Studio & OBS Overlays<span className="text-[var(--onyx-accent)]">.</span>
            </h1>

            <p className="text-xs text-[var(--onyx-text-secondary)] max-w-2xl leading-relaxed">
              Official collegiate stream command center. Control real-time scorebugs, camera inputs, lower-thirds,
              and transparent browser overlays for OBS Studio and auditorium displays.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => handleCopyOBS("transparent")}
              className="onyx-btn-secondary text-xs onyx-living-bulge"
              title="Copy URL for OBS Browser Source with transparent alpha channel"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5 text-[var(--onyx-success)]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedUrl ? "OBS Link Copied!" : "Copy OBS Browser URL"}
            </button>

            <button
              onClick={handleLaunchPopup}
              className="onyx-btn-primary text-xs onyx-living-bulge"
              title="Open standalone projector overlay window"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Popout Overlay Window
            </button>
          </div>
        </div>
      </div>

      {/* 2. Main Workspace: Monitor & Tactile Control Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Stage Video Monitor */}
        <div className="onyx-card lg:col-span-2 !p-0 overflow-hidden flex flex-col justify-between">
          {/* Top Monitor Bar */}
          <div
            className="p-3.5 border-b flex flex-wrap items-center justify-between gap-2.5 text-xs"
            style={{
              borderColor: "var(--onyx-border)",
              background: "rgba(255, 255, 255, 0.03)",
            }}
          >
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[var(--onyx-success)]" />
              <strong className="text-[var(--onyx-text-primary)] font-mono uppercase tracking-wider text-[11px]">
                FEED: {activeCam.replace("_", " ").toUpperCase()} MONITOR · 1080P 60FPS
              </strong>
            </div>

            <div
              ref={camTrackRef}
              className="relative flex items-center gap-0.5 p-1 rounded-full border"
              style={{
                background: "rgba(0, 0, 0, 0.14)",
                borderColor: "var(--onyx-border)",
                boxShadow: "inset 0 2px 5px rgba(0, 0, 0, 0.22)",
              }}
            >
              <div
                aria-hidden="true"
                className={`onyx-nav-sliding-pill ${camPillAnimate ? "animate" : ""}`}
                style={camPillStyle}
              />
              {(["game", "caster", "lan_arena", "bracket"] as const).map((cam) => (
                <button
                  key={cam}
                  type="button"
                  data-pill-active={activeCam === cam ? "true" : "false"}
                  onClick={() => {
                    soundFX.playClick();
                    setActiveCam(cam);
                  }}
                  className="relative z-[1] px-2.5 py-1 rounded-full text-[10px] font-bold uppercase transition-colors border border-transparent bg-transparent cursor-pointer"
                  style={{
                    color: activeCam === cam ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
                  }}
                >
                  {cam.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Screen Preview (Broadcast Video Canvas) */}
          <div className="relative aspect-video w-full bg-[#080d14] flex flex-col justify-between p-6 overflow-hidden select-none">
            {/* Top Scorebug Overlay */}
            <div className="relative z-10 mx-auto max-w-xl w-full bg-[#0c141d]/90 backdrop-blur-md rounded-2xl border border-[rgba(210,225,240,0.14)] p-3 shadow-2xl flex items-center justify-between">
              {/* Team A */}
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[var(--onyx-accent)] flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-sm">
                  {teamAName.slice(0, 2).toUpperCase()}
                </div>
                <div className="truncate">
                  <strong className="text-white text-xs block leading-tight font-bold truncate">{teamAName}</strong>
                  <span className="text-[10px] text-[var(--onyx-accent)] font-mono font-semibold">MAP PICK</span>
                </div>
              </div>

              {/* Score Indicator */}
              <div className="px-5 py-1.5 rounded-xl bg-black/60 border border-white/10 flex items-center gap-3 font-mono font-bold text-xl text-white shrink-0">
                <span className="text-[var(--onyx-accent)]">{teamAScore}</span>
                <span className="text-zinc-500 text-sm">:</span>
                <span className="text-[var(--onyx-cyan)]">{teamBScore}</span>
              </div>

              {/* Team B */}
              <div className="flex items-center justify-end gap-3 flex-1 text-right min-w-0">
                <div className="truncate">
                  <strong className="text-white text-xs block leading-tight font-bold truncate">{teamBName}</strong>
                  <span className="text-[10px] text-[var(--onyx-cyan)] font-mono font-semibold">DEFENDER</span>
                </div>
                <div className="w-8 h-8 rounded-lg bg-[var(--onyx-cyan)] flex items-center justify-center font-bold text-xs text-black shrink-0 shadow-sm">
                  {teamBName.slice(0, 2).toUpperCase()}
                </div>
              </div>
            </div>

            {/* Center Content based on selected Camera */}
            <div className="relative z-10 text-center my-auto">
              <span className="text-2xl sm:text-4xl font-extrabold text-white tracking-widest uppercase opacity-95 drop-shadow-lg">
                {activeCam === "game" && `${gameTitle}`}
                {activeCam === "caster" && "DTU CASTER DESK · GULSHAN SAGAR"}
                {activeCam === "lan_arena" && "DTU LAN ARENA · ACADEMIC BLOCK 4"}
                {activeCam === "bracket" && "PLAYOFF BRACKET STAGE"}
              </span>
              <span className="text-xs text-zinc-300 block mt-2 font-mono font-medium">
                {matchTitle} · OFFICIAL ONYX PLATFORM FEED
              </span>
            </div>

            {/* Bottom Stream Ticker */}
            <div className="relative z-10 w-full bg-[#0c141d]/90 backdrop-blur-md border border-[rgba(210,225,240,0.12)] py-1.5 px-3 rounded-lg flex items-center gap-3">
              <span className="px-1.5 py-0.5 rounded bg-[var(--onyx-accent)] text-[9px] font-bold uppercase text-white font-mono shrink-0">
                DTU NEWS
              </span>
              <p className="text-[11px] text-zinc-200 font-medium truncate font-mono m-0">
                {tickerText}
              </p>
            </div>
          </div>

          {/* Bottom Monitor Status Bar with Interactive Master Audio Slider */}
          <div
            className="p-3.5 border-t flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--onyx-text-secondary)]"
            style={{
              borderColor: "var(--onyx-border)",
              background: "rgba(255, 255, 255, 0.03)",
            }}
          >
            <div className="flex items-center gap-4">
              <span>Bitrate: <strong className="text-[var(--onyx-text-primary)] font-mono">6,200 Kbps</strong></span>
              <span>Encoder: <strong className="text-[var(--onyx-text-primary)] font-mono">NVENC H.264</strong></span>
              <span>Audio: <strong className="text-[var(--onyx-success)] font-mono">48 kHz Stereo</strong></span>
            </div>

            {/* Tactile Audio Fader Controls */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsAudioMuted(!isAudioMuted)}
                className="p-1 rounded text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] transition"
                title={isAudioMuted ? "Unmute audio" : "Mute audio"}
              >
                {isAudioMuted ? <VolumeX className="w-4 h-4 text-[var(--onyx-error)]" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <input
                type="range"
                min="0"
                max="100"
                value={isAudioMuted ? 0 : masterVolume}
                onChange={(e) => {
                  setMasterVolume(Number(e.target.value));
                  if (isAudioMuted) setIsAudioMuted(false);
                }}
                className="w-20 sm:w-24 h-1.5 accent-[var(--onyx-accent)] cursor-pointer"
                title={`Master Volume: ${masterVolume}%`}
              />

              <div className="flex items-center gap-1">
                <span className="text-[10px] font-mono mr-1">BUS:</span>
                <span className={`w-1.5 h-3 rounded-sm ${isAudioMuted ? "bg-zinc-700" : "bg-[var(--onyx-success)] animate-pulse"}`} />
                <span className={`w-1.5 h-4 rounded-sm ${isAudioMuted ? "bg-zinc-700" : "bg-[var(--onyx-success)] animate-pulse"}`} />
                <span className={`w-1.5 h-5 rounded-sm ${isAudioMuted ? "bg-zinc-700" : "bg-[var(--onyx-success)] animate-pulse"}`} />
                <span className={`w-1.5 h-3 rounded-sm ${isAudioMuted ? "bg-zinc-700" : "bg-[var(--onyx-warning)] animate-pulse"}`} />
                <span className={`w-1.5 h-2 rounded-sm ${isAudioMuted ? "bg-zinc-700" : "bg-[var(--onyx-error)]"}`} />
              </div>
            </div>
          </div>
        </div>

        {/* Tactile Scorebug Remote Controls */}
        <div className="onyx-card space-y-5">
          <div className="pb-3 border-b border-[var(--onyx-border)] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[var(--onyx-accent)]" />
              Tactile Scorebug Remote
            </h3>
            <span className="text-[10px] text-[var(--onyx-success)] font-mono font-semibold">INSTANT SYNC</span>
          </div>

          {/* Quick Score Adjusters (Recessed Liquid Glass Tiles) */}
          <div className="grid grid-cols-2 gap-3">
            {/* Team A Adjuster */}
            <div
              className="p-3.5 rounded-2xl border text-center space-y-2.5"
              style={{
                background: "linear-gradient(180deg, rgba(0, 0, 0, 0.14) 0%, color-mix(in srgb, var(--onyx-accent) 10%, transparent) 100%)",
                borderColor: "color-mix(in srgb, var(--onyx-accent) 32%, var(--onyx-border))",
                boxShadow: "inset 0 2px 5px rgba(0, 0, 0, 0.22), inset 0 -1px 6px color-mix(in srgb, var(--onyx-accent) 16%, transparent)",
              }}
            >
              <input
                type="text"
                value={teamAName}
                onChange={(e) => setTeamAName(e.target.value)}
                className="w-full text-center text-xs font-bold text-[var(--onyx-text-primary)] bg-transparent border-b border-[var(--onyx-border)] pb-1 focus:outline-none focus:border-[var(--onyx-accent)]"
              />
              <div className="text-3xl font-black text-[var(--onyx-accent)] font-mono tracking-tight">{teamAScore}</div>
              <div className="flex justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setTeamAScore((s) => Math.max(0, s - 1));
                  }}
                  className="onyx-icon-btn w-9 h-9 text-base font-bold"
                  title="Decrement Team A Score"
                  aria-label="Decrement Team A Score"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playRankUp();
                    setTeamAScore((s) => s + 1);
                  }}
                  className="onyx-icon-btn w-9 h-9 text-base font-bold text-[var(--onyx-accent)]"
                  title="Increment Team A Score"
                  aria-label="Increment Team A Score"
                >
                  +
                </button>
              </div>
            </div>

            {/* Team B Adjuster */}
            <div
              className="p-3.5 rounded-2xl border text-center space-y-2.5"
              style={{
                background: "linear-gradient(180deg, rgba(0, 0, 0, 0.14) 0%, color-mix(in srgb, var(--onyx-cyan) 10%, transparent) 100%)",
                borderColor: "color-mix(in srgb, var(--onyx-cyan) 32%, var(--onyx-border))",
                boxShadow: "inset 0 2px 5px rgba(0, 0, 0, 0.22), inset 0 -1px 6px color-mix(in srgb, var(--onyx-cyan) 16%, transparent)",
              }}
            >
              <input
                type="text"
                value={teamBName}
                onChange={(e) => setTeamBName(e.target.value)}
                className="w-full text-center text-xs font-bold text-[var(--onyx-text-primary)] bg-transparent border-b border-[var(--onyx-border)] pb-1 focus:outline-none focus:border-[var(--onyx-cyan)]"
              />
              <div className="text-3xl font-black text-[var(--onyx-cyan)] font-mono tracking-tight">{teamBScore}</div>
              <div className="flex justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setTeamBScore((s) => Math.max(0, s - 1));
                  }}
                  className="onyx-icon-btn w-9 h-9 text-base font-bold"
                  title="Decrement Team B Score"
                  aria-label="Decrement Team B Score"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playRankUp();
                    setTeamBScore((s) => s + 1);
                  }}
                  className="onyx-icon-btn w-9 h-9 text-base font-bold text-[var(--onyx-cyan)]"
                  title="Increment Team B Score"
                  aria-label="Increment Team B Score"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Match Stage & Game Input */}
          <div className="space-y-3 pt-2 border-t border-[var(--onyx-border)] text-xs">
            <div className="space-y-1.5">
              <label className="onyx-label">Match Stage / Bracket Round</label>
              <input
                type="text"
                value={matchTitle}
                onChange={(e) => setMatchTitle(e.target.value)}
                className="onyx-input"
              />
            </div>

            <div className="space-y-1.5">
              <label className="onyx-label">Current Game & Map</label>
              <input
                type="text"
                value={gameTitle}
                onChange={(e) => setGameTitle(e.target.value)}
                className="onyx-input"
              />
            </div>

            <div className="space-y-1.5">
              <label className="onyx-label">Live News Ticker Message</label>
              <textarea
                rows={2}
                value={tickerText}
                onChange={(e) => setTickerText(e.target.value)}
                className="onyx-textarea"
              />
            </div>
          </div>

          {/* OBS Chroma Key Link */}
          <div className="pt-2 border-t border-[var(--onyx-border)]">
            <button
              onClick={() => handleCopyOBS("chroma")}
              className="onyx-btn-secondary w-full text-xs flex items-center justify-center gap-2"
            >
              {copiedChromaUrl ? <Check className="w-3.5 h-3.5 text-[var(--onyx-success)]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedChromaUrl ? "Chroma Key Link Copied!" : "Copy Chroma Green Overlay (OBS)"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
