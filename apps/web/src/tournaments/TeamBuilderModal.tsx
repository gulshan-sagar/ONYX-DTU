import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Users,
  X,
  Search,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Clock,
  Crown,
  Check,
  ShieldCheck,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { resolveAvatarSrc } from "../profile/avatarPresets";
import {
  formatTeamSizeRuleLabel,
  getValidTeamSizes,
  matchesTeamSizeRule,
  type TeamSizeRule,
} from "./teamRules";

export interface TeamBuilderTournament {
  id: string;
  eventId: string;
  name: string;
  game?: string;
  minTeamSize?: number | null;
  maxTeamSize?: number | null;
  settings?: Record<string, unknown> | null;
}

export interface ExistingTeamSummary {
  id: string;
  name: string;
  tag: string | null;
  eventId?: string | null;
  targetSize?: number | null;
  members: Array<{
    userId: string;
    displayName: string | null;
    gamerTag: string | null;
    role: string;
  }>;
}

interface CandidateUser {
  userId: string;
  displayName: string;
  gamerTag: string | null;
  avatarUrl: string | null;
  email?: string | null;
  alreadyInTeam: boolean;
  pendingInvite: boolean;
  inAnotherEventTeam: boolean;
}

interface TeamBuilderModalProps {
  organisationId: string;
  apiUrl: string;
  isStaff?: boolean;
  tournament?: TeamBuilderTournament | null;
  existingTeam?: ExistingTeamSummary | null;
  onClose: () => void;
  onTeamChanged: () => void;
  onRegisterTeam?: (teamId: string) => void;
}

