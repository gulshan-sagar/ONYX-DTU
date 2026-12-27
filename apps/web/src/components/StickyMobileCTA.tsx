import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LayoutDashboard, Trophy, Award, Plus, Scan } from "lucide-react";
import { soundFX } from "../audio/soundFX";

interface StickyMobileCTAProps {
  activePage: string;
  onNavigate: (page: string) => void;
  isOrganiserOrAbove?: boolean;
}

interface PillRect {
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
}

export function StickyMobileCTA({
  activePage,
  onNavigate,
  isOrganiserOrAbove = false,
}: StickyMobileCTAProps) {
  const effectiveActive = activePage || "Overview";
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hasMeasuredRef = useRef(false);
  const [animatePill, setAnimatePill] = useState(false);
  const [pillRect, setPillRect] = useState<PillRect>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
  });

  const measureActive = useCallback(() => {
    const activeEl = buttonRefs.current[effectiveActive];
    const containerEl = containerRef.current;
    if (!activeEl || !containerEl) {
      setPillRect((prev) => ({ ...prev, visible: false }));
      return;
    }

    const next: PillRect = {
      left: activeEl.offsetLeft,
      top: activeEl.offsetTop,
      width: activeEl.offsetWidth,
      height: activeEl.offsetHeight,
      visible: true,
    };
    setPillRect(next);

    if (!hasMeasuredRef.current) {
      hasMeasuredRef.current = true;
      // Enable smooth sliding only after initial frame paints so it doesn't fly in from (0,0)
      requestAnimationFrame(() => setAnimatePill(true));
    }
  }, [effectiveActive]);

  useLayoutEffect(() => {
    measureActive();
  }, [measureActive]);

  useEffect(() => {
    const onResize = () => measureActive();
    window.addEventListener("resize", onResize);
    const ro =
      typeof ResizeObserver !== "undefined" && containerRef.current
        ? new ResizeObserver(onResize)
        : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [measureActive]);

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const handleNav = (page: string) => {
    soundFX.playClick();
    onNavigate(page);
  };

  const navBtnClass = (isActive: boolean) =>
    `relative z-10 flex flex-col items-center justify-center gap-0.5 px-3 py-2 rounded-full bg-transparent transition-all duration-200 active:scale-95 min-w-[54px] border-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--onyx-accent)] ${
      isActive
        ? "text-[var(--onyx-accent)] drop-shadow-[0_1px_6px_rgba(255,255,255,0.18)]"
        : "text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)]"
    }`;

  return (
    <nav
      aria-label="Mobile Navigation Quick Bar"
      className="md:hidden fixed left-1/2 -translate-x-1/2 z-20 rounded-full px-2 py-1.5"
      style={{
        bottom: "max(14px, env(safe-area-inset-bottom))",
        width: "calc(100% - 28px)",
        maxWidth: "388px",
        background:
          "linear-gradient(165deg, color-mix(in srgb, var(--onyx-bg-elevated, #121c28) 62%, transparent) 0%, color-mix(in srgb, var(--onyx-bg-surface, #0a1019) 78%, transparent) 100%)",
        backdropFilter: "blur(24px) saturate(210%)",
        WebkitBackdropFilter: "blur(24px) saturate(210%)",
        border: "1px solid rgba(255, 255, 255, 0.18)",
        boxShadow:
          "0 18px 42px -10px rgba(0, 0, 0, 0.55), 0 2px 10px rgba(0, 0, 0, 0.22), inset 0 1px 0.5px rgba(255, 255, 255, 0.28), inset 0 -1px 1px rgba(0, 0, 0, 0.30)",
      }}
    >
      <div ref={containerRef} className="relative flex items-center justify-between gap-1">
        {/* Shared Sliding 3D Transparent Liquid Glass Indicator */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 rounded-full pointer-events-none overflow-hidden"
          style={{
            width: `${pillRect.width}px`,
            height: `${pillRect.height}px`,
            opacity: pillRect.visible ? 1 : 0,
            transform: `translate3d(${pillRect.left}px, ${pillRect.top}px, 0) scale(${pillRect.visible ? 1 : 0.92})`,
            transition:
              animatePill && !prefersReducedMotion
                ? "transform 460ms cubic-bezier(0.22, 1.28, 0.36, 1), width 360ms cubic-bezier(0.22, 1, 0.36, 1), height 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease"
                : "opacity 180ms ease",
            willChange: "transform, width",
            background:
              "linear-gradient(160deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.07) 40%, rgba(255, 255, 255, 0.02) 70%, rgba(255, 255, 255, 0.13) 100%)",
            backdropFilter: "blur(18px) saturate(210%) brightness(1.1)",
            WebkitBackdropFilter: "blur(18px) saturate(210%) brightness(1.1)",
            border: "1px solid rgba(255, 255, 255, 0.36)",
            boxShadow:
              "0 8px 20px -6px rgba(0, 0, 0, 0.42), 0 2px 6px rgba(0, 0, 0, 0.18), inset 0 1.5px 1px rgba(255, 255, 255, 0.68), inset 0 -2px 5px rgba(255, 255, 255, 0.16), inset 0 -1px 2px rgba(0, 0, 0, 0.25), inset 1px 0 1.5px rgba(255, 255, 255, 0.26), inset -1px 0 1.5px rgba(255, 255, 255, 0.16)",
          }}
        >
          {/* Top specular liquid glass rim sheen */}
          <span
            className="absolute left-[14%] right-[14%] top-[2px] h-[38%] rounded-full"
            style={{
              background:
                "linear-gradient(180deg, rgba(255, 255, 255, 0.48) 0%, rgba(255, 255, 255, 0) 100%)",
              filter: "blur(0.5px)",
            }}
          />
          {/* Subtle bottom caustic glow */}
          <span
            className="absolute left-[22%] right-[22%] bottom-[2px] h-[22%] rounded-full"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(255, 255, 255, 0.26) 0%, rgba(255, 255, 255, 0) 75%)",
            }}
          />
        </div>

        <button
          ref={(el) => {
            buttonRefs.current["Overview"] = el;
          }}
          type="button"
          onClick={() => handleNav("Overview")}
          aria-current={effectiveActive === "Overview" ? "page" : undefined}
          className={navBtnClass(effectiveActive === "Overview")}
        >
          <LayoutDashboard size={17} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Home</span>
        </button>

        <button
          ref={(el) => {
            buttonRefs.current["Tournaments"] = el;
          }}
          type="button"
          onClick={() => handleNav("Tournaments")}
          aria-current={effectiveActive === "Tournaments" ? "page" : undefined}
          className={navBtnClass(effectiveActive === "Tournaments")}
        >
          <Trophy size={17} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Brackets</span>
        </button>

        {/* Center Floating Liquid Glass Action Pill */}
        <button
          type="button"
          onClick={() => handleNav(isOrganiserOrAbove ? "Events" : "Tournaments")}
          className="relative z-20 flex items-center justify-center w-11 h-11 rounded-full text-white active:scale-90 transition-transform duration-200 border-0 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--onyx-accent)]"
          style={{
            background: "linear-gradient(145deg, #FF3B52 0%, #D9142B 100%)",
            boxShadow:
              "0 8px 20px -4px rgba(255, 38, 63, 0.55), inset 0 1px 1px rgba(255, 255, 255, 0.45)",
          }}
          title={isOrganiserOrAbove ? "Manage Events" : "Register / Join"}
          aria-label={isOrganiserOrAbove ? "Manage Events" : "Register / Join"}
        >
          <Plus size={22} strokeWidth={2.5} />
        </button>

        <button
          ref={(el) => {
            buttonRefs.current["Leaderboard"] = el;
          }}
          type="button"
          onClick={() => handleNav("Leaderboard")}
          aria-current={effectiveActive === "Leaderboard" ? "page" : undefined}
          className={navBtnClass(effectiveActive === "Leaderboard")}
        >
          <Award size={17} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Ranks</span>
        </button>

        <button
          ref={(el) => {
            buttonRefs.current["AI Match Analyzer"] = el;
          }}
          type="button"
          onClick={() => handleNav("AI Match Analyzer")}
          aria-current={effectiveActive === "AI Match Analyzer" ? "page" : undefined}
          className={navBtnClass(effectiveActive === "AI Match Analyzer")}
        >
          <Scan size={17} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Analyzer</span>
        </button>
      </div>
    </nav>
  );
}
