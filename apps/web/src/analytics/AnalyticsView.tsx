import { useEffect, useState } from "react";
import {
  Activity,
  CalendarDays,
  Users,
  Trophy,
  Swords,
  Gamepad2,
  FileSpreadsheet,
  Clock,
  RefreshCw,
  ArrowUpRight,
  Monitor,
  Layers,
  MapPin,
  AlertCircle,
} from "lucide-react";

interface AnalyticsData {
  counts: {
    activeEvents: number;
    totalEvents: number;
    registeredPlayers: number;
    liveTournaments: number;
    totalTournaments: number;
    totalMatches: number;
    completedMatches: number;
    inProgressMatches: number;
  };
  stations: {
    total: number;
    available: number;
    inUse: number;
    maintenance: number;
    offline: number;
  };
  recentEvents: Array<{
    id: string;
    name: string;
    status: string;
    mode: string;
    startsAt: string | null;
    venueName: string | null;
  }>;
  upcomingMatches: Array<{
    id: string;
    tournamentId: string;
    tournamentName: string;
    game: string;
    matchNumber: number;
    status: string;
    stationName: string | null;
    scheduledAt: string | null;
    participants: string[];
  }>;
}

interface AnalyticsViewProps {
  organisationId: string;
  apiUrl: string;
  onNavigateToEvents?: () => void;
  onNavigateToTournaments?: () => void;
  onNavigateToMatches?: () => void;
}

export function computeStationBreakdown(stations?: Partial<AnalyticsData["stations"]> | null) {
  const total = stations?.total ?? 0;
  const available = stations?.available ?? 0;
  const inUse = stations?.inUse ?? 0;
  const maintenance = stations?.maintenance ?? 0;
  const offline = stations?.offline ?? 0;

  const availPct = total > 0 ? Math.round((available / total) * 100) : 0;
  const inUsePct = total > 0 ? Math.round((inUse / total) * 100) : 0;
  const maintPct = total > 0 ? Math.round((maintenance / total) * 100) : 0;
  const offlinePct = total > 0 ? Math.max(0, 100 - availPct - inUsePct - maintPct) : 0;

  return {
    total,
    available,
    inUse,
    maintenance,
    offline,
    availPct,
    inUsePct,
    maintPct,
    offlinePct,
  };
}

