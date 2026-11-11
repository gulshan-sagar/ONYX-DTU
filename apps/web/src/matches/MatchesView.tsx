import { useEffect, useState, useMemo } from "react";
import {
  Swords,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Gamepad2,
  Send,
  Check,
  History,
  X,
  RefreshCw,
  Trophy,
  Layers,
  ShieldCheck,
  Radio,
  Sliders,
} from "lucide-react";
import { resolveAvatarSrc } from "../profile/avatarPresets";
import { openPlayerProfile } from "../profile/playerProfileStore";
import { soundFX } from "../audio/soundFX";
import { canVerifyMatches } from "../auth/permissions";

interface Participant {
  id?: string;
  slot: number;
  registrationId: string | null;
  seed: number | null;
  isWinner: boolean | null;
  teamName: string | null;
  participantName?: string | null;
  playerName?: string | null;
  gamerTag: string | null;
  avatarUrl?: string | null;
}

interface MatchResult {
  status: string;
  winnerRegistrationId: string | null;
  scoreData: Record<string, unknown>;
  notes: string | null;
}

interface AuditEntry {
  id: string;
  action: string;
  reason: string | null;
  performedByUserId: string;
  createdAt: string;
}

interface Match {
  id: string;
  matchNumber: number;
  status: string;
  stationName: string | null;
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  roundNumber: number;
  roundName: string | null;
  notes: string | null;
  participants: Participant[];
  result: MatchResult | null;
  auditHistory?: AuditEntry[];
}

interface Tournament {
  id: string;
  name: string;
  game: string;
  format: string;
}

interface MatchesViewProps {
  organisationId: string;
  apiUrl: string;
  userRole?: string;
  initialTournamentId?: string | null;
  initialMatchId?: string | null;
}

