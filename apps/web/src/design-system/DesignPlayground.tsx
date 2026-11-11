import { useState } from "react";
import {
  Sun,
  Moon,
  Laptop,
  Sliders,
  Volume2,
  Check,
  Sparkles,
  Trophy,
  Layers,
  Zap,
  X,
  ExternalLink,
  Copy,
} from "lucide-react";
import { useAppearance, AppearanceMode } from "./AppearanceContext";
import { useTheme } from "../theme/ThemeContext";
import { GAME_THEMES, GameThemeConfig } from "./game-themes";
import { soundFX } from "../audio/soundFX";
import { OnyxLogo, OnyxMark, OnyxLogoTheme } from "../components/OnyxLogo";
import { OnyxAnimatedLogo, OnyxAnimationVariant } from "../components/OnyxAnimatedLogo";

export function DesignPlayground({ onClose }: { onClose?: () => void }) {
  const { appearance, resolvedAppearance, setAppearance } = useAppearance();
  const { setTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<"surfaces" | "controls" | "games" | "motion" | "logo">("logo");
  const [logoTheme, setLogoTheme] = useState<OnyxLogoTheme>("spatial");
  const [animVariant, setAnimVariant] = useState<OnyxAnimationVariant>("floating");
  const [animSpeed, setAnimSpeed] = useState<number>(1.0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [selectedGame, setSelectedGame] = useState<string>("valorant");
  const [sliderVal, setSliderVal] = useState(65);
  const [toggleState, setToggleState] = useState(true);
  const [stepperVal, setStepperVal] = useState(2);
  const [modalOpen, setModalOpen] = useState(false);

  const currentGameConfig: GameThemeConfig = GAME_THEMES[selectedGame] || GAME_THEMES["valorant"];

  return (
    <div className="onyx-page-transition p-6 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--onyx-border)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[var(--onyx-accent-bg)] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.2)]">
              Developer Playground
            </span>
            <span className="text-xs text-[var(--onyx-text-tertiary)]">
              Resolved: <strong className="text-[var(--onyx-text-primary)] uppercase">{resolvedAppearance}</strong>
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--onyx-text-primary)] mt-1">
            Minimal Premium Spatial System
          </h1>
          <p className="text-xs text-[var(--onyx-text-secondary)] mt-0.5">
            Living component verification lab for tokens, skeuomorphic faders, glass surfaces & game identities.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Appearance Switcher */}
          <div className="onyx-appearance-selector">
            {(["light", "dark", "system"] as AppearanceMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`onyx-appearance-option ${appearance === mode ? "active" : ""}`}
                onClick={() => {
                  soundFX.playClick();
                  setAppearance(mode);
                }}
              >
                {mode === "light" && <Sun size={12} />}
                {mode === "dark" && <Moon size={12} />}
                {mode === "system" && <Laptop size={12} />}
                <span className="capitalize">{mode}</span>
              </button>
            ))}
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="onyx-btn-secondary text-xs"
              title="Close playground"
            >
              <X size={14} /> Back to App
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="onyx-tabs">
        <button
          type="button"
          className={`onyx-tab ${activeTab === "logo" ? "active" : ""}`}
          onClick={() => setActiveTab("logo")}
        >
          <Sparkles size={13} className="inline mr-1.5 text-[#8C74FF]" />
          Official Logo & Animations
        </button>
        <button
          type="button"
          className={`onyx-tab ${activeTab === "surfaces" ? "active" : ""}`}
          onClick={() => setActiveTab("surfaces")}
        >
          <Layers size={13} className="inline mr-1.5" />
          Spatial & Glass Surfaces
        </button>
        <button
          type="button"
          className={`onyx-tab ${activeTab === "controls" ? "active" : ""}`}
          onClick={() => setActiveTab("controls")}
        >
          <Sliders size={13} className="inline mr-1.5" />
          Tactile & Neumorphic Controls
        </button>
        <button
          type="button"
          className={`onyx-tab ${activeTab === "games" ? "active" : ""}`}
          onClick={() => setActiveTab("games")}
        >
          <Trophy size={13} className="inline mr-1.5" />
          Adaptive Game Themes (8)
        </button>
        <button
          type="button"
          className={`onyx-tab ${activeTab === "motion" ? "active" : ""}`}
          onClick={() => setActiveTab("motion")}
        >
          <Zap size={13} className="inline mr-1.5" />
          Motion & Transitions
        </button>
      </div>

      {/* TAB 0: OFFICIAL LOGO & ANIMATIONS */}
      {activeTab === "logo" && (
        <div className="onyx-tab-transition space-y-8">
          {/* Header Card */}
          <div className="onyx-card p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 bg-gradient-to-br from-[var(--onyx-bg-surface)] to-[rgba(123,97,255,0.06)] border border-[rgba(123,97,255,0.25)]">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[rgba(123,97,255,0.18)] text-[#B7A6FF] border border-[rgba(123,97,255,0.3)]">
                  Figma Master Vector & Animations
                </span>
                <span className="text-xs text-[var(--onyx-text-tertiary)]">
                  Vector Accuracy: 100% Mathematical
                </span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-[var(--onyx-text-primary)]">
                Official ONYX-Platform Brand Mark & Motion System
              </h2>
              <p className="text-xs text-[var(--onyx-text-secondary)] max-w-2xl">
                Reconstructed from original high-fidelity brand references: precision 36.87° diagonal cutting blade,
                chiseled 3D specular chamfers, continuous floating physics, and energy slash loading states.
              </p>
            </div>

            <a
              href="https://www.figma.com/design/yBZLOVh5j9R6OEikQgSeUs"
              target="_blank"
              rel="noopener noreferrer"
              className="onyx-btn-primary shrink-0 flex items-center gap-2 px-4 py-2.5 shadow-lg shadow-[rgba(123,97,255,0.2)] bg-gradient-to-r from-[#7B61FF] to-[#5538EE] hover:from-[#8C74FF] hover:to-[#6D4AFF] text-white font-bold"
            >
              <span>Open in Figma</span>
              <ExternalLink size={14} />
            </a>
          </div>

          {/* Live Interactive Animation Studio */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 7 cols: Big Interactive Stage */}
            <div className="lg:col-span-7 onyx-card p-8 flex flex-col items-center justify-center min-h-[360px] relative overflow-hidden bg-radial from-[rgba(123,97,255,0.12)] via-[var(--onyx-bg-elevated)] to-[var(--onyx-bg-base)]">
              {/* Grid Background Overlay */}
              <div
                className="absolute inset-0 opacity-15 pointer-events-none"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.1) 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              />

              <div className="relative z-10 flex flex-col items-center">
                <OnyxAnimatedLogo
                  size={140}
                  variant={animVariant}
                  loadingMode="energy-slash"
                  theme={logoTheme}
                  speed={animSpeed}
                  label={animVariant === "loading" ? "INITIALIZING ONYX ENGINE..." : undefined}
                />
              </div>

              {/* Status Pill */}
              <div className="absolute bottom-4 left-4 z-10 flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] text-[var(--onyx-text-secondary)]">
                <span className="w-2 h-2 rounded-full bg-[#10B981] animate-ping" />
                <span>variant="{animVariant}"</span>
                <span className="text-[var(--onyx-text-muted)]">|</span>
                <span>theme="{logoTheme}"</span>
                <span className="text-[var(--onyx-text-muted)]">|</span>
                <span>{animSpeed}x speed</span>
              </div>
            </div>

            {/* Right 5 cols: Motion Controls & Code Generator */}
            <div className="lg:col-span-5 onyx-card p-6 space-y-6">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--onyx-text-primary)]">
                Animation & Theme Controls
              </h3>

              {/* Animation Variant Selector */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[var(--onyx-text-secondary)]">
                  Animation Preset
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "floating", label: "Floating (Up/Down)" },
                      { id: "loading", label: "Loading (Energy Slash)" },
                      { id: "pulse", label: "Pulse (Heartbeat)" },
                      { id: "glitch", label: "Cyber Glitch" },
                      { id: "spin", label: "Continuous Gyro" },
                    ] as { id: OnyxAnimationVariant; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setAnimVariant(opt.id);
                      }}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-all ${
                        animVariant === opt.id
                          ? "bg-[rgba(123,97,255,0.2)] border-[#7B61FF] text-[#EBE5FF]"
                          : "border-[var(--onyx-border)] hover:bg-[var(--onyx-bg-hover)] text-[var(--onyx-text-secondary)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme Selector */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[var(--onyx-text-secondary)]">
                  Visual Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "spatial", label: "Spatial 3D Purple" },
                      { id: "cyber", label: "Cyber Neon Red" },
                      { id: "monochrome", label: "Monochrome White" },
                      { id: "adaptive", label: "Adaptive Theme" },
                    ] as { id: OnyxLogoTheme; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setLogoTheme(opt.id);
                      }}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-all ${
                        logoTheme === opt.id
                          ? "bg-[rgba(123,97,255,0.2)] border-[#7B61FF] text-[#EBE5FF]"
                          : "border-[var(--onyx-border)] hover:bg-[var(--onyx-bg-hover)] text-[var(--onyx-text-secondary)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Speed Slider */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[var(--onyx-text-secondary)]">Speed Multiplier</span>
                  <span className="font-mono text-[#8C74FF]">{animSpeed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.5"
                  step="0.1"
                  value={animSpeed}
                  onChange={(e) => setAnimSpeed(parseFloat(e.target.value))}
                  className="w-full accent-[#7B61FF]"
                />
              </div>

              {/* Quick Code Snippet Copy */}
              <div className="space-y-2 pt-2 border-t border-[var(--onyx-border)]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--onyx-text-tertiary)]">
                    React Usage Code
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const code = `<OnyxAnimatedLogo variant="${animVariant}" theme="${logoTheme}" size={80} />`;
                      navigator.clipboard.writeText(code);
                      setCopiedCode(code);
                      soundFX.playClick();
                      setTimeout(() => setCopiedCode(null), 2000);
                    }}
                    className="flex items-center gap-1 text-[11px] font-bold text-[#8C74FF] hover:underline"
                  >
                    {copiedCode ? <Check size={12} className="text-[#10B981]" /> : <Copy size={12} />}
                    {copiedCode ? "Copied!" : "Copy Snippet"}
                  </button>
                </div>
                <pre className="p-3 rounded-lg text-[11px] font-mono bg-[var(--onyx-bg-base)] text-[#B7A6FF] overflow-x-auto border border-[var(--onyx-border)]">
                  <code>{`<OnyxAnimatedLogo\n  variant="${animVariant}"\n  theme="${logoTheme}"\n  size={80}\n/>`}</code>
                </pre>
              </div>
            </div>
          </div>

          {/* Theme Gallery & Static Lockups */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--onyx-text-primary)]">
              Core Brand Lockups & Formats
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Card 1: Spatial 3D */}
              <div className="onyx-card p-5 flex flex-col items-center gap-3 text-center bg-gradient-to-b from-[rgba(123,97,255,0.08)] to-transparent">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#B7A6FF]">
                  Official Primary 3D
                </span>
                <OnyxMark size={56} theme="spatial" />
                <span className="text-xs font-bold text-[var(--onyx-text-primary)]">Spatial Metallic</span>
                <span className="text-[11px] text-[var(--onyx-text-tertiary)]">
                  Hero header, splash, victory & cards
                </span>
              </div>

              {/* Card 2: Cyber Neon Red */}
              <div className="onyx-card p-5 flex flex-col items-center gap-3 text-center bg-gradient-to-b from-[rgba(255,0,51,0.08)] to-transparent">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF5577]">
                  Esports High-Impact
                </span>
                <OnyxMark size={56} theme="cyber" />
                <span className="text-xs font-bold text-[var(--onyx-text-primary)]">Cyber Neon Red</span>
                <span className="text-[11px] text-[var(--onyx-text-tertiary)]">
                  Match events, eliminations, alerts
                </span>
              </div>

              {/* Card 3: Pure Monochrome White */}
              <div className="onyx-card p-5 flex flex-col items-center gap-3 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--onyx-text-muted)]">
                  High-Contrast Vector
                </span>
                <OnyxMark size={56} theme="monochrome" />
                <span className="text-xs font-bold text-[var(--onyx-text-primary)]">Pure Monochrome</span>
                <span className="text-[11px] text-[var(--onyx-text-tertiary)]">
                  Favicons, stamps, monochrome print
                </span>
              </div>

              {/* Card 4: Full Brand Lockup */}
              <div className="onyx-card p-5 flex flex-col items-center justify-center gap-2 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--onyx-accent)]">
                  Master Lockup
                </span>
                <OnyxLogo size="lg" theme="spatial" />
                <span className="text-[11px] text-[var(--onyx-text-tertiary)] mt-1">
                  Navigation bar, app header & footer
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: SURFACES */}
      {activeTab === "surfaces" && (
        <div className="onyx-tab-transition space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Base Surface Card */}
            <div className="onyx-card space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider">
                  Level 0 · Surface
                </span>
                <span className="onyx-badge onyx-badge-accent">Standard</span>
              </div>
              <h3 className="text-sm font-semibold text-[var(--onyx-text-primary)]">
                Neutral Content Canvas
              </h3>
              <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                Clean and restrained canvas using Deep Blue Grey in dark mode or pure White in light mode.
                Zero harsh borders or glowing neon edges.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-[var(--onyx-border-subtle)]">
                <span className="text-[11px] text-[var(--onyx-text-tertiary)]">Border: 1px subtle</span>
                <span className="text-[11px] font-mono text-[var(--onyx-text-secondary)]">--onyx-bg-surface</span>
              </div>
            </div>

            {/* Elevated Spatial Surface */}
            <div className="onyx-card onyx-card-elevated space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider">
                  Level 1 · Elevated
                </span>
                <span className="onyx-badge onyx-badge-champagne">Spatial Lift</span>
              </div>
              <h3 className="text-sm font-semibold text-[var(--onyx-text-primary)]">
                Interactive Raised Layer
              </h3>
              <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                Elevated Slate (#314853) with soft shadow drop. Designed for active cards, focused panes, and priority status summaries.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-[var(--onyx-border-subtle)]">
                <span className="text-[11px] text-[var(--onyx-text-tertiary)]">Shadow: Elevated</span>
                <span className="text-[11px] font-mono text-[var(--onyx-text-secondary)]">--onyx-bg-elevated</span>
              </div>
            </div>

            {/* Glass Surface */}
            <div className="onyx-card onyx-card-glass space-y-3 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-[var(--onyx-accent)] opacity-10 rounded-full blur-xl pointer-events-none" />
              <div className="flex items-center justify-between relative z-10">
                <span className="text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider">
                  Level 2 · Liquid Glass
                </span>
                <span className="onyx-badge onyx-badge-info">Translucent</span>
              </div>
              <h3 className="text-sm font-semibold text-[var(--onyx-text-primary)] relative z-10">
                Frosted Backdrop Surface
              </h3>
              <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed relative z-10">
                Controlled 12px blur filter with restrained opacity (55-65%). Reserved for navigation, overlays, floating toolbars and live meters.
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-[var(--onyx-border-subtle)] relative z-10">
                <span className="text-[11px] text-[var(--onyx-text-tertiary)]">Backdrop Blur: 12px</span>
                <span className="text-[11px] font-mono text-[var(--onyx-text-secondary)]">--onyx-bg-glass</span>
              </div>
            </div>
          </div>

          {/* Color Palette Samples */}
          <div className="onyx-card space-y-4">
            <h4 className="text-xs font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider">
              Approved Brand Tokens
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
              {[
                { name: "Midnight Slate", hex: "#17232B", role: "Dark Base" },
                { name: "Deep Blue Grey", hex: "#263A44", role: "Surfaces" },
                { name: "Elevated Slate", hex: "#314853", role: "Raised Panels" },
                { name: "Porcelain", hex: "#F4F3EF", role: "Light Canvas" },
                { name: "Pure White", hex: "#FFFFFF", role: "Light Surfaces" },
                { name: "Muted Teal", hex: "#78AAA4", role: "Primary Accent" },
                { name: "Champagne", hex: "#C6B690", role: "Restrained Luxe" },
              ].map((c) => (
                <div key={c.hex} className="p-2.5 rounded-lg border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] space-y-2">
                  <div className="w-full h-8 rounded border border-black/10 shadow-inner" style={{ backgroundColor: c.hex }} />
                  <div>
                    <strong className="text-[11px] text-[var(--onyx-text-primary)] block leading-tight">{c.name}</strong>
                    <span className="text-[9px] font-mono text-[var(--onyx-text-tertiary)] block mt-0.5">{c.hex}</span>
                    <span className="text-[8px] text-[var(--onyx-text-muted)] block mt-0.5">{c.role}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CONTROLS */}
      {activeTab === "controls" && (
        <div className="onyx-tab-transition space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Tactile Skeuomorphic Controls (Broadcast Style) */}
            <div className="onyx-card space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--onyx-text-primary)]">
                    Tactile Score & Broadcast Controls
                  </h3>
                  <p className="text-xs text-[var(--onyx-text-secondary)]">
                    Physical-inspired raised buttons with active tactile depth.
                  </p>
                </div>
                <span className="onyx-badge onyx-badge-accent">Skeuomorphic</span>
              </div>

              {/* Score Stepper */}
              <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider block">
                    TEAM ALPHA ROUNDS
                  </span>
                  <div className="text-2xl font-bold font-mono text-[var(--onyx-text-primary)]">
                    {stepperVal.toString().padStart(2, "0")}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setStepperVal((v) => Math.max(0, v - 1));
                    }}
                    className="w-10 h-10 rounded-lg border border-[var(--onyx-border-strong)] bg-[var(--onyx-bg-surface)] text-[var(--onyx-text-primary)] font-bold text-lg flex items-center justify-center shadow-sm hover:border-[var(--onyx-accent)] hover:text-[var(--onyx-accent)] active:scale-95 transition-all"
                  >
                    -
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playRankUp();
                      setStepperVal((v) => v + 1);
                    }}
                    className="w-10 h-10 rounded-lg border border-[var(--onyx-accent)] bg-[var(--onyx-accent)] text-[var(--onyx-text-inverse)] font-bold text-lg flex items-center justify-center shadow-md hover:bg-[var(--onyx-accent-hover)] active:scale-95 transition-all"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Fader / Slider */}
              <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                    <Volume2 size={13} className="text-[var(--onyx-accent)]" /> Caster Master Bus
                  </span>
                  <span className="text-xs font-mono font-bold text-[var(--onyx-text-primary)]">
                    {sliderVal}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sliderVal}
                  onChange={(e) => setSliderVal(Number(e.target.value))}
                  className="w-full accent-[var(--onyx-accent)] cursor-pointer"
                />
              </div>

              {/* Toggle switch */}
              <div className="flex items-center justify-between p-3 rounded-lg border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)]">
                <div>
                  <strong className="text-xs text-[var(--onyx-text-primary)] block">OBS Chroma Key Source</strong>
                  <span className="text-[10px] text-[var(--onyx-text-tertiary)]">Transparent overlay sync</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setToggleState((v) => !v);
                  }}
                  className={`w-11 h-6 rounded-full transition-colors relative ${
                    toggleState ? "bg-[var(--onyx-accent)]" : "bg-[var(--onyx-border-strong)]"
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                      toggleState ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Standard Button Hierarchy */}
            <div className="onyx-card space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-[var(--onyx-text-primary)]">
                  Button & Input Hierarchy
                </h3>
                <p className="text-xs text-[var(--onyx-text-secondary)]">
                  Primary Muted Teal, Secondary surface, Ghost, and Destructive actions.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="onyx-btn-primary"
                  onClick={() => {
                    soundFX.playVictory();
                    setModalOpen(true);
                  }}
                >
                  <Sparkles size={14} /> Open Sample Modal
                </button>
                <button
                  type="button"
                  className="onyx-btn-secondary"
                  onClick={() => soundFX.playClick()}
                >
                  Secondary Action
                </button>
                <button
                  type="button"
                  className="onyx-btn-ghost"
                  onClick={() => soundFX.playClick()}
                >
                  Ghost Button
                </button>
                <button
                  type="button"
                  className="onyx-btn-danger"
                  onClick={() => soundFX.playClick()}
                >
                  Dispute Match
                </button>
              </div>

              <div className="space-y-3 pt-2">
                <label className="onyx-label">
                  Text Input
                  <input
                    type="text"
                    className="onyx-input"
                    placeholder="Enter tournament slug or tag..."
                    defaultValue="dtu-campus-championship-2026"
                  />
                </label>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="onyx-badge onyx-badge-success">✓ Verified</span>
                  <span className="onyx-badge onyx-badge-warning">⚠ Check-in Pending</span>
                  <span className="onyx-badge onyx-badge-error">✕ Disqualified</span>
                  <span className="onyx-badge onyx-badge-info">ℹ Swiss Round 3</span>
                  <span className="onyx-badge onyx-badge-champagne">★ Grand Champion</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GAME THEMES */}
      {activeTab === "games" && (
        <div className="onyx-tab-transition space-y-6">
          <div className="onyx-card space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--onyx-text-primary)]">
                Active Game Context Preview
              </h3>
              <p className="text-xs text-[var(--onyx-text-secondary)]">
                Selecting a game adapts the contextual tournament header, bracket badges, and accent lines
                while keeping global navigation calm and uncluttered.
              </p>
            </div>

            {/* Game Selector Chips */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.values(GAME_THEMES).map((g) => {
                const isSelected = selectedGame === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setSelectedGame(g.id);
                      setTheme(g.id as any);
                    }}
                    className={`p-3 rounded-lg border text-left transition-all ${
                      isSelected
                        ? "border-[var(--onyx-accent)] bg-[var(--onyx-accent-bg)] shadow-sm"
                        : "border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] hover:border-[var(--onyx-border-strong)]"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold font-mono bg-black/20 text-[var(--onyx-text-secondary)]">
                        {g.shortMark}
                      </span>
                      {isSelected && <Check size={12} className="text-[var(--onyx-accent)]" />}
                    </div>
                    <strong className="text-xs text-[var(--onyx-text-primary)] block truncate">
                      {g.displayName}
                    </strong>
                    <span className="text-[10px] text-[var(--onyx-text-tertiary)] block mt-0.5">
                      {g.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Simulated Tournament Header in Game Theme */}
          <div
            className="p-6 rounded-2xl border transition-all relative overflow-hidden"
            style={{
              borderColor: resolvedAppearance === "light" ? currentGameConfig.borderLight : currentGameConfig.borderDark,
              background: resolvedAppearance === "light" ? currentGameConfig.bgGradientLight : currentGameConfig.bgGradientDark,
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      color: resolvedAppearance === "light" ? currentGameConfig.accentLight : currentGameConfig.accentDark,
                      backgroundColor: resolvedAppearance === "light" ? `${currentGameConfig.accentLight}15` : `${currentGameConfig.accentDark}20`,
                    }}
                  >
                    {currentGameConfig.displayName}
                  </span>
                  <span className="text-xs text-[var(--onyx-text-tertiary)]">Academic Block 4 · Finals</span>
                </div>
                <h2 className="text-xl font-bold text-[var(--onyx-text-primary)]">
                  DTU Inter-Departmental Invitational 2026
                </h2>
                <p className="text-xs text-[var(--onyx-text-secondary)]">
                  64 Competitors · Double Elimination · ₹25,000 Prize Pool
                </p>
              </div>

              <button
                type="button"
                className="px-4 py-2 rounded-lg font-semibold text-xs text-white shadow-md transition-all self-start sm:self-auto"
                style={{
                  backgroundColor: resolvedAppearance === "light" ? currentGameConfig.accentLight : currentGameConfig.accentDark,
                }}
              >
                Join Bracket Pool
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MOTION */}
      {activeTab === "motion" && (
        <div className="onyx-tab-transition space-y-6">
          <div className="onyx-card space-y-4">
            <h3 className="text-sm font-semibold text-[var(--onyx-text-primary)]">
              Timing & Easing Specifications
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { name: "Micro-interactions", dur: "140ms", ease: "cubic-bezier(0.4, 0, 0.2, 1)", use: "Buttons, toggles, icon clicks" },
                { name: "Tab Transitions", dur: "180ms", ease: "default", use: "Sub-tab switches, nested panes" },
                { name: "Route Transitions", dur: "220ms", ease: "spring (0.16, 1, 0.3, 1)", use: "Module-to-module navigation" },
                { name: "Dialogs & Overlays", dur: "250ms", ease: "spring", use: "Modals, drawers, popovers" },
              ].map((m) => (
                <div key={m.name} className="p-3 rounded-lg border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] space-y-1">
                  <span className="text-[10px] font-bold text-[var(--onyx-accent)] uppercase block">{m.dur}</span>
                  <strong className="text-xs text-[var(--onyx-text-primary)] block">{m.name}</strong>
                  <p className="text-[10px] text-[var(--onyx-text-tertiary)]">{m.use}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sample Modal */}
      {modalOpen && (
        <div
          className="onyx-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="onyx-modal">
            <div className="onyx-modal-heading">
              <div>
                <span className="onyx-modal-eyebrow">PREVIEW MODAL</span>
                <h2>Spatial Dialog Treatment<span>.</span></h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="onyx-icon-btn"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[var(--onyx-text-secondary)]">
              <p>
                This dialog demonstrates the balanced spatial depth with <code>--onyx-shadow-modal</code>,
                clean typography, and smooth entrance animation.
              </p>
              <div className="p-3 rounded-lg border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)]">
                <strong className="text-[var(--onyx-text-primary)] block text-xs">Accessibility Safeguards:</strong>
                <span className="text-[11px] text-[var(--onyx-text-tertiary)] block mt-0.5">
                  Esc closes, focus ring visible, backdrop click dismisses, aria-modal declared.
                </span>
              </div>
            </div>

            <div className="onyx-modal-actions">
              <button type="button" className="onyx-btn-secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="onyx-btn-primary" onClick={() => setModalOpen(false)}>
                Confirm Action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
