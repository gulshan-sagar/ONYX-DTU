import { LayoutDashboard, Trophy, Award, Plus, Scan } from "lucide-react";
import { soundFX } from "../audio/soundFX";

interface StickyMobileCTAProps {
  activePage: string;
  onNavigate: (page: string) => void;
  isOrganiserOrAbove?: boolean;
}

export function StickyMobileCTA({
  activePage,
  onNavigate,
  isOrganiserOrAbove = false,
}: StickyMobileCTAProps) {
  const effectiveActive = activePage || "Overview";

  const handleNav = (page: string) => {
    soundFX.playClick();
    onNavigate(page);
  };

  const navBtnClass = (isActive: boolean) =>
    `relative flex flex-col items-center justify-center gap-0.5 px-3 py-2 rounded-full transition-all duration-200 min-w-[54px] border-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--onyx-accent)] ${
      isActive
        ? "text-[var(--onyx-accent)]"
        : "bg-transparent text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)]"
    }`;

  const navBtnStyle = (isActive: boolean): React.CSSProperties =>
    isActive
      ? {
          background:
            "linear-gradient(180deg, rgba(255, 38, 63, 0.20) 0%, rgba(255, 38, 63, 0.08) 100%)",
          boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.18)",
        }
      : { background: "transparent" };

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
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => handleNav("Overview")}
          aria-current={effectiveActive === "Overview" ? "page" : undefined}
          className={navBtnClass(effectiveActive === "Overview")}
          style={navBtnStyle(effectiveActive === "Overview")}
        >
          <LayoutDashboard size={17} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Home</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav("Tournaments")}
          aria-current={effectiveActive === "Tournaments" ? "page" : undefined}
          className={navBtnClass(effectiveActive === "Tournaments")}
          style={navBtnStyle(effectiveActive === "Tournaments")}
        >
          <Trophy size={17} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Brackets</span>
        </button>

        {/* Center Floating Liquid Glass Action Pill */}
        <button
          type="button"
          onClick={() => handleNav(isOrganiserOrAbove ? "Events" : "Tournaments")}
          className="flex items-center justify-center w-11 h-11 rounded-full text-white active:scale-90 transition-transform duration-200 border-0 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--onyx-accent)]"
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
          type="button"
          onClick={() => handleNav("Leaderboard")}
          aria-current={effectiveActive === "Leaderboard" ? "page" : undefined}
          className={navBtnClass(effectiveActive === "Leaderboard")}
          style={navBtnStyle(effectiveActive === "Leaderboard")}
        >
          <Award size={17} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Ranks</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav("AI Match Analyzer")}
          aria-current={effectiveActive === "AI Match Analyzer" ? "page" : undefined}
          className={navBtnClass(effectiveActive === "AI Match Analyzer")}
          style={navBtnStyle(effectiveActive === "AI Match Analyzer")}
        >
          <Scan size={17} />
          <span className="text-[10px] font-semibold tracking-tight leading-none">Analyzer</span>
        </button>
      </div>
    </nav>
  );
}
