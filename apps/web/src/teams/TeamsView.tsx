import { useEffect, useState } from "react";
import {
  Users,
  ShieldCheck,
  Plus,
  Trash2,
  UserPlus,
  Crown,
  Search,
  X,
} from "lucide-react";
import { FreeAgentsView } from "./FreeAgentsView";
import { soundFX } from "../audio/soundFX";
import { resolveAvatarSrc } from "../profile/avatarPresets";
import { openPlayerProfile } from "../profile/playerProfileStore";
import { canManageStaff, normalizeRole } from "../auth/permissions";

interface TeamMember {
  id: string;
  userId: string;
  role: "captain" | "member";
  joinedAt: string;
  displayName: string | null;
  gamerTag: string | null;
  avatarUrl?: string | null;
}

interface Team {
  id: string;
  name: string;
  tag: string | null;
  captainUserId: string;
  captainName?: string;
  captainGamerTag?: string | null;
  isCaptain?: boolean;
  members: TeamMember[];
  createdAt: string;
}

interface OrgPlayer {
  userId: string;
  role: string;
  joinedAt: string;
  displayName: string | null;
  gamerTag: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  name?: string;
}

interface OrgMemberStaff {
  membershipId: string;
  userId: string;
  role: string;
  permissions: string[];
  joinedAt: string;
  displayName: string | null;
  gamerTag: string | null;
}

export type TeamsTab = "teams" | "players" | "permissions" | "free-agents";

export function resolveEffectiveTeamsTab(
  requestedTab: TeamsTab | undefined,
  canManage: boolean,
): TeamsTab {
  const tab = requestedTab ?? "teams";
  if (tab === "permissions" && !canManage) {
    return "players";
  }
  return tab;
}

interface TeamsViewProps {
  organisationId: string;
  apiUrl: string;
  userRole?: string;
  currentUserId?: string;
  initialTab?: TeamsTab;
}