export function MatchesView({
  organisationId,
  apiUrl,
  userRole,
  initialTournamentId,
  initialMatchId,
}: MatchesViewProps) {
  const canVerify = canVerifyMatches(userRole);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>(initialTournamentId || "");
  const [matches, setMatches] = useState<Match[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [loading, setLoading] = useState(false);
  const [activeMatch, setActiveMatch] = useState<Match | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Form states for match modal
  const [stationName, setStationName] = useState("");
  const [matchNotes, setMatchNotes] = useState("");
  // Score form states
  const [p1Score, setP1Score] = useState<number>(0);
  const [p2Score, setP2Score] = useState<number>(0);
  const [extraTime, setExtraTime] = useState(false);
  const [penaltyShootout, setPenaltyShootout] = useState(false);
  const [p1Pens, setP1Pens] = useState<number>(0);
  const [p2Pens, setP2Pens] = useState<number>(0);
  // Walkover & Dispute states
  const [walkoverWinnerId, setWalkoverWinnerId] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [activeActionTab, setActiveActionTab] = useState<"score" | "schedule" | "walkover" | "dispute">("score");

  const currentTournament = tournaments.find((t) => t.id === selectedTournamentId);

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

  const loadTournaments = async () => {
    try {
      const res = await api("/tournaments");
      setTournaments(res.tournaments || []);
      if (res.tournaments?.length && !selectedTournamentId) {
        setSelectedTournamentId(res.tournaments[0].id);
      }
    } catch {
      // ignore
    }
  };

  const loadMatches = async (tournamentId: string) => {
    if (!tournamentId) return;
    try {
      setLoading(true);
      const res = await api(`/tournaments/${tournamentId}/matches`);
      setMatches(res.matches || []);
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : "Failed to load matches", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const openMatchDetail = async (matchId: string) => {
    if (!selectedTournamentId) return;
    try {
      const res = await api(`/tournaments/${selectedTournamentId}/matches/${matchId}`);
      const m: Match = res.match;
      setActiveMatch(m);
      setStationName(m.stationName || "");
      setMatchNotes(m.notes || "");

      // Pre-fill existing score if available
      if (m.result?.scoreData) {
        const sd = m.result.scoreData;
        if ("participant1Goals" in sd) {
          setP1Score(Number(sd.participant1Goals) || 0);
          setP2Score(Number(sd.participant2Goals) || 0);
          setExtraTime(Boolean(sd.extraTime));
          setPenaltyShootout(Boolean(sd.penaltyShootout));
          setP1Pens(Number(sd.participant1PenaltyGoals) || 0);
          setP2Pens(Number(sd.participant2PenaltyGoals) || 0);
        } else if ("participant1Wins" in sd) {
          setP1Score(Number(sd.participant1Wins) || 0);
          setP2Score(Number(sd.participant2Wins) || 0);
        }
      } else {
        setP1Score(0);
        setP2Score(0);
        setExtraTime(false);
        setPenaltyShootout(false);
      }

      setModalOpen(true);
      setFeedback(null);
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : "Failed to open match", type: "error" });
    }
  };

  useEffect(() => {
    loadTournaments();
  }, [organisationId]);

  useEffect(() => {
    if (selectedTournamentId) {
      loadMatches(selectedTournamentId);
    }
  }, [selectedTournamentId]);

  useEffect(() => {
    if (initialMatchId && selectedTournamentId) {
      openMatchDetail(initialMatchId);
    }
  }, [initialMatchId, selectedTournamentId]);

  // Operational metrics summary
  const metrics = useMemo(() => {
    const total = matches.length;
    const inProgress = matches.filter((m) => m.status === "in_progress").length;
    const ready = matches.filter((m) => m.status === "ready").length;
    const completed = matches.filter((m) => m.status === "completed").length;
    const scheduled = matches.filter((m) => m.status === "scheduled" || m.status === "pending").length;
    const disputed = matches.filter((m) => m.status === "disputed" || m.result?.status === "disputed").length;
    const activeStations = new Set(
      matches
        .filter((m) => (m.status === "in_progress" || m.status === "ready") && m.stationName)
        .map((m) => m.stationName)
    ).size;

    return { total, inProgress, ready, completed, scheduled, disputed, activeStations };
  }, [matches]);

  // Filter matches
  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (statusFilter === "all") return true;
      if (statusFilter === "in_progress" || statusFilter === "active") {
        return m.status === "in_progress" || m.status === "ready";
      }
      if (statusFilter === "scheduled") {
        return m.status === "scheduled" || m.status === "pending";
      }
      if (statusFilter === "completed") {
        return m.status === "completed";
      }
      if (statusFilter === "disputed") {
        return m.status === "disputed" || m.result?.status === "disputed";
      }
      return m.status === statusFilter;
    });
  }, [matches, statusFilter]);

  // Action handlers
  const handleSchedule = async () => {
    if (!activeMatch || !canVerify) return;
    try {
      setActionLoading(true);
      await api(`/tournaments/${selectedTournamentId}/matches/${activeMatch.id}/schedule`, {
        method: "PATCH",
        body: JSON.stringify({ stationName: stationName || null, notes: matchNotes || null }),
      });
      soundFX.playClick();
      setFeedback({ text: "Station and schedule updated successfully!", type: "success" });
      await loadMatches(selectedTournamentId);
      await openMatchDetail(activeMatch.id);
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : "Schedule update failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleStartMatch = async () => {
    if (!activeMatch || !canVerify) return;
    try {
      setActionLoading(true);
      await api(`/tournaments/${selectedTournamentId}/matches/${activeMatch.id}/start`, { method: "POST" });
      soundFX.playClick();
      setFeedback({ text: "Match is now LIVE in progress!", type: "success" });
      await loadMatches(selectedTournamentId);
      await openMatchDetail(activeMatch.id);
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : "Failed to start match", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleSubmitScore = async () => {
    if (!activeMatch || !currentTournament) return;
    try {
      setActionLoading(true);
      let scoreData: Record<string, unknown> = {};

      if (currentTournament.game === "fc26") {
        scoreData = {
          participant1Goals: Number(p1Score),
          participant2Goals: Number(p2Score),
          extraTime,
          penaltyShootout,
          participant1PenaltyGoals: penaltyShootout ? Number(p1Pens) : undefined,
          participant2PenaltyGoals: penaltyShootout ? Number(p2Pens) : undefined,
        };
      } else {
        scoreData = {
          participant1Wins: Number(p1Score),
          participant2Wins: Number(p2Score),
        };
      }

      await api(`/tournaments/${selectedTournamentId}/matches/${activeMatch.id}/submit-result`, {
        method: "POST",
        body: JSON.stringify({ scoreData }),
      });

      soundFX.playPredict();
      setFeedback({ text: "Score submitted successfully! Ready for admin verification.", type: "success" });
      await loadMatches(selectedTournamentId);
      await openMatchDetail(activeMatch.id);
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : "Score submission failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleVerifyResult = async () => {
    if (!activeMatch || !canVerify) return;
    try {
      setActionLoading(true);
      const res = await api(`/tournaments/${selectedTournamentId}/matches/${activeMatch.id}/verify-result`, {
        method: "POST",
      });
      soundFX.playVictory();
      setFeedback({
        text: `Result officially verified! ${res.progression?.advanced ? "Winner advanced in bracket." : ""}`,
        type: "success",
      });
      await loadMatches(selectedTournamentId);
      await openMatchDetail(activeMatch.id);
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : "Verification failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleWalkover = async () => {
    if (!activeMatch || !walkoverWinnerId || !canVerify) return;
    try {
      setActionLoading(true);
      await api(`/tournaments/${selectedTournamentId}/matches/${activeMatch.id}/walkover`, {
        method: "POST",
        body: JSON.stringify({
          winnerRegistrationId: walkoverWinnerId,
          reason: "Opponent forfeit / no-show",
        }),
      });
      soundFX.playVictory();
      setFeedback({ text: "Walkover recorded and officially verified. Winner advanced!", type: "success" });
      await loadMatches(selectedTournamentId);
      await openMatchDetail(activeMatch.id);
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : "Walkover failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDispute = async () => {
    if (!activeMatch || !disputeReason) return;
    try {
      setActionLoading(true);
      await api(`/tournaments/${selectedTournamentId}/matches/${activeMatch.id}/dispute`, {
        method: "POST",
        body: JSON.stringify({ reason: disputeReason }),
      });
      setFeedback({ text: "Dispute submitted and match progression locked for official review.", type: "success" });
      setDisputeReason("");
      await loadMatches(selectedTournamentId);
      await openMatchDetail(activeMatch.id);
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : "Dispute failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  // Helper to extract participant display score for card
  const getParticipantScore = (m: Match, slot: number): string | number | null => {
    if (!m.result?.scoreData) return null;
    const sd = m.result.scoreData;
    if (slot === 1) {
      if (typeof sd.participant1Goals === "number") {
        let text = String(sd.participant1Goals);
        if (sd.penaltyShootout && typeof sd.participant1PenaltyGoals === "number") {
          text += ` (${sd.participant1PenaltyGoals}p)`;
        }
        return text;
      }
      if (typeof sd.participant1Wins === "number") {
        return sd.participant1Wins;
      }
    }
    if (slot === 2) {
      if (typeof sd.participant2Goals === "number") {
        let text = String(sd.participant2Goals);
        if (sd.penaltyShootout && typeof sd.participant2PenaltyGoals === "number") {
          text += ` (${sd.participant2PenaltyGoals}p)`;
        }
        return text;
      }
      if (typeof sd.participant2Wins === "number") {
        return sd.participant2Wins;
      }
    }
    return null;
  };

  const filterTabs = [
    { id: "all", label: "All Matches", count: metrics.total },
    { id: "scheduled", label: "Scheduled", count: metrics.scheduled },
    { id: "in_progress", label: "Live & Ready", count: metrics.inProgress + metrics.ready },
    { id: "completed", label: "Completed", count: metrics.completed },
    { id: "disputed", label: "Disputed", count: metrics.disputed },
  ];

  return (
    <div className="onyx-page-transition space-y-6">
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--onyx-border)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.2)]">
              Competition Operations
            </span>
            {currentTournament && (
              <span className="text-xs text-[var(--onyx-text-tertiary)] flex items-center gap-1">
                • <strong className="text-[var(--onyx-text-primary)] uppercase">{currentTournament.game}</strong>
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--onyx-text-primary)] flex items-center gap-2.5 mt-1">
            <Swords className="w-6 h-6 text-[var(--onyx-accent)]" />
            Match Operations & Scoring
          </h1>
          <p className="text-xs text-[var(--onyx-text-secondary)] mt-1">
            Real-time station dispatch, game-specific score recording, referee verification, and dispute resolution.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              soundFX.playClick();
              if (selectedTournamentId) loadMatches(selectedTournamentId);
            }}
            disabled={loading}
            className="onyx-btn-secondary text-xs"
            title="Reload tournament matches"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* 2. Operational Metrics Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-[var(--onyx-text-tertiary)] tracking-wider">Total Matches</div>
            <div className="text-lg font-bold text-[var(--onyx-text-primary)] leading-tight">{metrics.total}</div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[rgba(255,38,63,0.15)] text-[var(--onyx-accent)] shrink-0">
            <Radio className="w-4 h-4 onyx-beacon-live" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-[var(--onyx-text-tertiary)] tracking-wider">Live & Ready</div>
            <div className="text-lg font-bold text-[var(--onyx-accent)] leading-tight">
              {metrics.inProgress + metrics.ready}
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-[var(--onyx-text-tertiary)] tracking-wider">Completed</div>
            <div className="text-lg font-bold text-[var(--onyx-success)] leading-tight">{metrics.completed}</div>
          </div>
        </div>

        <div
          className={`p-3.5 rounded-xl border flex items-center gap-3 ${
            metrics.disputed > 0
              ? "border-[var(--onyx-warning-border)] bg-[var(--onyx-warning-bg)]/20"
              : "border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)]"
          }`}
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              metrics.disputed > 0
                ? "bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)]"
                : "bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-tertiary)]"
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-[var(--onyx-text-tertiary)] tracking-wider">Disputed</div>
            <div
              className={`text-lg font-bold leading-tight ${
                metrics.disputed > 0 ? "text-[var(--onyx-warning)]" : "text-[var(--onyx-text-primary)]"
              }`}
            >
              {metrics.disputed}
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] shrink-0">
            <Gamepad2 className="w-4 h-4 text-[var(--onyx-accent)]" />
          </div>
          <div>
            <div className="text-[10px] uppercase font-bold text-[var(--onyx-text-tertiary)] tracking-wider">Stations In Use</div>
            <div className="text-lg font-bold text-[var(--onyx-text-primary)] leading-tight">{metrics.activeStations}</div>
          </div>
        </div>
      </div>

      {/* 3. Feedback Notification Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between border ${
            feedback.type === "success"
              ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
              : "bg-[var(--onyx-error-bg)] border-[var(--onyx-error-border)] text-[var(--onyx-error)]"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span className="font-medium">{feedback.text}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-xs underline hover:opacity-80 transition cursor-pointer ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4. Controls Bar: Tournament Selector & Filter Pills */}
      <div className="p-4 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-sm">
        {/* Tournament Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <label className="text-xs font-bold text-[var(--onyx-text-secondary)] tracking-wider uppercase flex items-center gap-1.5 shrink-0">
            <Trophy className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
            Tournament:
          </label>
          <select
            value={selectedTournamentId}
            onChange={(e) => {
              soundFX.playClick();
              setSelectedTournamentId(e.target.value);
            }}
            className="bg-[var(--onyx-bg-input)] border border-[var(--onyx-border)] text-[var(--onyx-text-primary)] text-xs rounded-xl px-3.5 py-2 focus:border-[var(--onyx-accent)] focus:outline-none transition font-medium min-w-[220px]"
          >
            {tournaments.map((t) => (
              <option key={t.id} value={t.id} className="bg-[var(--onyx-bg-surface)] text-[var(--onyx-text-primary)]">
                {t.name} ({t.game.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        {/* Filter Pills with Badge Counts */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {filterTabs.map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  soundFX.playClick();
                  setStatusFilter(tab.id);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition flex items-center gap-2 whitespace-nowrap cursor-pointer border ${
                  isActive
                    ? "bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border-[rgba(255,38,63,0.3)] shadow-xs"
                    : "border-transparent text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    isActive
                      ? "bg-[var(--onyx-accent)] text-white font-bold"
                      : "bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-tertiary)]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. Match Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5">
        {filteredMatches.map((m) => {
          const p1 = m.participants.find((p) => p.slot === 1);
          const p2 = m.participants.find((p) => p.slot === 2);
          const isLive = m.status === "in_progress";
          const isDisputed = m.status === "disputed" || m.result?.status === "disputed";
          const isCompleted = m.status === "completed";
          const score1 = getParticipantScore(m, 1);
          const score2 = getParticipantScore(m, 2);

          return (
            <div
              key={m.id}
              className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between onyx-living-bulge ${
                isLive
                  ? "border-[var(--onyx-accent)] shadow-[0_4px_20px_rgba(255,38,63,0.15)] bg-[var(--onyx-bg-surface)]"
                  : isDisputed
                  ? "border-[var(--onyx-warning-border)] bg-[var(--onyx-bg-surface)]"
                  : "border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] hover:border-[var(--onyx-border-strong)] hover:shadow-md"
              }`}
            >
              <div>
                {/* Card Top: Number, Round & Status Badge */}
                <div className="flex items-center justify-between text-xs text-[var(--onyx-text-secondary)] mb-3 pb-2.5 border-b border-[var(--onyx-border-subtle)]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[var(--onyx-text-primary)]">Match #{m.matchNumber}</span>
                    <span className="text-[var(--onyx-text-tertiary)] font-normal">
                      · {m.roundName || `Round ${m.roundNumber}`}
                    </span>
                  </div>

                  <div>
                    {isCompleted ? (
                      <span className="onyx-badge onyx-badge-success text-[10px]">
                        <CheckCircle2 className="w-3 h-3" /> COMPLETED
                      </span>
                    ) : isLive ? (
                      <span
                        className="onyx-badge text-[10px]"
                        style={{
                          background: "rgba(120, 170, 164, 0.16)",
                          color: "var(--onyx-accent)",
                          border: "1px solid rgba(120, 170, 164, 0.35)",
                        }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full animate-pulse bg-[var(--onyx-accent)]" />
                        LIVE NOW
                      </span>
                    ) : isDisputed ? (
                      <span className="onyx-badge onyx-badge-error text-[10px]">
                        <AlertTriangle className="w-3 h-3" /> DISPUTED
                      </span>
                    ) : m.status === "ready" ? (
                      <span className="onyx-badge onyx-badge-info text-[10px]">READY</span>
                    ) : (
                      <span
                        className="onyx-badge text-[10px]"
                        style={{
                          background: "var(--onyx-bg-elevated)",
                          color: "var(--onyx-text-tertiary)",
                          border: "1px solid var(--onyx-border)",
                        }}
                      >
                        <Clock className="w-3 h-3" /> {m.status.toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>

                {/* Competitors & Score Rows */}
                <div className="space-y-1.5 mb-4">
                  {/* Competitor 1 */}
                  <div
                    onClick={() => {
                      if (p1 && (p1.participantName || p1.playerName || p1.gamerTag || p1.teamName)) {
                        soundFX.playClick();
                        openPlayerProfile({
                          displayName: p1.participantName || p1.playerName || p1.teamName || p1.gamerTag || "Player 1",
                          gamerTag: p1.gamerTag,
                          avatarUrl: p1.avatarUrl,
                        });
                      }
                    }}
                    className={`flex items-center justify-between p-2.5 rounded-xl text-xs cursor-pointer group/p1 transition-all duration-150 border ${
                      p1?.isWinner
                        ? "border-[rgba(255,38,63,0.35)] shadow-xs"
                        : "border-[var(--onyx-border-subtle)] hover:border-[var(--onyx-border)]"
                    }`}
                    style={{
                      background: p1?.isWinner ? "var(--onyx-accent-bg)" : "var(--onyx-bg-elevated)",
                      color: p1?.isWinner ? "var(--onyx-accent)" : "var(--onyx-text-primary)",
                    }}
                    title={p1 ? "Click to view competitor esports profile" : undefined}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-6 h-6 rounded-full overflow-hidden flex items-center justify-center font-bold text-[10px] shrink-0 border border-[var(--onyx-border)]"
                        style={{
                          background: "var(--onyx-bg-surface)",
                          color: "var(--onyx-text-secondary)",
                        }}
                      >
                        {resolveAvatarSrc(p1?.avatarUrl) ? (
                          <img src={resolveAvatarSrc(p1?.avatarUrl)!} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (p1?.gamerTag || p1?.playerName || p1?.teamName || "1").slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <span
                        className={`truncate ${
                          p1?.isWinner ? "font-semibold text-[var(--onyx-accent)]" : "font-medium text-[var(--onyx-text-primary)]"
                        } group-hover/p1:underline`}
                      >
                        {p1?.teamName || p1?.gamerTag || p1?.playerName || (m.status === "bye" ? "BYE" : "TBD")}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      {score1 !== null && (
                        <span
                          className="font-mono font-bold text-xs px-2 py-0.5 rounded-md border"
                          style={{
                            background: p1?.isWinner ? "rgba(255,38,63,0.15)" : "var(--onyx-bg-surface)",
                            borderColor: p1?.isWinner ? "rgba(255,38,63,0.3)" : "var(--onyx-border)",
                            color: p1?.isWinner ? "var(--onyx-accent)" : "var(--onyx-text-primary)",
                          }}
                        >
                          {score1}
                        </span>
                      )}
                      {p1?.isWinner && <CheckCircle2 className="w-4 h-4 text-[var(--onyx-accent)] shrink-0" />}
                    </div>
                  </div>

                  {/* VS divider */}
                  <div className="flex items-center justify-center -my-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--onyx-text-muted)]">
                    <span>vs</span>
                  </div>

                  {/* Competitor 2 */}
                  <div
                    onClick={() => {
                      if (p2 && (p2.participantName || p2.playerName || p2.gamerTag || p2.teamName)) {
                        soundFX.playClick();
                        openPlayerProfile({
                          displayName: p2.participantName || p2.playerName || p2.teamName || p2.gamerTag || "Player 2",
                          gamerTag: p2.gamerTag,
                          avatarUrl: p2.avatarUrl,
                        });
                      }
                    }}
                    className={`flex items-center justify-between p-2.5 rounded-xl text-xs cursor-pointer group/p2 transition-all duration-150 border ${
                      p2?.isWinner
                        ? "border-[rgba(255,38,63,0.35)] shadow-xs"
                        : "border-[var(--onyx-border-subtle)] hover:border-[var(--onyx-border)]"
                    }`}
                    style={{
                      background: p2?.isWinner ? "var(--onyx-accent-bg)" : "var(--onyx-bg-elevated)",
                      color: p2?.isWinner ? "var(--onyx-accent)" : "var(--onyx-text-primary)",
                    }}
                    title={p2 ? "Click to view competitor esports profile" : undefined}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-6 h-6 rounded-full overflow-hidden flex items-center justify-center font-bold text-[10px] shrink-0 border border-[var(--onyx-border)]"
                        style={{
                          background: "var(--onyx-bg-surface)",
                          color: "var(--onyx-text-secondary)",
                        }}
                      >
                        {resolveAvatarSrc(p2?.avatarUrl) ? (
                          <img src={resolveAvatarSrc(p2?.avatarUrl)!} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (p2?.gamerTag || p2?.playerName || p2?.teamName || "2").slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <span
                        className={`truncate ${
                          p2?.isWinner ? "font-semibold text-[var(--onyx-accent)]" : "font-medium text-[var(--onyx-text-primary)]"
                        } group-hover/p2:underline`}
                      >
                        {p2?.teamName || p2?.gamerTag || p2?.playerName || (m.status === "bye" ? "BYE" : "TBD")}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      {score2 !== null && (
                        <span
                          className="font-mono font-bold text-xs px-2 py-0.5 rounded-md border"
                          style={{
                            background: p2?.isWinner ? "rgba(255,38,63,0.15)" : "var(--onyx-bg-surface)",
                            borderColor: p2?.isWinner ? "rgba(255,38,63,0.3)" : "var(--onyx-border)",
                            color: p2?.isWinner ? "var(--onyx-accent)" : "var(--onyx-text-primary)",
                          }}
                        >
                          {score2}
                        </span>
                      )}
                      {p2?.isWinner && <CheckCircle2 className="w-4 h-4 text-[var(--onyx-accent)] shrink-0" />}
                    </div>
                  </div>
                </div>

                {/* Station & Status Details */}
                <div className="pt-2 text-[11px] text-[var(--onyx-text-secondary)] space-y-1.5 border-t border-[var(--onyx-border-subtle)]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Gamepad2 className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                      {m.stationName ? (
                        <span className="font-semibold text-[var(--onyx-text-primary)]">{m.stationName}</span>
                      ) : (
                        <span className="text-[var(--onyx-text-muted)] italic">No station assigned</span>
                      )}
                    </div>
                    {m.scheduledAt && (
                      <div className="flex items-center gap-1 text-[10px] text-[var(--onyx-text-tertiary)]">
                        <Clock className="w-3 h-3" />
                        <span>{new Date(m.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                    )}
                  </div>

                  {m.result?.status && m.result.status !== "pending" && (
                    <div className="flex items-center justify-between text-[10px] pt-1">
                      <span className="text-[var(--onyx-text-tertiary)]">Score Proof Status:</span>
                      <span
                        className="font-bold uppercase px-1.5 py-0.5 rounded text-[9px] border"
                        style={{
                          background:
                            m.result.status === "verified"
                              ? "var(--onyx-success-bg)"
                              : m.result.status === "disputed"
                              ? "var(--onyx-error-bg)"
                              : "var(--onyx-warning-bg)",
                          color:
                            m.result.status === "verified"
                              ? "var(--onyx-success)"
                              : m.result.status === "disputed"
                              ? "var(--onyx-error)"
                              : "var(--onyx-warning)",
                          borderColor:
                            m.result.status === "verified"
                              ? "var(--onyx-success-border)"
                              : m.result.status === "disputed"
                              ? "var(--onyx-error-border)"
                              : "var(--onyx-warning-border)",
                        }}
                      >
                        {m.result.status}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Manage Match Button */}
              <div className="mt-4 pt-3 border-t border-[var(--onyx-border-subtle)]">
                <button
                  onClick={() => {
                    soundFX.playClick();
                    openMatchDetail(m.id);
                  }}
                  className="onyx-btn-secondary w-full py-2 text-xs font-semibold justify-center hover:border-[var(--onyx-accent)] hover:text-[var(--onyx-accent)] cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  Control & Enter Scores
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {filteredMatches.length === 0 && !loading && (
        <div className="p-16 text-center border border-dashed border-[var(--onyx-border-strong)] rounded-2xl bg-[var(--onyx-bg-surface)] flex flex-col items-center justify-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-center text-[var(--onyx-text-tertiary)]">
            <Swords className="w-6 h-6 text-[var(--onyx-accent)]" />
          </div>
          <div className="max-w-md">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)]">No Matches Found</h3>
            <p className="text-xs text-[var(--onyx-text-secondary)] mt-1">
              No matches match this filter criteria. If fixtures have not been generated yet, visit the Tournaments module
              and click &ldquo;Generate Fixtures&rdquo;.
            </p>
          </div>
        </div>
      )}

      {/* 6. Match Control Modal / Drawer */}
      {modalOpen && activeMatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm onyx-page-transition"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              soundFX.playClick();
              setModalOpen(false);
            }
          }}
        >
          <div
            className="border border-white/15 rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-5 text-[var(--onyx-text-primary)] onyx-modal-panel"
            style={{
              background: "linear-gradient(165deg, rgba(16, 25, 38, 0.52) 0%, rgba(10, 16, 25, 0.38) 100%)",
              backdropFilter: "blur(24px) saturate(190%)",
              WebkitBackdropFilter: "blur(24px) saturate(190%)",
              boxShadow: "0 24px 64px -10px rgba(0, 0, 0, 0.70), 0 0 32px var(--theme-glow, rgba(255, 38, 63, 0.20)), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.28), inset 0 -1.5px 2px rgba(0, 0, 0, 0.45)",
            }}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3.5 border-b border-[var(--onyx-border)]">
              <div>
                <span className="text-[10px] font-bold tracking-wider text-[var(--onyx-accent)] uppercase">
                  MATCH OPERATIONS & REFEREE CONTROL
                </span>
                <h2 className="text-xl font-bold tracking-tight text-[var(--onyx-text-primary)] mt-0.5">
                  Match #{activeMatch.matchNumber} · {activeMatch.roundName || `Round ${activeMatch.roundNumber}`}
                </h2>
                {currentTournament && (
                  <p className="text-xs text-[var(--onyx-text-tertiary)] mt-0.5">
                    {currentTournament.name} · {currentTournament.game.toUpperCase()} ({currentTournament.format})
                  </p>
                )}
              </div>
              <button
                onClick={() => {
                  soundFX.playClick();
                  setModalOpen(false);
                }}
                className="onyx-icon-btn p-1.5 rounded-lg text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-text-primary)]"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Status Bar */}
            <div
              className="flex items-center justify-between p-3 rounded-xl border border-[var(--onyx-border)] text-xs"
              style={{ background: "var(--onyx-bg-elevated)" }}
            >
              <div className="flex items-center gap-2">
                <span className="text-[var(--onyx-text-tertiary)]">Match State:</span>
                <span
                  className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border"
                  style={{
                    background:
                      activeMatch.status === "completed"
                        ? "var(--onyx-success-bg)"
                        : activeMatch.status === "in_progress"
                        ? "var(--onyx-accent-bg)"
                        : activeMatch.status === "disputed"
                        ? "var(--onyx-error-bg)"
                        : "var(--onyx-bg-surface)",
                    color:
                      activeMatch.status === "completed"
                        ? "var(--onyx-success)"
                        : activeMatch.status === "in_progress"
                        ? "var(--onyx-accent)"
                        : activeMatch.status === "disputed"
                        ? "var(--onyx-error)"
                        : "var(--onyx-text-secondary)",
                    borderColor:
                      activeMatch.status === "completed"
                        ? "var(--onyx-success-border)"
                        : activeMatch.status === "in_progress"
                        ? "rgba(255,38,63,0.3)"
                        : activeMatch.status === "disputed"
                        ? "var(--onyx-error-border)"
                        : "var(--onyx-border)",
                  }}
                >
                  {activeMatch.status.replace("_", " ")}
                </span>
              </div>
              {canVerify && activeMatch.status !== "in_progress" && activeMatch.status !== "completed" && (
                <button
                  onClick={handleStartMatch}
                  disabled={actionLoading}
                  className="onyx-btn-primary py-1 px-3 text-xs"
                >
                  Start Match
                </button>
              )}
            </div>

            {/* Sub-tabs: Score Entry, Scheduling, Walkover, Dispute */}
            <div className="onyx-tabs border-b border-[var(--onyx-border)]">
              {(canVerify
                ? [
                    { id: "score", label: "Game Scoring" },
                    { id: "schedule", label: "Station & Schedule" },
                    { id: "walkover", label: "Walkover / Forfeit" },
                    { id: "dispute", label: "Dispute" },
                  ]
                : [
                    { id: "score", label: "Submit Match Score" },
                    { id: "dispute", label: "Dispute" },
                  ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setActiveActionTab(tab.id as any);
                  }}
                  className={`onyx-tab ${activeActionTab === tab.id ? "active" : ""}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TAB 1: Game-Specific Scoring Form */}
            {activeActionTab === "score" && (
              <div className="space-y-4">
                <div
                  className="p-4 rounded-xl border border-[var(--onyx-border)]"
                  style={{ background: "var(--onyx-bg-elevated)" }}
                >
                  <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-bold uppercase tracking-wider block mb-3">
                    Enter Score ({currentTournament?.game.toUpperCase() || "GENERIC"})
                  </span>

                  {currentTournament?.game === "fc26" ? (
                    /* EA SPORTS FC 26 Form */
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-3 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)]">
                          <label className="text-xs text-[var(--onyx-text-secondary)] font-medium block mb-1.5 truncate">
                            {activeMatch.participants[0]?.gamerTag ||
                              activeMatch.participants[0]?.playerName ||
                              "Player 1"}
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={p1Score}
                            onChange={(e) => setP1Score(parseInt(e.target.value) || 0)}
                            className="onyx-input text-center text-2xl font-bold h-12 bg-[var(--onyx-bg-input)]"
                          />
                        </div>
                        <div className="p-3 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)]">
                          <label className="text-xs text-[var(--onyx-text-secondary)] font-medium block mb-1.5 truncate">
                            {activeMatch.participants[1]?.gamerTag ||
                              activeMatch.participants[1]?.playerName ||
                              "Player 2"}
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={p2Score}
                            onChange={(e) => setP2Score(parseInt(e.target.value) || 0)}
                            className="onyx-input text-center text-2xl font-bold h-12 bg-[var(--onyx-bg-input)]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-6 pt-2 border-t border-[var(--onyx-border-subtle)] text-xs text-[var(--onyx-text-secondary)]">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={extraTime}
                            onChange={(e) => setExtraTime(e.target.checked)}
                            className="rounded accent-[var(--onyx-accent)]"
                          />
                          Extra Time Played
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={penaltyShootout}
                            onChange={(e) => {
                              setPenaltyShootout(e.target.checked);
                              if (e.target.checked) setExtraTime(true);
                            }}
                            className="rounded accent-[var(--onyx-accent)]"
                          />
                          Penalty Shootout
                        </label>
                      </div>

                      {penaltyShootout && (
                        <div className="grid grid-cols-2 gap-4 p-3 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)]">
                          <div>
                            <span className="text-[10px] text-[var(--onyx-text-tertiary)] block mb-1">
                              P1 Penalty Goals
                            </span>
                            <input
                              type="number"
                              min="0"
                              value={p1Pens}
                              onChange={(e) => setP1Pens(parseInt(e.target.value) || 0)}
                              className="onyx-input text-center text-sm font-bold h-9 bg-[var(--onyx-bg-input)]"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-[var(--onyx-text-tertiary)] block mb-1">
                              P2 Penalty Goals
                            </span>
                            <input
                              type="number"
                              min="0"
                              value={p2Pens}
                              onChange={(e) => setP2Pens(parseInt(e.target.value) || 0)}
                              className="onyx-input text-center text-sm font-bold h-9 bg-[var(--onyx-bg-input)]"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Tekken 7 & Mortal Kombat 1 Form */
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-3 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)]">
                        <label className="text-xs text-[var(--onyx-text-secondary)] font-medium block mb-1 truncate">
                          {activeMatch.participants[0]?.gamerTag ||
                            activeMatch.participants[0]?.playerName ||
                            "Player 1"}
                        </label>
                        <span className="text-[10px] text-[var(--onyx-text-muted)] block mb-1.5">Round Wins</span>
                        <input
                          type="number"
                          min="0"
                          max="5"
                          value={p1Score}
                          onChange={(e) => setP1Score(parseInt(e.target.value) || 0)}
                          className="onyx-input text-center text-2xl font-bold h-12 bg-[var(--onyx-bg-input)]"
                        />
                      </div>
                      <div className="p-3 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)]">
                        <label className="text-xs text-[var(--onyx-text-secondary)] font-medium block mb-1 truncate">
                          {activeMatch.participants[1]?.gamerTag ||
                            activeMatch.participants[1]?.playerName ||
                            "Player 2"}
                        </label>
                        <span className="text-[10px] text-[var(--onyx-text-muted)] block mb-1.5">Round Wins</span>
                        <input
                          type="number"
                          min="0"
                          max="5"
                          value={p2Score}
                          onChange={(e) => setP2Score(parseInt(e.target.value) || 0)}
                          className="onyx-input text-center text-2xl font-bold h-12 bg-[var(--onyx-bg-input)]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Score Action Buttons */}
                <div className="flex items-center gap-3 pt-1">
                  <button
                    onClick={handleSubmitScore}
                    disabled={actionLoading}
                    className="onyx-btn-primary flex-1 py-2.5 text-xs font-semibold justify-center"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Submit Score
                  </button>

                  {canVerify && (
                    <button
                      onClick={handleVerifyResult}
                      disabled={actionLoading || activeMatch.result?.status !== "submitted"}
                      className="flex-1 py-2.5 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
                      style={{
                        background: "var(--onyx-success)",
                        color: "#FFFFFF",
                      }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Verify & Progress
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: Station & Schedule */}
            {canVerify && activeActionTab === "schedule" && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-[var(--onyx-text-secondary)] font-medium block mb-1.5">
                    Gaming Station
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Station 1 (PS5 Stage)"
                    value={stationName}
                    onChange={(e) => setStationName(e.target.value)}
                    className="onyx-input"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--onyx-text-secondary)] font-medium block mb-1.5">
                    Match Notes
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Referee notes or operational instructions"
                    value={matchNotes}
                    onChange={(e) => setMatchNotes(e.target.value)}
                    className="onyx-textarea"
                  />
                </div>
                <button
                  onClick={handleSchedule}
                  disabled={actionLoading}
                  className="onyx-btn-primary w-full py-2.5 text-xs font-semibold justify-center"
                >
                  Save Station & Schedule
                </button>
              </div>
            )}

            {/* TAB 3: Walkover / Forfeit */}
            {canVerify && activeActionTab === "walkover" && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--onyx-text-secondary)]">
                  Select the winner to receive an automatic walkover victory due to opponent no-show or disqualification.
                </p>
                <div className="space-y-2">
                  {activeMatch.participants.map((p) => {
                    if (!p.registrationId) return null;
                    const name = p.teamName || p.gamerTag || p.playerName || `Participant ${p.slot}`;
                    const isSelected = walkoverWinnerId === p.registrationId;
                    return (
                      <label
                        key={p.registrationId}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                          isSelected
                            ? "bg-[var(--onyx-accent-bg)] border-[var(--onyx-accent)] text-[var(--onyx-accent-text)]"
                            : "bg-[var(--onyx-bg-elevated)] border-[var(--onyx-border)] text-[var(--onyx-text-primary)] hover:border-[var(--onyx-border-strong)]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name="walkover"
                            value={p.registrationId}
                            checked={isSelected}
                            onChange={(e) => setWalkoverWinnerId(e.target.value)}
                            className="accent-[var(--onyx-accent)]"
                          />
                          <span className="font-semibold text-xs">{name}</span>
                        </div>
                        <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">Slot {p.slot}</span>
                      </label>
                    );
                  })}
                </div>
                <button
                  onClick={handleWalkover}
                  disabled={!walkoverWinnerId || actionLoading}
                  className="w-full py-2.5 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer shadow-xs"
                  style={{
                    background: "var(--onyx-warning)",
                    color: "#17232B",
                  }}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Award Walkover & Advance
                </button>
              </div>
            )}

            {/* TAB 4: Dispute */}
            {activeActionTab === "dispute" && (
              <div className="space-y-4">
                <div
                  className="p-3.5 rounded-xl border flex items-start gap-2.5 text-xs"
                  style={{
                    background: "var(--onyx-warning-bg)",
                    borderColor: "var(--onyx-warning-border)",
                    color: "var(--onyx-warning)",
                  }}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Flagging a dispute locks the match progression and alerts tournament administrators for manual
                    referee resolution.
                  </span>
                </div>
                <div>
                  <label className="text-xs text-[var(--onyx-text-secondary)] font-medium block mb-1.5">
                    Reason for Dispute
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide details regarding the dispute (rule violation, scoring mismatch, controller malfunction)..."
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    className="onyx-textarea"
                  />
                </div>
                <button
                  onClick={handleDispute}
                  disabled={disputeReason.trim().length < 5 || actionLoading}
                  className="onyx-btn-danger w-full py-2.5 text-xs font-semibold justify-center"
                >
                  Submit Official Dispute
                </button>
              </div>
            )}

            {/* Audit History Log */}
            {activeMatch.auditHistory && activeMatch.auditHistory.length > 0 && (
              <div className="pt-3.5 border-t border-[var(--onyx-border)]">
                <span className="text-[10px] font-bold tracking-wider text-[var(--onyx-text-tertiary)] uppercase flex items-center gap-1.5 mb-2.5">
                  <History className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                  Audit Trail
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {activeMatch.auditHistory.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl border border-[var(--onyx-border-subtle)] bg-[var(--onyx-bg-elevated)] text-[11px] flex items-center justify-between"
                    >
                      <div className="truncate mr-2">
                        <span className="font-semibold text-[var(--onyx-text-primary)] capitalize">
                          {log.action.replace("_", " ")}
                        </span>
                        {log.reason && (
                          <span className="text-[var(--onyx-text-secondary)] ml-2">
                            &ldquo;{log.reason}&rdquo;
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-[var(--onyx-text-muted)] font-mono shrink-0">
                        {new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
