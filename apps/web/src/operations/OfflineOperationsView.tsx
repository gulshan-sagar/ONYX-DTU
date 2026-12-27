import { useEffect, useState } from "react";
import {
  Gamepad2,
  Users,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Search,
  QrCode,
  RefreshCw,
  X,
  Check,
  Monitor,
  Tv,
  Cpu,
  UserCheck,
  Calendar,
  AlertTriangle,
} from "lucide-react";
import { StationBookingTab } from "./StationBookingTab";
import { soundFX } from "../audio/soundFX";
import { getVenueConfig, VenueConfig } from "./arenaConfigStore";

interface Station {
  id: string;
  name: string;
  stationType: string;
  status: "available" | "in_use" | "maintenance" | "offline";
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface EventItem {
  id: string;
  name: string;
  status: string;
  mode: string;
  venueName: string | null;
}

interface Participant {
  userId: string;
  registrationId: string;
  tournamentId: string;
  tournamentName: string;
  entryType: "individual" | "team";
  teamId?: string | null;
  teamName?: string | null;
  displayName: string;
  gamerTag: string | null;
  email?: string | null;
  isCheckedIn: boolean;
  checkedInAt: string | null;
  checkInMethod: string | null;
}

interface OfflineOperationsViewProps {
  organisationId: string;
  apiUrl: string;
  currentUserName?: string;
  userRole?: string;
  userEmail?: string;
}

export function OfflineOperationsView({
  organisationId,
  apiUrl,
  currentUserName,
  userRole = "participant",
  userEmail,
}: OfflineOperationsViewProps) {
  const [activeTab, setActiveTab] = useState<"stations" | "attendance" | "bookings">("stations");
  const [stations, setStations] = useState<Station[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Dynamic Venue & Arena Location State
  const [venueConfig, setVenueConfig] = useState<VenueConfig>(() => getVenueConfig());

  useEffect(() => {
    const handleConfigUpdate = (e: any) => {
      if (e.detail?.venue) {
        setVenueConfig(e.detail.venue);
      } else {
        setVenueConfig(getVenueConfig());
      }
    };
    window.addEventListener("onyx_arena_config_updated", handleConfigUpdate);
    return () => window.removeEventListener("onyx_arena_config_updated", handleConfigUpdate);
  }, []);

  // New Station Modal state
  const [stationModalOpen, setStationModalOpen] = useState(false);
  const [stationName, setStationName] = useState("");
  const [stationType, setStationType] = useState("ps5");
  const [stationNotes, setStationNotes] = useState("");

  // Quick Check-In state
  const [qrInput, setQrInput] = useState("");
  const [filterCheckIn, setFilterCheckIn] = useState<"all" | "checked_in" | "pending">("all");
  const [searchParticipant, setSearchParticipant] = useState("");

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

  const loadStations = async () => {
    try {
      const res = await api("/stations");
      setStations(res.stations || []);
    } catch (err) {
      console.error(err);
    }
  };

  const loadEvents = async () => {
    try {
      const res = await api("/events");
      const evs: EventItem[] = res.events || [];
      setEvents(evs);
      if (evs.length > 0 && !selectedEventId) {
        setSelectedEventId(evs[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadParticipants = async (eventId: string) => {
    if (!eventId) return;
    try {
      setLoading(true);
      const res = await api(`/events/${eventId}/participants`);
      setParticipants(res.participants || []);
    } catch {
      setParticipants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([loadStations(), loadEvents()]);
      setLoading(false);
    };
    init();
  }, [organisationId]);

  useEffect(() => {
    if (selectedEventId) {
      loadParticipants(selectedEventId);
    }
  }, [selectedEventId]);

  // Station Actions
  const handleCreateStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stationName.trim()) return;
    try {
      setActionLoading(true);
      await api("/stations", {
        method: "POST",
        body: JSON.stringify({
          name: stationName.trim(),
          stationType,
          notes: stationNotes.trim() || null,
        }),
      });
      soundFX.playVictory();
      setMessage({ text: `Station "${stationName}" created successfully!`, type: "success" });
      setStationName("");
      setStationNotes("");
      setStationModalOpen(false);
      await loadStations();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to create station", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStationStatus = async (station: Station) => {
    try {
      soundFX.playClick();
      const nextStatus = station.status === "available" ? "maintenance" : "available";
      await api(`/stations/${station.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadStations();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to update station", type: "error" });
    }
  };

  const handleDeleteStation = async (stationId: string) => {
    if (!confirm("Are you sure you want to delete this gaming station?")) return;
    try {
      soundFX.playClick();
      await api(`/stations/${stationId}`, { method: "DELETE" });
      setMessage({ text: "Gaming station deleted.", type: "success" });
      await loadStations();
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to delete station", type: "error" });
    }
  };

  // Check-In Actions
  const handleCheckInUser = async (userId: string, method: "qr" | "manual" = "manual") => {
    if (!selectedEventId) return;
    try {
      setActionLoading(true);
      await api(`/events/${selectedEventId}/check-in`, {
        method: "POST",
        body: JSON.stringify({ userId, method }),
      });
      soundFX.playVictory();
      setMessage({ text: "Participant successfully checked in!", type: "success" });
      await loadParticipants(selectedEventId);
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Check-in failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInput.trim() || !selectedEventId) return;
    try {
      setActionLoading(true);
      await api(`/events/${selectedEventId}/check-in`, {
        method: "POST",
        body: JSON.stringify({ query: qrInput.trim(), method: "qr" }),
      });
      soundFX.playVictory();
      setMessage({ text: `Check-in recorded for "${qrInput.trim()}"!`, type: "success" });
      setQrInput("");
      await loadParticipants(selectedEventId);
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Check-in failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const filteredParticipants = participants.filter((p) => {
    if (filterCheckIn === "checked_in" && !p.isCheckedIn) return false;
    if (filterCheckIn === "pending" && p.isCheckedIn) return false;
    if (searchParticipant.trim()) {
      const q = searchParticipant.toLowerCase();
      const matchName = p.displayName.toLowerCase().includes(q);
      const matchTag = p.gamerTag?.toLowerCase().includes(q);
      const matchTeam = p.teamName?.toLowerCase().includes(q);
      const matchTourney = p.tournamentName.toLowerCase().includes(q);
      return matchName || matchTag || matchTeam || matchTourney;
    }
    return true;
  });

  const checkedInCount = participants.filter((p) => p.isCheckedIn).length;
  const attendanceRate = participants.length > 0 ? Math.round((checkedInCount / participants.length) * 100) : 0;

  const availableCount = stations.filter((s) => s.status === "available").length;
  const inUseCount = stations.filter((s) => s.status === "in_use").length;
  const maintenanceCount = stations.filter((s) => s.status === "maintenance").length;
  const offlineCount = stations.filter((s) => s.status === "offline").length;

  const getStationIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case "pc":
        return <Cpu className="w-4 h-4 text-[var(--onyx-accent)]" />;
      case "ps5":
      case "playstation":
        return <Gamepad2 className="w-4 h-4 text-[var(--onyx-accent)]" />;
      case "xbox":
        return <Tv className="w-4 h-4 text-[var(--onyx-success)]" />;
      case "switch":
        return <Gamepad2 className="w-4 h-4 text-[var(--onyx-warning)]" />;
      default:
        return <Monitor className="w-4 h-4 text-[var(--onyx-accent)]" />;
    }
  };

  const formatStationTypeName = (type: string) => {
    switch (type.toLowerCase()) {
      case "ps5":
        return "PlayStation 5";
      case "pc":
        return "Gaming PC";
      case "xbox":
        return "Xbox Series X";
      case "switch":
        return "Nintendo Switch";
      case "sim_rig":
        return "Racing / Sim Rig";
      default:
        return type;
    }
  };

  const getStatusBadge = (status: Station["status"]) => {
    switch (status) {
      case "available":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-success)] animate-pulse" />
            Available
          </span>
        );
      case "in_use":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[var(--onyx-accent)]/25 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-accent)]" />
            In Use
          </span>
        );
      case "maintenance":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-warning)]" />
            Maintenance
          </span>
        );
      case "offline":
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-muted)] border border-[var(--onyx-border)] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-text-muted)]" />
            Offline
          </span>
        );
    }
  };

  return (
    <div className="onyx-page-transition space-y-6">
      {/* Header */}
      <div className="p-6 sm:p-7 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] relative overflow-hidden onyx-floating-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[var(--onyx-accent)]/20 font-mono text-[10px] font-bold tracking-widest uppercase flex items-center gap-1.5 shadow-xs">
                <Gamepad2 className="w-3.5 h-3.5" />
                LAN ARENA OPERATIONS
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] text-xs font-mono font-medium text-[var(--onyx-text-secondary)] shadow-xs">
                {venueConfig.labBadge}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--onyx-text-primary)]">
              Gaming Stations & Offline Operations<span>.</span>
            </h1>

            <p className="text-xs text-[var(--onyx-text-secondary)] max-w-2xl leading-relaxed">
              Day 6 offline LAN features: Gaming station inventory, hardware maintenance toggles, QR player check-in, and competition station scrim bookings.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                soundFX.playClick();
                setLoading(true);
                Promise.all([loadStations(), loadEvents(), selectedEventId ? loadParticipants(selectedEventId) : Promise.resolve()]).finally(() => setLoading(false));
              }}
              disabled={loading}
              className="onyx-btn-secondary text-xs"
              title="Refresh LAN operations data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="onyx-tabs mt-6 backdrop-blur-[24px]">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setActiveTab("stations");
            }}
            className={`onyx-tab ${activeTab === "stations" ? "active" : ""}`}
          >
            <Tv className="w-3.5 h-3.5 inline-block mr-1.5" />
            Gaming Stations ({stations.length})
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setActiveTab("attendance");
            }}
            className={`onyx-tab ${activeTab === "attendance" ? "active" : ""}`}
          >
            <UserCheck className="w-3.5 h-3.5 inline-block mr-1.5" />
            Attendance & QR Check-in
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setActiveTab("bookings");
            }}
            className={`onyx-tab ${activeTab === "bookings" ? "active" : ""}`}
          >
            <Calendar className="w-3.5 h-3.5 inline-block mr-1.5" />
            {venueConfig.tabTitle}
          </button>
        </div>
      </div>

      {/* Global Message Banner */}
      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center justify-between border shadow-sm transition-all ${
            message.type === "success"
              ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
              : "bg-[var(--onyx-error-bg)] border-[var(--onyx-error-border)] text-[var(--onyx-error)]"
          }`}
        >
          <div className="flex items-center gap-2">
            {message.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span className="font-medium">{message.text}</span>
          </div>
          <button
            onClick={() => setMessage(null)}
            className="text-xs font-semibold hover:underline ml-4 text-[var(--onyx-text-secondary)]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ──────────────── TAB 1: GAMING STATIONS ──────────────── */}
      {activeTab === "stations" && (
        <div className="space-y-6">
          {/* Station Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)]">
              <span className="text-[10px] font-bold text-[var(--onyx-text-secondary)] uppercase tracking-wider block">
                Total Setups
              </span>
              <div className="text-2xl font-bold text-[var(--onyx-text-primary)] mt-1">
                {stations.length}
              </div>
              <span className="text-[10px] text-[var(--onyx-text-muted)] mt-0.5 block">Configured stations</span>
            </div>

            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)]">
              <span className="text-[10px] font-bold text-[var(--onyx-success)] uppercase tracking-wider block">
                Available
              </span>
              <div className="text-2xl font-bold text-[var(--onyx-success)] mt-1">
                {availableCount}
              </div>
              <span className="text-[10px] text-[var(--onyx-text-muted)] mt-0.5 block">Ready for play</span>
            </div>

            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)]">
              <span className="text-[10px] font-bold text-[var(--onyx-accent)] uppercase tracking-wider block">
                In Use
              </span>
              <div className="text-2xl font-bold text-[var(--onyx-accent)] mt-1">
                {inUseCount}
              </div>
              <span className="text-[10px] text-[var(--onyx-text-muted)] mt-0.5 block">Active fixtures</span>
            </div>

            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)]">
              <span className="text-[10px] font-bold text-[var(--onyx-warning)] uppercase tracking-wider block">
                Maintenance
              </span>
              <div className="text-2xl font-bold text-[var(--onyx-warning)] mt-1">
                {maintenanceCount + offlineCount}
              </div>
              <span className="text-[10px] text-[var(--onyx-text-muted)] mt-0.5 block">Service / Offline</span>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[var(--onyx-text-primary)]">
                Physical Stations Inventory
              </h2>
              <p className="text-xs text-[var(--onyx-text-secondary)] mt-0.5">
                Manage physical setups, monitors, and consoles available for tournament matches and scrim slots.
              </p>
            </div>
            <button
              onClick={() => {
                soundFX.playClick();
                setStationModalOpen(true);
              }}
              className="onyx-btn-primary text-xs shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Station
            </button>
          </div>

          {stations.length === 0 ? (
            <div className="p-10 text-center rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)]">
              <div className="w-12 h-12 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] mx-auto mb-3 flex items-center justify-center text-[var(--onyx-accent)]">
                <Gamepad2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[var(--onyx-text-primary)]">No Gaming Stations Configured</p>
              <p className="text-xs text-[var(--onyx-text-secondary)] max-w-sm mx-auto mt-1">
                Add setups such as "Station 1 (PS5 Pro)" or "Main Stage PC 1" to assign matches and scrimmage time slots.
              </p>
              <button
                onClick={() => {
                  soundFX.playClick();
                  setStationModalOpen(true);
                }}
                className="onyx-btn-primary text-xs mt-4 inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add First Station
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {stations.map((st) => (
                <div
                  key={st.id}
                  className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] hover:border-[var(--onyx-border-strong)] transition-all shadow-[var(--onyx-shadow-card)] flex flex-col justify-between gap-4 onyx-living-bulge"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-center">
                          {getStationIcon(st.stationType)}
                        </div>
                        <div>
                          <strong className="font-bold text-sm text-[var(--onyx-text-primary)] block">
                            {st.name}
                          </strong>
                          <span className="text-[10px] text-[var(--onyx-text-secondary)] font-mono">
                            {formatStationTypeName(st.stationType)}
                          </span>
                        </div>
                      </div>

                      {getStatusBadge(st.status)}
                    </div>

                    <div className="text-xs text-[var(--onyx-text-secondary)] space-y-1.5 bg-[var(--onyx-bg-elevated)] p-3 rounded-xl border border-[var(--onyx-border)] font-mono">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--onyx-text-tertiary)] uppercase text-[9px] font-bold">Hardware</span>
                        <span className="text-[var(--onyx-text-primary)] font-semibold">{formatStationTypeName(st.stationType)}</span>
                      </div>
                      {st.notes && (
                        <div className="text-[11px] text-[var(--onyx-text-secondary)] pt-1 border-t border-[var(--onyx-border)]/60 italic">
                          "{st.notes}"
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[var(--onyx-border)]">
                    <button
                      onClick={() => handleToggleStationStatus(st)}
                      className={`text-xs px-3 py-1.5 rounded-lg transition font-medium border ${
                        st.status === "available"
                          ? "bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border-[var(--onyx-warning-border)] hover:opacity-90"
                          : "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border-[var(--onyx-success-border)] hover:opacity-90"
                      }`}
                    >
                      {st.status === "available" ? "Set Maintenance" : "Set Available"}
                    </button>
                    <button
                      onClick={() => handleDeleteStation(st.id)}
                      className="onyx-icon-btn hover:text-[var(--onyx-error)] hover:bg-[var(--onyx-error-bg)]"
                      title="Delete station"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ──────────────── TAB 2: ATTENDANCE & CHECK-IN ──────────────── */}
      {activeTab === "attendance" && (
        <div className="space-y-6">
          {/* Event Picker & Stats Bar */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] onyx-floating-card onyx-living-bulge md:col-span-1 flex flex-col justify-between">
              <label className="text-[10px] font-bold text-[var(--onyx-text-secondary)] uppercase tracking-wider block mb-1.5">
                Active Event
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="onyx-input text-xs"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({ev.mode})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] onyx-floating-card onyx-living-bulge flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-[var(--onyx-text-secondary)] uppercase tracking-wider block">
                  Registered
                </span>
                <div className="text-2xl font-bold text-[var(--onyx-text-primary)] mt-1">
                  {participants.length}
                </div>
                <span className="text-[10px] text-[var(--onyx-text-muted)] mt-0.5 block">Total roster entries</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-center text-[var(--onyx-text-tertiary)] shadow-xs">
                <Users className="w-5 h-5" />
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] onyx-floating-card onyx-living-bulge flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-[var(--onyx-success)] uppercase tracking-wider block">
                  Checked In
                </span>
                <div className="text-2xl font-bold text-[var(--onyx-success)] mt-1">
                  {checkedInCount}
                </div>
                <span className="text-[10px] text-[var(--onyx-text-muted)] mt-0.5 block">Present on campus</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] flex items-center justify-center text-[var(--onyx-success)] shadow-xs">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] onyx-floating-card onyx-living-bulge flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-[var(--onyx-accent)] uppercase tracking-wider block">
                  Turnout Rate
                </span>
                <div className="text-2xl font-bold text-[var(--onyx-text-primary)] mt-1">
                  {attendanceRate}%
                </div>
                <span className="text-[10px] text-[var(--onyx-text-muted)] mt-0.5 block">Of total registrations</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[var(--onyx-accent-bg)] border border-[var(--onyx-accent)]/20 flex items-center justify-center text-[var(--onyx-accent)] shadow-xs">
                <Clock className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Instant QR / Code Scanner Simulation Box */}
          <div className="p-5 sm:p-6 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] onyx-floating-card onyx-living-bulge">
            <div className="flex items-center gap-2 mb-3 text-[var(--onyx-accent)] text-xs font-bold uppercase tracking-wider">
              <QrCode className="w-4 h-4" />
              Instant QR & User ID Check-In
            </div>
            <form onSubmit={handleQuickCheckIn} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                placeholder="Scan QR code, enter gamer tag, email, or User ID..."
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                className="onyx-input flex-1 text-xs"
              />
              <button
                type="submit"
                disabled={actionLoading || !qrInput.trim()}
                className="onyx-btn-primary shrink-0 text-xs py-2 px-5 font-bold shadow-lg"
              >
                <Check className="w-3.5 h-3.5" />
                Record Check In
              </button>
            </form>
          </div>

          {/* Participant Attendance Table */}
          <div className="rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] overflow-hidden onyx-floating-card">
            <div className="p-4 border-b border-[var(--onyx-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 max-w-sm">
                <Search className="w-4 h-4 text-[var(--onyx-text-tertiary)] shrink-0" />
                <input
                  type="text"
                  placeholder="Search player, tag, team, or tournament..."
                  value={searchParticipant}
                  onChange={(e) => setSearchParticipant(e.target.value)}
                  className="onyx-input text-xs h-9"
                />
              </div>

              <div className="flex items-center gap-1 bg-[var(--onyx-bg-elevated)] p-1 rounded-xl border border-[var(--onyx-border)] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setFilterCheckIn("all");
                  }}
                  className={`px-3 py-1 rounded-lg transition text-xs font-medium ${
                    filterCheckIn === "all"
                      ? "bg-[var(--onyx-bg-surface)] text-[var(--onyx-text-primary)] shadow-sm font-semibold"
                      : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)]"
                  }`}
                >
                  All ({participants.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setFilterCheckIn("checked_in");
                  }}
                  className={`px-3 py-1 rounded-lg transition text-xs font-medium ${
                    filterCheckIn === "checked_in"
                      ? "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)] font-semibold"
                      : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)]"
                  }`}
                >
                  Checked In ({checkedInCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setFilterCheckIn("pending");
                  }}
                  className={`px-3 py-1 rounded-lg transition text-xs font-medium ${
                    filterCheckIn === "pending"
                      ? "bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)] font-semibold"
                      : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)]"
                  }`}
                >
                  Pending ({participants.length - checkedInCount})
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] border-b border-[var(--onyx-border)] text-[10px] uppercase tracking-wider font-bold">
                  <tr>
                    <th className="py-3 px-4">Player</th>
                    <th className="py-3 px-4">Tournament</th>
                    <th className="py-3 px-4">Type / Team</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--onyx-border)]/60">
                  {filteredParticipants.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-[var(--onyx-text-secondary)]">
                        No participants found for this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredParticipants.map((p) => (
                      <tr key={`${p.registrationId}-${p.userId}`} className="hover:bg-[var(--onyx-bg-hover)] transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[var(--onyx-text-primary)]">{p.displayName}</div>
                          {p.gamerTag && <div className="text-[11px] text-[var(--onyx-text-secondary)] font-mono">@{p.gamerTag}</div>}
                          {p.email && <div className="text-[10px] text-[var(--onyx-text-muted)]">{p.email}</div>}
                        </td>
                        <td className="py-3 px-4 text-[var(--onyx-text-primary)] font-medium">
                          {p.tournamentName}
                        </td>
                        <td className="py-3 px-4 text-[var(--onyx-text-secondary)]">
                          {p.entryType === "team" ? (
                            <span className="text-[var(--onyx-text-primary)] font-semibold">{p.teamName || "Team"}</span>
                          ) : (
                            <span className="italic text-[var(--onyx-text-muted)]">Solo</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {p.isCheckedIn ? (
                            <div>
                              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)]">
                                <CheckCircle2 className="w-3 h-3" /> Checked In
                              </span>
                              <div className="text-[10px] text-[var(--onyx-text-muted)] mt-0.5 font-mono">
                                {p.checkInMethod === "qr" ? "QR Scanned" : "Desk Check-in"}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] border border-[var(--onyx-border)]">
                              <Clock className="w-3 h-3 text-[var(--onyx-warning)]" /> Awaiting Arrival
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {p.isCheckedIn ? (
                            <span className="text-[11px] text-[var(--onyx-success)] font-semibold font-mono">Ready</span>
                          ) : (
                            <button
                              onClick={() => handleCheckInUser(p.userId, "manual")}
                              disabled={actionLoading}
                              className="onyx-btn-secondary text-xs px-2.5 py-1"
                            >
                              Check In
                            </button>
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

      {/* ──────────────── TAB 3: BLOCK 4 SCRIM & STATION BOOKING ──────────────── */}
      {activeTab === "bookings" && (
        <StationBookingTab
          organisationId={organisationId}
          apiUrl={apiUrl}
          currentUserName={currentUserName}
          userRole={userRole}
          userEmail={userEmail}
        />
      )}

      {/* ──────────────── MODAL: ADD GAMING STATION ──────────────── */}
      {stationModalOpen && (
        <div className="onyx-modal-backdrop">
          <div className="onyx-modal onyx-modal-panel">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)] mb-4">
              <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <Gamepad2 className="w-5 h-5 text-[var(--onyx-accent)]" />
                Add Gaming Station
              </h3>
              <button
                onClick={() => {
                  soundFX.playClick();
                  setStationModalOpen(false);
                }}
                className="onyx-icon-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateStation} className="space-y-4">
              <div>
                <label className="onyx-label block mb-1">Station Name</label>
                <input
                  type="text"
                  placeholder="e.g. Station 1 (PS5 Pro) or Stage PC 1"
                  value={stationName}
                  onChange={(e) => setStationName(e.target.value)}
                  className="onyx-input"
                  required
                />
              </div>

              <div>
                <label className="onyx-label block mb-1">Hardware Type</label>
                <select
                  value={stationType}
                  onChange={(e) => setStationType(e.target.value)}
                  className="onyx-input"
                >
                  <option value="ps5">PlayStation 5</option>
                  <option value="pc">Gaming PC</option>
                  <option value="xbox">Xbox Series X</option>
                  <option value="switch">Nintendo Switch</option>
                  <option value="sim_rig">Racing / Sim Rig</option>
                </select>
              </div>

              <div>
                <label className="onyx-label block mb-1">Notes / Specs (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 240Hz monitor, Main stage audio feed"
                  value={stationNotes}
                  onChange={(e) => setStationNotes(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--onyx-border)]">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setStationModalOpen(false);
                  }}
                  className="onyx-btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !stationName.trim()}
                  className="onyx-btn-primary text-xs"
                >
                  Add Station
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
