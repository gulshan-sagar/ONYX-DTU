import { Check, Palette, Sparkles, X, Gamepad2, Sun, Moon, Laptop } from "lucide-react";
import { useTheme, THEMES } from "./ThemeContext";
import type { ThemeKey } from "./ThemeContext";
import { soundFX } from "../audio/soundFX";
import { useAppearance } from "../design-system/AppearanceContext";

interface ThemeSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ThemeSelectorModal({ isOpen, onClose }: ThemeSelectorModalProps) {
  const { currentTheme, setTheme, autoGameTheme, setAutoGameTheme } = useTheme();
  const { appearance, setAppearance } = useAppearance();

  if (!isOpen) return null;

  const handleSelect = (key: ThemeKey) => {
    soundFX.playClick();
    setTheme(key);
  };

  const handleToggleAuto = () => {
    soundFX.playClick();
    setAutoGameTheme(!autoGameTheme);
  };

  return (
    <div
      className="modal-backdrop animate-in fade-in duration-200"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="app-modal max-w-xl w-full"
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-modal-title"
      >
        <div className="modal-heading mb-4 flex items-start justify-between">
          <div>
            <span
              className="modal-eyebrow flex items-center gap-1.5 font-mono text-[10px] uppercase font-bold"
              style={{ color: "var(--onyx-accent)" }}
            >
              <Palette className="w-3.5 h-3.5" />
              ARENA VISUAL EXPERIENCE
            </span>
            <h2
              id="theme-modal-title"
              className="text-xl sm:text-2xl font-bold tracking-tight mt-1"
              style={{ color: "var(--onyx-text-primary)" }}
            >
              Visual Theme & Appearance<span>.</span>
            </h2>
          </div>
          <button
            className="p-1.5 rounded-lg transition hover:opacity-80"
            style={{ color: "var(--onyx-text-secondary)" }}
            onClick={onClose}
            aria-label="Close theme selector"
          >
            <X size={18} />
          </button>
        </div>

        {/* Global Appearance Mode (Light / Dark / System) */}
        <div
          className="p-3.5 rounded-2xl border mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            background: "linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(255, 255, 255, 0.03) 65%, rgba(255, 255, 255, 0.06) 100%)",
            borderColor: "rgba(255, 255, 255, 0.12)",
            boxShadow: "inset 0 2px 6px rgba(0, 0, 0, 0.30), inset 0 -1px 0.5px rgba(255, 255, 255, 0.14)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
          }}
        >
          <div>
            <strong className="text-xs block font-semibold" style={{ color: "var(--onyx-text-primary)" }}>
              Appearance Mode
            </strong>
            <span className="text-[11px] block" style={{ color: "var(--onyx-text-secondary)" }}>
              Porcelain Light, Midnight Slate Dark, or OS Match
            </span>
          </div>

          <div
            className="flex items-center rounded-full p-1 gap-1 border self-start sm:self-auto"
            style={{
              background: "linear-gradient(180deg, rgba(0, 0, 0, 0.22) 0%, rgba(255, 255, 255, 0.04) 100%)",
              borderColor: "rgba(255, 255, 255, 0.12)",
              boxShadow: "inset 0 2px 5px rgba(0, 0, 0, 0.30)",
            }}
          >
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setAppearance("light");
              }}
              className="px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition"
              style={{
                background: appearance === "light" ? "linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(255,255,255,0.10) 100%)" : "transparent",
                color: appearance === "light" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
                border: appearance === "light" ? "1px solid rgba(255,255,255,0.20)" : "1px solid transparent",
                boxShadow: appearance === "light" ? "inset 0 2px 4px rgba(0,0,0,0.25), inset 0 -1px 0 rgba(255,255,255,0.18)" : "none",
              }}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setAppearance("dark");
              }}
              className="px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition"
              style={{
                background: appearance === "dark" ? "linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(255,255,255,0.10) 100%)" : "transparent",
                color: appearance === "dark" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
                border: appearance === "dark" ? "1px solid rgba(255,255,255,0.20)" : "1px solid transparent",
                boxShadow: appearance === "dark" ? "inset 0 2px 4px rgba(0,0,0,0.25), inset 0 -1px 0 rgba(255,255,255,0.18)" : "none",
              }}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setAppearance("system");
              }}
              className="px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition"
              style={{
                background: appearance === "system" ? "linear-gradient(180deg, rgba(0,0,0,0.12) 0%, rgba(255,255,255,0.10) 100%)" : "transparent",
                color: appearance === "system" ? "var(--onyx-accent)" : "var(--onyx-text-secondary)",
                border: appearance === "system" ? "1px solid rgba(255,255,255,0.20)" : "1px solid transparent",
                boxShadow: appearance === "system" ? "inset 0 2px 4px rgba(0,0,0,0.25), inset 0 -1px 0 rgba(255,255,255,0.18)" : "none",
              }}
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>System</span>
            </button>
          </div>
        </div>

        {/* Dynamic Game Theming Switch */}
        <div
          className="p-3.5 rounded-2xl border mb-5 flex items-center justify-between gap-3 shadow-inner"
          style={{
            background: "linear-gradient(180deg, rgba(0, 0, 0, 0.16) 0%, rgba(255, 255, 255, 0.03) 65%, rgba(255, 255, 255, 0.06) 100%)",
            borderColor: "rgba(255, 255, 255, 0.12)",
            boxShadow: "inset 0 2px 6px rgba(0, 0, 0, 0.30), inset 0 -1px 0.5px rgba(255, 255, 255, 0.14)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: "var(--onyx-accent-glow)",
                borderColor: "var(--onyx-border-accent)",
                color: "var(--onyx-accent)",
              }}
            >
              <Gamepad2 className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <strong className="text-xs block font-semibold" style={{ color: "var(--onyx-text-primary)" }}>
                Auto Game-Based Theming
              </strong>
              <small className="text-[11px] block leading-tight" style={{ color: "var(--onyx-text-secondary)" }}>
                Automatically adapts the workspace colors when selecting Valorant, CS2, BGMI, F1 25, R6 Siege, Tekken 7, FC 26, or MK1 tournaments.
              </small>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleAuto}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shrink-0"
            style={{
              backgroundColor: autoGameTheme ? "var(--onyx-accent)" : "var(--onyx-card-subtle)",
              color: autoGameTheme ? "#FFFFFF" : "var(--onyx-text-secondary)",
              border: "1px solid var(--onyx-border-subtle)",
            }}
          >
            {autoGameTheme ? (
              <>
                <Check className="w-3.5 h-3.5" /> Active
              </>
            ) : (
              "Disabled"
            )}
          </button>
        </div>

        <div
          className="text-[11px] uppercase tracking-wider font-bold mb-3 flex items-center gap-1.5"
          style={{ color: "var(--onyx-text-secondary)" }}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Available Arena Themes
        </div>

        {/* Themes Grid */}
        <div className="onyx-tactile-scroll grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6 max-h-[45vh] overflow-y-auto pr-2">
          {(Object.keys(THEMES) as ThemeKey[]).map((key) => {
            const t = THEMES[key];
            const isSelected = currentTheme === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelect(key)}
                className="p-3.5 rounded-2xl text-left transition border flex flex-col justify-between relative group"
                style={{
                  background: isSelected
                    ? `linear-gradient(180deg, rgba(0, 0, 0, 0.14) 0%, color-mix(in srgb, ${t.primary} 14%, transparent) 100%)`
                    : "linear-gradient(180deg, rgba(0, 0, 0, 0.14) 0%, rgba(255, 255, 255, 0.03) 65%, rgba(255, 255, 255, 0.06) 100%)",
                  borderColor: isSelected ? `color-mix(in srgb, ${t.primary} 60%, rgba(255,255,255,0.2))` : "rgba(255, 255, 255, 0.12)",
                  boxShadow: isSelected
                    ? `inset 0 2px 6px rgba(0, 0, 0, 0.28), inset 0 -2px 10px ${t.glow}, 0 0 18px ${t.glow}`
                    : "inset 0 2px 5px rgba(0, 0, 0, 0.26), inset 0 -1px 0.5px rgba(255, 255, 255, 0.12)",
                  backdropFilter: "blur(14px) saturate(180%)",
                  WebkitBackdropFilter: "blur(14px) saturate(180%)",
                }}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className="px-2 py-0.5 rounded text-[9px] font-mono font-bold tracking-wider uppercase border"
                      style={{
                        color: t.primaryHover,
                        borderColor: t.border,
                        background: t.bgAccent,
                      }}
                    >
                      {t.badge}
                    </span>
                    {isSelected && (
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-white"
                        style={{ backgroundColor: "var(--onyx-accent)" }}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <strong className="text-sm font-bold block mb-1" style={{ color: "var(--onyx-text-primary)" }}>
                    {t.name}
                  </strong>
                  <p className="text-[11px] line-clamp-2 leading-relaxed" style={{ color: "var(--onyx-text-secondary)" }}>
                    {t.description}
                  </p>
                </div>

                {/* Background Artwork & Color swatches preview */}
                <div
                  className="flex items-center gap-2 mt-3 pt-2.5 border-t"
                  style={{ borderColor: "var(--onyx-border-subtle)" }}
                >
                  {t.bgImage && (
                    <div className="w-12 h-7 rounded-md overflow-hidden border border-white/20 shrink-0 shadow-sm relative">
                      <img src={t.bgImage} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div
                    className="w-4 h-4 rounded-full border border-black/20 shadow-sm"
                    style={{ background: t.primary }}
                    title="Primary Accent"
                  />
                  <div
                    className="w-4 h-4 rounded-full border border-black/20 shadow-sm"
                    style={{ background: t.primaryHover }}
                    title="Hover Glow"
                  />
                  <div
                    className="w-4 h-4 rounded-full border border-black/20 shadow-sm"
                    style={{ background: t.border }}
                    title="Accent Border"
                  />
                  <span className="text-[10px] font-mono ml-auto" style={{ color: "var(--onyx-text-muted)" }}>
                    {t.primary}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div
          className="modal-actions border-t pt-4 flex items-center justify-between"
          style={{ borderColor: "var(--onyx-border-subtle)" }}
        >
          <span className="text-[11px]" style={{ color: "var(--onyx-text-secondary)" }}>
            Current Theme: <strong style={{ color: "var(--onyx-text-primary)" }}>{THEMES[currentTheme].name}</strong>
          </span>
          <button
            type="button"
            className="onyx-btn onyx-btn-primary"
            onClick={onClose}
          >
            Apply & Close
          </button>
        </div>
      </section>
    </div>
  );
}
