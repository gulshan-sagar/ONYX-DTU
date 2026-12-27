import { useState, useEffect } from "react";
import {
  Gamepad2,
  Cpu,
  Clock,
  CheckCircle2,
  Calendar,
  X,
  MapPin,
  Crown,
  Pencil,
  Trash2,
  Plus,
  Edit3,
  RotateCcw,
  Sparkles,
  Tv,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { addNotification } from "../notifications/notificationsStore";
import { canManageGamingStations } from "../auth/permissions";
import {
  VenueConfig,
  ArenaStationDevice,
  getVenueConfig,
  saveVenueConfig,
  resetVenueConfig,
  getArenaStations,
  addArenaStation,
  updateArenaStation,
  deleteArenaStation,
  resetArenaStations,
} from "./arenaConfigStore";

interface StationBooking {
  id: string;
  stationNumber: number;
  stationName: string;
  stationType: "pc" | "ps5" | "xbox" | "switch" | "sim_rig";
  hardwareSpec: string;
  playerName: string;
  game: string;
  timeSlot: string;
  status: "CONFIRMED" | "IN_PROGRESS" | "COMPLETED";
  createdAt: string;
}

const TIME_SLOTS = [
  "10:00 - 10:45 IST",
  "11:00 - 11:45 IST",
  "12:00 - 12:45 IST",
  "13:30 - 14:15 IST",
  "14:30 - 15:15 IST",
  "15:30 - 16:15 IST",
  "16:30 - 17:15 IST",
  "17:30 - 18:15 IST",
];

const STORAGE_KEY = "onyx_station_scrim_bookings";

interface StationBookingTabProps {
  organisationId?: string;
  apiUrl?: string;
  currentUserName?: string;
  userRole?: string;
  userEmail?: string;
}

function slotToIsoWindow(slot: string): { startsAt: string; endsAt: string } {
  const m = slot.match(/(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})/);
  const base = new Date();
  base.setSeconds(0, 0);
  if (!m) {
    const start = new Date(base.getTime() + 60 * 60 * 1000);
    return {
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + 45 * 60 * 1000).toISOString(),
    };
  }
  const s = new Date(base);
  s.setHours(Number(m[1]), Number(m[2]), 0, 0);
  const e = new Date(base);
  e.setHours(Number(m[3]), Number(m[4]), 0, 0);
  if (e <= s) e.setDate(e.getDate() + 1);
  return { startsAt: s.toISOString(), endsAt: e.toISOString() };
}

