import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Download,
  Share2,
  Check,
  X,
  Sparkles,
  Copy,
} from "lucide-react";
import { MatchAnalysisResult } from "./gemmaAiService";
import { soundFX } from "../audio/soundFX";

interface MatchCardModalProps {
  data: MatchAnalysisResult;
  playerName: string;
  isVerified?: boolean;
  onClose: () => void;
}

export function MatchCardModal({ data, playerName: _playerName, isVerified = false, onClose }: MatchCardModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const isVictor = data.isWinner;
  const ratingDeltaText = data.deltaRating >= 0 ? `+${data.deltaRating}` : `${data.deltaRating}`;

  // Draw cyber match card to high-resolution HTML Canvas for clean PNG download
  const generatePngDownload = () => {
    soundFX.playClick();
    setDownloading(true);

    try {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const width = 1200;
      const height = 675; // 16:9 ratio ideal for social sharing
      canvas.width = width;
      canvas.height = height;

      // Dark futuristic spatial gradient background
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, "#17232B");
      bgGrad.addColorStop(0.5, "#263A44");
      bgGrad.addColorStop(1, "#17232B");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Grid line cyber accents
      ctx.strokeStyle = "rgba(120, 170, 164, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Outer Card Frame
      ctx.strokeStyle = "rgba(120, 170, 164, 0.4)";
      ctx.lineWidth = 3;
      ctx.strokeRect(30, 30, width - 60, height - 60);

      // Corner accent brackets in Muted Teal & Champagne
      ctx.fillStyle = "#78AAA4";
      // Top-left
      ctx.fillRect(30, 30, 30, 5);
      ctx.fillRect(30, 30, 5, 30);
      // Top-right
      ctx.fillRect(width - 60, 30, 30, 5);
      ctx.fillRect(width - 35, 30, 5, 30);
      // Bottom-left
      ctx.fillRect(30, height - 35, 30, 5);
      ctx.fillRect(30, height - 60, 5, 30);
      // Bottom-right
      ctx.fillRect(width - 60, height - 35, 30, 5);
      ctx.fillRect(width - 35, height - 60, 5, 30);

      // Header: ONYX DTU ARENA & VERIFIED BADGE
      ctx.fillStyle = "#F3F6F5";
      ctx.font = "bold 20px monospace";
      ctx.fillText("ONYX DTU ESPORTS PLATFORM", 60, 80);

      ctx.fillStyle = isVerified ? "#3DAA7D" : "#F5A623";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText(
        isVerified ? "✓ OFFICIALLY VERIFIED MATCH PROOF" : "AI PREVIEW · PENDING REFEREE",
        width - 420,
        80,
      );

      // Game Discipline Banner
      ctx.fillStyle = "#78AAA4";
      ctx.font = "900 36px sans-serif";
      ctx.fillText(data.gameTitle.toUpperCase(), 60, 140);

      // Matchup Box (Left Player vs Right Opponent)
      ctx.fillStyle = "rgba(23, 35, 43, 0.85)";
      ctx.strokeStyle = "rgba(120, 170, 164, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(60, 175, width - 120, 220, 16);
      ctx.fill();
      ctx.stroke();

      // Left Player
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText(data.winnerName, 100, 240);

      ctx.fillStyle = "#3DAA7D";
      ctx.font = "bold 17px monospace";
      ctx.fillText(isVictor ? "MATCH VICTOR / MVP" : "COMPETITOR", 100, 275);

      // Left Score
      ctx.fillStyle = "#3DAA7D";
      ctx.font = "900 84px monospace";
      ctx.fillText(String(data.playerScore), 100, 365);

      // Center VS & Duration
      ctx.fillStyle = "#B4C0C3";
      ctx.font = "bold 30px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("VS", width / 2, 280);

      ctx.fillStyle = "#7E9195";
      ctx.font = "15px monospace";
      ctx.fillText(`DURATION: ${data.duration}`, width / 2, 315);
      ctx.textAlign = "start"; // reset

      // Right Opponent
      ctx.fillStyle = "#F3F6F5";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText(data.opponentName, width - 440, 240);

      ctx.fillStyle = "#D15B6B";
      ctx.font = "bold 17px monospace";
      ctx.fillText(!isVictor ? "MATCH VICTOR" : "DEFEATED", width - 440, 275);

      // Right Score
      ctx.fillStyle = "#D15B6B";
      ctx.font = "900 84px monospace";
      ctx.fillText(String(data.opponentScore), width - 440, 365);

      // Rating Delta & Stats Box
      ctx.fillStyle = "rgba(61, 170, 125, 0.15)";
      ctx.strokeStyle = "rgba(61, 170, 125, 0.4)";
      ctx.beginPath();
      ctx.roundRect(60, 420, 340, 120, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#3DAA7D";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText(isVerified ? "CAMPUS LEADERBOARD ELO" : "ESTIMATED ELO IMPACT", 80, 455);

      ctx.fillStyle = "#3DAA7D";
      ctx.font = "900 40px monospace";
      ctx.fillText(`${ratingDeltaText} ELO`, 80, 505);

      ctx.fillStyle = "#F3F6F5";
      ctx.font = "bold 15px monospace";
      ctx.fillText(`${isVerified ? "NEW RATING" : "PROJECTED"}: ${data.newRating} PTS`, 80, 528);

      // Telemetry Box
      ctx.fillStyle = "rgba(23, 35, 43, 0.85)";
      ctx.strokeStyle = "rgba(120, 170, 164, 0.25)";
      ctx.beginPath();
      ctx.roundRect(420, 420, width - 480, 120, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#78AAA4";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText("COMBAT & PERFORMANCE TELEMETRY", 445, 455);

      ctx.fillStyle = "#F3F6F5";
      ctx.font = "17px monospace";
      ctx.fillText(data.statsDetail, 445, 490);

      ctx.fillStyle = "#B4C0C3";
      ctx.font = "14px sans-serif";
      ctx.fillText(`Skills: ${data.skillsPerformed.join("  •  ")}`, 445, 520);

      // Official Footer & Sign-Off
      ctx.fillStyle = "#7E9195";
      ctx.font = "13px monospace";
      ctx.fillText("ONYX DTU ESPORTS PLATFORM", 60, 595);
      ctx.fillText("DELHI TECHNOLOGICAL UNIVERSITY • MATCH PROOF CARD", 60, 618);

      // Download triggered
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `onyx-match-card-${data.game}-${Date.now().toString().slice(-6)}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      soundFX.playVictory();
    } catch (err) {
      console.error("Canvas export failed", err);
    } finally {
      setDownloading(false);
    }
  };

  const handleShareWhatsApp = () => {
    soundFX.playClick();
    const label = isVerified ? "Match Proof" : "AI Match Preview (Pending Review)";
    const summary = `ONYX DTU ${label} · ${data.gameTitle}\n${data.winnerName} ${data.playerScore} - ${data.opponentScore} ${data.opponentName}\nEstimated Rating Impact: ${ratingDeltaText} ELO\nONYX DTU Esports Platform`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(summary)}`;
    window.open(url, "_blank");
  };

  const handleCopySummary = () => {
    soundFX.playClick();
    const label = isVerified ? "Match Proof" : "AI Match Preview (Pending Review)";
    const summary = `ONYX DTU ${label} · ${data.gameTitle}\n${data.winnerName} ${data.playerScore} - ${data.opponentScore} ${data.opponentName}\nStats: ${data.statsDetail}\nEstimated Rating Impact: ${ratingDeltaText} ELO\nONYX DTU Esports Platform`;
    navigator.clipboard.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return createPortal(
    <div
      className="onyx-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Match summary card preview"
      onClick={onClose}
    >
      {/* Hidden offscreen canvas for crisp 1200x675 export */}
      <canvas ref={canvasRef} className="hidden" />

      <div
        className="relative w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-3xl p-4 sm:p-6 shadow-2xl onyx-modal-panel space-y-5 onyx-tactile-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between border-b border-[var(--onyx-border)] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.3)] flex items-center justify-center text-[var(--onyx-accent)]">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[var(--onyx-text-primary)]">
              Official Match MVP Card & Shareable
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--onyx-bg-hover)] text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-text-primary)] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Card Preview */}
        <div
          ref={cardRef}
          className="relative rounded-2xl border border-[rgba(255,38,63,0.3)] bg-gradient-to-br from-[var(--onyx-bg-elevated)] via-[var(--onyx-bg-surface)] to-[var(--onyx-bg-elevated)] p-6 shadow-xl space-y-4 overflow-hidden"
        >
          {/* Subtle spatial glow */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--onyx-accent-bg)] rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-[var(--onyx-success-bg)] rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center justify-between border-b border-[var(--onyx-border)] pb-2.5">
            <div>
              <span className="text-[10px] font-mono tracking-wider font-bold text-[var(--onyx-accent)] uppercase">
                ONYX DTU ESPORTS PLATFORM
              </span>
              <h4 className="text-lg font-black text-[var(--onyx-text-primary)] tracking-tight">
                {data.gameTitle}
              </h4>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border ${
                isVerified
                  ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
                  : "bg-[var(--onyx-warning-bg)] border-[var(--onyx-warning-border)] text-[var(--onyx-warning)]"
              }`}
            >
              {isVerified ? "✓ VERIFIED MATCH" : "AI PREVIEW · UNVERIFIED"}
            </span>
          </div>

          {/* Match Score Display */}
          <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] flex items-center justify-between">
            <div className="text-center flex-1">
              <span className="text-xs text-[var(--onyx-text-primary)] font-bold block truncate">
                {data.winnerName}
              </span>
              <span className="text-3xl font-black text-[var(--onyx-success)] font-mono">
                {data.playerScore}
              </span>
              <span className="text-[10px] text-[var(--onyx-success)] font-bold uppercase block mt-0.5">
                {isVictor ? "VICTOR / MVP" : "COMPETITOR"}
              </span>
            </div>

            <div className="px-3 text-xs font-mono font-bold text-[var(--onyx-text-muted)]">
              VS
            </div>

            <div className="text-center flex-1">
              <span className="text-xs text-[var(--onyx-text-secondary)] font-bold block truncate">
                {data.opponentName}
              </span>
              <span className="text-3xl font-black text-[var(--onyx-error)] font-mono">
                {data.opponentScore}
              </span>
              <span className="text-[10px] text-[var(--onyx-text-muted)] font-bold uppercase block mt-0.5">
                {!isVictor ? "VICTOR" : "DEFEATED"}
              </span>
            </div>
          </div>

          {/* Stats & Rating Impact Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)]">
              <span className="text-[10px] font-mono text-[var(--onyx-success)] font-bold uppercase block">
                {isVerified ? "CAMPUS ELO CALIBRATION" : "ESTIMATED ELO IMPACT"}
              </span>
              <strong className="text-xl font-mono text-[var(--onyx-success)] block mt-0.5">
                {ratingDeltaText} ELO
              </strong>
              <div className="text-[11px] text-[var(--onyx-text-secondary)] mt-0.5 font-mono">
                {isVerified ? "New Leaderboard Rating:" : "Projected (Pending Review):"}{" "}
                <strong className="text-[var(--onyx-text-primary)]">{data.newRating}</strong>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)]">
              <span className="text-[10px] font-mono text-[var(--onyx-text-muted)] font-bold uppercase block">
                MATCH TELEMETRY
              </span>
              <div className="text-[var(--onyx-text-primary)] font-mono font-semibold text-[11px] mt-0.5">
                {data.statsDetail}
              </div>
              <div className="text-[10px] text-[var(--onyx-text-tertiary)] mt-0.5">
                Role: {data.characterOrTeam} · Time: {data.duration}
              </div>
            </div>
          </div>

          {/* Skills Badges */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {data.skillsPerformed.map((s, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded-md bg-[var(--onyx-bg-elevated)] text-[10px] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.2)] font-medium"
              >
                ✦ {s}
              </span>
            ))}
          </div>

          {/* Directorate Sign-Off */}
          <div className="pt-2.5 border-t border-[var(--onyx-border)] flex items-center justify-between text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
            <span>ONYX DTU ESPORTS PLATFORM</span>
            <span>MATCH PROOF CARD</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <button
              onClick={generatePngDownload}
              disabled={downloading}
              className="py-2.5 px-4 rounded-xl bg-[var(--onyx-accent)] hover:bg-[var(--onyx-accent-hover)] text-[var(--onyx-text-inverse)] text-xs font-bold transition flex items-center gap-2 shadow-md disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {downloading ? "Generating HD Card..." : "Download PNG Graphic"}
            </button>

            <button
              onClick={handleShareWhatsApp}
              className="py-2.5 px-3 rounded-xl bg-[var(--onyx-success-bg)] hover:bg-[var(--onyx-success-bg)]/80 text-[var(--onyx-success)] border border-[var(--onyx-success-border)] text-xs font-bold transition flex items-center gap-1.5"
            >
              <Share2 className="w-4 h-4" />
              WhatsApp
            </button>

            <button
              onClick={handleCopySummary}
              className="py-2.5 px-3 rounded-xl bg-[var(--onyx-bg-elevated)] hover:bg-[var(--onyx-bg-hover)] text-[var(--onyx-text-primary)] text-xs font-medium border border-[var(--onyx-border)] transition flex items-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4 text-[var(--onyx-success)]" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copied!" : "Copy Summary"}
            </button>
          </div>

          <button
            onClick={onClose}
            className="text-xs text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
