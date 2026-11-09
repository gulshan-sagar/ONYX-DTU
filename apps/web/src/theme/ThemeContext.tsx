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
    description: "Official ONYX DTU esports signature crimson ring & deep graphite aura.",
    bgImage: "/assets/themes/theme-default.jpg",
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
    description: "Fiery volcanic ember, Mishima golden electric flame & dual laser split.",
    bgImage: "/assets/themes/theme-tekken.jpg",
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
    description: "UEFA Champions League electric stadium cyan, fireworks & turf emerald.",
    bgImage: "/assets/themes/theme-fc26.jpg",
  },
  mortal_kombat1: {
    id: "mortal_kombat1",
    name: "Mortal Kombat 1 · Dragon Blood",
    gameTitle: "Mortal Kombat 1",
    badge: "NETHERREALM",
    primary: "#dc2626",
    primaryHover: "#ef4444",
    border: "#571616",
    bgAccent: "#240909",
    glow: "rgba(220, 38, 38, 0.42)",
    gradient: "linear-gradient(135deg, #450a0a 0%, #290808 50%, #140404 100%)",
    description: "NetherRealm bloodfire, obsidian dragon smoke & crimson steel.",
    bgImage: "/assets/themes/theme-default.jpg",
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
    description: "Riot Games Radiant strike squad, tactical combat red & gunmetal.",
    bgImage: "/assets/themes/theme-valorant.jpg",
  },
  cs2: {
    id: "cs2",
    name: "Counter Strike 2 · Tactical Gold",
    gameTitle: "Counter Strike 2",
    badge: "TACTICAL CS2",
    primary: "#eab308",
    primaryHover: "#facc15",
    border: "#584209",
    bgAccent: "#261c04",
    glow: "rgba(234, 179, 8, 0.38)",
    gradient: "linear-gradient(135deg, #422006 0%, #261604 50%, #120b02 100%)",
    description: "Valve Source 2 tactical amber, desert camo & carbon Kevlar.",
    bgImage: "/assets/themes/theme-default.jpg",
  },
  bgmi: {
    id: "bgmi",
    name: "BGMI · Battlegrounds WWCD",
    gameTitle: "Battlegrounds Mobile India",
    badge: "CHICKEN DINNER",
    primary: "#84cc16",
    primaryHover: "#a3e635",
    border: "#365314",
    bgAccent: "#1a2e05",
    glow: "rgba(132, 204, 22, 0.38)",
    gradient: "linear-gradient(135deg, #1c3d0b 0%, #142807 50%, #0a1403 100%)",
    description: "Erangel airdrop gold, combat camouflage & WWCD victor green.",
    bgImage: "/assets/themes/theme-default.jpg",
  },
  f1_25: {
    id: "f1_25",
    name: "F1 25 · Scuderia Apex",
    gameTitle: "Formula 1 2025/26",
    badge: "FIA GRAND PRIX",
    primary: "#e11d48",
    primaryHover: "#f43f5e",
    border: "#6b1426",
    bgAccent: "#2b0910",
    glow: "rgba(225, 29, 72, 0.42)",
    gradient: "linear-gradient(135deg, #500717 0%, #2b080f 50%, #140306 100%)",
    description: "Grand Prix pitlane carbon fiber, Pirelli red & turbo velocity.",
    bgImage: "/assets/themes/theme-default.jpg",
  },
  r6_siege: {
    id: "r6_siege",
    name: "Rainbow Six Siege · Special Forces",
    gameTitle: "Rainbow Six Siege",
    badge: "SIX SPECIAL OPS",
    primary: "#0284c7",
    primaryHover: "#38bdf8",
    border: "#075985",
    bgAccent: "#082f49",
    glow: "rgba(2, 132, 199, 0.38)",
    gradient: "linear-gradient(135deg, #0c4a6e 0%, #082f49 50%, #031422 100%)",
    description: "Tactical breach navy, defuser cyan & Six Siege orange.",
    bgImage: "/assets/themes/theme-default.jpg",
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

interface ThemeContextType {
  currentTheme: ThemeKey;
  config: ThemeConfig;
  setTheme: (theme: ThemeKey) => void;
  setGameTheme: (game: GameThemeKey | null) => void;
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
      return saved !== "false"; // Default true: game-based theme changes enabled!
    }
    return true;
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

    // Apply data-theme attribute on root for specialized CSS targeting
    root.setAttribute("data-theme", themeKey);
  };

  useEffect(() => {
    applyTheme(currentTheme);
    localStorage.setItem("onyx_theme", currentTheme);
  }, [currentTheme]);

  const setTheme = (theme: ThemeKey) => {
    setCurrentThemeState(theme);
  };

  const setAutoGameTheme = (enabled: boolean) => {
    setAutoGameThemeState(enabled);
    localStorage.setItem("onyx_auto_game_theme", String(enabled));
  };

  const setGameTheme = (game: GameThemeKey | null) => {
    if (!autoGameTheme) return;
    if (game && THEMES[game]) {
      setCurrentThemeState(game);
    } else {
      // Revert to DTU crimson or saved user theme
      const saved = (localStorage.getItem("onyx_theme") as ThemeKey) || "dtu-crimson";
      setCurrentThemeState(saved);
    }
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
