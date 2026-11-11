import { useState } from "react";
import {
  X,
  Trophy,
  Award,
  Flame,
  Swords,
  Gamepad2,
  Copy,
  Check,
  ShieldCheck,
  Crown,
  Sparkles,
  Building,
  GraduationCap,
} from "lucide-react";
import { PublicPlayerProfile, computeEloTier } from "./playerProfileStore";
import { resolveAvatarSrc } from "./avatarPresets";
import { CertificateModal, type CertificateData } from "../certificates/CertificateModal";
import { soundFX } from "../audio/soundFX";

interface PlayerProfileModalProps {
  profile: PublicPlayerProfile | null;
  onClose: () => void;
}

export function PlayerProfileModal({ profile, onClose }: PlayerProfileModalProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [certModalOpen, setCertModalOpen] = useState(false);

  if (!profile) return null;

  const resolvedAvatar = resolveAvatarSrc(profile.avatarUrl);
  const tierInfo = computeEloTier(profile.rating || 1200);
  const isLeadOwner =
    profile.displayName.toLowerCase().includes("gulshan") ||
    (profile.gamerTag && profile.gamerTag.toLowerCase().includes("sagar"));

  const copyToClipboard = (text: string, fieldKey: string) => {
    soundFX.playClick();
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(null), 2500);
  };

  const handleChallenge = () => {
    soundFX.playVictory();
    const challengeMsg = `🎮 DTU Esports Challenge: Hey @${profile.gamerTag || profile.displayName}! Let's set up a competitive scrimmage on ONYX DTU Platform (Academic Block 4 LAN Arena).`;
    copyToClipboard(challengeMsg, "challenge");
  };

  const certData: CertificateData = {
    recipientName: profile.displayName,
    gamerTag: profile.gamerTag || "competitor",
    tournamentName: "Delhi Technological University Campus Power Rankings",
    game: profile.primaryGame?.toLowerCase().includes("valorant")
      ? "valorant"
      : profile.primaryGame?.toLowerCase().includes("fc")
      ? "eafc"
      : "tekken7",
    gameTitle: profile.primaryGame || "Competitive Esports Division",
    placement:
      (profile.rating || 1200) >= 1500
        ? "1st Place · Champion"
        : (profile.rating || 1200) >= 1350
        ? "Top 8 Finalist"
        : "Official Competitor",
  };

  return (
    <div
      className="onyx-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="onyx-modal-panel relative w-full max-w-2xl rounded-3xl overflow-hidden border my-auto"
        style={{
          background: "linear-gradient(165deg, rgba(16, 25, 38, 0.52) 0%, rgba(10, 16, 25, 0.38) 100%)",
          borderColor: "rgba(255, 255, 255, 0.16)",
          backdropFilter: "blur(24px) saturate(190%)",
          WebkitBackdropFilter: "blur(24px) saturate(190%)",
          boxShadow:
            "0 24px 64px -10px rgba(0, 0, 0, 0.70), 0 0 32px var(--theme-glow, rgba(255, 38, 63, 0.20)), inset 0 1.5px 1.5px rgba(255, 255, 255, 0.28), inset 0 -1.5px 2px rgba(0, 0, 0, 0.45)",
        }}
      >
        {/* Top Header Banner with Spatial Gradient */}
        <div
          className="relative h-32 sm:h-36 overflow-hidden border-b"
          style={{
            background: isLeadOwner
              ? "linear-gradient(135deg, rgba(198, 182, 144, 0.25) 0%, var(--onyx-bg-elevated) 60%, var(--onyx-card) 100%)"
              : "linear-gradient(135deg, var(--onyx-accent-bg) 0%, var(--onyx-bg-elevated) 60%, var(--onyx-card) 100%)",
            borderColor: "var(--onyx-border)",
          }}
        >
          <div
            className="absolute inset-0 opacity-10"
            style={{
              backgroundImage: "radial-gradient(var(--onyx-text-primary) 1px, transparent 1px)",
              backgroundSize: "16px 16px",
            }}
          />

          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 z-10 p-2 rounded-full border transition"
            style={{
              backgroundColor: "rgba(0,0,0,0.3)",
              borderColor: "var(--onyx-border)",
              color: "var(--onyx-text-secondary)",
            }}
            aria-label="Close profile"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Brand watermark */}
          <div className="absolute bottom-3 right-5 flex items-center gap-1.5 opacity-60">
            <span
              className="text-[10px] font-black uppercase tracking-widest font-mono"
              style={{ color: "var(--onyx-text-muted)" }}
            >
              ONYX DTU • OFFICIAL PLAYER PASSPORT
            </span>
          </div>
        </div>

        {/* Profile Content Body */}
        <div className="relative px-6 pb-6 pt-0">
          {/* Avatar and Primary Info Row */}
          <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-4 -mt-16 sm:-mt-14 mb-5">
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-4 text-center sm:text-left">
              {/* Large Avatar */}
              <div
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-4 shadow-xl overflow-hidden flex items-center justify-center font-black text-3xl uppercase shrink-0 relative group"
                style={{
                  backgroundColor: "var(--onyx-card)",
                  borderColor: isLeadOwner ? "var(--onyx-champagne)" : "var(--onyx-accent)",
                  color: isLeadOwner ? "var(--onyx-champagne)" : "var(--onyx-accent)",
                  boxShadow: isLeadOwner
                    ? "0 0 25px rgba(198, 182, 144, 0.35)"
                    : "0 0 25px rgba(120, 170, 164, 0.35)",
                }}
              >
                {resolvedAvatar ? (
                  <img
                    src={resolvedAvatar}
                    alt={profile.displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  profile.displayName.slice(0, 2)
                )}
                <div
                  className="absolute bottom-1 right-1 w-4 h-4 rounded-full border-2"
                  style={{
                    backgroundColor: "var(--onyx-success)",
                    borderColor: "var(--onyx-card)",
                  }}
                  title="Online & Registered"
                />
              </div>

              {/* Names and Role */}
              <div className="space-y-1">
                <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                  <h2
                    className="text-xl sm:text-2xl font-black tracking-tight"
                    style={{ color: "var(--onyx-text-primary)" }}
                  >
                    {profile.displayName}
                  </h2>
                  {isLeadOwner ? (
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shadow-sm"
                      style={{
                        backgroundColor: "rgba(198, 182, 144, 0.15)",
                        color: "var(--onyx-champagne)",
                        borderColor: "rgba(198, 182, 144, 0.45)",
                      }}
                    >
                      <Crown className="w-3 h-3" /> President & Lead
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border"
                      style={{
                        backgroundColor: "var(--onyx-accent-bg)",
                        color: "var(--onyx-accent)",
                        borderColor: "var(--onyx-border-accent)",
                      }}
                    >
                      <ShieldCheck className="w-3 h-3" /> Verified Competitor
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-center sm:justify-start gap-2">
                  <span className="text-sm font-mono font-semibold" style={{ color: "var(--onyx-accent)" }}>
                    @{profile.gamerTag || "player"}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(`@${profile.gamerTag || profile.displayName}`, "tag")}
                    className="p-1 transition"
                    style={{ color: "var(--onyx-text-muted)" }}
                    title="Copy gamer tag"
                  >
                    {copiedField === "tag" ? <Check className="w-3.5 h-3.5" style={{ color: "var(--onyx-success)" }} /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="flex items-center justify-center sm:justify-start gap-3 text-xs pt-0.5" style={{ color: "var(--onyx-text-secondary)" }}>
                  <span className="flex items-center gap-1">
                    <Building className="w-3.5 h-3.5" style={{ color: "var(--onyx-text-muted)" }} />
                    {profile.department || "Delhi Technological University"}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-mono">
                    <GraduationCap className="w-3.5 h-3.5" style={{ color: "var(--onyx-text-muted)" }} />
                    Batch '{profile.batch?.slice(-2) || "26"}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleChallenge}
                className="onyx-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold"
              >
                {copiedField === "challenge" ? <Check className="w-3.5 h-3.5" /> : <Swords className="w-3.5 h-3.5" />}
                {copiedField === "challenge" ? "Invite Copied!" : "Challenge Scrim"}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playCertificate();
                  setCertModalOpen(true);
                }}
                className="onyx-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                style={{ color: "var(--onyx-champagne)" }}
                title="View Official DTU Tournament Certificate"
              >
                <Award className="w-3.5 h-3.5" />
                Certificate
              </button>
            </div>
          </div>

          {/* Bio Quote */}
          {profile.bio && (
            <div
              className="p-3.5 rounded-xl border mb-5 text-xs italic leading-relaxed"
              style={{
                backgroundColor: "var(--onyx-bg-elevated)",
                borderColor: "var(--onyx-border)",
                color: "var(--onyx-text-secondary)",
              }}
            >
              "{profile.bio}"
            </div>
          )}

          {/* Competitive Stats Overview */}
          <div className="space-y-4 mb-5">
            <div className="flex items-center justify-between">
              <span
                className="text-[11px] font-black uppercase tracking-wider font-mono"
                style={{ color: "var(--onyx-text-muted)" }}
              >
                COMPETITIVE STANDINGS & ELO
              </span>
              <span
                className="text-xs font-bold font-mono px-2.5 py-0.5 rounded-md border"
                style={{
                  backgroundColor: "rgba(198, 182, 144, 0.15)",
                  borderColor: "rgba(198, 182, 144, 0.35)",
                  color: "var(--onyx-champagne)",
                }}
              >
                {profile.tier || tierInfo.tier}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* Elo Card */}
              <div
                className="p-3.5 rounded-2xl border text-center relative overflow-hidden"
                style={{
                  backgroundColor: "var(--onyx-bg-elevated)",
                  borderColor: "var(--onyx-border)",
                }}
              >
                <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Campus Elo</span>
                <strong className="text-xl sm:text-2xl font-black font-mono block mt-0.5" style={{ color: "var(--onyx-champagne)" }}>
                  {profile.rating || 1200}
                </strong>
                <span className="text-[10px]" style={{ color: "var(--onyx-text-secondary)" }}>{tierInfo.title}</span>
              </div>

              {/* Match Record */}
              <div
                className="p-3.5 rounded-2xl border text-center"
                style={{
                  backgroundColor: "var(--onyx-bg-elevated)",
                  borderColor: "var(--onyx-border)",
                }}
              >
                <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Match Record</span>
                <strong className="text-xl sm:text-2xl font-black font-mono block mt-0.5" style={{ color: "var(--onyx-text-primary)" }}>
                  <span style={{ color: "var(--onyx-success)" }}>{profile.wins || 0}W</span>
                  <span className="mx-1" style={{ color: "var(--onyx-text-muted)" }}>-</span>
                  <span style={{ color: "var(--onyx-error)" }}>{profile.losses || 0}L</span>
                </strong>
                <span className="text-[10px]" style={{ color: "var(--onyx-text-secondary)" }}>{profile.matchesPlayed || 0} matches</span>
              </div>

              {/* Win Rate */}
              <div
                className="p-3.5 rounded-2xl border text-center"
                style={{
                  backgroundColor: "var(--onyx-bg-elevated)",
                  borderColor: "var(--onyx-border)",
                }}
              >
                <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Win Rate</span>
                <strong className="text-xl sm:text-2xl font-black font-mono block mt-0.5" style={{ color: "var(--onyx-text-primary)" }}>
                  {profile.winRate || 0}%
                </strong>
                <div className="w-16 h-1 rounded-full mx-auto mt-1.5 overflow-hidden" style={{ backgroundColor: "var(--onyx-border)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, profile.winRate || 0)}%`,
                      backgroundColor: "var(--onyx-success)",
                    }}
                  />
                </div>
              </div>

              {/* Current Streak */}
              <div
                className="p-3.5 rounded-2xl border text-center"
                style={{
                  backgroundColor: "var(--onyx-bg-elevated)",
                  borderColor: "var(--onyx-border)",
                }}
              >
                <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Active Streak</span>
                <strong
                  className="text-xl sm:text-2xl font-black font-mono flex items-center justify-center gap-1 mt-0.5"
                  style={{ color: "var(--onyx-success)" }}
                >
                  <Flame className="w-5 h-5" style={{ color: "var(--onyx-champagne)" }} />
                  {profile.streak || "1W"}
                </strong>
                <span className="text-[10px]" style={{ color: "var(--onyx-text-secondary)" }}>Winning Momentum</span>
              </div>
            </div>
          </div>

          {/* Primary Game & Tactical Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <div
              className="p-3.5 rounded-2xl border flex items-center gap-3"
              style={{
                backgroundColor: "var(--onyx-bg-elevated)",
                borderColor: "var(--onyx-border)",
              }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: "var(--onyx-accent-bg)",
                  borderColor: "var(--onyx-border-accent)",
                  color: "var(--onyx-accent)",
                }}
              >
                <Gamepad2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Primary Game</span>
                <strong className="text-xs font-bold block truncate" style={{ color: "var(--onyx-text-primary)" }}>
                  {profile.primaryGame || "Valorant"}
                </strong>
                <span className="text-[11px] truncate block" style={{ color: "var(--onyx-text-secondary)" }}>
                  {profile.mainRole || "Flex / Duelist"}
                </span>
              </div>
            </div>

            <div
              className="p-3.5 rounded-2xl border flex items-center gap-3"
              style={{
                backgroundColor: "var(--onyx-bg-elevated)",
                borderColor: "var(--onyx-border)",
              }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: "rgba(198, 182, 144, 0.15)",
                  borderColor: "rgba(198, 182, 144, 0.35)",
                  color: "var(--onyx-champagne)",
                }}
              >
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-mono block" style={{ color: "var(--onyx-text-muted)" }}>Collegiate Division</span>
                <strong className="text-xs font-bold block truncate" style={{ color: "var(--onyx-text-primary)" }}>
                  ONYX Delhi Collegiate Circuit
                </strong>
                <span className="text-[11px] font-medium" style={{ color: "var(--onyx-success)" }}>
                  Active in LAN Qualifiers
                </span>
              </div>
            </div>
          </div>

          {/* Connected Gaming Accounts */}
          {profile.gamingAccounts && Object.keys(profile.gamingAccounts).length > 0 && (
            <div
              className="p-4 rounded-2xl border mb-5 space-y-2.5"
              style={{
                backgroundColor: "var(--onyx-bg-elevated)",
                borderColor: "var(--onyx-border)",
              }}
            >
              <span className="text-[10px] font-black uppercase tracking-wider font-mono block" style={{ color: "var(--onyx-text-muted)" }}>
                CONNECTED GAMING IDENTIFIERS
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {profile.gamingAccounts.riot && (
                  <div className="p-2 rounded-lg border text-[11px]" style={{ backgroundColor: "var(--onyx-card)", borderColor: "var(--onyx-border)" }}>
                    <span className="text-[9px] uppercase font-bold block" style={{ color: "var(--onyx-accent)" }}>Riot ID</span>
                    <span className="font-mono truncate block" style={{ color: "var(--onyx-text-secondary)" }} title={profile.gamingAccounts.riot}>
                      {profile.gamingAccounts.riot}
                    </span>
                  </div>
                )}
                {profile.gamingAccounts.steam && (
                  <div className="p-2 rounded-lg border text-[11px]" style={{ backgroundColor: "var(--onyx-card)", borderColor: "var(--onyx-border)" }}>
                    <span className="text-[9px] uppercase font-bold block" style={{ color: "#38bdf8" }}>Steam ID</span>
                    <span className="font-mono truncate block" style={{ color: "var(--onyx-text-secondary)" }} title={profile.gamingAccounts.steam}>
                      {profile.gamingAccounts.steam}
                    </span>
                  </div>
                )}
                {profile.gamingAccounts.discord && (
                  <div className="p-2 rounded-lg border text-[11px]" style={{ backgroundColor: "var(--onyx-card)", borderColor: "var(--onyx-border)" }}>
                    <span className="text-[9px] uppercase font-bold block" style={{ color: "#818cf8" }}>Discord</span>
                    <span className="font-mono truncate block" style={{ color: "var(--onyx-text-secondary)" }} title={profile.gamingAccounts.discord}>
                      {profile.gamingAccounts.discord}
                    </span>
                  </div>
                )}
                {profile.gamingAccounts.psn && (
                  <div className="p-2 rounded-lg border text-[11px]" style={{ backgroundColor: "var(--onyx-card)", borderColor: "var(--onyx-border)" }}>
                    <span className="text-[9px] uppercase font-bold block" style={{ color: "#60a5fa" }}>PlayStation PSN</span>
                    <span className="font-mono truncate block" style={{ color: "var(--onyx-text-secondary)" }} title={profile.gamingAccounts.psn}>
                      {profile.gamingAccounts.psn}
                    </span>
                  </div>
                )}
                {profile.gamingAccounts.xbox && (
                  <div className="p-2 rounded-lg border text-[11px]" style={{ backgroundColor: "var(--onyx-card)", borderColor: "var(--onyx-border)" }}>
                    <span className="text-[9px] uppercase font-bold block" style={{ color: "var(--onyx-success)" }}>Xbox Gamertag</span>
                    <span className="font-mono truncate block" style={{ color: "var(--onyx-text-secondary)" }} title={profile.gamingAccounts.xbox}>
                      {profile.gamingAccounts.xbox}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Badges & Accolades */}
          {profile.badges && profile.badges.length > 0 && (
            <div className="space-y-2 mb-2">
              <span className="text-[10px] font-black uppercase tracking-wider font-mono block" style={{ color: "var(--onyx-text-muted)" }}>
                CAMPUS ACCOLADES & BADGES
              </span>
              <div className="flex flex-wrap gap-2">
                {profile.badges.map((badge, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border"
                    style={{
                      backgroundColor: "var(--onyx-bg-elevated)",
                      borderColor: "var(--onyx-border)",
                      color: "var(--onyx-text-primary)",
                    }}
                  >
                    <Trophy className="w-3.5 h-3.5" style={{ color: "var(--onyx-champagne)" }} />
                    {badge}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-6 py-4 border-t flex items-center justify-between"
          style={{
            backgroundColor: "var(--onyx-bg-elevated)",
            borderColor: "var(--onyx-border)",
          }}
        >
          <span className="text-[10px] font-mono" style={{ color: "var(--onyx-text-muted)" }}>
            ONYX DTU • Signed with DTU Directorate Authority
          </span>
          <button
            type="button"
            onClick={onClose}
            className="onyx-btn-secondary px-4 py-1.5 text-xs font-semibold"
          >
            Close Passport
          </button>
        </div>
      </div>

      {/* Linked Certificate Modal */}
      {certModalOpen && (
        <CertificateModal
          isOpen={certModalOpen}
          onClose={() => setCertModalOpen(false)}
          data={certData}
        />
      )}
    </div>
  );
}
