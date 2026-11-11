import { LayoutDashboard, Trophy, Award, Gamepad2, PlusCircle, Scan } from "lucide-react";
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

  return (
    <nav
      aria-label="Mobile Navigation Quick Bar"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2"
      style={{
        background: "linear-gradient(180deg, rgba(14, 20, 30, 0.75) 0%, rgba(9, 14, 22, 0.94) 100%)",
        backdropFilter: "blur(24px) saturate(200%)",
        WebkitBackdropFilter: "blur(24px) saturate(200%)",
        borderTop: "1px solid rgba(255, 255, 255, 0.12)",
        boxShadow: "0 -10px 30px rgba(0, 0, 0, 0.6), 0 0 20px rgba(255, 38, 63, 0.15)",
      }}
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        <button
          type="button"
          onClick={() => handleNav("Overview")}
          className={`flex flex-col items-center gap-1 p-1.5 rounded-xl transition ${
            activePage === "Overview"
              ? "text-[#FF263F]"
              : "text-[var(--onyx-text-muted)] hover:text-white"
          }`}
        >
          <LayoutDashboard size={18} />
          <span className="text-[10px] font-semibold tracking-tight">Home</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav("Tournaments")}
          className={`flex flex-col items-center gap-1 p-1.5 rounded-xl transition ${
            activePage === "Tournaments"
              ? "text-[#FF263F]"
              : "text-[var(--onyx-text-muted)] hover:text-white"
          }`}
        >
          <Trophy size={18} />
          <span className="text-[10px] font-semibold tracking-tight">Brackets</span>
        </button>

        {/* Center Primary Action Pill */}
        <button
          type="button"
          onClick={() => handleNav(isOrganiserOrAbove ? "Tournaments" : "Tournaments")}
          className="flex flex-col items-center justify-center -mt-5 w-12 h-12 rounded-full bg-gradient-to-tr from-[#B91C1C] to-[#FF263F] text-white shadow-lg shadow-rose-950/60 border-2 border-[var(--onyx-bg-primary,#090e17)] active:scale-90 transition transform"
          title={isOrganiserOrAbove ? "Host Tournament" : "Register / Join"}
          aria-label={isOrganiserOrAbove ? "Host Tournament" : "Register / Join"}
        >
          <PlusCircle size={24} />
        </button>

        <button
          type="button"
          onClick={() => handleNav("Leaderboard")}
          className={`flex flex-col items-center gap-1 p-1.5 rounded-xl transition ${
            activePage === "Leaderboard"
              ? "text-[#FF263F]"
              : "text-[var(--onyx-text-muted)] hover:text-white"
          }`}
        >
          <Award size={18} />
          <span className="text-[10px] font-semibold tracking-tight">Ranks</span>
        </button>

        <button
          type="button"
          onClick={() => handleNav("AI Match Analyzer")}
          className={`flex flex-col items-center gap-1 p-1.5 rounded-xl transition ${
            activePage === "AI Match Analyzer"
              ? "text-[#FF263F]"
              : "text-[var(--onyx-text-muted)] hover:text-white"
          }`}
        >
          <Scan size={18} />
          <span className="text-[10px] font-semibold tracking-tight">Analyzer</span>
        </button>
      </div>
    </nav>
  );
}
