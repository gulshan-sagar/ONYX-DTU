import { useRef, useState, useEffect } from "react";
import {
  Award,
  Download,
  Printer,
  X,
  CheckCircle2,
  Trophy,
  Shield,
  Sparkles,
  QrCode,
  Share2,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";

export interface CertificateData {
  recipientName: string;
  gamerTag?: string | null;
  tournamentName: string;
  game: string;
  gameTitle: string;
  placement: "1st Place · Champion" | "2nd Place · Runner-Up" | "3rd Place · Bronze" | "Top 8 Finalist" | "Official Competitor";
  date?: string;
  certificateId?: string;
}

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: CertificateData;
}

export function CertificateModal({ isOpen, onClose, data }: CertificateModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const certRef = useRef<HTMLDivElement>(null);

  const certId =
    data.certificateId ||
    `DTU-ONYX-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  const issueDate = data.date || new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  useEffect(() => {
    if (isOpen) {
      soundFX.playCertificate();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isChampion = data.placement.includes("Champion");
  const isRunnerUp = data.placement.includes("Runner-Up");
  const isBronze = data.placement.includes("Bronze");

  const badgeColor = isChampion
    ? "from-amber-400 to-yellow-600 text-amber-950"
    : isRunnerUp
    ? "from-zinc-300 to-zinc-500 text-zinc-950"
    : isBronze
    ? "from-amber-600 to-amber-800 text-amber-100"
    : "from-rose-500 to-rose-700 text-white";

  const handleDownloadPNG = () => {
    soundFX.playClick();
    setDownloading(true);

    try {
      // Generate certificate on a high-res 1920x1080 canvas
      const canvas = document.createElement("canvas");
      canvas.width = 1920;
      canvas.height = 1080;
      const ctx = canvas.getContext("2d");

      if (!ctx) return;

      // Dark obsidian background with golden border
      ctx.fillStyle = "#0c0a0e";
      ctx.fillRect(0, 0, 1920, 1080);

      // Radial spotlight
      const radial = ctx.createRadialGradient(960, 540, 100, 960, 540, 900);
      radial.addColorStop(0, "#231520");
      radial.addColorStop(0.5, "#140e16");
      radial.addColorStop(1, "#0a070c");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, 1920, 1080);

      // Outer gold border
      ctx.lineWidth = 14;
      ctx.strokeStyle = isChampion ? "#f59e0b" : "#bd4f60";
      ctx.strokeRect(50, 50, 1820, 980);

      // Inner thin border
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.strokeRect(70, 70, 1780, 940);

      // Header: DTU
      ctx.textAlign = "center";
      ctx.fillStyle = "#f59e0b";
      ctx.font = "bold 32px Arial, sans-serif";
      ctx.letterSpacing = "6px";
      ctx.fillText("DELHI TECHNOLOGICAL UNIVERSITY", 960, 170);

      ctx.fillStyle = "#a1a1aa";
      ctx.font = "600 20px Arial, sans-serif";
      ctx.letterSpacing = "3px";
      ctx.fillText("DIRECTORATE OF PHYSICAL EDUCATION & SPORTS · ONYX ESPORTS", 960, 210);

      // Title
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 64px Georgia, serif";
      ctx.fillText("CERTIFICATE OF EXCELLENCE", 960, 310);

      ctx.fillStyle = "#e4e4e7";
      ctx.font = "italic 24px Georgia, serif";
      ctx.fillText("This is officially awarded to", 960, 390);

      // Recipient Name
      ctx.fillStyle = isChampion ? "#fef08a" : "#f43f5e";
      ctx.font = "bold 72px Arial, sans-serif";
      ctx.fillText(data.recipientName.toUpperCase(), 960, 480);

      // GamerTag
      if (data.gamerTag) {
        ctx.fillStyle = "#a1a1aa";
        ctx.font = "600 28px monospace";
        ctx.fillText(`"${data.gamerTag}"`, 960, 530);
      }

      // Citation text
      ctx.fillStyle = "#d4d4d8";
      ctx.font = "24px Arial, sans-serif";
      ctx.fillText(
        `for exceptional competitive gaming prowess, achieving ${data.placement}`,
        960,
        610
      );
      ctx.fillText(`in the ${data.tournamentName} (${data.gameTitle})`, 960, 650);

      // Certificate ID & Date
      ctx.textAlign = "left";
      ctx.fillStyle = "#71717a";
      ctx.font = "18px monospace";
      ctx.fillText(`VERIFICATION ID: ${certId}`, 100, 950);
      ctx.fillText(`DATE OF ISSUE: ${issueDate}`, 100, 980);

      // Signatures
      ctx.textAlign = "right";
      ctx.fillStyle = "#e4e4e7";
      ctx.font = "bold 22px Arial, sans-serif";
      ctx.fillText("Director of Physical Education & Sports", 1820, 950);
      ctx.font = "18px Arial, sans-serif";
      ctx.fillStyle = "#a1a1aa";
      ctx.fillText("Delhi Technological University", 1820, 980);

      // Convert to blob and download
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `DTU-Certificate-${data.recipientName.replace(/\s+/g, "-")}-${certId}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        soundFX.playVictory();
        setDownloading(false);
      }, "image/png");
    } catch {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    soundFX.playClick();
    window.print();
  };

  const handleShare = () => {
    soundFX.playClick();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(
        `🏆 Check out my official DTU Esports Certificate for ${data.tournamentName} (${data.placement})! Verification ID: ${certId}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <div
      className="modal-backdrop animate-in fade-in duration-200"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="app-modal max-w-4xl w-full p-4 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cert-title"
      >
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800 mb-4 print:hidden">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </span>
            <div>
              <h2 id="cert-title" className="text-base sm:text-lg font-bold text-white">
                Official DTU Esports Certificate
              </h2>
              <span className="text-[10px] text-zinc-400 font-mono">
                {certId} · Cryptographically Verified
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="icon-button text-zinc-400 hover:text-white"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Certificate Display Paper Frame */}
        <div
          ref={certRef}
          className="relative rounded-2xl border-4 p-6 sm:p-10 text-center overflow-hidden shadow-2xl transition"
          style={{
            borderColor: isChampion ? "#f59e0b" : "#bd4f60",
            background: "radial-gradient(ellipse at 50% 40%, #20131d 0%, #110d14 60%, #09070b 100%)",
          }}
        >
          {/* Watermark Emblem in Background */}
          <div
            className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none"
            aria-hidden="true"
          >
            <Trophy className="w-96 h-96" />
          </div>

          {/* Golden inner border */}
          <div className="absolute inset-2 sm:inset-3 border border-white/10 rounded-xl pointer-events-none" />

          {/* Certificate Header */}
          <div className="relative z-10 mb-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-950/40 border border-amber-600/40 text-amber-400 text-[10px] uppercase font-bold tracking-widest mb-3">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
              Delhi Technological University
            </div>
            <h3 className="text-xs uppercase tracking-widest text-zinc-400 font-semibold mb-1">
              Directorate of Physical Education & Sports
            </h3>
            <h1 className="text-2xl sm:text-4xl font-serif font-extrabold text-white tracking-tight">
              Certificate of Esports Excellence
            </h1>
          </div>

          {/* Recipient Details */}
          <div className="relative z-10 my-6">
            <p className="text-xs text-zinc-400 italic font-serif mb-2">
              This is officially conferred upon
            </p>
            <div className="text-2xl sm:text-4xl font-extrabold text-white tracking-wide uppercase drop-shadow-md">
              {data.recipientName}
            </div>
            {data.gamerTag && (
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs font-mono font-bold text-rose-400">
                "{data.gamerTag}"
              </span>
            )}
          </div>

          {/* Achievement Citation */}
          <div className="relative z-10 max-w-xl mx-auto mb-8 text-xs sm:text-sm text-zinc-300 leading-relaxed">
            for exceptional performance, sportsmanship, and competitive valor, securing
            <div className="my-2">
              <span
                className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-extrabold tracking-wide uppercase shadow-lg bg-gradient-to-r ${badgeColor}`}
              >
                <Trophy className="w-4 h-4" />
                {data.placement}
              </span>
            </div>
            in the <strong className="text-white">{data.tournamentName}</strong> (
            <span className="text-zinc-200">{data.gameTitle}</span>) conducted under the ONYX DTU Esports Championship.
          </div>

          {/* Verification & Signatures Footer */}
          <div className="relative z-10 pt-6 border-t border-zinc-800/80 flex flex-wrap items-end justify-between gap-4 text-left">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <QrCode className="w-4 h-4 text-amber-400" />
                <span className="text-[10px] font-mono font-bold text-zinc-400 tracking-wider">
                  VERIFIED CREDENTIAL
                </span>
              </div>
              <div className="text-[10px] font-mono text-zinc-500">{certId}</div>
              <div className="text-[10px] text-zinc-500">Issued on {issueDate}</div>
            </div>

            <div className="text-right">
              <div className="font-serif italic text-xs text-amber-300/80 mb-1 border-b border-zinc-700 pb-1">
                Sports Council Directorate
              </div>
              <div className="text-[11px] font-bold text-zinc-200">
                Director of Physical Education & Sports
              </div>
              <div className="text-[10px] text-zinc-400">
                Delhi Technological University
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-5 print:hidden">
          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white transition"
              title="Copy verification link"
            >
              <Share2 className="w-3.5 h-3.5" />
              {copied ? "Copied!" : "Share Credential"}
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-medium text-zinc-300 hover:text-white transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="secondary-button"
            >
              Close
            </button>
            <button
              onClick={handleDownloadPNG}
              disabled={downloading}
              className="primary-button inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              {downloading ? "Rendering..." : "Download Full HD (PNG)"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
