import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Users,
  ShieldCheck,
  Plus,
  Trash2,
  UserPlus,
  Crown,
  Search,
  X,
  Lock,
  LogOut,
  ArrowRightLeft,
  Calendar,
  Mail,
} from "lucide-react";
import { FreeAgentsView } from "./FreeAgentsView";
import { TeamBuilderModal } from "../tournaments/TeamBuilderModal";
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
  eventId?: string | null;
  eventName?: string | null;
  eventLocked?: boolean;
  targetSize?: number | null;
  captainUserId: string;
  captainName?: string;
  captainGamerTag?: string | null;
  isCaptain?: boolean;
  members: TeamMember[];
  createdAt: string;
}

interface IncomingInvitation {
  id: string;
  teamId: string;
  teamName: string;
  teamTag: string | null;
  eventId: string | null;
  eventName: string | null;
  targetSize: number | null;
  currentMemberCount: number;
  eventLocked: boolean;
  inviterName: string;
  inviterGamerTag: string | null;
  message: string;
  createdAt: string;
}

interface SentInvitation {
  id: string;
  teamId: string;
  teamName: string;
  invitedUserId: string;
  displayName: string;
  gamerTag: string | null;
  status: string;
  createdAt: string;
}

interface EventOption {
  id: string;
  name: string;
  status: string;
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
  const normalizedRole = normalizeRole(userRole);
  const isOwner = normalizedRole === "owner";
  const isOwnerOrAdmin = normalizedRole === "owner" || normalizedRole === "admin";
  const isStaff = isOwnerOrAdmin || normalizedRole === "organiser";
  const effectiveTab = resolveEffectiveTeamsTab(initialTab, canManage);
  const [activeTab, setActiveTab] = useState<TeamsTab>(effectiveTab);
  const [myTeams, setMyTeams] = useState<Team[]>([]);
  const [allTeams, setAllTeams] = useState<Team[]>([]);
  const [incomingInvitations, setIncomingInvitations] = useState<IncomingInvitation[]>([]);
  const [sentInvitations, setSentInvitations] = useState<SentInvitation[]>([]);
  const [eventsList, setEventsList] = useState<EventOption[]>([]);
  const [players, setPlayers] = useState<OrgPlayer[]>([]);
  const [staffMembers, setStaffMembers] = useState<OrgMemberStaff[]>([]);
  const [_loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Create Team modal
  const [createTeamModalOpen, setCreateTeamModalOpen] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [teamTag, setTeamTag] = useState("");
  const [teamEventId, setTeamEventId] = useState("");
  const [teamTargetSize, setTeamTargetSize] = useState<number | "">("");

  // Team Builder / Invite Players modal (shared with Tournaments)
  const [inviteModalTeam, setInviteModalTeam] = useState<Team | null>(null);

  // Owner/Admin Reassign (Move) Member modal
  const [reassignTarget, setReassignTarget] = useState<{
    sourceTeam: Team;
    member: TeamMember;
  } | null>(null);
  const [reassignDestTeamId, setReassignDestTeamId] = useState("");

  // Add Member to Team modal (legacy direct add fallback)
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
      const [myTeamsRes, allTeamsRes, playersRes, invitesRes, eventsRes] = await Promise.all([
        api("/my-teams").catch(() => ({ teams: [] })),
        api("/teams").catch(() => ({ teams: [] })),
        api("/players").catch(() => ({ players: [] })),
        api("/team-invitations").catch(() => ({ incoming: [], sent: [] })),
        api("/events").catch(() => ({ events: [] })),
      ]);

      setMyTeams(myTeamsRes.teams || []);
      setAllTeams(allTeamsRes.teams || []);
      setPlayers(playersRes.players || []);
      setIncomingInvitations(invitesRes.incoming || []);
      setSentInvitations(invitesRes.sent || []);
      setEventsList(eventsRes.events || []);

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
    const handleRefresh = () => loadData();
    window.addEventListener("onyx_profile_updated", handleRefresh);
    window.addEventListener("onyx_teams_updated", handleRefresh);
    return () => {
      window.removeEventListener("onyx_profile_updated", handleRefresh);
      window.removeEventListener("onyx_teams_updated", handleRefresh);
    };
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
      const res = await api("/teams", {
        method: "POST",
        body: JSON.stringify({
          name: teamName.trim(),
          tag: teamTag.trim() || null,
          ...(teamEventId ? { eventId: teamEventId } : {}),
          ...(teamTargetSize !== "" ? { targetSize: Number(teamTargetSize) } : {}),
        }),
      });
      soundFX.playVictory();
      setMessage({
        text: `Team "${teamName.trim()}" created! Search players to invite teammates to your roster.`,
        type: "success",
      });
      setTeamName("");
      setTeamTag("");
      setTeamEventId("");
      setTeamTargetSize("");
      setCreateTeamModalOpen(false);
      window.dispatchEvent(new CustomEvent("onyx_teams_updated"));
      await loadData();
      if (res.team) {
        setInviteModalTeam({
          ...res.team,
          isCaptain: true,
          members: [],
        });
      }
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to create team", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  // Respond to Incoming Team Invitation (Approve / Deny)
  const handleRespondInvitation = async (
    inv: IncomingInvitation,
    decision: "accept" | "decline",
  ) => {
    soundFX.playClick();
    setRespondingInviteId(inv.id);
    setMessage(null);
    try {
      const res = await api(`/team-invitations/${inv.id}/respond`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      if (decision === "accept") {
        soundFX.playVictory();
        const extra =
          res.cancelledCompeting > 0
            ? ` (${res.cancelledCompeting} competing invite${res.cancelledCompeting > 1 ? "s" : ""} for this event automatically cancelled.)`
            : "";
        setMessage({
          text: `You joined "${inv.teamName}"!${extra}`,
          type: "success",
        });
      } else {
        setMessage({
          text: `Declined invitation from "${inv.teamName}". The captain has been notified.`,
          type: "success",
        });
      }
      window.dispatchEvent(new CustomEvent("onyx_teams_updated"));
      await loadData();
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Failed to respond to invitation.",
        type: "error",
      });
    } finally {
      setRespondingInviteId(null);
    }
  };

