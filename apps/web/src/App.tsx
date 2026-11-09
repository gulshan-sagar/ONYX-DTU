import { useEffect, useMemo, useState, useRef } from "react";
import type { ReactNode, ElementType } from "react";
import { authClient } from "./auth/auth-client";
import { AuthPage } from "./auth/AuthPage";
import { TournamentsView } from "./tournaments/TournamentsView";
import { MatchesView } from "./matches/MatchesView";
import { EventsView } from "./events/EventsView";
import { OfflineOperationsView } from "./operations/OfflineOperationsView";
import { TeamsView } from "./teams/TeamsView";
import { AnnouncementsBanner } from "./announcements/AnnouncementsBanner";
import { AnalyticsView } from "./analytics/AnalyticsView";
import { SettingsView } from "./settings/SettingsView";
import { LeaderboardView } from "./leaderboard/LeaderboardView";
import { OBSOverlayView } from "./overlay/OBSOverlayView";
import { ScreenshotAnalyzerView } from "./analyzer/ScreenshotAnalyzerView";
import { BroadcastStudioView } from "./broadcast/BroadcastStudioView";
import { GameCalculatorsView } from "./calculators/GameCalculatorsView";
import { ContactModal } from "./contact/ContactModal";
import { NotFoundView } from "./components/NotFoundView";
import { ThemeSelectorModal } from "./theme/ThemeSelectorModal";
import { useTheme } from "./theme/ThemeContext";
import { soundFX } from "./audio/soundFX";
import { NotificationDrawer } from "./notifications/NotificationDrawer";
import { getNotifications, OnyxNotification } from "./notifications/notificationsStore";
import { CampusLiveTicker } from "./components/CampusLiveTicker";
import { PRESET_AVATARS, resolveAvatarSrc, compressUserImage } from "./profile/avatarPresets";
import { PlayerProfileModal } from "./profile/PlayerProfileModal";
import { type PublicPlayerProfile } from "./profile/playerProfileStore";
import { useAppearance } from "./design-system/AppearanceContext";
import { DesignPlayground } from "./design-system/DesignPlayground";
import { OnyxLogo } from "./components/OnyxLogo";
import { SpatialHeroEmblem } from "./components/SpatialHeroEmblem";
import { AccessDeniedView } from "./components/AccessDeniedView";
import {
  canCreateEvents,
  canAccessBroadcast,
  canManageStaff,
  canAccessGamingStations,
  canAccessAnalytics,
  canAccessCalculators,
  isParticipantOnly,
  getRoleBadgeLabel,
  normalizeRole,
} from "./auth/permissions";
import {
  Activity, ArrowLeft, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown,
  CircleHelp, Command, Gamepad2, LayoutDashboard, LogOut, Menu, Search,
  Settings2, ShieldCheck, Swords, Trophy, Users, Zap, X, UserRound,
  SlidersHorizontal, LoaderCircle, Award, Radio, Scan, Phone, Mail,
  AlertCircle, Sparkles, ExternalLink, Palette, Volume2, VolumeX, Calculator,
  MessageSquare, Upload, Camera, Trash2, Sun, Moon, Laptop, ChevronRight,
  TrendingUp, Clock
} from "lucide-react";

type Health = "checking" | "online" | "offline";
type PageKey =
  | "Overview"
  | "Broadcast Studio"
  | "Events"
  | "Tournaments"
  | "Leaderboard"
  | "AI Match Analyzer"
  | "Players"
  | "Matches"
  | "Gaming stations"
  | "Calculators"
  | "Team & permissions"
  | "Analytics"
  | "Settings"
  | "Playground";

type Profile = { displayName: string; gamerTag: string | null; bio: string | null; avatarUrl: string | null; gamingAccounts?: Record<string, string> };
type MeResponse = { user: { id: string; name: string; email: string; emailVerified: boolean }; profile: Profile | null; memberships: Array<{ id: string; organisationId: string; role: string; organisationName: string; organisationSlug: string }> };

/* Section 7.1 Recommended navigation groups */
const workspaceNav = [
  { label: "Overview" as const, icon: LayoutDashboard },
  { label: "Broadcast Studio" as const, icon: Radio, isLive: true },
];

const competitionsNav = [
  { label: "Events" as const, icon: CalendarDays },
  { label: "Tournaments" as const, icon: Trophy },
  { label: "Matches" as const, icon: Swords },
  { label: "Leaderboard" as const, icon: Award },
  { label: "AI Match Analyzer" as const, icon: Scan },
];

const communityNav = [
  { label: "Players" as const, icon: Users },
  { label: "Team & permissions" as const, icon: ShieldCheck },
];

const operationsNav = [
  { label: "Gaming stations" as const, icon: Gamepad2 },
  { label: "Calculators" as const, icon: Calculator },
  { label: "Analytics" as const, icon: Activity },
];

const preferencesNav = [
  { label: "Settings" as const, icon: Settings2 },
];

const ALL_NAV_ITEMS = [
  ...workspaceNav,
  ...competitionsNav,
  ...communityNav,
  ...operationsNav,
  ...preferencesNav,
];

const HASH_MAP: Record<string, PageKey> = {
  "#overview": "Overview",
  "#broadcast": "Broadcast Studio",
  "#broadcast-studio": "Broadcast Studio",
  "#events": "Events",
  "#tournaments": "Tournaments",
  "#leaderboard": "Leaderboard",
  "#analyzer": "AI Match Analyzer",
  "#ai-match-analyzer": "AI Match Analyzer",
  "#players": "Players",
  "#matches": "Matches",
  "#stations": "Gaming stations",
  "#gaming-stations": "Gaming stations",
  "#calculators": "Calculators",
  "#game-calculators": "Calculators",
  "#team": "Team & permissions",
  "#team-&-permissions": "Team & permissions",
  "#analytics": "Analytics",
  "#settings": "Settings",
  "#playground": "Playground",
};

const PAGE_TO_HASH: Record<PageKey, string> = {
  Overview: "#overview",
  "Broadcast Studio": "#broadcast",
  Events: "#events",
  Tournaments: "#tournaments",
  Leaderboard: "#leaderboard",
  "AI Match Analyzer": "#analyzer",
  Players: "#players",
  Matches: "#matches",
  "Gaming stations": "#stations",
  Calculators: "#calculators",
  "Team & permissions": "#team",
  Analytics: "#analytics",
  Settings: "#settings",
  Playground: "#playground",
};

const PAGE_TITLES: Record<PageKey, string> = {
  Overview: "ONYX DTU | Esports Operations Platform",
  "Broadcast Studio": "ONYX DTU | Live Broadcast Studio & OBS Overlays",
  Events: "ONYX DTU | Esports Events & Tournaments",
  Tournaments: "ONYX DTU | Brackets & Tournament Engine",
  Leaderboard: "ONYX DTU | Campus Power Rankings & Elo",
  "AI Match Analyzer": "ONYX DTU | AI Game Screenshot Analyzer",
  Players: "ONYX DTU | Player Directory & Rosters",
  Matches: "ONYX DTU | Live Match Operations & Scoring",
  "Gaming stations": "ONYX DTU | Gaming Station Arena",
  Calculators: "ONYX DTU | Game Rules & Tournament Calculators",
  "Team & permissions": "ONYX DTU | Organization Roles & Team",
  Analytics: "ONYX DTU | Performance Analytics & Reports",
  Settings: "ONYX DTU | Workspace Settings & Integrations",
  Playground: "ONYX DTU | Design System Playground",
};

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:8787";