export function AnalyticsView({
  organisationId,
  apiUrl,
  onNavigateToEvents,
  onNavigateToTournaments,
  onNavigateToMatches,
}: AnalyticsViewProps) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${apiUrl}/api/organisations/${organisationId}/analytics/overview`, {
        credentials: "include",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error || `Failed to load analytics (HTTP ${res.status})`);
      }
      setData(json);
    } catch (err) {
      console.error(err);
      setData(null);
      setError(err instanceof Error ? err.message : "Failed to load analytics data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [organisationId]);

  const handleExportCSV = () => {
    if (!data) return;
    setExporting(true);

    const rows = [
      ["Category", "Metric", "Value"],
      ["Events", "Active Events", data.counts?.activeEvents ?? 0],
      ["Events", "Total Events", data.counts?.totalEvents ?? 0],
      ["Players", "Registered Unique Players", data.counts?.registeredPlayers ?? 0],
      ["Tournaments", "Live Tournaments", data.counts?.liveTournaments ?? 0],
      ["Tournaments", "Total Tournaments", data.counts?.totalTournaments ?? 0],
      ["Matches", "Total Matches", data.counts?.totalMatches ?? 0],
      ["Matches", "Completed Matches", data.counts?.completedMatches ?? 0],
      ["Matches", "In-Progress Matches", data.counts?.inProgressMatches ?? 0],
      ["Stations", "Total Gaming Stations", data.stations?.total ?? 0],
      ["Stations", "Available", data.stations?.available ?? 0],
      ["Stations", "In Use", data.stations?.inUse ?? 0],
      ["Stations", "Maintenance", data.stations?.maintenance ?? 0],
    ];

    const csvContent = "data:text/csv;charset=utf-8," + rows.map((e) => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `ONYX_Operational_Report_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setExporting(false);
  };

  const {
    total: stationTotal,
    available: stationAvailable,
    inUse: stationInUse,
    maintenance: stationMaintenance,
    offline: stationOffline,
    availPct,
    inUsePct,
    maintPct,
    offlinePct,
  } = computeStationBreakdown(data?.stations);

  const getMatchStatusBadge = (status: string) => {
    switch (status) {
      case "in_progress":
        return (
          <span className="onyx-badge onyx-badge-accent gap-1.5 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-accent)] animate-pulse" />
            LIVE · IN PROGRESS
          </span>
        );
      case "ready":
        return (
          <span className="onyx-badge onyx-badge-info font-mono">
            READY
          </span>
        );
      case "scheduled":
        return (
          <span className="onyx-badge onyx-badge-champagne font-mono">
            SCHEDULED
          </span>
        );
      case "completed":
        return (
          <span className="onyx-badge onyx-badge-success font-mono">
            COMPLETED
          </span>
        );
      default:
        return (
          <span className="onyx-badge bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] border border-[var(--onyx-border)] font-mono">
            {status.replace(/_/g, " ").toUpperCase()}
          </span>
        );
    }
  };

  const getEventStatusBadge = (status: string) => {
    switch (status) {
      case "in_progress":
      case "registration_open":
        return (
          <span className="onyx-badge onyx-badge-accent">
            {status.replace(/_/g, " ")}
          </span>
        );
      case "published":
        return (
          <span className="onyx-badge onyx-badge-champagne">
            published
          </span>
        );
      case "completed":
        return (
          <span className="onyx-badge onyx-badge-success">
            completed
          </span>
        );
      default:
        return (
          <span className="onyx-badge bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] border border-[var(--onyx-border)]">
            {status.replace(/_/g, " ")}
          </span>
        );
    }
  };

  return (
    <div className="onyx-page-transition space-y-6">
      {/* 1. Header & Live Telemetry Deck */}
      <div className="p-6 sm:p-7 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="onyx-badge onyx-badge-accent font-mono text-[10px] font-bold tracking-wider uppercase flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-accent)] animate-pulse" />
                TELEMETRY LIVE
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] text-xs font-mono font-medium text-[var(--onyx-text-secondary)]">
                DTU ESPORTS OPS
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--onyx-text-primary)] flex items-center gap-2.5">
              <Activity className="w-6 h-6 text-[var(--onyx-accent)]" />
              Operations Analytics & Reports
            </h1>

            <p className="text-xs text-[var(--onyx-text-secondary)] max-w-2xl leading-relaxed">
              Real-time multi-tenant telemetry: participant engagement, hardware station velocity, and match progression.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto shrink-0">
            <button
              onClick={handleExportCSV}
              disabled={exporting || loading || !data}
              className="onyx-btn-secondary text-xs"
              title="Download full operational metrics CSV report"
            >
              <FileSpreadsheet className="w-4 h-4 text-[var(--onyx-accent)]" />
              {exporting ? "Generating CSV..." : "Export CSV Report"}
            </button>
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] hover:bg-[var(--onyx-bg-hover)] text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] transition"
              title="Refresh telemetry"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[var(--onyx-accent)]" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div
          className="p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs"
          style={{
            backgroundColor: "rgba(255, 38, 63, 0.08)",
            borderColor: "rgba(255, 38, 63, 0.3)",
            color: "var(--onyx-error)",
          }}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="onyx-btn-secondary px-3 py-1 text-xs font-semibold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. KPI Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Active Events */}
        <div
          onClick={onNavigateToEvents}
          className={`onyx-card onyx-living-bulge transition-all ${
            onNavigateToEvents ? "cursor-pointer hover:border-[var(--onyx-accent)]" : ""
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--onyx-text-tertiary)] uppercase tracking-wider">
              Active Events
            </span>
            <div className="p-2 rounded-xl bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.2)]">
              <CalendarDays className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--onyx-text-primary)] mt-3 tracking-tight font-sans">
            {data?.counts?.activeEvents ?? 0}
          </div>
          <div className="text-[11px] text-[var(--onyx-text-secondary)] mt-1.5 flex items-center justify-between">
            <span>out of {data?.counts?.totalEvents ?? 0} total events</span>
            {onNavigateToEvents && (
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--onyx-text-tertiary)]" />
            )}
          </div>
        </div>

        {/* Registered Players */}
        <div className="onyx-card onyx-living-bulge transition-all">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--onyx-text-tertiary)] uppercase tracking-wider">
              Registered Players
            </span>
            <div className="p-2 rounded-xl bg-[var(--onyx-highlight-bg)] text-[var(--onyx-highlight)] border border-[rgba(245,166,35,0.2)]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--onyx-text-primary)] mt-3 tracking-tight font-sans">
            {data?.counts?.registeredPlayers ?? 0}
          </div>
          <div className="text-[11px] text-[var(--onyx-text-secondary)] mt-1.5">
            unique confirmed competitors
          </div>
        </div>

        {/* Live Tournaments */}
        <div
          onClick={onNavigateToTournaments}
          className={`onyx-card onyx-living-bulge transition-all ${
            onNavigateToTournaments ? "cursor-pointer hover:border-[var(--onyx-accent)]" : ""
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--onyx-text-tertiary)] uppercase tracking-wider">
              Live Tournaments
            </span>
            <div className="p-2 rounded-xl bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.2)]">
              <Trophy className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--onyx-text-primary)] mt-3 tracking-tight font-sans">
            {data?.counts?.liveTournaments ?? 0}
          </div>
          <div className="text-[11px] text-[var(--onyx-text-secondary)] mt-1.5 flex items-center justify-between">
            <span>out of {data?.counts?.totalTournaments ?? 0} configured</span>
            {onNavigateToTournaments && (
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--onyx-text-tertiary)]" />
            )}
          </div>
        </div>

        {/* Matches Completed */}
        <div
          onClick={onNavigateToMatches}
          className={`onyx-card transition-all ${
            onNavigateToMatches ? "cursor-pointer hover:border-[var(--onyx-accent)] hover:-translate-y-0.5" : ""
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--onyx-text-tertiary)] uppercase tracking-wider">
              Matches Completed
            </span>
            <div className="p-2 rounded-xl bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)]">
              <Swords className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--onyx-text-primary)] mt-3 tracking-tight font-sans">
            {data?.counts?.completedMatches ?? 0}
          </div>
          <div className="text-[11px] text-[var(--onyx-text-secondary)] mt-1.5 flex items-center justify-between">
            <span>
              {data?.counts?.inProgressMatches ?? 0} in progress · {data?.counts?.totalMatches ?? 0} total
            </span>
            {onNavigateToMatches && (
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--onyx-text-tertiary)]" />
            )}
          </div>
        </div>
      </div>

      {/* 3. Gaming Station Utilization & Hardware Telemetry */}
      <div className="onyx-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-[var(--onyx-accent)]" />
              Hardware Station Utilization
            </h3>
            <p className="text-xs text-[var(--onyx-text-secondary)] mt-0.5">
              Live allocation across physical arena monitors, PC setups, and console rigs.
            </p>
          </div>
          <span className="onyx-badge onyx-badge-accent self-start sm:self-auto text-xs font-mono font-semibold px-3 py-1">
            {stationTotal} Total Setup{stationTotal === 1 ? "" : "s"}
          </span>
        </div>

        {/* Visual Multi-Segment Bar */}
        <div className="h-3 w-full bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] rounded-full overflow-hidden flex">
          {stationTotal === 0 ? (
            <div className="w-full h-full bg-[var(--onyx-bg-elevated)]" title="No stations configured" />
          ) : (
            <>
              <div
                style={{ width: `${availPct}%` }}
                className="bg-[var(--onyx-success)] transition-all duration-500"
                title={`Available: ${availPct}% (${stationAvailable})`}
              />
              <div
                style={{ width: `${inUsePct}%` }}
                className="bg-[var(--onyx-accent)] transition-all duration-500"
                title={`In Use: ${inUsePct}% (${stationInUse})`}
              />
              <div
                style={{ width: `${maintPct}%` }}
                className="bg-[var(--onyx-warning)] transition-all duration-500"
                title={`Maintenance: ${maintPct}% (${stationMaintenance})`}
              />
              <div
                style={{ width: `${offlinePct}%` }}
                className="bg-[var(--onyx-text-muted)] transition-all duration-500"
                title={`Offline: ${offlinePct}% (${stationOffline})`}
              />
            </>
          )}
        </div>

        {/* Legend / Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--onyx-success)] shrink-0" />
              <span className="text-[var(--onyx-text-secondary)]">Available</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-sm font-bold text-[var(--onyx-text-primary)]">
                {stationAvailable}
              </strong>
              <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
                {availPct}%
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--onyx-accent)] shrink-0" />
              <span className="text-[var(--onyx-text-secondary)]">In Match</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-sm font-bold text-[var(--onyx-text-primary)]">
                {stationInUse}
              </strong>
              <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
                {inUsePct}%
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--onyx-warning)] shrink-0" />
              <span className="text-[var(--onyx-text-secondary)]">Maintenance</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-sm font-bold text-[var(--onyx-text-primary)]">
                {stationMaintenance}
              </strong>
              <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
                {maintPct}%
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--onyx-text-muted)] shrink-0" />
              <span className="text-[var(--onyx-text-secondary)]">Offline</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <strong className="text-sm font-bold text-[var(--onyx-text-primary)]">
                {stationOffline}
              </strong>
              <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
                {offlinePct}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Match Progression & Recent Campus Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Match Stream (Left 2 cols) */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-5 border-b border-[var(--onyx-border)] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[var(--onyx-text-primary)] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[var(--onyx-accent)]" />
                  Live & Scheduled Match Stream
                </h3>
                <p className="text-xs text-[var(--onyx-text-secondary)] mt-0.5">
                  Matches currently underway or assigned to tournament stations.
                </p>
              </div>
              {onNavigateToMatches && (
                <button
                  onClick={onNavigateToMatches}
                  className="text-xs font-semibold text-[var(--onyx-accent)] hover:text-[var(--onyx-accent-hover)] inline-flex items-center gap-1 transition"
                >
                  All Matches <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-tertiary)] border-b border-[var(--onyx-border)] text-[11px] uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4 font-mono">Match</th>
                    <th className="py-3 px-4">Tournament / Game</th>
                    <th className="py-3 px-4">Competitors</th>
                    <th className="py-3 px-4">Station</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--onyx-border)]">
                  {!data?.upcomingMatches || data.upcomingMatches.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-[var(--onyx-text-tertiary)]">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Clock className="w-8 h-8 text-[var(--onyx-text-muted)] opacity-50" />
                          <p className="text-xs font-medium">No active or scheduled matches right now.</p>
                          <p className="text-[11px] text-[var(--onyx-text-muted)]">
                            When matches are seeded or stations assigned, they will stream here in real time.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    data.upcomingMatches.map((m) => (
                      <tr key={m.id} className="hover:bg-[var(--onyx-bg-hover)] transition-colors">
                        <td className="py-3 px-4 font-mono font-semibold text-[var(--onyx-text-primary)]">
                          #{m.matchNumber}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[var(--onyx-text-primary)]">{m.tournamentName}</div>
                          <div className="text-[10px] text-[var(--onyx-text-tertiary)] uppercase font-semibold tracking-wider">
                            {m.game}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[var(--onyx-text-secondary)] font-medium">
                          {m.participants.length > 0 ? m.participants.join(" vs ") : "TBD vs TBD"}
                        </td>
                        <td className="py-3 px-4">
                          {m.stationName ? (
                            <span className="inline-flex items-center gap-1.5 text-[var(--onyx-text-primary)] font-medium">
                              <Monitor className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                              {m.stationName}
                            </span>
                          ) : (
                            <span className="text-[var(--onyx-text-muted)] italic">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {getMatchStatusBadge(m.status)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Recent Events & Campus Schedule (Right 1 col) */}
        <div className="rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-5 border-b border-[var(--onyx-border)] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[var(--onyx-text-primary)] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[var(--onyx-accent)]" />
                  Recent Campus Events
                </h3>
                <p className="text-xs text-[var(--onyx-text-secondary)] mt-0.5">
                  Latest club stages & tournaments
                </p>
              </div>
              {onNavigateToEvents && (
                <button
                  onClick={onNavigateToEvents}
                  className="text-xs font-semibold text-[var(--onyx-accent)] hover:text-[var(--onyx-accent-hover)] inline-flex items-center gap-1 transition"
                >
                  Events <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="p-4 space-y-3">
              {!data?.recentEvents || data.recentEvents.length === 0 ? (
                <div className="py-12 text-center text-[var(--onyx-text-tertiary)] flex flex-col items-center justify-center gap-2">
                  <CalendarDays className="w-8 h-8 text-[var(--onyx-text-muted)] opacity-50" />
                  <p className="text-xs font-medium">No events recorded yet.</p>
                  <p className="text-[11px] text-[var(--onyx-text-muted)]">
                    Published events and LAN tournaments will appear here.
                  </p>
                </div>
              ) : (
                data.recentEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] hover:border-[var(--onyx-accent)] transition-all space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[var(--onyx-text-primary)] truncate">
                        {evt.name}
                      </span>
                      {getEventStatusBadge(evt.status)}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--onyx-text-secondary)]">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[var(--onyx-accent)]" />
                        {evt.venueName || "DTU Main Arena"}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--onyx-text-tertiary)] uppercase">
                        {evt.mode}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
