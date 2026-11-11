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
  locationTag: "ACADEMIC BLOCK 4 • GROUND FLOOR ESPORTS ARENA",
  labBadge: "Academic Block 4 Esports Lab",
  headlineTitle: "DTU LAN Gaming Stations & Scrim Scheduler.",
  description: "12 competition-grade stations with 240Hz tournament displays & PS5 Pro OLED setups for practice, scrims & bracket fixtures.",
  tabTitle: "Block 4 Scrim & Slot Booking",
  slotDurationLabel: "45-Min Slot",
};

export const DEFAULT_ARENA_STATIONS: ArenaStationDevice[] = [
  { id: "st-1", num: 1, name: "Station 01", type: "pc", spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie", status: "available", nextSlot: "14:30 IST" },
  { id: "st-2", num: 2, name: "Station 02", type: "pc", spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie", status: "available", nextSlot: "14:30 IST" },
  { id: "st-3", num: 3, name: "Station 03", type: "pc", spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie", status: "in_use", nextSlot: "15:15 IST" },
  { id: "st-4", num: 4, name: "Station 04", type: "pc", spec: "Intel i9-14900K · RTX 4080 · 240Hz Zowie", status: "available", nextSlot: "14:30 IST" },
  { id: "st-5", num: 5, name: "Station 05", type: "pc", spec: "Ryzen 7 7800X3D · RTX 4080 · 240Hz BenQ", status: "available", nextSlot: "14:30 IST" },
  { id: "st-6", num: 6, name: "Station 06", type: "pc", spec: "Ryzen 7 7800X3D · RTX 4080 · 240Hz BenQ", status: "available", nextSlot: "14:30 IST" },
  { id: "st-7", num: 7, name: "Station 07", type: "pc", spec: "Ryzen 7 7800X3D · RTX 4080 · 240Hz BenQ", status: "available", nextSlot: "14:30 IST" },
  { id: "st-8", num: 8, name: "Station 08", type: "pc", spec: "Ryzen 7 7800X3D · RTX 4080 · 240Hz BenQ", status: "in_use", nextSlot: "16:00 IST" },
  { id: "st-9", num: 9, name: "Station 09", type: "ps5", spec: "Sony PS5 Pro · DualSense Edge · 4K 144Hz OLED", status: "available", nextSlot: "14:30 IST" },
  { id: "st-10", num: 10, name: "Station 10", type: "ps5", spec: "Sony PS5 Pro · DualSense Edge · 4K 144Hz OLED", status: "available", nextSlot: "14:30 IST" },
  { id: "st-11", num: 11, name: "Station 11", type: "ps5", spec: "Sony PS5 Pro · DualSense Edge · 4K 144Hz OLED", status: "available", nextSlot: "14:30 IST" },
  { id: "st-12", num: 12, name: "Station 12", type: "ps5", spec: "Sony PS5 Pro · DualSense Edge · 4K 144Hz OLED", status: "available", nextSlot: "14:30 IST" },
];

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
