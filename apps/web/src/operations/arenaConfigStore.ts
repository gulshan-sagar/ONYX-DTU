/**
 * ONYX DTU LAN Arena & Gaming Stations Configuration Store
 * 
 * Provides persistent configuration for:
 * 1. Physical Arena Venue, Building, Lab Location, and Headlines
 * 2. Hardware Gaming Station Inventory, Rig Types, Specs, and Booking Statuses
 * 
 * Fully editable by Organisation Owner & Administrators.
 */

export interface VenueConfig {
  locationTag: string;
  labBadge: string;
  headlineTitle: string;
  description: string;
  tabTitle: string;
  slotDurationLabel: string;
}

export interface ArenaStationDevice {
  id: string;
  num: number;
  name: string;
  type: "pc" | "ps5" | "xbox" | "switch" | "sim_rig";
  spec: string;
  status: "available" | "in_use" | "maintenance" | "offline";
  nextSlot: string;
}

export const DEFAULT_VENUE_CONFIG: VenueConfig = {
  locationTag: "ONYX DTU ESPORTS ARENA",
  labBadge: "DTU Esports Lab",
  headlineTitle: "DTU LAN Gaming Stations & Scrim Scheduler.",
  description: "Configure your active campus gaming stations for practice, scrims, and bracket fixtures.",
  tabTitle: "Scrim & Slot Booking",
  slotDurationLabel: "45-Min Slot",
};

export const DEFAULT_ARENA_STATIONS: ArenaStationDevice[] = [];

const VENUE_KEY = "onyx_arena_venue_config";
const STATIONS_KEY = "onyx_arena_stations_config";
const EVENT_KEY = "onyx_arena_config_updated";

export function getVenueConfig(): VenueConfig {
  try {
    const raw = localStorage.getItem(VENUE_KEY);
    if (!raw) return DEFAULT_VENUE_CONFIG;
    return { ...DEFAULT_VENUE_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_VENUE_CONFIG;
  }
}

export function saveVenueConfig(updates: Partial<VenueConfig>): VenueConfig {
  try {
    const current = getVenueConfig();
    const updated = { ...current, ...updates };
    localStorage.setItem(VENUE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: { venue: updated } }));
    return updated;
  } catch (e) {
    console.error("Failed to save venue config", e);
    return getVenueConfig();
  }
}

export function resetVenueConfig(): VenueConfig {
  try {
    localStorage.removeItem(VENUE_KEY);
    window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: { venue: DEFAULT_VENUE_CONFIG } }));
    return DEFAULT_VENUE_CONFIG;
  } catch {
    return DEFAULT_VENUE_CONFIG;
  }
}

export function getArenaStations(): ArenaStationDevice[] {
  try {
    const raw = localStorage.getItem(STATIONS_KEY);
    if (!raw) return DEFAULT_ARENA_STATIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_ARENA_STATIONS;
  } catch {
    return DEFAULT_ARENA_STATIONS;
  }
}

export function saveArenaStations(stations: ArenaStationDevice[]): ArenaStationDevice[] {
  try {
    localStorage.setItem(STATIONS_KEY, JSON.stringify(stations));
    window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: { stations } }));
    return stations;
  } catch (e) {
    console.error("Failed to save stations", e);
    return stations;
  }
}

export function addArenaStation(device: Omit<ArenaStationDevice, "id">): ArenaStationDevice[] {
  const current = getArenaStations();
  const newStation: ArenaStationDevice = {
    ...device,
    id: `st-${Date.now()}`,
  };
  const updated = [...current, newStation];
  return saveArenaStations(updated);
}

export function updateArenaStation(id: string, updates: Partial<ArenaStationDevice>): ArenaStationDevice[] {
  const current = getArenaStations();
  const updated = current.map((st) => (st.id === id ? { ...st, ...updates } : st));
  return saveArenaStations(updated);
}

export function deleteArenaStation(id: string): ArenaStationDevice[] {
  const current = getArenaStations();
  const updated = current.filter((st) => st.id !== id);
  return saveArenaStations(updated);
}

export function resetArenaStations(): ArenaStationDevice[] {
  try {
    localStorage.removeItem(STATIONS_KEY);
    window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: { stations: DEFAULT_ARENA_STATIONS } }));
    return DEFAULT_ARENA_STATIONS;
  } catch {
    return DEFAULT_ARENA_STATIONS;
  }
}
