import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Trophy,
  Play,
  CheckCircle,
  Swords,
  ChevronRight,
  Gamepad2,
  AlertCircle,
  RefreshCw,
  Award,
  Plus,
  X,
  UserCheck,
  UserPlus,
  Users,
  Ban,
  Radio,
  FileText,
  Download,
  Target,
  Scan,
  Edit3,
  Trash2,
} from "lucide-react";
import { PodiumModal } from "./PodiumModal";
import { exportTournamentMatchesCSV, printOfficialAdminReport } from "../reports/ExportService";
import { OBSOverlayView } from "../overlay/OBSOverlayView";
import { CertificateModal } from "../certificates/CertificateModal";
import { TeamBuilderModal } from "./TeamBuilderModal";
import { formatTeamSizeRuleLabel, normalizeTeamSizeRule, type TeamSizeRule } from "./teamRules";
import { PickemChallengeModal } from "./PickemChallengeModal";
import {
  canCreateTournaments,
  canAccessBroadcast,
  canManageTournaments,
  hasPermission,
} from "../auth/permissions";
import { soundFX } from "../audio/soundFX";

const GAME_HERO_ASSET_MAP: Record<string, string> = {
  fc26: "/assets/games/fc26-hero.svg",
  tekken7: "/assets/games/tekken7-hero.svg",
  valorant: "/assets/games/valorant-hero.svg",
  cs2: "/assets/games/cs2-hero.svg",
  bgmi: "/assets/games/bgmi-hero.svg",
  r6_siege: "/assets/games/r6siege-hero.svg",
  f1_25: "/assets/games/f125-hero.svg",
  mortal_kombat1: "/assets/games/mk1-hero.svg",
};

export function getGameHeroAsset(game: string): string {
  return GAME_HERO_ASSET_MAP[game] ?? "/assets/games/fc26-hero.svg";
}

export interface TournamentDetailPlan {
  defaultTab: "bracket" | "standings";
  bracketEndpoint: string;
  standingsEndpoint: string | null;
}

export function resolveTournamentDetailEndpoints(
  format: Tournament["format"],
  tournamentId: string,
): TournamentDetailPlan {
  if (format === "round_robin") {
    return {
      defaultTab: "standings",
      bracketEndpoint: `/tournaments/${tournamentId}/bracket`,
      standingsEndpoint: `/tournaments/${tournamentId}/standings`,
    };
  }
  return {
    defaultTab: "bracket",
    bracketEndpoint: `/tournaments/${tournamentId}/bracket`,
    standingsEndpoint: null,
  };
}

export function formatCancellationMessage(
  res: { promotedWaitlistEntry?: unknown } | null | undefined,
): string {
  return res?.promotedWaitlistEntry
    ? "Registration cancelled. Next waitlisted entrant was automatically promoted!"
    : "Registration cancelled successfully.";
}

export function applyVerifiedMatchAdvance(
  bracket: Round[],
  detail: { fixtureId: string; winner: string; score: string },
): Round[] {
  return bracket.map((round) => ({
    ...round,
    matches: round.matches.map((m) =>
      m.id === detail.fixtureId
        ? {
            ...m,
            status: "completed",
            result: {
              status: "completed",
              winnerRegistrationId: detail.winner,
              scoreData: { score: detail.score },
            },
          }
        : m,
    ),
  }));
}

interface Tournament {
  id: string;
  eventId: string;
  name: string;
  slug: string;
  game: string;
  format: "single_elimination" | "round_robin" | "double_elimination";
  entryType: "individual" | "team";
  status: "draft" | "registration_open" | "registration_closed" | "ready" | "in_progress" | "completed" | "cancelled";
  capacity: number | null;
  minTeamSize?: number | null;
  maxTeamSize?: number | null;
  settings?: Record<string, unknown> | null;
  createdAt: string;
}

interface UserTeam {
  id: string;
  name: string;
  tag: string | null;
  isCaptain: boolean;
  members?: Array<{ id: string; userId: string }>;
}

interface TournamentRegistrant {
  id: string;
  entryType: "individual" | "team";
  teamId: string | null;
  teamName: string | null;
  status: "registered" | "confirmed" | "waitlisted" | "cancelled";
  createdAt: string;
  participantName: string | null;
  gamerTag: string | null;
  avatarUrl: string | null;
}

interface Participant {
  slot: number;
  registrationId: string | null;
  seed: number | null;
  isWinner: boolean | null;
  teamName: string | null;
  playerName: string | null;
  gamerTag: string | null;
}

interface MatchResult {
  status: string;
  winnerRegistrationId: string | null;
  scoreData: Record<string, unknown>;
}

interface Match {
  id: string;
  matchNumber: number;
  status: string;
  stationName: string | null;
  scheduledAt: string | null;
  participants: Participant[];
  result: MatchResult | null;
}

interface Round {
  roundNumber: number;
  name: string;
  matches: Match[];
}

interface BracketData {
  bracket: Round[];
  tournament: Tournament;
}

interface Standing {
  registrationId: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  playerName?: string;
  teamName?: string;
  gamerTag?: string;
}

interface UserRegistration {
  id: string;
  tournamentId: string;
  entryType: "individual" | "team";
  status: "registered" | "waitlisted" | "confirmed" | "cancelled";
  createdAt: string;
  tournamentName: string;
  game: string;
  format: string;
  tournamentStatus: string;
}

interface EventOption {
  id: string;
  name: string;
  status: string;
}

interface TournamentsViewProps {
  organisationId: string;
  apiUrl: string;
  userRole?: string;
  onSelectMatch?: (tournamentId: string, matchId: string) => void;
  initialTournamentId?: string;
}

