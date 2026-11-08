import { useState, useEffect } from "react";
import {
  Gamepad2,
  Cpu,
  Monitor,
  Clock,
  CheckCircle2,
  Calendar,
  X,
  AlertCircle,
  Zap,
  MapPin,
  Check,
  ShieldCheck,
  Layers,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { addNotification } from "../notifications/notificationsStore";

interface StationBooking {
  id: string;
  stationNumber: number;
  stationName: string;
  stationType: "pc" | "ps5";
  hardwareSpec: string;
  playerName: string;
  game: string;
  timeSlot: string;
  status: "CONFIRMED" | "IN_PROGRESS" | "COMPLETED";
  createdAt: string;
}

const ARENA_STATIONS_DATA = [
  { num: 1, name: "Station 01", type: "pc" as const, spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie", status: "available" },
  { num: 2, name: "Station 02", type: "pc" as const, spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie", status: "available" },
  { num: 3, name: "Station 03", type: "pc" as const, spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie", status: "in_use" },
  { num: 4, name: "Station 04", type: "pc" as const, spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie", status: "available" },
  { num: 5, name: "Station 05", type: "pc" as const, spec: "Ryzen 7 7800X3D · RTX 4080 · 240Hz BenQ", status: "available" },
  { num: 6, name: "Station 06", type: "pc" as const, spec: "Ryzen 7 7800X3D · RTX 4080 · 240Hz BenQ", status: "available" },
  { num: 7, name: "Station 07", type: "pc" as const, spec: "Ryzen 7 7800X3D · RTX 4080 · 240Hz BenQ", status: "available" },
  { num: 8, name: "Station 08", type: "pc" as const, spec: "Ryzen 7 7800X3D · RTX 4080 · 240Hz BenQ", status: "in_use" },
  { num: 9, name: "Station 09", type: "ps5" as const, spec: "Sony PS5 Pro · DualSense Edge · 4K 144Hz OLED", status: "available" },
  { num: 10, name: "Station 10", type: "ps5" as const, spec: "Sony PS5 Pro · DualSense Edge · 4K 144Hz OLED", status: "available" },
  { num: 11, name: "Station 11", type: "ps5" as const, spec: "Sony PS5 Pro · DualSense Edge · 4K 144Hz OLED", status: "available" },
  { num: 12, name: "Station 12", type: "ps5" as const, spec: "Sony PS5 Pro · DualSense Edge · 4K 144Hz OLED", status: "available" },
];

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

export function StationBookingTab({ currentUserName = "Player" }: { currentUserName?: string }) {
  const [bookings, setBookings] = useState<StationBooking[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedStation, setSelectedStation] = useState<(typeof ARENA_STATIONS_DATA)[0] | null>(null);
  const [selectedGame, setSelectedGame] = useState("fc26");
  const [selectedSlot, setSelectedSlot] = useState(TIME_SLOTS[3]);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch {}
  }, [bookings]);

  const handleOpenBooking = (station: (typeof ARENA_STATIONS_DATA)[0]) => {
    soundFX.playClick();
    setSelectedStation(station);
    setSelectedGame(station.type === "ps5" ? "fc26" : "valorant");
    setBookingModalOpen(true);
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStation) return;
    soundFX.playVictory();

    const newBooking: StationBooking = {
      id: `bk-${Date.now()}`,
      stationNumber: selectedStation.num,
      stationName: selectedStation.name,
      stationType: selectedStation.type,
      hardwareSpec: selectedStation.spec,
      playerName: currentUserName,
      game: selectedGame,
      timeSlot: selectedSlot,
      status: "CONFIRMED",
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setBookings((prev) => [newBooking, ...prev]);
    setBookingModalOpen(false);
    setBookingSuccess(`Station ${selectedStation.num} successfully booked for ${selectedSlot}!`);

    // In-app notification
    addNotification({
      type: "station_booking",
      title: "LAN Station Reservation Confirmed",
      message: `${selectedStation.name} (${selectedStation.spec}) reserved for ${currentUserName} at Academic Block 4 Lab (${selectedSlot}).`,
      actionPage: "Gaming stations",
      actionLabel: "View Schedule",
    });

    setTimeout(() => setBookingSuccess(null), 5000);
  };

  const handleCancelBooking = (id: string) => {
    soundFX.playClick();
    setBookings((prev) => prev.filter((b) => b.id !== id));
  };

  const onlineStationsCount = ARENA_STATIONS_DATA.filter((s) => s.status !== "in_use").length;

  return (
    <div className="space-y-6">
      {/* Venue Banner */}
      <div className="p-6 sm:p-7 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[var(--onyx-accent)] text-xs font-mono font-bold tracking-wider uppercase">
            <MapPin className="w-3.5 h-3.5" />
            ACADEMIC BLOCK 4 • GROUND FLOOR ESPORTS ARENA
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--onyx-text-primary)] tracking-tight">
            DTU LAN Gaming Stations & Scrim Scheduler<span>.</span>
          </h2>
          <p className="text-xs text-[var(--onyx-text-secondary)] max-w-2xl leading-relaxed">
            12 competition-grade stations with 240Hz tournament displays & PS5 Pro OLED setups for practice, scrims & bracket fixtures.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-3 py-1.5 rounded-full bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] text-[var(--onyx-success)] text-xs font-mono font-semibold flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[var(--onyx-success)] animate-pulse" />
            {onlineStationsCount}/12 Stations Online
          </span>
        </div>
      </div>

      {bookingSuccess && (
        <div className="p-3.5 rounded-xl bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] text-[var(--onyx-success)] text-xs font-semibold flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--onyx-success)]" />
            <span>{bookingSuccess}</span>
          </div>
          <button
            onClick={() => setBookingSuccess(null)}
            className="text-xs hover:underline text-[var(--onyx-text-secondary)] ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Stations Grid (12 Stations) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {ARENA_STATIONS_DATA.map((st) => {
          const activeBooking = bookings.find(
            (b) => b.stationNumber === st.num && b.status === "CONFIRMED"
          );
          const isBusy = st.status === "in_use" || Boolean(activeBooking);

          return (
            <div
              key={st.num}
              className={`p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-3.5 ${
                isBusy
                  ? "border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)]/60 opacity-90 shadow-sm"
                  : "border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] hover:border-[var(--onyx-border-strong)] hover:shadow-[var(--onyx-shadow-elevated)] shadow-[var(--onyx-shadow-card)]"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-center shrink-0">
                      {st.type === "ps5" ? (
                        <Gamepad2 className="w-4 h-4 text-[var(--onyx-accent)]" />
                      ) : (
                        <Cpu className="w-4 h-4 text-[var(--onyx-accent)]" />
                      )}
                    </div>
                    <div>
                      <strong className="text-sm font-bold text-[var(--onyx-text-primary)] block">
                        {st.name}
                      </strong>
                      <span className="text-[10px] text-[var(--onyx-text-secondary)] uppercase font-mono">
                        {st.type === "ps5" ? "Console Station" : "PC Tournament Rig"}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                      isBusy
                        ? "bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[var(--onyx-accent)]/25"
                        : "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isBusy ? "bg-[var(--onyx-accent)]" : "bg-[var(--onyx-success)] animate-pulse"
                      }`}
                    />
                    {isBusy ? "In Use / Booked" : "Available"}
                  </span>
                </div>

                {/* Hardware Spec */}
                <div className="text-[11px] text-[var(--onyx-text-secondary)] font-mono bg-[var(--onyx-bg-elevated)] p-2.5 rounded-xl border border-[var(--onyx-border)] leading-relaxed">
                  {st.spec}
                </div>

                {/* Current Status Info */}
                {activeBooking ? (
                  <div className="text-[11px] text-[var(--onyx-warning)] bg-[var(--onyx-warning-bg)] p-2.5 rounded-xl border border-[var(--onyx-warning-border)] font-mono">
                    <div className="font-semibold">
                      Booked by {activeBooking.playerName} ({activeBooking.game.toUpperCase()})
                    </div>
                    <div className="text-[10px] text-[var(--onyx-text-secondary)] mt-0.5">{activeBooking.timeSlot}</div>
                  </div>
                ) : (
                  <div className="text-[11px] text-[var(--onyx-text-secondary)] flex items-center gap-1.5 font-mono">
                    <Clock className="w-3.5 h-3.5 text-[var(--onyx-success)]" />
                    Next open slot: 14:30 IST
                  </div>
                )}
              </div>

              {/* Book Action */}
              <button
                type="button"
                onClick={() => handleOpenBooking(st)}
                disabled={isBusy}
                className={isBusy ? "onyx-btn-secondary w-full py-2 text-xs opacity-50 cursor-not-allowed" : "onyx-btn-primary w-full py-2 text-xs"}
              >
                <Calendar className="w-3.5 h-3.5" />
                {isBusy ? "Slot Occupied" : "Book 45-Min Slot"}
              </button>
            </div>
          );
        })}
      </div>

      {/* Active Bookings List */}
      {bookings.length > 0 && (
        <div className="p-6 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--onyx-success)]" />
              My Active Scrim & Practice Bookings ({bookings.length})
            </h3>
            <span className="text-xs text-[var(--onyx-text-secondary)] font-mono">Academic Block 4</span>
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

      {/* BOOKING MODAL */}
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
                  Academic Block 4 Esports Lab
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
                  className="onyx-input"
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
                <label className="onyx-label block mb-1">Select Time Slot (45-Minute Session)</label>
                <select
                  value={selectedSlot}
                  onChange={(e) => setSelectedSlot(e.target.value)}
                  className="onyx-input font-mono"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] text-[11px] text-[var(--onyx-text-secondary)] leading-relaxed">
                Hardware: <strong className="text-[var(--onyx-text-primary)] font-mono">{selectedStation.spec}</strong>. Check in with Station Referee at Academic Block 4 at least 5 minutes prior to slot.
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
                  className="onyx-btn-primary text-xs"
                >
                  Confirm Station Reservation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
