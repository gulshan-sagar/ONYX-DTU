import { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { ReactNode } from "react";

export type AppearanceMode = "light" | "dark" | "system";

interface AppearanceContextType {
  appearance: AppearanceMode;
  resolvedAppearance: "light" | "dark";
  setAppearance: (mode: AppearanceMode) => void;
}

const AppearanceContext = createContext<AppearanceContextType | null>(null);

const STORAGE_KEY = "onyx_appearance";

function getSystemPreference(): "light" | "dark" {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function resolveMode(mode: AppearanceMode): "light" | "dark" {
  return mode === "system" ? getSystemPreference() : mode;
}

function applyToDOM(resolved: "light" | "dark") {
  document.documentElement.setAttribute("data-appearance", resolved);
  // Update meta theme-color
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", resolved === "light" ? "#F4F3EF" : "#17232B");
  }
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] = useState<AppearanceMode>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(STORAGE_KEY) as AppearanceMode | null;
      if (saved && ["light", "dark", "system"].includes(saved)) return saved;
    }
    return "dark";
  });

  const [resolvedAppearance, setResolvedAppearance] = useState<"light" | "dark">(() =>
    resolveMode(appearance)
  );

  const setAppearance = useCallback((mode: AppearanceMode) => {
    setAppearanceState(mode);
    localStorage.setItem(STORAGE_KEY, mode);
    const resolved = resolveMode(mode);
    setResolvedAppearance(resolved);
    applyToDOM(resolved);
  }, []);

  // Apply on mount
  useEffect(() => {
    const resolved = resolveMode(appearance);
    setResolvedAppearance(resolved);
    applyToDOM(resolved);
  }, []);

  // Listen for system preference changes when in "system" mode
  useEffect(() => {
    if (appearance !== "system") return;

    const mql = window.matchMedia("(prefers-color-scheme: light)");
    const handler = () => {
      const resolved = getSystemPreference();
      setResolvedAppearance(resolved);
      applyToDOM(resolved);
    };

    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [appearance]);

  return (
    <AppearanceContext.Provider value={{ appearance, resolvedAppearance, setAppearance }}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): AppearanceContextType {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error("useAppearance must be used within AppearanceProvider");
  return ctx;
}
