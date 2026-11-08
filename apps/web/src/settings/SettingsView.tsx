import React, { useEffect, useState, useRef } from "react";
import {
  Building2,
  Check,
  Globe,
  Mail,
  Palette,
  RefreshCw,
  Save,
  Share2,
  Shield,
  Sparkles,
  User,
  Gamepad2,
  CheckCircle,
  AlertCircle,
  Copy,
  Radio,
  Send,
  Plus,
  Trash2,
  ExternalLink,
  Award,
  Volume2,
  VolumeX,
  Search,
  Flame,
  Trophy,
  Swords,
  Bell,
  Sliders,
  CheckCircle2,
  Crown,
  RotateCcw,
  Phone,
  ShieldCheck,
  Upload,
  Camera,
  Sun,
  Moon,
  Laptop,
  Layers,
  ChevronRight,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { PRESET_AVATARS, resolveAvatarSrc, compressUserImage } from "../profile/avatarPresets";
import { openPlayerProfile } from "../profile/playerProfileStore";
import { useTheme, THEMES, type ThemeKey } from "../theme/ThemeContext";
import { useAppearance, type AppearanceMode } from "../design-system/AppearanceContext";
import { CertificateModal } from "../certificates/CertificateModal";
import {
  OrganizerContact,
  getStoredOrganizers,
  saveStoredOrganizers,
  resetStoredOrganizers,
  isUserOwner,
  OFFICIAL_PLATFORM_EMAIL,
} from "../contact/organizersStore";

interface SettingsViewProps {
  organisationId: string;
  apiUrl: string;
  userRole?: string;
  onProfileUpdated?: () => void;
}

interface Sponsor {
  name: string;
  tier: string;
  logoUrl?: string;
  websiteUrl?: string;
}

interface OrganisationData {
  id: string;
  displayName: string;
  shortName: string | null;
  slug: string;
  tagline: string | null;
  contactEmail: string | null;
  websiteUrl: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  socialLinks: Record<string, string> | null;
  settings: Record<string, unknown> | null;
}

interface UserAccountData {
  id: string;
  name: string;
  email: string;
}

interface SearchedPlayer {
  id: string;
  displayName: string;
  username: string;
  department: string;
  batch: string;
  avatarUrl?: string | null;
  elo: number;
  tier: string;
  wins: number;
  losses: number;
  winRate: number;
  streak: string;
  primaryGame: string;
  mainRole: string;
  badges: string[];
}

export function SettingsView({ organisationId, apiUrl, userRole = "participant", onProfileUpdated }: SettingsViewProps) {
  const { currentTheme, setTheme, autoGameTheme, setAutoGameTheme } = useTheme();
  const { appearance, setAppearance, resolvedAppearance } = useAppearance();

  // Role check: Only owners, admins, and organizers see organisation & branding settings
  const isManagement = ["owner", "admin", "organiser"].includes(userRole.toLowerCase());

  const [activeTab, setActiveTab] = useState<string>("profile");
  const [loading, setLoading] = useState(true);
  const [savingOrg, setSavingOrg] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const [sfxMuted, setSfxMuted] = useState(() => soundFX.isMuted());

  // Organisation State (Organizers Only)
  const [org, setOrg] = useState<OrganisationData | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [shortName, setShortName] = useState("");
  const [tagline, setTagline] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#78AAA4");
  const [secondaryColor, setSecondaryColor] = useState("#17232B");
  const [discordLink, setDiscordLink] = useState("");
  const [twitterLink, setTwitterLink] = useState("");
  const [instagramLink, setInstagramLink] = useState("");
  const [youtubeLink, setYoutubeLink] = useState("");
  const [twitchLink, setTwitchLink] = useState("");
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState("");
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [newSponsorName, setNewSponsorName] = useState("");
  const [newSponsorTier, setNewSponsorTier] = useState("Title Partner");
  const [newSponsorLogo, setNewSponsorLogo] = useState("");
  const [newSponsorUrl, setNewSponsorUrl] = useState("");

  // Player Profile State (Participants & Organizers)
  const [userAccount, setUserAccount] = useState<UserAccountData | null>(null);
  const [playerDisplayName, setPlayerDisplayName] = useState("");
  const [gamerTag, setGamerTag] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const [department, setDepartment] = useState("Computer Engineering (COE)");
  const [batchYear, setBatchYear] = useState("2026");

  // Gaming IDs
  const [steamId, setSteamId] = useState("");
  const [psnId, setPsnId] = useState("");
  const [xboxGamertag, setXboxGamertag] = useState("");
  const [discordTag, setDiscordTag] = useState("");
  const [riotId, setRiotId] = useState("");

  // Notifications State
  const [notifyDiscord, setNotifyDiscord] = useState(true);
  const [notifyMatches, setNotifyMatches] = useState(true);
  const [notifyStations, setNotifyStations] = useState(true);

  // Player Stat Lookup States
  const [lookupQuery, setLookupQuery] = useState("");
  const [searchedPlayer, setSearchedPlayer] = useState<SearchedPlayer | null>(null);
  const [certModalOpen, setCertModalOpen] = useState(false);

  // Owner Exclusive Directorate State
  const isOwner = isUserOwner(userRole, userAccount?.name, userAccount?.email);
  const [directorateList, setDirectorateList] = useState<OrganizerContact[]>(() => getStoredOrganizers());
  const [savingDirectorate, setSavingDirectorate] = useState(false);

  // Sync directorate list if updated externally
  useEffect(() => {
    const handleSync = (e: Event) => {
      const customEvent = e as CustomEvent<OrganizerContact[]>;
      if (customEvent.detail) {
        setDirectorateList(customEvent.detail);
      } else {
        setDirectorateList(getStoredOrganizers());
      }
    };
    window.addEventListener("onyx_organizers_updated", handleSync);
    return () => window.removeEventListener("onyx_organizers_updated", handleSync);
  }, []);

  const handleUpdateDirectorateField = (
    index: number,
    field: keyof OrganizerContact,
    value: string
  ) => {
    if (!isOwner) return;
    const updated = [...directorateList];
    updated[index] = { ...updated[index], [field]: value };
    setDirectorateList(updated);
  };

  const handleAddDirectorateRole = () => {
    if (!isOwner) return;
    soundFX.playClick();
    const newRole: OrganizerContact = {
      id: `org-custom-${Date.now()}`,
      designation: "Operational Lead",
      name: "Coordinator Name",
      phone: "+91 ",
      email: OFFICIAL_PLATFORM_EMAIL,
      badge: "COORDINATOR",
    };
    setDirectorateList([...directorateList, newRole]);
  };

  const handleRemoveDirectorateRole = (index: number) => {
    if (!isOwner) return;
    soundFX.playClick();
    const target = directorateList[index];
    if (
      target.designation.toLowerCase().includes("president") &&
      !window.confirm(
        "Are you sure you want to delete the President & Lead Organizer designation?"
      )
    ) {
      return;
    }
    const filtered = directorateList.filter((_, i) => i !== index);
    setDirectorateList(filtered);
  };

  const handleSaveDirectorateList = () => {
    if (!isOwner) return;
    setSavingDirectorate(true);
    soundFX.playVictory();
    saveStoredOrganizers(directorateList);
    setMessage({
      text: "Executive directorate designations and contacts saved successfully!",
      type: "success",
    });
    setSavingDirectorate(false);
  };

  const handleResetDirectorateList = () => {
    if (!isOwner) return;
    if (
      window.confirm(
        "Reset the directorate directory back to default ONYX leadership with Gulshan Sagar as President?"
      )
    ) {
      soundFX.playClick();
      const defs = resetStoredOrganizers();
      setDirectorateList(defs);
      setMessage({
        text: "Directorate directory restored to defaults.",
        type: "success",
      });
    }
  };

  // Sample verified campus directory for lookup
  const SAMPLE_PLAYERS: SearchedPlayer[] = [
    {
      id: "p1",
      displayName: "Aryan Malhotra",
      username: "zenith_dtu",
      department: "Computer Engineering (COE)",
      batch: "2026",
      avatarUrl: "avatar:cyber-ninja",
      elo: 1540,
      tier: "👑 Grand Champion",
      wins: 28,
      losses: 3,
      winRate: 90.3,
      streak: "12W",
      primaryGame: "Valorant",
      mainRole: "Duelist (Jett / Reyna)",
      badges: ["Campus #1", "Spike Cup Winner", "Verified Pro"],
    },
    {
      id: "p2",
      displayName: "Rohan Verma",
      username: "vortex_strike",
      department: "Information Technology (IT)",
      batch: "2025",
      avatarUrl: "avatar:mecha-striker",
      elo: 1470,
      tier: "🥈 Master Class",
      wins: 24,
      losses: 6,
      winRate: 80.0,
      streak: "6W",
      primaryGame: "Tekken 7",
      mainRole: "Jin Kazama (Fujin)",
      badges: ["Iron Fist Finalist", "LAN Veteran"],
    },
    {
      id: "p3",
      displayName: "Kabir Singh",
      username: "striker_delhi",
      department: "Mechanical Engineering (ME)",
      batch: "2026",
      avatarUrl: "avatar:campus-champion",
      elo: 1390,
      tier: "🥉 Diamond Tier",
      wins: 19,
      losses: 8,
      winRate: 70.4,
      streak: "3W",
      primaryGame: "EA Sports FC 26",
      mainRole: "Real Madrid CF (5-2-3)",
      badges: ["Champions Cup Bronze"],
    },
  ];

  const loadData = async () => {
    try {
      setLoading(true);
      setMessage(null);

      // Load Organisation only if user is authorized or for basic metadata
      if (isManagement) {
        const orgRes = await fetch(`${apiUrl}/api/organisations/${organisationId}`, {
          credentials: "include",
        });
        if (orgRes.ok) {
          const orgData = await orgRes.json();
          if (orgData.organisation) {
            const o = orgData.organisation;
            setOrg(o);
            setDisplayName(o.displayName || "");
            setShortName(o.shortName || "");
            setTagline(o.tagline || "");
            setContactEmail(o.contactEmail || "");
            setWebsiteUrl(o.websiteUrl || "");
            setLogoUrl(o.logoUrl || "");
            setPrimaryColor(o.primaryColor || "#78AAA4");
            setSecondaryColor(o.secondaryColor || "#17232B");
            const socials = o.socialLinks || {};
            setDiscordLink(socials.discord || "");
            setTwitterLink(socials.twitter || "");
            setInstagramLink(socials.instagram || "");
            setYoutubeLink(socials.youtube || "");
            setTwitchLink(socials.twitch || "");

            const settings = (o.settings || {}) as Record<string, unknown>;
            if (typeof settings.discordWebhookUrl === "string") {
              setDiscordWebhookUrl(settings.discordWebhookUrl);
            }
            if (Array.isArray(settings.sponsors)) {
              setSponsors(settings.sponsors as Sponsor[]);
            }
          }
        }
      }

      // Load User & Profile for participants and organizers alike
      const meRes = await fetch(`${apiUrl}/api/me`, {
        credentials: "include",
      });
      if (meRes.ok) {
        const meData = await meRes.json();
        setUserAccount(meData.user || null);
        if (meData.profile) {
          const p = meData.profile;
          setPlayerDisplayName(p.displayName || meData.user?.name || "");
          setGamerTag(p.gamerTag || "");
          setBio(p.bio || "");
          setAvatarUrl(p.avatarUrl || "");
          const ga = p.gamingAccounts || {};
          setSteamId(ga.steam || "");
          setPsnId(ga.psn || "");
          setXboxGamertag(ga.xbox || "");
          setDiscordTag(ga.discord || "");
          setRiotId(ga.riot || "");
        } else if (meData.user) {
          setPlayerDisplayName(meData.user.name || "");
        }
      }
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Failed to load settings data",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [organisationId]);

  // Clean username input (lowercase alphanumeric and underscore)
  const handleUsernameChange = (val: string) => {
    const cleaned = val.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 30);
    setGamerTag(cleaned);
  };

  // Unique username validation status
  const usernameValid = gamerTag.length >= 3;

  // Search competitor stats by username or display name
  const handleLookup = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    soundFX.playClick();
    if (!lookupQuery.trim()) return;

    const q = lookupQuery.toLowerCase().replace("@", "").trim();
    const found = SAMPLE_PLAYERS.find(
      (p) => p.username.toLowerCase().includes(q) || p.displayName.toLowerCase().includes(q)
    );

    if (found) {
      setSearchedPlayer(found);
    } else {
      // Dynamic fallback card for any typed username
      setSearchedPlayer({
        id: "dyn-" + q,
        displayName: q.charAt(0).toUpperCase() + q.slice(1),
        username: q,
        department: "Delhi Technological University",
        batch: "2026",
        elo: 1250,
        tier: "⚔️ Verified Competitor",
        wins: 14,
        losses: 9,
        winRate: 60.8,
        streak: "2W",
        primaryGame: "Tactical Collegiate Series",
        mainRole: "Competitive Roster",
        badges: ["DTU Verified", "Eligible Roster"],
      });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      soundFX.playClick();
      setSavingProfile(true);
      setMessage(null);

      const gamingAccounts: Record<string, string> = {};
      if (steamId.trim()) gamingAccounts.steam = steamId.trim();
      if (psnId.trim()) gamingAccounts.psn = psnId.trim();
      if (xboxGamertag.trim()) gamingAccounts.xbox = xboxGamertag.trim();
      if (discordTag.trim()) gamingAccounts.discord = discordTag.trim();
      if (riotId.trim()) gamingAccounts.riot = riotId.trim();

      const payload: Record<string, unknown> = {
        displayName: playerDisplayName.trim(),
        gamerTag: gamerTag.trim() || null,
        bio: bio.trim() || null,
        avatarUrl: avatarUrl.trim() || null,
        gamingAccounts: Object.keys(gamingAccounts).length > 0 ? gamingAccounts : null,
      };

      const res = await fetch(`${apiUrl}/api/me/profile`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update profile");
      }

      soundFX.playVictory();
      localStorage.setItem("onyx_current_avatar", avatarUrl.trim() || "");
      window.dispatchEvent(new CustomEvent("onyx_profile_updated", { detail: data.profile || { avatarUrl: avatarUrl.trim() } }));
      window.dispatchEvent(new CustomEvent("onyx_leaderboard_updated"));
      setMessage({ text: "Profile and unique username saved successfully!", type: "success" });
      if (onProfileUpdated) onProfileUpdated();
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Failed to save profile",
        type: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveOrganisation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManagement) return;

    try {
      soundFX.playClick();
      setSavingOrg(true);
      setMessage(null);

      const socialLinks: Record<string, string> = {};
      if (discordLink.trim()) socialLinks.discord = discordLink.trim();
      if (twitterLink.trim()) socialLinks.twitter = twitterLink.trim();
      if (instagramLink.trim()) socialLinks.instagram = instagramLink.trim();
      if (youtubeLink.trim()) socialLinks.youtube = youtubeLink.trim();
      if (twitchLink.trim()) socialLinks.twitch = twitchLink.trim();

      const payload: Record<string, unknown> = {
        displayName: displayName.trim(),
        shortName: shortName.trim() || null,
        tagline: tagline.trim() || null,
        contactEmail: contactEmail.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        logoUrl: logoUrl.trim() || null,
        primaryColor,
        secondaryColor,
        socialLinks: Object.keys(socialLinks).length > 0 ? socialLinks : null,
        settings: {
          discordWebhookUrl: discordWebhookUrl.trim() || null,
          sponsors,
        },
      };

      const res = await fetch(`${apiUrl}/api/organisations/${organisationId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update organisation settings");
      }

      setMessage({ text: "Organisation branding and settings saved successfully!", type: "success" });
      setOrg(data.organisation);
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Failed to save organisation settings",
        type: "error",
      });
    } finally {
      setSavingOrg(false);
    }
  };

  const handleAddSponsor = () => {
    if (!newSponsorName.trim()) return;
    soundFX.playClick();
    const item: Sponsor = {
      name: newSponsorName.trim(),
      tier: newSponsorTier.trim(),
      logoUrl: newSponsorLogo.trim() || undefined,
      websiteUrl: newSponsorUrl.trim() || undefined,
    };
    setSponsors([...sponsors, item]);
    setNewSponsorName("");
    setNewSponsorLogo("");
    setNewSponsorUrl("");
  };

  const handleRemoveSponsor = (index: number) => {
    soundFX.playClick();
    setSponsors(sponsors.filter((_, i) => i !== index));
  };

  const handleTestWebhook = async () => {
    if (!discordWebhookUrl) {
      setMessage({ text: "Enter a valid Discord Webhook URL first", type: "error" });
      return;
    }
    soundFX.playClick();
    setTestingWebhook(true);
    try {
      const res = await fetch(discordWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: "🎯 **ONYX DTU Esports Platform** — Procedural Discord Webhook Test successfully delivered from Delhi Technological University LAN Arena.",
        }),
      });
      if (res.ok) {
        soundFX.playVictory();
        setMessage({ text: "Discord Webhook test message dispatched successfully!", type: "success" });
      } else {
        throw new Error("Webhook responded with HTTP " + res.status);
      }
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Failed to deliver webhook",
        type: "error",
      });
    } finally {
      setTestingWebhook(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-20 space-y-3" style={{ color: "var(--onyx-text-secondary)" }}>
        <RefreshCw className="w-6 h-6 animate-spin" style={{ color: "var(--onyx-accent)" }} />
        <span className="text-sm font-medium">Loading preferences and identity...</span>
      </div>
    );
  }

  interface NavItem {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    highlight?: boolean;
  }
  interface NavSection {
    group: string;
    items: NavItem[];
  }

  // Sidebar navigation sections per design spec 12.1
  const navSections: NavSection[] = [
    {
      group: "ACCOUNT & PROFILE",
      items: [
        { id: "profile", label: "My Profile & Username", icon: User },
        { id: "gaming_ids", label: "Gaming Accounts", icon: Gamepad2 },
      ],
    },
    {
      group: "EXPERIENCE & AUDIO",
      items: [
        { id: "theming", label: "Appearance & Audio", icon: Palette },
      ],
    },
    {
      group: "CAMPUS COMMUNITY",
      items: [
        { id: "lookup", label: "Find Player Stats", icon: Search },
      ],
    },
    ...(isManagement
      ? [
          {
            group: "WORKSPACE & PARTNERS",
            items: [
              { id: "organisation", label: "Workspace Branding", icon: Building2 },
              { id: "sponsors", label: "Partners & Sponsors", icon: Award },
              { id: "integrations", label: "Discord Automation", icon: Radio },
            ],
          },
        ]
      : []),
    ...(isOwner
      ? [
          {
            group: "GOVERNANCE",
            items: [
              { id: "directorate", label: "Executive Directorate", icon: Crown, highlight: true },
            ],
          },
        ]
      : []),
  ];

  return (
    <div className="onyx-page-transition space-y-6">
      {/* Top Banner Header */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b"
        style={{ borderColor: "var(--onyx-border)" }}
      >
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span
              className="px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider"
              style={{
                backgroundColor: "var(--onyx-accent-bg)",
                color: "var(--onyx-accent)",
                border: "1px solid var(--onyx-border-accent)",
              }}
            >
              {isManagement ? "ORGANIZER CONTROL CENTER" : "PLAYER IDENTITY & PREFERENCES"}
            </span>
            {isOwner && (
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase tracking-wider flex items-center gap-1"
                style={{
                  backgroundColor: "rgba(198, 182, 144, 0.15)",
                  color: "var(--onyx-champagne)",
                  border: "1px solid rgba(198, 182, 144, 0.35)",
                }}
              >
                <Crown className="w-3 h-3" /> OWNER PRIVILEGES
              </span>
            )}
          </div>
          <h1
            className="text-2xl font-bold tracking-tight flex items-center gap-2"
            style={{ color: "var(--onyx-text-primary)" }}
          >
            Settings & Player Identity<span style={{ color: "var(--onyx-accent)" }}>.</span>
          </h1>
          <p className="text-xs mt-1" style={{ color: "var(--onyx-text-secondary)" }}>
            {isManagement
              ? "Configure collegiate workspace branding, appearance modes, audio feedback, webhooks, and executive roles."
              : "Manage your unique DTU player handle, appearance mode, audio synthesis, and inspect competitor stats."}
          </p>
        </div>

        <button
          onClick={loadData}
          className="onyx-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {message && (
        <div
          className="p-3.5 rounded-xl text-xs flex items-center justify-between border"
          style={{
            backgroundColor: message.type === "success" ? "rgba(16, 185, 129, 0.1)" : "rgba(239, 68, 68, 0.1)",
            borderColor: message.type === "success" ? "rgba(16, 185, 129, 0.3)" : "rgba(239, 68, 68, 0.3)",
            color: message.type === "success" ? "var(--onyx-success)" : "var(--onyx-error)",
          }}
        >
          <div className="flex items-center gap-2">
            {message.type === "success" ? (
              <CheckCircle className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
          <button onClick={() => setMessage(null)} className="underline ml-4 text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Settings Grid: Categorized Desktop Navigation Sidebar + Active Tab Content */}
      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr] gap-6 items-start">
        {/* Left Navigation Card (Desktop Sidebar / Mobile Horizontal Scroller) */}
        <div
          className="p-3 rounded-2xl border space-y-4 md:sticky md:top-20"
          style={{
            backgroundColor: "var(--onyx-card)",
            borderColor: "var(--onyx-border)",
            boxShadow: "var(--onyx-shadow-card)",
          }}
        >
          {navSections.map((sec) => (
            <div key={sec.group} className="space-y-1">
              <span
                className="text-[10px] font-mono uppercase font-bold tracking-wider px-2 block"
                style={{ color: "var(--onyx-text-muted)" }}
              >
                {sec.group}
              </span>
              <div className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible pb-1 md:pb-0 scrollbar-none">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setActiveTab(item.id);
                      }}
                      className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition text-left whitespace-nowrap md:whitespace-normal w-full"
                      style={{
                        backgroundColor: isActive
                          ? item.highlight
                            ? "rgba(198, 182, 144, 0.15)"
                            : "var(--onyx-accent-bg)"
                          : "transparent",
                        color: isActive
                          ? item.highlight
                            ? "var(--onyx-champagne)"
                            : "var(--onyx-accent)"
                          : "var(--onyx-text-secondary)",
                        border: isActive
                          ? item.highlight
                            ? "1px solid rgba(198, 182, 144, 0.35)"
                            : "1px solid var(--onyx-border-accent)"
                          : "1px solid transparent",
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className="w-4 h-4 shrink-0"
                          style={{
                            color: isActive
                              ? item.highlight
                                ? "var(--onyx-champagne)"
                                : "var(--onyx-accent)"
                              : "var(--onyx-text-muted)",
                          }}
                        />
                        <span>{item.label}</span>
                      </div>
                      {isActive && (
                        <ChevronRight className="w-3.5 h-3.5 hidden md:block shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Right Content Panel */}
        <div className="space-y-6">
          {/* TAB 1: PLAYER PROFILE & UNIQUE USERNAME */}
          {activeTab === "profile" && (
            <div className="space-y-6">
              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div
                  className="p-5 sm:p-6 rounded-2xl border space-y-5"
                  style={{
                    backgroundColor: "var(--onyx-card)",
                    borderColor: "var(--onyx-border)",
                    boxShadow: "var(--onyx-shadow-card)",
                  }}
                >
                  <div
                    className="border-b pb-3 flex items-center justify-between"
                    style={{ borderColor: "var(--onyx-border)" }}
                  >
                    <div>
                      <h3
                        className="text-sm font-bold flex items-center gap-2"
                        style={{ color: "var(--onyx-text-primary)" }}
                      >
                        <User className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
                        DTU Player Identity & Unique Username
                      </h3>
                      <p className="text-[11px] mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                        Your unique username allows other players to search your verified collegiate stats and ratings.
                      </p>
                    </div>
                    {userAccount && (
                      <span className="text-[10px] font-mono" style={{ color: "var(--onyx-text-muted)" }}>
                        ID: {userAccount.id.slice(0, 8)}...
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Display Name (Full Real Name) <span style={{ color: "var(--onyx-accent)" }}>*</span>
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={playerDisplayName}
                        onChange={(e) => setPlayerDisplayName(e.target.value)}
                        placeholder="e.g. Alex Hunter"
                        className="onyx-input w-full"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-semibold" style={{ color: "var(--onyx-text-secondary)" }}>
                          Unique Username <span style={{ color: "var(--onyx-accent)" }}>*</span>
                        </label>
                        <span
                          className={`text-[10px] font-mono ${
                            usernameValid ? "font-semibold" : ""
                          }`}
                          style={{ color: usernameValid ? "var(--onyx-success)" : "var(--onyx-warning)" }}
                        >
                          {usernameValid ? "✓ Format Valid" : "Min 3 characters"}
                        </span>
                      </div>
                      <div className="relative">
                        <span
                          className="absolute left-3 top-2.5 font-mono text-xs"
                          style={{ color: "var(--onyx-text-muted)" }}
                        >
                          @
                        </span>
                        <input
                          type="text"
                          required
                          maxLength={30}
                          value={gamerTag}
                          onChange={(e) => handleUsernameChange(e.target.value)}
                          placeholder="username"
                          className="onyx-input w-full pl-7 font-mono font-bold"
                          style={{ color: "var(--onyx-accent)" }}
                        />
                      </div>
                      <small className="text-[10px] mt-1 block" style={{ color: "var(--onyx-text-muted)" }}>
                        Shareable handle: <code className="font-mono">@{gamerTag || "your_handle"}</code>
                      </small>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        DTU Academic Department
                      </label>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g. Computer Engineering (COE)"
                        className="onyx-input w-full"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Graduation Batch Year
                      </label>
                      <input
                        type="text"
                        value={batchYear}
                        onChange={(e) => setBatchYear(e.target.value)}
                        placeholder="e.g. 2026"
                        className="onyx-input w-full font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                      Player Bio & Background
                    </label>
                    <textarea
                      maxLength={280}
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Share your competitive background, primary esports games, and tournament titles."
                      className="onyx-input w-full resize-none"
                    />
                    <span className="text-[10px] mt-1 block text-right" style={{ color: "var(--onyx-text-muted)" }}>
                      {bio.length} / 280 characters
                    </span>
                  </div>

                  {/* Avatar & Photo Picker */}
                  <div
                    className="p-4 rounded-xl border space-y-3"
                    style={{
                      backgroundColor: "var(--onyx-bg-elevated)",
                      borderColor: "var(--onyx-border)",
                    }}
                  >
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-12 h-12 rounded-full overflow-hidden border-2 flex items-center justify-center font-black text-sm shrink-0"
                          style={{
                            borderColor: "var(--onyx-accent)",
                            backgroundColor: "var(--onyx-card)",
                            color: "var(--onyx-accent)",
                            boxShadow: "var(--onyx-shadow-card)",
                          }}
                        >
                          {resolveAvatarSrc(avatarUrl) ? (
                            <img
                              src={resolveAvatarSrc(avatarUrl)!}
                              alt="Avatar preview"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (playerDisplayName || "P").slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div>
                          <span className="block text-[11px] font-bold" style={{ color: "var(--onyx-text-primary)" }}>
                            Profile Picture & Avatar
                          </span>
                          <small className="text-[10px] block" style={{ color: "var(--onyx-text-muted)" }}>
                            Upload your custom photo or pick from 6 verified DTU esports avatars.
                          </small>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          ref={avatarFileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setAvatarUploading(true);
                            try {
                              const compressed = await compressUserImage(file, 256);
                              setAvatarUrl(compressed);
                              soundFX.playRankUp();
                              setMessage({ text: "Custom photo uploaded! Click Save to apply.", type: "success" });
                            } catch (err) {
                              setMessage({
                                text: err instanceof Error ? err.message : "Failed to load image",
                                type: "error",
                              });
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
                          className="onyx-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {avatarUploading ? "Compressing..." : "Upload Photo"}
                        </button>
                        {avatarUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              soundFX.playClick();
                              setAvatarUrl("");
                            }}
                            className="onyx-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px]"
                            title="Revert to initials"
                          >
                            <Trash2 className="w-3 h-3" />
                            Initials
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 6 Preset Avatars Selection Grid */}
                    <div className="pt-2 border-t" style={{ borderColor: "var(--onyx-border)" }}>
                      <span className="block text-[10px] font-mono uppercase mb-2" style={{ color: "var(--onyx-text-muted)" }}>
                        Or select an esports preset:
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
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
                              className="flex flex-col items-center gap-1.5 p-2 rounded-xl transition border"
                              style={{
                                backgroundColor: isSelected ? "var(--onyx-accent-bg)" : "var(--onyx-card)",
                                borderColor: isSelected ? "var(--onyx-accent)" : "var(--onyx-border)",
                              }}
                            >
                              <div
                                className={`w-9 h-9 rounded-full overflow-hidden ${
                                  isSelected ? "ring-2 ring-offset-2" : ""
                                }`}
                                style={{
                                  // @ts-ignore
                                  "--tw-ring-color": "var(--onyx-accent)",
                                  "--tw-ring-offset-color": "var(--onyx-bg-base)",
                                }}
                              >
                                <img
                                  src={preset.svgDataUri}
                                  alt={preset.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <span
                                className="text-[10px] font-semibold truncate w-full text-center"
                                style={{ color: "var(--onyx-text-secondary)" }}
                              >
                                {preset.name.split(" ")[0]}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile || !usernameValid}
                    className="onyx-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold disabled:opacity-50"
                  >
                    {savingProfile ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save Player Profile & Username
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 2: APPEARANCE MODES, GAME THEMES & AUDIO FX */}
          {activeTab === "theming" && (
            <div className="space-y-6">
              {/* SECTION 1: GLOBAL APPEARANCE MODE (Light / Dark / System Default) */}
              <div
                className="p-5 sm:p-6 rounded-2xl border space-y-4"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "var(--onyx-border)",
                  boxShadow: "var(--onyx-shadow-card)",
                }}
              >
                <div className="border-b pb-3" style={{ borderColor: "var(--onyx-border)" }}>
                  <div className="flex items-center gap-2 mb-1">
                    <Palette className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
                    <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--onyx-text-primary)" }}>
                      Global Appearance Mode
                    </h3>
                  </div>
                  <p className="text-xs" style={{ color: "var(--onyx-text-secondary)" }}>
                    Select your preferred visual atmosphere. System Default automatically reflects your operating system settings.
                  </p>
                </div>

                {/* 3 Explicit Appearance Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      id: "light" as AppearanceMode,
                      label: "Light Mode",
                      desc: "Porcelain atmosphere, deep slate typography, crisp contrast.",
                      icon: Sun,
                      previewBg: "#F4F3EF",
                      previewBorder: "#D3D7DC",
                      previewAccent: "#78AAA4",
                    },
                    {
                      id: "dark" as AppearanceMode,
                      label: "Dark Mode",
                      desc: "Midnight slate background, balanced spatial elevation, glowing accents.",
                      icon: Moon,
                      previewBg: "#17232B",
                      previewBorder: "#314853",
                      previewAccent: "#78AAA4",
                    },
                    {
                      id: "system" as AppearanceMode,
                      label: "System Default",
                      desc: "Synchronizes automatically with device OS preference.",
                      icon: Laptop,
                      previewBg: "linear-gradient(135deg, #F4F3EF 50%, #17232B 50%)",
                      previewBorder: "var(--onyx-border)",
                      previewAccent: "#78AAA4",
                    },
                  ].map((item) => {
                    const isSelected = appearance === item.id;
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          soundFX.playClick();
                          setAppearance(item.id);
                        }}
                        className="p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between relative"
                        style={{
                          backgroundColor: isSelected ? "var(--onyx-accent-bg)" : "var(--onyx-bg-elevated)",
                          borderColor: isSelected ? "var(--onyx-accent)" : "var(--onyx-border)",
                          boxShadow: isSelected ? "var(--onyx-shadow-card)" : "none",
                        }}
                      >
                        <div>
                          {/* Visual swatch bar */}
                          <div
                            className="h-10 rounded-lg mb-3 border flex items-center justify-center overflow-hidden"
                            style={{
                              background: item.previewBg,
                              borderColor: item.previewBorder,
                            }}
                          >
                            <Icon
                              className="w-5 h-5"
                              style={{
                                color: item.id === "light" ? "#17232B" : "#F4F3EF",
                              }}
                            />
                          </div>

                          <div className="flex items-center justify-between mb-1">
                            <strong className="text-xs font-bold" style={{ color: "var(--onyx-text-primary)" }}>
                              {item.label}
                            </strong>
                            <div
                              className="w-4 h-4 rounded-full border flex items-center justify-center transition"
                              style={{
                                borderColor: isSelected ? "var(--onyx-accent)" : "var(--onyx-border)",
                                backgroundColor: isSelected ? "var(--onyx-accent)" : "transparent",
                              }}
                            >
                              {isSelected && <Check className="w-2.5 h-2.5 text-white" />}
                            </div>
                          </div>

                          <p className="text-[11px] leading-relaxed" style={{ color: "var(--onyx-text-secondary)" }}>
                            {item.desc}
                          </p>
                        </div>

                        {isSelected && (
                          <div className="mt-3 pt-2 border-t flex items-center gap-1.5" style={{ borderColor: "var(--onyx-border)" }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: "var(--onyx-accent)" }} />
                            <span className="text-[10px] font-mono font-bold uppercase" style={{ color: "var(--onyx-accent)" }}>
                              Active ({resolvedAppearance} active)
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Game Adapt Switch */}
              <div
                className="p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "var(--onyx-border)",
                  boxShadow: "var(--onyx-shadow-card)",
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: "var(--onyx-accent-bg)",
                      borderColor: "var(--onyx-border-accent)",
                      color: "var(--onyx-accent)",
                    }}
                  >
                    <Gamepad2 className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <strong className="text-xs block font-bold" style={{ color: "var(--onyx-text-primary)" }}>
                      Auto Game-Based Contextual Theming
                    </strong>
                    <p className="text-[11px] mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                      Automatically shifts ambient accents and textures when viewing FC 26, Valorant, CS2, BGMI, Tekken 7, R6 Siege, F1 25, or Mortal Kombat 1.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setAutoGameTheme(!autoGameTheme);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 ${
                    autoGameTheme ? "onyx-btn-primary" : "onyx-btn-secondary"
                  }`}
                >
                  {autoGameTheme ? "✓ Adaptive Engine On" : "Fixed Minimal Theme"}
                </button>
              </div>

              {/* Procedural Audio FX Control */}
              <div
                className="p-5 rounded-2xl border space-y-4"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "var(--onyx-border)",
                  boxShadow: "var(--onyx-shadow-card)",
                }}
              >
                <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: "var(--onyx-border)" }}>
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
                    <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--onyx-text-primary)" }}>
                      Native Procedural Audio Engine
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.toggleMute();
                      setSfxMuted(soundFX.isMuted());
                    }}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition flex items-center gap-1.5 ${
                      sfxMuted ? "onyx-btn-secondary" : "onyx-btn-primary"
                    }`}
                  >
                    {sfxMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    {sfxMuted ? "Muted" : "Audio Active"}
                  </button>
                </div>

                <p className="text-xs" style={{ color: "var(--onyx-text-secondary)" }}>
                  Zero external media files. Procedural Web Audio API synthesis synthesized directly on-chip. Test audio cues:
                </p>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => soundFX.playClick()}
                    className="onyx-btn-secondary px-3 py-1.5 text-xs font-semibold"
                  >
                    🔊 Play Click
                  </button>
                  <button
                    type="button"
                    onClick={() => soundFX.playVictory()}
                    className="onyx-btn-secondary px-3 py-1.5 text-xs font-semibold"
                    style={{ color: "var(--onyx-champagne)" }}
                  >
                    🏆 Play Victory Chime
                  </button>
                  <button
                    type="button"
                    onClick={() => soundFX.playScan()}
                    className="onyx-btn-secondary px-3 py-1.5 text-xs font-semibold"
                    style={{ color: "var(--onyx-accent)" }}
                  >
                    📡 Play Radar Scan
                  </button>
                  <button
                    type="button"
                    onClick={() => soundFX.playRankUp()}
                    className="onyx-btn-secondary px-3 py-1.5 text-xs font-semibold"
                    style={{ color: "var(--onyx-success)" }}
                  >
                    ⚡ Play Rank-Up Swell
                  </button>
                  <button
                    type="button"
                    onClick={() => soundFX.playCertificate()}
                    className="onyx-btn-secondary px-3 py-1.5 text-xs font-semibold"
                  >
                    🎺 Play Fanfare
                  </button>
                </div>
              </div>

              {/* Game Theme Palette Cards */}
              <div
                className="p-5 rounded-2xl border space-y-4"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "var(--onyx-border)",
                  boxShadow: "var(--onyx-shadow-card)",
                }}
              >
                <div className="border-b pb-3" style={{ borderColor: "var(--onyx-border)" }}>
                  <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: "var(--onyx-text-primary)" }}>
                    <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--onyx-champagne)" }} />
                    Collegiate Arena Palettes (8 Supported Games)
                  </h3>
                  <p className="text-xs mt-1" style={{ color: "var(--onyx-text-secondary)" }}>
                    Manually lock a game's theme identity or allow the engine to adapt contextually.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(Object.keys(THEMES) as ThemeKey[]).map((key) => {
                    const t = THEMES[key];
                    const isActive = currentTheme === key;
                    return (
                      <div
                        key={key}
                        onClick={() => {
                          soundFX.playClick();
                          setTheme(key);
                        }}
                        className="p-3.5 rounded-xl border transition cursor-pointer flex flex-col justify-between"
                        style={{
                          backgroundColor: isActive ? "var(--onyx-accent-bg)" : "var(--onyx-bg-elevated)",
                          borderColor: isActive ? "var(--onyx-accent)" : "var(--onyx-border)",
                        }}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="text-[9px] font-black uppercase font-mono px-1.5 py-0.5 rounded border"
                            style={{
                              backgroundColor: "var(--onyx-card)",
                              borderColor: "var(--onyx-border)",
                              color: "var(--onyx-text-secondary)",
                            }}
                          >
                            {t.badge}
                          </span>
                          {isActive && (
                            <span
                              className="text-[10px] font-bold flex items-center gap-1"
                              style={{ color: "var(--onyx-accent)" }}
                            >
                              <Check className="w-3 h-3" /> Active
                            </span>
                          )}
                        </div>

                        <strong className="text-xs block font-bold" style={{ color: "var(--onyx-text-primary)" }}>
                          {t.name}
                        </strong>
                        <p className="text-[11px] mt-1 leading-snug" style={{ color: "var(--onyx-text-secondary)" }}>
                          {t.description}
                        </p>

                        <div className="mt-3 pt-2 border-t flex items-center gap-2" style={{ borderColor: "var(--onyx-border)" }}>
                          <div className="w-4 h-4 rounded-full border" style={{ backgroundColor: t.primary, borderColor: "rgba(255,255,255,0.2)" }} />
                          <div className="w-4 h-4 rounded-full border" style={{ backgroundColor: t.border, borderColor: "rgba(255,255,255,0.2)" }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FIND COMPETITOR / PLAYER STAT CARD */}
          {activeTab === "lookup" && (
            <div className="space-y-6">
              <div
                className="p-5 sm:p-6 rounded-2xl border space-y-4"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "var(--onyx-border)",
                  boxShadow: "var(--onyx-shadow-card)",
                }}
              >
                <div>
                  <h3
                    className="text-sm font-bold flex items-center gap-2"
                    style={{ color: "var(--onyx-text-primary)" }}
                  >
                    <Search className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
                    Player Stat Card & Username Lookup
                  </h3>
                  <p className="text-xs mt-1" style={{ color: "var(--onyx-text-secondary)" }}>
                    Enter any DTU competitor's unique username (@handle) to inspect their verified match stats, winrate, and tournament titles.
                  </p>
                </div>

                <form onSubmit={handleLookup} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-2.5" style={{ color: "var(--onyx-text-muted)" }} />
                    <input
                      type="text"
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      placeholder="Enter username (e.g. zenith_dtu, vortex_strike, striker_delhi)"
                      className="onyx-input w-full pl-9 font-mono"
                    />
                  </div>
                  <button type="submit" className="onyx-btn-primary px-4 py-2 text-xs font-semibold">
                    Inspect Stats
                  </button>
                </form>

                <div className="flex items-center gap-2 text-xs" style={{ color: "var(--onyx-text-secondary)" }}>
                  <span>Quick inspect:</span>
                  {["zenith_dtu", "vortex_strike", "striker_delhi"].map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => {
                        setLookupQuery(u);
                        soundFX.playClick();
                        const found = SAMPLE_PLAYERS.find((p) => p.username === u);
                        if (found) setSearchedPlayer(found);
                      }}
                      className="px-2 py-0.5 rounded text-[11px] font-mono border transition"
                      style={{
                        backgroundColor: "var(--onyx-bg-elevated)",
                        borderColor: "var(--onyx-border)",
                        color: "var(--onyx-accent)",
                      }}
                    >
                      @{u}
                    </button>
                  ))}
                </div>
              </div>

              {/* Searched Player Stat Card Display */}
              {searchedPlayer && (
                <div
                  className="p-6 rounded-3xl border-2 space-y-5 animate-in fade-in duration-200"
                  style={{
                    backgroundColor: "var(--onyx-card)",
                    borderColor: "var(--onyx-accent)",
                    boxShadow: "var(--onyx-shadow-card)",
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: "var(--onyx-border)" }}>
                    <div
                      onClick={() =>
                        openPlayerProfile({
                          displayName: searchedPlayer.displayName,
                          gamerTag: searchedPlayer.username,
                          avatarUrl: searchedPlayer.avatarUrl,
                          department: searchedPlayer.department,
                          batch: searchedPlayer.batch,
                          rating: searchedPlayer.elo,
                          tier: searchedPlayer.tier,
                          wins: searchedPlayer.wins,
                          losses: searchedPlayer.losses,
                          winRate: searchedPlayer.winRate,
                          streak: searchedPlayer.streak,
                          primaryGame: searchedPlayer.primaryGame,
                          mainRole: searchedPlayer.mainRole,
                          badges: searchedPlayer.badges,
                        })
                      }
                      className="flex items-center gap-3.5 cursor-pointer group/searchp hover:opacity-95 transition"
                      title="Click to view full player passport"
                    >
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center font-black text-lg uppercase shadow-lg overflow-hidden shrink-0 border"
                        style={{
                          backgroundColor: "var(--onyx-bg-elevated)",
                          borderColor: "var(--onyx-border)",
                          color: "var(--onyx-accent)",
                        }}
                      >
                        {searchedPlayer.avatarUrl ? (
                          <img
                            src={resolveAvatarSrc(searchedPlayer.avatarUrl) || undefined}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          searchedPlayer.displayName.slice(0, 2)
                        )}
                      </div>
                      <div>
                        <h4 className="text-lg font-black tracking-tight" style={{ color: "var(--onyx-text-primary)" }}>
                          {searchedPlayer.displayName}
                        </h4>
                        <span className="text-xs font-mono font-bold block" style={{ color: "var(--onyx-accent)" }}>
                          @{searchedPlayer.username} • <span className="text-[10px]" style={{ color: "var(--onyx-text-muted)" }}>View Passport ↗</span>
                        </span>
                        <span className="text-[11px] block mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                          {searchedPlayer.department} • Batch of {searchedPlayer.batch}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-black font-mono block" style={{ color: "var(--onyx-champagne)" }}>
                        {searchedPlayer.tier}
                      </span>
                      <span className="text-2xl font-black font-mono" style={{ color: "var(--onyx-text-primary)" }}>
                        {searchedPlayer.elo} ELO
                      </span>
                    </div>
                  </div>

                  {/* Competitive Stats Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div
                      className="p-3 rounded-xl border"
                      style={{
                        backgroundColor: "var(--onyx-bg-elevated)",
                        borderColor: "var(--onyx-border)",
                      }}
                    >
                      <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Record</span>
                      <strong className="text-sm font-mono" style={{ color: "var(--onyx-text-primary)" }}>
                        <span style={{ color: "var(--onyx-success)" }}>{searchedPlayer.wins}W</span> -{" "}
                        <span style={{ color: "var(--onyx-error)" }}>{searchedPlayer.losses}L</span>
                      </strong>
                    </div>

                    <div
                      className="p-3 rounded-xl border"
                      style={{
                        backgroundColor: "var(--onyx-bg-elevated)",
                        borderColor: "var(--onyx-border)",
                      }}
                    >
                      <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Win Rate</span>
                      <strong className="text-sm font-mono" style={{ color: "var(--onyx-text-primary)" }}>
                        {searchedPlayer.winRate}%
                      </strong>
                    </div>

                    <div
                      className="p-3 rounded-xl border"
                      style={{
                        backgroundColor: "var(--onyx-bg-elevated)",
                        borderColor: "var(--onyx-border)",
                      }}
                    >
                      <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Current Streak</span>
                      <strong className="text-sm font-mono" style={{ color: "var(--onyx-success)" }}>
                        {searchedPlayer.streak}
                      </strong>
                    </div>

                    <div
                      className="p-3 rounded-xl border"
                      style={{
                        backgroundColor: "var(--onyx-bg-elevated)",
                        borderColor: "var(--onyx-border)",
                      }}
                    >
                      <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Main Game</span>
                      <strong className="text-xs block truncate" style={{ color: "var(--onyx-text-primary)" }}>
                        {searchedPlayer.primaryGame}
                      </strong>
                    </div>
                  </div>

                  {/* Badges & Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: "var(--onyx-border)" }}>
                    <div className="flex flex-wrap gap-1.5">
                      {searchedPlayer.badges.map((b) => (
                        <span
                          key={b}
                          className="px-2.5 py-1 rounded-md font-mono text-[10px] font-bold border"
                          style={{
                            backgroundColor: "rgba(198, 182, 144, 0.15)",
                            borderColor: "rgba(198, 182, 144, 0.35)",
                            color: "var(--onyx-champagne)",
                          }}
                        >
                          ★ {b}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          openPlayerProfile({
                            displayName: searchedPlayer.displayName,
                            gamerTag: searchedPlayer.username,
                            avatarUrl: searchedPlayer.avatarUrl,
                            department: searchedPlayer.department,
                            batch: searchedPlayer.batch,
                            rating: searchedPlayer.elo,
                            tier: searchedPlayer.tier,
                            wins: searchedPlayer.wins,
                            losses: searchedPlayer.losses,
                            winRate: searchedPlayer.winRate,
                            streak: searchedPlayer.streak,
                            primaryGame: searchedPlayer.primaryGame,
                            mainRole: searchedPlayer.mainRole,
                            badges: searchedPlayer.badges,
                          });
                        }}
                        className="onyx-btn-primary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5"
                      >
                        <User className="w-3.5 h-3.5" />
                        Open Player Passport
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.playCertificate();
                          setCertModalOpen(true);
                        }}
                        className="onyx-btn-secondary px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5"
                        style={{ color: "var(--onyx-champagne)" }}
                      >
                        <Award className="w-3.5 h-3.5" />
                        View Certificate
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: GAMING ACCOUNTS */}
          {activeTab === "gaming_ids" && (
            <div className="space-y-6">
              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div
                  className="p-5 sm:p-6 rounded-2xl border space-y-4"
                  style={{
                    backgroundColor: "var(--onyx-card)",
                    borderColor: "var(--onyx-border)",
                    boxShadow: "var(--onyx-shadow-card)",
                  }}
                >
                  <div className="border-b pb-3" style={{ borderColor: "var(--onyx-border)" }}>
                    <h3
                      className="text-sm font-bold flex items-center gap-2"
                      style={{ color: "var(--onyx-text-primary)" }}
                    >
                      <Gamepad2 className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
                      Connected Esports Accounts
                    </h3>
                    <p className="text-[11px] mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                      Connect your console and PC gaming tags for automated tournament lobby invitations and referee checks.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Riot Games ID (Valorant)
                      </label>
                      <input
                        type="text"
                        value={riotId}
                        onChange={(e) => setRiotId(e.target.value)}
                        placeholder="e.g. Zenith#DTU"
                        className="onyx-input w-full font-mono font-semibold"
                        style={{ color: "var(--onyx-accent)" }}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Steam Profile / ID (CS2)
                      </label>
                      <input
                        type="text"
                        value={steamId}
                        onChange={(e) => setSteamId(e.target.value)}
                        placeholder="e.g. steamcommunity.com/id/dtu_pro"
                        className="onyx-input w-full font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        PlayStation Network (PSN ID)
                      </label>
                      <input
                        type="text"
                        value={psnId}
                        onChange={(e) => setPsnId(e.target.value)}
                        placeholder="e.g. OnyxMishima_PS"
                        className="onyx-input w-full font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Discord Username
                      </label>
                      <input
                        type="text"
                        value={discordTag}
                        onChange={(e) => setDiscordTag(e.target.value)}
                        placeholder="e.g. player_onyx"
                        className="onyx-input w-full font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="onyx-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold"
                  >
                    {savingProfile ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save Gaming Accounts
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 5: ORGANISATION BRANDING (Management Only) */}
          {isManagement && activeTab === "organisation" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <form onSubmit={handleSaveOrganisation} className="space-y-6">
                  <div
                    className="p-5 sm:p-6 rounded-2xl border space-y-4"
                    style={{
                      backgroundColor: "var(--onyx-card)",
                      borderColor: "var(--onyx-border)",
                      boxShadow: "var(--onyx-shadow-card)",
                    }}
                  >
                    <div className="border-b pb-3" style={{ borderColor: "var(--onyx-border)" }}>
                      <h3
                        className="text-sm font-bold flex items-center gap-2"
                        style={{ color: "var(--onyx-text-primary)" }}
                      >
                        <Shield className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
                        Organisation Identity & Branding
                      </h3>
                      <p className="text-[11px] mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                        Official organization details displayed across public brackets and event pages.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                          Display Name <span style={{ color: "var(--onyx-accent)" }}>*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="e.g. ONYX-DTU Esports"
                          className="onyx-input w-full"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                          Short Name / Acronym
                        </label>
                        <input
                          type="text"
                          value={shortName}
                          onChange={(e) => setShortName(e.target.value)}
                          placeholder="e.g. DTU"
                          className="onyx-input w-full"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                        Tagline / Motto
                      </label>
                      <input
                        type="text"
                        value={tagline}
                        onChange={(e) => setTagline(e.target.value)}
                        placeholder="e.g. Delhi Technological University Premier Esports Championship"
                        className="onyx-input w-full"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                          Official Contact Email
                        </label>
                        <input
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder={OFFICIAL_PLATFORM_EMAIL}
                          className="onyx-input w-full"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                          Official Website URL
                        </label>
                        <input
                          type="url"
                          value={websiteUrl}
                          onChange={(e) => setWebsiteUrl(e.target.value)}
                          placeholder="https://onyxplatforms.gg"
                          className="onyx-input w-full"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingOrg}
                      className="onyx-btn-primary px-5 py-2.5 text-xs font-semibold"
                    >
                      {savingOrg ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save Organisation Settings
                    </button>
                  </div>
                </form>
              </div>

              <div
                className="p-5 rounded-2xl border space-y-4"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "var(--onyx-border)",
                  boxShadow: "var(--onyx-shadow-card)",
                }}
              >
                <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--onyx-text-secondary)" }}>
                  Branding Live Preview
                </h4>
                <div
                  className="p-5 rounded-xl border text-center space-y-2"
                  style={{
                    backgroundColor: "var(--onyx-bg-elevated)",
                    borderColor: "var(--onyx-border)",
                  }}
                >
                  <strong className="block font-bold text-base" style={{ color: "var(--onyx-text-primary)" }}>
                    {displayName || "ONYX-DTU Esports"}
                  </strong>
                  <p className="text-xs italic" style={{ color: "var(--onyx-text-secondary)" }}>
                    "{tagline || "Campus Esports Championship"}"
                  </p>
                  <div className="pt-2 text-[11px] font-mono" style={{ color: "var(--onyx-accent)" }}>
                    {contactEmail || OFFICIAL_PLATFORM_EMAIL}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: PARTNERS & SPONSORS (Management Only) */}
          {isManagement && activeTab === "sponsors" && (
            <div className="space-y-6">
              <div
                className="p-5 sm:p-6 rounded-2xl border space-y-5"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "var(--onyx-border)",
                  boxShadow: "var(--onyx-shadow-card)",
                }}
              >
                <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: "var(--onyx-border)" }}>
                  <div>
                    <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--onyx-text-primary)" }}>
                      <Award className="w-4 h-4" style={{ color: "var(--onyx-champagne)" }} />
                      Collegiate Partners & Sponsors Showcase
                    </h3>
                    <p className="text-[11px] mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                      Logos and hyperlinks presented in tournament streams, podium ceremonies, and certificates.
                    </p>
                  </div>
                </div>

                {/* Add Partner Form */}
                <div
                  className="p-4 rounded-xl border space-y-3"
                  style={{
                    backgroundColor: "var(--onyx-bg-elevated)",
                    borderColor: "var(--onyx-border)",
                  }}
                >
                  <span className="text-[10px] font-mono uppercase font-bold" style={{ color: "var(--onyx-text-muted)" }}>
                    Add New Partner / Sponsor
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <input
                      type="text"
                      placeholder="Partner Name (e.g. Red Bull)"
                      value={newSponsorName}
                      onChange={(e) => setNewSponsorName(e.target.value)}
                      className="onyx-input text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Tier (e.g. Title Partner)"
                      value={newSponsorTier}
                      onChange={(e) => setNewSponsorTier(e.target.value)}
                      className="onyx-input text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Logo URL"
                      value={newSponsorLogo}
                      onChange={(e) => setNewSponsorLogo(e.target.value)}
                      className="onyx-input text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddSponsor}
                      className="onyx-btn-primary px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Partner
                    </button>
                  </div>
                </div>

                {/* Sponsors List */}
                <div className="space-y-2">
                  {sponsors.length === 0 ? (
                    <div className="p-8 text-center text-xs" style={{ color: "var(--onyx-text-muted)" }}>
                      No official tournament sponsors configured. Add partners above and click Save.
                    </div>
                  ) : (
                    sponsors.map((sp, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border flex items-center justify-between gap-3"
                        style={{
                          backgroundColor: "var(--onyx-bg-elevated)",
                          borderColor: "var(--onyx-border)",
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center font-bold text-xs border"
                            style={{
                              backgroundColor: "var(--onyx-card)",
                              borderColor: "var(--onyx-border)",
                              color: "var(--onyx-accent)",
                            }}
                          >
                            {sp.logoUrl ? (
                              <img src={sp.logoUrl} alt="" className="w-full h-full object-contain p-1" />
                            ) : (
                              sp.name.slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <div>
                            <strong className="text-xs font-bold block" style={{ color: "var(--onyx-text-primary)" }}>
                              {sp.name}
                            </strong>
                            <span className="text-[10px] font-mono" style={{ color: "var(--onyx-champagne)" }}>
                              {sp.tier}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveSponsor(idx)}
                          className="onyx-btn-secondary p-1.5 text-xs"
                          title="Remove partner"
                        >
                          <Trash2 className="w-3.5 h-3.5" style={{ color: "var(--onyx-error)" }} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleSaveOrganisation}
                    disabled={savingOrg}
                    className="onyx-btn-primary px-5 py-2 text-xs font-semibold flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" /> Save Partners Showcase
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: DISCORD AUTOMATION & WEBHOOKS (Management Only) */}
          {isManagement && activeTab === "integrations" && (
            <div className="space-y-6">
              <div
                className="p-5 sm:p-6 rounded-2xl border space-y-5"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "var(--onyx-border)",
                  boxShadow: "var(--onyx-shadow-card)",
                }}
              >
                <div className="border-b pb-3" style={{ borderColor: "var(--onyx-border)" }}>
                  <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--onyx-text-primary)" }}>
                    <Radio className="w-4 h-4" style={{ color: "var(--onyx-accent)" }} />
                    Discord Real-Time Match & Bracket Webhook
                  </h3>
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                    Broadcast real-time match results, bracket progressions, and offline station calls straight to campus Discord channels.
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="block text-[11px] font-semibold" style={{ color: "var(--onyx-text-secondary)" }}>
                    Discord Incoming Webhook URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={discordWebhookUrl}
                      onChange={(e) => setDiscordWebhookUrl(e.target.value)}
                      placeholder="https://discord.com/api/webhooks/..."
                      className="onyx-input flex-1 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleTestWebhook}
                      disabled={testingWebhook || !discordWebhookUrl}
                      className="onyx-btn-secondary px-4 py-2 text-xs font-semibold shrink-0 flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {testingWebhook ? "Sending..." : "Test Ping"}
                    </button>
                  </div>
                  <small className="text-[10px] block" style={{ color: "var(--onyx-text-muted)" }}>
                    Create a Webhook in your Discord Server Settings → Integrations → Webhooks.
                  </small>
                </div>

                <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--onyx-border)" }}>
                  <span className="text-[10px] font-mono uppercase font-bold" style={{ color: "var(--onyx-text-muted)" }}>
                    Broadcast Trigger Preferences
                  </span>
                  {[
                    { label: "Dispatch alert on Match Ready & Station Assignment", state: notifyMatches, set: setNotifyMatches },
                    { label: "Dispatch alert on Match Finalization & ELO Recalculation", state: notifyDiscord, set: setNotifyDiscord },
                    { label: "Dispatch alert on Tournament Champion Crowning", state: notifyStations, set: setNotifyStations },
                  ].map((tg, i) => (
                    <label
                      key={i}
                      className="p-3 rounded-xl border flex items-center justify-between cursor-pointer"
                      style={{
                        backgroundColor: "var(--onyx-bg-elevated)",
                        borderColor: "var(--onyx-border)",
                      }}
                    >
                      <span className="text-xs" style={{ color: "var(--onyx-text-secondary)" }}>
                        {tg.label}
                      </span>
                      <input
                        type="checkbox"
                        checked={tg.state}
                        onChange={(e) => tg.set(e.target.checked)}
                        className="rounded"
                        style={{ accentColor: "var(--onyx-accent)" }}
                      />
                    </label>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleSaveOrganisation}
                    disabled={savingOrg}
                    className="onyx-btn-primary px-5 py-2 text-xs font-semibold flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" /> Save Webhook Configuration
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: OWNER EXCLUSIVE EXECUTIVE DIRECTORATE */}
          {isOwner && activeTab === "directorate" && (
            <div className="space-y-6">
              <div
                className="p-5 sm:p-6 rounded-2xl border space-y-4"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: "rgba(198, 182, 144, 0.4)",
                  boxShadow: "var(--onyx-shadow-card)",
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--onyx-border)" }}>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase flex items-center gap-1.5"
                        style={{
                          backgroundColor: "rgba(198, 182, 144, 0.15)",
                          borderColor: "rgba(198, 182, 144, 0.4)",
                          color: "var(--onyx-champagne)",
                        }}
                      >
                        <Crown className="w-3 h-3" />
                        OWNER EXCLUSIVE REGISTRY
                      </span>
                    </div>
                    <h3 className="text-base font-bold flex items-center gap-2" style={{ color: "var(--onyx-text-primary)" }}>
                      <ShieldCheck className="w-4 h-4" style={{ color: "var(--onyx-champagne)" }} />
                      Executive Directorate & Organizer Roles
                    </h3>
                    <p className="text-xs mt-1" style={{ color: "var(--onyx-text-secondary)" }}>
                      Configure official leadership designations, organizer contact numbers, emails, and department tags.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleAddDirectorateRole}
                      className="onyx-btn-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Plus size={14} style={{ color: "var(--onyx-success)" }} /> Add Designation
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDirectorateList}
                      disabled={savingDirectorate}
                      className="onyx-btn-primary px-4 py-1.5 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Save size={14} /> Save Directorate
                    </button>
                  </div>
                </div>

                {/* Official Website Email Highlight */}
                <div
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
                  style={{
                    backgroundColor: "var(--onyx-accent-bg)",
                    borderColor: "var(--onyx-border-accent)",
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: "var(--onyx-card)",
                        borderColor: "var(--onyx-border-accent)",
                        color: "var(--onyx-accent)",
                      }}
                    >
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] font-mono uppercase font-bold block" style={{ color: "var(--onyx-accent)" }}>
                        Official Website Master Email
                      </span>
                      <strong className="text-xs font-mono" style={{ color: "var(--onyx-text-primary)" }}>
                        {OFFICIAL_PLATFORM_EMAIL}
                      </strong>
                    </div>
                  </div>
                  <span className="text-[11px]" style={{ color: "var(--onyx-text-secondary)" }}>
                    Primary campus address for competitive inquiries and partnership requests.
                  </span>
                </div>

                {/* List of Designation Cards */}
                <div className="space-y-3 pt-2">
                  {directorateList.map((orgItem, idx) => {
                    const isPresident =
                      orgItem.name.toLowerCase().includes("gulshan") ||
                      orgItem.designation.toLowerCase().includes("president");

                    return (
                      <div
                        key={orgItem.id || idx}
                        className="p-4 rounded-xl border space-y-3 transition"
                        style={{
                          backgroundColor: isPresident ? "var(--onyx-bg-elevated)" : "var(--onyx-card)",
                          borderColor: isPresident ? "rgba(198, 182, 144, 0.45)" : "var(--onyx-border)",
                          boxShadow: isPresident ? "0 4px 16px rgba(198, 182, 144, 0.08)" : "none",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 border-b pb-2" style={{ borderColor: "var(--onyx-border)" }}>
                          <div className="flex items-center gap-2">
                            <span
                              className="text-[10px] font-mono uppercase font-bold flex items-center gap-1.5"
                              style={{ color: isPresident ? "var(--onyx-champagne)" : "var(--onyx-text-muted)" }}
                            >
                              {isPresident ? <Crown className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
                              Designation #{idx + 1}
                            </span>
                            {isPresident && (
                              <span
                                className="px-1.5 py-0.5 rounded text-[9px] font-bold border"
                                style={{
                                  backgroundColor: "rgba(198, 182, 144, 0.15)",
                                  borderColor: "rgba(198, 182, 144, 0.35)",
                                  color: "var(--onyx-champagne)",
                                }}
                              >
                                LEAD ORGANIZER / OWNER
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemoveDirectorateRole(idx)}
                            className="p-1 rounded transition flex items-center gap-1 text-[11px]"
                            style={{ color: "var(--onyx-text-muted)" }}
                            title="Remove designation"
                          >
                            <Trash2 size={13} style={{ color: "var(--onyx-error)" }} />
                            <span className="hidden sm:inline">Delete</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                              Designation Title
                            </label>
                            <input
                              type="text"
                              value={orgItem.designation}
                              onChange={(e) =>
                                handleUpdateDirectorateField(idx, "designation", e.target.value)
                              }
                              placeholder="e.g. President & Lead Organizer"
                              className="onyx-input w-full text-xs font-medium"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                              Department / Badge Tag
                            </label>
                            <input
                              type="text"
                              value={orgItem.badge}
                              onChange={(e) =>
                                handleUpdateDirectorateField(idx, "badge", e.target.value)
                              }
                              placeholder="e.g. DIRECTORATE"
                              className="onyx-input w-full text-xs font-mono"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                              Organizer Full Name
                            </label>
                            <input
                              type="text"
                              value={orgItem.name}
                              onChange={(e) =>
                                handleUpdateDirectorateField(idx, "name", e.target.value)
                              }
                              placeholder="Gulshan Sagar"
                              className="onyx-input w-full text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                              Contact Phone Number
                            </label>
                            <input
                              type="text"
                              value={orgItem.phone}
                              onChange={(e) =>
                                handleUpdateDirectorateField(idx, "phone", e.target.value)
                              }
                              placeholder="+91 93196 97392"
                              className="onyx-input w-full text-xs font-mono"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-semibold block mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                              Official Email Address
                            </label>
                            <input
                              type="email"
                              value={orgItem.email}
                              onChange={(e) =>
                                handleUpdateDirectorateField(idx, "email", e.target.value)
                              }
                              placeholder={OFFICIAL_PLATFORM_EMAIL}
                              className="onyx-input w-full text-xs font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t" style={{ borderColor: "var(--onyx-border)" }}>
                  <button
                    type="button"
                    onClick={handleResetDirectorateList}
                    className="text-xs flex items-center gap-1.5 transition"
                    style={{ color: "var(--onyx-text-secondary)" }}
                  >
                    <RotateCcw size={13} /> Reset Directorate to System Defaults
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddDirectorateRole}
                      className="onyx-btn-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Plus size={14} style={{ color: "var(--onyx-success)" }} /> Add Role
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDirectorateList}
                      disabled={savingDirectorate}
                      className="onyx-btn-primary px-4 py-1.5 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Save size={14} /> Save Directorate
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Certificate Modal for Searched Player */}
      {certModalOpen && searchedPlayer && (
        <CertificateModal
          isOpen={certModalOpen}
          onClose={() => setCertModalOpen(false)}
          data={{
            recipientName: searchedPlayer.displayName,
            gamerTag: searchedPlayer.username,
            tournamentName: "Delhi Technological University Campus Power Rankings",
            game: searchedPlayer.primaryGame.toLowerCase().includes("valorant") ? "valorant" : "tekken7",
            gameTitle: searchedPlayer.primaryGame,
            placement: "1st Place · Champion",
            date: "November 2026",
            certificateId: `DTU-VERIFIED-${searchedPlayer.username.toUpperCase()}`,
          }}
        />
      )}
    </div>
  );
}
