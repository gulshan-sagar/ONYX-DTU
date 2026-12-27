import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useAutoSlidingTabs } from "./hooks/useAutoSlidingTabs";
import { useSlidingPill } from "./hooks/useSlidingPill";
import type { ElementType } from "react";
import { authClient } from "./auth/auth-client";
import { AuthPage } from "./auth/AuthPage";
import { AnnouncementsBanner } from "./announcements/AnnouncementsBanner";
import { OBSOverlayView, parseOverlayBgMode } from "./overlay/OBSOverlayView";

// Route-level code splitting with reusable prefetch loaders (instant hover-warmed transitions)
const loadTournamentsView = () => import("./tournaments/TournamentsView");
const loadMatchesView = () => import("./matches/MatchesView");
const loadEventsView = () => import("./events/EventsView");
const loadOfflineOperationsView = () => import("./operations/OfflineOperationsView");
const loadTeamsView = () => import("./teams/TeamsView");
const loadAnalyticsView = () => import("./analytics/AnalyticsView");
const loadSettingsView = () => import("./settings/SettingsView");
const loadScreenshotAnalyzerView = () => import("./analyzer/ScreenshotAnalyzerView");
const loadLeaderboardView = () => import("./leaderboard/LeaderboardView");
const loadBroadcastStudioView = () => import("./broadcast/BroadcastStudioView");
const loadGameCalculatorsView = () => import("./calculators/GameCalculatorsView");
const loadQrCheckInView = () => import("./operations/QrCheckInView");
const loadDesignPlayground = () => import("./design-system/DesignPlayground");
const loadTermsOfServiceView = () => import("./legal/TermsOfServiceView");
const loadPrivacyPolicyView = () => import("./legal/PrivacyPolicyView");
const loadContactModal = () => import("./contact/ContactModal");

const TournamentsView = lazy(() => loadTournamentsView().then((m) => ({ default: m.TournamentsView })));
const MatchesView = lazy(() => loadMatchesView().then((m) => ({ default: m.MatchesView })));
const EventsView = lazy(() => loadEventsView().then((m) => ({ default: m.EventsView })));
const OfflineOperationsView = lazy(() => loadOfflineOperationsView().then((m) => ({ default: m.OfflineOperationsView })));
const TeamsView = lazy(() => loadTeamsView().then((m) => ({ default: m.TeamsView })));
const AnalyticsView = lazy(() => loadAnalyticsView().then((m) => ({ default: m.AnalyticsView })));
const SettingsView = lazy(() => loadSettingsView().then((m) => ({ default: m.SettingsView })));
const LeaderboardView = lazy(() => loadLeaderboardView().then((m) => ({ default: m.LeaderboardView })));
const ScreenshotAnalyzerView = lazy(() => loadScreenshotAnalyzerView().then((m) => ({ default: m.ScreenshotAnalyzerView })));
const BroadcastStudioView = lazy(() => loadBroadcastStudioView().then((m) => ({ default: m.BroadcastStudioView })));
const GameCalculatorsView = lazy(() => loadGameCalculatorsView().then((m) => ({ default: m.GameCalculatorsView })));
const QrCheckInView = lazy(() => loadQrCheckInView().then((m) => ({ default: m.QrCheckInView })));
const DesignPlayground = lazy(() => loadDesignPlayground().then((m) => ({ default: m.DesignPlayground })));
const TermsOfServiceView = lazy(() => loadTermsOfServiceView().then((m) => ({ default: m.TermsOfServiceView })));
const PrivacyPolicyView = lazy(() => loadPrivacyPolicyView().then((m) => ({ default: m.PrivacyPolicyView })));
const ContactModal = lazy(() => loadContactModal().then((m) => ({ default: m.ContactModal })));

const PAGE_PREFETCHERS: Partial<Record<PageKey, () => Promise<unknown>>> = {
  "Broadcast Studio": loadBroadcastStudioView,
  Events: loadEventsView,
  Tournaments: loadTournamentsView,
  Leaderboard: loadLeaderboardView,
  "AI Match Analyzer": loadScreenshotAnalyzerView,
  Matches: loadMatchesView,
  "Gaming stations": loadOfflineOperationsView,
  "QR Check In": loadQrCheckInView,
  Players: loadTeamsView,
  "Team & permissions": loadTeamsView,
  Calculators: loadGameCalculatorsView,
  Analytics: loadAnalyticsView,
  Settings: loadSettingsView,
  Playground: loadDesignPlayground,
  "Terms of Service": loadTermsOfServiceView,
  "Privacy Policy": loadPrivacyPolicyView,
};

function ViewLoadingFallback() {
  return (
    <div className="space-y-4 py-4" aria-busy="true" aria-label="Loading module">
      <div className="onyx-skeleton h-14 w-2/5 rounded-2xl" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="onyx-skeleton h-28 rounded-2xl" />
        <div className="onyx-skeleton h-28 rounded-2xl" />
        <div className="onyx-skeleton h-28 rounded-2xl" />
      </div>
      <div className="onyx-skeleton h-64 rounded-3xl" />
    </div>
  );
}
import { NotFoundView } from "./components/NotFoundView";
import { ThemeSelectorModal } from "./theme/ThemeSelectorModal";
import { useTheme } from "./theme/ThemeContext";
import { soundFX } from "./audio/soundFX";
import { NotificationDrawer, type NotificationNavigateTarget } from "./notifications/NotificationDrawer";
import {
  getNotifications,
  initNotificationStream,
  setNotificationConfig,
  type OnyxNotification,
} from "./notifications/notificationsStore";
import { PRESET_AVATARS, resolveAvatarSrc } from "./profile/avatarPresets";
import { AvatarCropModal } from "./profile/AvatarCropModal";
import { PlayerProfileModal } from "./profile/PlayerProfileModal";
import { openPlayerProfile, type PublicPlayerProfile } from "./profile/playerProfileStore";
import { GlobalSearch, type SearchPlayer } from "./components/GlobalSearch";
import { useAppearance } from "./design-system/AppearanceContext";
import { OnyxLogo } from "./components/OnyxLogo";
import { OnyxAnimatedLogo } from "./components/OnyxAnimatedLogo";
import { SpatialHeroEmblem } from "./components/SpatialHeroEmblem";
import { AccessDeniedView } from "./components/AccessDeniedView";
import { PasswordResetSection } from "./components/PasswordResetSection";
import {
  canCreateEvents,
  canCreateTournaments,
  canAccessBroadcast,
  canManageStaff,
  canAccessGamingStations,
  canAccessQrCheckIn,
  canAccessAnalytics,
  canAccessCalculators,
  canVerifyMatches,
  isParticipantOnly,
  getRoleBadgeLabel,
  getRequiredRoleDescription,
  normalizeRole,
  canAccessPage,
  type OrganisationRole,
  type PermissionContext,
} from "./auth/permissions";
import { BreadcrumbNav } from "./components/BreadcrumbNav";
import { CookieConsentBanner } from "./components/CookieConsentBanner";
import { StickyMobileCTA } from "./components/StickyMobileCTA";
import { trackEvent } from "./analytics/eventTracker";
import {
  Activity, ArrowLeft, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown,
  CircleHelp, Gamepad2, LayoutDashboard, LogOut, Menu, Search,
  Settings2, ShieldCheck, Swords, Trophy, Users, Zap, X, UserRound,
  LoaderCircle, Award, Radio, Scan, Phone, Mail,
  AlertCircle, Sparkles, Palette, Volume2, VolumeX, Calculator,
  MessageSquare, Upload, Trash2, Sun, Moon, Laptop,
  Scale, QrCode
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
  | "QR Check In"
  | "Calculators"
  | "Team & permissions"
  | "Analytics"
  | "Settings"
  | "Playground"
  | "Terms of Service"
  | "Privacy Policy";

type Profile = { displayName: string; gamerTag: string | null; bio: string | null; avatarUrl: string | null; gamingAccounts?: Record<string, string> };
type MeResponse = {
  user: { id: string; name: string; email: string; emailVerified: boolean };
  profile: Profile | null;
  memberships: Array<{
    id: string;
    organisationId: string;
    role: string;
    permissions?: string[];
    effectivePermissions?: string[];
    organisationName: string;
    organisationSlug: string;
  }>;
};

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
  "#qr-check-in": "QR Check In",
  "#qr-checkin": "QR Check In",
  "#calculators": "Calculators",
  "#game-calculators": "Calculators",
  "#team": "Team & permissions",
  "#team-&-permissions": "Team & permissions",
  "#analytics": "Analytics",
  "#settings": "Settings",
  "#playground": "Playground",
  "#terms-of-service": "Terms of Service",
  "#terms": "Terms of Service",
  "#privacy-policy": "Privacy Policy",
  "#privacy": "Privacy Policy",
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
  "QR Check In": "#qr-check-in",
  Calculators: "#calculators",
  "Team & permissions": "#team",
  Analytics: "#analytics",
  Settings: "#settings",
  Playground: "#playground",
  "Terms of Service": "#terms-of-service",
  "Privacy Policy": "#privacy-policy",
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
  "QR Check In": "ONYX DTU | QR Check In & Attendance",
  Calculators: "ONYX DTU | Game Rules & Tournament Calculators",
  "Team & permissions": "ONYX DTU | Organization Roles & Team",
  Analytics: "ONYX DTU | Performance Analytics & Reports",
  Settings: "ONYX DTU | Workspace Settings & Integrations",
  Playground: "ONYX DTU | Design System Playground",
  "Terms of Service": "ONYX DTU | Terms of Service & Tournament Agreement",
  "Privacy Policy": "ONYX DTU | Platform Privacy Policy & Data Protection",
};

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:8787";

export type WorkspaceLoadState = "loading" | "error" | "empty" | "ready";

export function resolveWorkspaceLoadState(input: {
  meLoading: boolean;
  meLoadError: string | null;
  hasMemberships: boolean;
}): WorkspaceLoadState {
  if (input.meLoading) return "loading";
  if (input.meLoadError) return "error";
  if (!input.hasMemberships) return "empty";
  return "ready";
}

export function unwrapTournamentsPayload<T = any>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (
    data &&
    typeof data === "object" &&
    Array.isArray((data as { tournaments?: unknown }).tournaments)
  ) {
    return (data as { tournaments: T[] }).tournaments;
  }
  return [];
}