export function StationBookingTab({
  organisationId = "",
  apiUrl = "",
  currentUserName = "Player",
  userRole = "participant",
  userEmail,
}: StationBookingTabProps) {
  // Check if current user has station management authorities (Owner, Admin, Organiser)
  const isOwnerOrAdmin = canManageGamingStations(userRole);

  // Dynamic Venue & Stations persistent state
  const [venueConfig, setVenueConfig] = useState<VenueConfig>(() => getVenueConfig());
  const [stations, setStations] = useState<ArenaStationDevice[]>(() => getArenaStations());

  // Synchronize across events
  useEffect(() => {
    const handleUpdate = (e: any) => {
      if (e.detail?.venue) setVenueConfig(e.detail.venue);
      if (e.detail?.stations) setStations(e.detail.stations);
    };
    window.addEventListener("onyx_arena_config_updated", handleUpdate);
    return () => window.removeEventListener("onyx_arena_config_updated", handleUpdate);
  }, []);

  // Player Bookings State (synced to Postgres via /station-bookings)
  const [bookings, setBookings] = useState<StationBooking[]>([]);
  const [apiStationIds, setApiStationIds] = useState<Map<string, string>>(new Map());
  const [bookingError, setBookingError] = useState<string | null>(null);

  const loadBookingsFromApi = async () => {
    if (!organisationId || !apiUrl) return;
    try {
      const [stationsRes, bookingsRes] = await Promise.all([
        fetch(`${apiUrl}/api/organisations/${organisationId}/stations`, {
          credentials: "include",
        }),
        fetch(`${apiUrl}/api/organisations/${organisationId}/station-bookings`, {
          credentials: "include",
        }),
      ]);
      if (stationsRes.ok) {
        const sData = await stationsRes.json().catch(() => null);
        const map = new Map<string, string>();
        for (const s of sData?.stations || []) {
          if (s.id && s.name) map.set(String(s.name).toLowerCase(), String(s.id));
        }
        setApiStationIds(map);
      }
      if (bookingsRes.ok) {
        const bData = await bookingsRes.json().catch(() => null);
        const mapped: StationBooking[] = (bData?.bookings || []).map((b: any, i: number) => {
          const start = b.startsAt ? new Date(b.startsAt) : null;
          const end = b.endsAt ? new Date(b.endsAt) : null;
          const fmt = (d: Date) =>
            d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
          return {
            id: b.id,
            stationNumber: i + 1,
            stationName: b.stationName || "Station",
            stationType: "pc",
            hardwareSpec: "DB-Verified Station",
            playerName: b.title || currentUserName,
            game: "scrim",
            timeSlot: start && end ? `${fmt(start)} - ${fmt(end)} IST` : "Scheduled",
            status: "CONFIRMED",
            createdAt: start ? fmt(start) : "",
          };
        });
        setBookings(mapped);
      }
    } catch {
      // Keep UI responsive without silent fake bookings
    }
  };

  useEffect(() => {
    loadBookingsFromApi();
  }, [organisationId, apiUrl]);

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedStation, setSelectedStation] = useState<ArenaStationDevice | null>(null);
  const [selectedGame, setSelectedGame] = useState("fc26");
  const [selectedSlot, setSelectedSlot] = useState(TIME_SLOTS[3]);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);

  // OWNER & ADMIN EDIT MODAL STATES
  const [venueModalOpen, setVenueModalOpen] = useState(false);
  const [venueForm, setVenueForm] = useState<VenueConfig>(venueConfig);

  const [stationModalMode, setStationModalMode] = useState<"add" | "edit" | null>(null);
  const [stationForm, setStationForm] = useState<{
    id?: string;
    num: number;
    name: string;
    type: "pc" | "ps5" | "xbox" | "switch" | "sim_rig";
    spec: string;
    status: "available" | "in_use" | "maintenance" | "offline";
    nextSlot: string;
  }>({
    num: 1,
    name: "Station 01",
    type: "pc",
    spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie",
    status: "available",
    nextSlot: "14:30 IST",
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch {}
  }, [bookings]);

  // Open player booking modal
  const handleOpenBooking = (station: ArenaStationDevice) => {
    soundFX.playClick();
    setSelectedStation(station);
    setSelectedGame(station.type === "ps5" ? "fc26" : "valorant");
    setBookingModalOpen(true);
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStation) return;
    setBookingError(null);

    const matchedStationId =
      apiStationIds.get(selectedStation.name.toLowerCase()) ||
      [...apiStationIds.values()][0];

    if (organisationId && apiUrl && matchedStationId) {
      try {
        const { startsAt, endsAt } = slotToIsoWindow(selectedSlot);
        const res = await fetch(
          `${apiUrl}/api/organisations/${organisationId}/station-bookings`,
          {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              stationId: matchedStationId,
              title: `${currentUserName} · ${selectedGame.toUpperCase()}`,
              startsAt,
              endsAt,
            }),
          },
        );
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setBookingError(data?.error || `Booking failed (HTTP ${res.status})`);
          return;
        }
        soundFX.playVictory();
        setBookingModalOpen(false);
        setBookingSuccess(`${selectedStation.name} booked and saved for ${selectedSlot}!`);
        await loadBookingsFromApi();
        setTimeout(() => setBookingSuccess(null), 5000);
        return;
      } catch (err) {
        setBookingError(err instanceof Error ? err.message : "Booking failed");
        return;
      }
    }

    setBookingError("No live database station configured yet. Add a station in Gaming Stations first.");
  };

  const handleCancelBooking = async (id: string) => {
    soundFX.playClick();
    if (organisationId && apiUrl) {
      try {
        const res = await fetch(
          `${apiUrl}/api/organisations/${organisationId}/station-bookings/${id}`,
          { method: "DELETE", credentials: "include" },
        );
        if (res.ok) {
          await loadBookingsFromApi();
        }
      } catch {
        // Leave booking visible if cancel failed
      }
    }
  };

  // --- OWNER & ADMIN ACTIONS ---

  // 1. Save Venue & Location edits
  const handleSaveVenue = (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.playVictory();
    const updated = saveVenueConfig(venueForm);
    setVenueConfig(updated);
    setVenueModalOpen(false);
    setBookingSuccess("Arena Venue and Location details updated successfully!");
    setTimeout(() => setBookingSuccess(null), 4000);
  };

  const handleResetVenue = () => {
    if (!confirm("Reset Arena Location and Headlines back to Academic Block 4 default?")) return;
    soundFX.playClick();
    const reset = resetVenueConfig();
    setVenueConfig(reset);
    setVenueForm(reset);
    setVenueModalOpen(false);
    setBookingSuccess("Venue details reset to Academic Block 4 default.");
    setTimeout(() => setBookingSuccess(null), 4000);
  };

  // 2. Add New Station
  const handleOpenAddStation = () => {
    soundFX.playClick();
    const nextNum = stations.length > 0 ? Math.max(...stations.map((s) => s.num)) + 1 : 1;
    const padded = nextNum < 10 ? `0${nextNum}` : `${nextNum}`;
    setStationForm({
      num: nextNum,
      name: `Station ${padded}`,
      type: "pc",
      spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie",
      status: "available",
      nextSlot: "14:30 IST",
    });
    setStationModalMode("add");
  };

  // 3. Edit Station
  const handleOpenEditStation = (st: ArenaStationDevice) => {
    soundFX.playClick();
    setStationForm({
      id: st.id,
      num: st.num,
      name: st.name,
      type: st.type,
      spec: st.spec,
      status: st.status,
      nextSlot: st.nextSlot || "14:30 IST",
    });
    setStationModalMode("edit");
  };

  // 4. Submit Add or Edit Station
  const handleSubmitStationForm = (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.playVictory();
    if (stationModalMode === "add") {
      const updated = addArenaStation({
        num: Number(stationForm.num),
        name: stationForm.name.trim(),
        type: stationForm.type,
        spec: stationForm.spec.trim(),
        status: stationForm.status,
        nextSlot: stationForm.nextSlot.trim() || "14:30 IST",
      });
      setStations(updated);
      setBookingSuccess(`Device "${stationForm.name}" added to LAN Arena inventory!`);
    } else if (stationModalMode === "edit" && stationForm.id) {
      const updated = updateArenaStation(stationForm.id, {
        num: Number(stationForm.num),
        name: stationForm.name.trim(),
        type: stationForm.type,
        spec: stationForm.spec.trim(),
        status: stationForm.status,
        nextSlot: stationForm.nextSlot.trim() || "14:30 IST",
      });
      setStations(updated);
      setBookingSuccess(`Device "${stationForm.name}" specifications updated!`);
    }
    setStationModalMode(null);
    setTimeout(() => setBookingSuccess(null), 4000);
  };

  // 5. Delete Station
  const handleDeleteStation = (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove "${name}" from the active LAN arena inventory?`)) return;
    soundFX.playClick();
    const updated = deleteArenaStation(id);
    setStations(updated);
    setBookingSuccess(`Device "${name}" removed from arena inventory.`);
    setTimeout(() => setBookingSuccess(null), 4000);
  };

  // 6. Reset all stations
  const handleResetStations = () => {
    if (!confirm("Reset all 12 stations to default competition rigs?")) return;
    soundFX.playClick();
    const def = resetArenaStations();
    setStations(def);
    setBookingSuccess("All stations reset to default 12 competition setups.");
    setTimeout(() => setBookingSuccess(null), 4000);
  };

  const onlineStationsCount = stations.filter((s) => s.status !== "in_use" && s.status !== "offline").length;

  const getDeviceIcon = (type: string) => {
    switch (type) {
      case "ps5":
        return <Gamepad2 className="w-4 h-4 text-[var(--onyx-accent)]" />;
      case "xbox":
        return <Tv className="w-4 h-4 text-[var(--onyx-success)]" />;
      case "switch":
        return <Gamepad2 className="w-4 h-4 text-[var(--onyx-warning)]" />;
      case "sim_rig":
        return <Sparkles className="w-4 h-4 text-[var(--onyx-highlight)]" />;
      case "pc":
      default:
        return <Cpu className="w-4 h-4 text-[var(--onyx-accent)]" />;
    }
  };

  const getDeviceCategoryLabel = (type: string) => {
    switch (type) {
      case "ps5":
        return "Sony PlayStation 5 Pro";
      case "xbox":
        return "Xbox Series X Arena Rig";
      case "switch":
        return "Nintendo Switch OLED";
      case "sim_rig":
        return "Racing / Sim Simulator";
      case "pc":
      default:
        return "PC Tournament Rig";
    }
  };

  return (
    <div className="space-y-6">
      {/* Venue Banner with 24px Contour Blur & Tactile Pop-Out */}
      <div className="p-6 sm:p-7 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] onyx-floating-card relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-[var(--onyx-accent)]/10 blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[var(--onyx-accent)] text-xs font-mono font-bold tracking-wider uppercase flex-wrap">
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--onyx-accent-bg)] border border-[var(--onyx-accent)]/20 shadow-xs">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{venueConfig.locationTag}</span>
              </span>

              {isOwnerOrAdmin && (
                <span className="px-2.5 py-1 rounded-full bg-[var(--onyx-highlight-bg)] border border-[rgba(245,166,35,0.4)] text-[var(--onyx-highlight)] text-[10px] font-bold font-mono tracking-wider flex items-center gap-1.5 shadow-xs">
                  <Crown className="w-3 h-3" />
                  OWNER & ADMIN EDIT CONTROLS ACTIVE
                </span>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-[var(--onyx-text-primary)] tracking-tight">
              {venueConfig.headlineTitle}
            </h2>

            <p className="text-xs text-[var(--onyx-text-secondary)] max-w-2xl leading-relaxed">
              {venueConfig.description}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <span className="px-3.5 py-1.5 rounded-full bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] text-[var(--onyx-success)] text-xs font-mono font-semibold flex items-center justify-center gap-2 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-[var(--onyx-success)] animate-pulse" />
              {onlineStationsCount}/{stations.length} Stations Online
            </span>

            {/* OWNER & ADMIN ACTIONS */}
            {isOwnerOrAdmin && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setVenueForm(venueConfig);
                    setVenueModalOpen(true);
                  }}
                  className="onyx-btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 font-bold border-[var(--onyx-highlight)]/40 text-[var(--onyx-highlight)] hover:bg-[var(--onyx-highlight-bg)]"
                  title="Change Location, Building, and Venue Info"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Venue & Location</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenAddStation}
                  className="onyx-btn-primary text-xs py-1.5 px-3.5 flex items-center gap-1.5 font-bold shadow-md"
                  title="Add New Gaming Station or Device"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Device</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Global Success / Dismiss Message */}
      {bookingSuccess && (
        <div className="p-4 rounded-xl bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] text-[var(--onyx-success)] text-xs font-semibold flex items-center justify-between shadow-md backdrop-blur-[24px] animate-in fade-in onyx-floating-card">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--onyx-success)]" />
            <span>{bookingSuccess}</span>
          </div>
          <button
            onClick={() => setBookingSuccess(null)}
            className="text-xs hover:underline text-[var(--onyx-text-secondary)] ml-4 font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Stations Grid with 24px Contour Blur & Tactile Pop-Out */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {stations.map((st) => {
          const activeBooking = bookings.find(
            (b) => b.stationNumber === st.num && b.status === "CONFIRMED"
          );
          const isBusy = st.status === "in_use" || Boolean(activeBooking);
          const isMaintenance = st.status === "maintenance";
          const isOffline = st.status === "offline";

          return (
            <div
              key={st.id || st.num}
              className={`p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-3.5 onyx-floating-card onyx-living-bulge backdrop-blur-[24px] relative overflow-hidden group ${
                isBusy
                  ? "border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)]/60 shadow-sm"
                  : "border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] hover:border-[var(--onyx-border-strong)] shadow-[var(--onyx-shadow-card)]"
              }`}
            >
              <div className="space-y-3 relative z-10">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-center shrink-0 shadow-xs">
                      {getDeviceIcon(st.type)}
                    </div>
                    <div>
                      <strong className="text-sm font-bold text-[var(--onyx-text-primary)] block">
                        {st.name}
                      </strong>
                      <span className="text-[10px] text-[var(--onyx-text-secondary)] uppercase font-mono">
                        {getDeviceCategoryLabel(st.type)}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 shadow-xs ${
                      isBusy
                        ? "bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[var(--onyx-accent)]/25"
                        : isMaintenance
                        ? "bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)]"
                        : isOffline
                        ? "bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-tertiary)] border border-[var(--onyx-border)]"
                        : "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isBusy
                          ? "bg-[var(--onyx-accent)]"
                          : isMaintenance
                          ? "bg-[var(--onyx-warning)]"
                          : isOffline
                          ? "bg-[var(--onyx-text-tertiary)]"
                          : "bg-[var(--onyx-success)] animate-pulse"
                      }`}
                    />
                    {isBusy
                      ? "In Use / Booked"
                      : isMaintenance
                      ? "Maintenance"
                      : isOffline
                      ? "Offline"
                      : "Available"}
                  </span>
                </div>

                {/* Hardware Spec Description */}
                <div className="text-[11px] text-[var(--onyx-text-primary)] font-mono bg-[var(--onyx-bg-elevated)] p-3 rounded-xl border border-[var(--onyx-border)] leading-relaxed shadow-xs">
                  {st.spec}
                </div>

                {/* Current Status Info */}
                {activeBooking ? (
                  <div className="text-[11px] text-[var(--onyx-warning)] bg-[var(--onyx-warning-bg)] p-2.5 rounded-xl border border-[var(--onyx-warning-border)] font-mono shadow-xs">
                    <div className="font-semibold">
                      Booked by {activeBooking.playerName} ({activeBooking.game.toUpperCase()})
                    </div>
                    <div className="text-[10px] text-[var(--onyx-text-secondary)] mt-0.5">{activeBooking.timeSlot}</div>
                  </div>
                ) : (
                  <div className="text-[11px] text-[var(--onyx-text-secondary)] flex items-center gap-1.5 font-mono">
                    <Clock className="w-3.5 h-3.5 text-[var(--onyx-success)]" />
                    Next open slot: {st.nextSlot || "14:30 IST"}
                  </div>
                )}
              </div>

              {/* Bottom Actions: Player Booking + Owner/Admin Controls */}
              <div className="space-y-2 pt-2 border-t border-[var(--onyx-border-subtle)] relative z-10">
                {/* Book Action */}
                <button
                  type="button"
                  onClick={() => handleOpenBooking(st)}
                  disabled={isBusy || isMaintenance || isOffline}
                  className={
                    isBusy || isMaintenance || isOffline
                      ? "onyx-btn-secondary w-full py-2 text-xs opacity-50 cursor-not-allowed"
                      : "onyx-btn-primary w-full py-2 text-xs font-bold shadow-md"
                  }
                >
                  <Calendar className="w-3.5 h-3.5" />
                  {isBusy ? "Slot Occupied" : isMaintenance ? "Under Maintenance" : isOffline ? "Station Offline" : `Book ${venueConfig.slotDurationLabel}`}
                </button>

                {/* OWNER & ADMIN INLINE DEVICE CONTROLS */}
                {isOwnerOrAdmin && (
                  <div className="flex items-center justify-between gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEditStation(st)}
                      className="onyx-btn-secondary text-[11px] py-1 px-2.5 flex items-center gap-1 font-semibold flex-1 justify-center hover:border-[var(--onyx-accent)] hover:text-[var(--onyx-accent)]"
                      title="Edit station specs and info"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit Specs</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteStation(st.id, st.name)}
                      className="onyx-btn-danger-ghost text-[11px] py-1 px-2.5 flex items-center gap-1 font-semibold hover:border-red-500"
                      title="Remove device from inventory"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Bookings List */}
      {bookings.length > 0 && (
        <div className="p-6 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] backdrop-blur-[24px] onyx-floating-card space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--onyx-success)]" />
              Active Scrim & Practice Bookings ({bookings.length})
            </h3>
            <span className="text-xs text-[var(--onyx-text-secondary)] font-mono">{venueConfig.labBadge}</span>
          </div>

          <div className="divide-y divide-[var(--onyx-border)]">
            {bookings.map((b) => (
              <div key={b.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-[var(--onyx-text-primary)] font-semibold">{b.stationName}</strong>
                  <span className="text-[var(--onyx-text-muted)]">·</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[var(--onyx-accent)]/20">
                    {b.game}
                  </span>
                  <span className="text-[var(--onyx-text-muted)]">·</span>
                  <span className="text-[var(--onyx-text-secondary)] font-mono">{b.timeSlot}</span>
                  <span className="text-[var(--onyx-text-muted)]">·</span>
                  <span className="text-[11px] text-[var(--onyx-text-tertiary)] font-mono">{b.hardwareSpec}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCancelBooking(b.id)}
                  className="text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-error)] hover:bg-[var(--onyx-error-bg)] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors self-start sm:self-auto"
                >
                  Cancel Slot
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ──────────────── MODAL 1: PLAYER BOOKING MODAL ──────────────── */}
      {bookingModalOpen && selectedStation && (
        <div className="onyx-modal-backdrop">
          <div className="onyx-modal onyx-modal-panel">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)] mb-4">
              <div>
                <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                  <Gamepad2 className="w-5 h-5 text-[var(--onyx-accent)]" />
                  Reserve {selectedStation.name}
                </h3>
                <span className="text-[11px] text-[var(--onyx-text-secondary)] font-mono">
                  {venueConfig.labBadge}
                </span>
              </div>
              <button
                onClick={() => {
                  soundFX.playClick();
                  setBookingModalOpen(false);
                }}
                className="onyx-icon-btn"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitBooking} className="space-y-4 text-xs">
              <div>
                <label className="onyx-label block mb-1">GamerTag / Competitor Name</label>
                <input
                  type="text"
                  required
                  value={currentUserName}
                  disabled
                  className="onyx-input font-mono bg-[var(--onyx-bg-elevated)] cursor-not-allowed opacity-80"
                />
              </div>

              <div>
                <label className="onyx-label block mb-1">Select Tournament Title</label>
                <select
                  value={selectedGame}
                  onChange={(e) => setSelectedGame(e.target.value)}
                  className="onyx-input cursor-pointer"
                >
                  <option value="fc26">⚽ EA Sports FC 26</option>
                  <option value="valorant">🎯 Valorant</option>
                  <option value="cs2">💣 Counter-Strike 2</option>
                  <option value="bgmi">🪂 BGMI</option>
                  <option value="tekken7">🥊 Tekken 7</option>
                  <option value="r6">🛡️ Rainbow Six Siege</option>
                  <option value="f1_25">🏎️ F1 25</option>
                  <option value="mortal_kombat1">🐉 Mortal Kombat 1</option>
                </select>
              </div>

              <div>
                <label className="onyx-label block mb-1">Select Time Slot ({venueConfig.slotDurationLabel})</label>
                <select
                  value={selectedSlot}
                  onChange={(e) => setSelectedSlot(e.target.value)}
                  className="onyx-input font-mono cursor-pointer"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] text-[11px] text-[var(--onyx-text-secondary)] leading-relaxed">
                Hardware: <strong className="text-[var(--onyx-text-primary)] font-mono">{selectedStation.spec}</strong>. Check in with Station Referee at {venueConfig.labBadge} at least 5 minutes prior to slot.
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--onyx-border)]">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setBookingModalOpen(false);
                  }}
                  className="onyx-btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="onyx-btn-primary text-xs font-bold"
                >
                  Confirm Station Reservation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────── MODAL 2: OWNER & ADMIN VENUE & LOCATION EDITOR ──────────────── */}
      {venueModalOpen && (
        <div className="onyx-modal-backdrop">
          <div className="onyx-modal onyx-modal-panel max-w-lg">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)] mb-4">
              <div>
                <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                  <Crown className="w-5 h-5 text-[var(--onyx-highlight)]" />
                  Edit Arena Venue & Location
                </h3>
                <span className="text-[11px] text-[var(--onyx-text-secondary)] font-mono">
                  Owner & Administrator Platform Authority
                </span>
              </div>
              <button
                onClick={() => {
                  soundFX.playClick();
                  setVenueModalOpen(false);
                }}
                className="onyx-icon-btn"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveVenue} className="space-y-4 text-xs">
              <div>
                <label className="onyx-label block mb-1">Venue Location & Arena Banner Tag</label>
                <input
                  type="text"
                  required
                  value={venueForm.locationTag}
                  onChange={(e) => setVenueForm({ ...venueForm, locationTag: e.target.value })}
                  placeholder="e.g. ACADEMIC BLOCK 4 • GROUND FLOOR ESPORTS ARENA"
                  className="onyx-input font-mono font-bold"
                />
                <span className="text-[10px] text-[var(--onyx-text-muted)] mt-1 block">
                  Replaces "ACADEMIC BLOCK 4" everywhere on the arena headers and badges.
                </span>
              </div>

              <div>
                <label className="onyx-label block mb-1">Campus Lab Badge Name</label>
                <input
                  type="text"
                  required
                  value={venueForm.labBadge}
                  onChange={(e) => setVenueForm({ ...venueForm, labBadge: e.target.value })}
                  placeholder="e.g. Academic Block 4 Esports Lab"
                  className="onyx-input"
                />
              </div>

              <div>
                <label className="onyx-label block mb-1">Arena Headline Title</label>
                <input
                  type="text"
                  required
                  value={venueForm.headlineTitle}
                  onChange={(e) => setVenueForm({ ...venueForm, headlineTitle: e.target.value })}
                  placeholder="e.g. DTU LAN Gaming Stations & Scrim Scheduler."
                  className="onyx-input"
                />
              </div>

              <div>
                <label className="onyx-label block mb-1">Arena Subtitle / Description</label>
                <textarea
                  rows={3}
                  required
                  value={venueForm.description}
                  onChange={(e) => setVenueForm({ ...venueForm, description: e.target.value })}
                  placeholder="Describe stations, monitors, refresh rates, consoles..."
                  className="onyx-input resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="onyx-label block mb-1">Navigation Tab Title</label>
                  <input
                    type="text"
                    required
                    value={venueForm.tabTitle}
                    onChange={(e) => setVenueForm({ ...venueForm, tabTitle: e.target.value })}
                    placeholder="e.g. Block 4 Scrim & Slot Booking"
                    className="onyx-input"
                  />
                </div>
                <div>
                  <label className="onyx-label block mb-1">Session Slot Duration Label</label>
                  <input
                    type="text"
                    required
                    value={venueForm.slotDurationLabel}
                    onChange={(e) => setVenueForm({ ...venueForm, slotDurationLabel: e.target.value })}
                    placeholder="e.g. 45-Min Slot"
                    className="onyx-input font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--onyx-border)]">
                <button
                  type="button"
                  onClick={handleResetVenue}
                  className="text-xs text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-error)] flex items-center gap-1 font-semibold transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Academic Block 4 Default</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setVenueModalOpen(false);
                    }}
                    className="onyx-btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="onyx-btn-primary text-xs font-bold"
                  >
                    Save Venue Info
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ──────────────── MODAL 3: OWNER & ADMIN ADD / EDIT DEVICE MODAL ──────────────── */}
      {stationModalMode && (
        <div className="onyx-modal-backdrop">
          <div className="onyx-modal onyx-modal-panel max-w-lg">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)] mb-4">
              <div>
                <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                  <Crown className="w-5 h-5 text-[var(--onyx-highlight)]" />
                  {stationModalMode === "add" ? "Add Gaming Station Device" : `Edit ${stationForm.name} Specifications`}
                </h3>
                <span className="text-[11px] text-[var(--onyx-text-secondary)] font-mono">
                  Hardware Specifications & Inventory Management
                </span>
              </div>
              <button
                onClick={() => {
                  soundFX.playClick();
                  setStationModalMode(null);
                }}
                className="onyx-icon-btn"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitStationForm} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="onyx-label block mb-1">Station Number</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={stationForm.num}
                    onChange={(e) => setStationForm({ ...stationForm, num: Number(e.target.value) })}
                    className="onyx-input font-mono"
                  />
                </div>
                <div>
                  <label className="onyx-label block mb-1">Station Display Name</label>
                  <input
                    type="text"
                    required
                    value={stationForm.name}
                    onChange={(e) => setStationForm({ ...stationForm, name: e.target.value })}
                    placeholder="e.g. Station 01 or Main Stage Alpha"
                    className="onyx-input font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="onyx-label block mb-1">Device Hardware Category</label>
                  <select
                    value={stationForm.type}
                    onChange={(e) => setStationForm({ ...stationForm, type: e.target.value as any })}
                    className="onyx-input cursor-pointer"
                  >
                    <option value="pc">🖥️ PC Tournament Rig</option>
                    <option value="ps5">🎮 Sony PlayStation 5 Pro</option>
                    <option value="xbox">📺 Xbox Series X</option>
                    <option value="switch">🕹️ Nintendo Switch OLED</option>
                    <option value="sim_rig">🏎️ Racing / Sim Simulator</option>
                  </select>
                </div>

                <div>
                  <label className="onyx-label block mb-1">Initial Station Status</label>
                  <select
                    value={stationForm.status}
                    onChange={(e) => setStationForm({ ...stationForm, status: e.target.value as any })}
                    className="onyx-input cursor-pointer"
                  >
                    <option value="available">🟢 Available for Play</option>
                    <option value="in_use">🔴 In Use / Booked</option>
                    <option value="maintenance">🟡 Hardware Maintenance</option>
                    <option value="offline">⚪ Offline / Storage</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="onyx-label block mb-1">
                  Full Device Specifications (CPU, GPU, Refresh Rate, Peripherals, Display)
                </label>
                <textarea
                  rows={3}
                  required
                  value={stationForm.spec}
                  onChange={(e) => setStationForm({ ...stationForm, spec: e.target.value })}
                  placeholder="e.g. Intel i9-14900K · RTX 4080 · 240Hz Zowie XL2546K or Sony PS5 Pro · DualSense Edge · 4K 144Hz OLED"
                  className="onyx-input font-mono resize-none leading-relaxed"
                />
                <span className="text-[10px] text-[var(--onyx-text-muted)] mt-1 block">
                  You can specify exact processor, graphics card, monitor model, refresh rate, and controller setups.
                </span>
              </div>

              <div>
                <label className="onyx-label block mb-1">Next Open Slot Time</label>
                <input
                  type="text"
                  required
                  value={stationForm.nextSlot}
                  onChange={(e) => setStationForm({ ...stationForm, nextSlot: e.target.value })}
                  placeholder="e.g. 14:30 IST"
                  className="onyx-input font-mono"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--onyx-border)]">
                {stationModalMode === "edit" ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (stationForm.id) {
                        handleDeleteStation(stationForm.id, stationForm.name);
                        setStationModalMode(null);
                      }
                    }}
                    className="text-xs text-[var(--onyx-error)] hover:underline flex items-center gap-1 font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Device</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleResetStations}
                    className="text-xs text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-warning)] flex items-center gap-1 font-semibold transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset All Devices</span>
                  </button>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setStationModalMode(null);
                    }}
                    className="onyx-btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="onyx-btn-primary text-xs font-bold"
                  >
                    {stationModalMode === "add" ? "Add to Arena Grid" : "Update Device Specs"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