function App() {
  const [health, setHealth] = useState<Health>("checking");
  const [databaseHealth, setDatabaseHealth] = useState<Health>("checking");
  const [googleEnabled, setGoogleEnabled] = useState(false);

  const getInitialPage = (): PageKey => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash.toLowerCase();
      if (HASH_MAP[hash]) return HASH_MAP[hash];
      const saved = localStorage.getItem("onyx_active_page") as PageKey;
      if (saved && Object.values(HASH_MAP).includes(saved)) return saved;
    }
    return "Overview";
  };

  const [page, setPage] = useState<PageKey>(getInitialPage);
  const [historyStack, setHistoryStack] = useState<PageKey[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("onyx_sidebar_hidden") === "true";
    }
    return false;
  });
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsList, setNotificationsList] = useState<OnyxNotification[]>(() => getNotifications());

  const toggleSidebar = () => {
    soundFX.playClick();
    if (typeof window !== "undefined" && window.innerWidth <= 700) {
      setMobileNavOpen((prev) => !prev);
    } else {
      setSidebarHidden((prev) => {
        const next = !prev;
        localStorage.setItem("onyx_sidebar_hidden", String(next));
        return next;
      });
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "\\" || e.key === "b" || e.key === "B")) {
        const activeTag = document.activeElement?.tagName.toLowerCase();
        if (activeTag === "input" || activeTag === "textarea") return;
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const { appearance, setAppearance } = useAppearance();

  useEffect(() => {
    const handleNotifUpdate = (e: Event) => {
      const custom = e as CustomEvent<OnyxNotification[]>;
      if (custom.detail) setNotificationsList(custom.detail);
      else setNotificationsList(getNotifications());
    };
    window.addEventListener("onyx_notifications_updated", handleNotifUpdate);
    return () => window.removeEventListener("onyx_notifications_updated", handleNotifUpdate);
  }, []);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const searchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const orgMenuRef = useRef<HTMLDivElement>(null);

  const [modal, setModal] = useState<"profile" | "event" | "help" | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [profileName, setProfileName] = useState("");
  const [gamerTag, setGamerTag] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" | "info" } | null>(null);
  const [matchNav, setMatchNav] = useState<{ tId?: string; mId?: string } | null>(null);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [publicProfileTarget, setPublicProfileTarget] = useState<PublicPlayerProfile | null>(null);
  const [sfxMuted, setSfxMuted] = useState(() => soundFX.isMuted());
  const { config } = useTheme();
  const { data: authSession, isPending: sessionPending } = authClient.useSession();
  const isPreviewMode = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview") === "true";
  const searchParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const roleQueryParam = searchParams?.get("role");
  const [roleOverride, setRoleOverride] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return roleQueryParam || sessionStorage.getItem("onyx_role_override") || null;
    }
    return null;
  });

  // Global click-outside listener to automatically close popovers and dialogue menus (Fix 3)
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (searchOpen) {
        const inDesktop = searchRef.current && searchRef.current.contains(target);
        const inMobile = mobileSearchRef.current && mobileSearchRef.current.contains(target);
        if (!inDesktop && !inMobile) {
          setSearchOpen(false);
          setSearchText("");
        }
      }
      if (profileMenuOpen && profileRef.current && !profileRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
      if (notificationsOpen && notificationsRef.current && !notificationsRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (orgMenuOpen && orgMenuRef.current && !orgMenuRef.current.contains(target)) {
        setOrgMenuOpen(false);
      }
    };

    const handleEscKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setProfileMenuOpen(false);
        setNotificationsOpen(false);
        setOrgMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    window.addEventListener("keydown", handleEscKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      window.removeEventListener("keydown", handleEscKey);
    };
  }, [searchOpen, profileMenuOpen, notificationsOpen, orgMenuOpen]);

  const handleRoleOverrideChange = (nextRole: string | null) => {
    setRoleOverride(nextRole);
    if (nextRole) {
      sessionStorage.setItem("onyx_role_override", nextRole);
    } else {
      sessionStorage.removeItem("onyx_role_override");
    }
  };

  const effectiveRole = roleOverride || me?.memberships?.[0]?.role || (isPreviewMode ? "Esports Administrator" : "participant");
  const currentRole = getRoleBadgeLabel(effectiveRole);
  const currentUserName = me?.profile?.displayName || authSession?.user?.name || authSession?.user?.email || (isPreviewMode ? "Gulshan Sagar" : "Player");
  const userInitials = currentUserName.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]?.toUpperCase()).join("") || "GS";
  const currentAvatarSrc = resolveAvatarSrc(avatarUrl ?? me?.profile?.avatarUrl);
  const currentOrg = me?.memberships?.[0]?.organisationName || "ONYX-DTU";
  const currentOrgId = me?.memberships?.[0]?.organisationId || "483ccec2-efca-442f-a534-4f0bed1587b9";

  // Keyboard shortcut: Cmd/Ctrl + K for search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Sync page title, hash, and localStorage
  useEffect(() => {
    document.title = PAGE_TITLES[page] || "ONYX DTU | Esports Platform";
    window.location.hash = PAGE_TO_HASH[page] || "#overview";
    localStorage.setItem("onyx_active_page", page);
  }, [page]);

  // Handle browser Back / Forward hash changes
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.toLowerCase();
      if (HASH_MAP[hash] && HASH_MAP[hash] !== page) {
        setPage(HASH_MAP[hash]);
      }
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [page]);

  // Listen for global Player Profile modal requests from anywhere on platform
  useEffect(() => {
    const handleOpenProfile = (e: Event) => {
      const customEvent = e as CustomEvent<PublicPlayerProfile>;
      if (customEvent.detail) {
        soundFX.playClick();
        setPublicProfileTarget(customEvent.detail);
      }
    };
    const handleProfileUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{ avatarUrl?: string | null; displayName?: string; gamerTag?: string }>;
      if (customEvent.detail) {
        if (customEvent.detail.avatarUrl !== undefined) {
          setAvatarUrl(customEvent.detail.avatarUrl);
        }
      }
    };
    window.addEventListener("onyx_open_player_profile", handleOpenProfile);
    window.addEventListener("onyx_profile_updated", handleProfileUpdated);
    return () => {
      window.removeEventListener("onyx_open_player_profile", handleOpenProfile);
      window.removeEventListener("onyx_profile_updated", handleProfileUpdated);
    };
  }, []);

  useEffect(() => {
    fetch(`${apiUrl}/api/config/auth`).then(r => r.json()).then((c: { googleEnabled?: boolean }) => setGoogleEnabled(Boolean(c.googleEnabled))).catch(() => setGoogleEnabled(false));
    fetch(`${apiUrl}/health`).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(() => setHealth("online")).catch(() => setHealth("offline"));
    fetch(`${apiUrl}/health/db`).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(() => setDatabaseHealth("online")).catch(() => setDatabaseHealth("offline"));
  }, []);

  useEffect(() => {
    if (!authSession) { setMe(null); return; }
    fetch(`${apiUrl}/api/me`, { credentials: "include" })
      .then(async r => { if (!r.ok) throw new Error("Could not load account details."); return r.json() as Promise<MeResponse>; })
      .then(data => {
        setMe(data);
        setProfileName(data.profile?.displayName ?? data.user.name);
        setGamerTag(data.profile?.gamerTag ?? "");
        setBio(data.profile?.bio ?? "");
        setAvatarUrl(data.profile?.avatarUrl ?? null);
        if (data.profile?.avatarUrl) localStorage.setItem("onyx_current_avatar", data.profile.avatarUrl);
      })
      .catch(() => setToast({ text: "Session active, but account details could not be loaded.", type: "error" }));
  }, [authSession?.user.id]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const dynamicWorkspaceNav = useMemo(() => {
    const items: Array<{ label: PageKey; icon: ElementType; isLive?: boolean }> = [
      { label: "Overview", icon: LayoutDashboard },
    ];
    if (canAccessBroadcast(effectiveRole)) {
      items.push({ label: "Broadcast Studio", icon: Radio, isLive: true });
    }
    return items;
  }, [effectiveRole]);

  const dynamicCompetitionsNav = useMemo<Array<{ label: PageKey; icon: ElementType }>>(() => [
    { label: "Events", icon: CalendarDays },
    { label: "Tournaments", icon: Trophy },
    { label: "Matches", icon: Swords },
    { label: "Leaderboard", icon: Award },
    { label: "AI Match Analyzer", icon: Scan },
  ], []);

  const dynamicCommunityNav = useMemo(() => {
    const items: Array<{ label: PageKey; icon: ElementType }> = [
      { label: "Players", icon: Users },
    ];
    if (canManageStaff(effectiveRole)) {
      items.push({ label: "Team & permissions", icon: ShieldCheck });
    }
    return items;
  }, [effectiveRole]);

  const dynamicOperationsNav = useMemo(() => {
    const items: Array<{ label: PageKey; icon: ElementType }> = [];
    if (canAccessGamingStations(effectiveRole)) {
      items.push({ label: "Gaming stations", icon: Gamepad2 });
    }
    if (canAccessCalculators(effectiveRole)) {
      items.push({ label: "Calculators", icon: Calculator });
    }
    if (canAccessAnalytics(effectiveRole)) {
      items.push({ label: "Analytics", icon: Activity });
    }
    return items;
  }, [effectiveRole]);

  const dynamicPreferencesNav = useMemo<Array<{ label: PageKey; icon: ElementType }>>(() => [
    { label: "Settings", icon: Settings2 },
  ], []);

  const dynamicNavItems = useMemo(() => [
    ...dynamicWorkspaceNav,
    ...dynamicCompetitionsNav,
    ...dynamicCommunityNav,
    ...dynamicOperationsNav,
    ...dynamicPreferencesNav,
  ], [dynamicWorkspaceNav, dynamicCompetitionsNav, dynamicCommunityNav, dynamicOperationsNav, dynamicPreferencesNav]);

  const filteredNav = useMemo(
    () => dynamicNavItems.filter((item) => item.label.toLowerCase().includes(searchText.toLowerCase())),
    [dynamicNavItems, searchText],
  );

  const isAccessRestricted = Boolean(
    (page === "Broadcast Studio" && !canAccessBroadcast(effectiveRole)) ||
    (page === "Team & permissions" && !canManageStaff(effectiveRole)) ||
    (page === "Gaming stations" && !canAccessGamingStations(effectiveRole)) ||
    (page === "Calculators" && !canAccessCalculators(effectiveRole)) ||
    (page === "Analytics" && !canAccessAnalytics(effectiveRole))
  );

  if (typeof window !== "undefined" && window.location.search.includes("overlay=true")) {
    const params = new URLSearchParams(window.location.search);
    return (
      <OBSOverlayView
        organisationId={params.get("orgId") || currentOrgId}
        apiUrl={apiUrl}
        initialTournamentId={params.get("tId") || undefined}
        initialMatchId={params.get("mId") || undefined}
      />
    );
  }

  if (sessionPending && !isPreviewMode) return <main className="auth-loading"><div className="brand-mark"><img src="/onyx-mark.svg" alt="ONYX" /></div><p>Loading your secure workspace...</p></main>;
  if (!authSession && !isPreviewMode) return <AuthPage googleEnabled={googleEnabled} />;

  function navigate(next: PageKey, isBack = false) {
    soundFX.playClick();
    if (next !== page && !isBack) {
      setHistoryStack(prev => [...prev, page]);
    }
    setPage(next);
    setMobileNavOpen(false);
    setSearchOpen(false);
    setSearchText("");
    setProfileMenuOpen(false);
    setOrgMenuOpen(false);
    setNotificationsOpen(false);
  }

  function handleGoBack() {
    soundFX.playClick();
    if (historyStack.length > 0) {
      const prev = historyStack[historyStack.length - 1];
      setHistoryStack(s => s.slice(0, -1));
      navigate(prev, true);
    } else {
      navigate("Overview", true);
    }
  }

  async function saveProfile() {
    setSavingProfile(true);
    setProfileMessage("");
    try {
      const response = await fetch(`${apiUrl}/api/me/profile`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: profileName, gamerTag: gamerTag || null, bio: bio || null, avatarUrl }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save profile.");
      setMe(current => current ? { ...current, profile: result.profile } : current);
      localStorage.setItem("onyx_current_avatar", avatarUrl || "");
      window.dispatchEvent(new CustomEvent("onyx_profile_updated", { detail: result.profile }));
      window.dispatchEvent(new CustomEvent("onyx_leaderboard_updated"));
      setProfileMessage("Profile saved successfully.");
      setToast({ text: "Your player profile has been updated.", type: "success" });
    } catch (error) {
      setProfileMessage(error instanceof Error ? error.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function signOut() {
    await authClient.signOut();
    setProfileMenuOpen(false);
  }

  const renderNav = (items: ReadonlyArray<{ label: PageKey; icon: ElementType; isLive?: boolean }>) => items.map(({ label, icon: Icon, isLive }) => (
    <button
      key={label}
      type="button"
      className={`onyx-nav-item ${page === label ? "active" : ""}`}
      onClick={() => navigate(label)}
    >
      <Icon size={16} strokeWidth={1.8}/>
      <span>{label}</span>
      {isLive && (
        <span className="onyx-nav-live-pill">
          <span className="onyx-nav-live-dot" /> LIVE
        </span>
      )}
    </button>
  ));

  return (
    <div className="onyx-shell">
      {/* Dynamic Theme Canvas Layer: Blends Game Artwork with Theme Tints & Top-to-Bottom Fade */}
      <div className="onyx-bg-canvas-layer" aria-hidden="true" />
      {mobileNavOpen && <button className="onyx-mobile-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      
      {/* SIDEBAR SLOT (Smooth Living Flow Width Spacer) */}
      <div className={`onyx-sidebar-slot ${sidebarHidden ? "slot-hidden" : ""}`}>
        {/* FLOATING FROSTED GLASS SIDEBAR */}
        <aside className={`onyx-sidebar ${sidebarHidden ? "sidebar-hidden" : ""} ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="onyx-brand" onClick={() => navigate("Overview")} role="button" tabIndex={0} title="Return to Overview">
          <OnyxLogo size="md" showText={true} />
        </div>

        <div className="org-switch-wrap" ref={orgMenuRef}>
          <button type="button" className="onyx-org-switcher" onClick={() => setOrgMenuOpen(v => !v)} aria-expanded={orgMenuOpen}>
            <div className="onyx-org-avatar">OD</div>
            <div className="onyx-org-copy">
              <strong>{currentOrg}</strong>
              <small>DTU Esports Workspace</small>
            </div>
            <ChevronDown size={14} className="text-[var(--onyx-text-muted)]"/>
          </button>
          {orgMenuOpen && (
            <div className="onyx-floating-menu org-popover">
              <strong className="text-xs font-semibold text-[var(--onyx-text-primary)]">Organisation Workspace</strong>
              <p className="text-xs text-[var(--onyx-text-secondary)] mt-1 mb-2">
                {me?.memberships?.length ? `${me.memberships.length} organisation membership(s)` : "Your account is not assigned to an organisation yet."}
              </p>
              {canManageStaff(effectiveRole) && (
                <button type="button" className="onyx-btn-ghost w-full justify-between text-xs" onClick={() => navigate("Team & permissions")}>
                  View team & permissions <ArrowUpRight size={13}/>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Section 7.1 Navigation Groups */}
        <div className="onyx-nav-label">WORKSPACE</div>
        <nav>{renderNav(dynamicWorkspaceNav)}</nav>

        <div className="onyx-nav-label onyx-nav-label-spaced">COMPETITIONS</div>
        <nav>{renderNav(dynamicCompetitionsNav)}</nav>

        <div className="onyx-nav-label onyx-nav-label-spaced">COMMUNITY</div>
        <nav>{renderNav(dynamicCommunityNav)}</nav>

        {dynamicOperationsNav.length > 0 && (
          <>
            <div className="onyx-nav-label onyx-nav-label-spaced">OPERATIONS</div>
            <nav>{renderNav(dynamicOperationsNav)}</nav>
          </>
        )}

        <div className="onyx-nav-label onyx-nav-label-spaced">PREFERENCES</div>
        <nav>{renderNav(dynamicPreferencesNav)}</nav>

        <div className="onyx-sidebar-bottom">
          <button className="onyx-help-card" type="button" onClick={() => setModal("help")} title="DTU Esports Help Desk">
            <CircleHelp size={16}/>
            <div>
              <strong>Need assistance?</strong>
              <small>DTU Help Desk & Directorate</small>
            </div>
            <ArrowUpRight size={13} className="text-[var(--onyx-text-tertiary)]"/>
          </button>
          <div className="onyx-user-row">
            <button type="button" className="onyx-user-profile-trigger" onClick={() => setModal("profile")} aria-label="Open player profile">
              <div className="onyx-user-avatar">
                {currentAvatarSrc ? <img src={currentAvatarSrc} alt="" /> : userInitials}
              </div>
              <div className="onyx-user-copy">
                <strong>{currentUserName}</strong>
                <small>{currentRole}</small>
              </div>
            </button>
            <button className="onyx-user-logout" aria-label="Sign out" title="Sign out" onClick={signOut}>
              <LogOut size={15}/>
            </button>
          </div>
        </div>
      </aside>
      </div>

      {/* MAIN VIEW AREA */}
      <main className="onyx-main-area">
        {/* TOPBAR */}
        <header className="onyx-topbar">
          <div className="flex items-center">
            <button
              type="button"
              className={`onyx-sidebar-toggle-btn ${sidebarHidden ? "is-hidden" : ""}`}
              onClick={toggleSidebar}
              title={sidebarHidden ? "Show sidebar (Ctrl+\\)" : "Hide sidebar (Ctrl+\\)"}
              aria-label={sidebarHidden ? "Show sidebar" : "Hide sidebar"}
            >
              <Menu size={18}/>
            </button>
            <button type="button" className="onyx-back-btn" onClick={handleGoBack} title="Go back to previous page" aria-label="Go back">
              <ArrowLeft size={13} />
              <span>Back</span>
            </button>
            <div className="onyx-breadcrumbs">
              <span className="onyx-crumb-root" onClick={() => navigate("Overview")} role="button" tabIndex={0}>Workspace</span>
              <span>/</span>
              <strong>{page}</strong>
            </div>
          </div>

          {/* Centered Quick Search Pill with Anchored Dropdown (Fix 2 & Fix 3) */}
          <div className="relative flex-1 max-w-md mx-3 hidden md:block" ref={searchRef}>
            <div
              className={`onyx-topbar-search w-full flex items-center justify-between cursor-pointer transition-all ${
                searchOpen ? "border-[var(--onyx-accent)] shadow-[0_0_22px_rgba(255,38,63,0.35)]" : ""
              }`}
              onClick={() => {
                soundFX.playClick();
                setSearchOpen((v) => !v);
              }}
              role="button"
              tabIndex={0}
            >
              <div className="flex items-center gap-2 truncate">
                <Search size={14} className="text-[var(--onyx-text-muted)] shrink-0" />
                <span className="text-[var(--onyx-text-muted)] truncate">Search tournaments, players, or events...</span>
              </div>
              <kbd className="shrink-0">Ctrl K</kbd>
            </div>

            {/* Desktop Anchored Search Dropdown Menu with Opening/Closing Animations */}
            {searchOpen && (
              <div
                className="absolute top-full mt-2.5 left-0 w-full min-w-[380px] max-w-[480px] z-50 rounded-2xl p-3 shadow-2xl animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-200"
                style={{
                  background: "var(--onyx-bg-glass-strong)",
                  backdropFilter: "blur(20px) saturate(180%)",
                  WebkitBackdropFilter: "blur(20px) saturate(180%)",
                  border: "1.5px solid var(--onyx-border-strong)",
                  boxShadow: "0 20px 50px -10px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.12)",
                }}
              >
                <div className="onyx-search-field flex items-center gap-2 p-2 px-3 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-input)]">
                  <Search size={14} className="text-[var(--onyx-text-muted)] shrink-0" />
                  <input
                    autoFocus
                    placeholder="Jump to page or module... (Ctrl+K)"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    className="flex-1 bg-transparent border-0 outline-none text-xs"
                    style={{ color: "var(--onyx-text-primary)" }}
                  />
                  {searchText && (
                    <button
                      type="button"
                      onClick={() => setSearchText("")}
                      className="text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] transition-colors"
                      aria-label="Clear search text"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="onyx-search-results mt-2 space-y-1 max-h-64 overflow-y-auto onyx-tactile-scroll">
                  {filteredNav.map((item) => (
                    <button
                      type="button"
                      key={item.label}
                      onClick={() => navigate(item.label)}
                      className="w-full flex items-center justify-between p-2.5 px-3 rounded-xl text-xs font-medium transition-all hover:bg-[var(--onyx-bg-elevated)] hover:translate-x-1"
                      style={{ color: "var(--onyx-text-primary)" }}
                    >
                      <span>{item.label}</span>
                      <ArrowUpRight size={13} className="text-[var(--onyx-text-muted)]" />
                    </button>
                  ))}
                  {filteredNav.length === 0 && (
                    <p className="text-xs text-[var(--onyx-text-muted)] p-3 text-center">No matching pages.</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="onyx-topbar-actions">
            {/* Global API Connection Status */}
            <div className={`onyx-api-status ${health}`}>
              <span className="onyx-status-dot"/>
              <span className="hidden md:inline">
                {health === "checking" ? "Connecting" : health === "online" ? "API connected" : "API offline"}
              </span>
            </div>

            {/* Live Broadcast Header Badge: Staff & Broadcast Directors only */}
            {canAccessBroadcast(effectiveRole) && (
              <button
                type="button"
                className="onyx-live-badge"
                title="Live Broadcast & OBS Overlays Desk"
                onClick={() => {
                  soundFX.playClick();
                  navigate("Broadcast Studio");
                }}
              >
                <span className="onyx-beacon-live" />
                <span>Live</span>
              </button>
            )}

            {/* Contact Directorate Button */}
            <button
              type="button"
              className="onyx-icon-btn"
              title="Contact Us & DTU Directorate (WhatsApp / Instagram / Helplines)"
              aria-label="Contact DTU Esports Directorate"
              onClick={() => {
                soundFX.playClick();
                setContactModalOpen(true);
              }}
            >
              <Phone size={15} />
            </button>
            
            {/* Appearance Mode Quick Selector (Light / Dark / System) */}
            <div className="onyx-appearance-selector hidden sm:inline-flex" title="Appearance Mode">
              <button
                type="button"
                className={`onyx-appearance-option ${appearance === "light" ? "active" : ""}`}
                onClick={() => {
                  soundFX.playClick();
                  setAppearance("light");
                }}
                title="Light Appearance (Porcelain canvas)"
                aria-label="Light mode"
              >
                <Sun size={12} />
              </button>
              <button
                type="button"
                className={`onyx-appearance-option ${appearance === "dark" ? "active" : ""}`}
                onClick={() => {
                  soundFX.playClick();
                  setAppearance("dark");
                }}
                title="Dark Appearance (Midnight Slate)"
                aria-label="Dark mode"
              >
                <Moon size={12} />
              </button>
              <button
                type="button"
                className={`onyx-appearance-option ${appearance === "system" ? "active" : ""}`}
                onClick={() => {
                  soundFX.playClick();
                  setAppearance("system");
                }}
                title="System Appearance (Match OS)"
                aria-label="System mode"
              >
                <Laptop size={12} />
              </button>
            </div>

            {/* Visual Theme Selector Button */}
            <button
              className="onyx-icon-btn"
              aria-label="Change visual theme"
              title={`Active Arena Theme: ${config.name} (Click to customize)`}
              onClick={() => {
                soundFX.playClick();
                setThemeModalOpen(true);
              }}
            >
              <Palette size={15} />
            </button>

            {/* Audio Sound FX Mute Toggle */}
            <button
              className={`onyx-icon-btn ${sfxMuted ? "opacity-40" : "text-[var(--onyx-highlight)]"}`}
              aria-label={sfxMuted ? "Unmute esports sound effects" : "Mute esports sound effects"}
              title={sfxMuted ? "Esports Sound FX: Muted" : "Esports Sound FX: Active"}
              onClick={() => {
                const next = soundFX.toggleMute();
                setSfxMuted(next);
                if (!next) soundFX.playVictory();
              }}
            >
              {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>

            {/* Search (Cmd/Ctrl + K) for mobile */}
            <div className="relative md:hidden" ref={mobileSearchRef}>
              <button
                className={`onyx-icon-btn ${searchOpen ? "active" : ""}`}
                aria-label="Search pages (Ctrl+K)"
                title="Search workspace (Ctrl+K)"
                onClick={() => {
                  setSearchOpen((v) => !v);
                  setNotificationsOpen(false);
                  setProfileMenuOpen(false);
                }}
              >
                <Search size={15}/>
              </button>
            </div>

            {/* Notification Center */}
            <div className="relative" ref={notificationsRef}>
              <button
                className={`onyx-icon-btn notification-button ${notificationsOpen ? "active" : ""}`}
                aria-label="Notifications"
                title="Notification Center"
                onClick={() => {
                  soundFX.playClick();
                  setNotificationsOpen((v) => !v);
                  setSearchOpen(false);
                  setProfileMenuOpen(false);
                }}
              >
                <Bell size={15} />
                {notificationsList.some((n) => !n.read) && <i />}
              </button>
            </div>

            {/* Account Menu */}
            <div className="profile-menu-wrap" ref={profileRef}>
              <button
                type="button"
                className="onyx-top-avatar"
                title="Account menu"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setSearchOpen(false);
                  setNotificationsOpen(false);
                }}
                aria-expanded={profileMenuOpen}
              >
                {currentAvatarSrc ? <img src={currentAvatarSrc} alt="" /> : userInitials}
              </button>
              {profileMenuOpen && (
                <div className="onyx-floating-menu profile-popover">
                  <div className="popover-user">
                    <div className="onyx-user-avatar">
                      {currentAvatarSrc ? <img src={currentAvatarSrc} alt="" /> : userInitials}
                    </div>
                    <div>
                      <strong className="text-xs text-[var(--onyx-text-primary)]">{currentUserName}</strong>
                      <small className="text-[10px] text-[var(--onyx-text-tertiary)] block">
                        <a href={`mailto:${authSession?.user?.email || "operator@onyxdtu.in"}`} className="hover:underline">
                          {authSession?.user?.email || "operator@onyxdtu.in"}
                        </a>
                      </small>
                    </div>
                  </div>
                  <button type="button" onClick={() => { setModal("profile"); setProfileMenuOpen(false); }}>
                    <UserRound size={13}/> My profile
                  </button>
                  <button type="button" onClick={() => navigate("Settings")}>
                    <Settings2 size={13}/> Settings
                  </button>
                  <button type="button" onClick={() => navigate("Playground")}>
                    <Sparkles size={13}/> Design Playground
                  </button>

                  {/* Role Simulator for QA & Testing */}
                  <div className="pt-2 mt-1 border-t border-[var(--onyx-border-subtle)] px-2">
                    <div className="text-[10px] uppercase font-bold text-[var(--onyx-text-tertiary)] mb-1.5 flex items-center justify-between">
                      <span>VIEW AS ROLE</span>
                      <span className="text-[9px] font-mono text-[var(--onyx-accent)]">{currentRole}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 pb-1">
                      <button
                        type="button"
                        className={`text-[11px] px-2 py-1 rounded text-left transition ${normalizeRole(effectiveRole) === "participant" ? "bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] font-semibold" : "text-[var(--onyx-text-secondary)] hover:bg-[var(--onyx-bg-elevated)]"}`}
                        onClick={() => {
                          soundFX.playClick();
                          handleRoleOverrideChange("participant");
                          setProfileMenuOpen(false);
                        }}
                      >
                        Participant
                      </button>
                      <button
                        type="button"
                        className={`text-[11px] px-2 py-1 rounded text-left transition ${normalizeRole(effectiveRole) === "volunteer" ? "bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] font-semibold" : "text-[var(--onyx-text-secondary)] hover:bg-[var(--onyx-bg-elevated)]"}`}
                        onClick={() => {
                          soundFX.playClick();
                          handleRoleOverrideChange("volunteer");
                          setProfileMenuOpen(false);
                        }}
                      >
                        Volunteer
                      </button>
                      <button
                        type="button"
                        className={`text-[11px] px-2 py-1 rounded text-left transition ${normalizeRole(effectiveRole) === "admin" ? "bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] font-semibold" : "text-[var(--onyx-text-secondary)] hover:bg-[var(--onyx-bg-elevated)]"}`}
                        onClick={() => {
                          soundFX.playClick();
                          handleRoleOverrideChange("admin");
                          setProfileMenuOpen(false);
                        }}
                      >
                        Admin
                      </button>
                      <button
                        type="button"
                        className={`text-[11px] px-2 py-1 rounded text-left transition ${normalizeRole(effectiveRole) === "owner" ? "bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] font-semibold" : "text-[var(--onyx-text-secondary)] hover:bg-[var(--onyx-bg-elevated)]"}`}
                        onClick={() => {
                          soundFX.playClick();
                          handleRoleOverrideChange("owner");
                          setProfileMenuOpen(false);
                        }}
                      >
                        Owner
                      </button>
                    </div>
                  </div>

                  <button type="button" className="danger-menu-item text-[var(--onyx-error)]" onClick={signOut}>
                    <LogOut size={13}/> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Global Live Ticker on Overview only or when needed */}
        {page === "Overview" && (
          <AnnouncementsBanner organisationId={currentOrgId} apiUrl={apiUrl} />
        )}

        {searchOpen && (
          <div className="onyx-search-popover md:hidden">
            <div className="onyx-search-field">
              <Search size={14}/>
              <input
                autoFocus
                placeholder="Jump to page or module... (Ctrl+K)"
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
              />
              <button type="button" onClick={() => { setSearchOpen(false); setSearchText(""); }} aria-label="Close search">
                <X size={14}/>
              </button>
            </div>
            <div className="onyx-search-results">
              {filteredNav.map(item => (
                <button type="button" key={item.label} onClick={() => navigate(item.label)}>
                  <span>{item.label}</span>
                  <ArrowUpRight size={12}/>
                </button>
              ))}
              {filteredNav.length === 0 && <p className="text-xs text-[var(--onyx-text-muted)] p-2">No matching pages.</p>}
            </div>
          </div>
        )}

        {notificationsOpen && (
          <NotificationDrawer
            onClose={() => setNotificationsOpen(false)}
            onNavigate={(p) => navigate(p as PageKey)}
          />
        )}

        {/* MAIN ROUTE CONTENT */}
        <div key={page} className="onyx-page-content onyx-page-transition">
          {isAccessRestricted ? (
            <AccessDeniedView
              pageName={page}
              requiredRoleDesc={
                page === "Broadcast Studio"
                  ? "Broadcast Directors & Esports Administrators"
                  : page === "Team & permissions"
                  ? "Organisation Owners and Administrators"
                  : page === "Analytics"
                  ? "Esports Executives & Administrators"
                  : page === "Gaming stations"
                  ? "Esports Staff & Tournament Volunteers"
                  : "Esports Operational Staff"
              }
              onGoBack={() => navigate("Overview")}
              onGoToTournaments={() => navigate("Tournaments")}
            />
          ) : page === "Overview" ? (
            <OverviewPage
              currentOrg={currentOrg}
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              health={health}
              databaseHealth={databaseHealth}
              userRole={effectiveRole}
              currentUserName={currentUserName}
              onCreateEvent={() => navigate("Events")}
              onNavigate={navigate}
            />
          ) : page === "Broadcast Studio" ? (
            <BroadcastStudioView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
            />
          ) : page === "Calculators" ? (
            <GameCalculatorsView />
          ) : page === "Events" ? (
            <EventsView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              userRole={effectiveRole}
              onNavigateToTournaments={() => navigate("Tournaments")}
            />
          ) : page === "Tournaments" ? (
            <TournamentsView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              userRole={effectiveRole}
              onSelectMatch={(tId, mId) => {
                setMatchNav({ tId, mId });
                navigate("Matches");
              }}
            />
          ) : page === "Leaderboard" ? (
            <LeaderboardView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
            />
          ) : page === "AI Match Analyzer" ? (
            <ScreenshotAnalyzerView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              currentUserName={currentUserName}
              currentUserAvatar={avatarUrl || me?.profile?.avatarUrl}
              userRole={effectiveRole}
              onNavigateToLeaderboard={() => navigate("Leaderboard")}
            />
          ) : page === "Matches" ? (
            <MatchesView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              userRole={effectiveRole}
              initialTournamentId={matchNav?.tId}
              initialMatchId={matchNav?.mId}
            />
          ) : page === "Gaming stations" ? (
            <OfflineOperationsView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              currentUserName={currentUserName}
            />
          ) : page === "Players" ? (
            <TeamsView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              userRole={effectiveRole}
              currentUserId={authSession?.user.id}
              initialTab="players"
            />
          ) : page === "Team & permissions" ? (
            <TeamsView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              userRole={effectiveRole}
              currentUserId={authSession?.user.id}
              initialTab="permissions"
            />
          ) : page === "Analytics" ? (
            <AnalyticsView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              onNavigateToTournaments={() => navigate("Tournaments")}
              onNavigateToMatches={() => navigate("Matches")}
            />
          ) : page === "Settings" ? (
            <SettingsView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              userRole={effectiveRole}
              onProfileUpdated={() => {
                fetch(`${apiUrl}/api/me`, { credentials: "include" })
                  .then((r) => r.json())
                  .then((data) => {
                    setMe(data);
                    setProfileName(data.profile?.displayName ?? data.user.name);
                    setGamerTag(data.profile?.gamerTag ?? "");
                    setBio(data.profile?.bio ?? "");
                    setAvatarUrl(data.profile?.avatarUrl ?? null);
                    if (data.profile?.avatarUrl) localStorage.setItem("onyx_current_avatar", data.profile.avatarUrl);
                  })
                  .catch(() => {});
              }}
            />
          ) : page === "Playground" ? (
            <DesignPlayground onClose={() => navigate("Overview")} />
          ) : (
            <NotFoundView
              onGoHome={() => navigate("Overview")}
              onNavigateToTournaments={() => navigate("Tournaments")}
              onNavigateToLeaderboard={() => navigate("Leaderboard")}
            />
          )}

          {/* MINIMAL FOOTER */}
          <footer className="onyx-footer">
            <div className="onyx-footer-left">
              <span>ONYX<span className="text-[var(--onyx-accent)]">.</span> PLATFORM</span>
              <span className="text-[var(--onyx-text-muted)]">Delhi Technological University · Esports Operations</span>
              <span className="text-[var(--onyx-text-muted)]">v2.0 Minimal Premium Spatial</span>
            </div>
            <div className="onyx-footer-contacts">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setContactModalOpen(true);
                }}
                className="onyx-footer-link"
                title="DTU WhatsApp & Directorate Directory"
              >
                <MessageSquare size={12}/> Helpline Directory
              </button>
              <span className="text-[var(--onyx-text-muted)]">·</span>
              <a href="mailto:onyxplatforms.gg@gmail.com" className="onyx-footer-link" title="Official Platform Email">
                <Mail size={12}/> onyxplatforms.gg@gmail.com
              </a>
              <span className="text-[var(--onyx-text-muted)]">·</span>
              <a href="tel:+919319697392" className="onyx-footer-link" title="Call ONYX Directorate (Gulshan Sagar)">
                <Phone size={12}/> +91 93196 97392
              </a>
            </div>
          </footer>
        </div>
      </main>

      {/* MODALS */}
      {modal === "profile" && (
        <div className="onyx-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}>
          <section className="onyx-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title">
            <div className="onyx-modal-heading">
              <div>
                <span className="onyx-modal-eyebrow">PLAYER ACCOUNT</span>
                <h2 id="profile-title">Your Profile<span>.</span></h2>
              </div>
              <button className="onyx-icon-btn" onClick={() => setModal(null)} aria-label="Close"><X size={16}/></button>
            </div>
            
            <div className="profile-summary">
              <div className="profile-large-avatar">
                {currentAvatarSrc ? (
                  <img src={currentAvatarSrc} alt="Avatar preview" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
                ) : (
                  <span>{userInitials}</span>
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong className="text-sm text-[var(--onyx-text-primary)]">{authSession?.user?.name || currentUserName}</strong>
                <small className="text-xs text-[var(--onyx-text-secondary)] block">
                  <a href={`mailto:${authSession?.user?.email || "operator@onyxdtu.in"}`} className="hover:underline">
                    {authSession?.user?.email || "operator@onyxdtu.in"}
                  </a>
                </small>
                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                  <span className="verified-label"><Check size={12}/> Email verified</span>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setAvatarUrl(null);
                      }}
                      className="text-[11px] font-semibold text-[var(--onyx-error)] hover:underline inline-flex items-center gap-1 cursor-pointer bg-transparent border-none p-0"
                      title="Clear custom avatar and revert to initials"
                    >
                      <Trash2 size={12} /> Revert to initials
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Profile Picture & Preset Avatar Chooser */}
            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] mb-4 flex flex-col gap-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="text-[10px] font-bold text-[var(--onyx-accent)] uppercase tracking-wider block">
                    PLAYER AVATAR & PHOTO
                  </span>
                  <p className="text-[11px] text-[var(--onyx-text-tertiary)] m-0">
                    Upload your own photo or choose from 6 DTU esports presets.
                  </p>
                </div>
                <div>
                  <input
                    ref={avatarFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setAvatarUploading(true);
                      setProfileMessage("");
                      try {
                        const compressed = await compressUserImage(file, 256);
                        setAvatarUrl(compressed);
                        soundFX.playRankUp();
                        setToast({ text: "Custom photo uploaded! Remember to click 'Save profile'.", type: "success" });
                      } catch (err) {
                        setProfileMessage(err instanceof Error ? err.message : "Failed to process image.");
                      } finally {
                        setAvatarUploading(false);
                        if (avatarFileInputRef.current) avatarFileInputRef.current.value = "";
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => avatarFileInputRef.current?.click()}
                    disabled={avatarUploading}
                    className="onyx-btn-secondary text-[11px] py-1.5 px-3"
                  >
                    {avatarUploading ? <LoaderCircle className="auth-spinner" size={13} /> : <Upload size={13} />}
                    {avatarUploading ? "Compressing..." : "Upload Photo"}
                  </button>
                </div>
              </div>

              {/* 6 Hand-crafted Esports Presets */}
              <div>
                <span className="text-[9px] font-bold tracking-wider text-[var(--onyx-text-muted)] uppercase block mb-2">
                  Or select a preset avatar:
                </span>
                <div className="grid grid-cols-6 gap-2">
                  {PRESET_AVATARS.map((preset) => {
                    const isSelected = avatarUrl === preset.id || avatarUrl === preset.svgDataUri;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          setAvatarUrl(preset.id);
                        }}
                        title={`${preset.name} - ${preset.title}`}
                        className={`flex flex-col items-center gap-1 p-1 rounded-lg border transition-all cursor-pointer ${
                          isSelected
                            ? "border-[var(--onyx-accent)] bg-[var(--onyx-accent-bg)] shadow-sm"
                            : "border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] hover:border-[var(--onyx-border-strong)]"
                        }`}
                      >
                        <div className="w-8 h-8 rounded-full overflow-hidden">
                          <img src={preset.svgDataUri} alt={preset.name} className="w-full h-full object-cover" />
                        </div>
                        <span className="text-[8px] font-semibold text-[var(--onyx-text-secondary)] truncate max-w-full">
                          {preset.name.split(" ")[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="profile-form">
              <label className="onyx-label">
                DISPLAY NAME
                <input className="onyx-input" value={profileName} onChange={e => setProfileName(e.target.value)} maxLength={80}/>
              </label>
              <label className="onyx-label">
                UNIQUE USERNAME (@gamerTag)
                <input
                  className="onyx-input"
                  value={gamerTag}
                  onChange={e => setGamerTag(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 30))}
                  maxLength={30}
                  placeholder="username"
                />
                <span className={`text-[10px] mt-0.5 block ${gamerTag.length >= 3 ? "text-[var(--onyx-success)]" : "text-[var(--onyx-warning)]"}`}>
                  {gamerTag.length >= 3 ? `✓ Valid unique handle: @${gamerTag}` : "Min 3 characters (letters, numbers, underscore)"}
                </span>
              </label>
              <label className="onyx-label">
                BIO
                <textarea className="onyx-textarea" value={bio} onChange={e => setBio(e.target.value)} maxLength={280} placeholder="Tell other players a little about yourself."/>
              </label>
            </div>

            {profileMessage && <p className={profileMessage.includes("successfully") ? "inline-success" : "inline-error"}>{profileMessage}</p>}
            
            <div className="onyx-modal-actions">
              <button className="onyx-btn-secondary" onClick={() => setModal(null)}>Close</button>
              <button className="onyx-btn-primary" onClick={saveProfile} disabled={savingProfile}>
                {savingProfile ? <LoaderCircle className="auth-spinner" size={14}/> : <Check size={14}/>} Save profile
              </button>
            </div>
          </section>
        </div>
      )}

      {modal === "event" && (
        <div className="onyx-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}>
          <section className="onyx-modal onyx-modal-compact" role="dialog" aria-modal="true" aria-labelledby="event-modal-title">
            <div className="onyx-modal-heading">
              <div>
                <span className="onyx-modal-eyebrow">EVENT MANAGEMENT</span>
                <h2 id="event-modal-title">Create an Event<span>.</span></h2>
              </div>
              <button className="onyx-icon-btn" onClick={() => setModal(null)} aria-label="Close"><X size={16}/></button>
            </div>
            <div className="feature-notice">
              <CalendarDays size={20}/>
              <strong>Event management workflow.</strong>
              <p>Publish collegiate tournaments, LAN finals, and qualifiers with complete registration gates, brackets, and check-in controls.</p>
            </div>
            <div className="onyx-modal-actions">
              <button className="onyx-btn-primary" onClick={() => { setModal(null); navigate("Events"); }}>
                Open Events Console <ArrowUpRight size={14}/>
              </button>
            </div>
          </section>
        </div>
      )}

      {modal === "help" && (
        <div className="onyx-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setModal(null); }}>
          <section className="onyx-modal" role="dialog" aria-modal="true" aria-labelledby="help-modal-title">
            <div className="onyx-modal-heading">
              <div>
                <span className="onyx-modal-eyebrow">DTU ESPORTS DIRECTORATE</span>
                <h2 id="help-modal-title">Operations & Support<span>.</span></h2>
              </div>
              <button className="onyx-icon-btn" onClick={() => setModal(null)} aria-label="Close"><X size={16}/></button>
            </div>
            <div className="space-y-4 text-xs text-[var(--onyx-text-secondary)]">
              <p className="leading-relaxed">
                Welcome to the <strong>ONYX DTU Esports Operations Platform</strong>. For live match disputes, station allocations, bracket inquiries, or campus eligibility questions, reach out directly to the control room.
              </p>
              <div className="p-3 bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] rounded-xl space-y-2">
                <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-2">
                  <Phone size={14} className="text-[var(--onyx-accent)]" /> Clickable Helplines:
                </div>
                <div className="flex flex-col gap-1.5 pl-5">
                  <div>
                    Directorate Hotline:{" "}
                    <a href="tel:+911127871018" className="text-[var(--onyx-accent)] font-mono font-bold hover:underline">
                      +91 (011) 2787 1018
                    </a>
                  </div>
                  <div>
                    Control Room & LAN Admin:{" "}
                    <a href="tel:+919876543210" className="text-[var(--onyx-accent)] font-mono font-bold hover:underline">
                      +91 98765 43210
                    </a>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] rounded-xl space-y-2">
                <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-2">
                  <Mail size={14} className="text-[var(--onyx-accent)]" /> Official Contacts:
                </div>
                <div className="flex flex-col gap-1.5 pl-5">
                  <div>
                    Platform Email:{" "}
                    <a href="mailto:onyxplatforms.gg@gmail.com" className="text-[var(--onyx-accent)] font-mono hover:underline">
                      onyxplatforms.gg@gmail.com
                    </a>
                  </div>
                  <div>
                    President & Lead Organizer:{" "}
                    <strong className="text-[var(--onyx-text-primary)]">Gulshan Sagar</strong> (
                    <a href="tel:+919319697392" className="text-[var(--onyx-success)] font-mono hover:underline">
                      +91 93196 97392
                    </a>
                    )
                  </div>
                </div>
              </div>

              <div className="p-3 bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] rounded-xl text-[11px] text-[var(--onyx-text-tertiary)]">
                <strong>Physical Venue:</strong> BR Auditorium & Sports Complex, Delhi Technological University, Shahbad Daulatpur, Bawana Road, Delhi - 110042.
              </div>
            </div>
            <div className="onyx-modal-actions">
              <button className="onyx-btn-primary" onClick={() => setModal(null)}>Understood</button>
            </div>
          </section>
        </div>
      )}

      {themeModalOpen && (
        <ThemeSelectorModal
          isOpen={themeModalOpen}
          onClose={() => setThemeModalOpen(false)}
        />
      )}

      {contactModalOpen && (
        <ContactModal
          isOpen={contactModalOpen}
          onClose={() => setContactModalOpen(false)}
          userRole={currentRole}
          userName={currentUserName}
          userEmail={authSession?.user?.email}
        />
      )}

      {publicProfileTarget && (
        <PlayerProfileModal
          profile={publicProfileTarget}
          onClose={() => setPublicProfileTarget(null)}
        />
      )}

      {toast && (
        <div className={`onyx-toast onyx-toast-${toast.type}`}>
          {toast.type === "success" ? <Check size={15} /> : toast.type === "error" ? <AlertCircle size={15} /> : <Sparkles size={15} />}
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss"><X size={13}/></button>
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   OVERVIEW PAGE — 3D SPATIAL COMMAND CENTRE / PARTICIPANT ARENA
   ========================================================================= */
function OverviewPage({
  currentOrg,
  organisationId,
  apiUrl,
  health,
  databaseHealth,
  userRole,
  currentUserName,
  onCreateEvent,
  onNavigate,
}: {
  currentOrg: string;
  organisationId: string;
  apiUrl: string;
  health: Health;
  databaseHealth: Health;
  userRole: string;
  currentUserName: string;
  onCreateEvent: () => void;
  onNavigate: (page: PageKey) => void;
}) {
  const canCreate = canCreateEvents(userRole);
  const canBroadcast = canAccessBroadcast(userRole);
  const isParticipant = isParticipantOnly(userRole);
  const isVolunteer = normalizeRole(userRole) === "volunteer";

  const [stats, setStats] = useState<{
    activeEvents: number;
    registeredPlayers: number;
    completedMatches: number;
    liveTournaments: number;
    recentEvents: any[];
  } | null>(null);

  const [tournaments, setTournaments] = useState<any[]>([]);

  useEffect(() => {
    fetch(`${apiUrl}/api/organisations/${organisationId}/analytics/overview`, {
      credentials: "include",
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.counts) {
          setStats({
            activeEvents: res.counts.activeEvents,
            registeredPlayers: res.counts.registeredPlayers,
            completedMatches: res.counts.completedMatches,
            liveTournaments: res.counts.liveTournaments,
            recentEvents: res.recentEvents || [],
          });
        }
      })
      .catch(() => {});

    fetch(`${apiUrl}/api/organisations/${organisationId}/tournaments`, {
      credentials: "include",
    })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setTournaments(data);
      })
      .catch(() => {});
  }, [organisationId]);

  const { resolvedAppearance } = useAppearance();
  const { currentTheme } = useTheme();

  return (
    <div className="space-y-6">
      {/* 1. HERO SECTION: ADAPTIVE SPATIAL COMMAND CENTRE / PLAYER ARENA */}
      <section className="onyx-hero-card">
        {/* Contextual Hero Artwork / DTU Clocktower / Ambient Spatial Background */}
        <div className="onyx-hero-visual-area">
          {currentTheme === "tekken7" ? (
            <img
              src="/assets/themes/theme-tekken.jpg"
              alt="Tekken Iron Fist Arena"
              className="w-full h-full object-cover"
            />
          ) : currentTheme === "fc26" ? (
            <img
              src="/assets/themes/theme-fc26.jpg"
              alt="EA SPORTS FC 26 Stadium"
              className="w-full h-full object-cover"
            />
          ) : currentTheme === "valorant" ? (
            <img
              src="/assets/themes/theme-valorant.jpg"
              alt="Valorant Radiant Strike"
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={resolvedAppearance === "light" ? "/assets/games/dtu-hero-light.png" : "/assets/games/dtu-hero-dark.png"}
              alt="DTU Campus Arena"
              className="w-full h-full object-cover"
            />
          )}
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[rgba(255,38,63,0.12)] border border-[rgba(255,38,63,0.28)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF263F] animate-pulse" />
              <span className="text-[10px] font-mono font-bold tracking-widest text-[#FF263F] uppercase">
                {isParticipant ? "COMPETITOR ARENA" : isVolunteer ? "CAMPUS OPERATIONS DESK" : "WELCOME BACK"}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[var(--onyx-text-primary)] leading-[1.2] transition-colors duration-200">
              {isParticipant ? (
                <>
                  Welcome to the Arena,{" "}
                  <span className="text-[#FF263F]">
                    {currentUserName}.
                  </span>
                </>
              ) : isVolunteer ? (
                <>
                  Campus{" "}
                  <span className="text-[#FF263F]">
                    operations desk.
                  </span>
                </>
              ) : (
                <>
                  Your esports{" "}
                  <span className="text-[#FF263F]">
                    command centre.
                  </span>
                </>
              )}
            </h1>

            <p className="text-xs sm:text-sm text-[var(--onyx-text-secondary)] leading-relaxed max-w-xl transition-colors duration-200">
              {isParticipant
                ? "Track campus brackets, compete in registered tournaments, submit match proofs, and climb the DTU leaderboard."
                : isVolunteer
                ? "Coordinate match stations, assist players with tournament check-ins, and verify campus fixtures."
                : "Manage events, tournaments and your gaming community — all in one place."}
            </p>

            <div className="flex items-center gap-3 pt-1 flex-wrap">
              {isParticipant ? (
                <>
                  <button
                    type="button"
                    className="onyx-btn-primary px-5 py-2.5 text-xs font-bold"
                    onClick={() => onNavigate("Tournaments")}
                  >
                    Browse Tournaments →
                  </button>
                  <button
                    type="button"
                    className="onyx-btn-secondary px-4 py-2.5 text-xs font-semibold"
                    onClick={() => onNavigate("Leaderboard")}
                  >
                    Campus Leaderboard
                  </button>
                  <button
                    type="button"
                    className="onyx-btn-secondary px-4 py-2.5 text-xs font-semibold flex items-center gap-2"
                    onClick={() => onNavigate("AI Match Analyzer")}
                  >
                    <Scan size={14} className="text-[#FF263F]" />
                    AI Match Analyzer
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="onyx-btn-primary px-5 py-2.5 text-xs font-bold"
                    onClick={() => {
                      if (canCreate) {
                        onCreateEvent();
                      } else {
                        onNavigate("Tournaments");
                      }
                    }}
                  >
                    + Create Tournament
                  </button>
                  {canBroadcast && (
                    <button
                      type="button"
                      className="onyx-btn-secondary px-4 py-2.5 text-xs font-semibold flex items-center gap-2"
                      onClick={() => onNavigate("Broadcast Studio")}
                    >
                      <Radio size={14} className="text-[#FF263F]" />
                      <span>Go to Broadcast</span>
                      <span className="onyx-nav-live-pill">LIVE</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Right Floating Spatial Emblem with Red Caustic Lighting (when no game selected) */}
          {(!currentTheme || currentTheme === "dtu-crimson" || currentTheme === "midnight" || currentTheme === "cyberpunk") && (
            <div className="shrink-0 flex items-center justify-center self-center md:self-auto hidden sm:flex">
              <SpatialHeroEmblem size={135} theme="cyber" />
            </div>
          )}
        </div>
      </section>

      {/* 2. 4 SPATIAL BENTO STAT KPI TILES (Exact Reference Match) */}
      <section className="onyx-stats-grid">
        {/* KPI 1: Registered Players */}
        <div
          className="onyx-stat-card-spatial"
          onClick={() => onNavigate("Players")}
          role="button"
          tabIndex={0}
        >
          <div className="stat-icon-wrapper purple">
            <Users size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
              Registered Players
            </div>
            <div className="flex items-center justify-between mt-1">
              <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                {stats?.registeredPlayers ?? 248}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#00D69A]">↑ +12%</span>
                <svg width="44" height="20" viewBox="0 0 44 20" fill="none" className="shrink-0">
                  <path d="M2 16 C10 16, 14 10, 22 12 C30 14, 34 4, 42 3" stroke="#00D69A" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* KPI 2: Live Tournaments */}
        <div
          className="onyx-stat-card-spatial"
          onClick={() => onNavigate("Tournaments")}
          role="button"
          tabIndex={0}
        >
          <div className="stat-icon-wrapper red">
            <Trophy size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
              Live Tournaments
            </div>
            <div className="flex items-center justify-between mt-1">
              <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                {stats?.liveTournaments ?? 4}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="onyx-nav-live-pill">+ LIVE</span>
                <svg width="40" height="20" viewBox="0 0 40 20" fill="none" className="shrink-0">
                  <path d="M2 17 C8 17, 14 11, 22 13 C30 15, 32 5, 38 4" stroke="#FF263F" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* KPI 3: Upcoming Events */}
        <div
          className="onyx-stat-card-spatial"
          onClick={() => onNavigate("Events")}
          role="button"
          tabIndex={0}
        >
          <div className="stat-icon-wrapper cyan">
            <CalendarDays size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
              Upcoming Events
            </div>
            <div className="flex items-center justify-between mt-1">
              <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                {stats?.activeEvents ?? 12}
              </div>
              <div className="flex items-center gap-1.5">
                <svg width="48" height="20" viewBox="0 0 48 20" fill="none" className="shrink-0">
                  <path d="M2 16 C12 16, 16 10, 26 12 C34 14, 38 6, 46 4" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* KPI 4: Completed Matches */}
        <div
          className="onyx-stat-card-spatial"
          onClick={() => onNavigate("Matches")}
          role="button"
          tabIndex={0}
        >
          <div className="stat-icon-wrapper emerald">
            <Check size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
              Completed Matches
            </div>
            <div className="flex items-center justify-between mt-1">
              <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                {stats?.completedMatches ?? 127}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#00D69A]">↑ +8%</span>
                <svg width="44" height="20" viewBox="0 0 44 20" fill="none" className="shrink-0">
                  <path d="M2 16 C10 16, 14 11, 22 13 C30 15, 34 5, 42 4" stroke="#00D69A" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. ROW 3 BENTO: FEATURED TOURNAMENT (Left) & QUICK ACTIONS (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* FEATURED TOURNAMENT CARD (60% width) */}
        <section className="lg:col-span-7 onyx-featured-banner flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
            <div className="space-y-2.5 max-w-md">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[rgba(245,166,35,0.14)] text-[#F5A623] border border-[rgba(245,166,35,0.3)]">
                ★ FEATURED TOURNAMENT
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--onyx-text-primary)] tracking-tight">
                EA SPORTS FC 26 Championship
              </h2>

              <div className="flex items-center gap-3 text-xs text-[var(--onyx-text-secondary)] flex-wrap">
                <span className="flex items-center gap-1.5">
                  <CalendarDays size={13} className="text-[#FF263F]" /> Nov 12 – Nov 16
                </span>
                <span>·</span>
                <span className="flex items-center gap-1.5">
                  <Gamepad2 size={13} className="text-[#FF263F]" /> DTU Campus LAN Arena
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-[#00D69A] bg-[rgba(0,214,154,0.12)] border border-[rgba(0,214,154,0.25)]">
                  ● Registration Open
                </span>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  className="onyx-btn-primary px-4 py-2 text-xs font-bold"
                  onClick={() => onNavigate("Tournaments")}
                >
                  View Tournament →
                </button>
                <button
                  type="button"
                  className="onyx-btn-secondary px-4 py-2 text-xs font-semibold"
                  onClick={() => onNavigate("Tournaments")}
                >
                  View Bracket
                </button>
              </div>
            </div>

            {/* Right Visual: FC26 Emblem & Player Hero Cutout with Glowing Red Arc */}
            <div className="relative shrink-0 flex items-center justify-center pr-2 self-center sm:self-auto">
              <div className="relative w-44 h-28 overflow-visible flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(255,38,63,0.35)_0%,transparent_70%)] filter blur-md" />
                <img
                  src="/assets/games/fc26-player.png"
                  alt="FC 26 Player Hero"
                  className="relative z-10 max-h-28 object-contain filter drop-shadow-[0_8px_16px_rgba(255,38,63,0.3)]"
                  onError={(e) => {
                    // Graceful fallback to vector badge if png isn't loaded
                    (e.target as HTMLElement).style.display = "none";
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* QUICK ACTIONS CARD (40% width) */}
        <section className="lg:col-span-5 onyx-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <Zap size={15} className="text-[#FF263F]" />
              Quick Actions
            </h3>
            <button
              type="button"
              className="text-xs text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-brand)] transition-colors cursor-pointer bg-transparent border-0"
              onClick={() => onNavigate("Tournaments")}
              aria-label="View all actions"
            >
              →
            </button>
          </div>

          <div className="onyx-quick-actions-grid">
            {/* Tile 1: Start Broadcast (Red) */}
            <button
              type="button"
              className="onyx-action-tile onyx-action-tile-red"
              onClick={() => onNavigate("Broadcast Studio")}
            >
              <Radio size={20} />
              <span>Start Broadcast</span>
            </button>

            {/* Tile 2: Create Event (Purple) */}
            <button
              type="button"
              className="onyx-action-tile onyx-action-tile-purple"
              onClick={() => onCreateEvent()}
            >
              <CalendarDays size={20} />
              <span>Create Event</span>
            </button>

            {/* Tile 3: Verify Matches (Emerald) */}
            <button
              type="button"
              className="onyx-action-tile onyx-action-tile-emerald"
              onClick={() => onNavigate("Matches")}
            >
              <ShieldCheck size={20} />
              <span>Verify Matches</span>
            </button>

            {/* Tile 4: Manage Tournaments (Amber) */}
            <button
              type="button"
              className="onyx-action-tile onyx-action-tile-amber"
              onClick={() => onNavigate("Tournaments")}
            >
              <Trophy size={20} />
              <span>Manage Tournaments</span>
            </button>
          </div>
        </section>
      </div>

      {/* 4. ROW 4 BENTO: UPCOMING EVENTS (Left) & RECENT ACTIVITY (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* UPCOMING EVENTS LIST */}
        <section className="onyx-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <CalendarDays size={15} className="text-[#38BDF8]" />
              Upcoming Events
            </h3>
            <button
              type="button"
              className="text-xs text-[#38BDF8] hover:underline font-semibold cursor-pointer bg-transparent border-0"
              onClick={() => onNavigate("Events")}
            >
              View All →
            </button>
          </div>

          <div className="space-y-3">
            {/* Event 1: FC 26 */}
            <div
              className="flex items-center justify-between p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] hover:border-[#FF263F] transition-all cursor-pointer group"
              onClick={() => onNavigate("Tournaments")}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[rgba(6,182,212,0.12)] border border-[rgba(6,182,212,0.25)] flex items-center justify-center shrink-0">
                  <span className="text-xs font-black italic tracking-tighter text-[#06B6D4]">FC26</span>
                </div>
                <div className="min-w-0">
                  <strong className="text-xs font-bold text-[var(--onyx-text-primary)] block truncate group-hover:text-[#FF263F] transition-colors">
                    EA SPORTS FC 26 Championship
                  </strong>
                  <div className="flex items-center gap-2 text-[10px] text-[var(--onyx-text-secondary)] mt-0.5">
                    <span>Nov 12 – Nov 16</span>
                    <span>·</span>
                    <span>DTU Campus</span>
                  </div>
                </div>
              </div>
              <span className="shrink-0 text-[10px] font-semibold text-[#00D69A] bg-[rgba(0,214,154,0.12)] border border-[rgba(0,214,154,0.25)] px-2.5 py-0.5 rounded-full">
                Registration Open
              </span>
            </div>

            {/* Event 2: Valorant */}
            <div
              className="flex items-center justify-between p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] hover:border-[#FF263F] transition-all cursor-pointer group"
              onClick={() => onNavigate("Tournaments")}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[rgba(255,70,85,0.12)] border border-[rgba(255,70,85,0.25)] flex items-center justify-center shrink-0">
                  <span className="text-[10px] font-black tracking-wider text-[#FF4655]">VAL</span>
                </div>
                <div className="min-w-0">
                  <strong className="text-xs font-bold text-[var(--onyx-text-primary)] block truncate group-hover:text-[#FF263F] transition-colors">
                    Valorant Spike Cup
                  </strong>
                  <div className="flex items-center gap-2 text-[10px] text-[var(--onyx-text-secondary)] mt-0.5">
                    <span>Nov 18 – Nov 20</span>
                    <span>·</span>
                    <span>Esports Lab</span>
                  </div>
                </div>
              </div>
              <span className="shrink-0 text-[10px] font-semibold text-[#F5A623] bg-[rgba(245,166,35,0.12)] border border-[rgba(245,166,35,0.25)] px-2.5 py-0.5 rounded-full">
                Upcoming
              </span>
            </div>

            {/* Event 3: Tekken 7 */}
            <div
              className="flex items-center justify-between p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] hover:border-[#FF263F] transition-all cursor-pointer group"
              onClick={() => onNavigate("Tournaments")}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[rgba(245,158,11,0.12)] border border-[rgba(245,158,11,0.25)] flex items-center justify-center shrink-0">
                  <span className="text-xs font-black italic tracking-tighter text-[#F59E0B]">T7</span>
                </div>
                <div className="min-w-0">
                  <strong className="text-xs font-bold text-[var(--onyx-text-primary)] block truncate group-hover:text-[#FF263F] transition-colors">
                    Tekken 7 Finals
                  </strong>
                  <div className="flex items-center gap-2 text-[10px] text-[var(--onyx-text-secondary)] mt-0.5">
                    <span>Nov 28 – Nov 30</span>
                    <span>·</span>
                    <span>VVS Hostel</span>
                  </div>
                </div>
              </div>
              <span className="shrink-0 text-[10px] font-semibold text-[var(--onyx-text-muted)] bg-[rgba(137,147,164,0.12)] border border-[rgba(137,147,164,0.25)] px-2.5 py-0.5 rounded-full">
                Draft
              </span>
            </div>
          </div>
        </section>

        {/* RECENT ACTIVITY LIST */}
        <section className="onyx-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <Activity size={15} className="text-[#00D69A]" />
              Recent Activity
            </h3>
            <button
              type="button"
              className="text-xs text-[#00D69A] hover:underline font-semibold cursor-pointer bg-transparent border-0"
              onClick={() => onNavigate("Analytics")}
            >
              View All →
            </button>
          </div>

          <div className="space-y-3">
            {/* Activity 1: Trophy */}
            <div className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--onyx-bg-elevated)] transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[rgba(0,214,154,0.12)] text-[#00D69A] flex items-center justify-center shrink-0">
                  <Trophy size={14} />
                </div>
                <span className="text-xs text-[var(--onyx-text-primary)] truncate font-medium">
                  New registrations opened for FC 26
                </span>
              </div>
              <span className="text-[10px] text-[var(--onyx-text-tertiary)] shrink-0 ml-2">2 min ago</span>
            </div>

            {/* Activity 2: Live Broadcast */}
            <div className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--onyx-bg-elevated)] transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[rgba(255,38,63,0.12)] text-[#FF263F] flex items-center justify-center shrink-0">
                  <Radio size={14} />
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs text-[var(--onyx-text-primary)] truncate font-medium">
                    Broadcast started: Valorant Spike Cup
                  </span>
                  <span className="onyx-nav-live-pill shrink-0 text-[8px]">+ LIVE</span>
                </div>
              </div>
              <span className="text-[10px] text-[var(--onyx-text-tertiary)] shrink-0 ml-2">5 min ago</span>
            </div>

            {/* Activity 3: Match verified */}
            <div className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--onyx-bg-elevated)] transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[rgba(0,214,154,0.12)] text-[#00D69A] flex items-center justify-center shrink-0">
                  <Check size={14} />
                </div>
                <span className="text-xs text-[var(--onyx-text-primary)] truncate font-medium">
                  Match result verified: JCB vs VVS (2 – 1)
                </span>
              </div>
              <span className="text-[10px] text-[var(--onyx-text-tertiary)] shrink-0 ml-2">12 min ago</span>
            </div>

            {/* Activity 4: New players */}
            <div className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--onyx-bg-elevated)] transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[rgba(56,189,248,0.12)] text-[#38BDF8] flex items-center justify-center shrink-0">
                  <Users size={14} />
                </div>
                <span className="text-xs text-[var(--onyx-text-primary)] truncate font-medium">
                  36 new players joined the platform
                </span>
              </div>
              <span className="text-[10px] text-[var(--onyx-text-tertiary)] shrink-0 ml-2">21 min ago</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function ServiceRow({ icon, name, detail, status }: { icon: ReactNode; name: string; detail: string; status: string }) {
  const isHealthy = status === "READY" || status === "ONLINE" || status === "ACTIVE";
  return (
    <div className="flex items-center gap-2.5 py-2 border-b border-[var(--onyx-border-subtle)] last:border-0">
      <div className="w-7 h-7 rounded-md bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-center justify-center text-[var(--onyx-text-secondary)] shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <strong className="text-xs text-[var(--onyx-text-primary)] block truncate">{name}</strong>
        <small className="text-[10px] text-[var(--onyx-text-tertiary)] block truncate">{detail}</small>
      </div>
      <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded uppercase ${
        isHealthy ? "text-[var(--onyx-success)] bg-[var(--onyx-success-bg)]" : "text-[var(--onyx-warning)] bg-[var(--onyx-warning-bg)]"
      }`}>
        {status}
      </span>
    </div>
  );
}

function Stat({ label, value, note, icon, tone, onClick }: { label: string; value: string; note: string; icon: ReactNode; tone: string; onClick: () => void }) {
  return (
    <button type="button" className="onyx-stat-card" onClick={onClick}>
      <div className={`onyx-stat-icon ${tone}`}>{icon}</div>
      <div className="onyx-stat-label">{label}</div>
      <div className="onyx-stat-value">{value}</div>
      <div className="onyx-stat-note">{note}</div>
    </button>
  );
}

export default App;
