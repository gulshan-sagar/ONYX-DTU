import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

export type ThemeKey =
  | "dtu-crimson"
  | "tekken7"
  | "fc26"
  | "mortal_kombat1"
  | "valorant"
  | "r6_siege"
  | "cs2"
  | "bgmi"
  | "f1_25"
  | "cyberpunk"
  | "midnight";

export type GameThemeKey =
  | "tekken7"
  | "fc26"
  | "mortal_kombat1"
  | "valorant"
  | "r6_siege"
  | "cs2"
  | "bgmi"
  | "f1_25";

export interface ThemeConfig {
  id: ThemeKey;
  name: string;
  gameTitle?: string;
  badge: string;
  primary: string;
  primaryHover: string;
  border: string;
  bgAccent: string;
  glow: string;
  gradient: string;
  description: string;
  bgImage: string;
  bgOverlay?: string;
}

export const THEMES: Record<ThemeKey, ThemeConfig> = {
  "dtu-crimson": {
    id: "dtu-crimson",
    name: "DTU Crimson (Default)",
    badge: "DTU SIGNATURE",
    primary: "#FF263F",
    primaryHover: "#FF4D64",
    border: "rgba(255, 38, 63, 0.35)",
    bgAccent: "rgba(255, 38, 63, 0.14)",
    glow: "rgba(255, 38, 63, 0.35)",
    gradient: "linear-gradient(135deg, #FF263F 0%, #B91C1C 100%)",
    description: "Official ONYX DTU esports signature crimson ring on dark satin background.",
    bgImage: "/assets/themes/theme-default.jpg",
    bgOverlay:
      "radial-gradient(ellipse 90% 55% at 55% 5%, rgba(255, 38, 63, 0.22) 0%, transparent 65%), linear-gradient(to bottom, rgba(11, 17, 24, 0.35) 0%, rgba(11, 17, 24, 0.58) 220px, rgba(11, 17, 24, 0.82) 480px, rgba(11, 17, 24, 0.96) 720px, #0B1118 960px, #0B1118 100%)",
  },
  tekken7: {
    id: "tekken7",
    name: "Tekken 7 · Iron Fist",
    gameTitle: "Tekken 7",
    badge: "MISHIMA ELECTRIC",
    primary: "#f59e0b",
    primaryHover: "#fbbf24",
    border: "rgba(245, 158, 11, 0.35)",
    bgAccent: "rgba(245, 158, 11, 0.14)",
    glow: "rgba(245, 158, 11, 0.38)",
    gradient: "linear-gradient(135deg, #f59e0b 0%, #b45309 100%)",
    description: "Heihachi & Kazuya Mishima split face with vertical red laser blade.",
    bgImage: "/assets/themes/theme-tekken.jpg",
    bgOverlay:
      "radial-gradient(ellipse 90% 55% at 55% 5%, rgba(245, 158, 11, 0.22) 0%, transparent 65%), linear-gradient(to bottom, rgba(11, 17, 24, 0.30) 0%, rgba(11, 17, 24, 0.55) 220px, rgba(11, 17, 24, 0.80) 480px, rgba(11, 17, 24, 0.96) 720px, #0B1118 960px, #0B1118 100%)",
  },
  fc26: {
    id: "fc26",
    name: "EA FC 26 · Pitch Neon",
    gameTitle: "EA SPORTS FC 26",
    badge: "CHAMPIONS CYAN",
    primary: "#06b6d4",
    primaryHover: "#22d3ee",
    border: "rgba(6, 182, 212, 0.35)",
    bgAccent: "rgba(6, 182, 212, 0.14)",
    glow: "rgba(6, 182, 212, 0.38)",
    gradient: "linear-gradient(135deg, #06b6d4 0%, #0e7490 100%)",
    description: "EA SPORTS FC 26 grass pitch with stadium lights and atmospheric fog.",
    bgImage: "/assets/themes/theme-fc26.jpg",
    bgOverlay:
      "radial-gradient(ellipse 90% 55% at 55% 5%, rgba(6, 182, 212, 0.22) 0%, transparent 65%), linear-gradient(to bottom, rgba(11, 17, 24, 0.35) 0%, rgba(11, 17, 24, 0.58) 220px, rgba(11, 17, 24, 0.82) 480px, rgba(11, 17, 24, 0.96) 720px, #0B1118 960px, #0B1118 100%)",
  },
  valorant: {
    id: "valorant",
    name: "Valorant · Radiant Strike",
    gameTitle: "Valorant",
    badge: "RADIANT STRIKE",
    primary: "#ff4655",
    primaryHover: "#ff6b77",
    border: "rgba(255, 70, 85, 0.35)",
    bgAccent: "rgba(255, 70, 85, 0.14)",
    glow: "rgba(255, 70, 85, 0.40)",
    gradient: "linear-gradient(135deg, #ff4655 0%, #be123c 100%)",
    description: "Ascent aerial view with bold neon red VALORANT tactical typography.",
    bgImage: "/assets/themes/theme-valorant.webp",
    bgOverlay:
      "radial-gradient(ellipse 90% 55% at 55% 5%, rgba(255, 70, 85, 0.22) 0%, transparent 65%), linear-gradient(to bottom, rgba(11, 17, 24, 0.35) 0%, rgba(11, 17, 24, 0.58) 220px, rgba(11, 17, 24, 0.82) 480px, rgba(11, 17, 24, 0.96) 720px, #0B1118 960px, #0B1118 100%)",
  },
  cs2: {
    id: "cs2",
    name: "Counter-Strike 2 · Tactical Strike",
    gameTitle: "Counter Strike 2",
    badge: "TACTICAL CS2",
    primary: "#f97316",
    primaryHover: "#fb923c",
    border: "rgba(249, 115, 22, 0.35)",
    bgAccent: "rgba(249, 115, 22, 0.14)",
    glow: "rgba(249, 115, 22, 0.40)",
    gradient: "linear-gradient(135deg, #f97316 0%, #c2410c 100%)",
    description: "Valve Counter-Strike 2 tactical operators with glowing orange goggles.",
    bgImage: "/assets/themes/theme-cs2.jpg",
    bgOverlay:
      "radial-gradient(ellipse 90% 55% at 55% 5%, rgba(249, 115, 22, 0.25) 0%, transparent 65%), linear-gradient(to bottom, rgba(11, 17, 24, 0.52) 0%, rgba(11, 17, 24, 0.70) 220px, rgba(11, 17, 24, 0.88) 480px, rgba(11, 17, 24, 0.98) 720px, #0B1118 960px, #0B1118 100%)",
  },
  bgmi: {
    id: "bgmi",
    name: "BGMI · Battlegrounds WWCD",
    gameTitle: "Battlegrounds Mobile India",
    badge: "CHICKEN DINNER",
    primary: "#f59e0b",
    primaryHover: "#fbbf24",
    border: "rgba(245, 158, 11, 0.35)",
    bgAccent: "rgba(245, 158, 11, 0.14)",
    glow: "rgba(245, 158, 11, 0.38)",
    gradient: "linear-gradient(135deg, #f59e0b 0%, #b45309 100%)",
    description: "Iconic Level 3 Spetsnaz helmet character with parachute and combat ember.",
    bgImage: "/assets/themes/theme-bgmi.jpg",
    bgOverlay:
      "radial-gradient(ellipse 90% 55% at 55% 5%, rgba(245, 158, 11, 0.22) 0%, transparent 65%), linear-gradient(to bottom, rgba(11, 17, 24, 0.38) 0%, rgba(11, 17, 24, 0.60) 220px, rgba(11, 17, 24, 0.84) 480px, rgba(11, 17, 24, 0.96) 720px, #0B1118 960px, #0B1118 100%)",
  },
  r6_siege: {
    id: "r6_siege",
    name: "Rainbow Six Siege · Special Forces",
    gameTitle: "Rainbow Six Siege",
    badge: "SIX SPECIAL OPS",
    primary: "#0284c7",
    primaryHover: "#38bdf8",
    border: "rgba(2, 132, 199, 0.35)",
    bgAccent: "rgba(2, 132, 199, 0.14)",
    glow: "rgba(2, 132, 199, 0.38)",
    gradient: "linear-gradient(135deg, #0284c7 0%, #0369a1 100%)",
    description: "SAS operative in gas mask with shotgun under arena tactical spotlight.",
    bgImage: "/assets/themes/theme-r6.jpg",
    bgOverlay:
      "radial-gradient(ellipse 90% 55% at 55% 5%, rgba(2, 132, 199, 0.22) 0%, transparent 65%), linear-gradient(to bottom, rgba(11, 17, 24, 0.35) 0%, rgba(11, 17, 24, 0.58) 220px, rgba(11, 17, 24, 0.82) 480px, rgba(11, 17, 24, 0.96) 720px, #0B1118 960px, #0B1118 100%)",
  },
  f1_25: {
    id: "f1_25",
    name: "F1 25 · Scuderia Apex",
    gameTitle: "Formula 1 2025/26",
    badge: "FIA GRAND PRIX",
    primary: "#e11d48",
    primaryHover: "#f43f5e",
    border: "rgba(225, 29, 72, 0.35)",
    bgAccent: "rgba(225, 29, 72, 0.14)",
    glow: "rgba(225, 29, 72, 0.40)",
    gradient: "linear-gradient(135deg, #e11d48 0%, #9f1239 100%)",
    description: "Official EA SPORTS F1 25 emblem on high-octane engine carbon.",
    bgImage: "/assets/themes/theme-f1.jpg",
    bgOverlay:
      "radial-gradient(ellipse 90% 55% at 55% 5%, rgba(225, 29, 72, 0.22) 0%, transparent 65%), linear-gradient(to bottom, rgba(11, 17, 24, 0.35) 0%, rgba(11, 17, 24, 0.58) 220px, rgba(11, 17, 24, 0.82) 480px, rgba(11, 17, 24, 0.96) 720px, #0B1118 960px, #0B1118 100%)",
  },
  mortal_kombat1: {
    id: "mortal_kombat1",
    name: "Mortal Kombat 1 · Fire God",
    gameTitle: "Mortal Kombat 1",
    badge: "NETHERREALM",
    primary: "#d97706",
    primaryHover: "#f59e0b",
    border: "rgba(217, 119, 6, 0.38)",
    bgAccent: "rgba(217, 119, 6, 0.14)",
    glow: "rgba(217, 119, 6, 0.42)",
    gradient: "linear-gradient(135deg, #d97706 0%, #9a3412 100%)",
    description: "Fire God Liu Kang with flame in hand, golden dragon crest and fighters.",
    bgImage: "/assets/themes/theme-mk1.jpg",
    bgOverlay:
      "radial-gradient(ellipse 90% 55% at 55% 5%, rgba(217, 119, 6, 0.22) 0%, transparent 65%), linear-gradient(to bottom, rgba(11, 17, 24, 0.45) 0%, rgba(11, 17, 24, 0.65) 220px, rgba(11, 17, 24, 0.86) 480px, rgba(11, 17, 24, 0.98) 720px, #0B1118 960px, #0B1118 100%)",
  },
  cyberpunk: {
    id: "cyberpunk",
    name: "Cyberpunk Neon",
    badge: "SYNTHWAVE",
    primary: "#00f2fe",
    primaryHover: "#38bdf8",
    border: "#431f69",
    bgAccent: "#150e26",
    glow: "rgba(0, 242, 254, 0.35)",
    gradient: "linear-gradient(135deg, #2e1065 0%, #180934 50%, #0a0418 100%)",
    description: "High-octane electric cyan, ultra-violet & hyper-pink glow.",
    bgImage: "/assets/themes/theme-default.jpg",
  },
  midnight: {
    id: "midnight",
    name: "OLED Midnight",
    badge: "TITANIUM STEALTH",
    primary: "#94a3b8",
    primaryHover: "#cbd5e1",
    border: "#2e2e38",
    bgAccent: "#16161a",
    glow: "rgba(255, 255, 255, 0.16)",
    gradient: "linear-gradient(135deg, #222228 0%, #141416 50%, #0a0a0c 100%)",
    description: "Pure carbon black, stealth aluminum & tournament silver.",
    bgImage: "/assets/themes/theme-default.jpg",
  },
};

