import { useEffect, useState } from "react";
import {
  Users,
  Search,
  UserPlus,
  CheckCircle2,
  Shield,
  Plus,
  X,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { resolveAvatarSrc } from "../profile/avatarPresets";
import { openPlayerProfile } from "../profile/playerProfileStore";

export interface FreeAgent {
  id: string;
  name: string;
  gamerTag: string;
  avatarUrl?: string | null;
  branch: string;
  game: "tekken7" | "fc26" | "mortal_kombat1" | "all";
  gameTitle: string;
  role: string;
  elo: number;
  discord: string;
  bio: string;
  status: "Available" | "Trialing";
  createdAt: string;
}

interface FreeAgentsViewProps {
  organisationId: string;
  apiUrl?: string;
  currentUserId?: string;
  currentUserName?: string;
  onRecruit?: (agent: FreeAgent) => void;
}

const DEFAULT_AGENTS: FreeAgent[] = [
  {
    id: "fa1",
    name: "Kabir Malhotra",
    gamerTag: "PulseRider",
    avatarUrl: "avatar:cyber-ninja",
    branch: "DTU Software Engineering '27",
    game: "tekken7",
    gameTitle: "Tekken 7",
    role: "Kazuya / Mishima Electric Specialist",
    elo: 1640,
    discord: "kabir_dtu#1337",
    bio: "Competed in 4 collegiate LANs. Looking for a serious 3v3 Tekken crew for the upcoming Arena Cup.",
    status: "Available",
    createdAt: "2026-11-05",
  },
  {
    id: "fa2",
    name: "Aarav Patel",
    gamerTag: "ViperKing",
    avatarUrl: "avatar:crimson-ronin",
    branch: "DTU Information Technology '26",
    game: "fc26",
    gameTitle: "EA SPORTS FC 26",
    role: "Midfield Playmaker & 2v2 Co-Op",
    elo: 1580,
    discord: "aarav_fc#4421",
    bio: "Top 10 campus FIFA/FC leaderboard ranking. Need an aggressive striker partner for doubles.",
    status: "Available",
    createdAt: "2026-11-06",
  },
  {
    id: "fa3",
    name: "Priya Nair",
    gamerTag: "CyberQueen",
    avatarUrl: "avatar:synthwave-pilot",
    branch: "DTU Electronics & Comm '27",
    game: "mortal_kombat1",
    gameTitle: "Mortal Kombat 1",
    role: "Mileena & Kitana Zoner / Rushdown",
    elo: 1720,
    discord: "priya_mk#9982",
    bio: "Rank 1 campus MK1 player. Ready to represent DTU in inter-college collegiate leagues.",
    status: "Available",
    createdAt: "2026-11-07",
  },
  {
    id: "fa4",
    name: "Devansh Verma",
    gamerTag: "TekkenBeast",
    avatarUrl: "avatar:mecha-striker",
    branch: "DTU Mechanical Engineering '26",
    game: "tekken7",
    gameTitle: "Tekken 7",
    role: "King / Grappler & Defense Specialist",
    elo: 1510,
    discord: "dev_king#7812",
    bio: "Consistent top-8 placements. Great comms, available for daily scrims at the DTU Gaming Station arena.",
    status: "Trialing",
    createdAt: "2026-11-04",
  },
  {
    id: "fa5",
    name: "Siddharth Das",
    gamerTag: "GhostDrift",
    avatarUrl: "avatar:tactical-operator",
    branch: "DTU Computer Science '28",
    game: "fc26",
    gameTitle: "EA SPORTS FC 26",
    role: "Defense Anchor & Counter-Attack",
    elo: 1460,
    discord: "sid_fc#3129",
    bio: "Freshman eager to join any collegiate squad for regular tournaments and weekend cups.",
    status: "Available",
    createdAt: "2026-11-08",
  },
];

export function FreeAgentsView({
  organisationId,
  apiUrl = "",
  currentUserName = "Player",
  onRecruit,
}: FreeAgentsViewProps) {
  const [agents, setAgents] = useState<FreeAgent[]>([]);
  const [loadingAgents, setLoadingAgents] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const loadAgents = async () => {
    if (!organisationId || !apiUrl) return;
    try {
      setLoadingAgents(true);
      setApiError(null);
      const res = await fetch(`${apiUrl}/api/organisations/${organisationId}/free-agents`, {
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      const gameTitles: Record<string, string> = {
        tekken7: "Tekken 7",
        fc26: "EA SPORTS FC 26",
        mortal_kombat1: "Mortal Kombat 1",
        valorant: "VALORANT",
        cs2: "Counter-Strike 2",
        bgmi: "BGMI",
        r6_siege: "Rainbow Six Siege",
        f1_25: "F1 25",
      };
      const mapped: FreeAgent[] = (data?.listings || []).map((l: any) => ({
        id: l.id,
        name: l.gamerTag,
        gamerTag: l.gamerTag,
        branch: l.rankLabel || "Verified Member",
        game: l.game,
        gameTitle: gameTitles[l.game] || l.game,
        role: l.role || "Flex",
        elo: 1250,
        discord: l.availability || "Via ONYX",
        bio: l.bio || "Looking for a competitive squad.",
        status: "Available",
        createdAt: typeof l.createdAt === "string" ? l.createdAt.slice(0, 10) : "",
      }));
      setAgents(mapped);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to load free agents");
    } finally {
      setLoadingAgents(false);
    }
  };

  useEffect(() => {
    loadAgents();
  }, [organisationId, apiUrl]);

  const [selectedGame, setSelectedGame] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isPostingModal, setIsPostingModal] = useState(false);
  const [recruitedId, setRecruitedId] = useState<string | null>(null);

  // Form states
  const [gamerTag, setGamerTag] = useState("");
  const [branch, setBranch] = useState("DTU Computer Science '27");
  const [game, setGame] = useState<"tekken7" | "fc26" | "mortal_kombat1">("tekken7");
  const [role, setRole] = useState("");
  const [discord, setDiscord] = useState("");
  const [bio, setBio] = useState("");

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gamerTag.trim() || !role.trim()) return;

    soundFX.playClick();
    try {
      setApiError(null);
      const res = await fetch(`${apiUrl}/api/organisations/${organisationId}/free-agents`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gamerTag: gamerTag.trim(),
          game,
          role: role.trim(),
          rankLabel: branch.trim() || undefined,
          availability: discord.trim() || undefined,
          bio: bio.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);

      soundFX.playVictory();
      setIsPostingModal(false);
      setGamerTag("");
      setRole("");
      setBio("");
      await loadAgents();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to post listing");
    }
  };

  const handleRecruitClick = (agent: FreeAgent) => {
    soundFX.playVictory();
    setRecruitedId(agent.id);
    if (onRecruit) {
      onRecruit(agent);
    }
    setTimeout(() => setRecruitedId(null), 3000);
  };

  const filteredAgents = agents.filter((agent) => {
    const matchesGame = selectedGame === "all" || agent.game === selectedGame;
    const matchesSearch =
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.gamerTag.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.branch.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesGame && matchesSearch;
  });

  return (
    <div className="onyx-tab-transition space-y-6">
      {/* Header Banner */}
      <div className="p-6 sm:p-7 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] flex flex-wrap items-center justify-between gap-5 relative overflow-hidden">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.25)] text-[var(--onyx-accent)] text-[10px] uppercase font-bold tracking-widest mb-2">
            <Users className="w-3 h-3" />
            CAMPUS TALENT RECRUITMENT
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--onyx-text-primary)]">
            Free Agents · Looking For Team (LFT)
          </h2>
          <p className="text-xs text-[var(--onyx-text-secondary)] max-w-xl mt-1.5 leading-relaxed">
            Solo players ready to compete in upcoming DTU tournaments. Team captains can browse verified collegiate profiles, review Elo ratings, and recruit them directly to their roster.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setIsPostingModal(true);
          }}
          className="onyx-btn-primary inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Post Free Agent Profile
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {["all", "tekken7", "fc26", "mortal_kombat1"].map((gKey) => {
            const label =
              gKey === "all"
                ? "All Games"
                : gKey === "tekken7"
                ? "Tekken 7"
                : gKey === "fc26"
                ? "EA FC 26"
                : "Mortal Kombat 1";
            const isSelected = selectedGame === gKey;
            return (
              <button
                key={gKey}
                onClick={() => {
                  soundFX.playClick();
                  setSelectedGame(gKey);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
                  isSelected
                    ? "bg-[var(--onyx-accent)] border-[var(--onyx-accent)] text-[var(--onyx-text-inverse)] shadow-sm"
                    : "bg-[var(--onyx-bg-surface)] border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:border-[var(--onyx-border-strong)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-3.5 h-3.5 text-[var(--onyx-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, role, branch..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-[var(--onyx-bg-input)] border border-[var(--onyx-border)] rounded-lg text-xs text-[var(--onyx-text-primary)] placeholder-[var(--onyx-text-muted)] outline-none focus:border-[var(--onyx-accent)] focus:ring-1 focus:ring-[var(--onyx-accent)] transition"
          />
        </div>
      </div>

      {/* Agents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAgents.map((agent) => {
          const isRecruited = recruitedId === agent.id;
          return (
            <div
              key={agent.id}
              className="p-5 rounded-xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] hover:border-[var(--onyx-accent)] transition-all duration-200 flex flex-col justify-between group shadow-[var(--onyx-shadow-card)] hover:shadow-[var(--onyx-shadow-elevated)] onyx-living-bulge"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div
                    onClick={() =>
                      openPlayerProfile({
                        displayName: agent.name,
                        gamerTag: agent.gamerTag,
                        avatarUrl: agent.avatarUrl,
                        bio: agent.bio,
                        rating: agent.elo,
                        primaryGame: agent.gameTitle,
                        mainRole: agent.role,
                        department: agent.branch,
                        gamingAccounts: {
                          discord: agent.discord,
                        },
                      })
                    }
                    className="flex items-center gap-2.5 cursor-pointer group/identity hover:opacity-95 transition"
                    title={`Click to view ${agent.name}'s profile passport`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.3)] text-[var(--onyx-accent)] font-bold flex items-center justify-center text-sm shadow-inner overflow-hidden shrink-0 group-hover/identity:border-[var(--onyx-accent)] transition">
                      {resolveAvatarSrc(agent.avatarUrl) ? (
                        <img
                          src={resolveAvatarSrc(agent.avatarUrl)!}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        agent.gamerTag.substring(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <strong className="text-sm font-bold text-[var(--onyx-text-primary)] group-hover/identity:text-[var(--onyx-accent)] group-hover/identity:underline transition block truncate">
                        {agent.name}
                      </strong>
                      <span className="text-[11px] font-mono text-[var(--onyx-accent)] font-semibold block truncate">
                        "{agent.gamerTag}"
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                      agent.status === "Available"
                        ? "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)]"
                        : "bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)]"
                    }`}
                  >
                    {agent.status}
                  </span>
                </div>

                <div className="text-[11px] text-[var(--onyx-text-secondary)] font-medium mb-3 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[var(--onyx-text-tertiary)]" />
                  {agent.branch}
                </div>

                {/* Role & Game Tag */}
                <div className="p-3 rounded-lg bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] mb-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--onyx-text-tertiary)] font-semibold">Game Title:</span>
                    <span className="text-[var(--onyx-text-primary)] font-semibold">{agent.gameTitle}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--onyx-text-tertiary)] font-semibold">Specialization:</span>
                    <span className="text-[var(--onyx-highlight)] font-semibold truncate max-w-[170px]" title={agent.role}>
                      {agent.role}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[var(--onyx-text-tertiary)] font-semibold">Campus Rating:</span>
                    <span className="text-[var(--onyx-accent)] font-mono font-bold">{agent.elo} ELO</span>
                  </div>
                </div>

                <p className="text-[11px] text-[var(--onyx-text-secondary)] line-clamp-2 leading-relaxed mb-4 italic">
                  "{agent.bio}"
                </p>
              </div>

              {/* Card Footer: Discord & Recruit */}
              <div className="pt-3 border-t border-[var(--onyx-border-subtle)] flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-[var(--onyx-text-tertiary)] truncate max-w-[130px]" title={agent.discord}>
                  {agent.discord}
                </span>

                <button
                  type="button"
                  onClick={() => handleRecruitClick(agent)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                    isRecruited
                      ? "bg-[var(--onyx-success)] text-white shadow-sm"
                      : "onyx-btn-secondary text-xs py-1.5"
                  }`}
                >
                  {isRecruited ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Recruited!
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5 text-[var(--onyx-accent)]" /> Recruit
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filteredAgents.length === 0 && (
        <div className="p-12 text-center rounded-2xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] shadow-[var(--onyx-shadow-card)]">
          <Users className="w-8 h-8 text-[var(--onyx-text-tertiary)] mx-auto mb-2" />
          <h3 className="text-sm font-bold text-[var(--onyx-text-primary)]">No Free Agents Found</h3>
          <p className="text-xs text-[var(--onyx-text-secondary)] mt-1">
            Try adjusting your search criteria or post your own profile to find a tournament squad.
          </p>
        </div>
      )}

      {/* Post Profile Modal */}
      {isPostingModal && (
        <div
          className="onyx-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsPostingModal(false);
          }}
        >
          <section
            className="onyx-modal onyx-modal-panel max-w-lg w-full"
            role="dialog"
            aria-modal="true"
            aria-labelledby="post-lft-title"
          >
            <div className="onyx-modal-heading mb-4">
              <div>
                <span className="onyx-modal-eyebrow">CAMPUS ROSTER BULLETIN</span>
                <h2 id="post-lft-title" className="text-xl font-bold text-[var(--onyx-text-primary)] mt-1">
                  Post Free Agent Listing<span>.</span>
                </h2>
              </div>
              <button
                className="onyx-icon-btn"
                onClick={() => setIsPostingModal(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateListing} className="space-y-4">
              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  In-Game GamerTag *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. ShadowMishima"
                  value={gamerTag}
                  onChange={(e) => setGamerTag(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  College Branch / Batch
                </label>
                <input
                  type="text"
                  placeholder="e.g. DTU Computer Science '27"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                    Primary Game
                  </label>
                  <select
                    value={game}
                    onChange={(e) => setGame(e.target.value as any)}
                    className="onyx-input cursor-pointer"
                  >
                    <option value="tekken7">Tekken 7</option>
                    <option value="fc26">EA SPORTS FC 26</option>
                    <option value="mortal_kombat1">Mortal Kombat 1</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                    Discord Username
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. handle#0001"
                    value={discord}
                    onChange={(e) => setDiscord(e.target.value)}
                    className="onyx-input"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  Preferred Role / Main Character *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Striker / Jin Kazama Main / Fast Zoner"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  Bio &amp; Availability
                </label>
                <textarea
                  rows={2}
                  placeholder="Tell captains about your tournament experience, availability for LAN practice, etc."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="onyx-textarea"
                />
              </div>

              <div className="pt-3 border-t border-[var(--onyx-border)] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsPostingModal(false)}
                  className="onyx-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="onyx-btn-primary"
                >
                  Publish LFT Listing
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
