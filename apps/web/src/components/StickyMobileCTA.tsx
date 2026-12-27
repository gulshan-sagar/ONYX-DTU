import { LayoutDashboard, Trophy, Award, PlusCircle, Scan } from "lucide-react";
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
  const handleNav = (page: string) => {
    soundFX.playClick();
    onNavigate(page);
  };

  const navBtnClass = (isActive: boolean) =>
    `flex flex-col items-center gap-1 p-1.5 rounded-xl transition min-w-[48px] focus-visible:outline-2 focus-visible:outline-[var(--onyx-accent)] ${
      isActive
        ? "text-[var(--onyx-accent)]"
        : "text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)]"
    }`;

  return (
    <nav
      aria-label="Mobile Navigation Quick Bar"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-lg"
      style={{
        background: "var(--onyx-bg-glass-strong, rgba(14, 20, 30, 0.92))",
        borderTop: "1px solid var(--onyx-border)",
        boxShadow: "0 -10px 30px rgba(0, 0, 0, 0.25)",
      }}
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        <button
          type="button"
          onClick={() => handleNav("Overview")}
          aria-current={activePage === "Overview" ? "page" : undefined}
          className={navBtnClass(activePage === "Overview")}
        >
          <LayoutDashboard size={18} />
          <span className="text-[10px] font-semibold tracking-tight">Home</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav("Tournaments")}
          aria-current={activePage === "Tournaments" ? "page" : undefined}
          className={navBtnClass(activePage === "Tournaments")}
        >
          <Trophy size={18} />
          <span className="text-[10px] font-semibold tracking-tight">Brackets</span>
        </button>

        {/* Center Primary Action Pill */}
        <button
          type="button"
          onClick={() => handleNav(isOrganiserOrAbove ? "Events" : "Tournaments")}
          className="flex flex-col items-center justify-center -mt-5 w-12 h-12 rounded-full bg-gradient-to-tr from-[#B91C1C] to-[#FF263F] text-white shadow-lg shadow-rose-950/50 border-2 border-[var(--onyx-bg-primary,#090e17)] active:scale-90 transition transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--onyx-accent)]"
          title={isOrganiserOrAbove ? "Manage Events" : "Register / Join"}
          aria-label={isOrganiserOrAbove ? "Manage Events" : "Register / Join"}
        >
          <PlusCircle size={24} />
        </button>

        <button
          type="button"
          onClick={() => handleNav("Leaderboard")}
          aria-current={activePage === "Leaderboard" ? "page" : undefined}
          className={navBtnClass(activePage === "Leaderboard")}
        >
          <Award size={18} />
          <span className="text-[10px] font-semibold tracking-tight">Ranks</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav("AI Match Analyzer")}
          aria-current={activePage === "AI Match Analyzer" ? "page" : undefined}
          className={navBtnClass(activePage === "AI Match Analyzer")}
        >
          <Scan size={18} />
          <span className="text-[10px] font-semibold tracking-tight">Analyzer</span>
        </button>
      </div>
    </nav>
  );
}