export function TeamsView({
  organisationId,
  apiUrl,
  userRole,
  currentUserId,
  initialTab = "teams",
}: TeamsViewProps) {
  const canManage = canManageStaff(userRole);
  const isOwner = normalizeRole(userRole) === "owner";
  const effectiveTab = resolveEffectiveTeamsTab(initialTab, canManage);
  const [activeTab, setActiveTab] = useState<TeamsTab>(effectiveTab);
  const [myTeams, setMyTeams] = useState<Team[]>([]);
  const [allTeams, setAllTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<OrgPlayer[]>([]);
  const [staffMembers, setStaffMembers] = useState<OrgMemberStaff[]>([]);
  const [_loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Create Team modal
  const [createTeamModalOpen, setCreateTeamModalOpen] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [teamTag, setTeamTag] = useState("");

  // Add Member to Team modal
  const [selectedTeamForAdd, setSelectedTeamForAdd] = useState<Team | null>(null);
  const [selectedMemberUserId, setSelectedMemberUserId] = useState("");
  const [customUserId, setCustomUserId] = useState("");

  // Add Member to Org modal (Staff & Permissions)
  const [addOrgMemberModalOpen, setAddOrgMemberModalOpen] = useState(false);
  const [orgMemberIdentifier, setOrgMemberIdentifier] = useState("");
  const [orgMemberRole, setOrgMemberRole] = useState<string>("participant");

  // Search filters
  const [searchQuery, setSearchQuery] = useState("");

  const api = async (path: string, options: RequestInit = {}) => {
    const res = await fetch(`${apiUrl}/api/organisations/${organisationId}${path}`, {
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [myTeamsRes, allTeamsRes, playersRes] = await Promise.all([
        api("/my-teams").catch(() => ({ teams: [] })),
        api("/teams").catch(() => ({ teams: [] })),
        api("/players").catch(() => ({ players: [] })),
      ]);

      setMyTeams(myTeamsRes.teams || []);
      setAllTeams(allTeamsRes.teams || []);
      setPlayers(playersRes.players || []);

      // Try loading staff directory if manager
      try {
        const staffRes = await api("/members");
        setStaffMembers(staffRes.members || []);
      } catch {
        setStaffMembers([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const handleProfileUpdated = () => loadData();
    window.addEventListener("onyx_profile_updated", handleProfileUpdated);
    return () => window.removeEventListener("onyx_profile_updated", handleProfileUpdated);
  }, [organisationId]);

  useEffect(() => {
    setActiveTab((prev) => resolveEffectiveTeamsTab(initialTab ?? prev, canManage));
  }, [initialTab, canManage]);

  // Create Team
  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    try {
      setActionLoading(true);
      await api("/teams", {
        method: "POST",
        body: JSON.stringify({
          name: teamName.trim(),
          tag: teamTag.trim() || null,
        }),
      });
      setMessage({ text: `Team "${teamName}" created! You are the team captain.`, type: "success" });
      setTeamName("");
      setTeamTag("");
      setCreateTeamModalOpen(false);
      await loadData();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to create team", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  // Add Member to Team Roster
  const handleAddMemberToTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeamForAdd) return;
    const targetUserId = customUserId.trim() || selectedMemberUserId;
    if (!targetUserId) return;

    try {
      setActionLoading(true);
      await api(`/teams/${selectedTeamForAdd.id}/members`, {
        method: "POST",
        body: JSON.stringify({ userId: targetUserId }),
      });
      setMessage({ text: "Player successfully added to your team roster!", type: "success" });
      setSelectedTeamForAdd(null);
      setSelectedMemberUserId("");
      setCustomUserId("");
      await loadData();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to add member", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  // Remove Member from Team Roster
  const handleRemoveMemberFromTeam = async (teamId: string, memberUserId: string) => {
    if (!confirm("Are you sure you want to remove this player from the team roster?")) return;
    try {
      setActionLoading(true);
      await api(`/teams/${teamId}/members/${memberUserId}`, { method: "DELETE" });
      setMessage({ text: "Member removed from team.", type: "success" });
      await loadData();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to remove member", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  // Add Member to Organisation (Manage)
  const handleAddOrgMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgMemberIdentifier.trim()) return;
    try {
      setActionLoading(true);
      await api("/members", {
        method: "POST",
        body: JSON.stringify({
          identifier: orgMemberIdentifier.trim(),
          role: orgMemberRole,
        }),
      });
      setMessage({ text: "Member added to organisation successfully!", type: "success" });
      setOrgMemberIdentifier("");
      setAddOrgMemberModalOpen(false);
      await loadData();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to add member", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  // Change Role in Organisation (Owner Exclusive)
  const handleChangeRole = async (membershipId: string, nextRole: string) => {
    if (!isOwner) {
      setMessage({ text: "Only organisation owners can change member roles.", type: "error" });
      return;
    }
    try {
      await api(`/members/${membershipId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole }),
      });
      setMessage({ text: "Role updated successfully.", type: "success" });
      await loadData();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to update role", type: "error" });
    }
  };

  const filteredPlayers = players.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.displayName?.toLowerCase().includes(q) ||
      p.gamerTag?.toLowerCase().includes(q) ||
      p.name?.toLowerCase().includes(q) ||
      p.userId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="onyx-page-transition space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--onyx-border)]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--onyx-text-primary)] flex items-center gap-2.5">
            <Users className="w-6 h-6 text-[var(--onyx-accent)]" />
            Teams, Rosters &amp; Permissions
          </h1>
          <p className="text-xs text-[var(--onyx-text-secondary)] mt-1">
            Build competitive team rosters, invite players, manage captain permissions, and view organisation staff.
          </p>
        </div>

        {/* Sub-tab Navigation */}
        <div className="onyx-tabs border-b-0">
          <button
            onClick={() => {
              soundFX.playClick();
              setActiveTab("teams");
            }}
            className={`onyx-tab ${activeTab === "teams" ? "active" : ""}`}
          >
            <span className="flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              My Teams &amp; Rosters
            </span>
          </button>
          <button
            onClick={() => {
              soundFX.playClick();
              setActiveTab("players");
            }}
            className={`onyx-tab ${activeTab === "players" ? "active" : ""}`}
          >
            <span className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Player Directory ({players.length})
            </span>
          </button>
          {canManage && (
            <button
              onClick={() => {
                soundFX.playClick();
                setActiveTab("permissions");
              }}
              className={`onyx-tab ${activeTab === "permissions" ? "active" : ""}`}
            >
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Staff &amp; Permissions
              </span>
            </button>
          )}
          <button
            onClick={() => {
              soundFX.playClick();
              setActiveTab("free-agents");
            }}
            className={`onyx-tab ${activeTab === "free-agents" ? "active" : ""}`}
          >
            <span className="flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5" />
              Free Agents (LFT)
            </span>
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between border shadow-sm ${
            message.type === "success"
              ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
              : "bg-[var(--onyx-error-bg)] border-[var(--onyx-error-border)] text-[var(--onyx-error)]"
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="underline ml-4 font-semibold hover:opacity-80">
            Dismiss
          </button>
        </div>
      )}

      {/* ──────────────── TAB 4: FREE AGENTS (LOOKING FOR TEAM) ──────────────── */}
      {activeTab === "free-agents" && (
        <FreeAgentsView
          organisationId={organisationId}
          apiUrl={apiUrl}
          currentUserId={currentUserId}
          onRecruit={(agent) => {
            setMessage({
              text: `Recruitment invitation dispatched to ${agent.name} ("${agent.gamerTag}") on Discord (${agent.discord}).`,
              type: "success",
            });
          }}
        />
      )}

      {/* ──────────────── TAB 1: TEAMS & CAPTAIN ROSTER ──────────────── */}
      {activeTab === "teams" && (
        <div className="onyx-tab-transition space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold text-[var(--onyx-text-secondary)] uppercase tracking-wider">
                My Squads &amp; Captain Controls
              </h2>
              <p className="text-xs text-[var(--onyx-text-secondary)] mt-0.5">
                Create teams, register for team tournaments, and manage roster member additions or cuts.
              </p>
            </div>
            <button
              onClick={() => {
                soundFX.playClick();
                setCreateTeamModalOpen(true);
              }}
              className="onyx-btn-primary inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Team
            </button>
          </div>

          {myTeams.length === 0 ? (
            <div className="p-10 text-center bg-[var(--onyx-bg-surface)] rounded-2xl border border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] shadow-[var(--onyx-shadow-card)]">
              <Users className="w-9 h-9 mx-auto mb-2 text-[var(--onyx-text-tertiary)]" />
              <p className="text-sm font-semibold text-[var(--onyx-text-primary)]">You are not on any teams yet</p>
              <p className="text-xs mt-1 text-[var(--onyx-text-secondary)]">
                Found your own esports team or ask a captain to add you to their roster.
              </p>
              <button
                onClick={() => {
                  soundFX.playClick();
                  setCreateTeamModalOpen(true);
                }}
                className="onyx-btn-secondary mt-4 inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--onyx-accent)]" /> Create a Team
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {myTeams.map((team) => (
                <div
                  key={team.id}
                  className="bg-[var(--onyx-bg-surface)] rounded-2xl border border-[var(--onyx-border)] shadow-[var(--onyx-shadow-card)] overflow-hidden flex flex-col justify-between hover:border-[var(--onyx-border-strong)] transition-all onyx-living-bulge"
                >
                  <div className="p-4 border-b border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-base text-[var(--onyx-text-primary)]">{team.name}</span>
                          {team.tag && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.3)]">
                              [{team.tag}]
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--onyx-text-tertiary)] mt-1">
                          Created {new Date(team.createdAt).toLocaleDateString()}
                        </div>
                      </div>

                      {team.isCaptain && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--onyx-highlight-bg)] text-[var(--onyx-highlight)] border border-[rgba(245,166,35,0.3)]">
                          <Crown className="w-3 h-3 text-[var(--onyx-highlight)]" /> Captain
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Roster list */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs text-[var(--onyx-text-secondary)] font-semibold uppercase tracking-wider">
                      <span>Roster ({team.members.length})</span>
                      {team.isCaptain && (
                        <button
                          onClick={() => {
                            soundFX.playClick();
                            setSelectedTeamForAdd(team);
                            setSelectedMemberUserId("");
                            setCustomUserId("");
                          }}
                          className="text-[var(--onyx-accent)] hover:underline inline-flex items-center gap-1 text-xs font-semibold capitalize"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Add Player
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-[var(--onyx-border-subtle)] border border-[var(--onyx-border)] rounded-xl overflow-hidden bg-[var(--onyx-bg-elevated)]">
                      {team.members.map((m) => (
                        <div
                          key={m.userId}
                          className="p-2.5 flex items-center justify-between text-xs hover:bg-[var(--onyx-bg-hover)] transition"
                        >
                          <div
                            onClick={() => openPlayerProfile({
                              userId: m.userId,
                              displayName: m.displayName || "Player",
                              gamerTag: m.gamerTag,
                              avatarUrl: m.avatarUrl,
                              role: m.role,
                            })}
                            className="flex items-center gap-2 cursor-pointer group/member hover:opacity-90 transition"
                            title={`View ${m.displayName || "player"}'s profile`}
                          >
                            <div className="w-7 h-7 rounded-full bg-[var(--onyx-accent-bg)] flex items-center justify-center font-bold text-[var(--onyx-accent)] text-xs overflow-hidden shrink-0 border border-[rgba(255,38,63,0.3)] group-hover/member:border-[var(--onyx-accent)] transition">
                              {m.avatarUrl ? (
                                <img
                                  src={resolveAvatarSrc(m.avatarUrl) || undefined}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (m.displayName || "P")[0]?.toUpperCase()
                              )}
                            </div>
                            <div>
                              <div className="font-medium text-[var(--onyx-text-primary)] group-hover/member:text-[var(--onyx-accent)] flex items-center gap-1.5 transition">
                                {m.displayName || "Player"}
                                {m.role === "captain" && (
                                  <Crown className="w-3 h-3 text-[var(--onyx-highlight)] inline" />
                                )}
                              </div>
                              {m.gamerTag && (
                                <div className="text-[10px] font-mono text-[var(--onyx-text-tertiary)]">@{m.gamerTag}</div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[10px] uppercase font-semibold text-[var(--onyx-text-tertiary)]">
                              {m.role}
                            </span>
                            {team.isCaptain && m.role !== "captain" && (
                              <button
                                onClick={() => handleRemoveMemberFromTeam(team.id, m.userId)}
                                className="p-1 text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-error)] rounded transition"
                                title="Remove member"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* All Teams Section */}
          <div className="pt-4 border-t border-[var(--onyx-border)]">
            <h3 className="text-xs font-bold text-[var(--onyx-text-secondary)] uppercase tracking-wider mb-3">
              All Organisation Teams ({allTeams.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {allTeams.map((t) => (
                <div key={t.id} className="p-3.5 bg-[var(--onyx-bg-surface)] rounded-xl border border-[var(--onyx-border)] text-xs shadow-sm hover:border-[var(--onyx-border-strong)] transition">
                  <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                    {t.name}
                    {t.tag && <span className="text-[var(--onyx-accent)] font-mono">[{t.tag}]</span>}
                  </div>
                  <div className="text-[11px] text-[var(--onyx-text-secondary)] mt-1">
                    Captain: <span className="text-[var(--onyx-text-primary)] font-medium">{t.captainName || "Captain"}</span>
                  </div>
                  <div className="text-[10px] text-[var(--onyx-text-tertiary)] mt-0.5">
                    {t.members.length} player(s) on roster
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ──────────────── TAB 2: PLAYER DIRECTORY ──────────────── */}
      {activeTab === "players" && (
        <div className="onyx-tab-transition space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[var(--onyx-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by player name, gamer tag, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[var(--onyx-bg-input)] border border-[var(--onyx-border)] rounded-xl pl-9 pr-3 py-2 text-xs text-[var(--onyx-text-primary)] placeholder-[var(--onyx-text-muted)] focus:outline-none focus:border-[var(--onyx-accent)] focus:ring-1 focus:ring-[var(--onyx-accent)] transition"
              />
            </div>
            <span className="text-xs text-[var(--onyx-text-secondary)]">
              Showing {filteredPlayers.length} verified players
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPlayers.map((player) => (
              <div
                key={player.userId}
                onClick={() =>
                  openPlayerProfile({
                    userId: player.userId,
                    displayName: player.displayName || player.name || "Player",
                    gamerTag: player.gamerTag,
                    avatarUrl: player.avatarUrl,
                    bio: player.bio,
                    role: player.role,
                  })
                }
                className="p-5 bg-[var(--onyx-bg-surface)] rounded-xl border border-[var(--onyx-border)] hover:border-[var(--onyx-accent)] transition-all duration-200 cursor-pointer group shadow-[var(--onyx-shadow-card)] hover:shadow-[var(--onyx-shadow-elevated)] flex flex-col justify-between onyx-living-bulge"
                title={`Click to view ${player.displayName || player.name}'s profile passport & stats`}
              >
                <div>
                  <div className="flex items-start gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.3)] group-hover:border-[var(--onyx-accent)] flex items-center justify-center font-black text-[var(--onyx-accent)] text-sm overflow-hidden shrink-0 shadow-inner transition">
                      {resolveAvatarSrc(player.avatarUrl) ? (
                        <img
                          src={resolveAvatarSrc(player.avatarUrl)!}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (player.displayName || player.name || "P")[0]?.toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm text-[var(--onyx-text-primary)] group-hover:text-[var(--onyx-accent)] transition truncate flex items-center justify-between">
                        <span>{player.displayName || player.name || "Player"}</span>
                      </div>
                      {player.gamerTag && (
                        <div className="text-xs text-[var(--onyx-accent)] font-mono font-semibold truncate">
                          @{player.gamerTag}
                        </div>
                      )}
                      <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] border border-[var(--onyx-border)]">
                        {player.role}
                      </span>
                    </div>
                  </div>

                  {player.bio && (
                    <p className="mt-3 text-xs text-[var(--onyx-text-secondary)] italic line-clamp-2">
                      "{player.bio}"
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--onyx-border-subtle)] text-[10px] text-[var(--onyx-text-tertiary)] flex items-center justify-between">
                  <span>Joined {new Date(player.joinedAt).toLocaleDateString()}</span>
                  <span className="text-[10px] font-semibold text-[var(--onyx-accent)] group-hover:underline flex items-center gap-0.5">
                    View Passport ↗
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ──────────────── TAB 3: STAFF & PERMISSIONS ──────────────── */}
      {activeTab === "permissions" && canManage && (
        <div className="onyx-tab-transition space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold text-[var(--onyx-text-secondary)] uppercase tracking-wider">
                Organisation Roles &amp; Access Policy
              </h2>
              <p className="text-xs text-[var(--onyx-text-secondary)] mt-0.5">
                Control role-based access for Owners, Admins, Organisers, Referees, and Participants.
              </p>
            </div>
            <button
              onClick={() => {
                soundFX.playClick();
                setAddOrgMemberModalOpen(true);
              }}
              className="onyx-btn-primary inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Organisation Member
            </button>
          </div>

          <div className="bg-[var(--onyx-bg-surface)] rounded-2xl border border-[var(--onyx-border)] overflow-hidden shadow-[var(--onyx-shadow-card)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] border-b border-[var(--onyx-border)] text-[11px] uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Current Role</th>
                    <th className="py-3 px-4">Permissions</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Role Management</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--onyx-border-subtle)]">
                  {staffMembers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[var(--onyx-text-tertiary)]">
                        No members loaded or access restricted to organisation managers.
                      </td>
                    </tr>
                  ) : (
                    staffMembers.map((m) => (
                      <tr key={m.membershipId} className="hover:bg-[var(--onyx-bg-hover)] transition">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[var(--onyx-text-primary)]">
                            {m.displayName || "Member"}
                          </div>
                          {m.gamerTag && <div className="text-[11px] text-[var(--onyx-accent)] font-mono">@{m.gamerTag}</div>}
                          <div className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">{m.userId}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                              m.role === "owner"
                                ? "bg-[var(--onyx-highlight-bg)] text-[var(--onyx-highlight)] border border-[rgba(245,166,35,0.3)]"
                                : m.role === "admin"
                                ? "bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.3)]"
                                : m.role === "organiser"
                                ? "bg-[var(--onyx-info-bg)] text-[var(--onyx-info)] border border-[var(--onyx-info-border)]"
                                : m.role === "referee"
                                ? "bg-[var(--onyx-info-bg)] text-[var(--onyx-info)] border border-[var(--onyx-info-border)]"
                                : "bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] border border-[var(--onyx-border)]"
                            }`}
                          >
                            {m.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[var(--onyx-text-secondary)]">
                          {m.role === "owner" && "Full multi-tenant authority"}
                          {m.role === "admin" && "Event & staff management"}
                          {m.role === "organiser" && "Tournament & bracket control"}
                          {m.role === "referee" && "Score entry & station assignment"}
                          {m.role === "participant" && "Competition entry & rosters"}
                          {m.role === "volunteer" && "Assistance & check-in"}
                        </td>
                        <td className="py-3 px-4 text-[var(--onyx-text-tertiary)]">
                          {new Date(m.joinedAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {isOwner && m.role !== "owner" ? (
                            <select
                              value={m.role}
                              onChange={(e) => handleChangeRole(m.membershipId, e.target.value)}
                              className="bg-[var(--onyx-bg-input)] border border-[var(--onyx-border)] text-[var(--onyx-text-primary)] rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-[var(--onyx-accent)] cursor-pointer"
                            >
                              <option value="admin">admin</option>
                              <option value="organiser">organiser</option>
                              <option value="referee">referee</option>
                              <option value="volunteer">volunteer</option>
                              <option value="participant">participant</option>
                            </select>
                          ) : m.role === "owner" ? (
                            <span className="text-[10px] text-[var(--onyx-text-tertiary)] uppercase font-semibold">Protected</span>
                          ) : (
                            <span className="text-[10px] text-[var(--onyx-text-tertiary)] uppercase font-semibold">Owner only</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ──────────────── MODAL: CREATE TEAM ──────────────── */}
      {createTeamModalOpen && (
        <div
          className="onyx-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCreateTeamModalOpen(false);
          }}
        >
          <div className="onyx-modal onyx-modal-panel max-w-md w-full p-6" role="dialog" aria-modal="true">
            <div className="onyx-modal-heading mb-4">
              <div>
                <span className="onyx-modal-eyebrow">NEW ROSTER FORMATION</span>
                <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2 mt-1">
                  <Users className="w-5 h-5 text-[var(--onyx-accent)]" />
                  Create Esports Team
                </h3>
              </div>
              <button
                onClick={() => setCreateTeamModalOpen(false)}
                className="onyx-icon-btn"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTeam} className="space-y-4">
              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  Team Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sentinels, Cloud9, DTU Titans"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="onyx-input"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  Team Tag (Max 12 chars)
                </label>
                <input
                  type="text"
                  placeholder="e.g. SEN, C9, TITAN"
                  value={teamTag}
                  onChange={(e) => setTeamTag(e.target.value.toUpperCase())}
                  maxLength={12}
                  className="onyx-input font-mono uppercase"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--onyx-border)]">
                <button
                  type="button"
                  onClick={() => setCreateTeamModalOpen(false)}
                  className="onyx-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !teamName.trim()}
                  className="onyx-btn-primary"
                >
                  Create Team
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────── MODAL: ADD PLAYER TO TEAM ──────────────── */}
      {selectedTeamForAdd && (
        <div
          className="onyx-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedTeamForAdd(null);
          }}
        >
          <div className="onyx-modal onyx-modal-panel max-w-md w-full p-6" role="dialog" aria-modal="true">
            <div className="onyx-modal-heading mb-4">
              <div>
                <span className="onyx-modal-eyebrow">ROSTER RECRUITMENT</span>
                <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2 mt-1">
                  <UserPlus className="w-5 h-5 text-[var(--onyx-accent)]" />
                  Add Player to {selectedTeamForAdd.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedTeamForAdd(null)}
                className="onyx-icon-btn"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddMemberToTeam} className="space-y-4">
              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  Select from Organisation Players
                </label>
                <select
                  value={selectedMemberUserId}
                  onChange={(e) => {
                    setSelectedMemberUserId(e.target.value);
                    if (e.target.value) setCustomUserId("");
                  }}
                  className="onyx-input cursor-pointer"
                >
                  <option value="">-- Choose a player --</option>
                  {players
                    .filter((p) => !selectedTeamForAdd.members.some((m) => m.userId === p.userId))
                    .map((p) => (
                      <option key={p.userId} value={p.userId}>
                        {p.displayName || p.name} (@{p.gamerTag || "player"})
                      </option>
                    ))}
                </select>
              </div>

              <div className="text-center text-xs text-[var(--onyx-text-muted)] font-mono">OR</div>

              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  Enter Player User ID
                </label>
                <input
                  type="text"
                  placeholder="Paste user ID..."
                  value={customUserId}
                  onChange={(e) => {
                    setCustomUserId(e.target.value);
                    if (e.target.value) setSelectedMemberUserId("");
                  }}
                  className="onyx-input font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--onyx-border)]">
                <button
                  type="button"
                  onClick={() => setSelectedTeamForAdd(null)}
                  className="onyx-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || (!selectedMemberUserId && !customUserId.trim())}
                  className="onyx-btn-primary"
                >
                  Add to Roster
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────── MODAL: ADD ORG MEMBER / STAFF ──────────────── */}
      {addOrgMemberModalOpen && (
        <div
          className="onyx-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAddOrgMemberModalOpen(false);
          }}
        >
          <div className="onyx-modal onyx-modal-panel max-w-md w-full p-6" role="dialog" aria-modal="true">
            <div className="onyx-modal-heading mb-4">
              <div>
                <span className="onyx-modal-eyebrow">STAFF PROVISIONING</span>
                <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2 mt-1">
                  <ShieldCheck className="w-5 h-5 text-[var(--onyx-accent)]" />
                  Add Organisation Member
                </h3>
              </div>
              <button
                onClick={() => setAddOrgMemberModalOpen(false)}
                className="onyx-icon-btn"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddOrgMember} className="space-y-4">
              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  User Email or User ID *
                </label>
                <input
                  type="text"
                  placeholder="e.g. player@example.com or user uuid"
                  value={orgMemberIdentifier}
                  onChange={(e) => setOrgMemberIdentifier(e.target.value)}
                  className="onyx-input"
                  required
                />
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  Organisation Role
                </label>
                <select
                  value={orgMemberRole}
                  onChange={(e) => setOrgMemberRole(e.target.value)}
                  className="onyx-input cursor-pointer"
                >
                  <option value="participant">Participant / Player</option>
                  <option value="referee">Referee (Match Control)</option>
                  <option value="organiser">Organiser (Tournaments &amp; Events)</option>
                  <option value="volunteer">Volunteer (Operations)</option>
                  {isOwner ? (
                    <option value="admin">Administrator</option>
                  ) : (
                    <option value="admin" disabled>Administrator (Owner only)</option>
                  )}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--onyx-border)]">
                <button
                  type="button"
                  onClick={() => setAddOrgMemberModalOpen(false)}
                  className="onyx-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !orgMemberIdentifier.trim()}
                  className="onyx-btn-primary"
                >
                  Add Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
