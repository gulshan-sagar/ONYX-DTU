import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  X,
  ArrowUpRight,
  Trophy,
  Calendar,
  User,
  Users,
  Compass,
  Loader2,
  Sparkles,
  Gamepad2,
  MapPin,
  Clock,
  Layers,
  ChevronRight,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { resolveAvatarSrc } from "../profile/avatarPresets";
import { openPlayerProfile, type PublicPlayerProfile } from "../profile/playerProfileStore";

export interface SearchEvent {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  mode: string;
  venueName: string | null;
  capacity: number | null;
  startsAt: string | null;
  endsAt: string | null;
  score?: number;
}

export interface SearchTournament {
  id: string;
  eventId: string;
  name: string;
  slug: string;
  game: string;
  gameTitle?: string;
  format: string;
  entryType: string;
  status: string;
  capacity: number | null;
  minTeamSize: number | null;
  maxTeamSize: number | null;
  eventName?: string | null;
  score?: number;
}

export interface SearchPlayer {
  userId?: string;
  role?: string;
  name?: string;
  displayName: string;
  gamerTag: string | null;
  avatarUrl: string | null;
  bio: string | null;
  gamingAccounts?: Record<string, string> | null;
  score?: number;
}

export function getSearchPlayerKey(
  player: Pick<SearchPlayer, "userId" | "gamerTag" | "displayName">,
  index: number,
): string {
  if (player.userId) return `p-${player.userId}`;
  const tag = player.gamerTag ? player.gamerTag.trim().toLowerCase() : "";
  const name = player.displayName ? player.displayName.trim().toLowerCase() : "player";
  return `p-${tag || name}-${index}`;
}

export interface GlobalSearchProps {
  organisationId: string;
  apiUrl: string;
  searchOpen: boolean;
  onClose: () => void;
  onOpen: () => void;
  onSelectEvent: (eventId: string, eventSlug?: string) => void;
  onSelectTournament: (tournamentId: string, tournamentSlug?: string) => void;
  onSelectPlayer: (player: SearchPlayer) => void;
  onNavigatePage: (page: string) => void;
  dynamicNavItems: Array<{ label: string; icon: any; isLive?: boolean }>;
  isMobile?: boolean;
}

type FilterCategory = "all" | "tournaments" | "events" | "players" | "pages";

// Client-side LRU/TTL cache for instant 0ms repeat/backspace searches
interface SearchCacheEntry {
  ts: number;
  events: SearchEvent[];
  tournaments: SearchTournament[];
  players: SearchPlayer[];
}
const SEARCH_CACHE_TTL_MS = 60_000;
const SEARCH_CACHE_MAX = 60;
const searchResultCache = new Map<string, SearchCacheEntry>();

function readSearchCache(key: string): SearchCacheEntry | null {
  const entry = searchResultCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > SEARCH_CACHE_TTL_MS) {
    searchResultCache.delete(key);
    return null;
  }
  // Refresh LRU order
  searchResultCache.delete(key);
  searchResultCache.set(key, entry);
  return entry;
}

function writeSearchCache(key: string, entry: Omit<SearchCacheEntry, "ts">) {
  if (searchResultCache.size >= SEARCH_CACHE_MAX) {
    const oldest = searchResultCache.keys().next().value;
    if (oldest !== undefined) searchResultCache.delete(oldest);
  }
  searchResultCache.set(key, { ...entry, ts: Date.now() });
}

// Quick launch suggestions for games & categories
const POPULAR_SEARCH_CHIPS = [
  { label: "Valorant", icon: "🎮", query: "Valorant" },
  { label: "Tekken 7", icon: "🥊", query: "Tekken" },
  { label: "FC 26", icon: "⚽", query: "FC26" },
  { label: "CS2", icon: "🔫", query: "CS2" },
  { label: "BGMI", icon: "📱", query: "BGMI" },
  { label: "Players", icon: "👥", query: "Sagar" },
];

/**
 * Returns distinct badge colors for games
 */
