import { useEffect, useState } from "react";
import {
  Trophy,
  Flame,
  Award,
  Swords,
  Search,
  RefreshCw,
  Gamepad2,
  TrendingUp,
  User,
  Users,
  ChevronRight,
  Sparkles,
  FileCheck,
  Crown,
  Medal,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { useTheme } from "../theme/ThemeContext";
import { CertificateModal, type CertificateData } from "../certificates/CertificateModal";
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

const OVERALL_CAMPUS_ROSTER: PlayerRank[] = [
  {
    key: "all_sagar",
    entityType: "player",
    displayName: "Gulshan Sagar",
    gamerTag: "onyx_esports_lead",
    avatarUrl: "avatar:cyber-ninja",
    rating: 1485,
    matchesPlayed: 52,
    wins: 46,
    losses: 6,
    draws: 0,
    winRate: 88,
    streak: "8W",
  },
  {
    key: "all_team_phx",
    entityType: "team",
    displayName: "DTU Phoenix [PHX]",
    gamerTag: "campus_flagship",
    avatarUrl: "avatar:cyber-ninja",
    rating: 1440,
    matchesPlayed: 44,
    wins: 36,
    losses: 8,
    draws: 0,
    winRate: 82,
    streak: "5W",
  },
  {
    key: "all_priyansh",
    entityType: "player",
    displayName: "Priyansh Malhotra",
    gamerTag: "mecheng_allrounder",
    avatarUrl: "avatar:mecha-striker",
    rating: 1405,
    matchesPlayed: 42,
    wins: 33,
    losses: 9,
    draws: 0,
    winRate: 79,
    streak: "3W",
  },
  {
    key: "all_team_vip",
    entityType: "team",
    displayName: "DCE Vipers [VIP]",
    gamerTag: "sagar_lead",
    avatarUrl: "avatar:crimson-ronin",
    rating: 1375,
    matchesPlayed: 38,
    wins: 29,
    losses: 9,
    draws: 0,
    winRate: 76,
    streak: "3W",
  },
  {
    key: "all_aryan",
    entityType: "player",
    displayName: "Aryan Sharma",
    gamerTag: "dtu_operations_lead",
    avatarUrl: "avatar:crimson-ronin",
    rating: 1360,
    matchesPlayed: 36,
    wins: 27,
    losses: 9,
    draws: 0,
    winRate: 75,
    streak: "2W",
  },
  {
    key: "all_team_mch",
    entityType: "team",
    displayName: "Mech Titans [MCH]",
    gamerTag: "sniper_pro",
    avatarUrl: "avatar:mecha-striker",
    rating: 1320,
    matchesPlayed: 32,
    wins: 22,
    losses: 10,
    draws: 0,
    winRate: 69,
    streak: "1W",
  },
  {
    key: "all_rohan",
    entityType: "player",
    displayName: "Rohan Verma",
    gamerTag: "hardware_lead",
    avatarUrl: "avatar:shadow-assassin",
    rating: 1295,
    matchesPlayed: 30,
    wins: 20,
    losses: 10,
    draws: 0,
    winRate: 67,
    streak: "1W",
  },
  {
    key: "all_ananya",
    entityType: "player",
    displayName: "Ananya Gupta",
    gamerTag: "disputes_head",
    avatarUrl: "avatar:neon-valkyrie",
    rating: 1260,
    matchesPlayed: 25,
    wins: 16,
    losses: 9,
    draws: 0,
    winRate: 64,
    streak: "1L",
  },
];

const GAME_SPECIFIC_ROSTERS: Record<string, PlayerRank[]> = {
  fc26: [
    {
      key: "fc_sagar",
      entityType: "player",
      displayName: "Gulshan Sagar",
      gamerTag: "sagar_striker",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1465,
      matchesPlayed: 18,
      wins: 16,
      losses: 2,
      draws: 0,
      winRate: 89,
      streak: "7W",
    },
    {
      key: "fc_priyansh",
      entityType: "player",
      displayName: "Priyansh Malhotra",
      gamerTag: "mecheng_striker",
      avatarUrl: "avatar:mecha-striker",
      rating: 1395,
      matchesPlayed: 16,
      wins: 13,
      losses: 3,
      draws: 0,
      winRate: 81,
      streak: "3W",
    },
    {
      key: "fc_arjun",
      entityType: "player",
      displayName: "Arjun Sharma",
      gamerTag: "arjun_fut",
      avatarUrl: "avatar:shadow-assassin",
      rating: 1340,
      matchesPlayed: 15,
      wins: 11,
      losses: 4,
      draws: 0,
      winRate: 73,
      streak: "2W",
    },
    {
      key: "fc_rohan",
      entityType: "player",
      displayName: "Rohan Verma",
      gamerTag: "delhi_striker",
      avatarUrl: "avatar:crimson-ronin",
      rating: 1290,
      matchesPlayed: 13,
      wins: 9,
      losses: 4,
      draws: 0,
      winRate: 69,
      streak: "1W",
    },
    {
      key: "fc_ananya",
      entityType: "player",
      displayName: "Ananya Gupta",
      gamerTag: "campnou_tactics",
      avatarUrl: "avatar:neon-valkyrie",
      rating: 1245,
      matchesPlayed: 11,
      wins: 7,
      losses: 4,
      draws: 0,
      winRate: 64,
      streak: "1L",
    },
    {
      key: "fc_devansh",
      entityType: "player",
      displayName: "Devansh Joshi",
      gamerTag: "tikitaka_pro",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1210,
      matchesPlayed: 10,
      wins: 6,
      losses: 4,
      draws: 0,
      winRate: 60,
      streak: "2L",
    },
  ],
  tekken7: [
    {
      key: "tk_sagar",
      entityType: "player",
      displayName: "Gulshan Sagar",
      gamerTag: "mishima_god",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1480,
      matchesPlayed: 21,
      wins: 19,
      losses: 2,
      draws: 0,
      winRate: 90,
      streak: "8W",
    },
    {
      key: "tk_aryan",
      entityType: "player",
      displayName: "Aryan Sharma",
      gamerTag: "dtu_kazuyamish",
      avatarUrl: "avatar:crimson-ronin",
      rating: 1410,
      matchesPlayed: 19,
      wins: 15,
      losses: 4,
      draws: 0,
      winRate: 79,
      streak: "4W",
    },
    {
      key: "tk_rohan",
      entityType: "player",
      displayName: "Rohan Verma",
      gamerTag: "jin_kazama_dtu",
      avatarUrl: "avatar:mecha-striker",
      rating: 1365,
      matchesPlayed: 17,
      wins: 13,
      losses: 4,
      draws: 0,
      winRate: 76,
      streak: "2W",
    },
    {
      key: "tk_yashasvi",
      entityType: "player",
      displayName: "Yashasvi Singh",
      gamerTag: "hwoarang_kick",
      avatarUrl: "avatar:shadow-assassin",
      rating: 1315,
      matchesPlayed: 15,
      wins: 10,
      losses: 5,
      draws: 0,
      winRate: 67,
      streak: "1W",
    },
    {
      key: "tk_kabir",
      entityType: "player",
      displayName: "Kabir Verma",
      gamerTag: "paul_deathfist",
      avatarUrl: "avatar:neon-valkyrie",
      rating: 1260,
      matchesPlayed: 13,
      wins: 8,
      losses: 5,
      draws: 0,
      winRate: 62,
      streak: "1L",
    },
  ],
  valorant: [
    {
      key: "val_team_phx",
      entityType: "team",
      displayName: "DTU Phoenix [PHX]",
      gamerTag: "reyna_captain",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1430,
      matchesPlayed: 20,
      wins: 17,
      losses: 3,
      draws: 0,
      winRate: 85,
      streak: "6W",
    },
    {
      key: "val_sagar",
      entityType: "player",
      displayName: "Gulshan Sagar",
      gamerTag: "jett_diff_sagar",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1405,
      matchesPlayed: 17,
      wins: 14,
      losses: 3,
      draws: 0,
      winRate: 82,
      streak: "5W",
    },
    {
      key: "val_team_vip",
      entityType: "team",
      displayName: "DCE Vipers [VIP]",
      gamerTag: "viper_lead",
      avatarUrl: "avatar:crimson-ronin",
      rating: 1360,
      matchesPlayed: 18,
      wins: 13,
      losses: 5,
      draws: 0,
      winRate: 72,
      streak: "3W",
    },
    {
      key: "val_team_mch",
      entityType: "team",
      displayName: "Mech Titans [MCH]",
      gamerTag: "initiator_pro",
      avatarUrl: "avatar:mecha-striker",
      rating: 1310,
      matchesPlayed: 15,
      wins: 10,
      losses: 5,
      draws: 0,
      winRate: 67,
      streak: "1W",
    },
    {
      key: "val_aryan",
      entityType: "player",
      displayName: "Aryan Sharma",
      gamerTag: "omen_smokes_dtu",
      avatarUrl: "avatar:shadow-assassin",
      rating: 1275,
      matchesPlayed: 14,
      wins: 9,
      losses: 5,
      draws: 0,
      winRate: 64,
      streak: "2W",
    },
  ],
  mortal_kombat1: [
    {
      key: "mk_sagar",
      entityType: "player",
      displayName: "Gulshan Sagar",
      gamerTag: "subzero_grandmaster",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1445,
      matchesPlayed: 16,
      wins: 14,
      losses: 2,
      draws: 0,
      winRate: 88,
      streak: "6W",
    },
    {
      key: "mk_rohan",
      entityType: "player",
      displayName: "Rohan Verma",
      gamerTag: "scorpion_hellfire",
      avatarUrl: "avatar:crimson-ronin",
      rating: 1385,
      matchesPlayed: 15,
      wins: 12,
      losses: 3,
      draws: 0,
      winRate: 80,
      streak: "3W",
    },
    {
      key: "mk_priyansh",
      entityType: "player",
      displayName: "Priyansh Malhotra",
      gamerTag: "liu_kang_fire",
      avatarUrl: "avatar:mecha-striker",
      rating: 1330,
      matchesPlayed: 13,
      wins: 9,
      losses: 4,
      draws: 0,
      winRate: 69,
      streak: "2W",
    },
    {
      key: "mk_devansh",
      entityType: "player",
      displayName: "Devansh Joshi",
      gamerTag: "raiden_thunder",
      avatarUrl: "avatar:shadow-assassin",
      rating: 1265,
      matchesPlayed: 12,
      wins: 7,
      losses: 5,
      draws: 0,
      winRate: 58,
      streak: "1L",
    },
  ],
  cs2: [
    {
      key: "cs_sagar",
      entityType: "player",
      displayName: "Gulshan Sagar",
      gamerTag: "awp_god_sagar",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1440,
      matchesPlayed: 17,
      wins: 14,
      losses: 3,
      draws: 0,
      winRate: 82,
      streak: "4W",
    },
    {
      key: "cs_team_vip",
      entityType: "team",
      displayName: "Dust2 Kings [VIP]",
      gamerTag: "igl_aryan",
      avatarUrl: "avatar:crimson-ronin",
      rating: 1370,
      matchesPlayed: 15,
      wins: 11,
      losses: 4,
      draws: 0,
      winRate: 73,
      streak: "2W",
    },
    {
      key: "cs_priyansh",
      entityType: "player",
      displayName: "Priyansh Malhotra",
      gamerTag: "mirage_sniper",
      avatarUrl: "avatar:mecha-striker",
      rating: 1315,
      matchesPlayed: 13,
      wins: 9,
      losses: 4,
      draws: 0,
      winRate: 69,
      streak: "1W",
    },
  ],
  bgmi: [
    {
      key: "bgmi_vvs",
      entityType: "team",
      displayName: "VVS Hostel Squad [VVS]",
      gamerTag: "hostel_terminator",
      avatarUrl: "avatar:mecha-striker",
      rating: 1460,
      matchesPlayed: 24,
      wins: 19,
      losses: 5,
      draws: 0,
      winRate: 79,
      streak: "6W",
    },
    {
      key: "bgmi_sagar",
      entityType: "player",
      displayName: "Gulshan Sagar",
      gamerTag: "erangel_conqueror",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1410,
      matchesPlayed: 20,
      wins: 16,
      losses: 4,
      draws: 0,
      winRate: 80,
      streak: "4W",
    },
    {
      key: "bgmi_phx",
      entityType: "team",
      displayName: "DTU Phoenix [PHX]",
      gamerTag: "pochinki_lead",
      avatarUrl: "avatar:crimson-ronin",
      rating: 1350,
      matchesPlayed: 18,
      wins: 12,
      losses: 6,
      draws: 0,
      winRate: 67,
      streak: "2W",
    },
  ],
  f1_25: [
    {
      key: "f1_sagar",
      entityType: "player",
      displayName: "Gulshan Sagar",
      gamerTag: "apex_predator_redbull",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1470,
      matchesPlayed: 16,
      wins: 14,
      losses: 2,
      draws: 0,
      winRate: 88,
      streak: "7W",
    },
    {
      key: "f1_priyansh",
      entityType: "player",
      displayName: "Priyansh Malhotra",
      gamerTag: "monzaman_ferrari",
      avatarUrl: "avatar:mecha-striker",
      rating: 1390,
      matchesPlayed: 14,
      wins: 11,
      losses: 3,
      draws: 0,
      winRate: 79,
      streak: "3W",
    },
    {
      key: "f1_aryan",
      entityType: "player",
      displayName: "Aryan Sharma",
      gamerTag: "silverarrow_dtu",
      avatarUrl: "avatar:crimson-ronin",
      rating: 1330,
      matchesPlayed: 12,
      wins: 8,
      losses: 4,
      draws: 0,
      winRate: 67,
      streak: "2W",
    },
  ],
  r6: [
    {
      key: "r6_team_mch",
      entityType: "team",
      displayName: "Mech Titans [MCH]",
      gamerTag: "smoke_breach",
      avatarUrl: "avatar:mecha-striker",
      rating: 1390,
      matchesPlayed: 16,
      wins: 12,
      losses: 4,
      draws: 0,
      winRate: 75,
      streak: "3W",
    },
    {
      key: "r6_sagar",
      entityType: "player",
      displayName: "Gulshan Sagar",
      gamerTag: "tactical_anchor",
      avatarUrl: "avatar:cyber-ninja",
      rating: 1365,
      matchesPlayed: 14,
      wins: 10,
      losses: 4,
      draws: 0,
      winRate: 71,
      streak: "2W",
    },
  ],
};

export function LeaderboardView({ organisationId, apiUrl }: LeaderboardViewProps) {
  const { setGameTheme } = useTheme();
  const [game, setGame] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<"all" | "player" | "team">("all");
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
    if (newGame !== "all") {
      setGameTheme(newGame as any);
    } else {
      setGameTheme(null);
    }
  };

  const loadLeaderboard = async () => {
    try {
      setLoading(true);
      // Select base roster: distinct game-specific players vs overall standings
      let list: PlayerRank[] = game === "all"
        ? [...OVERALL_CAMPUS_ROSTER]
        : [...(GAME_SPECIFIC_ROSTERS[game] ? GAME_SPECIFIC_ROSTERS[game] : [])];

      // Fetch dynamic backend entries if available
      try {
        const res = await fetch(
          `${apiUrl}/api/organisations/${organisationId}/leaderboard?game=${game}`,
          { credentials: "include" }
        );
        if (res.ok) {
          const data = await res.json();
          if (data.leaderboard && data.leaderboard.length > 0) {
            list = data.leaderboard;
          }
        }
      } catch {
        // use curated roster
      }

      // Check current user's updated profile avatar and tag from storage
      const currentAvatar = localStorage.getItem("onyx_current_avatar");
      const customProfile = localStorage.getItem("onyx_user_profile");
      if (currentAvatar || customProfile) {
        let cpName = "";
        let cpTag = "";
        if (customProfile) {
          try {
            const cp = JSON.parse(customProfile);
            cpName = cp.name || cp.displayName || "";
            cpTag = cp.gamerTag || "";
          } catch(e) {}
        }
        list = list.map((p) => {
          const isUserMatch =
            p.displayName.toLowerCase().includes("sagar") ||
            (cpName && p.displayName.toLowerCase() === cpName.toLowerCase());
          if (isUserMatch) {
            return {
              ...p,
              avatarUrl: currentAvatar || p.avatarUrl,
              gamerTag: cpTag || p.gamerTag,
            };
          }
          return p;
        });
      }

      // Check analyzer custom ratings matching this game
      try {
        const rawCustom = localStorage.getItem("onyx_leaderboard_custom_entries");
        if (rawCustom) {
          const customMap = JSON.parse(rawCustom);
          Object.values(customMap).forEach((item: any) => {
            if (game !== "all" && item.game && item.game !== game) return;
            const existingIndex = list.findIndex(
              (p) =>
                p.displayName?.toLowerCase() === item.displayName?.toLowerCase() ||
                (p.gamerTag && item.displayName && p.gamerTag.toLowerCase() === item.displayName.toLowerCase())
            );
            const resolvedCustomAvatar = item.avatarUrl || currentAvatar || null;
            if (existingIndex >= 0) {
              list[existingIndex] = {
                ...list[existingIndex],
                avatarUrl: list[existingIndex].avatarUrl || resolvedCustomAvatar,
                rating: item.rating,
                matchesPlayed: Math.max(list[existingIndex].matchesPlayed, item.matchesPlayed),
                wins: Math.max(list[existingIndex].wins, item.wins),
                winRate: Math.round(
                  (Math.max(list[existingIndex].wins, item.wins) /
                    Math.max(1, Math.max(list[existingIndex].matchesPlayed, item.matchesPlayed))) *
                    100
                ),
              };
            }
          });
        }
      } catch (e) {
        console.error("Failed to merge custom leaderboard ratings", e);
      }

      list.sort((a, b) => b.rating - a.rating);
      setLeaderboard(list);
      if (list.length >= 2) {
        setPlayerA(list[0].key);
        setPlayerB(list[1].key);
      }
    } catch {
      setLeaderboard([]);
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
      <div className="p-6 sm:p-7 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] relative overflow-hidden">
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
              className="onyx-icon-btn p-2.5 border border-[var(--onyx-border)] rounded-xl bg-[var(--onyx-bg-surface)] hover:bg-[var(--onyx-bg-hover)]"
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
          {/* Game Title Filter Chips */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] overflow-x-auto scrollbar-thin max-w-full">
            {GAME_FILTERS.map((item) => {
              const isActive = game === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectGame(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    isActive
                      ? "bg-[var(--onyx-accent)] text-[var(--onyx-text-inverse)] shadow-xs"
                      : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
                  }`}
                >
                  {item.emoji && <span className="text-xs">{item.emoji}</span>}
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Solo vs Squad Standings Filter */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] text-xs">
            <button
              onClick={() => setEntityFilter("all")}
              className={`px-3 py-1.5 rounded-lg font-medium transition ${
                entityFilter === "all"
                  ? "bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-primary)] font-bold shadow-xs"
                  : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)]"
              }`}
            >
              All Standings
            </button>
            <button
              onClick={() => setEntityFilter("player")}
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
                entityFilter === "player"
                  ? "bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-primary)] font-bold shadow-xs"
                  : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)]"
              }`}
            >
              <User className="w-3.5 h-3.5 text-[var(--onyx-accent)]" /> Solo
            </button>
            <button
              onClick={() => setEntityFilter("team")}
              className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
                entityFilter === "team"
                  ? "bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-primary)] font-bold shadow-xs"
                  : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)]"
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[var(--onyx-accent)]" /> Squads
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-[var(--onyx-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search competitor, team tag, or username..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="onyx-input !pl-10 !h-10 text-xs w-full"
          />
        </div>
      </div>

      {/* 3. Podium Spatial Cards (Top 3) */}
      {leaderboard.length > 0 && !searchQuery && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 items-stretch">
          {/* Silver #2 */}
          {top2 ? (
            <div className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] relative overflow-hidden flex flex-col justify-between order-2 md:order-1 transition-all onyx-living-bulge hover:border-[var(--onyx-border-strong)]">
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
            <div className="p-5 sm:p-6 rounded-2xl border-2 border-[var(--onyx-highlight)]/70 bg-gradient-to-b from-[var(--onyx-highlight-bg)] via-[var(--onyx-bg-surface)] to-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-elevated)] relative overflow-hidden order-1 md:order-2 flex flex-col justify-between transition-all onyx-living-bulge hover:border-[var(--onyx-highlight)]">
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-[var(--onyx-highlight)] text-[var(--onyx-midnight-slate)] shadow-xs font-mono">
                    <Crown className="w-3.5 h-3.5" />
                    👑 Campus #1 · Gold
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
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-bold rounded-lg bg-[var(--onyx-highlight)] text-[var(--onyx-midnight-slate)] hover:opacity-90 transition shadow-sm"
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
            <div className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] relative overflow-hidden flex flex-col justify-between order-3 transition-all onyx-living-bulge hover:border-[rgba(205,127,50,0.4)]">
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
      <div className="rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] overflow-hidden">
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

      {/* 5. Head-to-Head Modal */}
      {h2hModalOpen && (
        <div
          className="onyx-modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setH2hModalOpen(false)}
        >
          <div className="onyx-modal onyx-modal-panel w-full max-w-xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
              <h2 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <Swords className="w-4 h-4 text-[var(--onyx-accent)]" />
                Head-to-Head Rivalry Comparison
              </h2>
              <button
                onClick={() => setH2hModalOpen(false)}
                className="text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-text-primary)] transition"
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
              <div className="p-5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)]/40 space-y-4">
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

                <div className="p-3 bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] rounded-xl text-center text-xs text-[var(--onyx-text-secondary)]">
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
        </div>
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