export function normalizeGameKey(rawGame?: string | null): GameThemeKey | null {
  if (!rawGame) return null;
  const g = rawGame.toLowerCase().trim().replace(/[\s\-_:]+/g, "");
  if (g === "all" || g === "none" || g === "default" || g === "campus") return null;
  if (g.includes("tekken")) return "tekken7";
  if (g.includes("fc26") || g.includes("eafc") || g.includes("fifa") || g.includes("fc")) return "fc26";
  if (g.includes("valorant") || g.includes("val")) return "valorant";
  if (g.includes("cs2") || g.includes("csgo") || g.includes("counterstrike") || g.includes("counter")) return "cs2";
  if (g.includes("bgmi") || g.includes("pubg") || g.includes("battleground")) return "bgmi";
  if (g.includes("r6") || g.includes("siege") || g.includes("rainbow")) return "r6_siege";
  if (g.includes("f1") || g.includes("formula")) return "f1_25";
  if (g.includes("mk1") || g.includes("mortalkombat") || g.includes("kombat")) return "mortal_kombat1";
  return null;
}

interface ThemeContextType {
  currentTheme: ThemeKey;
  config: ThemeConfig;
  setTheme: (theme: ThemeKey) => void;
  setGameTheme: (game: GameThemeKey | string | null) => void;
  autoGameTheme: boolean;
  setAutoGameTheme: (enabled: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [currentTheme, setCurrentThemeState] = useState<ThemeKey>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("onyx_theme") as ThemeKey;
      if (saved && THEMES[saved]) return saved;
    }
    return "dtu-crimson";
  });

  const [autoGameTheme, setAutoGameThemeState] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("onyx_auto_game_theme");
      return saved === "true"; // Default false: theme changes strictly only when explicitly selected by the user
    }
    return false;
  });

  const applyTheme = (themeKey: ThemeKey) => {
    const config = THEMES[themeKey] || THEMES["dtu-crimson"];
    const root = document.documentElement;

    root.style.setProperty("--theme-primary", config.primary);
    root.style.setProperty("--theme-primary-hover", config.primaryHover);
    root.style.setProperty("--theme-border", config.border);
    root.style.setProperty("--theme-bg-accent", config.bgAccent);
    root.style.setProperty("--theme-glow", config.glow);
    root.style.setProperty("--theme-gradient", config.gradient);

    // Synchronize authoritative ONYX design system variables with game theme color codes
    root.style.setProperty("--onyx-accent", config.primary);
    root.style.setProperty("--onyx-accent-hover", config.primaryHover);
    root.style.setProperty("--onyx-accent-bg", config.bgAccent);
    root.style.setProperty("--onyx-accent-glow", config.glow);
    root.style.setProperty("--onyx-accent-text", config.primary);

    // Apply active game theme background artwork
    const bgUrl = config.bgImage || "/assets/themes/theme-default.jpg";
    root.style.setProperty("--onyx-theme-bg-image", `url('${bgUrl}')`);

    // Dynamically adjust background overlay gradient according to image brightness and palette
    const isLight = root.getAttribute("data-appearance") === "light";
    if (isLight) {
      root.style.removeProperty("--onyx-theme-bg-overlay");
    } else if (config.bgOverlay) {
      root.style.setProperty("--onyx-theme-bg-overlay", config.bgOverlay);
    } else {
      root.style.removeProperty("--onyx-theme-bg-overlay");
    }

    // Apply data-theme attribute on root for specialized CSS targeting
    root.setAttribute("data-theme", themeKey);
  };

  useEffect(() => {
    applyTheme(currentTheme);
    localStorage.setItem("onyx_theme", currentTheme);
  }, [currentTheme]);

  // Re-sync overlay when appearance toggles between light & dark
  useEffect(() => {
    const observer = new MutationObserver(() => {
      applyTheme(currentTheme);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-appearance"],
    });
    return () => observer.disconnect();
  }, [currentTheme]);

  const setTheme = (theme: ThemeKey) => {
    if (THEMES[theme]) {
      setCurrentThemeState(theme);
      if (typeof window !== "undefined") {
        localStorage.setItem("onyx_theme", theme);
      }
    }
  };

  const setAutoGameTheme = (enabled: boolean) => {
    setAutoGameThemeState(enabled);
    if (typeof window !== "undefined") {
      localStorage.setItem("onyx_auto_game_theme", String(enabled));
    }
  };

  const setGameTheme = (_game: GameThemeKey | string | null) => {
    // Global Theme Persistence:
    // Maintain one centralized global theme state across the entire platform.
    // Persist the user's selected theme across navigation, page refreshes and login sessions.
    // Never automatically override it with the default ONYX or FC26 theme. Change themes only when explicitly selected by the user.
  };

  return (
    <ThemeContext.Provider
      value={{
        currentTheme,
        config: THEMES[currentTheme] || THEMES["dtu-crimson"],
        setTheme,
        setGameTheme,
        autoGameTheme,
        setAutoGameTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextType {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