function getGameBadgeStyle(gameStr: string = ""): { bg: string; color: string; border: string } {
  const g = gameStr.toLowerCase();
  if (g.includes("tekken")) {
    return { bg: "rgba(255, 38, 63, 0.16)", color: "#ff263f", border: "rgba(255, 38, 63, 0.35)" };
  }
  if (g.includes("fc") || g.includes("fifa")) {
    return { bg: "rgba(0, 255, 136, 0.14)", color: "#00ff88", border: "rgba(0, 255, 136, 0.35)" };
  }
  if (g.includes("val")) {
    return { bg: "rgba(244, 63, 94, 0.16)", color: "#f43f5e", border: "rgba(244, 63, 94, 0.35)" };
  }
  if (g.includes("cs")) {
    return { bg: "rgba(249, 115, 22, 0.16)", color: "#f97316", border: "rgba(249, 115, 22, 0.35)" };
  }
  if (g.includes("bgmi") || g.includes("pubg")) {
    return { bg: "rgba(245, 158, 11, 0.16)", color: "#f59e0b", border: "rgba(245, 158, 11, 0.35)" };
  }
  if (g.includes("mortal") || g.includes("mk")) {
    return { bg: "rgba(234, 88, 12, 0.16)", color: "#ea580c", border: "rgba(234, 88, 12, 0.35)" };
  }
  return { bg: "rgba(168, 85, 247, 0.14)", color: "#a855f7", border: "rgba(168, 85, 247, 0.35)" };
}

function formatStatus(status: string = ""): string {
  return status.replace(/_/g, " ").toUpperCase();
}

