import { useState, useEffect } from "react";
import { ShieldCheck, Cookie, X, Check } from "lucide-react";

interface CookieConsentBannerProps {
  onOpenPrivacy?: () => void;
}

export function CookieConsentBanner({ onOpenPrivacy }: CookieConsentBannerProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(true);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("onyx_cookie_consent");
      if (!stored) {
        // Show banner after brief delay for smooth entrance
        const timer = setTimeout(() => setIsVisible(true), 800);
        return () => clearTimeout(timer);
      }
    } catch {
      // Fallback
    }
  }, []);

  const handleAcceptAll = () => {
    try {
      localStorage.setItem(
        "onyx_cookie_consent",
        JSON.stringify({ necessary: true, analytics: true, timestamp: Date.now() }),
      );
    } catch {
      // Ignore
    }
    setIsVisible(false);
  };

  const handleEssentialOnly = () => {
    try {
      localStorage.setItem(
        "onyx_cookie_consent",
        JSON.stringify({ necessary: true, analytics: false, timestamp: Date.now() }),
      );
    } catch {
      // Ignore
    }
    setIsVisible(false);
  };

  const handleSaveCustom = () => {
    try {
      localStorage.setItem(
        "onyx_cookie_consent",
        JSON.stringify({ necessary: true, analytics: analyticsEnabled, timestamp: Date.now() }),
      );
    } catch {
      // Ignore
    }
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie Preferences"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-md z-[9999] animate-in fade-in slide-in-from-bottom-5 duration-300"
    >
      <div
        className="p-5 rounded-3xl border text-white relative"
        style={{
          background: "linear-gradient(165deg, rgba(16, 25, 38, 0.52) 0%, rgba(10, 16, 25, 0.38) 100%)",
          backdropFilter: "blur(24px) saturate(190%)",
          WebkitBackdropFilter: "blur(24px) saturate(190%)",
          borderColor: "rgba(255, 255, 255, 0.16)",
          boxShadow:
            "0 24px 60px -10px rgba(0, 0, 0, 0.70), 0 0 24px var(--theme-glow, rgba(255, 38, 63, 0.18)), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.28), inset 0 -1.5px 2px rgba(0, 0, 0, 0.45)",
        }}
      >
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 text-sm font-bold tracking-tight">
            <Cookie className="w-4 h-4 text-[#FF263F]" />
            <span>Privacy & Cookie Preferences</span>
          </div>
          <button
            type="button"
            onClick={handleEssentialOnly}
            className="text-zinc-400 hover:text-white transition p-1"
            aria-label="Close banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-300 leading-relaxed mb-4">
          ONYX DTU uses essential cookies for secure authentication and optional telemetry to improve tournament
          matchmaking and leaderboard calibration.{" "}
          {onOpenPrivacy && (
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="underline underline-offset-2 text-white hover:text-[#FF263F] transition bg-transparent border-0 p-0 cursor-pointer"
            >
              Privacy Policy
            </button>
          )}
        </p>

        {showPreferences && (
          <div className="space-y-2.5 p-3 rounded-xl bg-white/5 border border-white/10 mb-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <strong className="block text-zinc-100">Strictly Necessary</strong>
                <span className="text-[10px] text-zinc-400">Session auth, CSRF prevention & UI state</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                Always Active
              </span>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <div>
                <strong className="block text-zinc-100">Performance Telemetry</strong>
                <span className="text-[10px] text-zinc-400">Anonymous feature usage and matchmaking latency</span>
              </div>
              <input
                type="checkbox"
                checked={analyticsEnabled}
                onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#FF263F] cursor-pointer"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
          <button
            type="button"
            onClick={() => setShowPreferences((v) => !v)}
            className="text-[11px] text-zinc-400 hover:text-white underline underline-offset-2 transition"
          >
            {showPreferences ? "Simple View" : "Customize"}
          </button>

          <div className="flex items-center gap-2 ml-auto">
            {showPreferences ? (
              <button
                type="button"
                onClick={handleSaveCustom}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-white transition"
              >
                Save Preferences
              </button>
            ) : (
              <button
                type="button"
                onClick={handleEssentialOnly}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition"
              >
                Essential Only
              </button>
            )}

            <button
              type="button"
              onClick={handleAcceptAll}
              className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#FF263F] hover:bg-[#E01B33] text-white shadow-lg shadow-rose-950/40 transition active:scale-95"
            >
              Accept All
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
