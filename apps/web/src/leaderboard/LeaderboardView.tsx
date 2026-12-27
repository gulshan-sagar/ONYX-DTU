import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSlidingPill } from "../hooks/useSlidingPill";
import {
  Trophy,
  Flame,
  Award,
  Swords,
  Search,
  RefreshCw,
  User,
  Users,
  FileCheck,
  Crown,
  Medal,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { CertificateModal } from "../certificates/CertificateModal";
import { resolveAvatarSrc } from "../profile/avatarPresets";
import { openPlayerProfile } from "../profile/playerProfileStore";

interface PlayerRank {
  key: string;
  entityType: "player" | "team";
  userId?: string;
  teamId?: string;
  displayName: string;
  gamerTag: string | null;
  avatarUrl: string | null;
  rating: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  streak: string;
}

interface LeaderboardViewProps {
  organisationId: string;
  apiUrl: string;
}

const GAME_FILTERS = [
  { id: "all", label: "Overall Standings", icon: null },
  { id: "fc26", label: "EA SPORTS FC 26", emoji: "⚽" },
  { id: "tekken7", label: "Tekken 7 / 8", emoji: "🥊" },
  { id: "valorant", label: "Valorant", emoji: "🎯" },
  { id: "mortal_kombat1", label: "Mortal Kombat 1", emoji: "🐉" },
  { id: "cs2", label: "Counter-Strike 2", emoji: "💣" },
  { id: "bgmi", label: "BGMI", emoji: "🪂" },
  { id: "f1_25", label: "F1 25 Sim", emoji: "🏎️" },
  { id: "r6", label: "Rainbow Six Siege", emoji: "🛡️" },
];

export function LeaderboardView({ organisationId, apiUrl }: LeaderboardViewProps) {
  const [game, setGame] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<"all" | "player" | "team">("all");
  const { containerRef: gameTrackRef, pillStyle: gamePillStyle, animate: gamePillAnimate } =
    useSlidingPill(game);
  const { containerRef: entityTrackRef, pillStyle: entityPillStyle, animate: entityPillAnimate } =
    useSlidingPill(entityFilter);
  const [leaderboard, setLeaderboard] = useState<PlayerRank[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [h2hModalOpen, setH2hModalOpen] = useState(false);
  const [playerA, setPlayerA] = useState<string>("");
  const [playerB, setPlayerB] = useState<string>("");
  const [certPlayer, setCertPlayer] = useState<{
    name: string;
    tag?: string | null;
    placement: "1st Place · Champion" | "2nd Place · Runner-Up" | "3rd Place · Bronze" | "Top 8 Finalist" | "Official Competitor";
    game: string;
    gameTitle: string;
    rating: number;
  } | null>(null);

  const handleSelectGame = (newGame: string) => {
    soundFX.playClick();
    setGame(newGame);
  };

  const loadLeaderboard = async () => {
    try {
      setLoading(true);
      let list: PlayerRank[] = [];

      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/leaderboard?game=${encodeURIComponent(game)}`,
        { credentials: "include" },
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.leaderboard)) {
          list = data.leaderboard;
        }
      }

      // Sort real verified leaderboard entries by rating
      list.sort((a, b) => b.rating - a.rating);
      setLeaderboard(list);
      if (list.length >= 2) {
        setPlayerA(list[0].key);
        setPlayerB(list[1].key);
      } else {
        setPlayerA("");
        setPlayerB("");
      }
    } catch {
      setLeaderboard([]);
      setPlayerA("");
      setPlayerB("");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
    const handleUpdate = () => loadLeaderboard();
    window.addEventListener("onyx_leaderboard_updated", handleUpdate);
    window.addEventListener("onyx_profile_updated", handleUpdate);
    return () => {
      window.removeEventListener("onyx_leaderboard_updated", handleUpdate);
      window.removeEventListener("onyx_profile_updated", handleUpdate);
    };
  }, [organisationId, game]);

  const filtered = leaderboard.filter((p) => {
    if (entityFilter !== "all" && p.entityType !== entityFilter) return false;
    const q = searchQuery.toLowerCase();
    return (
      p.displayName.toLowerCase().includes(q) ||
      (p.gamerTag && p.gamerTag.toLowerCase().includes(q))
    );
  });

  const top1 = leaderboard[0];
  const top2 = leaderboard[1];
  const top3 = leaderboard[2];

  const pAData = leaderboard.find((p) => p.key === playerA);
  const pBData = leaderboard.find((p) => p.key === playerB);

  return (
    <div className="onyx-page-transition space-y-6">
      {/* 1. Header Card */}
      <div className="onyx-card !p-6 sm:!p-7 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--onyx-highlight-bg)] border border-[var(--onyx-highlight)]/30 text-[var(--onyx-highlight)] font-mono text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5 shadow-xs">
                <Trophy className="w-3.5 h-3.5 text-[var(--onyx-highlight)]" />
                Power Rankings & Elo
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] text-xs font-mono font-medium text-[var(--onyx-text-secondary)]">
                Elo Engine v2.0
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--onyx-text-primary)]">
              Campus Power Rankings & Elo<span>.</span>
            </h1>

            <p className="text-xs text-[var(--onyx-text-secondary)] max-w-2xl leading-relaxed">
              Global collegiate player and squad ratings updated dynamically after every verified match. Standings dictate tournament seeding and invitation eligibility.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              onClick={() => setH2hModalOpen(true)}
              disabled={leaderboard.length < 2}
              className="onyx-btn-secondary text-xs"
            >
              <Swords className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
              Head-to-Head Compare
            </button>
            <button
              onClick={loadLeaderboard}
              disabled={loading}
              className="onyx-icon-btn"
              title="Refresh Leaderboard"
            >
              <RefreshCw className={`w-4 h-4 text-[var(--onyx-text-secondary)] ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Filter Pills, Solo vs Squads & Search */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between flex-wrap gap-2.5">
          {/* Game Title Filter Chips with Smooth Sliding Recessed Liquid Glass Pill */}
          <div
            ref={gameTrackRef}
            className="onyx-tabs !gap-1 max-w-full"
          >
            <div
              aria-hidden="true"
              className={`onyx-nav-sliding-pill ${gamePillAnimate ? "animate" : ""}`}
              style={gamePillStyle}
            />
            {GAME_FILTERS.map((item) => {
              const isActive = game === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-pill-active={isActive ? "true" : "false"}
                  onClick={() => handleSelectGame(item.id)}
                  className="relative z-[1] px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 border border-transparent bg-transparent cursor-pointer"
                  style={{
                    color: isActive ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
                    textShadow: isActive ? "0 1px 8px color-mix(in srgb, var(--onyx-accent) 28%, transparent)" : "none",
                  }}
                >
                  {item.emoji && <span className="text-xs">{item.emoji}</span>}
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Solo vs Squad Standings Filter with Smooth Sliding Recessed Liquid Glass Pill */}
          <div
            ref={entityTrackRef}
            className="onyx-tabs !gap-1 text-xs"
          >
            <div
              aria-hidden="true"
              className={`onyx-nav-sliding-pill ${entityPillAnimate ? "animate" : ""}`}
              style={entityPillStyle}
            />
            <button
              type="button"
              data-pill-active={entityFilter === "all" ? "true" : "false"}
              onClick={() => setEntityFilter("all")}
              className="relative z-[1] px-3.5 py-1.5 rounded-full font-semibold transition-colors border border-transparent bg-transparent cursor-pointer"
              style={{
                color: entityFilter === "all" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
              }}
            >
              All Standings
            </button>
            <button
              type="button"
              data-pill-active={entityFilter === "player" ? "true" : "false"}
              onClick={() => setEntityFilter("player")}
              className="relative z-[1] px-3.5 py-1.5 rounded-full font-semibold transition-colors flex items-center gap-1.5 border border-transparent bg-transparent cursor-pointer"
              style={{
                color: entityFilter === "player" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
              }}
            >
              <User className="w-3.5 h-3.5 text-[var(--onyx-accent)]" /> Solo
            </button>
            <button
              type="button"
              data-pill-active={entityFilter === "team" ? "true" : "false"}
              onClick={() => setEntityFilter("team")}
              className="relative z-[1] px-3.5 py-1.5 rounded-full font-semibold transition-colors flex items-center gap-1.5 border border-transparent bg-transparent cursor-pointer"
              style={{
                color: entityFilter === "team" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
              }}
            >
              <Users className="w-3.5 h-3.5 text-[var(--onyx-accent)]" /> Squads
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-[var(--onyx-text-muted)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none z-[1]" />
          <input
            type="text"
            placeholder="Search competitor, team tag, or username..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="onyx-input !rounded-full !pl-11 !h-10 text-xs w-full"
          />
        </div>
      </div>

      {/* 3. Podium Spatial Cards (Top 3) */}
      {leaderboard.length > 0 && !searchQuery && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 items-stretch">
          {/* Silver #2 */}
          {top2 ? (
            <div
              className="onyx-card !p-5 relative overflow-hidden flex flex-col justify-between order-2 md:order-1 transition-all"
              style={{
                borderColor: "rgba(148, 163, 184, 0.30)",
                boxShadow:
                  "inset 0 2px 6px rgba(0, 0, 0, 0.22), inset 0 -2px 10px rgba(148, 163, 184, 0.16)",
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] border border-[var(--onyx-border-strong)] font-mono">
                    <Medal className="w-3 h-3 text-slate-400" />
                    Rank #2 · Silver
                  </span>
                  <span className="text-xs font-bold text-[var(--onyx-text-secondary)] font-mono">
                    {top2.rating} <span className="text-[10px] text-[var(--onyx-text-muted)] font-normal">ELO</span>
                  </span>
                </div>

                <div
                  onClick={() => openPlayerProfile(top2)}
                  className="flex items-center gap-3 cursor-pointer group/player transition hover:opacity-95"
                  title={`View ${top2.displayName}'s Public Esports Profile`}
                >
                  <div className="w-11 h-11 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-strong)] group-hover/player:border-[var(--onyx-accent)] flex items-center justify-center font-bold text-xs text-[var(--onyx-text-secondary)] uppercase shrink-0 overflow-hidden shadow-xs transition">
                    {top2.avatarUrl ? (
                      <img src={resolveAvatarSrc(top2.avatarUrl) || undefined} alt="" className="w-full h-full object-cover" />
                    ) : (
                      top2.displayName.slice(0, 2)
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-base text-[var(--onyx-text-primary)] group-hover/player:text-[var(--onyx-accent)] transition truncate leading-snug">
                      {top2.displayName}
                    </h3>
                    <span className="text-[11px] text-[var(--onyx-text-tertiary)] font-mono block truncate">
                      {top2.gamerTag ? `@${top2.gamerTag}` : "Verified Player"} • <span className="text-[var(--onyx-accent)] text-[10px]">View Profile ↗</span>
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="mt-4 pt-3 border-t border-[var(--onyx-border-subtle)] flex items-center justify-between text-[11px] text-[var(--onyx-text-secondary)]">
                  <span>Record: <strong className="text-[var(--onyx-text-primary)] font-mono">{top2.wins}W - {top2.losses}L</strong></span>
                  <span className="font-semibold text-[var(--onyx-text-primary)] font-mono">{top2.winRate}% Winrate</span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[var(--onyx-border-subtle)] flex items-center justify-between">
                  <span className="text-[10px] text-[var(--onyx-text-muted)] font-medium">DTU Silver Finalist</span>
                  <button
                    onClick={() => {
                      soundFX.playCertificate();
                      setCertPlayer({
                        name: top2.displayName,
                        tag: top2.gamerTag,
                        placement: "2nd Place · Runner-Up",
                        game: game === "all" ? "tekken7" : game,
                        gameTitle: game === "all" ? "Collegiate Power Rankings" : game.toUpperCase(),
                        rating: top2.rating,
                      });
                    }}
                    className="onyx-btn-secondary !py-1 !px-2.5 !text-[10px]"
                  >
                    <Award className="w-3 h-3 text-[var(--onyx-text-secondary)]" />
                    Certificate
                  </button>
                </div>
              </div>
            </div>
          ) : <div />}

          {/* Gold #1 */}
          {top1 && (
            <div
              className="onyx-card !p-5 sm:!p-6 relative overflow-hidden order-1 md:order-2 flex flex-col justify-between transition-all"
              style={{
                borderColor: "color-mix(in srgb, var(--onyx-highlight) 58%, transparent)",
                boxShadow:
                  "inset 0 2px 6px rgba(0, 0, 0, 0.24), inset 0 -2px 14px color-mix(in srgb, var(--onyx-highlight) 28%, transparent), 0 0 22px color-mix(in srgb, var(--onyx-highlight) 18%, transparent)",
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider font-mono border"
                    style={{
                      background: "color-mix(in srgb, var(--onyx-highlight) 20%, transparent)",
                      borderColor: "color-mix(in srgb, var(--onyx-highlight) 48%, transparent)",
                      color: "var(--onyx-highlight)",
                    }}
                  >
                    <Crown className="w-3.5 h-3.5" />
                    Campus #1 · Gold
                  </span>
                  <span className="text-sm font-black text-[var(--onyx-highlight)] font-mono tracking-tight">
                    {top1.rating} <span className="text-[10px] text-[var(--onyx-text-secondary)] font-semibold">ELO</span>
                  </span>
                </div>

                <div
                  onClick={() => openPlayerProfile(top1)}
                  className="flex items-center gap-3.5 my-2.5 cursor-pointer group/player transition hover:opacity-95"
                  title={`View ${top1.displayName}'s Public Esports Profile`}
                >
                  <div className="w-13 h-13 rounded-xl bg-[var(--onyx-highlight-bg)] border-2 border-[var(--onyx-highlight)]/70 group-hover/player:border-[var(--onyx-highlight)] flex items-center justify-center font-black text-sm text-[var(--onyx-highlight)] uppercase shrink-0 overflow-hidden shadow-sm transition">
                    {top1.avatarUrl ? (
                      <img src={resolveAvatarSrc(top1.avatarUrl) || undefined} alt="" className="w-full h-full object-cover" />
                    ) : (
                      top1.displayName.slice(0, 2)
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-black text-lg text-[var(--onyx-text-primary)] leading-tight group-hover/player:text-[var(--onyx-highlight)] transition truncate">
                      {top1.displayName}
                    </h3>
                    <span className="text-xs text-[var(--onyx-highlight)] font-mono font-semibold block truncate mt-0.5">
                      {top1.gamerTag ? `@${top1.gamerTag}` : "Grand Champion"} • <span className="text-[10px] text-[var(--onyx-accent)]">View Profile ↗</span>
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="mt-4 pt-3 border-t border-[var(--onyx-highlight)]/25 flex items-center justify-between text-xs text-[var(--onyx-text-secondary)]">
                  <span>Record: <strong className="text-[var(--onyx-text-primary)] font-mono">{top1.wins}W - {top1.losses}L</strong></span>
                  <span className="flex items-center gap-1 font-bold text-[var(--onyx-success)]">
                    <Flame className="w-3.5 h-3.5" />
                    {top1.streak} Streak
                  </span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[var(--onyx-highlight)]/25 flex items-center justify-between">
                  <span className="text-[10px] text-[var(--onyx-highlight)] font-medium">Official DTU Champion</span>
                  <button
                    onClick={() => {
                      soundFX.playCertificate();
                      setCertPlayer({
                        name: top1.displayName,
                        tag: top1.gamerTag,
                        placement: "1st Place · Champion",
                        game: game === "all" ? "tekken7" : game,
                        gameTitle: game === "all" ? "Collegiate Power Rankings" : game.toUpperCase(),
                        rating: top1.rating,
                      });
                    }}
                    className="onyx-btn-secondary !py-1 !px-3 !text-[11px]"
                    style={{
                      borderColor: "color-mix(in srgb, var(--onyx-highlight) 52%, transparent)",
                      color: "var(--onyx-highlight)",
                    }}
                  >
                    <Award className="w-3.5 h-3.5" />
                    Certificate
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Bronze #3 */}
          {top3 ? (
            <div
              className="onyx-card !p-5 relative overflow-hidden flex flex-col justify-between order-3 transition-all"
              style={{
                borderColor: "rgba(205, 127, 50, 0.36)",
                boxShadow:
                  "inset 0 2px 6px rgba(0, 0, 0, 0.22), inset 0 -2px 10px rgba(205, 127, 50, 0.18)",
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[rgba(205,127,50,0.12)] text-[#D49B6A] border border-[rgba(205,127,50,0.3)] font-mono">
                    <Medal className="w-3 h-3 text-[#D49B6A]" />
                    Rank #3 · Bronze
                  </span>
                  <span className="text-xs font-bold text-[#D49B6A] font-mono">
                    {top3.rating} <span className="text-[10px] text-[var(--onyx-text-muted)] font-normal">ELO</span>
                  </span>
                </div>

                <div
                  onClick={() => openPlayerProfile(top3)}
                  className="flex items-center gap-3 cursor-pointer group/player transition hover:opacity-95"
                  title={`View ${top3.displayName}'s Public Esports Profile`}
                >
                  <div className="w-11 h-11 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[rgba(205,127,50,0.35)] group-hover/player:border-[#D49B6A] flex items-center justify-center font-bold text-xs text-[#D49B6A] uppercase shrink-0 overflow-hidden shadow-xs transition">
                    {top3.avatarUrl ? (
                      <img src={resolveAvatarSrc(top3.avatarUrl) || undefined} alt="" className="w-full h-full object-cover" />
                    ) : (
                      top3.displayName.slice(0, 2)
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-base text-[var(--onyx-text-primary)] group-hover/player:text-[#D49B6A] transition truncate leading-snug">
                      {top3.displayName}
                    </h3>
                    <span className="text-[11px] text-[var(--onyx-text-tertiary)] font-mono block truncate">
                      {top3.gamerTag ? `@${top3.gamerTag}` : "Verified Player"} • <span className="text-[var(--onyx-accent)] text-[10px]">View Profile ↗</span>
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <div className="mt-4 pt-3 border-t border-[var(--onyx-border-subtle)] flex items-center justify-between text-[11px] text-[var(--onyx-text-secondary)]">
                  <span>Record: <strong className="text-[var(--onyx-text-primary)] font-mono">{top3.wins}W - {top3.losses}L</strong></span>
                  <span className="font-semibold text-[var(--onyx-text-primary)] font-mono">{top3.winRate}% Winrate</span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[var(--onyx-border-subtle)] flex items-center justify-between">
                  <span className="text-[10px] text-[#D49B6A] font-medium">DTU Bronze Medalist</span>
                  <button
                    onClick={() => {
                      soundFX.playCertificate();
                      setCertPlayer({
                        name: top3.displayName,
                        tag: top3.gamerTag,
                        placement: "3rd Place · Bronze",
                        game: game === "all" ? "tekken7" : game,
                        gameTitle: game === "all" ? "Collegiate Power Rankings" : game.toUpperCase(),
                        rating: top3.rating,
                      });
                    }}
                    className="onyx-btn-secondary !py-1 !px-2.5 !text-[10px]"
                  >
                    <Award className="w-3 h-3 text-[#D49B6A]" />
                    Certificate
                  </button>
                </div>
              </div>
            </div>
          ) : <div />}
        </div>
      )}

      {/* 4. Main Leaderboard Table */}
      <div className="onyx-card !p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)]/30 text-[10px] text-[var(--onyx-text-muted)] uppercase tracking-wider font-semibold font-mono">
                <th className="py-3 px-4">Rank</th>
                <th className="py-3 px-4">Competitor</th>
                <th className="py-3 px-4 text-right">Rating (ELO)</th>
                <th className="py-3 px-4 text-center">Matches</th>
                <th className="py-3 px-4 text-center">W - L - D</th>
                <th className="py-3 px-4 text-center">Win Rate</th>
                <th className="py-3 px-4 text-right">Streak</th>
                <th className="py-3 px-4 text-right">Certificate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--onyx-border-subtle)]">
              {filtered.map((player, idx) => {
                const rank = idx + 1;
                return (
                  <tr key={player.key} className="hover:bg-[var(--onyx-bg-hover)] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold">
                      {rank === 1 ? (
                        <span className="inline-flex items-center gap-1 text-[var(--onyx-highlight)]">
                          <Crown className="w-3.5 h-3.5" /> 1
                        </span>
                      ) : rank === 2 ? (
                        <span className="inline-flex items-center gap-1 text-[var(--onyx-text-secondary)]">
                          <Medal className="w-3.5 h-3.5 text-slate-400" /> 2
                        </span>
                      ) : rank === 3 ? (
                        <span className="inline-flex items-center gap-1 text-[#D49B6A]">
                          <Medal className="w-3.5 h-3.5 text-[#D49B6A]" /> 3
                        </span>
                      ) : (
                        <span className="text-[var(--onyx-text-muted)]">#{rank}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => openPlayerProfile(player)}
                        className="flex items-center gap-3 text-left group/row cursor-pointer transition hover:opacity-90 w-full"
                        title={`View ${player.displayName}'s player passport & stats`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-[var(--onyx-bg-elevated)] flex items-center justify-center font-bold text-xs text-[var(--onyx-accent)] uppercase shrink-0 overflow-hidden border border-[var(--onyx-border)] group-hover/row:border-[var(--onyx-accent)] transition shadow-xs">
                          {player.avatarUrl ? (
                            <img
                              src={resolveAvatarSrc(player.avatarUrl) || undefined}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            player.displayName.slice(0, 2)
                          )}
                        </div>
                        <div className="min-w-0">
                          <strong className="text-[var(--onyx-text-primary)] block text-xs leading-snug group-hover/row:text-[var(--onyx-accent)] transition truncate">
                            {player.displayName}
                          </strong>
                          <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono block">
                            {player.gamerTag ? `@${player.gamerTag}` : player.entityType === "team" ? "Team Squad" : "Verified Player"}
                          </span>
                        </div>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-sm text-[var(--onyx-highlight)]">
                      {player.rating}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-[var(--onyx-text-secondary)]">
                      {player.matchesPlayed}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-xs">
                      <span className="text-[var(--onyx-success)] font-semibold">{player.wins}W</span>
                      <span className="text-[var(--onyx-text-muted)] mx-1">-</span>
                      <span className="text-[var(--onyx-error)] font-semibold">{player.losses}L</span>
                      {player.draws > 0 && (
                        <>
                          <span className="text-[var(--onyx-text-muted)] mx-1">-</span>
                          <span className="text-[var(--onyx-text-tertiary)] font-semibold">{player.draws}D</span>
                        </>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center font-semibold text-[var(--onyx-text-primary)] font-mono">
                      {player.winRate}%
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                          player.streak.includes("W")
                            ? "bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
                            : player.streak.includes("L")
                            ? "bg-[var(--onyx-error-bg)] border border-[var(--onyx-error-border)] text-[var(--onyx-error)]"
                            : "bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] text-[var(--onyx-text-muted)]"
                        }`}
                      >
                        {player.streak}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => {
                          soundFX.playCertificate();
                          setCertPlayer({
                            name: player.displayName,
                            tag: player.gamerTag,
                            placement:
                              rank === 1
                                ? "1st Place · Champion"
                                : rank === 2
                                ? "2nd Place · Runner-Up"
                                : rank === 3
                                ? "3rd Place · Bronze"
                                : rank <= 8
                                ? "Top 8 Finalist"
                                : "Official Competitor",
                            game: game === "all" ? "tekken7" : game,
                            gameTitle: game === "all" ? "Collegiate Power Rankings" : game.toUpperCase(),
                            rating: player.rating,
                          });
                        }}
                        className="onyx-btn-ghost !py-1 !px-2 !text-[10px] hover:text-[var(--onyx-accent)]"
                        title="Generate DTU Certificate of Achievement"
                      >
                        <FileCheck className="w-3.5 h-3.5 text-[var(--onyx-highlight)]" />
                        Cert
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && !loading && (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto text-[var(--onyx-text-tertiary)]">
                      <Trophy className="w-8 h-8 opacity-30 text-[var(--onyx-accent)]" />
                      <p className="text-xs font-medium text-[var(--onyx-text-secondary)]">No verified matches recorded yet</p>
                      <p className="text-[11px] text-[var(--onyx-text-muted)]">Complete competitive campus matches to generate live Elo power rankings.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Head-to-Head Modal (portaled to body for full-viewport liquid glass blur) */}
      {h2hModalOpen &&
        createPortal(
          <div
            className="onyx-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{
              background: "rgba(5, 7, 12, 0.56)",
              backdropFilter: "blur(32px) saturate(160%)",
              WebkitBackdropFilter: "blur(32px) saturate(160%)",
            }}
            onClick={(e) => e.target === e.currentTarget && setH2hModalOpen(false)}
          >
            <div className="onyx-modal onyx-modal-panel w-full max-w-xl space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
                <h2 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                  <Swords className="w-4 h-4 text-[var(--onyx-accent)]" />
                  Head-to-Head Rivalry Comparison
                </h2>
                <button
                  type="button"
                  onClick={() => setH2hModalOpen(false)}
                  className="onyx-icon-btn w-8 h-8 min-w-[32px] min-h-[32px] text-xs"
                  aria-label="Close comparison"
                >
                  ✕
                </button>
              </div>

              {/* Competitor Selectors */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-semibold text-[var(--onyx-text-secondary)] block mb-1.5">
                    Competitor A
                  </label>
                  <select
                    value={playerA}
                    onChange={(e) => setPlayerA(e.target.value)}
                    className="onyx-input text-xs"
                  >
                    {leaderboard.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.displayName} ({p.rating} ELO)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[var(--onyx-text-secondary)] block mb-1.5">
                    Competitor B
                  </label>
                  <select
                    value={playerB}
                    onChange={(e) => setPlayerB(e.target.value)}
                    className="onyx-input text-xs"
                  >
                    {leaderboard.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.displayName} ({p.rating} ELO)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Rivalry Comparison Grid */}
              {pAData && pBData && (
                <div
                  className="p-5 rounded-2xl border space-y-4"
                  style={{
                    background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                    borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                    boxShadow: "inset 0 1.5px 4px rgba(0, 0, 0, 0.16)",
                  }}
                >
                  <div className="flex items-center justify-between text-center">
                    <div className="flex-1">
                      <strong className="text-sm text-[var(--onyx-text-primary)] block truncate">{pAData.displayName}</strong>
                      <span className="text-xs text-[var(--onyx-highlight)] font-mono font-bold">{pAData.rating} ELO</span>
                    </div>
                    <div className="px-3 py-1 rounded-full bg-[var(--onyx-accent-bg)] border border-[var(--onyx-border)] text-[10px] font-black text-[var(--onyx-accent-text)]">
                      VS
                    </div>
                    <div className="flex-1">
                      <strong className="text-sm text-[var(--onyx-text-primary)] block truncate">{pBData.displayName}</strong>
                      <span className="text-xs text-[var(--onyx-highlight)] font-mono font-bold">{pBData.rating} ELO</span>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1.5 border-b border-[var(--onyx-border-subtle)]">
                      <span className="text-[var(--onyx-text-primary)] font-bold font-mono">{pAData.winRate}%</span>
                      <span className="text-[10px] text-[var(--onyx-text-tertiary)] uppercase tracking-wider font-semibold">Win Rate</span>
                      <span className="text-[var(--onyx-text-primary)] font-bold font-mono">{pBData.winRate}%</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[var(--onyx-border-subtle)]">
                      <span className="text-[var(--onyx-success)] font-bold font-mono">{pAData.wins} Wins</span>
                      <span className="text-[10px] text-[var(--onyx-text-tertiary)] uppercase tracking-wider font-semibold">Total Victories</span>
                      <span className="text-[var(--onyx-success)] font-bold font-mono">{pBData.wins} Wins</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-[var(--onyx-border-subtle)]">
                      <span className="text-[var(--onyx-text-secondary)] font-mono">{pAData.streak}</span>
                      <span className="text-[10px] text-[var(--onyx-text-tertiary)] uppercase tracking-wider font-semibold">Current Streak</span>
                      <span className="text-[var(--onyx-text-secondary)] font-mono">{pBData.streak}</span>
                    </div>
                  </div>

                  <div
                    className="p-3 rounded-xl border text-center text-xs text-[var(--onyx-text-secondary)]"
                    style={{
                      background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                      borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                    }}
                  >
                    {pAData.rating > pBData.rating ? (
                      <span>
                        <strong className="text-[var(--onyx-text-primary)]">{pAData.displayName}</strong> holds an Elo rating advantage (+{pAData.rating - pBData.rating} MMR).
                      </span>
                    ) : pBData.rating > pAData.rating ? (
                      <span>
                        <strong className="text-[var(--onyx-text-primary)]">{pBData.displayName}</strong> holds an Elo rating advantage (+{pBData.rating - pAData.rating} MMR).
                      </span>
                    ) : (
                      <span>Both competitors are equally rated at {pAData.rating} Elo.</span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setH2hModalOpen(false)}
                  className="onyx-btn-secondary text-xs"
                >
                  Close Comparison
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* 6. Official DTU Certificate Modal */}
      {certPlayer && (
        <CertificateModal
          isOpen={!!certPlayer}
          onClose={() => setCertPlayer(null)}
          data={{
            recipientName: certPlayer.name,
            gamerTag: certPlayer.tag,
            tournamentName: "DTU Campus Esports Power Rankings",
            game: certPlayer.game,
            gameTitle: certPlayer.gameTitle,
            placement: certPlayer.placement,
            date: new Date().toLocaleDateString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            }),
            certificateId: `DTU-RANK-${Math.abs(certPlayer.rating * 7919).toString(36).toUpperCase()}`,
          }}
        />
      )}
    </div>
  );
}