function formatFormat(format: string = ""): string {
  return format
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function GlobalSearch({
  organisationId,
  apiUrl,
  searchOpen,
  onClose,
  onOpen,
  onSelectEvent,
  onSelectTournament,
  onSelectPlayer,
  onNavigatePage,
  dynamicNavItems,
  isMobile = false,
}: GlobalSearchProps) {
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState<FilterCategory>("all");
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  // Search Results State
  const [eventsResult, setEventsResult] = useState<SearchEvent[]>([]);
  const [tournamentsResult, setTournamentsResult] = useState<SearchTournament[]>([]);
  const [playersResult, setPlayersResult] = useState<SearchPlayer[]>([]);

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<any>(null);

  // Focus input when opened
  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setHighlightedIndex(-1);
    }
  }, [searchOpen]);

  // Click outside to close (desktop)
  useEffect(() => {
    if (!searchOpen || isMobile) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [searchOpen, isMobile, onClose]);

  // Filter dynamic navigation items locally
  const filteredNav = useMemo(() => {
    if (!searchText.trim()) return dynamicNavItems;
    const q = searchText.toLowerCase();
    return dynamicNavItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [dynamicNavItems, searchText]);

  // Real-time debounced database search with instant 0ms client cache
  useEffect(() => {
    const trimmed = searchText.trim();
    if (!trimmed || !organisationId) {
      setEventsResult([]);
      setTournamentsResult([]);
      setPlayersResult([]);
      setLoading(false);
      return;
    }

    const cacheKey = `${organisationId}:${trimmed.toLowerCase()}`;
    const cached = readSearchCache(cacheKey);
    if (cached) {
      setEventsResult(cached.events);
      setTournamentsResult(cached.tournaments);
      setPlayersResult(cached.players);
      setLoading(false);
      return;
    }

    setLoading(true);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const controller = new AbortController();
    debounceTimerRef.current = setTimeout(async () => {
      try {
        const url = `${apiUrl}/api/organisations/${organisationId}/search?q=${encodeURIComponent(trimmed)}&limit=15`;
        const res = await fetch(url, { credentials: "include", signal: controller.signal });
        if (res.ok) {
          const data = await res.json();
          const evs = data.results?.events || [];
          const trs = data.results?.tournaments || [];
          const pls = data.results?.players || [];
          writeSearchCache(cacheKey, { events: evs, tournaments: trs, players: pls });
          setEventsResult(evs);
          setTournamentsResult(trs);
          setPlayersResult(pls);
        } else {
          setEventsResult([]);
          setTournamentsResult([]);
          setPlayersResult([]);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        console.warn("Global search fetch failed; clearing stale results", err);
        setEventsResult([]);
        setTournamentsResult([]);
        setPlayersResult([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 90);

    return () => {
      controller.abort();
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [searchText, organisationId, apiUrl]);

  // Compute total result counts
  const totalEvents = eventsResult.length;
  const totalTournaments = tournamentsResult.length;
  const totalPlayers = playersResult.length;
  const totalPages = searchText.trim() ? filteredNav.length : 0;
  const grandTotal = totalEvents + totalTournaments + totalPlayers + totalPages;

  // Flatten active visible items for keyboard navigation
  const visibleItems = useMemo(() => {
    const items: Array<{
      type: "tournament" | "event" | "player" | "page";
      data: any;
    }> = [];

    if (activeCategory === "all" || activeCategory === "tournaments") {
      tournamentsResult.forEach((t) => items.push({ type: "tournament", data: t }));
    }
    if (activeCategory === "all" || activeCategory === "events") {
      eventsResult.forEach((e) => items.push({ type: "event", data: e }));
    }
    if (activeCategory === "all" || activeCategory === "players") {
      playersResult.forEach((p) => items.push({ type: "player", data: p }));
    }
    if ((activeCategory === "all" || activeCategory === "pages") && searchText.trim()) {
      filteredNav.forEach((n) => items.push({ type: "page", data: n }));
    }
    return items;
  }, [activeCategory, tournamentsResult, eventsResult, playersResult, filteredNav, searchText]);

  // Keyboard navigation: ArrowUp, ArrowDown, Enter, Escape
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      onClose();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (visibleItems.length === 0) return;
      setHighlightedIndex((prev) => (prev + 1 < visibleItems.length ? prev + 1 : 0));
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (visibleItems.length === 0) return;
      setHighlightedIndex((prev) => (prev - 1 >= 0 ? prev - 1 : visibleItems.length - 1));
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      if (visibleItems.length > 0) {
        const raw = searchText.trim().toLowerCase();
        const handle = raw.startsWith("@") ? raw.slice(1) : raw;
        const exactPlayer =
          handle.length > 0
            ? playersResult.find(
                (p) => (p.gamerTag || "").toLowerCase() === handle || (p.gamerTag || "").toLowerCase() === raw,
              )
            : undefined;
        const itemToExecute =
          highlightedIndex >= 0
            ? visibleItems[highlightedIndex]
            : exactPlayer
              ? { type: "player" as const, data: exactPlayer }
              : visibleItems[0];
        if (itemToExecute) {
          executeItemAction(itemToExecute);
        }
      }
    }
  };

  const executeItemAction = (item: { type: string; data: any }) => {
    soundFX.playClick();
    onClose();
    if (item.type === "tournament") {
      onSelectTournament(item.data.id, item.data.slug);
    } else if (item.type === "event") {
      onSelectEvent(item.data.id, item.data.slug);
    } else if (item.type === "player") {
      onSelectPlayer(item.data);
    } else if (item.type === "page") {
      onNavigatePage(item.data.label);
    }
  };

  const handleChipClick = (query: string) => {
    soundFX.playClick();
    setSearchText(query);
    searchInputRef.current?.focus();
  };

  const handleClear = () => {
    setSearchText("");
    setEventsResult([]);
    setTournamentsResult([]);
    setPlayersResult([]);
    setHighlightedIndex(-1);
    searchInputRef.current?.focus();
  };

  // Render Category Filter Tabs
  const renderCategoryTabs = () => {
    if (!searchText.trim()) return null;
    return (
      <div
        className="flex items-center gap-1.5 px-3 py-2 border-b border-[var(--onyx-border)] overflow-x-auto"
        style={{ scrollbarWidth: "none" }}
      >
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
            activeCategory === "all"
              ? "bg-[var(--onyx-accent)] text-white shadow-[0_0_12px_rgba(255,38,63,0.35)]"
              : "text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
          }`}
        >
          <span>All</span>
          <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-black/25">{grandTotal}</span>
        </button>

        {totalTournaments > 0 && (
          <button
            type="button"
            onClick={() => setActiveCategory("tournaments")}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              activeCategory === "tournaments"
                ? "bg-[var(--onyx-accent)] text-white shadow-[0_0_12px_rgba(255,38,63,0.35)]"
                : "text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
            }`}
          >
            <Trophy size={11} />
            <span>Tournaments</span>
            <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-black/25">{totalTournaments}</span>
          </button>
        )}

        {totalEvents > 0 && (
          <button
            type="button"
            onClick={() => setActiveCategory("events")}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              activeCategory === "events"
                ? "bg-[var(--onyx-accent)] text-white shadow-[0_0_12px_rgba(255,38,63,0.35)]"
                : "text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
            }`}
          >
            <Calendar size={11} />
            <span>Events</span>
            <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-black/25">{totalEvents}</span>
          </button>
        )}

        {totalPlayers > 0 && (
          <button
            type="button"
            onClick={() => setActiveCategory("players")}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              activeCategory === "players"
                ? "bg-[var(--onyx-accent)] text-white shadow-[0_0_12px_rgba(255,38,63,0.35)]"
                : "text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
            }`}
          >
            <Users size={11} />
            <span>Players</span>
            <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-black/25">{totalPlayers}</span>
          </button>
        )}

        {totalPages > 0 && (
          <button
            type="button"
            onClick={() => setActiveCategory("pages")}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
              activeCategory === "pages"
                ? "bg-[var(--onyx-accent)] text-white shadow-[0_0_12px_rgba(255,38,63,0.35)]"
                : "text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
            }`}
          >
            <Compass size={11} />
            <span>Pages</span>
            <span className="text-[10px] opacity-80 px-1.5 py-0.2 rounded-full bg-black/25">{totalPages}</span>
          </button>
        )}
      </div>
    );
  };

  // Render Tournament item
  const renderTournamentCard = (item: SearchTournament, _index: number) => {
    const badgeStyle = getGameBadgeStyle(item.gameTitle || item.game);
    const isHighlighted = visibleItems[highlightedIndex]?.type === "tournament" && visibleItems[highlightedIndex]?.data === item;

    return (
      <button
        type="button"
        key={`t-${item.id}`}
        onClick={() => executeItemAction({ type: "tournament", data: item })}
        className={`onyx-search-item w-full flex items-center justify-between gap-2.5 p-2.5 px-3 rounded-xl transition-all text-left overflow-hidden ${
          isHighlighted ? "bg-[rgba(255,38,63,0.18)] text-[var(--onyx-text-primary)]" : ""
        }`}
      >
        <div className="flex items-center gap-2.5 flex-1 min-w-0 overflow-hidden">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
            style={{
              background: badgeStyle.bg,
              borderColor: badgeStyle.border,
              color: badgeStyle.color,
            }}
          >
            <Trophy size={14} />
          </div>
          <div className="min-w-0 flex-1 overflow-hidden space-y-0.5">
            <div className="text-xs font-semibold text-[var(--onyx-text-primary)] truncate">
              {item.name}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--onyx-text-muted)] overflow-hidden min-w-0">
              <span
                className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase truncate max-w-[140px] shrink-0"
                style={{
                  background: badgeStyle.bg,
                  color: badgeStyle.color,
                }}
              >
                {item.gameTitle || item.game}
              </span>
              <span className="truncate">
                {formatFormat(item.format)} · <span className="capitalize">{item.entryType}</span>
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 text-[var(--onyx-text-muted)] shrink-0 pl-1">
          <span className="text-[9px] uppercase font-bold tracking-wide text-[var(--onyx-accent)] opacity-85 hidden sm:inline whitespace-nowrap">
            {formatStatus(item.status).replace("REGISTRATION ", "")}
          </span>
          <ArrowUpRight size={13} className="shrink-0" />
        </div>
      </button>
    );
  };

  // Render Event item
  const renderEventCard = (item: SearchEvent, _index: number) => {
    const isHighlighted = visibleItems[highlightedIndex]?.type === "event" && visibleItems[highlightedIndex]?.data === item;

    return (
      <button
        type="button"
        key={`e-${item.id}`}
        onClick={() => executeItemAction({ type: "event", data: item })}
        className={`onyx-search-item w-full flex items-center justify-between gap-2.5 p-2.5 px-3 rounded-xl transition-all text-left overflow-hidden ${
          isHighlighted ? "bg-[rgba(255,38,63,0.18)] text-[var(--onyx-text-primary)]" : ""
        }`}
      >
        <div className="flex items-center gap-2.5 flex-1 min-w-0 overflow-hidden">
          <div className="w-8 h-8 rounded-lg bg-[rgba(56,189,248,0.12)] border border-[rgba(56,189,248,0.3)] text-[#38bdf8] flex items-center justify-center shrink-0">
            <Calendar size={14} />
          </div>
          <div className="min-w-0 flex-1 overflow-hidden space-y-0.5">
            <div className="text-xs font-semibold text-[var(--onyx-text-primary)] truncate">
              {item.name}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--onyx-text-muted)] overflow-hidden min-w-0">
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0 bg-[rgba(56,189,248,0.15)] text-[#38bdf8]">
                {item.mode}
              </span>
              {item.venueName && (
                <span className="flex items-center gap-1 truncate min-w-0">
                  <MapPin size={9} className="shrink-0" />
                  <span className="truncate">{item.venueName}</span>
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 text-[var(--onyx-text-muted)] shrink-0 pl-1">
          <span className="text-[9px] uppercase font-bold tracking-wide text-[var(--onyx-cyan)] opacity-85 hidden sm:inline whitespace-nowrap">
            {formatStatus(item.status)}
          </span>
          <ArrowUpRight size={13} className="shrink-0" />
        </div>
      </button>
    );
  };

  // Render Player item
  const renderPlayerCard = (item: SearchPlayer, index: number) => {
    const isHighlighted = visibleItems[highlightedIndex]?.type === "player" && visibleItems[highlightedIndex]?.data === item;
    const avatarSrc = resolveAvatarSrc(item.avatarUrl);

    return (
      <button
        type="button"
        key={getSearchPlayerKey(item, index)}
        onClick={() => executeItemAction({ type: "player", data: item })}
        className={`onyx-search-item w-full flex items-center justify-between p-2.5 px-3 rounded-xl transition-all text-left ${
          isHighlighted ? "bg-[rgba(255,38,63,0.18)] text-[var(--onyx-text-primary)]" : ""
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-[var(--onyx-border)] bg-[var(--onyx-bg-card)] flex items-center justify-center">
            {avatarSrc ? (
              <img src={avatarSrc} alt={item.displayName} className="w-full h-full object-cover" />
            ) : (
              <span className="text-xs font-bold text-[var(--onyx-text-secondary)]">
                {item.displayName?.slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--onyx-text-primary)] truncate">
                {item.displayName}
              </span>
              {item.gamerTag && (
                <span className="text-[10px] font-mono text-[var(--onyx-accent)] font-bold truncate">
                  @{item.gamerTag}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[10px] text-[var(--onyx-text-muted)] mt-0.5 truncate">
              <span className="capitalize">{item.role || "Player"}</span>
              {item.bio && (
                <>
                  <span>•</span>
                  <span className="truncate max-w-[220px]">{item.bio}</span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 text-[var(--onyx-text-muted)] shrink-0 ml-2">
          <span className="text-[10px] font-semibold text-[var(--onyx-accent)] hidden sm:inline">
            View Profile
          </span>
          <ArrowUpRight size={13} />
        </div>
      </button>
    );
  };

  // Render Page Navigation Item
  const renderPageCard = (item: { label: string; icon: any; isLive?: boolean }) => {
    const Icon = item.icon || Compass;
    const isHighlighted = visibleItems[highlightedIndex]?.type === "page" && visibleItems[highlightedIndex]?.data.label === item.label;

    return (
      <button
        type="button"
        key={`page-${item.label}`}
        onClick={() => executeItemAction({ type: "page", data: item })}
        className={`onyx-search-item w-full flex items-center justify-between p-2.5 px-3 rounded-xl transition-all text-left ${
          isHighlighted ? "bg-[rgba(255,38,63,0.18)] text-[var(--onyx-text-primary)]" : ""
        }`}
      >
        <div className="flex items-center gap-2.5 text-xs font-medium text-[var(--onyx-text-primary)]">
          <Icon size={14} className="text-[var(--onyx-accent)]" />
          <span>{item.label}</span>
          {item.isLive && (
            <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-red-500/20 text-red-400 border border-red-500/30 uppercase">
              Live
            </span>
          )}
        </div>
        <ArrowUpRight size={13} className="text-[var(--onyx-text-muted)]" />
      </button>
    );
  };

  return (
    <div className="relative flex-1 w-full md:max-w-md md:mx-3" ref={searchRef}>
      {/* Single Real Search Input Pill */}
      <div
        className={`onyx-topbar-search w-full flex items-center justify-between gap-2 transition-all ${
          searchOpen ? "border-[var(--onyx-accent)] shadow-[0_0_22px_rgba(255,38,63,0.35)]" : ""
        }`}
        onClick={() => {
          if (!searchOpen) {
            soundFX.playClick();
            onOpen();
          }
          searchInputRef.current?.focus();
        }}
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {loading ? (
            <Loader2 size={14} className="animate-spin text-[var(--onyx-accent)] shrink-0" />
          ) : (
            <Search size={14} className="text-[var(--onyx-text-muted)] shrink-0" />
          )}
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search tournaments, players, or events..."
            value={searchText}
            onFocus={() => {
              if (!searchOpen) onOpen();
            }}
            onChange={(e) => {
              setSearchText(e.target.value);
              if (!searchOpen) onOpen();
            }}
            onKeyDown={handleKeyDown}
            aria-label="Search tournaments, players, or events"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-xs placeholder:text-[var(--onyx-text-muted)]"
            style={{ color: "var(--onyx-text-primary)" }}
          />
        </div>
        {searchText ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleClear();
            }}
            className="text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] transition-colors p-0.5 bg-transparent border-0 cursor-pointer shrink-0"
            aria-label="Clear search text"
          >
            <X size={13} />
          </button>
        ) : (
          <kbd className="shrink-0 text-[10px] font-mono opacity-70">
            {searchOpen ? "ESC" : "Ctrl K"}
          </kbd>
        )}
      </div>

      {/* Anchored Search Results Dropdown (strictly matched to search box width on mobile & desktop) */}
      <div
        className={`onyx-search-dialog-panel absolute top-full mt-2 left-0 right-0 w-full max-w-full z-50 p-2.5 shadow-2xl transition-all duration-200 origin-top ${
          searchOpen ? "search-panel-open" : "search-panel-closed"
        }`}
        style={{
          left: 0,
          right: 0,
          width: "100%",
          maxWidth: "100%",
          minWidth: 0,
          boxSizing: "border-box",
          transform: searchOpen ? "translateY(0) scale(1)" : "translateY(-8px) scale(0.98)",
        }}
        aria-hidden={!searchOpen}
      >

        {/* Category Tabs */}
        {renderCategoryTabs()}

        {/* Search Results Area */}
        <div className="onyx-search-results mt-2 space-y-3 max-h-80 overflow-y-auto overflow-x-hidden onyx-tactile-scroll pr-1">
          {/* 1. Empty query state: Popular Tags + Workspace navigation */}
          {!searchText.trim() && (
            <div className="space-y-3 py-1">
              <div>
                <div className="flex items-center gap-1.5 px-2 text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider mb-1.5">
                  <Sparkles size={11} className="text-[var(--onyx-accent)]" />
                  <span>Popular Games & Queries</span>
                </div>
                <div className="flex flex-wrap gap-1.5 px-2">
                  {POPULAR_SEARCH_CHIPS.map((chip) => (
                    <button
                      type="button"
                      key={chip.label}
                      onClick={() => handleChipClick(chip.query)}
                      className="px-2.5 py-1 rounded-lg text-xs border border-[var(--onyx-border)] bg-[var(--onyx-bg-card)] hover:border-[var(--onyx-accent)] hover:bg-[var(--onyx-bg-hover)] text-[var(--onyx-text-primary)] transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <span>{chip.icon}</span>
                      <span>{chip.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 px-2 text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider mb-1">
                  <Compass size={11} className="text-[var(--onyx-text-muted)]" />
                  <span>Quick Navigation</span>
                </div>
                <div className="space-y-0.5">
                  {dynamicNavItems.slice(0, 6).map((item) => renderPageCard(item))}
                </div>
              </div>
            </div>
          )}

          {/* 2. Loading state */}
          {searchText.trim() && loading && (
            <div className="p-4 text-center">
              <div className="flex items-center justify-center gap-2 text-xs text-[var(--onyx-text-muted)]">
                <Loader2 size={14} className="animate-spin text-[var(--onyx-accent)]" />
                <span>Searching ONYX tournaments, events & players...</span>
              </div>
            </div>
          )}

          {/* 3. Search Results grouped by category */}
          {searchText.trim() && (
            <>
              {/* Tournaments Group */}
              {(activeCategory === "all" || activeCategory === "tournaments") && totalTournaments > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider mb-1">
                    <span className="flex items-center gap-1.5">
                      <Trophy size={11} className="text-[var(--onyx-accent)]" />
                      <span>Tournaments ({totalTournaments})</span>
                    </span>
                    <span className="text-[9px] lowercase font-normal opacity-70">
                      matches game, name & bracket
                    </span>
                  </div>
                  <div className="space-y-1">
                    {tournamentsResult.map((t, idx) => renderTournamentCard(t, idx))}
                  </div>
                </div>
              )}

              {/* Events Group */}
              {(activeCategory === "all" || activeCategory === "events") && totalEvents > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider mb-1">
                    <span className="flex items-center gap-1.5">
                      <Calendar size={11} className="text-[var(--onyx-cyan)]" />
                      <span>Events ({totalEvents})</span>
                    </span>
                    <span className="text-[9px] lowercase font-normal opacity-70">
                      matches venue, title & schedule
                    </span>
                  </div>
                  <div className="space-y-1">
                    {eventsResult.map((e, idx) => renderEventCard(e, idx))}
                  </div>
                </div>
              )}

              {/* Players Group */}
              {(activeCategory === "all" || activeCategory === "players") && totalPlayers > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider mb-1">
                    <span className="flex items-center gap-1.5">
                      <Users size={11} className="text-[var(--onyx-emerald)]" />
                      <span>Players ({totalPlayers})</span>
                    </span>
                    <span className="text-[9px] lowercase font-normal opacity-70">
                      matches name, tag & username
                    </span>
                  </div>
                  <div className="space-y-1">
                    {playersResult.map((p, idx) => renderPlayerCard(p, idx))}
                  </div>
                </div>
              )}

              {/* Workspace Pages Group */}
              {(activeCategory === "all" || activeCategory === "pages") && totalPages > 0 && (
                <div>
                  <div className="flex items-center justify-between px-2 text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider mb-1">
                    <span className="flex items-center gap-1.5">
                      <Compass size={11} className="text-[var(--onyx-accent)]" />
                      <span>Pages & Modules ({totalPages})</span>
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {filteredNav.map((item) => renderPageCard(item))}
                  </div>
                </div>
              )}

              {/* Empty State when no results found */}
              {!loading && grandTotal === 0 && (
                <div className="p-6 text-center">
                  <div className="w-10 h-10 mx-auto rounded-full bg-[var(--onyx-bg-card)] border border-[var(--onyx-border)] flex items-center justify-center text-[var(--onyx-text-muted)] mb-2.5">
                    <Search size={18} />
                  </div>
                  <p className="text-xs font-semibold text-[var(--onyx-text-primary)]">
                    No results found for "{searchText}"
                  </p>
                  <p className="text-[11px] text-[var(--onyx-text-muted)] mt-1 max-w-xs mx-auto leading-relaxed">
                    Try searching for games like <strong>Valorant</strong>, <strong>BGMI</strong>, <strong>CS2</strong>, <strong>Tekken</strong>, <strong>FC26</strong>, or player tags.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5 justify-center">
                    {POPULAR_SEARCH_CHIPS.slice(0, 4).map((chip) => (
                      <button
                        type="button"
                        key={chip.label}
                        onClick={() => handleChipClick(chip.query)}
                        className="px-2 py-0.5 rounded text-[10px] border border-[var(--onyx-border)] bg-[var(--onyx-bg-input)] hover:border-[var(--onyx-accent)] text-[var(--onyx-text-secondary)] transition-all cursor-pointer"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer shortcuts hint */}
        <div className="mt-2 pt-2 border-t border-[var(--onyx-border)] flex items-center justify-between px-2 text-[10px] text-[var(--onyx-text-muted)]">
          <div className="flex items-center gap-2">
            <span>
              <kbd className="font-mono bg-[var(--onyx-bg-card)] border border-[var(--onyx-border)] px-1 rounded">↑</kbd>
              <kbd className="font-mono bg-[var(--onyx-bg-card)] border border-[var(--onyx-border)] px-1 rounded ml-0.5">↓</kbd> Navigate
            </span>
            <span>
              <kbd className="font-mono bg-[var(--onyx-bg-card)] border border-[var(--onyx-border)] px-1.5 rounded">↵</kbd> Select
            </span>
          </div>
          <span className="text-[9px] opacity-75">ONYX Real-Time Search</span>
        </div>
      </div>
    </div>
  );
}
