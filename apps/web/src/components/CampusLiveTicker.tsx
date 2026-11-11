import { useState, useEffect } from "react";
import { Radio, Zap, Trophy, TrendingUp, Gamepad2, ArrowRight } from "lucide-react";

interface CampusLiveTickerProps {
  onNavigate?: (page: string) => void;
}

const DEFAULT_TICKER_ITEMS = [
  {
    id: "item-1",
    tag: "PLATFORM LAUNCH",
    text: "ONYX DTU live operations active · Official esports tournament platform for Delhi Technological University",
    icon: Trophy,
    page: "Tournaments",
    badgeColor: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  },
  {
    id: "item-2",
    tag: "CAMPUS ARENA",
    text: "Academic Block 4 Esports Lab & LAN Gaming Stations operational",
    icon: Gamepad2,
    page: "Gaming stations",
    badgeColor: "bg-blue-500/20 text-blue-300 border-blue-500/40",
  },
  {
    id: "item-3",
    tag: "CAMPUS POWER RANKINGS",
    text: "Dynamic Elo rating engine online · Verified leaderboard calibrated for active titles",
    icon: Zap,
    page: "Leaderboard",
    badgeColor: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  },
  {
    id: "item-4",
    tag: "AI MATCH VERIFICATION",
    text: "Gemma AI automated scoreboard and match proof analysis desk ready",
    icon: TrendingUp,
    page: "AI Match Analyzer",
    badgeColor: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  },
  {
    id: "item-5",
    tag: "PRODUCTION DESK",
    text: "Live broadcast studio & OBS clean-feed overlay feeds ready for stream cast",
    icon: Radio,
    page: "Broadcast Studio",
    badgeColor: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  },
];

export function CampusLiveTicker({ onNavigate }: CampusLiveTickerProps) {
  const [items, setItems] = useState(DEFAULT_TICKER_ITEMS);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isDismissed, setIsDismissed] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("onyx_ticker_dismissed") === "true";
    }
    return false;
  });

  // Cycle items smoothly every 5 seconds
  useEffect(() => {
    if (isDismissed) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % items.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [items.length, isDismissed]);

  // Listen for live verified matches to push into ticker in real-time
  useEffect(() => {
    const handleLeaderboardUpdate = (e: Event) => {
      const custom = e as CustomEvent<Record<string, any>>;
      if (custom.detail) {
        const entries = Object.values(custom.detail);
        if (entries.length > 0) {
          const latest = entries[entries.length - 1];
          const newItem = {
            id: `live-${Date.now()}`,
            tag: "LIVE VERIFIED",
            text: `${latest.displayName} updated campus rating to ${latest.rating} ELO in ${(latest.game || "match").toUpperCase()}!`,
            icon: TrendingUp,
            page: "Leaderboard",
            badgeColor: "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border-[var(--onyx-success-border)]",
          };
          setItems((prev) => [newItem, ...prev.slice(0, 7)]);
          setActiveIdx(0);
          setIsDismissed(false);
        }
      }
    };

    window.addEventListener("onyx_leaderboard_updated", handleLeaderboardUpdate);
    return () => window.removeEventListener("onyx_leaderboard_updated", handleLeaderboardUpdate);
  }, []);

  if (isDismissed) return null;

  const current = items[activeIdx] || items[0];
  const Icon = current.icon;

  return (
    <div className="onyx-announcements-bar w-full bg-[var(--onyx-bg-surface)] border-b border-[var(--onyx-border)] px-4 py-1.5 flex items-center justify-between gap-3 overflow-hidden text-xs">
      {/* Live Label Badge */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="w-2 h-2 rounded-full bg-[var(--onyx-accent)] inline-block animate-pulse" />
        <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-[var(--onyx-text-secondary)] hidden sm:inline">
          CAMPUS PULSE
        </span>
      </div>

      {/* Cycling Feed Item */}
      <div
        onClick={() => onNavigate && onNavigate(current.page)}
        className="flex-1 flex items-center gap-2.5 truncate cursor-pointer group transition"
      >
        <span
          className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border uppercase shrink-0 ${current.badgeColor}`}
        >
          {current.tag}
        </span>

        <span className="text-[var(--onyx-text-primary)] truncate group-hover:text-[var(--onyx-accent)] transition font-medium flex items-center gap-1.5 text-xs">
          <Icon className="w-3.5 h-3.5 text-[var(--onyx-text-tertiary)] group-hover:text-[var(--onyx-accent)] shrink-0" />
          <span className="truncate">{current.text}</span>
        </span>
      </div>

      {/* Quick Jump & Dismiss Actions */}
      <div className="flex items-center gap-2 shrink-0 text-[var(--onyx-text-tertiary)]">
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate(current.page)}
            className="text-[10px] font-semibold text-[var(--onyx-accent)] hover:underline transition flex items-center gap-1 cursor-pointer bg-transparent border-none p-0"
          >
            <span className="hidden md:inline">Open</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
}
