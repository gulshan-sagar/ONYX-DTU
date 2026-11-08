import { ShieldAlert, ArrowLeft, Trophy } from "lucide-react";
import { soundFX } from "../audio/soundFX";

interface AccessDeniedViewProps {
  pageName: string;
  requiredRoleDesc?: string;
  onGoBack: () => void;
  onGoToTournaments: () => void;
}

export function AccessDeniedView({
  pageName,
  requiredRoleDesc = "Organisation Administrators and Staff",
  onGoBack,
  onGoToTournaments,
}: AccessDeniedViewProps) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
      <div className="w-16 h-16 rounded-2xl bg-[var(--onyx-danger-bg)] border border-[var(--onyx-danger-border)] flex items-center justify-center text-[var(--onyx-danger)] mb-5 shadow-lg shadow-rose-950/20">
        <ShieldAlert size={32} />
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-strong)] text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--onyx-text-secondary)] mb-3">
        <span>SECURITY POLICY</span>
        <span>·</span>
        <span className="text-[var(--onyx-danger)]">RESTRICTED ACCESS</span>
      </div>

      <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--onyx-text-primary)] tracking-tight mb-2">
        {pageName} is restricted
      </h1>

      <p className="text-xs sm:text-sm text-[var(--onyx-text-secondary)] max-w-md mb-6 leading-relaxed">
        This operational module is restricted to <strong>{requiredRoleDesc}</strong>. 
        As a participant or player, your account has access to open tournaments, campus brackets, match schedules, and leaderboards.
      </p>

      <div className="flex items-center gap-3 flex-wrap justify-center">
        <button
          type="button"
          className="onyx-btn-primary px-5 py-2.5 text-xs font-semibold flex items-center gap-2"
          onClick={() => {
            soundFX.playClick();
            onGoToTournaments();
          }}
        >
          <Trophy size={14} />
          <span>Browse Tournaments</span>
        </button>

        <button
          type="button"
          className="onyx-btn-secondary px-4 py-2.5 text-xs font-medium flex items-center gap-2"
          onClick={() => {
            soundFX.playClick();
            onGoBack();
          }}
        >
          <ArrowLeft size={14} />
          <span>Return to Overview</span>
        </button>
      </div>
    </div>
  );
}
