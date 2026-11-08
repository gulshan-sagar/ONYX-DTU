import React from "react";
import { Gamepad2, ArrowLeft, Trophy, Award, Home, Phone, Mail } from "lucide-react";

interface NotFoundViewProps {
  onGoHome: () => void;
  onNavigateToTournaments?: () => void;
  onNavigateToLeaderboard?: () => void;
}

export function NotFoundView({ onGoHome, onNavigateToTournaments, onNavigateToLeaderboard }: NotFoundViewProps) {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-300">
      <div className="relative mb-6">
        <div className="w-24 h-24 rounded-3xl border border-rose-500/30 bg-gradient-to-br from-rose-950/60 to-zinc-950 flex items-center justify-center text-rose-500 shadow-2xl shadow-rose-950/50">
          <Gamepad2 className="w-12 h-12 animate-pulse" />
        </div>
        <span className="absolute -bottom-2 -right-2 px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-mono font-bold text-xs shadow-md">
          404
        </span>
      </div>

      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] uppercase font-mono font-bold text-rose-400 mb-3 tracking-widest">
        ARENA ROUTE NOT FOUND
      </div>

      <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-2">
        Round Lost · Page Not Found
      </h1>

      <p className="text-sm text-zinc-400 max-w-md mx-auto leading-relaxed mb-8">
        You've wandered beyond the active ONYX DTU tournament perimeter. The match lobby, bracket, or view you're looking for does not exist or has concluded.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3 mb-10">
        <button
          onClick={onGoHome}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-500 text-white shadow-xl shadow-rose-950/40 transition active:scale-[0.98]"
        >
          <Home className="w-4 h-4" />
          Back to Overview
        </button>

        {onNavigateToTournaments && (
          <button
            onClick={onNavigateToTournaments}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 transition"
          >
            <Trophy className="w-4 h-4 text-amber-500" />
            Active Tournaments
          </button>
        )}

        {onNavigateToLeaderboard && (
          <button
            onClick={onNavigateToLeaderboard}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 transition"
          >
            <Award className="w-4 h-4 text-purple-400" />
            Campus Leaderboard
          </button>
        )}
      </div>

      {/* Support details with clickable phone and email */}
      <div className="p-4 rounded-xl border border-zinc-800/80 bg-zinc-900/40 max-w-sm w-full text-xs text-zinc-400 space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">
          NEED ASSISTANCE?
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <Phone className="w-3.5 h-3.5 text-emerald-400" /> DTU Sports Complex:
          </span>
          <a
            href="tel:+911127871018"
            className="text-rose-400 hover:underline font-mono"
            title="Call DTU Sports Directorate"
          >
            +91 11 2787 1018
          </a>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <Mail className="w-3.5 h-3.5 text-rose-400" /> Esports Helpdesk:
          </span>
          <a
            href="mailto:onyxplatforms.gg@gmail.com"
            className="text-rose-400 hover:underline"
            title="Email ONYX Official Helpdesk"
          >
            onyxplatforms.gg@gmail.com
          </a>
        </div>
      </div>
    </div>
  );
}