export function TeamBuilderModal({
  organisationId,
  apiUrl,
  isStaff = false,
  tournament,
  existingTeam = null,
  onClose,
  onTeamChanged,
  onRegisterTeam,
}: TeamBuilderModalProps) {
  const minSize = tournament?.minTeamSize ?? 2;
  const maxSize = tournament?.maxTeamSize ?? 5;
  const rawRule = tournament?.settings?.teamSizeRule;
  const sizeRule: TeamSizeRule =
    rawRule === "even" || rawRule === "odd" ? rawRule : "any";
  const validSizes = getValidTeamSizes(minSize, maxSize, sizeRule);

  const [team, setTeam] = useState<ExistingTeamSummary | null>(existingTeam);
  const [teamName, setTeamName] = useState("");
  const [teamTag, setTeamTag] = useState("");
  const [targetSize, setTargetSize] = useState<number>(
    existingTeam?.targetSize || validSizes[0] || minSize,
  );
  const [creating, setCreating] = useState(false);

  // Live candidate search state
  const [searchQuery, setSearchQuery] = useState("");
  const [candidates, setCandidates] = useState<CandidateUser[]>([]);
  const [emailBlocked, setEmailBlocked] = useState(false);
  const [searching, setSearching] = useState(false);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const effectiveEventId = team?.eventId || tournament?.eventId || "";

  // Live debounced player search (non-staff: username/gamertag only; staff: email allowed)
  useEffect(() => {
    if (!team) return;
    const q = searchQuery.trim();
    if (q.length < 2) {
      setCandidates([]);
      setEmailBlocked(false);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q, teamId: team.id });
        if (effectiveEventId) params.set("eventId", effectiveEventId);
        const res = await fetch(
          `${apiUrl}/api/organisations/${organisationId}/teams/candidate-search?${params.toString()}`,
          { credentials: "include", signal: controller.signal },
        );
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setCandidates([]);
          setEmailBlocked(false);
          return;
        }
        setEmailBlocked(Boolean(data?.emailSearchBlocked));
        setCandidates(Array.isArray(data?.users) ? data.users : []);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setCandidates([]);
        }
      } finally {
        setSearching(false);
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, team, effectiveEventId, apiUrl, organisationId]);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    soundFX.playClick();
    setCreating(true);
    setMessage(null);
    try {
      const res = await fetch(`${apiUrl}/api/organisations/${organisationId}/teams`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: teamName.trim(),
          tag: teamTag.trim() || null,
          targetSize,
          ...(tournament ? { tournamentId: tournament.id, eventId: tournament.eventId } : {}),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Failed to create team.");
      }
      soundFX.playVictory();
      const created: ExistingTeamSummary = {
        id: data.team.id,
        name: data.team.name,
        tag: data.team.tag,
        eventId: data.team.eventId,
        targetSize: data.team.targetSize,
        members: [],
      };
      setTeam(created);
      setMessage({
        text: `Team "${created.name}" created! Search players below to send join invitations.`,
        type: "success",
      });
      window.dispatchEvent(new CustomEvent("onyx_teams_updated"));
      onTeamChanged();
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Failed to create team.",
        type: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleSendInvite = async (candidate: CandidateUser) => {
    if (!team) return;
    soundFX.playClick();
    setInvitingId(candidate.userId);
    setMessage(null);
    try {
      const res = await fetch(
        `${apiUrl}/api/organisations/${organisationId}/teams/${team.id}/invitations`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: candidate.userId }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Failed to send invitation.");
      }
      soundFX.playVictory();
      setCandidates((prev) =>
        prev.map((c) => (c.userId === candidate.userId ? { ...c, pendingInvite: true } : c)),
      );
      setMessage({
        text: `Invitation sent to ${candidate.displayName}! They can Approve or Deny from Notifications or My Teams & Rosters.`,
        type: "success",
      });
      window.dispatchEvent(new CustomEvent("onyx_teams_updated"));
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Could not send invite.",
        type: "error",
      });
    } finally {
      setInvitingId(null);
    }
  };

  const currentCount = team ? Math.max(1, team.members.length) : 0;
  const isEligibleForTournament = Boolean(
    team &&
      tournament &&
      currentCount >= minSize &&
      currentCount <= maxSize &&
      matchesTeamSizeRule(currentCount, sizeRule),
  );

  return createPortal(
    <div
      className="onyx-modal-backdrop fixed inset-0 z-[120] flex items-center justify-center p-4"
      style={{
        background: "rgba(5, 7, 12, 0.58)",
        backdropFilter: "blur(32px) saturate(165%)",
        WebkitBackdropFilter: "blur(32px) saturate(165%)",
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="onyx-modal-panel rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto onyx-tactile-scroll p-6 space-y-5"
        role="dialog"
        aria-modal="true"
        aria-label={team ? `Invite players to ${team.name}` : "Create team"}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--onyx-border)]">
          <div>
            {tournament && (
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--onyx-accent)] block">
                {tournament.name} · {formatTeamSizeRuleLabel(sizeRule)} ({minSize}–{maxSize})
              </span>
            )}
            <h3 className="text-lg font-bold text-[var(--onyx-text-primary)] flex items-center gap-2 mt-0.5">
              <Users className="w-5 h-5 text-[var(--onyx-accent)]" />
              {team ? `Build Roster: ${team.name}` : "Create Team for Tournament"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="onyx-icon-btn !w-8 !h-8"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {message && (
          <div
            className={`p-3 rounded-2xl border text-xs flex items-center gap-2 ${
              message.type === "success"
                ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
                : "bg-[var(--onyx-error-bg)] border-[var(--onyx-error-border)] text-[var(--onyx-error)]"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Step 1: Create Team Form */}
        {!team ? (
          <form onSubmit={handleCreateTeam} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  Team Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. DTU Phoenix"
                  className="onyx-input !rounded-full w-full"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                  Team Tag (Optional)
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={teamTag}
                  onChange={(e) => setTeamTag(e.target.value.toUpperCase())}
                  placeholder="e.g. PHX"
                  className="onyx-input !rounded-full w-full font-mono uppercase"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1">
                Total Number of Participants{" "}
                {tournament && (
                  <span className="text-[var(--onyx-accent)] font-mono">
                    ({formatTeamSizeRuleLabel(sizeRule)})
                  </span>
                )}
              </label>
              <div className="flex flex-wrap gap-2">
                {validSizes.map((sz) => {
                  const selected = targetSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setTargetSize(sz);
                      }}
                      className={`${
                        selected ? "onyx-btn-primary" : "onyx-btn-secondary"
                      } !rounded-full !px-4 !py-1.5 text-xs font-bold`}
                    >
                      {sz} Players
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-[var(--onyx-text-tertiary)] mt-1.5">
                {sizeRule === "even"
                  ? "This tournament requires an even number of players per team."
                  : sizeRule === "odd"
                    ? "This tournament requires an odd number of players per team."
                    : "Choose any allowed squad size between the tournament minimum and maximum."}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--onyx-border)]">
              <button type="button" onClick={onClose} className="onyx-btn-ghost px-4 py-2 text-xs">
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !teamName.trim()}
                className="onyx-btn-primary px-5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Team & Invite Players"}
              </button>
            </div>
          </form>
        ) : (
          /* Step 2: Real-Time Player Search & Invite */
          <div className="space-y-4 text-xs">
            <div
              className="p-3.5 rounded-2xl border flex items-center justify-between flex-wrap gap-2"
              style={{
                background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
              }}
            >
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[var(--onyx-highlight)]" />
                <strong className="text-[var(--onyx-text-primary)]">
                  {team.name}
                  {team.tag ? ` [${team.tag}]` : ""}
                </strong>
              </div>
              <span className="font-mono text-[11px] font-bold text-[var(--onyx-accent)]">
                {currentCount} / {team.targetSize || maxSize} Members
              </span>
            </div>

            <div>
              <label className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-secondary)] block mb-1.5">
                {isStaff
                  ? "Search Players by Username, Gamer Tag, or Email"
                  : "Search Players by Username or Gamer Tag"}
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--onyx-text-tertiary)] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoComplete="off"
                  name="onyx-team-candidate-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isStaff
                      ? "Type username, gamer tag, or email..."
                      : "Type username or gamer tag (no email)..."
                  }
                  className="onyx-input !rounded-full w-full !pl-10 !pr-4 py-2 text-xs"
                />
              </div>
            </div>

            {emailBlocked && (
              <div className="p-3 rounded-2xl bg-[var(--onyx-warning-bg)] border border-[var(--onyx-warning-border)] text-[var(--onyx-warning)] text-[11px] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  Search by username or gamer tag only — email search is restricted to staff.
                </span>
              </div>
            )}

            {searchQuery.trim().length >= 2 && !emailBlocked && (
              <div className="space-y-2 max-h-[240px] overflow-y-auto onyx-tactile-scroll pr-1">
                {searching ? (
                  <div className="p-4 text-center text-[var(--onyx-text-secondary)]">
                    Searching ONYX players...
                  </div>
                ) : candidates.length === 0 ? (
                  <div className="p-4 text-center text-[var(--onyx-text-secondary)]">
                    No matching ONYX players found.
                  </div>
                ) : (
                  candidates.map((cand) => {
                    const avatar = resolveAvatarSrc(cand.avatarUrl);
                    const disabled =
                      cand.alreadyInTeam ||
                      cand.pendingInvite ||
                      cand.inAnotherEventTeam ||
                      invitingId === cand.userId;
                    return (
                      <div
                        key={cand.userId}
                        className="p-3 rounded-2xl border flex items-center justify-between gap-2.5"
                        style={{
                          background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                          borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-[var(--onyx-accent-bg)] border border-[var(--onyx-accent)]/30 flex items-center justify-center font-bold text-[11px] text-[var(--onyx-accent)] overflow-hidden shrink-0">
                            {avatar ? (
                              <img src={avatar} alt="" className="w-full h-full object-cover" />
                            ) : (
                              (cand.displayName || "P")[0]?.toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--onyx-text-primary)] truncate">
                              {cand.displayName}
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] truncate">
                              {cand.gamerTag && (
                                <span className="font-mono text-[var(--onyx-accent)] font-semibold">
                                  @{cand.gamerTag}
                                </span>
                              )}
                              {cand.email && (
                                <span className="text-[var(--onyx-text-muted)] truncate">
                                  {cand.email}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {cand.alreadyInTeam ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)] inline-flex items-center gap-1 shrink-0">
                            <Check className="w-3 h-3" /> Joined
                          </span>
                        ) : cand.pendingInvite ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)] inline-flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3" /> Requested
                          </span>
                        ) : cand.inAnotherEventTeam ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold text-[var(--onyx-text-muted)] border border-[var(--onyx-border)] shrink-0">
                            In Event Team
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => handleSendInvite(cand)}
                            className="onyx-btn-primary !rounded-full !px-3 !py-1 !text-[11px] font-semibold shrink-0 inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <UserPlus className="w-3 h-3" />
                            {invitingId === cand.userId
                              ? "Sending..."
                              : "Request to Join Your Team"}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--onyx-border)] flex-wrap">
              <button type="button" onClick={onClose} className="onyx-btn-secondary px-4 py-2 text-xs">
                Done
              </button>
              {tournament && onRegisterTeam && (
                <button
                  type="button"
                  disabled={!isEligibleForTournament}
                  onClick={() => onRegisterTeam(team.id)}
                  className="onyx-btn-primary px-5 py-2 text-xs font-semibold disabled:opacity-50"
                  title={
                    isEligibleForTournament
                      ? "Register your eligible team now!"
                      : `Need ${minSize}–${maxSize} members (${formatTeamSizeRuleLabel(sizeRule)})`
                  }
                >
                  {isEligibleForTournament
                    ? `Register ${team.name} Now`
                    : `Need Eligible Roster (${minSize}–${maxSize}, ${formatTeamSizeRuleLabel(sizeRule)})`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