export function formatFeaturedTournamentStatus(status?: string | null): string {
  switch (status) {
    case "in_progress":
      return "Live Bracket Active";
    case "registration_open":
      return "Registration Open";
    case "registration_closed":
      return "Registration Closed";
    case "ready":
      return "Bracket Ready";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    case "draft":
      return "Draft";
    default:
      return "No Active Tournament";
  }
}

function App() {
  const [health, setHealth] = useState<Health>("checking");
  const [databaseHealth, setDatabaseHealth] = useState<Health>("checking");
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [discordEnabled, setDiscordEnabled] = useState(false);

  const getInitialPage = (): PageKey => {
    if (typeof window !== "undefined") {
      const pathname = window.location.pathname.toLowerCase().replace(/\/$/, "");
      if (pathname === "/terms-of-service" || pathname === "/terms") return "Terms of Service";
      if (pathname === "/privacy-policy" || pathname === "/privacy") return "Privacy Policy";

      const hash = window.location.hash.toLowerCase();
      if (HASH_MAP[hash]) return HASH_MAP[hash];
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
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const mobileMoreRef = useRef<HTMLDivElement>(null);
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  useLayoutEffect(() => {
    if (!orgMenuOpen) return;
    const updatePos = () => {
      const rect = orgMenuRef.current?.getBoundingClientRect();
      if (!rect) return;
      setOrgPopoverPos({
        top: Math.round(rect.bottom + 8),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
      });
    };
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [orgMenuOpen]);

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
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);

  // Persist QR check-in / registration deep link (?joinTournament=<id> or ?joinEvent=<id>) across SignUp / SignIn / OAuth
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const joinTournamentId = params.get("joinTournament");
    const joinEventId = params.get("joinEvent");
    try {
      if (joinTournamentId) localStorage.setItem("onyx_pending_join_tournament", joinTournamentId);
      if (joinEventId) localStorage.setItem("onyx_pending_join_event", joinEventId);
    } catch {}
  }, []);

  const handleSelectEvent = (eventId: string, eventSlug?: string) => {
    setSelectedEventId(eventId);
    navigate("Events");
  };

  const handleSelectTournament = (tournamentId: string, tournamentSlug?: string) => {
    setSelectedTournamentId(tournamentId);
    navigate("Tournaments");
  };

  const handleSelectPlayer = (player: SearchPlayer) => {
    openPlayerProfile({
      userId: player.userId,
      displayName: player.displayName,
      gamerTag: player.gamerTag,
      avatarUrl: player.avatarUrl,
      bio: player.bio,
      role: player.role,
      gamingAccounts: player.gamingAccounts || undefined,
    });
  };
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchPanelRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const notificationDrawerRef = useRef<HTMLDivElement>(null);
  useAutoSlidingTabs();
  const {
    containerRef: topbarAppearanceRef,
    pillStyle: topbarAppearancePillStyle,
    animate: topbarAppearancePillAnimate,
  } = useSlidingPill(appearance);
  const orgMenuRef = useRef<HTMLDivElement>(null);
  const orgPopoverRef = useRef<HTMLDivElement>(null);
  const [orgPopoverPos, setOrgPopoverPos] = useState<{ top: number; left: number; width: number }>({
    top: 140,
    left: 28,
    width: 224,
  });
  const sidebarNavScrollRef = useRef<HTMLDivElement>(null);
  const hasMeasuredSidebarPillRef = useRef(false);
  const [sidebarPillAnimate, setSidebarPillAnimate] = useState(false);
  const [sidebarPillRect, setSidebarPillRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    visible: boolean;
  }>({ left: 0, top: 0, width: 0, height: 0, visible: false });

  const measureSidebarActivePill = useCallback(() => {
    const container = sidebarNavScrollRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLButtonElement>(".onyx-nav-item.active");
    if (!activeBtn) {
      setSidebarPillRect((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const cRect = container.getBoundingClientRect();
    const bRect = activeBtn.getBoundingClientRect();
    if (bRect.width === 0 || bRect.height === 0) return;

    setSidebarPillRect({
      left: bRect.left - cRect.left + container.scrollLeft,
      top: bRect.top - cRect.top + container.scrollTop,
      width: bRect.width,
      height: bRect.height,
      visible: true,
    });

    if (!hasMeasuredSidebarPillRef.current) {
      hasMeasuredSidebarPillRef.current = true;
      requestAnimationFrame(() => setSidebarPillAnimate(true));
    }
  }, []);

  useLayoutEffect(() => {
    measureSidebarActivePill();
  }, [page, sidebarHidden, mobileNavOpen, measureSidebarActivePill]);

  useEffect(() => {
    const container = sidebarNavScrollRef.current;
    if (!container) return;
    const onResize = () => measureSidebarActivePill();
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(container);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [measureSidebarActivePill]);

  useEffect(() => {
    if (searchOpen) {
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [searchOpen]);

  const [modal, setModal] = useState<"profile" | "help" | null>(null);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [meLoading, setMeLoading] = useState(false);
  const [meLoadError, setMeLoadError] = useState<string | null>(null);
  const [meReloadNonce, setMeReloadNonce] = useState(0);
  const [profileName, setProfileName] = useState("");
  const [gamerTag, setGamerTag] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [cropSourceSrc, setCropSourceSrc] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileCurrentPassword, setProfileCurrentPassword] = useState("");
  const [profileNewPassword, setProfileNewPassword] = useState("");
  const [profileConfirmPassword, setProfileConfirmPassword] = useState("");
  const [toast, setToast] = useState<{ text: string; type: "success" | "error" | "info" } | null>(null);
  const [matchNav, setMatchNav] = useState<{ tId?: string; mId?: string } | null>(null);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [publicProfileTarget, setPublicProfileTarget] = useState<PublicPlayerProfile | null>(null);
  const [sfxMuted, setSfxMuted] = useState(() => soundFX.isMuted());
  const { config } = useTheme();
  const { data: authSession, isPending: sessionPending } = authClient.useSession();

  const [selectedOrgId, setSelectedOrgId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("onyx_selected_org_id") || "";
    }
    return "";
  });

  // Global click-outside listener to automatically close popovers and dialogue menus (Fix 3)
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (searchOpen) {
        const inDesktop = searchRef.current && searchRef.current.contains(target);
        const inMobile =
          (mobileSearchRef.current && mobileSearchRef.current.contains(target)) ||
          (mobileSearchPanelRef.current && mobileSearchPanelRef.current.contains(target));
        if (!inDesktop && !inMobile) {
          setSearchOpen(false);
          setSearchText("");
        }
      }
      if (profileMenuOpen && profileRef.current && !profileRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
      if (
        notificationsOpen &&
        !(notificationsRef.current && notificationsRef.current.contains(target)) &&
        !(notificationDrawerRef.current && notificationDrawerRef.current.contains(target))
      ) {
        setNotificationsOpen(false);
      }
      if (
        orgMenuOpen &&
        !(orgMenuRef.current && orgMenuRef.current.contains(target)) &&
        !(orgPopoverRef.current && orgPopoverRef.current.contains(target))
      ) {
        setOrgMenuOpen(false);
      }
      if (mobileMoreOpen && mobileMoreRef.current && !mobileMoreRef.current.contains(target)) {
        setMobileMoreOpen(false);
      }
    };

    const handleEscKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setProfileMenuOpen(false);
        setMobileMoreOpen(false);
        setNotificationsOpen(false);
        setOrgMenuOpen(false);
        setContactModalOpen(false);
        setModal(null);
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
  }, [searchOpen, profileMenuOpen, mobileMoreOpen, notificationsOpen, orgMenuOpen]);

  // Maintain selected organisation synchronized with memberships
  useEffect(() => {
    if (!me) return;
    if (me.memberships && me.memberships.length > 0) {
      const match = me.memberships.find((m) => m.organisationId === selectedOrgId);
      if (!selectedOrgId || !match) {
        const fallback = me.memberships[0].organisationId;
        setSelectedOrgId(fallback);
        localStorage.setItem("onyx_selected_org_id", fallback);
      }
    } else if (selectedOrgId) {
      setSelectedOrgId("");
      localStorage.removeItem("onyx_selected_org_id");
    }
  }, [me, selectedOrgId]);

  // Derive active membership strictly from currently selected organisation
  const activeMembership = useMemo(() => {
    if (!me?.memberships || me.memberships.length === 0) return null;
    return me.memberships.find((m) => m.organisationId === selectedOrgId) || me.memberships[0];
  }, [me?.memberships, selectedOrgId]);

  // Derive active role and backend permissions
  const effectiveRole: OrganisationRole = useMemo(() => {
    return normalizeRole(activeMembership?.role);
  }, [activeMembership]);

  const permissionContext = useMemo<PermissionContext>(() => ({
    role: effectiveRole,
    permissions: activeMembership?.permissions,
    effectivePermissions: activeMembership?.effectivePermissions,
  }), [effectiveRole, activeMembership]);

  const currentRole = getRoleBadgeLabel(effectiveRole);
  const currentUserName =
    me?.profile?.displayName ||
    authSession?.user?.name ||
    authSession?.user?.email?.split("@")[0] ||
    "Competitor";
  const userInitials = currentUserName.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]?.toUpperCase()).join("") || "PL";
  const currentAvatarSrc = resolveAvatarSrc(avatarUrl ?? me?.profile?.avatarUrl);
  const currentOrg = activeMembership?.organisationName || (me ? "No organisation" : "ONYX-DTU");
  const currentOrgId = activeMembership?.organisationId || "";

  // Synchronize notifications with backend database & SSE real-time stream
  useEffect(() => {
    if (!authSession?.user?.id || !currentOrgId) {
      setNotificationConfig(apiUrl, undefined, undefined);
      return;
    }
    setNotificationConfig(apiUrl, currentOrgId, authSession.user.id);
    const cleanup = initNotificationStream(apiUrl, currentOrgId, authSession.user.id);
    return () => cleanup();
  }, [apiUrl, currentOrgId, authSession?.user?.id]);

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

  // Handle browser Back / Forward hash and pathname changes
  useEffect(() => {
    const handleUrlChange = () => {
      const pathname = window.location.pathname.toLowerCase().replace(/\/$/, "");
      if (pathname === "/terms-of-service" || pathname === "/terms") {
        setPage("Terms of Service");
        return;
      }
      if (pathname === "/privacy-policy" || pathname === "/privacy") {
        setPage("Privacy Policy");
        return;
      }
      const hash = window.location.hash.toLowerCase();
      if (HASH_MAP[hash] && HASH_MAP[hash] !== page) {
        setPage(HASH_MAP[hash]);
      }
    };
    window.addEventListener("hashchange", handleUrlChange);
    window.addEventListener("popstate", handleUrlChange);
    return () => {
      window.removeEventListener("hashchange", handleUrlChange);
      window.removeEventListener("popstate", handleUrlChange);
    };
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
    fetch(`${apiUrl}/api/config/auth`)
      .then(r => r.json())
      .then((c: { googleEnabled?: boolean; discordEnabled?: boolean }) => {
        setGoogleEnabled(Boolean(c.googleEnabled));
        setDiscordEnabled(Boolean(c.discordEnabled));
      })
      .catch(() => {
        setGoogleEnabled(false);
        setDiscordEnabled(false);
      });
    fetch(`${apiUrl}/health`).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(() => setHealth("online")).catch(() => setHealth("offline"));
    fetch(`${apiUrl}/health/db`).then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(() => setDatabaseHealth("online")).catch(() => setDatabaseHealth("offline"));
  }, []);

  useEffect(() => {
    if (!authSession) {
      setMe(null);
      setMeLoading(false);
      setMeLoadError(null);
      return;
    }
    let cancelled = false;
    setMeLoading(true);
    setMeLoadError(null);
    fetch(`${apiUrl}/api/me`, { credentials: "include" })
      .then(async r => { if (!r.ok) throw new Error("Could not load account details."); return r.json() as Promise<MeResponse>; })
      .then(data => {
        if (cancelled) return;
        setMe(data);
        setMeLoading(false);
        setMeLoadError(null);
        setProfileName(data.profile?.displayName ?? data.user.name);
        setGamerTag(data.profile?.gamerTag ?? "");
        setBio(data.profile?.bio ?? "");
        setAvatarUrl(data.profile?.avatarUrl ?? null);
        if (data.profile?.avatarUrl) localStorage.setItem("onyx_current_avatar", data.profile.avatarUrl);
      })
      .catch((err) => {
        if (cancelled) return;
        setMeLoading(false);
        setMeLoadError(err instanceof Error ? err.message : "Could not load account details.");
        setToast({ text: "Session active, but account details could not be loaded.", type: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [authSession?.user.id, meReloadNonce]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const dynamicWorkspaceNav = useMemo(() => {
    const items: Array<{ label: PageKey; icon: ElementType; isLive?: boolean }> = [
      { label: "Overview", icon: LayoutDashboard },
    ];
    if (canAccessBroadcast(permissionContext)) {
      items.push({ label: "Broadcast Studio", icon: Radio, isLive: true });
    }
    return items;
  }, [permissionContext]);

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
    if (canManageStaff(permissionContext)) {
      items.push({ label: "Team & permissions", icon: ShieldCheck });
    }
    return items;
  }, [permissionContext]);

  const dynamicOperationsNav = useMemo(() => {
    const items: Array<{ label: PageKey; icon: ElementType }> = [];
    if (canAccessGamingStations(permissionContext)) {
      items.push({ label: "Gaming stations", icon: Gamepad2 });
    }
    if (canAccessQrCheckIn(permissionContext)) {
      items.push({ label: "QR Check In", icon: QrCode });
    }
    if (canAccessCalculators(permissionContext)) {
      items.push({ label: "Calculators", icon: Calculator });
    }
    if (canAccessAnalytics(permissionContext)) {
      items.push({ label: "Analytics", icon: Activity });
    }
    return items;
  }, [permissionContext]);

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

  const isAccessRestricted = useMemo(() => {
    return !canAccessPage(permissionContext, page);
  }, [page, permissionContext]);

  // After Sign Up / Sign In / OAuth completes and org workspace is ready, redirect straight to the QR tournament or event
  useEffect(() => {
    if (!authSession || !currentOrgId || typeof window === "undefined") return;
    let pendingTournamentId: string | null = null;
    let pendingEventId: string | null = null;
    try {
      pendingTournamentId = localStorage.getItem("onyx_pending_join_tournament");
      pendingEventId = localStorage.getItem("onyx_pending_join_event");
    } catch {
      pendingTournamentId = null;
      pendingEventId = null;
    }
    const params = new URLSearchParams(window.location.search);
    const joinTournamentId = pendingTournamentId || params.get("joinTournament");
    const joinEventId = pendingEventId || params.get("joinEvent");
    if (!joinTournamentId && !joinEventId) return;
    try {
      localStorage.removeItem("onyx_pending_join_tournament");
      localStorage.removeItem("onyx_pending_join_event");
    } catch {}
    if (joinTournamentId) {
      setSelectedTournamentId(joinTournamentId);
      setPage("Tournaments");
    } else if (joinEventId) {
      setSelectedEventId(joinEventId);
      setPage("Events");
    }
    if (params.has("joinTournament") || params.has("joinEvent") || params.has("checkin")) {
      params.delete("joinTournament");
      params.delete("joinEvent");
      params.delete("checkin");
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
    }
  }, [authSession, currentOrgId]);

  if (typeof window !== "undefined" && window.location.search.includes("overlay=true")) {
    const params = new URLSearchParams(window.location.search);
    return (
      <OBSOverlayView
        organisationId={params.get("orgId") || currentOrgId}
        apiUrl={apiUrl}
        initialTournamentId={params.get("tId") || undefined}
        initialMatchId={params.get("mId") || undefined}
        mode={parseOverlayBgMode(params.get("mode"))}
      />
    );
  }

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

    // Track page navigation event
    trackEvent("page_view", { page: next });

    if (typeof document !== "undefined") {
      document.title = PAGE_TITLES[next] || `${next} | ONYX DTU`;
    }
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

  // PUBLIC LEGAL VIEWS (Accessible without requiring sign-in for Discord Verification & Players)
  if (page === "Terms of Service") {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <TermsOfServiceView
          onNavigateToPrivacy={() => navigate("Privacy Policy")}
          onNavigateToApp={() => navigate("Overview")}
        />
      </Suspense>
    );
  }

  if (page === "Privacy Policy") {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <PrivacyPolicyView
          onNavigateToTerms={() => navigate("Terms of Service")}
          onNavigateToApp={() => navigate("Overview")}
        />
      </Suspense>
    );
  }

  const hasResetToken = typeof window !== "undefined" && Boolean(
    new URLSearchParams(window.location.search).get("token") ||
    window.location.hash.includes("token=")
  );

  if (sessionPending && !hasResetToken) {
    return (
      <main className="auth-loading onyx-loading-screen">
        <div className="relative flex flex-col items-center justify-center">
          <OnyxAnimatedLogo
            size={88}
            variant="pulse"
            theme="spatial"
            speed={1.05}
          />
        </div>
        <p className="text-sm font-semibold tracking-wide text-[var(--onyx-text-secondary)] onyx-loading-text mt-2 text-center select-none">
          Loading your secure workspace...
        </p>
      </main>
    );
  }

  if (!authSession || hasResetToken) {
    return (
      <AuthPage
        googleEnabled={googleEnabled}
        discordEnabled={discordEnabled}
        onNavigateToTerms={() => navigate("Terms of Service")}
        onNavigateToPrivacy={() => navigate("Privacy Policy")}
      />
    );
  }

  async function saveProfile() {
    setSavingProfile(true);
    setProfileMessage("");
    try {
      // If a new password is typed, execute password change immediately
      if (profileNewPassword) {
        if (profileNewPassword.length < 8) {
          throw new Error("New password must be at least 8 characters long.");
        }
        if (profileNewPassword !== profileConfirmPassword) {
          throw new Error("New password and confirmation do not match.");
        }
        const pwRes = await authClient.changePassword({
          currentPassword: profileCurrentPassword || "",
          newPassword: profileNewPassword,
          revokeOtherSessions: false,
        });
        if (pwRes?.error) {
          throw new Error(`Password update failed: ${pwRes.error.message || "Failed to update password."}`);
        }
        setProfileCurrentPassword("");
        setProfileNewPassword("");
        setProfileConfirmPassword("");
      }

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
      soundFX.playRankUp();
      setProfileMessage("Profile and credentials saved successfully.");
      setToast({ text: "Your player profile and credentials have been updated.", type: "success" });
    } catch (error) {
      setProfileMessage(error instanceof Error ? error.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function signOut() {
    try {
      await authClient.signOut();
    } finally {
      localStorage.removeItem("onyx_selected_org_id");
      localStorage.removeItem("onyx_current_avatar");
      localStorage.removeItem("onyx_pending_join_tournament");
      localStorage.removeItem("onyx_pending_join_event");
      localStorage.removeItem("onyx_active_page");
      sessionStorage.removeItem("onyx_pending_join_tournament");
      sessionStorage.removeItem("onyx_pending_join_event");
      setSelectedOrgId("");
      setAvatarUrl(null);
      setMe(null);
      setMeLoading(false);
      setMeLoadError(null);
      setProfileMenuOpen(false);
    }
  }

  const renderNav = (items: ReadonlyArray<{ label: PageKey; icon: ElementType; isLive?: boolean }>) => items.map(({ label, icon: Icon, isLive }) => (
    <button
      key={label}
      type="button"
      className={`onyx-nav-item ${page === label ? "active" : ""}`}
      onMouseEnter={() => { PAGE_PREFETCHERS[label]?.(); }}
      onFocus={() => { PAGE_PREFETCHERS[label]?.(); }}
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
          <div className="onyx-brand shrink-0" onClick={() => navigate("Overview")} role="button" tabIndex={0} title="Return to Overview">
            <OnyxLogo size="md" showText={true} />
          </div>

          <div className="org-switch-wrap shrink-0 relative" ref={orgMenuRef} style={{ zIndex: orgMenuOpen ? 50 : 20 }}>
            <button type="button" className="onyx-org-switcher" onClick={() => setOrgMenuOpen(v => !v)} aria-expanded={orgMenuOpen}>
              <div className="onyx-org-avatar">
                {currentOrg.split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join("") || "OD"}
              </div>
              <div className="onyx-org-copy">
                <strong>{currentOrg}</strong>
                <small>{currentRole}</small>
              </div>
              <ChevronDown size={14} className="text-[var(--onyx-text-muted)]"/>
            </button>
            {orgMenuOpen && createPortal(
              <div
                ref={orgPopoverRef}
                className="onyx-floating-menu org-popover shadow-2xl"
                style={{
                  position: "fixed",
                  top: `${orgPopoverPos.top}px`,
                  left: `${orgPopoverPos.left}px`,
                  right: "auto",
                  width: `${orgPopoverPos.width}px`,
                  zIndex: 120,
                }}
              >
                <div className="px-2.5 py-2 border-b border-[var(--onyx-border-subtle)] mb-1.5">
                  <strong className="text-xs font-semibold text-[var(--onyx-text-primary)] block">Workspace Organisations</strong>
                  <span className="text-[10px] text-[var(--onyx-text-tertiary)] block mt-0.5">
                    {me?.memberships?.length ? `${me.memberships.length} active membership(s)` : "No active organisations assigned"}
                  </span>
                </div>
                {me?.memberships && me.memberships.length > 0 ? (
                  <div className="max-h-52 overflow-y-auto space-y-1 my-1 pr-1 onyx-tactile-scroll">
                    {me.memberships.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`w-full text-left p-2.5 rounded-2xl text-xs flex items-center justify-between transition cursor-pointer ${
                          m.organisationId === currentOrgId
                            ? "text-[var(--onyx-accent)] font-semibold"
                            : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] border border-transparent"
                        }`}
                        style={
                          m.organisationId === currentOrgId
                            ? {
                                background:
                                  "linear-gradient(180deg, color-mix(in srgb, var(--onyx-accent) 10%, transparent) 0%, color-mix(in srgb, var(--onyx-accent) 18%, transparent) 100%)",
                                border: "1px solid color-mix(in srgb, var(--onyx-accent) 42%, transparent)",
                                boxShadow:
                                  "inset 0 2px 5px color-mix(in srgb, var(--onyx-accent) 14%, transparent), inset 0 -1px 0.5px rgba(255,255,255,0.45)",
                              }
                            : undefined
                        }
                        onClick={() => {
                          soundFX.playClick();
                          setSelectedOrgId(m.organisationId);
                          localStorage.setItem("onyx_selected_org_id", m.organisationId);
                          setOrgMenuOpen(false);
                        }}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="truncate text-xs font-medium text-[var(--onyx-text-primary)]">{m.organisationName}</div>
                          <div className="text-[10px] opacity-75 font-mono text-[var(--onyx-text-tertiary)]">{getRoleBadgeLabel(m.role)}</div>
                        </div>
                        {m.organisationId === currentOrgId && <Check size={14} className="shrink-0 text-[var(--onyx-accent)] stroke-[2.5]" />}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--onyx-text-secondary)] px-2 py-1">
                    Your account is not assigned to an organisation yet.
                  </p>
                )}
                {canManageStaff(permissionContext) && (
                  <div className="pt-2 mt-1 border-t border-[var(--onyx-border-subtle)]">
                    <button
                      type="button"
                      className="onyx-btn-ghost w-full justify-between text-xs"
                      onClick={() => {
                        setOrgMenuOpen(false);
                        navigate("Team & permissions");
                      }}
                    >
                      <span>View team & permissions</span>
                      <ArrowUpRight size={13}/>
                    </button>
                  </div>
                )}
              </div>,
              document.body
            )}
          </div>

          {/* Section 7.1 Navigation Groups in Inset Scroll Container */}
          <div
            ref={sidebarNavScrollRef}
            className="onyx-sidebar-nav-scroll relative flex-1 overflow-y-auto overflow-x-hidden my-1 onyx-tactile-scroll"
          >
            {/* Shared Sliding 3D Liquid Glass Pill Indicator */}
            <div
              aria-hidden="true"
              className={`onyx-nav-sliding-pill ${sidebarPillAnimate ? "animate" : ""}`}
              style={{
                width: `${sidebarPillRect.width}px`,
                height: `${sidebarPillRect.height}px`,
                opacity: sidebarPillRect.visible ? 1 : 0,
                transform: `translate3d(${sidebarPillRect.left}px, ${sidebarPillRect.top}px, 0) scale(${sidebarPillRect.visible ? 1 : 0.96})`,
              }}
            />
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
          </div>

          <div className="onyx-sidebar-bottom shrink-0">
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
            <button type="button" className="onyx-back-btn onyx-mobile-hide hidden md:inline-flex" onClick={handleGoBack} title="Go back to previous page" aria-label="Go back">
              <ArrowLeft size={13} />
              <span>Back</span>
            </button>
            <div className="onyx-mobile-hide hidden md:flex items-center">
              <BreadcrumbNav
                items={[{ label: page, active: true }]}
                onNavigateHome={() => navigate("Overview")}
              />
            </div>
          </div>

          {/* Centered Quick Search Pill with Anchored Intelligent Dropdown */}
          <div className="flex-1 max-w-md mx-3 hidden md:block" ref={searchRef}>
            <GlobalSearch
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              searchOpen={searchOpen}
              onClose={() => setSearchOpen(false)}
              onOpen={() => setSearchOpen(true)}
              onSelectEvent={handleSelectEvent}
              onSelectTournament={handleSelectTournament}
              onSelectPlayer={handleSelectPlayer}
              onNavigatePage={(p) => navigate(p as PageKey)}
              dynamicNavItems={dynamicNavItems}
            />
          </div>

          <div className="onyx-topbar-actions">
            {/* Global API Connection Status (desktop only) */}
            <div className={`onyx-api-status onyx-mobile-hide hidden md:inline-flex ${health}`}>
              <span className="onyx-status-dot"/>
              <span className="hidden md:inline">
                {health === "checking" ? "Connecting" : health === "online" ? "API connected" : "API offline"}
              </span>
            </div>

            {/* Live Broadcast Header Badge: Staff & Broadcast Directors only (desktop only) */}
            {canAccessBroadcast(permissionContext) && (
              <button
                type="button"
                className="onyx-live-badge onyx-mobile-hide hidden md:inline-flex"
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

            {/* Contact Directorate Button (desktop only) */}
            <button
              type="button"
              className="onyx-icon-btn onyx-mobile-hide hidden md:inline-flex"
              title="Contact Us & DTU Directorate (WhatsApp / Instagram / Helplines)"
              aria-label="Contact DTU Esports Directorate"
              onClick={() => {
                soundFX.playClick();
                setContactModalOpen(true);
              }}
            >
              <Phone size={15} />
            </button>
            
            {/* Appearance Mode Quick Selector (Light / Dark / System — sliding liquid glass pill) */}
            <div
              ref={topbarAppearanceRef}
              className="onyx-appearance-selector onyx-mobile-hide hidden md:inline-flex"
              title="Appearance Mode"
            >
              <div
                aria-hidden="true"
                className={`onyx-nav-sliding-pill ${topbarAppearancePillAnimate ? "animate" : ""}`}
                style={topbarAppearancePillStyle}
              />
              <button
                type="button"
                data-pill-active={appearance === "light" ? "true" : "false"}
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
                data-pill-active={appearance === "dark" ? "true" : "false"}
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
                data-pill-active={appearance === "system" ? "true" : "false"}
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

            {/* Visual Theme Selector Button (visible on mobile & desktop) */}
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

            {/* Audio Sound FX Mute Toggle (desktop only) */}
            <button
              className={`onyx-icon-btn onyx-mobile-hide hidden md:inline-flex ${sfxMuted ? "opacity-40" : "text-[var(--onyx-highlight)]"}`}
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

                  <div className="pt-2 mt-1 border-t border-[var(--onyx-border-subtle)] px-2 pb-1">
                    <div className="text-[10px] uppercase font-bold text-[var(--onyx-text-tertiary)] flex items-center justify-between">
                      <span>ORGANISATION ROLE</span>
                      <span className="text-[9px] font-mono text-[var(--onyx-accent)]">{currentRole}</span>
                    </div>
                  </div>

                  <button type="button" className="danger-menu-item text-[var(--onyx-error)]" onClick={signOut}>
                    <LogOut size={13}/> Sign out
                  </button>
                </div>
              )}
            </div>

            {/* Mobile Borderless Overflow Chevron (sits to the right of Profile button) */}
            <div className="relative md:hidden" ref={mobileMoreRef}>
              <button
                type="button"
                aria-label="More actions"
                aria-expanded={mobileMoreOpen}
                onClick={() => {
                  soundFX.playClick();
                  setMobileMoreOpen((v) => !v);
                  setSearchOpen(false);
                  setNotificationsOpen(false);
                  setProfileMenuOpen(false);
                }}
                className="flex items-center justify-center w-6 h-8 border-0 bg-transparent p-0 text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] transition cursor-pointer"
              >
                <ChevronDown
                  size={16}
                  className={`transition-transform duration-200 ${mobileMoreOpen ? "rotate-180 text-[var(--onyx-accent)]" : ""}`}
                />
              </button>
              {mobileMoreOpen && (
                <div
                  className="onyx-floating-menu right-0 top-[calc(100%+10px)] z-50"
                  style={{ width: "220px", padding: "8px", display: "flex", flexDirection: "column", gap: "2px" }}
                >
                  <button
                    type="button"
                    style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 10px", borderRadius: "10px", textAlign: "left", whiteSpace: "nowrap" }}
                    onClick={() => {
                      soundFX.playClick();
                      setMobileMoreOpen(false);
                      handleGoBack();
                    }}
                  >
                    <ArrowLeft size={15} className="shrink-0" />
                    <span>Go Back</span>
                  </button>
                  {canAccessBroadcast(permissionContext) && (
                    <button
                      type="button"
                      style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 10px", borderRadius: "10px", textAlign: "left", whiteSpace: "nowrap" }}
                      onClick={() => {
                        soundFX.playClick();
                        setMobileMoreOpen(false);
                        navigate("Broadcast Studio");
                      }}
                    >
                      <Radio size={15} className="shrink-0" />
                      <span>Live Broadcast</span>
                    </button>
                  )}
                  <button
                    type="button"
                    style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 10px", borderRadius: "10px", textAlign: "left", whiteSpace: "nowrap" }}
                    onClick={() => {
                      soundFX.playClick();
                      setMobileMoreOpen(false);
                      setContactModalOpen(true);
                    }}
                  >
                    <Phone size={15} className="shrink-0" />
                    <span>Contact Directorate</span>
                  </button>
                  <button
                    type="button"
                    style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "9px 10px", borderRadius: "10px", textAlign: "left", whiteSpace: "nowrap" }}
                    onClick={() => {
                      const next = soundFX.toggleMute();
                      setSfxMuted(next);
                      if (!next) soundFX.playVictory();
                      setMobileMoreOpen(false);
                    }}
                  >
                    {sfxMuted ? <VolumeX size={15} className="shrink-0" /> : <Volume2 size={15} className="shrink-0" />}
                    <span>{sfxMuted ? "Unmute Sound FX" : "Mute Sound FX"}</span>
                  </button>
                  <div
                    className="mt-1 pt-2 border-t border-[var(--onyx-border)]"
                    style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 10px" }}
                  >
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--onyx-text-muted)]">Mode</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <button
                        type="button"
                        aria-label="Light mode"
                        onClick={() => { soundFX.playClick(); setAppearance("light"); }}
                        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "28px", height: "28px", padding: 0, borderRadius: "8px", border: 0, background: appearance === "light" ? "rgba(255,38,63,0.14)" : "transparent", cursor: "pointer" }}
                        className={appearance === "light" ? "text-[var(--onyx-accent)]" : "text-[var(--onyx-text-muted)]"}
                      >
                        <Sun size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label="Dark mode"
                        onClick={() => { soundFX.playClick(); setAppearance("dark"); }}
                        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "28px", height: "28px", padding: 0, borderRadius: "8px", border: 0, background: appearance === "dark" ? "rgba(255,38,63,0.14)" : "transparent", cursor: "pointer" }}
                        className={appearance === "dark" ? "text-[var(--onyx-accent)]" : "text-[var(--onyx-text-muted)]"}
                      >
                        <Moon size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label="System mode"
                        onClick={() => { soundFX.playClick(); setAppearance("system"); }}
                        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "28px", height: "28px", padding: 0, borderRadius: "8px", border: 0, background: appearance === "system" ? "rgba(255,38,63,0.14)" : "transparent", cursor: "pointer" }}
                        className={appearance === "system" ? "text-[var(--onyx-accent)]" : "text-[var(--onyx-text-muted)]"}
                      >
                        <Laptop size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile inline centered search box symmetrically above Command Centre */}
        <div ref={mobileSearchPanelRef} className="md:hidden px-3 pt-2 pb-1 max-w-md mx-auto w-full">
          <GlobalSearch
            organisationId={currentOrgId}
            apiUrl={apiUrl}
            searchOpen={searchOpen}
            onClose={() => setSearchOpen(false)}
            onOpen={() => setSearchOpen(true)}
            onSelectEvent={handleSelectEvent}
            onSelectTournament={handleSelectTournament}
            onSelectPlayer={handleSelectPlayer}
            onNavigatePage={(p) => navigate(p as PageKey)}
            dynamicNavItems={dynamicNavItems}
          />
        </div>

        {/* Global Live Ticker on Overview only or when needed */}
        {page === "Overview" && currentOrgId && (
          <AnnouncementsBanner
            organisationId={currentOrgId}
            apiUrl={apiUrl}
            userRole={effectiveRole}
            permissionContext={permissionContext}
          />
        )}

        {notificationsOpen && (
          <div ref={notificationDrawerRef}>
            <NotificationDrawer
              onClose={() => setNotificationsOpen(false)}
              onNavigate={(p) => navigate(p as PageKey)}
              onNavigateTarget={(target) => {
                if (target.tournamentId) {
                  setSelectedTournamentId(target.tournamentId);
                }
                if (target.matchId) {
                  setMatchNav({ tId: target.tournamentId, mId: target.matchId });
                }
                if (target.eventId) {
                  setSelectedEventId(target.eventId);
                }
                if (target.userId) {
                  openPlayerProfile({
                    userId: target.userId,
                    displayName: "Campus Player",
                  });
                }
                if (target.page) {
                  navigate(target.page as PageKey);
                }
              }}
              apiUrl={apiUrl}
              organisationId={currentOrgId}
            />
          </div>
        )}

        {/* MAIN ROUTE CONTENT */}
        <div key={page} className="onyx-page-content onyx-page-transition">
          {!currentOrgId && page !== "Calculators" && page !== "Playground" ? (
            (() => {
              const workspaceLoadState = resolveWorkspaceLoadState({
                meLoading: meLoading || (me === null && !meLoadError),
                meLoadError,
                hasMemberships: Boolean(currentOrgId),
              });
              if (workspaceLoadState === "loading") {
                return (
                  <section className="onyx-card p-8 flex items-center justify-center gap-3 text-sm text-[var(--onyx-text-secondary)]">
                    <LoaderCircle className="auth-spinner" size={18} />
                    <span>Loading your organisation workspace...</span>
                  </section>
                );
              }
              if (workspaceLoadState === "error") {
                return (
                  <section className="onyx-card p-8 max-w-xl mx-auto my-8 text-center space-y-4">
                    <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-red-500/10 text-[var(--onyx-error)] border border-red-500/20">
                      <AlertCircle size={22} />
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-lg font-bold text-[var(--onyx-text-primary)]">
                        Could not load your organisation workspace
                      </h2>
                      <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                        {meLoadError || "We could not retrieve your account and organisation memberships."}
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        className="onyx-btn-primary px-4 py-2 text-xs font-semibold"
                        onClick={() => setMeReloadNonce((n) => n + 1)}
                      >
                        Retry
                      </button>
                    </div>
                  </section>
                );
              }
              return (
                <section className="onyx-card p-8 max-w-xl mx-auto my-8 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[var(--theme-border)]">
                    <Users size={22} />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-lg font-bold text-[var(--onyx-text-primary)]">
                      No organisation assigned yet — ask an organiser to add you.
                    </h2>
                    <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                      Your account is active, but you are not currently a member of any esports organisation. Once an organiser adds your account, your events, tournaments, and matches will appear here.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      className="onyx-btn-secondary px-4 py-2 text-xs font-semibold"
                      onClick={() => setModal("profile")}
                    >
                      Edit Profile
                    </button>
                    <button
                      type="button"
                      className="onyx-btn-secondary px-4 py-2 text-xs font-semibold"
                      onClick={() => setModal("help")}
                    >
                      Contact Directorate
                    </button>
                  </div>
                </section>
              );
            })()
          ) : isAccessRestricted ? (
            <AccessDeniedView
              pageName={page}
              requiredRoleDesc={getRequiredRoleDescription(page)}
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
              permissionContext={permissionContext}
              currentUserName={currentUserName}
              onSelectEvent={handleSelectEvent}
              onNavigate={navigate}
            />
          ) : (
            <Suspense fallback={<ViewLoadingFallback />}>
              {page === "Broadcast Studio" ? (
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
              initialEventId={selectedEventId || undefined}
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
              initialTournamentId={selectedTournamentId || undefined}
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
              permissionContext={permissionContext}
              initialTournamentId={matchNav?.tId}
              initialMatchId={matchNav?.mId}
            />
          ) : page === "Gaming stations" ? (
            <OfflineOperationsView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              currentUserName={currentUserName}
              userRole={effectiveRole}
              userEmail={authSession?.user?.email}
            />
          ) : page === "QR Check In" ? (
            <QrCheckInView
              organisationId={currentOrgId}
              apiUrl={apiUrl}
              userRole={effectiveRole}
              onOpenTournament={(tId) => handleSelectTournament(tId)}
              onOpenEvent={(evId) => handleSelectEvent(evId)}
              onNavigateMatches={() => navigate("Matches")}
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
              onNavigateToEvents={() => navigate("Events")}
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
                  .then((r) => (r.ok ? r.json() : null))
                  .then((data) => {
                    if (!data?.user) return;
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
            </Suspense>
          )}

          {/* MINIMAL FOOTER */}
          <footer className="onyx-footer">
            <div className="onyx-footer-left">
              <span className="onyx-footer-brand">
                ONYX<span className="text-[var(--onyx-accent)]">.</span> PLATFORM
              </span>
              <span className="onyx-footer-sep">·</span>
              <span className="onyx-footer-sub">
                Delhi Technological University · Esports Operations
              </span>
            </div>
            <div className="onyx-footer-contacts">
              <button
                type="button"
                onClick={() => navigate("Terms of Service")}
                className="onyx-footer-link"
                title="Terms of Service & Tournament Agreement"
              >
                <Scale size={13} className="shrink-0" />
                <span>Terms</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("Privacy Policy")}
                className="onyx-footer-link"
                title="Platform Privacy Policy & Data Protection"
              >
                <ShieldCheck size={13} className="shrink-0" />
                <span>Privacy</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setContactModalOpen(true);
                }}
                className="onyx-footer-link"
                title="DTU WhatsApp & Directorate Directory"
              >
                <MessageSquare size={13} className="shrink-0" />
                <span>Helpline</span>
              </button>
              <a
                href="mailto:onyxplatforms.gg@gmail.com"
                className="onyx-footer-link"
                title="Official Platform Email"
              >
                <Mail size={13} className="shrink-0" />
                <span>onyxplatforms.gg@gmail.com</span>
              </a>
              <a
                href="https://wa.me/919319697392"
                target="_blank"
                rel="noopener noreferrer"
                className="onyx-footer-link"
                title="WhatsApp Only"
                aria-label="WhatsApp +91 93196 97392"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm0 18.14c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.24 8.24 0 01-1.26-4.37c0-4.54 3.7-8.24 8.25-8.24 4.54 0 8.24 3.7 8.24 8.24 0 4.55-3.7 8.23-8.24 8.23zm4.52-6.17c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.39-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.77-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.57.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.17-.48-.29z" />
                </svg>
                <span>+91 93196 97392</span>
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
                  {(me?.user?.emailVerified ?? authSession?.user?.emailVerified) ? (
                    <span className="verified-label"><Check size={12}/> Email verified</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--onyx-warning)]"><AlertCircle size={12}/> Email not verified</span>
                  )}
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
            <div
              className="p-3.5 rounded-2xl border mb-4 flex flex-col gap-3"
              style={{
                background: "linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(255, 255, 255, 0.03) 65%, rgba(255, 255, 255, 0.06) 100%)",
                borderColor: "rgba(255, 255, 255, 0.12)",
                boxShadow: "inset 0 2px 6px rgba(0, 0, 0, 0.30), inset 0 -1px 0.5px rgba(255, 255, 255, 0.14)",
                backdropFilter: "blur(12px)",
                WebkitBackdropFilter: "blur(12px)",
              }}
            >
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
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!file.type.startsWith("image/")) {
                        setProfileMessage("Please select a valid image file (PNG, JPG, or WebP).");
                        if (avatarFileInputRef.current) avatarFileInputRef.current.value = "";
                        return;
                      }
                      setAvatarUploading(true);
                      setProfileMessage("");
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          setCropSourceSrc(reader.result);
                        } else {
                          setProfileMessage("Failed to read image file.");
                        }
                        setAvatarUploading(false);
                        if (avatarFileInputRef.current) avatarFileInputRef.current.value = "";
                      };
                      reader.onerror = () => {
                        setProfileMessage("Failed to read image file.");
                        setAvatarUploading(false);
                        if (avatarFileInputRef.current) avatarFileInputRef.current.value = "";
                      };
                      reader.readAsDataURL(file);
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
              {cropSourceSrc && (
                <AvatarCropModal
                  imageSrc={cropSourceSrc}
                  onCancel={() => setCropSourceSrc(null)}
                  onConfirm={(croppedDataUrl) => {
                    setAvatarUrl(croppedDataUrl);
                    setCropSourceSrc(null);
                    soundFX.playRankUp();
                    setToast({
                      text: "Cropped photo ready! Remember to click 'Save profile'.",
                      type: "success",
                    });
                  }}
                />
              )}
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
                  onChange={e => setGamerTag(e.target.value.replace(/[^A-Za-z0-9\-_!@#%*/\\]/g, "").slice(0, 16))}
                  maxLength={16}
                  placeholder="e.g. Onyx#Pro99"
                />
                {(() => {
                  const isValidTag = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\-_!@#%*/\\])[A-Za-z0-9\-_!@#%*/\\]{6,16}$/.test(gamerTag);
                  return (
                    <span className={`text-[10px] mt-0.5 block ${isValidTag ? "text-[var(--onyx-success)]" : "text-[var(--onyx-warning)]"}`}>
                      {isValidTag
                        ? `✓ Valid unique handle: @${gamerTag}`
                        : "6-16 chars, Uppercase & Lowercase, 0-9, Special Symbols (-_!@#%*/\\), no spaces"}
                    </span>
                  );
                })()}
              </label>
              <label className="onyx-label">
                BIO
                <textarea className="onyx-textarea" value={bio} onChange={e => setBio(e.target.value)} maxLength={280} placeholder="Tell other players a little about yourself."/>
              </label>
            </div>

            {/* RESET PASSWORD & SECURITY OPTIONS */}
            <PasswordResetSection
              userEmail={authSession?.user?.email || me?.user?.email}
              currentPassword={profileCurrentPassword}
              setCurrentPassword={setProfileCurrentPassword}
              newPassword={profileNewPassword}
              setNewPassword={setProfileNewPassword}
              confirmPassword={profileConfirmPassword}
              setConfirmPassword={setProfileConfirmPassword}
              compact={true}
              onSuccess={(msg) => setToast({ text: msg, type: "success" })}
            />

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
              <div
                className="p-3.5 rounded-2xl border space-y-2"
                style={{
                  background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                  borderColor: "color-mix(in srgb, var(--onyx-text-primary) 12%, transparent)",
                }}
              >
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
                    Contact:{" "}
                    <a
                      href="https://wa.me/919319697392"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--onyx-success)] font-mono font-bold hover:underline"
                    >
                      +91 93196 97392 (WhatsApp Only)
                    </a>
                  </div>
                </div>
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
        <Suspense fallback={null}>
          <ContactModal
            isOpen={contactModalOpen}
            onClose={() => setContactModalOpen(false)}
            userRole={effectiveRole}
            userName={currentUserName}
            userEmail={authSession?.user?.email}
          />
        </Suspense>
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

      {/* Point 39: Sticky Mobile CTA */}
      <StickyMobileCTA
        activePage={page}
        onNavigate={(p) => navigate(p as PageKey)}
        isOrganiserOrAbove={canCreateTournaments(permissionContext)}
      />

      {/* Point 6: Cookie Consent Banner */}
      <CookieConsentBanner onOpenPrivacy={() => navigate("Privacy Policy")} />
    </div>
  );
}