  // Member voluntarily leaves a team before event starts
  const handleLeaveTeam = async (team: Team) => {
    if (team.eventLocked) {
      setMessage({
        text: "Event has already started — you cannot leave unless an Owner or Admin removes you.",
        type: "error",
      });
      return;
    }
    if (!confirm(`Are you sure you want to leave "${team.name}"?`)) return;
    try {
      setActionLoading(true);
      await api(`/teams/${team.id}/leave`, { method: "DELETE" });
      setMessage({ text: `You left "${team.name}".`, type: "success" });
      window.dispatchEvent(new CustomEvent("onyx_teams_updated"));
      await loadData();
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Failed to leave team.",
        type: "error",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Owner / Admin moves a player to another team (allowed even after event starts)
  const handleReassignMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignTarget || !reassignDestTeamId) return;
    try {
      setActionLoading(true);
      const res = await api(`/teams/${reassignTarget.sourceTeam.id}/reassign-member`, {
        method: "POST",
        body: JSON.stringify({
          memberUserId: reassignTarget.member.userId,
          targetTeamId: reassignDestTeamId,
        }),
      });
      soundFX.playVictory();
      setMessage({ text: res.message || "Player reassigned to new team.", type: "success" });
      setReassignTarget(null);
      setReassignDestTeamId("");
      window.dispatchEvent(new CustomEvent("onyx_teams_updated"));
      await loadData();
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Failed to move player.",
        type: "error",
      });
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
          {/* Pending Team Invitations (shows ALL competing invites so the user chooses who to join) */}
          {incomingInvitations.length > 0 && (
            <div
              className="onyx-card p-4 sm:p-5 space-y-3"
              style={{
                borderColor: "color-mix(in srgb, var(--onyx-accent) 36%, rgba(255,255,255,0.20))",
                boxShadow:
                  "inset 0 2px 6px rgba(0,0,0,0.24), inset 0 -2px 14px color-mix(in srgb, var(--onyx-accent) 18%, transparent)",
              }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[var(--onyx-accent)]" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--onyx-text-primary)]">
                    Pending Team Invitations ({incomingInvitations.length})
                  </h2>
                </div>
                <span className="text-[10px] text-[var(--onyx-text-secondary)]">
                  One team per event — approving an invite cancels competing invites for that event.
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {incomingInvitations.map((inv) => {
                  const busy = respondingInviteId === inv.id;
                  return (
                    <div
                      key={inv.id}
                      className="p-3.5 rounded-2xl border flex flex-col justify-between gap-3"
                      style={{
                        background: "color-mix(in srgb, var(--onyx-text-primary) 5%, transparent)",
                        borderColor: "color-mix(in srgb, var(--onyx-text-primary) 14%, transparent)",
                      }}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="font-bold text-sm text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                            {inv.teamName}
                            {inv.teamTag && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)]">
                                [{inv.teamTag}]
                              </span>
                            )}
                          </div>
                          {inv.targetSize && (
                            <span className="text-[10px] font-mono font-bold text-[var(--onyx-accent)]">
                              {inv.currentMemberCount}/{inv.targetSize} members
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                          {inv.message}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap text-[10px] text-[var(--onyx-text-tertiary)]">
                          <span>
                            From{" "}
                            <strong className="text-[var(--onyx-text-primary)]">
                              {inv.inviterName}
                            </strong>
                            {inv.inviterGamerTag ? ` (@${inv.inviterGamerTag})` : ""}
                          </span>
                          {inv.eventName && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--onyx-info-bg)] text-[var(--onyx-info)] border border-[var(--onyx-info-border)] font-semibold">
                              <Calendar className="w-2.5 h-2.5" />
                              {inv.eventName}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-[var(--onyx-border-subtle)]">
                        <button
                          type="button"
                          disabled={busy || inv.eventLocked}
                          onClick={() => handleRespondInvitation(inv, "accept")}
                          className="onyx-btn-primary !rounded-full !px-4 !py-1.5 text-xs font-bold flex-1 disabled:opacity-50"
                        >
                          {busy ? "Processing..." : "Approve"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRespondInvitation(inv, "decline")}
                          className="onyx-btn-secondary !rounded-full !px-4 !py-1.5 text-xs font-semibold flex-1 disabled:opacity-50"
                        >
                          Deny
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-xs font-bold text-[var(--onyx-text-secondary)] uppercase tracking-wider">
                My Squads &amp; Captain Controls
              </h2>
              <p className="text-xs text-[var(--onyx-text-secondary)] mt-0.5">
                Create teams, invite teammates in real time, and manage roster member additions, leaves, or cuts.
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
            <div className="onyx-card p-10 text-center text-[var(--onyx-text-secondary)]">
              <Users className="w-9 h-9 mx-auto mb-2 text-[var(--onyx-text-tertiary)]" />
              <p className="text-sm font-semibold text-[var(--onyx-text-primary)]">You are not on any teams yet</p>
              <p className="text-xs mt-1 text-[var(--onyx-text-secondary)]">
                Found your own esports team or ask a captain to invite you to their roster.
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
              {myTeams.map((team) => {
                const pendingSent = sentInvitations.filter((s) => s.teamId === team.id);
                const amMember = team.members.some((m) => m.userId === currentUserId);
                return (
                <div
                  key={team.id}
                  className="onyx-card overflow-hidden flex flex-col justify-between transition-all"
                >
                  <div
                    className="p-4 border-b border-[var(--onyx-border)]"
                    style={{
                      background: "color-mix(in srgb, var(--onyx-text-primary) 3%, transparent)",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-base text-[var(--onyx-text-primary)]">{team.name}</span>
                          {team.tag && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.3)]">
                              [{team.tag}]
                            </span>
                          )}
                          {team.eventLocked && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)]">
                              <Lock className="w-2.5 h-2.5" /> LOCKED · Event Started
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-[11px] text-[var(--onyx-text-tertiary)] mt-1">
                          <span>Created {new Date(team.createdAt).toLocaleDateString()}</span>
                          {team.eventName && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--onyx-info-bg)] text-[var(--onyx-info)] border border-[var(--onyx-info-border)]">
                              <Calendar className="w-2.5 h-2.5" />
                              {team.eventName}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {team.isCaptain && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--onyx-highlight-bg)] text-[var(--onyx-highlight)] border border-[rgba(245,166,35,0.3)]">
                            <Crown className="w-3 h-3 text-[var(--onyx-highlight)]" /> Captain
                          </span>
                        )}
                        {!team.isCaptain && amMember && (
                          <button
                            type="button"
                            disabled={actionLoading || Boolean(team.eventLocked)}
                            onClick={() => handleLeaveTeam(team)}
                            title={
                              team.eventLocked
                                ? "Event has started — only an Owner or Admin can remove you now."
                                : "Leave this team before the event starts"
                            }
                            className="onyx-btn-secondary !rounded-full !px-2.5 !py-1 text-[10px] font-semibold inline-flex items-center gap-1 disabled:opacity-45"
                          >
                            <LogOut className="w-3 h-3" />
                            {team.eventLocked ? "Roster Locked" : "Leave Team"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Roster list */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-[var(--onyx-text-secondary)] font-semibold uppercase tracking-wider">
                      <span>
                        Roster ({team.members.length}
                        {team.targetSize ? ` / ${team.targetSize}` : ""})
                      </span>
                      {(team.isCaptain || isOwnerOrAdmin) && (
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playClick();
                              setInviteModalTeam(team);
                            }}
                            className="text-[var(--onyx-accent)] hover:underline inline-flex items-center gap-1 text-xs font-semibold capitalize"
                          >
                            <UserPlus className="w-3.5 h-3.5" /> Invite Players
                          </button>
                          {team.isCaptain && isOwnerOrAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                soundFX.playClick();
                                setSelectedTeamForAdd(team);
                                setSelectedMemberUserId("");
                                setCustomUserId("");
                              }}
                              className="text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] inline-flex items-center gap-1 text-[11px] font-medium capitalize"
                              title="Direct add (Staff)"
                            >
                              Direct Add
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div
                      className="divide-y divide-[var(--onyx-border-subtle)] border rounded-2xl overflow-hidden"
                      style={{
                        background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                        borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                      }}
                    >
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

                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] uppercase font-semibold text-[var(--onyx-text-tertiary)] mr-1">
                              {m.role}
                            </span>
                            {isOwnerOrAdmin && m.role !== "captain" && allTeams.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundFX.playClick();
                                  setReassignTarget({ sourceTeam: team, member: m });
                                  setReassignDestTeamId("");
                                }}
                                className="p-1 text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-accent)] rounded transition"
                                title="Move player to another team (Owner/Admin)"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {((team.isCaptain && !team.eventLocked) || isOwnerOrAdmin) &&
                              m.role !== "captain" && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMemberFromTeam(team.id, m.userId)}
                                  className="p-1 text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-error)] rounded transition"
                                  title={
                                    isOwnerOrAdmin && team.eventLocked
                                      ? "Kick player (Owner/Admin override)"
                                      : "Remove member"
                                  }
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {pendingSent.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--onyx-text-tertiary)]">
                          Pending:
                        </span>
                        {pendingSent.map((s) => (
                          <span
                            key={s.id}
                            className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)]"
                          >
                            {s.displayName}
                            {s.gamerTag ? ` (@${s.gamerTag})` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
              })}
            </div>
          )}

          {/* All Teams Section */}
          <div className="pt-4 border-t border-[var(--onyx-border)]">
            <h3 className="text-xs font-bold text-[var(--onyx-text-secondary)] uppercase tracking-wider mb-3">
              All Organisation Teams ({allTeams.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {allTeams.map((t) => (
                <div key={t.id} className="onyx-card p-3.5 text-xs space-y-2 transition">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5 flex-wrap">
                        <span className="truncate">{t.name}</span>
                        {t.tag && <span className="text-[var(--onyx-accent)] font-mono">[{t.tag}]</span>}
                      </div>
                      <div className="text-[11px] text-[var(--onyx-text-secondary)] mt-0.5">
                        Captain: <span className="text-[var(--onyx-text-primary)] font-medium">{t.captainName || "Captain"}</span>
                      </div>
                    </div>
                    {t.eventLocked && (
                      <span
                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)] shrink-0"
                        title="Event has started"
                      >
                        <Lock className="w-2.5 h-2.5" /> Locked
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap text-[10px] text-[var(--onyx-text-tertiary)]">
                    <span className="font-mono">
                      {t.members.length}
                      {t.targetSize ? `/${t.targetSize}` : ""} player(s)
                    </span>
                    {t.eventName && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[var(--onyx-info-bg)] text-[var(--onyx-info)] border border-[var(--onyx-info-border)]">
                        <Calendar className="w-2.5 h-2.5" />
                        {t.eventName}
                      </span>
                    )}
                  </div>

                  {isOwnerOrAdmin && t.members.length > 0 && (
                    <div className="pt-2 border-t border-[var(--onyx-border-subtle)] space-y-1">
                      {t.members.map((m) => (
                        <div key={m.userId} className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="truncate text-[var(--onyx-text-secondary)]">
                            {m.displayName || "Player"}
                            {m.role === "captain" ? " (C)" : ""}
                          </span>
                          {m.role !== "captain" && (
                            <div className="flex items-center gap-1 shrink-0">
                              {allTeams.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundFX.playClick();
                                    setReassignTarget({ sourceTeam: t, member: m });
                                    setReassignDestTeamId("");
                                  }}
                                  className="p-0.5 text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-accent)]"
                                  title="Move player to another team"
                                >
                                  <ArrowRightLeft className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveMemberFromTeam(t.id, m.userId)}
                                className="p-0.5 text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-error)]"
                                title="Kick player (Owner/Admin override)"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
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
                className="onyx-input !rounded-full w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <span className="text-xs font-medium text-[var(--onyx-text-secondary)]">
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
                className="onyx-card p-5 cursor-pointer group flex flex-col justify-between transition-all hover:border-[var(--onyx-accent)]"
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
                      <span
                        className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider text-[var(--onyx-text-secondary)] border"
                        style={{
                          background: "color-mix(in srgb, var(--onyx-text-primary) 5%, transparent)",
                          borderColor: "color-mix(in srgb, var(--onyx-text-primary) 12%, transparent)",
                        }}
                      >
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

          <div className="onyx-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead
                  className="text-[var(--onyx-text-secondary)] border-b border-[var(--onyx-border)] text-[11px] uppercase tracking-wider font-semibold"
                  style={{
                    background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                  }}
                >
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
                              className="onyx-select !rounded-full px-3 py-1 text-xs cursor-pointer"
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
      {createTeamModalOpen &&
        createPortal(
          <div
            className="onyx-modal-backdrop fixed inset-0 z-[120] flex items-center justify-center p-4"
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

                {eventsList.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                        Event (Optional)
                      </label>
                      <select
                        value={teamEventId}
                        onChange={(e) => setTeamEventId(e.target.value)}
                        className="onyx-select w-full cursor-pointer"
                      >
                        <option value="">Any / Unbound</option>
                        {eventsList.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                        Target Squad Size
                      </label>
                      <input
                        type="number"
                        min={2}
                        max={20}
                        placeholder="e.g. 2, 4, 5"
                        value={teamTargetSize}
                        onChange={(e) =>
                          setTeamTargetSize(e.target.value === "" ? "" : Number(e.target.value))
                        }
                        className="onyx-input"
                      />
                    </div>
                  </div>
                )}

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
                    Create &amp; Invite Players
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ──────────────── MODAL: OWNER/ADMIN MOVE (REASSIGN) PLAYER ──────────────── */}
      {reassignTarget &&
        createPortal(
          <div
            className="onyx-modal-backdrop fixed inset-0 z-[120] flex items-center justify-center p-4"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setReassignTarget(null);
            }}
          >
            <div className="onyx-modal onyx-modal-panel max-w-md w-full p-6" role="dialog" aria-modal="true">
              <div className="onyx-modal-heading mb-4">
                <div>
                  <span className="onyx-modal-eyebrow">OWNER / ADMIN OVERRIDE</span>
                  <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2 mt-1">
                    <ArrowRightLeft className="w-4 h-4 text-[var(--onyx-accent)]" />
                    Move {reassignTarget.member.displayName || "Player"}
                  </h3>
                </div>
                <button
                  onClick={() => setReassignTarget(null)}
                  className="onyx-icon-btn"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleReassignMember} className="space-y-4 text-xs">
                <p className="text-[var(--onyx-text-secondary)]">
                  Moving{" "}
                  <strong className="text-[var(--onyx-text-primary)]">
                    {reassignTarget.member.displayName || "Player"}
                  </strong>{" "}
                  from{" "}
                  <strong className="text-[var(--onyx-text-primary)]">
                    {reassignTarget.sourceTeam.name}
                  </strong>
                  . This override works even after an event has started.
                </p>

                <div>
                  <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                    Destination Team *
                  </label>
                  <select
                    required
                    value={reassignDestTeamId}
                    onChange={(e) => setReassignDestTeamId(e.target.value)}
                    className="onyx-select w-full cursor-pointer"
                  >
                    <option value="">-- Select target team --</option>
                    {allTeams
                      .filter((t) => t.id !== reassignTarget.sourceTeam.id)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                          {t.tag ? ` [${t.tag}]` : ""}
                          {t.eventName ? ` · ${t.eventName}` : ""} ({t.members.length} members)
                        </option>
                      ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--onyx-border)]">
                  <button
                    type="button"
                    onClick={() => setReassignTarget(null)}
                    className="onyx-btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading || !reassignDestTeamId}
                    className="onyx-btn-primary"
                  >
                    {actionLoading ? "Moving..." : "Move Player"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ──────────────── MODAL: LIVE PLAYER SEARCH & INVITE (SHARED WITH TOURNAMENTS) ──────────────── */}
      {inviteModalTeam && (
        <TeamBuilderModal
          organisationId={organisationId}
          apiUrl={apiUrl}
          isStaff={isStaff}
          existingTeam={inviteModalTeam}
          onClose={() => setInviteModalTeam(null)}
          onTeamChanged={() => {
            loadData();
          }}
        />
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