export function TournamentsView({ organisationId, apiUrl, userRole, onSelectMatch, initialTournamentId }: TournamentsViewProps) {
  const canCreate = canCreateTournaments(userRole);
  const canManage = canManageTournaments(userRole);
  const canDeleteDraft = hasPermission(userRole, "tournaments:delete");
  const canViewRoster = hasPermission(userRole, "registrations:view_all");
  const canManageRoster = hasPermission(userRole, "registrations:manage");
  const canBroadcast = canAccessBroadcast(userRole);
  const [viewSection, setViewSection] = useState<"brackets" | "registrations">("brackets");
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [eventsList, setEventsList] = useState<EventOption[]>([]);
  const [myRegistrations, setMyRegistrations] = useState<UserRegistration[]>([]);
  const [userTeams, setUserTeams] = useState<UserTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);
  const [bracketData, setBracketData] = useState<BracketData | null>(null);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [activeTab, setActiveTab] = useState<"bracket" | "standings">("bracket");
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [podiumModalOpen, setPodiumModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [obsOverlayOpen, setObsOverlayOpen] = useState(false);
  const [pickemModalOpen, setPickemModalOpen] = useState(false);
  const [certModalOpen, setCertModalOpen] = useState(false);

  // In-page registration modal state
  const [registeringTournament, setRegisteringTournament] = useState<Tournament | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState("");
  const [registerError, setRegisterError] = useState<string | null>(null);

  // Organiser roster & waitlist modal state
  const [rosterModalOpen, setRosterModalOpen] = useState(false);
  const [rosterList, setRosterList] = useState<TournamentRegistrant[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterFeedback, setRosterFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Edit tournament modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editGame, setEditGame] = useState<string>("fc26");
  const [editFormat, setEditFormat] = useState<"single_elimination" | "round_robin" | "double_elimination">("single_elimination");
  const [editEntryType, setEditEntryType] = useState<"individual" | "team">("individual");
  const [editCapacity, setEditCapacity] = useState<number | "">("");
  const [editMinTeamSize, setEditMinTeamSize] = useState<number>(2);
  const [editMaxTeamSize, setEditMaxTeamSize] = useState<number>(5);
  const [editTeamSizeRule, setEditTeamSizeRule] = useState<TeamSizeRule>("any");
  const [editError, setEditError] = useState<string | null>(null);

  // Create Tournament form state
  const [createEventId, setCreateEventId] = useState("");
  const [createName, setCreateName] = useState("");
  const [createGame, setCreateGame] = useState<string>("fc26");
  const [createFormat, setCreateFormat] = useState<"single_elimination" | "round_robin" | "double_elimination">("single_elimination");
  const [createEntryType, setCreateEntryType] = useState<"individual" | "team">("individual");
  const [createCapacity, setCreateCapacity] = useState<number | "">("");
  const [createMinTeamSize, setCreateMinTeamSize] = useState<number>(2);
  const [createMaxTeamSize, setCreateMaxTeamSize] = useState<number>(5);
  const [createTeamSizeRule, setCreateTeamSizeRule] = useState<TeamSizeRule>("any");
  const [teamBuilderTournament, setTeamBuilderTournament] = useState<Tournament | null>(null);
  const [createStatus, setCreateStatus] = useState<"draft" | "registration_open">("registration_open");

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

  useEffect(() => {
    if (initialTournamentId && tournaments.length > 0) {
      const match = tournaments.find((t) => t.id === initialTournamentId || t.slug === initialTournamentId);
      if (match) {
        setSelectedTournament(match);
      }
    }
  }, [initialTournamentId, tournaments]);

  const loadTournaments = async () => {
    try {
      setLoading(true);
      const res = await api("/tournaments");
      if (res.tournaments?.length) {
        setTournaments(res.tournaments);
        if (initialTournamentId) {
          const match = res.tournaments.find((t: Tournament) => t.id === initialTournamentId || t.slug === initialTournamentId);
          if (match) {
            setSelectedTournament(match);
            return;
          }
        }
        setSelectedTournament((prev) => {
          if (!prev) return res.tournaments[0];
          return res.tournaments.find((t: Tournament) => t.id === prev.id) ?? res.tournaments[0];
        });
      } else {
        setTournaments([]);
        setSelectedTournament(null);
      }
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to load tournaments", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const loadEvents = async () => {
    try {
      const res = await api("/events");
      setEventsList(res.events || []);
      if (res.events?.length && !createEventId) {
        setCreateEventId(res.events[0].id);
      }
    } catch {
      setEventsList([]);
    }
  };

  const loadMyRegistrations = async () => {
    try {
      const res = await api("/my-registrations");
      setMyRegistrations(res.registrations || []);
    } catch {
      setMyRegistrations([]);
    }
  };

  const loadUserTeams = async () => {
    try {
      const res = await api("/my-teams");
      setUserTeams(res.teams || []);
    } catch {
      setUserTeams([]);
    }
  };

  const closeRosterModal = () => {
    setRosterModalOpen(false);
    setRosterFeedback(null);
  };

  const loadRoster = async (tournamentId: string) => {
    try {
      setRosterLoading(true);
      const res = await api(`/tournaments/${tournamentId}/registrations`);
      setRosterList(res.registrations || []);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to load tournament roster";
      setMessage({ text: errMsg, type: "error" });
      setRosterFeedback({ type: "error", text: errMsg });
      setRosterList([]);
    } finally {
      setRosterLoading(false);
    }
  };

  const loadTournamentDetails = async (t: Tournament) => {
    const plan = resolveTournamentDetailEndpoints(t.format, t.id);
    try {
      setActiveTab(plan.defaultTab);
      if (plan.standingsEndpoint) {
        const [s, b] = await Promise.all([
          api(plan.standingsEndpoint),
          api(plan.bracketEndpoint),
        ]);
        setStandings(s.standings || []);
        setBracketData(b);
      } else {
        setStandings([]);
        const b = await api(plan.bracketEndpoint);
        setBracketData(b);
      }
    } catch {
      setBracketData(null);
      setStandings([]);
    }
  };

  // Listen for Gemma AI Verified Match Advances
  useEffect(() => {
    const handleMatchAdvanced = (e: Event) => {
      const custom = e as CustomEvent<{
        fixtureId: string;
        winner: string;
        score: string;
        game: string;
      }>;
      if (custom.detail) {
        soundFX.playVictory();
        setMessage({
          text: `Tournament Bracket Updated via AI Match Proof! ${custom.detail.winner} advanced (${custom.detail.score}).`,
          type: "success",
        });
        setBracketData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            bracket: applyVerifiedMatchAdvance(prev.bracket, custom.detail),
          };
        });
      }
    };
    window.addEventListener("onyx_tournament_match_advanced", handleMatchAdvanced);
    return () => window.removeEventListener("onyx_tournament_match_advanced", handleMatchAdvanced);
  }, []);

  useEffect(() => {
    loadTournaments();
    loadEvents();
    loadMyRegistrations();
    loadUserTeams();
    const handleTeamsUpdated = () => loadUserTeams();
    window.addEventListener("onyx_teams_updated", handleTeamsUpdated);
    return () => window.removeEventListener("onyx_teams_updated", handleTeamsUpdated);
  }, [organisationId]);

  useEffect(() => {
    if (!registeringTournament && !rosterModalOpen && !editModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (registeringTournament) setRegisteringTournament(null);
        else if (rosterModalOpen) closeRosterModal();
        else if (editModalOpen) setEditModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [registeringTournament, rosterModalOpen, editModalOpen]);

  useEffect(() => {
    if (selectedTournament) {
      loadTournamentDetails(selectedTournament);
    }
  }, [selectedTournament?.id]);

  const handleAction = async (endpoint: string) => {
    if (!selectedTournament) return;
    try {
      setActionLoading(true);
      setMessage(null);
      await api(`/tournaments/${selectedTournament.id}/${endpoint}`, { method: "POST" });
      setMessage({ text: "Action executed successfully!", type: "success" });
      await loadTournaments();
      if (selectedTournament) await loadTournamentDetails(selectedTournament);
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Action failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) {
      setMessage({ text: "Permission denied: Only esports administrators and organisers can create tournaments.", type: "error" });
      return;
    }
    if (!createEventId) {
      setMessage({ text: "Please create or select an event first.", type: "error" });
      return;
    }
    try {
      setActionLoading(true);
      setMessage(null);

      const payload: Record<string, unknown> = {
        eventId: createEventId,
        name: createName.trim(),
        game: createGame,
        format: createFormat,
        entryType: createEntryType,
        status: createStatus,
        capacity: createCapacity === "" ? null : Number(createCapacity),
      };

      if (createEntryType === "team") {
        payload.minTeamSize = createMinTeamSize;
        payload.maxTeamSize = createMaxTeamSize;
        payload.settings = { teamSizeRule: createTeamSizeRule };
      }

      const res = await api("/tournaments", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setMessage({ text: "Tournament created successfully!", type: "success" });
      setCreateModalOpen(false);
      setCreateName("");
      setCreateCapacity("");
      await loadTournaments();
      window.dispatchEvent(new CustomEvent("onyx_tournaments_updated"));
      if (res.tournament) {
        setSelectedTournament(res.tournament);
      }
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to create tournament", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const openRegistrationModal = (tournament: Tournament) => {
    setRegisterError(null);
    setSelectedTeamId("");
    setRegisteringTournament(tournament);
    if (tournament.entryType === "team") {
      loadUserTeams();
    }
  };

  const handleRegister = async () => {
    if (!registeringTournament) return;
    try {
      setActionLoading(true);
      setRegisterError(null);
      const body =
        registeringTournament.entryType === "team" ? { teamId: selectedTeamId } : {};

      const res = await api(`/tournaments/${registeringTournament.id}/register`, {
        method: "POST",
        body: JSON.stringify(body),
      });

      const isWaitlisted = res.registration?.status === "waitlisted";
      const targetId = registeringTournament.id;
      const targetName = registeringTournament.name;
      setMessage({
        text: isWaitlisted
          ? `Registration successful in ${targetName} (Waitlisted)`
          : `Registration successful in ${targetName}`,
        type: "success",
      });
      setRegisteringTournament(null);
      setSelectedTeamId("");
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      await loadMyRegistrations();
      if (rosterModalOpen && selectedTournament?.id === targetId) {
        await loadRoster(targetId);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Registration failed";
      setRegisterError(errMsg);
      setMessage({ text: errMsg, type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const openEditModal = (tournament: Tournament) => {
    setEditName(tournament.name);
    setEditGame(tournament.game);
    setEditFormat(tournament.format);
    setEditEntryType(tournament.entryType);
    setEditCapacity(tournament.capacity ?? "");
    setEditMinTeamSize(tournament.minTeamSize ?? 2);
    setEditMaxTeamSize(tournament.maxTeamSize ?? 5);
    setEditTeamSizeRule(normalizeTeamSizeRule(tournament.settings?.teamSizeRule));
    setEditError(null);
    setEditModalOpen(true);
  };

  const handleEditTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTournament) return;
    try {
      setActionLoading(true);
      setEditError(null);
      const payload: Record<string, unknown> = {
        name: editName.trim(),
        game: editGame,
        format: editFormat,
        entryType: editEntryType,
        capacity: editCapacity === "" ? null : Number(editCapacity),
      };
      if (editEntryType === "team") {
        payload.minTeamSize = editMinTeamSize;
        payload.maxTeamSize = editMaxTeamSize;
        payload.settings = {
          ...(selectedTournament.settings || {}),
          teamSizeRule: editTeamSizeRule,
        };
      }

      const res = await api(`/tournaments/${selectedTournament.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      setMessage({ text: "Tournament updated successfully!", type: "success" });
      setEditModalOpen(false);
      await loadTournaments();
      if (res.tournament) {
        setSelectedTournament(res.tournament);
        await loadTournamentDetails(res.tournament);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to update tournament";
      setEditError(errMsg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteDraft = async (tournament: Tournament) => {
    if (
      !window.confirm(
        `Are you sure you want to delete draft tournament "${tournament.name}"? This action cannot be undone.`,
      )
    ) {
      return;
    }
    try {
      setActionLoading(true);
      setMessage(null);
      await api(`/tournaments/${tournament.id}`, { method: "DELETE" });
      setMessage({ text: "Draft tournament deleted successfully.", type: "success" });
      setSelectedTournament(null);
      await loadTournaments();
      window.dispatchEvent(new CustomEvent("onyx_tournaments_updated"));
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to delete draft", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelRegistration = async (tournamentId: string, registrationId: string) => {
    if (!window.confirm("Are you sure you want to cancel this registration? If waitlisted players exist, the next entrant will be promoted.")) {
      return;
    }
    const isViewingRoster = rosterModalOpen && selectedTournament?.id === tournamentId;
    try {
      setActionLoading(true);
      if (isViewingRoster) {
        setRosterFeedback(null);
      }
      const res = await api(`/tournaments/${tournamentId}/registrations/${registrationId}/cancel`, {
        method: "POST",
      });

      const note = formatCancellationMessage(res);
      setMessage({ text: note, type: "success" });
      if (isViewingRoster) {
        setRosterFeedback({ type: "success", text: note });
      }
      await loadMyRegistrations();
      if (isViewingRoster) {
        await loadRoster(tournamentId);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to cancel registration";
      setMessage({ text: errMsg, type: "error" });
      if (isViewingRoster) {
        setRosterFeedback({ type: "error", text: errMsg });
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handlePrintReport = () => {
    if (!selectedTournament) return;
    printOfficialAdminReport({
      orgName: "ONYX-DTU Esports Society",
      eventName: selectedTournament.name,
      tournamentName: selectedTournament.name,
      game: selectedTournament.game,
      venue: "DTU Campus Esports Arena",
      mode: "Offline LAN",
      champion: "Verified Champion",
      runnerUp: "Grand Finalist",
      thirdPlace: "Semifinalist",
    });
  };

  const handleExportMatchesCSV = () => {
    if (!selectedTournament || !bracketData?.bracket) return;
    const flatMatches: any[] = [];
    for (const r of bracketData.bracket) {
      for (const m of r.matches) {
        const p1 = m.participants.find((p) => p.slot === 1);
        const p2 = m.participants.find((p) => p.slot === 2);
        const score = m.result?.scoreData
          ? JSON.stringify(m.result.scoreData).replace(/"/g, "")
          : "-";
        const winner = m.participants.find((p) => p.isWinner);
        flatMatches.push({
          matchNumber: m.matchNumber,
          stage: r.name,
          p1Name: p1?.teamName || p1?.gamerTag || p1?.playerName || "TBD",
          p2Name: p2?.teamName || p2?.gamerTag || p2?.playerName || "TBD",
          score,
          winnerName: winner?.teamName || winner?.gamerTag || winner?.playerName || "-",
          status: m.status,
          stationName: m.stationName,
        });
      }
    }
    exportTournamentMatchesCSV(selectedTournament.name, flatMatches);
  };

  const formatGameName = (game: string) => {
    switch (game) {
      case "fc26":
        return "EA SPORTS FC 26";
      case "valorant":
        return "Valorant";
      case "cs2":
        return "Counter-Strike 2";
      case "bgmi":
        return "BGMI";
      case "tekken7":
        return "Tekken 7";
      case "r6_siege":
        return "Rainbow Six Siege";
      case "f1_25":
        return "F1 25";
      case "mortal_kombat1":
        return "Mortal Kombat 1";
      default:
        return game;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "registration_open":
        return (
          <span className="onyx-badge onyx-badge-success">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-success)] onyx-beacon-live" />
            Registration Open
          </span>
        );
      case "registration_closed":
        return (
          <span className="onyx-badge onyx-badge-warning">
            Registration Closed
          </span>
        );
      case "ready":
        return (
          <span className="onyx-badge onyx-badge-info">
            Ready to Generate
          </span>
        );
      case "in_progress":
        return (
          <span className="onyx-badge onyx-badge-accent">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-accent)] onyx-beacon-live" />
            In Progress
          </span>
        );
      case "completed":
        return (
          <span className="onyx-badge" style={{ background: "rgba(168, 85, 247, 0.12)", color: "#A855F7", border: "1px solid rgba(168, 85, 247, 0.28)" }}>
            Completed
          </span>
        );
      case "cancelled":
        return (
          <span className="onyx-badge onyx-badge-error">
            Cancelled
          </span>
        );
      case "draft":
      default:
        return (
          <span
            className="onyx-badge"
            style={{
              background: "var(--onyx-bg-elevated)",
              border: "1px solid var(--onyx-border)",
              color: "var(--onyx-text-secondary)",
            }}
          >
            Draft
          </span>
        );
    }
  };

  const activeRegistrationByTournament = new Map<string, UserRegistration>();
  for (const reg of myRegistrations) {
    if (reg.status !== "cancelled") {
      activeRegistrationByTournament.set(reg.tournamentId, reg);
    }
  }

  const selectedActiveRegistration = selectedTournament
    ? activeRegistrationByTournament.get(selectedTournament.id)
    : undefined;

  return (
    <div className="onyx-page-transition space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--onyx-border)]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--onyx-text-primary)] flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--onyx-accent-bg)] border border-[color-mix(in_srgb,var(--onyx-accent)_30%,transparent)] flex items-center justify-center">
              <Trophy className="w-5 h-5 text-[var(--onyx-accent)]" />
            </div>
            Tournament Command & Brackets
          </h1>
          <p className="text-xs text-[var(--onyx-text-secondary)] mt-1.5">
            Manage tournament lifecycles, generate fixtures, view live interactive brackets, and manage your registrations.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {canCreate && (
            <button
              onClick={() => {
                loadEvents();
                setCreateModalOpen(true);
              }}
              className="onyx-btn-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Tournament
            </button>
          )}
          <button
            onClick={() => {
              loadTournaments();
              loadMyRegistrations();
            }}
            disabled={loading}
            className="onyx-btn-secondary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {message && (
        <div
          role="status"
          aria-live="polite"
          className={`sticky top-2 z-40 p-3.5 rounded-xl text-xs font-medium flex items-center justify-between border shadow-lg backdrop-blur-md ${
            message.type === "success"
              ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
              : "bg-[var(--onyx-error-bg)] border-[var(--onyx-error-border)] text-[var(--onyx-error)]"
          }`}
        >
          <div className="flex items-center gap-2">
            {message.type === "success" ? (
              <CheckCircle className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
          <button
            onClick={() => setMessage(null)}
            className="text-xs font-semibold underline ml-4 hover:opacity-80 transition cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* View Switcher Tabs */}
      <div className="onyx-tabs">
        <button
          onClick={() => setViewSection("brackets")}
          className={`onyx-tab flex items-center gap-2 ${viewSection === "brackets" ? "active" : ""}`}
        >
          <Trophy className="w-3.5 h-3.5" />
          Interactive Brackets & Control
        </button>
        <button
          onClick={() => {
            setViewSection("registrations");
            loadMyRegistrations();
          }}
          className={`onyx-tab flex items-center gap-2 ${viewSection === "registrations" ? "active" : ""}`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          My Registrations & Waitlist ({myRegistrations.filter((r) => r.status !== "cancelled").length})
        </button>
      </div>

      {/* Main View: Brackets Section */}
      {viewSection === "brackets" && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left Column: Tournaments List */}
          <div className="lg:col-span-1 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-bold tracking-wider text-[var(--onyx-text-secondary)] uppercase">
                Your Tournaments
              </h2>
              <span className="text-[10px] font-mono text-[var(--onyx-text-tertiary)]">
                {tournaments.length} total
              </span>
            </div>

            <div className="space-y-2">
              {tournaments.map((t) => {
                const active = selectedTournament?.id === t.id;
                const activeReg = activeRegistrationByTournament.get(t.id);
                return (
                  <div
                    key={t.id}
                    onClick={() => {
                      soundFX.playClick();
                      setSelectedTournament(t);
                    }}
                    className={`onyx-card !p-3.5 text-left cursor-pointer transition-all`}
                    style={
                      active
                        ? {
                            borderColor: "var(--onyx-game-accent, var(--onyx-accent))",
                            boxShadow:
                              "inset 0 2px 6px rgba(0, 0, 0, 0.24), inset 0 -2px 12px color-mix(in srgb, var(--onyx-game-accent, var(--onyx-accent)) 26%, transparent), 0 0 18px color-mix(in srgb, var(--onyx-game-accent, var(--onyx-accent)) 18%, transparent)",
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between mb-1.5 gap-2">
                      <span
                        className="text-[11px] font-semibold flex items-center gap-1.5 truncate"
                        style={{
                          color: active
                            ? "var(--onyx-game-accent, var(--onyx-accent))"
                            : "var(--onyx-text-secondary)",
                        }}
                      >
                        <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{formatGameName(t.game)}</span>
                      </span>
                      {getStatusBadge(t.status)}
                    </div>
                    <h3 className="font-semibold text-xs text-[var(--onyx-text-primary)] truncate mt-1">
                      {t.name}
                    </h3>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-[var(--onyx-border-subtle)] text-[10px] text-[var(--onyx-text-tertiary)]">
                      <span className="capitalize">{t.format.replace("_", " ")}</span>
                      <span className="capitalize">Entry: {t.entryType}</span>
                    </div>

                    {t.status === "registration_open" && (
                      <div className="mt-2.5 pt-2 border-t border-[var(--onyx-border-subtle)] flex items-center justify-between gap-2">
                        {activeReg ? (
                          <>
                            <span
                              className={`onyx-badge text-[10px] ${
                                activeReg.status === "waitlisted"
                                  ? "onyx-badge-warning"
                                  : "onyx-badge-success"
                              }`}
                            >
                              {activeReg.status === "waitlisted" ? "Waitlisted" : "Confirmed"}
                            </span>
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCancelRegistration(t.id, activeReg.id);
                              }}
                              className="onyx-btn-danger text-[10px] py-1 px-2.5 flex items-center gap-1"
                            >
                              <Ban className="w-3 h-3" />
                              Withdraw
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={(e) => {
                              e.stopPropagation();
                              openRegistrationModal(t);
                            }}
                            className="onyx-btn-primary text-[11px] py-1.5 px-3 w-full flex items-center justify-center gap-1.5"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            {t.entryType === "team" ? "Register Team" : "Register Myself"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {tournaments.length === 0 && !loading && (
                <div className="p-8 text-center border border-dashed border-[var(--onyx-border)] rounded-xl text-[var(--onyx-text-secondary)] text-xs bg-[var(--onyx-bg-surface)]">
                  No tournaments found. Click "Create Tournament" to get started.
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Bracket & Match View */}
          <div className="lg:col-span-3 space-y-4">
            {selectedTournament ? (
              <div className="space-y-4">
                {/* Control Ribbon with Contextual Game Accent & Themed Watermark */}
                <div
                  className="onyx-card !p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all relative overflow-hidden"
                  style={{
                    borderLeftWidth: "4px",
                    borderLeftColor: "var(--onyx-game-accent, var(--onyx-accent))",
                  }}
                >
                  {/* Subtle contextual game hero artwork watermark */}
                  <div
                    className="absolute right-0 top-0 bottom-0 w-80 opacity-15 pointer-events-none select-none overflow-hidden"
                    style={{
                      maskImage: "linear-gradient(to right, transparent, black 60%)",
                      WebkitMaskImage: "linear-gradient(to right, transparent, black 60%)",
                    }}
                  >
                    <img
                      src={getGameHeroAsset(selectedTournament.game)}
                      alt=""
                      aria-hidden="true"
                      className="w-full h-full object-cover object-center"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/assets/games/fc26-hero.svg";
                      }}
                    />
                  </div>

                  <div className="relative z-10">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-lg font-bold text-[var(--onyx-text-primary)]">
                        {selectedTournament.name}
                      </h2>
                      {getStatusBadge(selectedTournament.status)}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap text-xs text-[var(--onyx-text-secondary)]">
                      <span
                        className="font-semibold"
                        style={{ color: "var(--onyx-game-accent, var(--onyx-accent))" }}
                      >
                        {formatGameName(selectedTournament.game)}
                      </span>
                      <span>•</span>
                      <span className="font-mono uppercase">
                        {selectedTournament.format.replace("_", " ")}
                      </span>
                      <span>•</span>
                      <span className="font-mono uppercase">{selectedTournament.entryType} ENTRY</span>
                      {selectedTournament.capacity && (
                        <>
                          <span>•</span>
                          <span>CAPACITY: {selectedTournament.capacity}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 flex-wrap relative z-10">
                    {/* In-Page Player Registration / Withdraw */}
                    {selectedTournament.status === "registration_open" && (
                      selectedActiveRegistration ? (
                        <div className="flex items-center gap-2">
                          <span
                            className={`onyx-badge ${
                              selectedActiveRegistration.status === "waitlisted"
                                ? "onyx-badge-warning"
                                : "onyx-badge-success"
                            }`}
                          >
                            {selectedActiveRegistration.status === "waitlisted"
                              ? "Waitlisted"
                              : "Confirmed"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCancelRegistration(
                                selectedTournament.id,
                                selectedActiveRegistration.id,
                              )
                            }
                            disabled={actionLoading}
                            className="onyx-btn-danger flex items-center gap-1.5"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Withdraw
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openRegistrationModal(selectedTournament)}
                          disabled={actionLoading}
                          className="onyx-btn-primary flex items-center gap-1.5"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          {selectedTournament.entryType === "team"
                            ? "Register Team"
                            : "Register Myself"}
                        </button>
                      )
                    )}

                    {/* Organiser Lifecycle Actions */}
                    {canManage && (
                      <>
                        {["draft", "registration_closed"].includes(selectedTournament.status) && (
                          <button
                            onClick={() => handleAction("open-registration")}
                            disabled={actionLoading}
                            className="onyx-btn-primary"
                          >
                            {selectedTournament.status === "registration_closed"
                              ? "Reopen Registration"
                              : "Open Registration"}
                          </button>
                        )}

                        {selectedTournament.status === "registration_open" && (
                          <button
                            onClick={() => handleAction("close-registration")}
                            disabled={actionLoading}
                            className="onyx-btn-secondary"
                          >
                            Close Registration
                          </button>
                        )}

                        {["registration_closed", "ready"].includes(selectedTournament.status) && (
                          <button
                            onClick={() => handleAction("generate-fixtures")}
                            disabled={actionLoading}
                            className="onyx-btn-primary flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            Generate Fixtures
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openEditModal(selectedTournament)}
                          disabled={actionLoading}
                          className="onyx-btn-secondary flex items-center gap-1.5"
                          title="Edit Tournament Details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      </>
                    )}

                    {canDeleteDraft && selectedTournament.status === "draft" && (
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(selectedTournament)}
                        disabled={actionLoading}
                        className="onyx-btn-danger flex items-center gap-1.5"
                        title="Delete Draft Tournament"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete Draft
                      </button>
                    )}

                    {canViewRoster && (
                      <button
                        type="button"
                        onClick={() => {
                          setRosterFeedback(null);
                          setRosterModalOpen(true);
                          loadRoster(selectedTournament.id);
                        }}
                        className="onyx-btn-secondary flex items-center gap-1.5"
                        title="View Registrants & Waitlist Roster"
                      >
                        <Users className="w-3.5 h-3.5" />
                        Roster & Waitlist
                      </button>
                    )}

                    {selectedTournament.status === "completed" && (
                      <button
                        onClick={() => setPodiumModalOpen(true)}
                        className="onyx-btn-secondary flex items-center gap-1.5"
                        style={{
                          borderColor: "var(--onyx-highlight)",
                          color: "var(--onyx-highlight)",
                          backgroundColor: "var(--onyx-highlight-bg)",
                        }}
                      >
                        <Award className="w-3.5 h-3.5" />
                        Champion Podium & Certificate
                      </button>
                    )}

                    <button
                      onClick={() => {
                        soundFX.playClick();
                        setPickemModalOpen(true);
                      }}
                      className="onyx-btn-secondary flex items-center gap-1.5"
                      title="Campus Bracket Pick'em Challenge"
                    >
                      <Target className="w-3.5 h-3.5 text-[var(--onyx-highlight)]" />
                      Pick'em Challenge
                    </button>

                    <button
                      onClick={() => {
                        soundFX.playCertificate();
                        setCertModalOpen(true);
                      }}
                      className="onyx-btn-secondary flex items-center gap-1.5"
                      title="Generate Official DTU Certificate"
                    >
                      <Award className="w-3.5 h-3.5 text-[var(--onyx-highlight)]" />
                      Certificate
                    </button>

                    {/* Broadcast Overlay for Staff & Broadcasters */}
                    {canBroadcast && (
                      <button
                        onClick={() => setObsOverlayOpen(true)}
                        className="onyx-btn-secondary flex items-center gap-1.5"
                        title="Launch OBS Studio Transparent Stream Overlay"
                      >
                        <Radio className="w-3.5 h-3.5 text-[var(--onyx-live)] animate-pulse" />
                        OBS Overlay
                      </button>
                    )}

                    {/* Staff & Admin Only Tools */}
                    {canCreate && (
                      <>
                        <button
                          onClick={handlePrintReport}
                          className="onyx-btn-secondary flex items-center gap-1.5"
                          title="Print Official College Admin Verification Report"
                        >
                          <FileText className="w-3.5 h-3.5 text-[var(--onyx-info)]" />
                          Report (Print)
                        </button>

                        <button
                          onClick={handleExportMatchesCSV}
                          className="onyx-btn-secondary flex items-center gap-1.5"
                          title="Export Match Results CSV"
                        >
                          <Download className="w-3.5 h-3.5 text-[var(--onyx-success)]" />
                          CSV
                        </button>
                      </>
                    )}
                  </div>
                </div>



                {/* Subtabs for Round-Robin */}
                {selectedTournament.format === "round_robin" && (
                  <div className="onyx-tabs text-xs">
                    <button
                      onClick={() => setActiveTab("standings")}
                      className={`onyx-tab ${activeTab === "standings" ? "active" : ""}`}
                    >
                      Live Standings Table
                    </button>
                    <button
                      onClick={() => setActiveTab("bracket")}
                      className={`onyx-tab ${activeTab === "bracket" ? "active" : ""}`}
                    >
                      Round Robin Fixtures
                    </button>
                  </div>
                )}

                {/* Single Elimination Bracket or Round Fixtures */}
                {activeTab === "bracket" && (
                  <div className="onyx-card !p-5 overflow-x-auto min-h-[420px]">
                    {bracketData && bracketData.bracket?.length > 0 ? (
                      <div className="flex gap-8 items-stretch py-2 min-w-max">
                        {bracketData.bracket.map((round) => (
                          <div key={round.roundNumber} className="w-64 flex flex-col">
                            <div className="mb-3 pb-2 border-b border-[var(--onyx-border)] flex items-center justify-between">
                              <span className="text-xs font-bold text-[var(--onyx-text-primary)] uppercase tracking-wider">
                                {round.name}
                              </span>
                              <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
                                {round.matches.length} match(es)
                              </span>
                            </div>

                            <div className="flex-1 flex flex-col justify-around gap-4">
                              {round.matches.map((m) => {
                                const p1 = m.participants.find((p) => p.slot === 1);
                                const p2 = m.participants.find((p) => p.slot === 2);
                                const isClickable = Boolean(onSelectMatch);

                                return (
                                  <div
                                    key={m.id}
                                    onClick={() => onSelectMatch && onSelectMatch(selectedTournament.id, m.id)}
                                    className={`p-3.5 rounded-xl border text-xs transition-all ${
                                      m.status === "completed"
                                        ? "bg-[var(--onyx-bg-surface)] border-[var(--onyx-border)]"
                                        : m.status === "in_progress"
                                        ? "bg-[var(--onyx-bg-elevated)] border-[var(--onyx-accent)] shadow-[0_0_12px_rgba(255,38,63,0.2)]"
                                        : "bg-[var(--onyx-bg-elevated)] border-[var(--onyx-border)]"
                                    } ${isClickable ? "hover:border-[var(--onyx-accent)] cursor-pointer" : ""}`}
                                  >
                                    <div className="flex items-center justify-between text-[10px] text-[var(--onyx-text-tertiary)] mb-2 pb-1.5 border-b border-[var(--onyx-border-subtle)] font-mono">
                                      <span>Match #{m.matchNumber}</span>
                                      <span
                                        className={`font-semibold capitalize ${
                                          m.status === "completed"
                                            ? "text-[var(--onyx-text-secondary)]"
                                            : m.status === "in_progress"
                                            ? "text-[var(--onyx-accent)]"
                                            : "text-[var(--onyx-text-tertiary)]"
                                        }`}
                                      >
                                        {m.status.replace("_", " ")}
                                      </span>
                                    </div>

                                    {/* Participant 1 */}
                                    <div
                                      className={`flex items-center justify-between py-1.5 px-2 rounded-md ${
                                        p1?.isWinner
                                          ? "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] font-bold border border-[var(--onyx-success-border)]"
                                          : "text-[var(--onyx-text-primary)]"
                                      }`}
                                    >
                                      <span className="truncate">
                                        {p1?.teamName || p1?.gamerTag || p1?.playerName || "TBD / BYE"}
                                      </span>
                                      {p1?.isWinner && (
                                        <CheckCircle className="w-3.5 h-3.5 text-[var(--onyx-success)] shrink-0 ml-1.5" />
                                      )}
                                    </div>

                                    {/* Participant 2 */}
                                    <div
                                      className={`flex items-center justify-between py-1.5 px-2 rounded-md mt-1 ${
                                        p2?.isWinner
                                          ? "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] font-bold border border-[var(--onyx-success-border)]"
                                          : "text-[var(--onyx-text-primary)]"
                                      }`}
                                    >
                                      <span className="truncate">
                                        {p2?.teamName || p2?.gamerTag || p2?.playerName || "TBD / BYE"}
                                      </span>
                                      {p2?.isWinner && (
                                        <CheckCircle className="w-3.5 h-3.5 text-[var(--onyx-success)] shrink-0 ml-1.5" />
                                      )}
                                    </div>

                                    {m.status !== "completed" && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          window.location.hash = "#analyzer";
                                        }}
                                        className="mt-2.5 w-full py-1.5 px-2.5 rounded-lg bg-[var(--onyx-bg-surface)] hover:bg-[var(--onyx-bg-hover)] text-[11px] text-[var(--onyx-accent)] font-semibold flex items-center justify-center gap-1.5 border border-[var(--onyx-border)] transition"
                                      >
                                        <Scan className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                                        Verify via AI Screenshot
                                      </button>
                                    )}

                                    {isClickable && (
                                      <div className="mt-2 text-[10px] text-[var(--onyx-text-secondary)] text-right flex items-center justify-end gap-1 hover:text-[var(--onyx-accent)] transition">
                                        <span>Open Control</span>
                                        <ChevronRight className="w-3 h-3" />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center h-64 text-[var(--onyx-text-secondary)] text-xs">
                        <Swords className="w-8 h-8 text-[var(--onyx-text-tertiary)] mb-2.5" />
                        <p className="font-semibold text-[var(--onyx-text-primary)]">
                          No fixtures generated yet for this tournament.
                        </p>
                        <p className="text-[11px] text-[var(--onyx-text-secondary)] mt-1">
                          Close registration and click "Generate Fixtures" to produce the bracket tree.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Standings Table for Round Robin */}
                {activeTab === "standings" && (
                  <div className="onyx-card !p-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--onyx-border)] text-[10px] text-[var(--onyx-text-secondary)] uppercase tracking-wider font-mono">
                          <th className="py-2.5 px-3">#</th>
                          <th className="py-2.5 px-3">Competitor</th>
                          <th className="py-2.5 px-2 text-center">P</th>
                          <th className="py-2.5 px-2 text-center">W</th>
                          <th className="py-2.5 px-2 text-center">D</th>
                          <th className="py-2.5 px-2 text-center">L</th>
                          <th className="py-2.5 px-2 text-center">GF</th>
                          <th className="py-2.5 px-2 text-center">GA</th>
                          <th className="py-2.5 px-2 text-center">GD</th>
                          <th className="py-2.5 px-3 text-right">PTS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--onyx-border-subtle)]">
                        {standings.map((s, idx) => (
                          <tr key={s.registrationId} className="hover:bg-[var(--onyx-bg-hover)] transition">
                            <td className="py-2.5 px-3 font-mono font-bold text-[var(--onyx-text-secondary)]">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-[var(--onyx-text-primary)]">
                              {s.teamName || s.gamerTag || s.playerName || "Entry"}
                            </td>
                            <td className="py-2.5 px-2 text-center text-[var(--onyx-text-secondary)]">
                              {s.played}
                            </td>
                            <td className="py-2.5 px-2 text-center text-[var(--onyx-success)] font-semibold">
                              {s.wins}
                            </td>
                            <td className="py-2.5 px-2 text-center text-[var(--onyx-text-secondary)]">
                              {s.draws}
                            </td>
                            <td className="py-2.5 px-2 text-center text-[var(--onyx-error)] font-semibold">
                              {s.losses}
                            </td>
                            <td className="py-2.5 px-2 text-center text-[var(--onyx-text-secondary)]">
                              {s.goalsFor}
                            </td>
                            <td className="py-2.5 px-2 text-center text-[var(--onyx-text-secondary)]">
                              {s.goalsAgainst}
                            </td>
                            <td className="py-2.5 px-2 text-center font-semibold text-[var(--onyx-text-primary)]">
                              {s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}
                            </td>
                            <td className="py-2.5 px-3 text-right font-extrabold text-[var(--onyx-highlight)] text-sm font-mono">
                              {s.points}
                            </td>
                          </tr>
                        ))}
                        {standings.length === 0 && (
                          <tr>
                            <td colSpan={10} className="py-8 text-center text-[var(--onyx-text-secondary)]">
                              No verified match results recorded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-12 text-center border border-[var(--onyx-border)] rounded-2xl bg-[var(--onyx-bg-surface)] text-[var(--onyx-text-secondary)] shadow-[var(--onyx-shadow-card)]">
                Select a tournament on the left to view fixtures and brackets.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Registrations & Waitlist Management Section */}
      {viewSection === "registrations" && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] flex items-center justify-between shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] onyx-floating-card">
            <div>
              <h2 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[var(--onyx-accent)]" />
                Active Tournament Registrations & Waitlist
              </h2>
              <p className="text-[11px] text-[var(--onyx-text-secondary)] mt-0.5">
                Review your registrations across all tournaments. If you cancel, waitlisted entrants are automatically promoted.
              </p>
            </div>
            <button
              onClick={loadMyRegistrations}
              disabled={actionLoading}
              className="onyx-btn-secondary"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${actionLoading ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {myRegistrations.map((reg) => (
              <div
                key={reg.id}
                className="onyx-card !p-5 space-y-3.5 flex flex-col justify-between group relative overflow-hidden transition-all"
                style={{
                  borderTopWidth: "3px",
                  borderTopColor: "var(--onyx-game-accent, var(--onyx-accent))",
                }}
              >
                {/* Subtle contextual game hero artwork watermark */}
                <div
                  className="absolute right-0 top-0 bottom-0 w-44 opacity-[0.06] pointer-events-none select-none overflow-hidden group-hover:opacity-[0.14] transition-opacity"
                  style={{
                    maskImage: "linear-gradient(to right, transparent, black 70%)",
                    WebkitMaskImage: "linear-gradient(to right, transparent, black 70%)",
                  }}
                >
                  <img
                    src={getGameHeroAsset(reg.game)}
                    alt=""
                    aria-hidden="true"
                    className="w-full h-full object-cover object-center"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </div>

                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--onyx-accent)] font-mono">
                      {formatGameName(reg.game)}
                    </span>
                    <span
                      className={`onyx-badge ${
                        reg.status === "confirmed"
                          ? "onyx-badge-success"
                          : reg.status === "waitlisted"
                          ? "onyx-badge-warning"
                          : reg.status === "registered"
                          ? "onyx-badge-info"
                          : "onyx-badge-error"
                      }`}
                    >
                      {reg.status.toUpperCase()}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-[var(--onyx-text-primary)]">
                    {reg.tournamentName}
                  </h3>
                  <div className="mt-3 space-y-1.5 text-[11px] text-[var(--onyx-text-secondary)]">
                    <div className="flex justify-between">
                      <span>Format:</span>
                      <strong className="text-[var(--onyx-text-primary)] capitalize">
                        {reg.format.replace("_", " ")}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Entry Type:</span>
                      <strong className="text-[var(--onyx-text-primary)] capitalize">
                        {reg.entryType}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Stage:</span>
                      <strong className="text-[var(--onyx-text-primary)] capitalize">
                        {reg.tournamentStatus.replace("_", " ")}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--onyx-border-subtle)] flex items-center justify-between relative z-10">
                  <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
                    ID: {reg.id.slice(0, 8)}...
                  </span>

                  {reg.status !== "cancelled" &&
                    !["completed", "cancelled"].includes(reg.tournamentStatus) && (
                      <button
                        onClick={() => handleCancelRegistration(reg.tournamentId, reg.id)}
                        disabled={actionLoading}
                        className="onyx-btn-danger text-xs py-1.5 px-3.5 shadow-md flex items-center gap-1.5 font-bold"
                        title="Cancel tournament registration"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Cancel Entry</span>
                      </button>
                    )}
                </div>
              </div>
            ))}

            {myRegistrations.length === 0 && (
              <div className="md:col-span-3 p-12 text-center border border-dashed border-[var(--onyx-border)] rounded-2xl text-[var(--onyx-text-secondary)] text-xs bg-[var(--onyx-bg-surface)]">
                You do not have any tournament registrations yet. Go to the Events tab to register for upcoming tournaments.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Create Tournament (portaled to document.body for crisp viewport centering & backdrop blur) */}
      {createModalOpen &&
        createPortal(
          <div
            className="onyx-modal-backdrop fixed inset-0 z-[120] flex items-center justify-center p-4"
            style={{
              background: "rgba(5, 7, 12, 0.58)",
              backdropFilter: "blur(32px) saturate(165%)",
              WebkitBackdropFilter: "blur(32px) saturate(165%)",
            }}
            onClick={(e) => e.target === e.currentTarget && setCreateModalOpen(false)}
          >
          <div className="onyx-modal onyx-modal-panel space-y-4 max-h-[90vh] overflow-y-auto onyx-tactile-scroll">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
              <h2 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[var(--onyx-accent)]" />
                Create New Tournament
              </h2>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="onyx-icon-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTournament} className="space-y-4 text-xs">
              <div>
                <label className="onyx-label mb-1">Select Event *</label>
                {eventsList.length > 0 ? (
                  <select
                    required
                    value={createEventId}
                    onChange={(e) => setCreateEventId(e.target.value)}
                    className="onyx-input"
                  >
                    {eventsList.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name} ({ev.status.toUpperCase()})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="p-3 bg-[var(--onyx-warning-bg)] border border-[var(--onyx-warning-border)] rounded-xl text-[var(--onyx-warning)]">
                    No events exist yet. Please create an event in the Events tab first.
                  </div>
                )}
              </div>

              <div>
                <label className="onyx-label mb-1">Tournament Name *</label>
                <input
                  required
                  placeholder="e.g. Tekken 7 Masters Championship"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="onyx-label mb-1">Game Title</label>
                  <select
                    value={createGame}
                    onChange={(e) => setCreateGame(e.target.value)}
                    className="onyx-input"
                  >
                    <option value="fc26">EA SPORTS FC 26</option>
                    <option value="valorant">Valorant</option>
                    <option value="cs2">Counter-Strike 2</option>
                    <option value="bgmi">BGMI</option>
                    <option value="tekken7">Tekken 7</option>
                    <option value="r6_siege">Rainbow Six Siege</option>
                    <option value="f1_25">F1 25</option>
                    <option value="mortal_kombat1">Mortal Kombat 1</option>
                  </select>
                </div>

                <div>
                  <label className="onyx-label mb-1">Tournament Format</label>
                  <select
                    value={createFormat}
                    onChange={(e) =>
                      setCreateFormat(
                        e.target.value as "single_elimination" | "round_robin" | "double_elimination"
                      )
                    }
                    className="onyx-input"
                  >
                    <option value="single_elimination">Single Elimination</option>
                    <option value="double_elimination">Double Elimination</option>
                    <option value="round_robin">Round-Robin</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="onyx-label mb-1">Entry Type</label>
                  <select
                    value={createEntryType}
                    onChange={(e) => setCreateEntryType(e.target.value as "individual" | "team")}
                    className="onyx-input"
                  >
                    <option value="individual">Individual</option>
                    <option value="team">Team Entry</option>
                  </select>
                </div>

                <div>
                  <label className="onyx-label mb-1">Participant Capacity</label>
                  <input
                    type="number"
                    min="2"
                    max="10000"
                    placeholder="e.g. 16, 32 or empty"
                    value={createCapacity}
                    onChange={(e) =>
                      setCreateCapacity(e.target.value === "" ? "" : Number(e.target.value))
                    }
                    className="onyx-input"
                  />
                </div>
              </div>

              {createEntryType === "team" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] rounded-xl">
                  <div>
                    <label className="onyx-label mb-1">Min Team Size</label>
                    <input
                      type="number"
                      min="2"
                      max="20"
                      value={createMinTeamSize}
                      onChange={(e) => setCreateMinTeamSize(Number(e.target.value))}
                      className="onyx-input"
                    />
                  </div>
                  <div>
                    <label className="onyx-label mb-1">Max Team Size</label>
                    <input
                      type="number"
                      min={createMinTeamSize}
                      max="20"
                      value={createMaxTeamSize}
                      onChange={(e) => setCreateMaxTeamSize(Number(e.target.value))}
                      className="onyx-input"
                    />
                  </div>
                  <div>
                    <label className="onyx-label mb-1">Team Size Rule</label>
                    <select
                      value={createTeamSizeRule}
                      onChange={(e) => setCreateTeamSizeRule(e.target.value as TeamSizeRule)}
                      className="onyx-input cursor-pointer"
                    >
                      <option value="any">Any Size</option>
                      <option value="even">Even Only (2, 4, 6...)</option>
                      <option value="odd">Odd Only (3, 5, 7...)</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="onyx-label mb-1">Initial Status</label>
                <select
                  value={createStatus}
                  onChange={(e) =>
                    setCreateStatus(e.target.value as "draft" | "registration_open")
                  }
                  className="onyx-input"
                >
                  <option value="registration_open">Open for Registrations Immediately</option>
                  <option value="draft">Save as Draft (Private)</option>
                </select>
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-[var(--onyx-border)]">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="onyx-btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || eventsList.length === 0}
                  className="onyx-btn-primary flex-1"
                >
                  Create Tournament
                </button>
              </div>
            </form>
          </div>
          </div>,
          document.body,
        )}

      {/* Modal: In-Page Tournament Registration (portaled to document.body so viewport centering isn't trapped by page transforms) */}
      {registeringTournament &&
        createPortal(
          <div
            className="onyx-modal-backdrop"
            role="presentation"
            onClick={(e) => e.target === e.currentTarget && setRegisteringTournament(null)}
          >
          <div
            className="onyx-modal onyx-modal-compact onyx-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={`Register for ${registeringTournament.name}`}
          >
            <div
              className="flex items-center justify-between pb-3.5 mb-4"
              style={{ borderBottom: "1px solid var(--onyx-border)" }}
            >
              <div>
                <span className="onyx-modal-eyebrow">TOURNAMENT REGISTRATION</span>
                <h2
                  className="text-base font-bold mt-0.5"
                  style={{ color: "var(--onyx-text-primary)" }}
                >
                  Register for {registeringTournament.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRegisteringTournament(null)}
                className="onyx-icon-btn"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {registerError && (
              <div className="mb-3 p-3 rounded-xl text-xs flex items-start gap-2 bg-[var(--onyx-error-bg)] border border-[var(--onyx-error-border)] text-[var(--onyx-error)]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{registerError}</span>
              </div>
            )}

            {registeringTournament.entryType === "individual" ? (
              <div className="space-y-3 text-xs" style={{ color: "var(--onyx-text-secondary)" }}>
                <p>
                  You are registering as an{" "}
                  <strong style={{ color: "var(--onyx-text-primary)" }}>Individual Player</strong>.
                  Your participant profile identity will be automatically linked from your verified
                  session.
                </p>
                <div
                  className="p-3 rounded-xl text-[11px]"
                  style={{
                    background: "var(--onyx-bg-elevated)",
                    border: "1px solid var(--onyx-border)",
                    color: "var(--onyx-text-secondary)",
                  }}
                >
                  <span>
                    Entry: Individual • Game:{" "}
                    <strong style={{ color: "var(--onyx-text-primary)" }}>
                      {formatGameName(registeringTournament.game)}
                    </strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs" style={{ color: "var(--onyx-text-secondary)" }}>
                <p>
                  This is a{" "}
                  <strong style={{ color: "var(--onyx-text-primary)" }}>Team Entry</strong>{" "}
                  tournament
                  {registeringTournament.minTeamSize && registeringTournament.maxTeamSize
                    ? ` (${registeringTournament.minTeamSize}–${registeringTournament.maxTeamSize} members · ${formatTeamSizeRuleLabel(normalizeTeamSizeRule(registeringTournament.settings?.teamSizeRule))})`
                    : ""}
                  . Select an eligible team where you are captain, or create a new team right here.
                </p>

                {userTeams.filter((team) => team.isCaptain).length > 0 ? (
                  <div className="space-y-2.5">
                    <div>
                      <label className="onyx-label mb-1.5">Select Your Team</label>
                      <select
                        value={selectedTeamId}
                        onChange={(e) => setSelectedTeamId(e.target.value)}
                        className="onyx-input"
                      >
                        <option value="">-- Choose team --</option>
                        {userTeams
                          .filter((team) => team.isCaptain)
                          .map((team) => (
                            <option key={team.id} value={team.id}>
                              {team.name} {team.tag ? `[${team.tag}]` : ""} (Captain
                              {team.members ? ` · ${team.members.length} members` : ""})
                            </option>
                          ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const target = registeringTournament;
                        setRegisteringTournament(null);
                        setTeamBuilderTournament(target);
                      }}
                      className="onyx-btn-secondary !rounded-full text-xs px-4 py-1.5 inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                      Create New Team &amp; Invite Players
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div
                      className="p-3.5 rounded-xl flex items-start gap-2.5 text-xs"
                      style={{
                        background: "var(--onyx-warning-bg)",
                        border: "1px solid var(--onyx-warning-border)",
                        color: "var(--onyx-warning)",
                      }}
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        You are not the captain of any team yet. Create your team right here and invite teammates by username or gamer tag!
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const target = registeringTournament;
                        setRegisteringTournament(null);
                        setTeamBuilderTournament(target);
                      }}
                      className="onyx-btn-primary w-full py-2.5 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      Create Team for {registeringTournament.name}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div
              className="flex items-center justify-end gap-3 pt-3 mt-4"
              style={{ borderTop: "1px solid var(--onyx-border)" }}
            >
              <button
                type="button"
                onClick={() => setRegisteringTournament(null)}
                className="onyx-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRegister}
                disabled={
                  actionLoading ||
                  (registeringTournament.entryType === "team" && !selectedTeamId)
                }
                className="onyx-btn-primary"
              >
                {actionLoading ? "Registering..." : "Confirm Registration"}
              </button>
            </div>
          </div>
          </div>,
          document.body,
        )}

      {/* Modal: Organiser Registrants & Waitlist Roster (portaled to body for viewport centering) */}
      {rosterModalOpen &&
        selectedTournament &&
        createPortal(
          <div
            className="onyx-modal-backdrop"
            role="presentation"
            onClick={(e) => e.target === e.currentTarget && closeRosterModal()}
          >
          <div
            className="onyx-modal onyx-modal-panel space-y-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Registrants and waitlist for ${selectedTournament.name}`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
              <div>
                <span className="onyx-modal-eyebrow">ORGANISER ROSTER</span>
                <h2 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2 mt-0.5">
                  <Users className="w-4 h-4 text-[var(--onyx-accent)]" />
                  Registrants & Waitlist · {selectedTournament.name}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadRoster(selectedTournament.id)}
                  disabled={rosterLoading}
                  className="onyx-icon-btn"
                  title="Refresh Roster"
                >
                  <RefreshCw className={`w-4 h-4 ${rosterLoading ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={closeRosterModal}
                  className="onyx-icon-btn"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {rosterFeedback && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center justify-between gap-2 border ${
                  rosterFeedback.type === "success"
                    ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
                    : "bg-[var(--onyx-error-bg)] border-[var(--onyx-error-border)] text-[var(--onyx-error)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  {rosterFeedback.type === "success" ? (
                    <CheckCircle className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{rosterFeedback.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRosterFeedback(null)}
                  className="text-xs font-semibold underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap text-[11px]">
              <span className="onyx-badge onyx-badge-success">
                Confirmed:{" "}
                {rosterList.filter((r) => r.status === "confirmed" || r.status === "registered").length}
              </span>
              <span className="onyx-badge onyx-badge-warning">
                Waitlisted: {rosterList.filter((r) => r.status === "waitlisted").length}
              </span>
              <span className="onyx-badge onyx-badge-error">
                Cancelled: {rosterList.filter((r) => r.status === "cancelled").length}
              </span>
            </div>

            <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
              {rosterLoading ? (
                <div className="p-8 text-center text-xs text-[var(--onyx-text-secondary)]">
                  Loading registrants...
                </div>
              ) : rosterList.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-[var(--onyx-border)] rounded-xl text-xs text-[var(--onyx-text-secondary)]">
                  No registrations recorded for this tournament yet.
                </div>
              ) : (
                rosterList.map((r) => {
                  const displayName =
                    r.entryType === "team"
                      ? r.teamName || "Team"
                      : r.participantName || r.gamerTag || "Participant";
                  return (
                    <div
                      key={r.id}
                      className="p-3 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--onyx-text-primary)] truncate">
                          {displayName}
                          {r.gamerTag && r.entryType !== "team" && (
                            <span className="ml-1.5 font-mono text-[11px] text-[var(--onyx-accent)] font-normal">
                              @{r.gamerTag}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[var(--onyx-text-tertiary)] mt-0.5 flex items-center gap-2">
                          <span className="capitalize">{r.entryType}</span>
                          <span>•</span>
                          <span>{new Date(r.createdAt).toLocaleString()}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`onyx-badge text-[10px] ${
                            r.status === "confirmed" || r.status === "registered"
                              ? "onyx-badge-success"
                              : r.status === "waitlisted"
                              ? "onyx-badge-warning"
                              : "onyx-badge-error"
                          }`}
                        >
                          {r.status.toUpperCase()}
                        </span>
                        {canManageRoster &&
                          r.status !== "cancelled" &&
                          !["in_progress", "completed"].includes(selectedTournament.status) && (
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => handleCancelRegistration(selectedTournament.id, r.id)}
                              className="onyx-btn-danger text-[10px] py-1 px-2"
                              title="Cancel registration"
                            >
                              Cancel
                            </button>
                          )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          </div>,
          document.body,
        )}

      {/* Modal: Edit Tournament (portaled to document.body for crisp viewport centering & backdrop blur) */}
      {editModalOpen &&
        selectedTournament &&
        createPortal(
          <div
            className="onyx-modal-backdrop fixed inset-0 z-[120] flex items-center justify-center p-4"
            style={{
              background: "rgba(5, 7, 12, 0.58)",
              backdropFilter: "blur(32px) saturate(165%)",
              WebkitBackdropFilter: "blur(32px) saturate(165%)",
            }}
            onClick={(e) => e.target === e.currentTarget && setEditModalOpen(false)}
          >
          <div className="onyx-modal onyx-modal-panel space-y-4 max-h-[90vh] overflow-y-auto onyx-tactile-scroll">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
              <div>
                <span className="onyx-modal-eyebrow">TOURNAMENT SETTINGS</span>
                <h2 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2 mt-0.5">
                  <Edit3 className="w-4 h-4 text-[var(--onyx-accent)]" />
                  Edit Tournament
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="onyx-icon-btn"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-xl text-xs flex items-start gap-2 bg-[var(--onyx-error-bg)] border border-[var(--onyx-error-border)] text-[var(--onyx-error)]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleEditTournament} className="space-y-4 text-xs">
              <div>
                <label className="onyx-label mb-1">Tournament Name *</label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="onyx-label mb-1">Game Title</label>
                  <select
                    value={editGame}
                    onChange={(e) => setEditGame(e.target.value)}
                    className="onyx-input"
                  >
                    <option value="fc26">EA SPORTS FC 26</option>
                    <option value="valorant">Valorant</option>
                    <option value="cs2">Counter-Strike 2</option>
                    <option value="bgmi">BGMI</option>
                    <option value="tekken7">Tekken 7</option>
                    <option value="r6_siege">Rainbow Six Siege</option>
                    <option value="f1_25">F1 25</option>
                    <option value="mortal_kombat1">Mortal Kombat 1</option>
                  </select>
                </div>

                <div>
                  <label className="onyx-label mb-1">Tournament Format</label>
                  <select
                    value={editFormat}
                    onChange={(e) =>
                      setEditFormat(
                        e.target.value as
                          | "single_elimination"
                          | "round_robin"
                          | "double_elimination",
                      )
                    }
                    className="onyx-input"
                  >
                    <option value="single_elimination">Single Elimination</option>
                    <option value="double_elimination">Double Elimination</option>
                    <option value="round_robin">Round-Robin</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="onyx-label mb-1">Entry Type</label>
                  <select
                    value={editEntryType}
                    onChange={(e) => setEditEntryType(e.target.value as "individual" | "team")}
                    className="onyx-input"
                  >
                    <option value="individual">Individual</option>
                    <option value="team">Team Entry</option>
                  </select>
                </div>

                <div>
                  <label className="onyx-label mb-1">Participant Capacity</label>
                  <input
                    type="number"
                    min="2"
                    max="10000"
                    placeholder="e.g. 16, 32 or empty"
                    value={editCapacity}
                    onChange={(e) =>
                      setEditCapacity(e.target.value === "" ? "" : Number(e.target.value))
                    }
                    className="onyx-input"
                  />
                </div>
              </div>

              {editEntryType === "team" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] rounded-xl">
                  <div>
                    <label className="onyx-label mb-1">Min Team Size</label>
                    <input
                      type="number"
                      min="2"
                      max="20"
                      value={editMinTeamSize}
                      onChange={(e) => setEditMinTeamSize(Number(e.target.value))}
                      className="onyx-input"
                    />
                  </div>
                  <div>
                    <label className="onyx-label mb-1">Max Team Size</label>
                    <input
                      type="number"
                      min={editMinTeamSize}
                      max="20"
                      value={editMaxTeamSize}
                      onChange={(e) => setEditMaxTeamSize(Number(e.target.value))}
                      className="onyx-input"
                    />
                  </div>
                  <div>
                    <label className="onyx-label mb-1">Team Size Rule</label>
                    <select
                      value={editTeamSizeRule}
                      onChange={(e) => setEditTeamSizeRule(e.target.value as TeamSizeRule)}
                      className="onyx-input cursor-pointer"
                    >
                      <option value="any">Any Size</option>
                      <option value="even">Even Only (2, 4, 6...)</option>
                      <option value="odd">Odd Only (3, 5, 7...)</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 pt-3 border-t border-[var(--onyx-border)]">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="onyx-btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="onyx-btn-primary flex-1"
                >
                  {actionLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
          </div>,
          document.body,
        )}

      {podiumModalOpen && selectedTournament && (
        <PodiumModal
          organisationId={organisationId}
          tournamentId={selectedTournament.id}
          apiUrl={apiUrl}
          onClose={() => setPodiumModalOpen(false)}
        />
      )}

      {obsOverlayOpen && selectedTournament && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col">
          <OBSOverlayView
            organisationId={organisationId}
            apiUrl={apiUrl}
            initialTournamentId={selectedTournament.id}
            onClose={() => setObsOverlayOpen(false)}
          />
        </div>
      )}

      {pickemModalOpen && selectedTournament && (
        <PickemChallengeModal
          isOpen={pickemModalOpen}
          onClose={() => setPickemModalOpen(false)}
          tournamentId={selectedTournament.id}
          tournamentName={selectedTournament.name}
          gameTitle={formatGameName(selectedTournament.game)}
        />
      )}

      {certModalOpen && selectedTournament && (
        <CertificateModal
          isOpen={certModalOpen}
          onClose={() => setCertModalOpen(false)}
          data={{
            recipientName: "Campus Finalist",
            gamerTag: "DTU_Player",
            tournamentName: selectedTournament.name,
            game: selectedTournament.game,
            gameTitle: formatGameName(selectedTournament.game),
            placement: "Top 8 Finalist",
          }}
        />
      )}

      {teamBuilderTournament && (
        <TeamBuilderModal
          organisationId={organisationId}
          apiUrl={apiUrl}
          isStaff={userRole === "owner" || userRole === "admin" || userRole === "organiser"}
          tournament={teamBuilderTournament}
          onClose={() => setTeamBuilderTournament(null)}
          onTeamChanged={() => {
            loadUserTeams();
          }}
          onRegisterTeam={(teamId) => {
            const target = teamBuilderTournament;
            setTeamBuilderTournament(null);
            setSelectedTeamId(teamId);
            setRegisteringTournament(target);
          }}
        />
      )}
    </div>
  );
}
