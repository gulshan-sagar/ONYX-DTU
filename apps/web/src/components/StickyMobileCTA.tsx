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
        ? "text-[var(--onyx-accent)] [text-shadow:0_1px_8px_color-mix(in_srgb,var(--onyx-accent)_30%,transparent)]"
        : "text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)]"
    }`;

  return (
    <nav
      aria-label="Mobile Navigation Quick Bar"
      className="onyx-mobile-bottom-bar md:hidden fixed left-1/2 -translate-x-1/2 z-20 rounded-full px-2 py-1.5"
      style={{
        bottom: "max(14px, env(safe-area-inset-bottom))",
        width: "calc(100% - 28px)",
        maxWidth: "388px",
      }}
    >
      <div ref={containerRef} className="relative flex items-center justify-between gap-1">
        {/* Shared Sliding Recessed Liquid Glass Pill (exact match to sidebar) */}
        <div
          aria-hidden="true"
          className={`onyx-nav-sliding-pill ${animatePill && !prefersReducedMotion ? "animate" : ""}`}
          style={{
            width: `${pillRect.width}px`,
            height: `${pillRect.height}px`,
            opacity: pillRect.visible ? 1 : 0,
            transform: `translate3d(${pillRect.left}px, ${pillRect.top}px, 0) scale(${pillRect.visible ? 1 : 0.96})`,
          }}
        />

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
            background:
              "linear-gradient(180deg, rgba(255, 38, 63, 0.30) 0%, rgba(217, 20, 43, 0.20) 58%, rgba(255, 38, 63, 0.40) 100%)",
            border: "1px solid rgba(255, 90, 110, 0.52)",
            boxShadow:
              "inset 0 2px 6px rgba(0, 0, 0, 0.28), inset 0 -1px 0.5px rgba(255, 255, 255, 0.28), inset 0 -2px 10px rgba(255, 38, 63, 0.45), 0 6px 18px -6px rgba(255, 38, 63, 0.48)",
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