/* =========================================================================
   OVERVIEW PAGE — ROLE-APPROPRIATE DASHBOARD & DATA VISIBILITY
   ========================================================================= */
function OverviewPage({
  currentOrg: _currentOrg,
  organisationId,
  apiUrl,
  health: _health,
  databaseHealth: _databaseHealth,
  userRole,
  permissionContext,
  currentUserName,
  onSelectEvent,
  onNavigate,
}: {
  currentOrg: string;
  organisationId: string;
  apiUrl: string;
  health: Health;
  databaseHealth: Health;
  userRole: OrganisationRole;
  permissionContext?: PermissionContext;
  currentUserName: string;
  onSelectEvent: (eventId: string, eventSlug?: string) => void;
  onNavigate: (page: PageKey) => void;
}) {
  const role = normalizeRole(userRole);
  const ctx: PermissionContext = permissionContext || { role };
  const canCreate = canCreateTournaments(ctx);
  const canBroadcast = canAccessBroadcast(ctx);
  const canStaff = canManageStaff(ctx);
  const canVerify = canVerifyMatches(ctx);
  const isParticipant = isParticipantOnly(ctx);
  const isVolunteer = role === "volunteer";
  const isReferee = role === "referee";
  const isOrganiser = role === "organiser";
  const isAdmin = role === "admin";
  const isOwner = role === "owner";

  const [stats, setStats] = useState<{
    activeEvents: number;
    registeredPlayers: number;
    completedMatches: number;
    liveTournaments: number;
    recentEvents: any[];
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [participantStats, setParticipantStats] = useState<{
    myTeamsCount: number;
    myRegistrationsCount: number;
  }>({
    myTeamsCount: 0,
    myRegistrationsCount: 0,
  });

  const [tournaments, setTournaments] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    if (!organisationId) {
      setTournaments([]);
      setEvents([]);
      setStats({
        activeEvents: 0,
        registeredPlayers: 0,
        completedMatches: 0,
        liveTournaments: 0,
        recentEvents: [],
      });
      setParticipantStats({ myTeamsCount: 0, myRegistrationsCount: 0 });
      setDataLoading(false);
      setStatsLoading(false);
      return;
    }

    let isMounted = true;
    const controller = new AbortController();
    setDataLoading(true);

    // Fetch tournaments list (viewable across all roles)
    fetch(`${apiUrl}/api/organisations/${organisationId}/tournaments`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : { tournaments: [] }))
      .then((data) => {
        if (isMounted) setTournaments(unwrapTournamentsPayload(data));
      })
      .catch(() => {});

    // Fetch events list (viewable across all roles)
    fetch(`${apiUrl}/api/organisations/${organisationId}/events`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : { events: [] }))
      .then((data) => {
        if (isMounted && Array.isArray(data.events)) setEvents(data.events);
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setDataLoading(false);
      });

    // Staff Operational and Executive Dashboard data
    if (!isParticipant) {
      setStatsLoading(true);
      fetch(`${apiUrl}/api/organisations/${organisationId}/analytics/overview`, {
        credentials: "include",
        signal: controller.signal,
      })
        .then((r) => {
          if (!r.ok) throw new Error("Analytics unavailable");
          return r.json();
        })
        .then((res) => {
          if (isMounted && res.counts) {
            setStats({
              activeEvents: res.counts.activeEvents ?? 0,
              registeredPlayers: res.counts.registeredPlayers ?? 0,
              completedMatches: res.counts.completedMatches ?? 0,
              liveTournaments: res.counts.liveTournaments ?? 0,
              recentEvents: res.recentEvents || [],
            });
          }
        })
        .catch(() => {
          if (isMounted && !controller.signal.aborted) {
            setStats({
              activeEvents: 0,
              registeredPlayers: 0,
              completedMatches: 0,
              liveTournaments: 0,
              recentEvents: [],
            });
          }
        })
        .finally(() => {
          if (isMounted) setStatsLoading(false);
        });
    } else {
      // Participant-only player data (no administrative analytics exposed)
      setStatsLoading(true);
      Promise.all([
        fetch(`${apiUrl}/api/organisations/${organisationId}/my-teams`, {
          credentials: "include",
          signal: controller.signal,
        })
          .then((r) => (r.ok ? r.json() : { teams: [] }))
          .catch(() => ({ teams: [] })),
        fetch(`${apiUrl}/api/organisations/${organisationId}/my-registrations`, {
          credentials: "include",
          signal: controller.signal,
        })
          .then((r) => (r.ok ? r.json() : { registrations: [] }))
          .catch(() => ({ registrations: [] })),
      ])
        .then(([teamsRes, regRes]) => {
          if (isMounted) {
            setParticipantStats({
              myTeamsCount: Array.isArray(teamsRes.teams) ? teamsRes.teams.length : 0,
              myRegistrationsCount: Array.isArray(regRes.registrations) ? regRes.registrations.length : 0,
            });
          }
        })
        .finally(() => {
          if (isMounted) setStatsLoading(false);
        });
    }

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [organisationId, userRole, isParticipant]);

  const { resolvedAppearance } = useAppearance();
  const { currentTheme, config } = useTheme();

  const featuredTournament = useMemo(() => {
    if (tournaments.length === 0) return null;
    return (
      tournaments.find((t) => t.status === "in_progress") ||
      tournaments.find((t) => t.status === "registration_open") ||
      tournaments[0]
    );
  }, [tournaments]);

  const upcomingEvents = useMemo(() => {
    return events.slice(0, 3);
  }, [events]);

  return (
    <div className="flex flex-col gap-6">
      {/* 1. HERO SECTION: ADAPTIVE SPATIAL COMMAND CENTRE / PLAYER ARENA */}
      <section className="onyx-hero-card order-1">
        {/* Contextual Hero Artwork (hidden on default theme where animated SpatialHeroEmblem is shown) */}
        {config.bgImage && !config.bgImage.includes("theme-default") && (
          <div className="onyx-hero-visual-area">
            <img
              src={config.bgImage}
              alt={config.name || "ONYX Esports Command Centre"}
              className="w-full h-full object-cover"
              loading="lazy"
              decoding="async"
            />
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[rgba(255,38,63,0.12)] border border-[rgba(255,38,63,0.28)]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF263F] animate-pulse" />
              <span className="text-[10px] font-mono font-bold tracking-widest text-[#FF263F] uppercase">
                {isParticipant
                  ? "COMPETITOR ARENA"
                  : isVolunteer
                  ? "CAMPUS OPERATIONS DESK"
                  : isReferee
                  ? "OFFICIAL MATCH DESK"
                  : isOrganiser
                  ? "TOURNAMENT OPERATIONS"
                  : "COMMAND CENTRE"}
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
              ) : isReferee ? (
                <>
                  Official{" "}
                  <span className="text-[#FF263F]">
                    match control desk.
                  </span>
                </>
              ) : isOrganiser ? (
                <>
                  Tournament{" "}
                  <span className="text-[#FF263F]">
                    command centre.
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
                : isReferee
                ? "Inspect active fixtures, verify player score proofs, resolve dispute tickets, and enforce fair play."
                : isOrganiser
                ? "Create and publish events, schedule tournament brackets, verify results, and monitor campus competitions."
                : "Manage events, tournaments, teams, and your esports gaming community — all in one place."}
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
              ) : isVolunteer ? (
                <>
                  <button
                    type="button"
                    className="onyx-btn-primary px-5 py-2.5 text-xs font-bold"
                    onClick={() => onNavigate("Gaming stations")}
                  >
                    Gaming Stations Desk →
                  </button>
                  <button
                    type="button"
                    className="onyx-btn-secondary px-4 py-2.5 text-xs font-semibold"
                    onClick={() => onNavigate("Matches")}
                  >
                    Match Fixtures
                  </button>
                  <button
                    type="button"
                    className="onyx-btn-secondary px-4 py-2.5 text-xs font-semibold"
                    onClick={() => onNavigate("Players")}
                  >
                    Player Directory
                  </button>
                </>
              ) : isReferee ? (
                <>
                  <button
                    type="button"
                    className="onyx-btn-primary px-5 py-2.5 text-xs font-bold"
                    onClick={() => onNavigate("Matches")}
                  >
                    Verify Matches →
                  </button>
                  <button
                    type="button"
                    className="onyx-btn-secondary px-4 py-2.5 text-xs font-semibold"
                    onClick={() => onNavigate("AI Match Analyzer")}
                  >
                    Dispute Tickets
                  </button>
                  <button
                    type="button"
                    className="onyx-btn-secondary px-4 py-2.5 text-xs font-semibold"
                    onClick={() => onNavigate("Tournaments")}
                  >
                    Live Tournaments
                  </button>
                </>
              ) : (
                <>
                  {canCreate && (
                    <button
                      type="button"
                      className="onyx-btn-primary px-5 py-2.5 text-xs font-bold"
                      onClick={() => onNavigate("Tournaments")}
                    >
                      + Create Tournament
                    </button>
                  )}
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
                  {canStaff && (
                    <button
                      type="button"
                      className="onyx-btn-secondary px-4 py-2.5 text-xs font-semibold"
                      onClick={() => onNavigate("Team & permissions")}
                    >
                      Staff & Permissions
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

      {/* 2. 4 SPATIAL BENTO STAT KPI TILES (Role-Specific & Data-Driven) */}
      <section className="onyx-stats-grid order-3 lg:order-2">
        {isParticipant ? (
          <>
            {/* Participant KPI 1: My Tournaments */}
            <div
              className="onyx-stat-card-spatial"
              onClick={() => onNavigate("Tournaments")}
              role="button"
              tabIndex={0}
            >
              <div className="stat-icon-wrapper purple">
                <Trophy size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
                  My Registered Tournaments
                </div>
                <div className="flex items-center justify-between mt-1">
                  <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                    {statsLoading ? "—" : participantStats.myRegistrationsCount}
                  </div>
                  <span className="text-[11px] font-bold text-[#A855F7]">Active</span>
                </div>
              </div>
            </div>

            {/* Participant KPI 2: Available Tournaments */}
            <div
              className="onyx-stat-card-spatial"
              onClick={() => onNavigate("Tournaments")}
              role="button"
              tabIndex={0}
            >
              <div className="stat-icon-wrapper red">
                <Gamepad2 size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
                  Available Tournaments
                </div>
                <div className="flex items-center justify-between mt-1">
                  <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                    {dataLoading ? "—" : tournaments.length}
                  </div>
                  <span className="onyx-nav-live-pill">OPEN</span>
                </div>
              </div>
            </div>

            {/* Participant KPI 3: My Teams */}
            <div
              className="onyx-stat-card-spatial"
              onClick={() => onNavigate("Players")}
              role="button"
              tabIndex={0}
            >
              <div className="stat-icon-wrapper cyan">
                <Users size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
                  My Esports Teams
                </div>
                <div className="flex items-center justify-between mt-1">
                  <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                    {statsLoading ? "—" : participantStats.myTeamsCount}
                  </div>
                  <span className="text-[11px] font-bold text-[#38BDF8]">Rosters</span>
                </div>
              </div>
            </div>

            {/* Participant KPI 4: Campus Leaderboard */}
            <div
              className="onyx-stat-card-spatial"
              onClick={() => onNavigate("Leaderboard")}
              role="button"
              tabIndex={0}
            >
              <div className="stat-icon-wrapper emerald">
                <Award size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
                  Campus Leaderboard
                </div>
                <div className="flex items-center justify-between mt-1">
                  <div className="text-base sm:text-lg font-black text-[var(--onyx-text-primary)] tracking-tight">
                    Power Rankings
                  </div>
                  <span className="text-[11px] font-bold text-[#00D69A]">View Elo →</span>
                </div>
              </div>
            </div>
          </>
        ) : isVolunteer ? (
          <>
            {/* Volunteer KPI 1: Stations */}
            <div
              className="onyx-stat-card-spatial"
              onClick={() => onNavigate("Gaming stations")}
              role="button"
              tabIndex={0}
            >
              <div className="stat-icon-wrapper purple">
                <Gamepad2 size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
                  Gaming Stations Desk
                </div>
                <div className="flex items-center justify-between mt-1">
                  <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                    Arena Desk
                  </div>
                  <span className="text-[11px] font-bold text-[#A855F7]">Active</span>
                </div>
              </div>
            </div>

            {/* Volunteer KPI 2: Live Tournaments */}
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
                    {statsLoading ? "—" : (stats?.liveTournaments ?? tournaments.length)}
                  </div>
                  <span className="onyx-nav-live-pill">LIVE</span>
                </div>
              </div>
            </div>

            {/* Volunteer KPI 3: Campus Events */}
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
                    {statsLoading ? "—" : (stats?.activeEvents ?? events.length)}
                  </div>
                  <span className="text-[11px] font-bold text-[#38BDF8]">Fixtures</span>
                </div>
              </div>
            </div>

            {/* Volunteer KPI 4: Player Check-ins */}
            <div
              className="onyx-stat-card-spatial"
              onClick={() => onNavigate("Gaming stations")}
              role="button"
              tabIndex={0}
            >
              <div className="stat-icon-wrapper emerald">
                <Check size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
                  Attendance & Check-in
                </div>
                <div className="flex items-center justify-between mt-1">
                  <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                    Check-in Desk
                  </div>
                  <span className="text-[11px] font-bold text-[#00D69A]">Online</span>
                </div>
              </div>
            </div>
          </>
        ) : isReferee ? (
          <>
            {/* Referee KPI 1: Live Tournaments */}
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
                    {statsLoading ? "—" : (stats?.liveTournaments ?? tournaments.length)}
                  </div>
                  <span className="onyx-nav-live-pill">LIVE</span>
                </div>
              </div>
            </div>

            {/* Referee KPI 2: Completed Matches */}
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
                    {statsLoading ? "—" : (stats?.completedMatches ?? 0)}
                  </div>
                  <span className="text-[11px] font-bold text-[#00D69A]">Verified</span>
                </div>
              </div>
            </div>

            {/* Referee KPI 3: Match Desk */}
            <div
              className="onyx-stat-card-spatial"
              onClick={() => onNavigate("Matches")}
              role="button"
              tabIndex={0}
            >
              <div className="stat-icon-wrapper cyan">
                <Swords size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
                  Match Operations
                </div>
                <div className="flex items-center justify-between mt-1">
                  <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                    Scoring Desk
                  </div>
                  <span className="text-[11px] font-bold text-[#38BDF8]">Open</span>
                </div>
              </div>
            </div>

            {/* Referee KPI 4: AI Dispute Verifications */}
            <div
              className="onyx-stat-card-spatial"
              onClick={() => onNavigate("AI Match Analyzer")}
              role="button"
              tabIndex={0}
            >
              <div className="stat-icon-wrapper purple">
                <Scan size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-[var(--onyx-text-secondary)] font-medium">
                  Dispute Verification Desk
                </div>
                <div className="flex items-center justify-between mt-1">
                  <div className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
                    AI Proofs
                  </div>
                  <span className="text-[11px] font-bold text-[#A855F7]">Active</span>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Owner/Admin/Organiser KPI 1: Registered Players */}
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
                    {statsLoading ? "—" : (stats?.registeredPlayers ?? 0)}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#00D69A]">Active</span>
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
                    {statsLoading ? "—" : (stats?.liveTournaments ?? tournaments.length)}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="onyx-nav-live-pill">LIVE</span>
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
                    {statsLoading ? "—" : (stats?.activeEvents ?? events.length)}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#38BDF8]">Scheduled</span>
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
                    {statsLoading ? "—" : (stats?.completedMatches ?? 0)}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#00D69A]">Verified</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </section>

      {/* 3. ROW 3 BENTO: FEATURED TOURNAMENT (Left) & ROLE-SPECIFIC QUICK ACTIONS (Right) */}
      <div className="contents lg:grid lg:grid-cols-12 lg:gap-5 lg:order-3">
        {/* FEATURED TOURNAMENT CARD (60% width) */}
        <section className="order-2 lg:order-none lg:col-span-7 onyx-featured-banner flex flex-col justify-between">
          <div className="space-y-3 relative z-10">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[rgba(245,166,35,0.14)] text-[#F5A623] border border-[rgba(245,166,35,0.3)]">
              ★ FEATURED TOURNAMENT
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--onyx-text-primary)] tracking-tight">
              {featuredTournament ? featuredTournament.name : "DTU Collegiate Esports Arena"}
            </h2>

            <div className="flex items-center gap-3 text-xs text-[var(--onyx-text-secondary)] flex-wrap">
              <span className="flex items-center gap-1.5">
                <CalendarDays size={13} className="text-[#FF263F]" />
                {featuredTournament?.status === "in_progress"
                  ? "Live Competition"
                  : featuredTournament
                  ? "DTU Campus Calendar"
                  : "Arena Schedule"}
              </span>
              <span>·</span>
              <span className="flex items-center gap-1.5">
                <Gamepad2 size={13} className="text-[#FF263F]" />
                {featuredTournament ? (featuredTournament.game || "Campus Bracket") : "DTU LAN Arena"}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-[#00D69A] bg-[rgba(0,214,154,0.12)] border border-[rgba(0,214,154,0.25)]">
                ● {formatFeaturedTournamentStatus(featuredTournament?.status)}
              </span>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                className="onyx-btn-primary px-4 py-2 text-xs font-bold"
                onClick={() => onNavigate("Tournaments")}
              >
                View Tournaments →
              </button>
              <button
                type="button"
                className="onyx-btn-secondary px-4 py-2 text-xs font-semibold"
                onClick={() => onNavigate("Leaderboard")}
              >
                Campus Standings
              </button>
            </div>
          </div>
        </section>

        {/* QUICK ACTIONS CARD (40% width) — ROLE SPECIFIC */}
        <section className="order-4 lg:order-none lg:col-span-5 onyx-card p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <Zap size={15} className="text-[#FF263F]" />
              Quick Actions
            </h3>
            <span className="text-[10px] font-mono text-[var(--onyx-text-tertiary)] uppercase font-semibold">
              {getRoleBadgeLabel(role)}
            </span>
          </div>

          <div className="onyx-quick-actions-grid">
            {isParticipant ? (
              <>
                {/* Participant Action 1: Browse Tournaments (Red) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-red"
                  onClick={() => onNavigate("Tournaments")}
                >
                  <Trophy size={20} />
                  <span>Browse Tournaments</span>
                </button>

                {/* Participant Action 2: Leaderboard (Amber) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-amber"
                  onClick={() => onNavigate("Leaderboard")}
                >
                  <Award size={20} />
                  <span>Campus Rankings</span>
                </button>

                {/* Participant Action 3: AI Screenshot Proofs (Cyan) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-emerald"
                  onClick={() => onNavigate("AI Match Analyzer")}
                >
                  <Scan size={20} />
                  <span>Submit Proof</span>
                </button>

                {/* Participant Action 4: My Teams (Purple) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-purple"
                  onClick={() => onNavigate("Players")}
                >
                  <Users size={20} />
                  <span>My Teams</span>
                </button>
              </>
            ) : isVolunteer ? (
              <>
                {/* Volunteer Action 1: Gaming Stations (Purple) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-purple"
                  onClick={() => onNavigate("Gaming stations")}
                >
                  <Gamepad2 size={20} />
                  <span>Station Desk</span>
                </button>

                {/* Volunteer Action 2: Check-in (Emerald) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-emerald"
                  onClick={() => onNavigate("Gaming stations")}
                >
                  <Check size={20} />
                  <span>Player Check-in</span>
                </button>

                {/* Volunteer Action 3: Matches (Red) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-red"
                  onClick={() => onNavigate("Matches")}
                >
                  <Swords size={20} />
                  <span>Match Schedule</span>
                </button>

                {/* Volunteer Action 4: Player Directory (Amber) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-amber"
                  onClick={() => onNavigate("Players")}
                >
                  <Users size={20} />
                  <span>Player Directory</span>
                </button>
              </>
            ) : isReferee ? (
              <>
                {/* Referee Action 1: Verify Matches (Emerald) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-emerald"
                  onClick={() => onNavigate("Matches")}
                >
                  <ShieldCheck size={20} />
                  <span>Verify Matches</span>
                </button>

                {/* Referee Action 2: Live Matches (Red) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-red"
                  onClick={() => onNavigate("Matches")}
                >
                  <Swords size={20} />
                  <span>Live Fixtures</span>
                </button>

                {/* Referee Action 3: AI Screenshot Analyzer (Cyan) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-purple"
                  onClick={() => onNavigate("AI Match Analyzer")}
                >
                  <Scan size={20} />
                  <span>Dispute Review</span>
                </button>

                {/* Referee Action 4: Tournaments (Amber) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-amber"
                  onClick={() => onNavigate("Tournaments")}
                >
                  <Trophy size={20} />
                  <span>Tournament Brackets</span>
                </button>
              </>
            ) : isOrganiser ? (
              <>
                {/* Organiser Action 1: Start Broadcast (Red) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-red"
                  onClick={() => onNavigate("Broadcast Studio")}
                >
                  <Radio size={20} />
                  <span>Start Broadcast</span>
                </button>

                {/* Organiser Action 2: Create Tournament (Purple) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-purple"
                  onClick={() => onNavigate("Tournaments")}
                >
                  <CalendarDays size={20} />
                  <span>Create Tournament</span>
                </button>

                {/* Organiser Action 3: Verify Matches (Emerald) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-emerald"
                  onClick={() => onNavigate("Matches")}
                >
                  <ShieldCheck size={20} />
                  <span>Verify Matches</span>
                </button>

                {/* Organiser Action 4: Manage Tournaments (Amber) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-amber"
                  onClick={() => onNavigate("Tournaments")}
                >
                  <Trophy size={20} />
                  <span>Tournaments</span>
                </button>
              </>
            ) : (
              <>
                {/* Owner/Admin Action 1: Start Broadcast (Red) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-red"
                  onClick={() => onNavigate("Broadcast Studio")}
                >
                  <Radio size={20} />
                  <span>Start Broadcast</span>
                </button>

                {/* Owner/Admin Action 2: Create Tournament (Purple) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-purple"
                  onClick={() => onNavigate("Tournaments")}
                >
                  <CalendarDays size={20} />
                  <span>Create Tournament</span>
                </button>

                {/* Owner/Admin Action 3: Verify Matches (Emerald) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-emerald"
                  onClick={() => onNavigate("Matches")}
                >
                  <ShieldCheck size={20} />
                  <span>Verify Matches</span>
                </button>

                {/* Owner/Admin Action 4: Staff & Permissions (Amber) */}
                <button
                  type="button"
                  className="onyx-action-tile onyx-action-tile-amber"
                  onClick={() => onNavigate("Team & permissions")}
                >
                  <ShieldCheck size={20} />
                  <span>Staff & Roles</span>
                </button>
              </>
            )}
          </div>
        </section>
      </div>

      {/* 4. ROW 4 BENTO: UPCOMING EVENTS (Left) & RECENT OPERATIONAL ACTIVITY (Right) */}
      <div className="order-5 lg:order-4 grid grid-cols-1 lg:grid-cols-2 gap-5">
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
            {dataLoading ? (
              <div className="p-4 text-center text-xs text-[var(--onyx-text-tertiary)]">
                Loading campus events...
              </div>
            ) : upcomingEvents.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--onyx-text-secondary)] border border-dashed border-[var(--onyx-border)] rounded-xl">
                No upcoming events scheduled yet.
              </div>
            ) : (
              upcomingEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] hover:border-[#FF263F] transition-all cursor-pointer group"
                  onClick={() => onSelectEvent(evt.id, evt.slug)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-[rgba(6,182,212,0.12)] border border-[rgba(6,182,212,0.25)] flex items-center justify-center shrink-0">
                      <CalendarDays size={18} className="text-[#06B6D4]" />
                    </div>
                    <div className="min-w-0">
                      <strong className="text-xs font-bold text-[var(--onyx-text-primary)] block truncate group-hover:text-[#FF263F] transition-colors">
                        {evt.name}
                      </strong>
                      <div className="flex items-center gap-2 text-[10px] text-[var(--onyx-text-secondary)] mt-0.5">
                        <span>{evt.mode ? evt.mode.toUpperCase() : "LAN"}</span>
                        <span>·</span>
                        <span>{evt.venueName || "DTU Campus"}</span>
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold text-[#00D69A] bg-[rgba(0,214,154,0.12)] border border-[rgba(0,214,154,0.25)] px-2.5 py-0.5 rounded-full capitalize">
                    {evt.status ? evt.status.replace("_", " ") : "Scheduled"}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* RECENT OPERATIONAL ACTIVITY LIST */}
        <section className="onyx-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <Activity size={15} className="text-[#00D69A]" />
              {isParticipant ? "Arena Status & Activity" : "Recent Operational Activity"}
            </h3>
            {!isParticipant && (
              <button
                type="button"
                className="text-xs text-[#00D69A] hover:underline font-semibold cursor-pointer bg-transparent border-0"
                onClick={() => onNavigate("Matches")}
              >
                View Matches →
              </button>
            )}
          </div>

          <div className="space-y-3">
            {stats?.recentEvents && stats.recentEvents.length > 0 ? (
              stats.recentEvents.slice(0, 4).map((item, idx) => {
                const targetId = (item as { id?: string }).id;
                const targetSlug = (item as { slug?: string }).slug;
                return (
                  <button
                    key={targetId || idx}
                    type="button"
                    onClick={() => {
                      if (targetId) {
                        onSelectEvent(targetId, targetSlug);
                      } else {
                        onNavigate("Events");
                      }
                    }}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--onyx-bg-elevated)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--onyx-accent)] transition-colors cursor-pointer bg-transparent border-0 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-[rgba(0,214,154,0.12)] text-[#00D69A] flex items-center justify-center shrink-0">
                        <Trophy size={14} />
                      </div>
                      <span className="text-xs text-[var(--onyx-text-primary)] group-hover:text-[var(--onyx-accent)] truncate font-medium transition-colors">
                        {item.name || "Collegiate Tournament Event"}
                      </span>
                    </div>
                    <span className="text-[10px] text-[var(--onyx-text-tertiary)] group-hover:text-[var(--onyx-accent)] shrink-0 ml-2 transition-colors">
                      Open →
                    </span>
                  </button>
                );
              })
            ) : (
              <>
                <div className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--onyx-bg-elevated)] transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[rgba(0,214,154,0.12)] text-[#00D69A] flex items-center justify-center shrink-0">
                      <Check size={14} />
                    </div>
                    <span className="text-xs text-[var(--onyx-text-primary)] truncate font-medium">
                      Campus LAN Arena and Gaming Stations online
                    </span>
                  </div>
                  <span className="text-[10px] text-[var(--onyx-text-tertiary)] shrink-0 ml-2">Active</span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--onyx-bg-elevated)] transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[rgba(56,189,248,0.12)] text-[#38BDF8] flex items-center justify-center shrink-0">
                      <ShieldCheck size={14} />
                    </div>
                    <span className="text-xs text-[var(--onyx-text-primary)] truncate font-medium">
                      Fair-play verification and bracket engine synchronized
                    </span>
                  </div>
                  <span className="text-[10px] text-[var(--onyx-text-tertiary)] shrink-0 ml-2">Active</span>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--onyx-bg-elevated)] transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[rgba(255,38,63,0.12)] text-[#FF263F] flex items-center justify-center shrink-0">
                      <Scan size={14} />
                    </div>
                    <span className="text-xs text-[var(--onyx-text-primary)] truncate font-medium">
                      AI Screenshot Match Result Analyzer ready for submissions
                    </span>
                  </div>
                  <span className="text-[10px] text-[var(--onyx-text-tertiary)] shrink-0 ml-2">Ready</span>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default App;
