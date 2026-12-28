import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  Plus,
  MapPin,
  Users,
  Trophy,
  Check,
  Send,
  Zap,
  Globe,
  Radio,
  X,
  AlertCircle,
  RefreshCw,
  Edit3,
  Trash2,
  Download,
  Gamepad2,
  ZoomIn,
  UploadCloud,
  Sparkles,
} from "lucide-react";
import { exportAttendanceCSV } from "../reports/ExportService";
import { canCreateEvents, canEditPrizePool } from "../auth/permissions";
import { compressUserImage } from "../profile/avatarPresets";

export interface EventPrizePoolData {
  totalPurse: string;
  tagline: string;
  distribution: string;
  gameRewardsTitle: string;
  gameRewardsDescription: string;
  rewardGamesImage?: string | null;
  partners: string[];
}

export function getSampleRewardGamesImage(): string {
  return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520" viewBox="0 0 900 520">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="%2317232B"/>
        <stop offset="50%" stop-color="%231F2E38"/>
        <stop offset="100%" stop-color="%23121C22"/>
      </linearGradient>
    </defs>
    <rect width="900" height="520" rx="20" fill="url(%23bg)" stroke="%23263A44" stroke-width="2"/>
    <circle cx="820" cy="80" r="140" fill="%2378AAA4" opacity="0.08"/>
    <circle cx="80" cy="440" r="120" fill="%23C6B690" opacity="0.06"/>
    <rect x="40" y="36" width="160" height="28" rx="6" fill="%23263A44"/>
    <text x="52" y="55" fill="%23C6B690" font-family="sans-serif" font-size="11" font-weight="900" letter-spacing="1.5">ONYX REWARD POOL</text>
    <text x="40" y="100" fill="%23FFFFFF" font-family="sans-serif" font-size="28" font-weight="900" letter-spacing="-0.5">CHAMPIONSHIP REWARD GAMES</text>
    <text x="40" y="125" fill="%23A1B2BC" font-family="sans-serif" font-size="13">Official AAA &amp; Indie game keys awarded to tournament champions &amp; podium finishers</text>
    <rect x="40" y="150" width="255" height="150" rx="14" fill="%231D2C35" stroke="%232E4452" stroke-width="1.5"/>
    <rect x="55" y="165" width="65" height="22" rx="4" fill="%23263A44"/>
    <text x="65" y="180" fill="%2378AAA4" font-family="sans-serif" font-size="10" font-weight="bold">STEAM / PS5</text>
    <text x="55" y="222" fill="%23FFFFFF" font-family="sans-serif" font-size="19" font-weight="900">EA SPORTS FC 26</text>
    <text x="55" y="245" fill="%23C6B690" font-family="sans-serif" font-size="11" font-weight="bold">Standard / Ultimate</text>
    <text x="55" y="275" fill="%2378AAA4" font-family="sans-serif" font-size="11">Tier 1 Choice • 1st &amp; 2nd Place</text>
    <rect x="320" y="150" width="255" height="150" rx="14" fill="%231D2C35" stroke="%232E4452" stroke-width="1.5"/>
    <rect x="335" y="165" width="65" height="22" rx="4" fill="%23263A44"/>
    <text x="345" y="180" fill="%23C6B690" font-family="sans-serif" font-size="10" font-weight="bold">STEAM / PC</text>
    <text x="335" y="222" fill="%23FFFFFF" font-family="sans-serif" font-size="19" font-weight="900">TEKKEN 8</text>
    <text x="335" y="245" fill="%23C6B690" font-family="sans-serif" font-size="11" font-weight="bold">Deluxe Fighter Edition</text>
    <text x="335" y="275" fill="%2378AAA4" font-family="sans-serif" font-size="11">Fighter Choice • All Finalists</text>
    <rect x="600" y="150" width="260" height="150" rx="14" fill="%231D2C35" stroke="%232E4452" stroke-width="1.5"/>
    <rect x="615" y="165" width="70" height="22" rx="4" fill="%23263A44"/>
    <text x="625" y="180" fill="%2378AAA4" font-family="sans-serif" font-size="10" font-weight="bold">STEAM KEY</text>
    <text x="615" y="222" fill="%23FFFFFF" font-family="sans-serif" font-size="18" font-weight="900">BLACK MYTH: WUKONG</text>
    <text x="615" y="245" fill="%23C6B690" font-family="sans-serif" font-size="11" font-weight="bold">Game Science Official</text>
    <text x="615" y="275" fill="%2378AAA4" font-family="sans-serif" font-size="11">GOTY Nominee • Champion Prize</text>
    <rect x="40" y="320" width="255" height="150" rx="14" fill="%231D2C35" stroke="%232E4452" stroke-width="1.5"/>
    <rect x="55" y="335" width="65" height="22" rx="4" fill="%23263A44"/>
    <text x="65" y="350" fill="%2378AAA4" font-family="sans-serif" font-size="10" font-weight="bold">GOG / STEAM</text>
    <text x="55" y="392" fill="%23FFFFFF" font-family="sans-serif" font-size="18" font-weight="900">CYBERPUNK 2077</text>
    <text x="55" y="415" fill="%23C6B690" font-family="sans-serif" font-size="11" font-weight="bold">Phantom Liberty Bundle</text>
    <text x="55" y="445" fill="%2378AAA4" font-family="sans-serif" font-size="11">Tier 2 Choice • Top 3 Finishers</text>
    <rect x="320" y="320" width="255" height="150" rx="14" fill="%231D2C35" stroke="%232E4452" stroke-width="1.5"/>
    <rect x="335" y="335" width="70" height="22" rx="4" fill="%23263A44"/>
    <text x="345" y="350" fill="%23C6B690" font-family="sans-serif" font-size="10" font-weight="bold">STEAM GLOBAL</text>
    <text x="335" y="392" fill="%23FFFFFF" font-family="sans-serif" font-size="18" font-weight="900">ELDEN RING</text>
    <text x="335" y="415" fill="%23C6B690" font-family="sans-serif" font-size="11" font-weight="bold">Shadow of the Erdtree</text>
    <text x="335" y="445" fill="%2378AAA4" font-family="sans-serif" font-size="11">Action RPG Choice • Top 3</text>
    <rect x="600" y="320" width="260" height="150" rx="14" fill="%231D2C35" stroke="%232E4452" stroke-width="1.5"/>
    <rect x="615" y="335" width="65" height="22" rx="4" fill="%23263A44"/>
    <text x="625" y="350" fill="%2378AAA4" font-family="sans-serif" font-size="10" font-weight="bold">XBOX / PC</text>
    <text x="615" y="392" fill="%23FFFFFF" font-family="sans-serif" font-size="18" font-weight="900">FORZA HORIZON 5</text>
    <text x="615" y="415" fill="%23C6B690" font-family="sans-serif" font-size="11" font-weight="bold">Premium Edition</text>
    <text x="615" y="445" fill="%2378AAA4" font-family="sans-serif" font-size="11">Racing Choice • Top Finishers</text>
    <text x="40" y="495" fill="%2378AAA4" font-family="sans-serif" font-size="11" font-weight="bold">ONYX Esports Operations • Official Partner Reward Catalog • Verified Clean Keys</text>
  </svg>`;
}

const DEFAULT_PRIZE_POOL: EventPrizePoolData = {
  totalPurse: "",
  tagline: "",
  distribution: "",
  gameRewardsTitle: "",
  gameRewardsDescription: "",
  rewardGamesImage: null,
  partners: [],
};

function hasMeaningfulPrizeText(value?: string | null): boolean {
  return Boolean(value && /[a-zA-Z0-9₹$€£]/.test(value));
}

export function deriveAwardsRecognition(prizeData: EventPrizePoolData): {
  title: string;
  badgeLabel: string;
  summaryLine: string;
  description: string;
  showDistribution: boolean;
  showAwardsCard: boolean;
} {
  const hasCashPurse = hasMeaningfulPrizeText(prizeData.totalPurse);
  const hasDistribution = hasMeaningfulPrizeText(prizeData.distribution);
  const hasTitle = hasMeaningfulPrizeText(prizeData.gameRewardsTitle);
  const trimmedPurse = prizeData.totalPurse.trim();
  const trimmedDist = prizeData.distribution.trim();
  const rawDesc = (prizeData.gameRewardsDescription || "").trim();
  const hasDesc = hasMeaningfulPrizeText(rawDesc);
  const isLegacyDefaultDesc =
    rawDesc.toLowerCase().includes("official certificates, badges, and recognition are awarded upon tournament conclusion");
  const hasCustomGameRewardsDesc = hasDesc && !isLegacyDefaultDesc;
  const hasGameRewardsImage = Boolean(prizeData.rewardGamesImage);

  let badgeLabel = "Certificates & Recognition";
  if (hasCashPurse && (hasGameRewardsImage || hasCustomGameRewardsDesc)) {
    badgeLabel = "Cash Prize & Game Rewards";
  } else if (hasCashPurse) {
    badgeLabel = "Cash Prize & Awards";
  } else if (hasGameRewardsImage || hasCustomGameRewardsDesc) {
    badgeLabel = "Game Rewards Included";
  }

  let summaryLine = "";
  if (hasCashPurse && hasDistribution) {
    summaryLine = `Winners share ${trimmedPurse} (${trimmedDist}).`;
  } else if (hasCashPurse) {
    summaryLine = `Total prize purse of ${trimmedPurse} awarded to winners.`;
  } else if (hasDistribution) {
    summaryLine = `Distribution: ${trimmedDist}.`;
  }

  const title = hasTitle ? prizeData.gameRewardsTitle.trim() : "";

  const description = hasCustomGameRewardsDesc
    ? rawDesc
    : summaryLine || (hasDesc ? rawDesc : "");

  const showAwardsCard = Boolean(hasGameRewardsImage || hasTitle || hasDesc);

  return {
    title,
    badgeLabel,
    summaryLine,
    description,
    showDistribution: hasDistribution,
    showAwardsCard,
  };
}

function normalizePrizePoolData(data: Record<string, unknown>): EventPrizePoolData {
  return {
    totalPurse: typeof data.totalPurse === "string" ? data.totalPurse : DEFAULT_PRIZE_POOL.totalPurse,
    tagline: typeof data.tagline === "string" ? data.tagline : DEFAULT_PRIZE_POOL.tagline,
    distribution: typeof data.distribution === "string" ? data.distribution : DEFAULT_PRIZE_POOL.distribution,
    gameRewardsTitle:
      typeof data.gameRewardsTitle === "string" ? data.gameRewardsTitle : DEFAULT_PRIZE_POOL.gameRewardsTitle,
    gameRewardsDescription:
      typeof data.gameRewardsDescription === "string"
        ? data.gameRewardsDescription
        : DEFAULT_PRIZE_POOL.gameRewardsDescription,
    rewardGamesImage:
      typeof data.rewardGamesImage === "string" || data.rewardGamesImage === null
        ? data.rewardGamesImage
        : null,
    partners: Array.isArray(data.partners)
      ? data.partners.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
      : [],
  };
}

export function getEventPrizePool(event: Event | null): EventPrizePoolData {
  if (!event) return DEFAULT_PRIZE_POOL;

  // Prefer server-persisted event.rules first so Owner/Admin edits & deletions
  // reflect identically for every user across all browsers/devices.
  if (event.rules) {
    try {
      const parsed = JSON.parse(event.rules);
      if (parsed && typeof parsed === "object") {
        const data =
          parsed.prizePool ||
          (parsed.totalPurse !== undefined ||
          parsed.tagline !== undefined ||
          parsed.distribution !== undefined ||
          parsed.gameRewardsTitle !== undefined ||
          parsed.gameRewardsDescription !== undefined ||
          parsed.rewardGamesImage !== undefined ||
          parsed.partners !== undefined
            ? parsed
            : null);
        if (data && typeof data === "object") {
          return normalizePrizePoolData(data as Record<string, unknown>);
        }
      }
    } catch {
      // not json rules
    }
  }

  try {
    const local = localStorage.getItem(`onyx_prizepool_${event.id}`);
    if (local) {
      const parsed = JSON.parse(local);
      if (parsed && typeof parsed === "object") {
        return normalizePrizePoolData(parsed as Record<string, unknown>);
      }
    }
  } catch (e) {
    console.error("Failed to parse local prize pool", e);
  }

  return DEFAULT_PRIZE_POOL;
}

interface Event {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: "draft" | "published" | "registration_open" | "in_progress" | "completed" | "cancelled";
  mode: "online" | "offline" | "hybrid";
  venueName: string | null;
  venueAddress: string | null;
  startsAt: string | null;
  endsAt: string | null;
  capacity: number | null;
  rules: string | null;
  createdAt: string;
}

interface Tournament {
  id: string;
  name: string;
  game: string;
  format: string;
  entryType: "individual" | "team";
  status: string;
  capacity: number | null;
  minTeamSize?: number;
  maxTeamSize?: number;
}

interface UserTeam {
  id: string;
  name: string;
  tag: string | null;
  isCaptain: boolean;
}

export function resolveEventSelectionForInitialId<T extends { id: string; slug: string }>(params: {
  initialEventId?: string;
  lastAppliedInitialEventId?: string;
  events: T[];
  currentSelectedEventId?: string | null;
}): { nextEvent: T | null; nextAppliedInitialEventId: string | undefined } {
  const { initialEventId, lastAppliedInitialEventId, events, currentSelectedEventId } = params;
  if (!initialEventId || events.length === 0) {
    return { nextEvent: null, nextAppliedInitialEventId: lastAppliedInitialEventId };
  }
  if (initialEventId === lastAppliedInitialEventId) {
    return { nextEvent: null, nextAppliedInitialEventId: lastAppliedInitialEventId };
  }
  const match = events.find((e) => e.id === initialEventId || e.slug === initialEventId);
  if (!match) {
    return { nextEvent: null, nextAppliedInitialEventId: lastAppliedInitialEventId };
  }
  if (match.id === currentSelectedEventId) {
    return { nextEvent: null, nextAppliedInitialEventId: initialEventId };
  }
  return { nextEvent: match, nextAppliedInitialEventId: initialEventId };
}

interface EventsViewProps {
  organisationId: string;
  apiUrl: string;
  userRole?: string;
  onNavigateToTournaments?: () => void;
  initialEventId?: string;
}

export function EventsView({ organisationId, apiUrl, userRole, onNavigateToTournaments, initialEventId }: EventsViewProps) {
  const canCreate = canCreateEvents(userRole);
  const canEditPrize = canEditPrizePool(userRole);
  const [eventsList, setEventsList] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const lastAppliedInitialEventIdRef = useRef<string | undefined>(undefined);
  const [eventTournaments, setEventTournaments] = useState<Tournament[]>([]);
  const [userTeams, setUserTeams] = useState<UserTeam[]>([]);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Prize Pool States
  const [prizeData, setPrizeData] = useState<EventPrizePoolData>(DEFAULT_PRIZE_POOL);
  const [prizeModalOpen, setPrizeModalOpen] = useState(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [isSavingPrize, setIsSavingPrize] = useState(false);

  // Edit Prize Pool Form Fields
  const [editPurse, setEditPurse] = useState("");
  const [editTagline, setEditTagline] = useState("");
  const [editDistribution, setEditDistribution] = useState("");
  const [editGameRewardsTitle, setEditGameRewardsTitle] = useState("");
  const [editGameRewardsDescription, setEditGameRewardsDescription] = useState("");
  const [editRewardGamesImage, setEditRewardGamesImage] = useState<string | null>(null);
  const [editPartners, setEditPartners] = useState("");

  // Create event form
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<"offline" | "online" | "hybrid">("offline");
  const [venueName, setVenueName] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [capacity, setCapacity] = useState<number | "">("");

  // Edit event modal states
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editMode, setEditMode] = useState<"offline" | "online" | "hybrid">("offline");

  // Registration modal states
  const [registeringTournament, setRegisteringTournament] = useState<Tournament | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");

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
    if (!initialEventId) {
      lastAppliedInitialEventIdRef.current = undefined;
      return;
    }
    const { nextEvent, nextAppliedInitialEventId } = resolveEventSelectionForInitialId({
      initialEventId,
      lastAppliedInitialEventId: lastAppliedInitialEventIdRef.current,
      events: eventsList,
      currentSelectedEventId: selectedEvent?.id,
    });
    lastAppliedInitialEventIdRef.current = nextAppliedInitialEventId;
    if (nextEvent) {
      setSelectedEvent(nextEvent);
    }
  }, [initialEventId, eventsList, selectedEvent?.id]);

  const loadEvents = async () => {
    try {
      setLoading(true);
      const res = await api("/events");
      if (Array.isArray(res.events) && res.events.length > 0) {
        const typedEvents = res.events as Event[];
        setEventsList(typedEvents);
        const { nextEvent, nextAppliedInitialEventId } = resolveEventSelectionForInitialId({
          initialEventId,
          lastAppliedInitialEventId: lastAppliedInitialEventIdRef.current,
          events: typedEvents,
          currentSelectedEventId: selectedEvent?.id,
        });
        lastAppliedInitialEventIdRef.current = nextAppliedInitialEventId;
        if (nextEvent) {
          setSelectedEvent(nextEvent);
          return;
        }
        setSelectedEvent((prev) =>
          prev ? typedEvents.find((e) => e.id === prev.id) ?? typedEvents[0] : typedEvents[0],
        );
      } else {
        setEventsList([]);
        setSelectedEvent(null);
        setEventTournaments([]);
      }
    } catch {
      setEventsList([]);
      setSelectedEvent(null);
      setEventTournaments([]);
    } finally {
      setLoading(false);
    }
  };

  const loadEventDetails = async (eventId: string) => {
    try {
      const res = await api(`/events/${eventId}`);
      setEventTournaments(Array.isArray(res.tournaments) ? res.tournaments : []);
    } catch {
      setEventTournaments([]);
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

  useEffect(() => {
    lastAppliedInitialEventIdRef.current = undefined;
    loadEvents();
    loadUserTeams();
  }, [organisationId]);

  useEffect(() => {
    if (selectedEvent) {
      loadEventDetails(selectedEvent.id);
      const data = getEventPrizePool(selectedEvent);
      setPrizeData(data);
    }
  }, [selectedEvent?.id, selectedEvent?.rules]);

  useEffect(() => {
    if (!mobileDetailsOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileDetailsOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setMobileDetailsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [mobileDetailsOpen]);

  const handleOpenPrizeModal = () => {
    if (!canEditPrize) return;
    setEditPurse(prizeData.totalPurse ?? "");
    setEditTagline(prizeData.tagline ?? "");
    setEditDistribution(prizeData.distribution ?? "");
    setEditGameRewardsTitle(prizeData.gameRewardsTitle ?? "");
    setEditGameRewardsDescription(prizeData.gameRewardsDescription ?? "");
    setEditRewardGamesImage(prizeData.rewardGamesImage || null);
    setEditPartners((prizeData.partners || []).join(", "));
    setPrizeModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressUserImage(file, 1400);
      setEditRewardGamesImage(compressed);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to process image");
    }
  };

  const handleSavePrizePool = async () => {
    if (!selectedEvent || !canEditPrize) return;
    setIsSavingPrize(true);
    const updatedData: EventPrizePoolData = {
      totalPurse: editPurse.trim(),
      tagline: editTagline.trim(),
      distribution: editDistribution.trim(),
      gameRewardsTitle: editGameRewardsTitle.trim(),
      gameRewardsDescription: editGameRewardsDescription.trim(),
      rewardGamesImage: editRewardGamesImage,
      partners: editPartners
        ? editPartners.split(",").map((p) => p.trim()).filter(Boolean)
        : [],
    };

    try {
      const serialized = JSON.stringify(updatedData);
      // 1. Persist to API backend first so server errors surface honestly
      await api(`/events/${selectedEvent.id}`, {
        method: "PATCH",
        body: JSON.stringify({ rules: serialized }),
      });

      // 2. Sync event-scoped localStorage cache and in-memory state after DB save succeeds
      localStorage.setItem(`onyx_prizepool_${selectedEvent.id}`, serialized);
      setPrizeData(updatedData);

      const updatedEvent: Event = { ...selectedEvent, rules: serialized };
      setSelectedEvent(updatedEvent);
      setEventsList((prev) => prev.map((ev) => (ev.id === selectedEvent.id ? updatedEvent : ev)));

      setMessage({ text: "Prize pool & awards updated and saved!", type: "success" });
      setPrizeModalOpen(false);
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Failed to save prize pool",
        type: "error",
      });
    } finally {
      setIsSavingPrize(false);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) {
      setMessage({ text: "Permission denied: Only esports administrators and organisers can create events.", type: "error" });
      return;
    }
    try {
      setActionLoading(true);
      await api("/events", {
        method: "POST",
        body: JSON.stringify({
          name,
          description: description || null,
          mode,
          venueName: venueName || null,
          venueAddress: venueAddress || null,
          capacity: capacity === "" ? null : Number(capacity),
        }),
      });

      setMessage({ text: "Event created successfully as a Draft!", type: "success" });
      setCreateModalOpen(false);
      setName("");
      setDescription("");
      setVenueName("");
      setVenueAddress("");
      setCapacity("");
      await loadEvents();
      window.dispatchEvent(new CustomEvent("onyx_events_updated"));
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Event creation failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const openEditModal = (event: Event) => {
    setEditName(event.name);
    setEditDescription(event.description || "");
    setEditMode(event.mode);
    setEditModalOpen(true);
  };

  const handleEditEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    try {
      setActionLoading(true);
      const res = await api(`/events/${selectedEvent.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim() || null,
          mode: editMode,
        }),
      });
      setMessage({ text: "Event updated successfully!", type: "success" });
      setEditModalOpen(false);
      await loadEvents();
      window.dispatchEvent(new CustomEvent("onyx_events_updated"));
      if (res.event) {
        setSelectedEvent(res.event);
      }
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to update event", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!window.confirm("Are you sure you want to delete this draft event? This action cannot be undone.")) {
      return;
    }
    try {
      setActionLoading(true);
      await api(`/events/${eventId}`, { method: "DELETE" });
      setMessage({ text: "Draft event deleted successfully.", type: "success" });
      setSelectedEvent(null);
      await loadEvents();
      window.dispatchEvent(new CustomEvent("onyx_events_updated"));
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Delete failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handlePublishEvent = async (eventId: string) => {
    try {
      setActionLoading(true);
      await api(`/events/${eventId}/publish`, { method: "POST" });
      setMessage({ text: "Event published successfully!", type: "success" });
      await loadEvents();
      window.dispatchEvent(new CustomEvent("onyx_events_updated"));
      if (selectedEvent?.id === eventId) {
        setSelectedEvent((prev) => (prev ? { ...prev, status: "published" } : null));
      }
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Publish failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadAttendanceCSV = async () => {
    if (!selectedEvent) return;
    try {
      setActionLoading(true);
      const res = await api(`/events/${selectedEvent.id}/participants`);
      const participants = res.participants || [];
      if (participants.length === 0) {
        setMessage({ text: "No registered participants found for this event yet.", type: "error" });
        return;
      }
      exportAttendanceCSV(selectedEvent.name, participants);
      setMessage({ text: `Exported attendance sheet (${participants.length} participants) to CSV!`, type: "success" });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to export attendance sheet", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!registeringTournament) return;
    try {
      setActionLoading(true);
      const body = registeringTournament.entryType === "team" ? { teamId: selectedTeamId } : {};

      const res = await api(`/tournaments/${registeringTournament.id}/register`, {
        method: "POST",
        body: JSON.stringify(body),
      });

      const isWaitlisted = res.registration?.status === "waitlisted";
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
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Registration failed", type: "error" });
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status: Event["status"]) => {
    switch (status) {
      case "published":
        return <span className="onyx-badge onyx-badge-success">Published</span>;
      case "registration_open":
        return (
          <span className="onyx-badge onyx-badge-success">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--onyx-success)] onyx-beacon-live" />
            Registration Open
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
        return <span className="onyx-badge onyx-badge-error">Cancelled</span>;
      case "draft":
      default:
        return (
          <span
            className="onyx-badge"
            style={{
              background: "var(--onyx-bg-elevated)",
              color: "var(--onyx-text-secondary)",
              border: "1px solid var(--onyx-border)",
            }}
          >
            Draft
          </span>
        );
    }
  };

  const getModeBadge = (mode: Event["mode"]) => {
    switch (mode) {
      case "online":
        return (
          <span className="onyx-badge onyx-badge-info">
            <Globe className="w-2.5 h-2.5" />
            <span>Online</span>
          </span>
        );
      case "hybrid":
        return (
          <span className="onyx-badge onyx-badge-warning">
            <Radio className="w-2.5 h-2.5" />
            <span>Hybrid</span>
          </span>
        );
      case "offline":
      default:
        return (
          <span className="onyx-badge onyx-badge-accent">
            <MapPin className="w-2.5 h-2.5" />
            <span>LAN / Campus</span>
          </span>
        );
    }
  };

  const awardsInfo = deriveAwardsRecognition(prizeData);

  const renderEventDetailsBody = (event: Event, isMobileModal: boolean) => {
    const glassWellBg = "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)";
    const softBorder = isMobileModal
      ? "1px solid transparent"
      : "1px solid color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)";
    const softDivider = "1px solid color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)";
    const recessedShadow = "inset 0 1.5px 4px rgba(0, 0, 0, 0.14)";

    return (
      <div className="space-y-5">
        {/* Event Hero Card */}
        <div
          className={isMobileModal ? "space-y-4" : "onyx-card p-6"}
        >
          <div
            className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4"
            style={{ borderBottom: softDivider }}
          >
            <div>
              {!isMobileModal && (
                <span
                  className="text-[10px] font-bold tracking-wider uppercase block"
                  style={{ color: "var(--onyx-accent)" }}
                >
                  EVENT DETAILS • {event.mode.toUpperCase()}
                </span>
              )}
              <h2
                className="text-xl sm:text-2xl font-bold mt-1 tracking-tight"
                style={{ color: "var(--onyx-text-primary)" }}
              >
                {event.name}
              </h2>
            </div>

            {canCreate && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={handleDownloadAttendanceCSV}
                  disabled={actionLoading}
                  title="Download verified participant roster with check-in status"
                  className="onyx-btn-secondary"
                >
                  <Download className="w-3.5 h-3.5" style={{ color: "var(--onyx-accent)" }} />
                  <span>Attendance Sheet (CSV)</span>
                </button>

                {event.status === "draft" && (
                  <>
                    <button
                      onClick={() => openEditModal(event)}
                      disabled={actionLoading}
                      className="onyx-btn-secondary"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Draft</span>
                    </button>
                    <button
                      onClick={() => handlePublishEvent(event.id)}
                      disabled={actionLoading}
                      className="onyx-btn-primary"
                      style={{
                        backgroundColor: "var(--onyx-success)",
                        borderColor: "var(--onyx-success)",
                        color: "#FFFFFF",
                      }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Publish Event</span>
                    </button>
                    <button
                      onClick={() => handleDeleteEvent(event.id)}
                      disabled={actionLoading}
                      className="onyx-btn-danger"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Spatial Grid Stat Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div
              className="p-3 rounded-2xl"
              style={{
                background: glassWellBg,
                border: softBorder,
                boxShadow: recessedShadow,
              }}
            >
              <span
                className="text-[10px] block mb-1 uppercase tracking-wider font-medium"
                style={{ color: "var(--onyx-text-tertiary)" }}
              >
                Status
              </span>
              <div className="flex items-center">
                {getStatusBadge(event.status)}
              </div>
            </div>

            <div
              className="p-3 rounded-2xl"
              style={{
                background: glassWellBg,
                border: softBorder,
                boxShadow: recessedShadow,
              }}
            >
              <span
                className="text-[10px] block mb-1 uppercase tracking-wider font-medium"
                style={{ color: "var(--onyx-text-tertiary)" }}
              >
                Venue
              </span>
              <strong
                className="truncate block font-semibold"
                style={{ color: "var(--onyx-text-primary)" }}
              >
                {event.venueName || "DTU Campus Stage"}
              </strong>
            </div>

            <div
              className="p-3 rounded-2xl"
              style={{
                background: glassWellBg,
                border: softBorder,
                boxShadow: recessedShadow,
              }}
            >
              <span
                className="text-[10px] block mb-1 uppercase tracking-wider font-medium"
                style={{ color: "var(--onyx-text-tertiary)" }}
              >
                Mode
              </span>
              <strong
                className="capitalize block font-semibold"
                style={{ color: "var(--onyx-text-primary)" }}
              >
                {event.mode}
              </strong>
            </div>

            <div
              className="p-3 rounded-2xl"
              style={{
                background: glassWellBg,
                border: softBorder,
                boxShadow: recessedShadow,
              }}
            >
              <span
                className="text-[10px] block mb-1 uppercase tracking-wider font-medium"
                style={{ color: "var(--onyx-text-tertiary)" }}
              >
                Capacity
              </span>
              <strong
                className="block font-semibold"
                style={{ color: "var(--onyx-text-primary)" }}
              >
                {event.capacity ? `${event.capacity} Players` : "Open / Unlimited"}
              </strong>
            </div>
          </div>

          {/* Event Description */}
          {event.description && (
            <div
              className="p-3.5 rounded-2xl text-xs leading-relaxed"
              style={{
                background: glassWellBg,
                border: softBorder,
                boxShadow: recessedShadow,
                color: "var(--onyx-text-secondary)",
              }}
            >
              <span
                className="text-[10px] font-bold uppercase tracking-wider block mb-1"
                style={{ color: "var(--onyx-text-muted)" }}
              >
                Event Overview
              </span>
              <p>{event.description}</p>
            </div>
          )}

          {/* Complete Event Prize Pool & Game Rewards Showcase */}
          {(() => {
            const hasCashPurse = hasMeaningfulPrizeText(prizeData.totalPurse);
            const hasTagline = hasMeaningfulPrizeText(prizeData.tagline);
            const hasPartners = Array.isArray(prizeData.partners) && prizeData.partners.length > 0;
            const hasGameRewards = Boolean(
              prizeData.rewardGamesImage ||
                hasMeaningfulPrizeText(prizeData.gameRewardsTitle) ||
                hasMeaningfulPrizeText(prizeData.gameRewardsDescription),
            );
            const hasAnyPrizeContent =
              hasCashPurse ||
              hasTagline ||
              awardsInfo.showDistribution ||
              awardsInfo.showAwardsCard ||
              hasPartners;

            if (!hasAnyPrizeContent && !canEditPrize) {
              return null;
            }

            if (!hasAnyPrizeContent && canEditPrize) {
              return (
                <div
                  className="p-3.5 sm:px-5 rounded-2xl flex items-center justify-between gap-3 flex-wrap text-xs"
                  style={{
                    background: glassWellBg,
                    border: softBorder,
                  }}
                >
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="onyx-badge onyx-badge-champagne font-mono font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5 px-3 py-1">
                      <Trophy className="w-3.5 h-3.5 text-[var(--onyx-accent-champagne)]" />
                      EVENT PRIZE POOL
                    </span>
                    <span style={{ color: "var(--onyx-text-muted)" }}>
                      No prizes configured — hidden from players until added.
                    </span>
                  </div>
                  <button
                    onClick={handleOpenPrizeModal}
                    className="onyx-btn-secondary text-xs px-3.5 py-1.5 rounded-full flex items-center gap-2 font-semibold transition-all"
                    style={{
                      borderColor: "color-mix(in srgb, var(--onyx-accent-champagne) 55%, transparent)",
                      color: "var(--onyx-accent-champagne)",
                    }}
                    title="Owner and Admin Only: Edit Prize Purse & Upload Game Rewards"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Prize Pool &amp; Rewards
                  </button>
                </div>
              );
            }

            return (
          <div
            className="p-4 sm:p-5 rounded-2xl flex flex-col gap-4 text-xs transition-all relative overflow-hidden"
            style={{
              background: "linear-gradient(180deg, color-mix(in srgb, var(--onyx-text-primary) 3%, transparent) 0%, color-mix(in srgb, var(--onyx-accent-champagne) 7%, transparent) 100%)",
              border: softBorder,
              boxShadow: isMobileModal
                ? "none"
                : "inset 0 2px 6px rgba(0, 0, 0, 0.14), inset 0 -1px 8px color-mix(in srgb, var(--onyx-accent-champagne) 16%, transparent)",
            }}
          >
            {/* Subtle Ambient Champagne / Muted Teal Glow Accent */}
            <div
              className="absolute -top-12 -right-12 w-48 h-48 rounded-full pointer-events-none opacity-15"
              style={{
                background: "radial-gradient(circle, var(--onyx-accent-champagne) 0%, transparent 70%)",
              }}
            />

            {/* Top Row: Badge, Total Purse, Tagline & Owner/Admin Edit Trigger */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="onyx-badge onyx-badge-champagne font-mono font-bold text-[10px] uppercase tracking-wider flex items-center gap-1.5 px-3 py-1">
                  <Trophy className="w-3.5 h-3.5 text-[var(--onyx-accent-champagne)]" />
                  EVENT PRIZE POOL
                </span>
                {(hasCashPurse || hasGameRewards || hasTagline) && (
                  <div className="flex items-baseline gap-2 flex-wrap">
                    {hasCashPurse ? (
                      <span
                        className="text-lg font-black tracking-tight font-mono"
                        style={{ color: "var(--onyx-accent-champagne)" }}
                      >
                        {prizeData.totalPurse}
                      </span>
                    ) : hasGameRewards ? (
                      <span
                        className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full font-mono"
                        style={{
                          background: "rgba(120, 170, 164, 0.18)",
                          color: "var(--onyx-accent)",
                          border: isMobileModal ? "none" : "1px solid rgba(120, 170, 164, 0.35)",
                        }}
                      >
                        Digital Game Rewards Pool
                      </span>
                    ) : null}
                    {hasTagline && (
                      <span
                        className="text-xs font-medium"
                        style={{ color: "var(--onyx-text-secondary)" }}
                      >
                        {prizeData.tagline}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Owner & Admin Only Edit Trigger */}
              {canEditPrize && (
                <button
                  onClick={handleOpenPrizeModal}
                  className="onyx-btn-secondary text-xs px-3.5 py-1.5 rounded-full flex items-center gap-2 font-semibold transition-all"
                  style={{
                    borderColor: "color-mix(in srgb, var(--onyx-accent-champagne) 55%, transparent)",
                    color: "var(--onyx-accent-champagne)",
                  }}
                  title="Owner and Admin Only: Edit Prize Purse & Upload Game Rewards"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Prize Pool &amp; Rewards
                </button>
              )}
            </div>

            {/* Middle Row: Prize Distribution Breakdown */}
            {awardsInfo.showDistribution && (
              <div
                className="p-3 rounded-2xl flex items-center gap-2.5 text-xs flex-wrap"
                style={{
                  background: glassWellBg,
                  border: softBorder,
                }}
              >
                <span
                  className="font-bold uppercase text-[9px] tracking-wider px-2 py-0.5 rounded shrink-0"
                  style={{
                    background: "rgba(120, 170, 164, 0.15)",
                    color: "var(--onyx-accent)",
                  }}
                >
                  Distribution
                </span>
                <span style={{ color: "var(--onyx-text-secondary)" }}>
                  {prizeData.distribution}
                </span>
              </div>
            )}

            {/* Awards & Recognition Card (only shown when game reward/title/description content exists) */}
            {awardsInfo.showAwardsCard && (
              <div
                className="p-4 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                style={{
                  background: "linear-gradient(135deg, rgba(120, 170, 164, 0.08) 0%, rgba(198, 182, 144, 0.05) 100%)",
                  border: isMobileModal ? "1px solid transparent" : "1px solid rgba(120, 170, 164, 0.25)",
                }}
              >
                <div className="flex-1 space-y-1">
                  {awardsInfo.title && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <Gamepad2 className="w-4 h-4 text-[var(--onyx-accent)]" />
                      <span className="font-bold text-xs uppercase tracking-wider" style={{ color: "var(--onyx-text-primary)" }}>
                        {awardsInfo.title}
                      </span>
                      <span
                        className="text-[9px] font-mono px-2 py-0.5 rounded-full font-bold uppercase tracking-wider"
                        style={{ background: "rgba(120, 170, 164, 0.2)", color: "var(--onyx-accent)" }}
                      >
                        {awardsInfo.badgeLabel}
                      </span>
                    </div>
                  )}
                  {awardsInfo.description && (
                    <p className="text-[11px] leading-relaxed" style={{ color: "var(--onyx-text-secondary)" }}>
                      {awardsInfo.description}
                    </p>
                  )}
                  {awardsInfo.summaryLine && awardsInfo.description !== awardsInfo.summaryLine && (
                    <p className="text-[11px] font-medium leading-relaxed" style={{ color: "var(--onyx-accent-champagne)" }}>
                      {awardsInfo.summaryLine}
                    </p>
                  )}
                </div>

                {/* Uploaded Games List Image Preview & Lightbox Trigger */}
                {prizeData.rewardGamesImage ? (
                  <div
                    onClick={() => setLightboxImage(prizeData.rewardGamesImage!)}
                    className="relative group cursor-pointer overflow-hidden rounded-xl shrink-0 transition-transform hover:scale-[1.03] active:scale-[0.98]"
                    style={{
                      border: softBorder,
                      boxShadow: "0 6px 16px rgba(0,0,0,0.3)",
                    }}
                    title="Click to zoom and view full list of reward games"
                  >
                    <img
                      src={prizeData.rewardGamesImage}
                      alt="Available Game Rewards List"
                      className="w-44 sm:w-56 h-28 object-cover rounded-xl transition-all duration-300 group-hover:brightness-110"
                    />
                    <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 flex items-center justify-center transition-all opacity-90 group-hover:opacity-100">
                      <span className="px-2.5 py-1 rounded-md text-[10px] font-semibold text-white bg-black/60 backdrop-blur-sm flex items-center gap-1.5 border border-white/20">
                        <ZoomIn className="w-3 h-3 text-[var(--onyx-accent)]" />
                        View Games List
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {/* Bottom Row: Official Partners / Sponsors */}
            {hasPartners && (
              <div className="flex items-center gap-2 text-[11px] flex-wrap pt-2" style={{ borderTop: softDivider }}>
                <span
                  className="font-semibold uppercase text-[9px] tracking-wider"
                  style={{ color: "var(--onyx-text-muted)" }}
                >
                  Partners:
                </span>
                {prizeData.partners.map((partner, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-0.5 rounded-full font-medium text-[11px]"
                    style={{
                      background: glassWellBg,
                      border: softBorder,
                      color: "var(--onyx-text-secondary)",
                    }}
                  >
                    {partner}
                  </span>
                ))}
              </div>
            )}
          </div>
            );
          })()}
        </div>

        {/* Linked Tournaments & Direct Registration Area */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3
                className="text-sm font-bold flex items-center gap-2"
                style={{ color: "var(--onyx-text-primary)" }}
              >
                <Trophy className="w-4 h-4" style={{ color: "var(--onyx-highlight)" }} />
                Linked Tournaments &amp; Registrations
              </h3>
              <p className="text-[11px] mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                Select any tournament below to register yourself or your squad directly.
              </p>
            </div>
            {onNavigateToTournaments && (
              <button
                onClick={onNavigateToTournaments}
                className="text-xs font-semibold inline-flex items-center gap-1 transition"
                style={{ color: "var(--onyx-accent)" }}
              >
                <span>Tournament Bracket View</span>
                <span>→</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {eventTournaments.map((t) => (
              <div
                key={t.id}
                className={isMobileModal ? "rounded-2xl p-4 flex flex-col justify-between space-y-3.5 transition-all" : "onyx-card p-4 flex flex-col justify-between space-y-3.5 transition-all"}
                style={
                  isMobileModal
                    ? {
                        background: glassWellBg,
                        border: softBorder,
                      }
                    : undefined
                }
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: "var(--onyx-accent)" }}
                    >
                      {t.game}
                    </span>
                    <span
                      className="text-[10px] font-medium capitalize px-2 py-0.5 rounded-md"
                      style={{
                        background: isMobileModal ? "rgba(255, 255, 255, 0.05)" : "var(--onyx-bg-elevated)",
                        border: softBorder,
                        color: "var(--onyx-text-secondary)",
                      }}
                    >
                      {t.format.replace("_", " ")}
                    </span>
                  </div>

                  <h4
                    className="font-semibold text-sm"
                    style={{ color: "var(--onyx-text-primary)" }}
                  >
                    {t.name}
                  </h4>

                  <div
                    className="mt-2.5 text-[11px] flex items-center gap-2 flex-wrap"
                    style={{ color: "var(--onyx-text-secondary)" }}
                  >
                    <span>
                      Entry: <strong style={{ color: "var(--onyx-text-primary)" }} className="capitalize">{t.entryType}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Capacity: <strong style={{ color: "var(--onyx-text-primary)" }}>{t.capacity || "Unlimited"}</strong>
                    </span>
                  </div>
                </div>

                {/* Register Button or status pill */}
                <div>
                  {t.status === "registration_open" ? (
                    <button
                      onClick={() => {
                        setRegisteringTournament(t);
                        setSelectedTeamId("");
                      }}
                      className="onyx-btn-primary w-full py-2 text-xs flex items-center justify-center gap-1.5"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Register Now</span>
                    </button>
                  ) : (
                    <div
                      className="py-2 px-3 text-center text-[11px] font-medium rounded-lg capitalize"
                      style={{
                        background: isMobileModal ? "rgba(255, 255, 255, 0.04)" : "var(--onyx-bg-elevated)",
                        border: softBorder,
                        color: "var(--onyx-text-secondary)",
                      }}
                    >
                      Status: {t.status.replace("_", " ")}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {eventTournaments.length === 0 && (
              <div
                className="md:col-span-2 p-8 text-center rounded-xl border border-dashed text-xs"
                style={{
                  borderColor: "var(--onyx-border-strong)",
                  background: isMobileModal ? "var(--onyx-bg-elevated)" : "var(--onyx-bg-surface)",
                  color: "var(--onyx-text-secondary)",
                }}
              >
                <Trophy className="w-8 h-8 mx-auto mb-2 opacity-40" style={{ color: "var(--onyx-text-muted)" }} />
                <p className="font-semibold" style={{ color: "var(--onyx-text-primary)" }}>
                  No tournaments linked to this event yet
                </p>
                <p className="mt-1" style={{ color: "var(--onyx-text-secondary)" }}>
                  Organizers can create and bind a tournament to this event from the Tournaments tab.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="onyx-page-transition space-y-6">
      {/* Header */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5"
        style={{ borderBottom: "1px solid var(--onyx-border)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: "var(--onyx-accent-bg)",
              color: "var(--onyx-accent)",
              border: "1px solid rgba(120, 170, 164, 0.25)",
            }}
          >
            <CalendarDays className="w-5 h-5" />
          </div>
          <div>
            <h1
              className="text-xl sm:text-2xl font-bold tracking-tight"
              style={{ color: "var(--onyx-text-primary)" }}
            >
              Esports Events & Registrations
            </h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
              Organise offline and online gaming events, publish tournaments, and register competitors.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canCreate && (
            <button
              onClick={() => setCreateModalOpen(true)}
              className="onyx-btn-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Event</span>
            </button>
          )}
          <button
            onClick={loadEvents}
            disabled={loading}
            aria-label="Refresh events"
            title="Refresh events list"
            className="onyx-btn-secondary p-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Status feedback message banner */}
      {message && (
        <div
          role="status"
          aria-live="polite"
          className="sticky top-2 z-40 p-3.5 rounded-xl text-xs flex items-center justify-between shadow-lg backdrop-blur-md"
          style={{
            background: message.type === "success" ? "var(--onyx-success-bg)" : "var(--onyx-error-bg)",
            border: `1px solid ${message.type === "success" ? "var(--onyx-success-border)" : "var(--onyx-error-border)"}`,
            color: message.type === "success" ? "var(--onyx-success)" : "var(--onyx-error)",
          }}
        >
          <div className="flex items-center gap-2">
            {message.type === "success" ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span className="font-medium">{message.text}</span>
          </div>
          <button
            onClick={() => setMessage(null)}
            className="onyx-btn-ghost text-xs underline ml-4 py-0.5 px-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Grid: Left events list, Right event details & tournaments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Events Cards */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <h2
              className="text-[10px] font-bold tracking-wider uppercase"
              style={{ color: "var(--onyx-text-muted)" }}
            >
              Organised Events
            </h2>
            <span className="onyx-badge onyx-badge-accent font-mono text-[10px]">
              {eventsList.length} total
            </span>
          </div>

          <div className="space-y-2.5">
            {eventsList.map((evt) => {
              const active = selectedEvent?.id === evt.id;
              return (
                <div
                  key={evt.id}
                  onClick={() => {
                    setSelectedEvent(evt);
                    if (typeof window !== "undefined" && window.innerWidth < 1024) {
                      setMobileDetailsOpen(true);
                    }
                  }}
                  className="onyx-card cursor-pointer transition-all text-left relative overflow-hidden"
                  style={{
                    borderColor: active ? "var(--onyx-accent)" : undefined,
                    boxShadow: active
                      ? "inset 0 2px 6px rgba(0, 0, 0, 0.24), inset 0 -2px 12px color-mix(in srgb, var(--onyx-accent) 26%, transparent), 0 0 18px color-mix(in srgb, var(--onyx-accent) 18%, transparent)"
                      : undefined,
                  }}
                >
                  {active && (
                    <div
                      className="absolute top-0 left-0 bottom-0 w-1"
                      style={{ backgroundColor: "var(--onyx-accent)" }}
                    />
                  )}
                  <div className="flex items-center justify-between mb-2 gap-2">
                    {getModeBadge(evt.mode)}
                    {getStatusBadge(evt.status)}
                  </div>
                  <h3
                    className="font-semibold text-sm mb-1.5 truncate"
                    style={{ color: "var(--onyx-text-primary)" }}
                  >
                    {evt.name}
                  </h3>
                  {evt.venueName && (
                    <p
                      className="text-[11px] flex items-center gap-1.5 truncate"
                      style={{ color: "var(--onyx-text-secondary)" }}
                    >
                      <MapPin className="w-3 h-3 shrink-0" style={{ color: "var(--onyx-text-muted)" }} />
                      <span>{evt.venueName}</span>
                    </p>
                  )}
                  {evt.capacity && (
                    <p
                      className="text-[10px] mt-2 flex items-center gap-1"
                      style={{ color: "var(--onyx-text-tertiary)" }}
                    >
                      <Users className="w-3 h-3 shrink-0" />
                      <span>Capacity: {evt.capacity} entrants</span>
                    </p>
                  )}
                </div>
              );
            })}

            {eventsList.length === 0 && !loading && (
              <div
                className="p-8 text-center rounded-xl border border-dashed text-xs"
                style={{
                  borderColor: "var(--onyx-border-strong)",
                  background: "var(--onyx-bg-surface)",
                  color: "var(--onyx-text-secondary)",
                }}
              >
                <CalendarDays className="w-8 h-8 mx-auto mb-2 opacity-40" style={{ color: "var(--onyx-text-muted)" }} />
                <p className="font-semibold" style={{ color: "var(--onyx-text-primary)" }}>No events found</p>
                <p className="mt-1 mb-3 text-[11px]" style={{ color: "var(--onyx-text-secondary)" }}>
                  {canCreate
                    ? "Create your first campus tournament or gaming festival to get started."
                    : "No campus events currently scheduled. Check back soon for upcoming tournaments!"}
                </p>
                {canCreate && (
                  <button
                    onClick={() => setCreateModalOpen(true)}
                    className="onyx-btn-primary text-xs py-1.5 px-3"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Event</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Selected Event Details & Registration Area (Desktop inline) */}
        <div className="hidden lg:block lg:col-span-2 space-y-4">
          {selectedEvent ? (
            renderEventDetailsBody(selectedEvent, false)
          ) : (
            <div
              className="p-12 text-center rounded-2xl border text-xs flex flex-col items-center justify-center"
              style={{
                borderColor: "var(--onyx-border)",
                background: "var(--onyx-bg-surface)",
                color: "var(--onyx-text-secondary)",
                minHeight: "360px",
              }}
            >
              <CalendarDays className="w-10 h-10 mb-3 opacity-30" style={{ color: "var(--onyx-text-muted)" }} />
              <p className="text-sm font-semibold" style={{ color: "var(--onyx-text-primary)" }}>
                No Event Selected
              </p>
              <p className="text-xs mt-1 max-w-sm" style={{ color: "var(--onyx-text-secondary)" }}>
                Select an event from the left list to review its details, view schedule, download attendance rosters, and enter tournaments.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Event Details Dialog (portaled to body with full-viewport deep blur above topbar & bottom pill) */}
      {mobileDetailsOpen &&
        selectedEvent &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] lg:hidden flex items-center justify-center p-3 sm:p-5 overflow-hidden"
            style={{
              background: "rgba(5, 7, 12, 0.72)",
              backdropFilter: "blur(32px) saturate(150%)",
              WebkitBackdropFilter: "blur(32px) saturate(150%)",
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setMobileDetailsOpen(false);
              }
            }}
          >
            <div
              className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-[24px] overflow-hidden"
              style={{
                background: "var(--onyx-bg-surface)",
                border: "1px solid rgba(148, 163, 184, 0.08)",
                boxShadow: "0 32px 80px -16px rgba(0, 0, 0, 0.75)",
              }}
              role="dialog"
              aria-modal="true"
              aria-label={`Event details: ${selectedEvent.name}`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Integrated Header */}
              <div
                className="shrink-0 flex items-center justify-between px-5 py-3.5"
                style={{ borderBottom: "1px solid rgba(148, 163, 184, 0.1)" }}
              >
                <span
                  className="text-[10px] font-bold uppercase tracking-wider truncate pr-3"
                  style={{ color: "var(--onyx-accent)" }}
                >
                  Event Details • {selectedEvent.mode.toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDetailsOpen(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors hover:bg-white/10"
                  style={{
                    background: "rgba(148, 163, 184, 0.12)",
                    color: "var(--onyx-text-primary)",
                  }}
                  aria-label="Close event details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-5 pt-4 pb-6 onyx-tactile-scroll">
                {renderEventDetailsBody(selectedEvent, true)}
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Modal: Create Event (portaled to document.body so viewport blur isn't trapped by page transforms) */}
      {createModalOpen &&
        createPortal(
          <div
            className="onyx-modal-backdrop"
            onClick={(e) => e.target === e.currentTarget && setCreateModalOpen(false)}
          >
            <div className="onyx-modal onyx-modal-panel">
            <div
              className="flex items-center justify-between pb-3.5 mb-4"
              style={{ borderBottom: "1px solid var(--onyx-border)" }}
            >
              <div>
                <span className="onyx-modal-eyebrow">EVENT CREATION</span>
                <h2
                  className="text-base font-bold flex items-center gap-2 mt-0.5"
                  style={{ color: "var(--onyx-text-primary)" }}
                >
                  <CalendarDays className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
                  Create Esports Event
                </h2>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="onyx-icon-btn"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="space-y-4 text-xs">
              <div>
                <label className="onyx-label mb-1.5">
                  Event Name *
                </label>
                <input
                  required
                  placeholder="e.g. DTU Annual Winter Gaming Fest 2026"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div>
                <label className="onyx-label mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Official tournament details, game titles, eligibility and campus venue."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="onyx-textarea"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="onyx-label mb-1.5">
                    Mode
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as "offline" | "online" | "hybrid")}
                    className="onyx-input"
                    style={{ backgroundColor: "var(--onyx-bg-input)", color: "var(--onyx-text-primary)" }}
                  >
                    <option value="offline" style={{ backgroundColor: "var(--onyx-bg-surface)", color: "var(--onyx-text-primary)" }}>
                      Offline (LAN / Campus)
                    </option>
                    <option value="online" style={{ backgroundColor: "var(--onyx-bg-surface)", color: "var(--onyx-text-primary)" }}>
                      Online
                    </option>
                    <option value="hybrid" style={{ backgroundColor: "var(--onyx-bg-surface)", color: "var(--onyx-text-primary)" }}>
                      Hybrid
                    </option>
                  </select>
                </div>
                <div>
                  <label className="onyx-label mb-1.5">
                    Capacity
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 128"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value === "" ? "" : Number(e.target.value))}
                    className="onyx-input"
                  />
                </div>
              </div>

              <div>
                <label className="onyx-label mb-1.5">
                  Venue Name
                </label>
                <input
                  placeholder="e.g. DTU Indoor Sports Complex"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div>
                <label className="onyx-label mb-1.5">
                  Venue Address
                </label>
                <input
                  placeholder="e.g. Main Auditorium, Delhi Technological University, Shahbad Daulatpur, Delhi 110042"
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div
                className="flex items-center justify-end gap-3 pt-3"
                style={{ borderTop: "1px solid var(--onyx-border)" }}
              >
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="onyx-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="onyx-btn-primary"
                >
                  {actionLoading ? "Saving..." : "Save as Draft"}
                </button>
              </div>
            </form>
          </div>
          </div>,
          document.body,
        )}

      {/* Modal: Edit Draft Event (portaled to document.body so viewport blur isn't trapped by page transforms) */}
      {editModalOpen &&
        selectedEvent &&
        createPortal(
          <div
            className="onyx-modal-backdrop"
            onClick={(e) => e.target === e.currentTarget && setEditModalOpen(false)}
          >
            <div className="onyx-modal onyx-modal-panel">
            <div
              className="flex items-center justify-between pb-3.5 mb-4"
              style={{ borderBottom: "1px solid var(--onyx-border)" }}
            >
              <div>
                <span className="onyx-modal-eyebrow">DRAFT EVENT</span>
                <h2
                  className="text-base font-bold flex items-center gap-2 mt-0.5"
                  style={{ color: "var(--onyx-text-primary)" }}
                >
                  <Edit3 className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
                  Edit Draft Event
                </h2>
              </div>
              <button
                onClick={() => setEditModalOpen(false)}
                className="onyx-icon-btn"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditEvent} className="space-y-4 text-xs">
              <div>
                <label className="onyx-label mb-1.5">
                  Event Name *
                </label>
                <input
                  required
                  maxLength={160}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="onyx-input"
                />
              </div>

              <div>
                <label className="onyx-label mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="onyx-textarea"
                />
              </div>

              <div>
                <label className="onyx-label mb-1.5">
                  Mode
                </label>
                <select
                  value={editMode}
                  onChange={(e) => setEditMode(e.target.value as "offline" | "online" | "hybrid")}
                  className="onyx-input"
                  style={{ backgroundColor: "var(--onyx-bg-input)", color: "var(--onyx-text-primary)" }}
                >
                  <option value="offline" style={{ backgroundColor: "var(--onyx-bg-surface)", color: "var(--onyx-text-primary)" }}>
                    Offline (LAN / Campus)
                  </option>
                  <option value="online" style={{ backgroundColor: "var(--onyx-bg-surface)", color: "var(--onyx-text-primary)" }}>
                    Online
                  </option>
                  <option value="hybrid" style={{ backgroundColor: "var(--onyx-bg-surface)", color: "var(--onyx-text-primary)" }}>
                    Hybrid
                  </option>
                </select>
              </div>

              <div
                className="flex items-center justify-end gap-3 pt-3"
                style={{ borderTop: "1px solid var(--onyx-border)" }}
              >
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="onyx-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="onyx-btn-primary"
                >
                  {actionLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
          </div>,
          document.body,
        )}

      {/* Modal: Register for Tournament (portaled to document.body so viewport blur isn't trapped by page transforms) */}
      {registeringTournament &&
        createPortal(
          <div
            className="onyx-modal-backdrop"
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
                onClick={() => setRegisteringTournament(null)}
                className="onyx-icon-btn"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {registeringTournament.entryType === "individual" ? (
              <div className="space-y-3 text-xs" style={{ color: "var(--onyx-text-secondary)" }}>
                <p>
                  You are registering as an <strong style={{ color: "var(--onyx-text-primary)" }}>Individual Player</strong>. Your participant profile identity will be
                  automatically linked from your verified session.
                </p>
                <div
                  className="p-3 rounded-xl text-[11px]"
                  style={{
                    background: "var(--onyx-bg-elevated)",
                    border: "1px solid var(--onyx-border)",
                    color: "var(--onyx-text-secondary)",
                  }}
                >
                  <span>Entry: Individual • Game: <strong style={{ color: "var(--onyx-text-primary)" }}>{registeringTournament.game.toUpperCase()}</strong></span>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs" style={{ color: "var(--onyx-text-secondary)" }}>
                <p>
                  This is a <strong style={{ color: "var(--onyx-text-primary)" }}>Team Entry</strong> tournament. You must select a team where you are registered as captain.
                </p>

                {userTeams.filter((t) => t.isCaptain).length > 0 ? (
                  <div>
                    <label className="onyx-label mb-1.5">Select Your Team</label>
                    <select
                      value={selectedTeamId}
                      onChange={(e) => setSelectedTeamId(e.target.value)}
                      className="onyx-input"
                      style={{ backgroundColor: "var(--onyx-bg-input)", color: "var(--onyx-text-primary)" }}
                    >
                      <option value="" style={{ backgroundColor: "var(--onyx-bg-surface)", color: "var(--onyx-text-primary)" }}>
                        -- Choose team --
                      </option>
                      {userTeams
                        .filter((t) => t.isCaptain)
                        .map((t) => (
                          <option
                            key={t.id}
                            value={t.id}
                            style={{ backgroundColor: "var(--onyx-bg-surface)", color: "var(--onyx-text-primary)" }}
                          >
                            {t.name} {t.tag ? `[${t.tag}]` : ""} (Captain)
                          </option>
                        ))}
                    </select>
                  </div>
                ) : (
                  <div
                    className="p-3.5 rounded-xl flex items-start gap-2.5 text-xs"
                    style={{
                      background: "var(--onyx-warning-bg)",
                      border: "1px solid var(--onyx-warning-border)",
                      color: "var(--onyx-warning)",
                    }}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>You are not the captain of any team yet. Create a team in the Players & Teams tab first to register for this event.</span>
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
                disabled={actionLoading || (registeringTournament.entryType === "team" && !selectedTeamId)}
                className="onyx-btn-primary"
              >
                {actionLoading ? "Registering..." : "Confirm Registration"}
              </button>
            </div>
          </div>
          </div>,
          document.body,
        )}

      {/* Owner & Admin Only: Edit Prize Pool & Reward Games Modal (portaled to body for viewport centering) */}
      {prizeModalOpen &&
        canEditPrize &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-md animate-fade-in"
            onClick={() => !isSavingPrize && setPrizeModalOpen(false)}
          >
          <div
            className="relative max-w-2xl w-full max-h-[90vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl border-2"
            style={{
              background: "var(--onyx-bg-glass-strong)",
              borderColor: "var(--onyx-border-strong)",
              backdropFilter: "blur(28px) saturate(180%)",
              boxShadow: "0 24px 64px -12px rgba(0, 0, 0, 0.5), inset 0 1px 1px 0 rgba(255, 255, 255, 0.16)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="p-5 px-6 flex items-center justify-between border-b"
              style={{
                borderColor: "var(--onyx-border)",
                background: "var(--onyx-bg-elevated)",
              }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{
                    background: "rgba(198, 182, 144, 0.15)",
                    border: "1px solid rgba(198, 182, 144, 0.3)",
                  }}
                >
                  <Trophy className="w-5 h-5 text-[var(--onyx-accent-champagne)]" />
                </div>
                <div>
                  <h3 className="font-bold text-base tracking-tight" style={{ color: "var(--onyx-text-primary)" }}>
                    Edit Event Prize Pool &amp; Game Rewards
                  </h3>
                  <p className="text-xs" style={{ color: "var(--onyx-text-muted)" }}>
                    Exclusively for Owner &amp; Administrator • Configure cash purses, reward games list, and sponsor banners
                  </p>
                </div>
              </div>
              <button
                disabled={isSavingPrize}
                onClick={() => setPrizeModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--onyx-bg-surface)] text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <div className="p-6 overflow-y-auto space-y-4 max-h-[calc(90vh-140px)] onyx-tactile-scroll">
              {/* Total Purse & Tagline */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--onyx-text-secondary)" }}>
                    Total Cash Prize (Optional — leave blank for Game Rewards only)
                  </label>
                  <input
                    type="text"
                    value={editPurse}
                    onChange={(e) => setEditPurse(e.target.value)}
                    placeholder="e.g. ₹50,000 INR (or leave blank if reward is games only)"
                    className="onyx-input w-full text-xs"
                    style={{ backgroundColor: "var(--onyx-bg-input)", color: "var(--onyx-text-primary)" }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--onyx-text-secondary)" }}>
                    Purse Tagline / Description
                  </label>
                  <input
                    type="text"
                    value={editTagline}
                    onChange={(e) => setEditTagline(e.target.value)}
                    placeholder="e.g. Total Cash Purse & Certificates"
                    className="onyx-input w-full text-xs"
                    style={{ backgroundColor: "var(--onyx-bg-input)", color: "var(--onyx-text-primary)" }}
                  />
                </div>
              </div>

              {/* Prize Distribution */}
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--onyx-text-secondary)" }}>
                  Prize Distribution Breakdown
                </label>
                <input
                  type="text"
                  value={editDistribution}
                  onChange={(e) => setEditDistribution(e.target.value)}
                  placeholder="e.g. 1st Place: ₹25,000 (50%) • 2nd Place: ₹15,000 (30%) • 3rd Place: ₹10,000 (20%)"
                  className="onyx-input w-full text-xs"
                  style={{ backgroundColor: "var(--onyx-bg-input)", color: "var(--onyx-text-primary)" }}
                />
              </div>

              {/* Game Rewards Info & Image Upload Section */}
              <div
                className="p-4 rounded-xl space-y-3.5"
                style={{
                  background: "var(--onyx-bg-elevated)",
                  border: "1px solid var(--onyx-border)",
                }}
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-[var(--onyx-accent)]" />
                    <span className="font-bold text-xs" style={{ color: "var(--onyx-text-primary)" }}>
                      Bonus Game Rewards Configuration
                    </span>
                  </div>
                  <span
                    className="text-[9px] font-mono px-2 py-0.5 rounded font-bold uppercase"
                    style={{ background: "rgba(120, 170, 164, 0.15)", color: "var(--onyx-accent)" }}
                  >
                    Reward Games
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                    Game Rewards Heading
                  </label>
                  <input
                    type="text"
                    value={editGameRewardsTitle}
                    onChange={(e) => setEditGameRewardsTitle(e.target.value)}
                    placeholder="e.g. Bonus Game Key Rewards for Winners"
                    className="onyx-input w-full text-xs"
                    style={{ backgroundColor: "var(--onyx-bg-input)", color: "var(--onyx-text-primary)" }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                    Game Rewards Instructions &amp; Description
                  </label>
                  <textarea
                    value={editGameRewardsDescription}
                    onChange={(e) => setEditGameRewardsDescription(e.target.value)}
                    rows={2}
                    placeholder="e.g. As an owner reward, podium winners receive verified original game keys from the list of games shown in the image below!"
                    className="onyx-input w-full text-xs resize-none"
                    style={{ backgroundColor: "var(--onyx-bg-input)", color: "var(--onyx-text-primary)" }}
                  />
                </div>

                {/* Reward Games Image Upload Zone */}
                <div>
                  <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                    <label className="block text-xs font-semibold" style={{ color: "var(--onyx-text-secondary)" }}>
                      Reward Games List Image
                    </label>
                    {!editRewardGamesImage && (
                      <button
                        type="button"
                        onClick={() => setEditRewardGamesImage(getSampleRewardGamesImage())}
                        className="text-[10px] font-semibold flex items-center gap-1 transition-colors hover:underline"
                        style={{ color: "var(--onyx-accent)" }}
                      >
                        <Sparkles className="w-3 h-3" />
                        Use Sample Games Flyer
                      </button>
                    )}
                  </div>

                  {editRewardGamesImage ? (
                    <div className="relative rounded-xl overflow-hidden border border-[var(--onyx-border)] bg-black/40 p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={editRewardGamesImage}
                          alt="Reward Games Catalog Preview"
                          className="w-24 h-16 object-cover rounded-lg border border-white/10 shadow"
                        />
                        <div>
                          <span className="text-xs font-semibold block" style={{ color: "var(--onyx-text-primary)" }}>
                            Games List Image Attached
                          </span>
                          <span className="text-[10px]" style={{ color: "var(--onyx-text-muted)" }}>
                            Click image below to preview full size
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <label className="onyx-btn-secondary text-xs px-2.5 py-1.5 rounded-lg cursor-pointer">
                          Replace Image
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleImageUpload}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setEditRewardGamesImage(null)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="Remove Image"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-[var(--onyx-border)] hover:border-[var(--onyx-accent)] cursor-pointer transition-colors bg-[var(--onyx-bg-surface)]">
                      <UploadCloud className="w-8 h-8 text-[var(--onyx-accent)] mb-2" />
                      <span className="text-xs font-semibold" style={{ color: "var(--onyx-text-primary)" }}>
                        Click to upload Reward Games Flyer or List Image
                      </span>
                      <span className="text-[10px] mt-1 text-center" style={{ color: "var(--onyx-text-muted)" }}>
                        Upload an image showing the game titles you are giving as rewards. High resolution is preserved for clear game titles!
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Partners & Sponsors */}
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: "var(--onyx-text-secondary)" }}>
                  Partners &amp; Sponsors (comma-separated)
                </label>
                <input
                  type="text"
                  value={editPartners}
                  onChange={(e) => setEditPartners(e.target.value)}
                  placeholder="e.g. DTU Sports Council, Red Bull, Monster Energy"
                  className="onyx-input w-full text-xs"
                  style={{ backgroundColor: "var(--onyx-bg-input)", color: "var(--onyx-text-primary)" }}
                />
              </div>
            </div>

            {/* Footer Actions */}
            <div
              className="p-4 px-6 flex items-center justify-between flex-wrap gap-3 border-t"
              style={{
                borderColor: "var(--onyx-border)",
                background: "var(--onyx-bg-elevated)",
              }}
            >
              <button
                type="button"
                disabled={isSavingPrize}
                onClick={() => {
                  setEditPurse("");
                  setEditTagline("");
                  setEditDistribution("");
                  setEditGameRewardsTitle("");
                  setEditGameRewardsDescription("");
                  setEditRewardGamesImage(null);
                  setEditPartners("");
                }}
                className="text-xs px-3.5 py-2 rounded-full border border-rose-500/35 text-rose-400 hover:bg-rose-500/10 flex items-center gap-1.5 transition-colors disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear All Prizes
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isSavingPrize}
                  onClick={() => setPrizeModalOpen(false)}
                  className="onyx-btn-secondary text-xs px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingPrize}
                  onClick={handleSavePrizePool}
                  className="onyx-btn-primary text-xs px-5 py-2 flex items-center gap-2"
                >
                  {isSavingPrize ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Save Prize Pool &amp; Rewards
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
          </div>,
          document.body,
        )}

      {/* Full-Resolution Lightbox Modal for Reward Games Image */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-4xl w-full max-h-[90vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl border-2"
            style={{
              background: "var(--onyx-bg-glass-strong)",
              borderColor: "var(--onyx-border-strong)",
              backdropFilter: "blur(28px) saturate(180%)",
              boxShadow: "0 24px 64px -12px rgba(0, 0, 0, 0.5), inset 0 1px 1px 0 rgba(255, 255, 255, 0.16)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="p-4 px-6 flex items-center justify-between border-b"
              style={{
                borderColor: "var(--onyx-border)",
                background: "var(--onyx-bg-elevated)",
              }}
            >
              <div className="flex items-center gap-2.5">
                <Gamepad2 className="w-5 h-5 text-[var(--onyx-accent)]" />
                <div>
                  <h3 className="font-bold text-sm tracking-wide" style={{ color: "var(--onyx-text-primary)" }}>
                    Official Reward Games Catalog
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--onyx-text-muted)" }}>
                    Full resolution list of games awarded to tournament winners &amp; finalists
                  </p>
                </div>
              </div>
              <button
                onClick={() => setLightboxImage(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--onyx-bg-surface)] text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] transition-colors"
                aria-label="Close image modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-auto flex items-center justify-center bg-black/25 max-h-[calc(90vh-80px)]">
              <img
                src={lightboxImage}
                alt="Reward Games Catalog Full View"
                className="max-h-[75vh] w-auto max-w-full object-contain rounded-lg shadow-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
