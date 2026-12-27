import { useState } from "react";
import { useSlidingPill } from "../hooks/useSlidingPill";
import {
  ShieldCheck,
  KeyRound,
  Mail,
  Eye,
  EyeOff,
  Check,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  Lock,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { authClient } from "../auth/auth-client";
import { soundFX } from "../audio/soundFX";

interface PasswordResetSectionProps {
  userEmail?: string;
  currentPassword?: string;
  setCurrentPassword?: (val: string) => void;
  newPassword?: string;
  setNewPassword?: (val: string) => void;
  confirmPassword?: string;
  setConfirmPassword?: (val: string) => void;
  onSuccess?: (msg: string) => void;
  compact?: boolean;
}

export function PasswordResetSection({
  userEmail,
  currentPassword: propCurrentPassword,
  setCurrentPassword: propSetCurrentPassword,
  newPassword: propNewPassword,
  setNewPassword: propSetNewPassword,
  confirmPassword: propConfirmPassword,
  setConfirmPassword: propSetConfirmPassword,
  onSuccess,
  compact = false,
}: PasswordResetSectionProps) {
  // Local state if props are not provided
  const [localCurrentPassword, setLocalCurrentPassword] = useState("");
  const [localNewPassword, setLocalNewPassword] = useState("");
  const [localConfirmPassword, setLocalConfirmPassword] = useState("");

  const currentPassword = propCurrentPassword !== undefined ? propCurrentPassword : localCurrentPassword;
  const setCurrentPassword = propSetCurrentPassword || setLocalCurrentPassword;

  const newPassword = propNewPassword !== undefined ? propNewPassword : localNewPassword;
  const setNewPassword = propSetNewPassword || setLocalNewPassword;

  const confirmPassword = propConfirmPassword !== undefined ? propConfirmPassword : localConfirmPassword;
  const setConfirmPassword = propSetConfirmPassword || setLocalConfirmPassword;

  // Collapse behind a single "Forgot Password" button in compact mode (Your Profile modal)
  const [isExpanded, setIsExpanded] = useState(!compact);

  // Active method: "immediate" (Case 1) or "email" (Case 2)
  const [activeMethod, setActiveMethod] = useState<"immediate" | "email">("immediate");
  const { containerRef: methodTrackRef, pillStyle: methodPillStyle, animate: methodPillAnimate } =
    useSlidingPill(activeMethod);

  // Visibility toggles
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Status & loading
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Email reset state
  const [emailSending, setEmailSending] = useState(false);
  const [emailSentResult, setEmailSentResult] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const effectiveEmail = (userEmail || "").trim() || "operator@onyxdtu.in";

  // Password strength calculation
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, label: "Empty", color: "var(--onyx-text-muted)" };
    let score = 0;
    if (pass.length >= 8) score += 1;
    if (pass.length >= 12) score += 1;
    if (/[0-9]/.test(pass)) score += 1;
    if (/[^A-Za-z0-9]/.test(pass)) score += 1;

    if (score <= 1) return { score: 1, label: "Weak", color: "var(--onyx-error)" };
    if (score <= 3) return { score: 2, label: "Good", color: "var(--onyx-warning)" };
    return { score: 3, label: "Strong", color: "var(--onyx-success)" };
  };

  const strength = getPasswordStrength(newPassword);

  // Case 1: Change Password Immediately
  async function handleImmediateChange() {
    setStatusMessage(null);
    if (!currentPassword) {
      setStatusMessage({ text: "Please enter your current password.", type: "error" });
      return;
    }
    if (!newPassword) {
      setStatusMessage({ text: "Please enter a new password.", type: "error" });
      return;
    }
    if (newPassword.length < 8) {
      setStatusMessage({ text: "New password must be at least 8 characters long.", type: "error" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMessage({ text: "New password and confirmation do not match.", type: "error" });
      return;
    }

    setBusy(true);
    soundFX.playClick();
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });

      if (res?.error) {
        throw new Error(res.error.message || "Failed to update password.");
      }

      // Success
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      soundFX.playRankUp();
      const successText = "✓ Your password has been successfully changed and secured!";
      setStatusMessage({ text: successText, type: "success" });
      if (onSuccess) onSuccess(successText);
    } catch (err) {
      soundFX.playClick();
      setStatusMessage({
        text: err instanceof Error ? err.message : "Unable to reset password. Please check your current password.",
        type: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  // Case 2: Reset via Gmail SMTP Email Link
  async function handleSendEmailReset() {
    setEmailError(null);
    setEmailSentResult(null);
    setEmailSending(true);
    soundFX.playClick();

    try {
      const res = await authClient.requestPasswordReset({
        email: effectiveEmail,
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (res?.error) {
        throw new Error(res.error.message || "Unable to request password reset email.");
      }

      soundFX.playRankUp();
      setEmailSentResult(
        `Official password reset link successfully dispatched via Gmail SMTP (onyxplatforms.gg@gmail.com) to ${effectiveEmail}!`,
      );
    } catch (err) {
      soundFX.playClick();
      setEmailError(
        err instanceof Error
          ? err.message
          : "Failed to send reset email. Ensure the backend SMTP credentials are functioning.",
      );
    } finally {
      setEmailSending(false);
    }
  }

  if (compact && !isExpanded) {
    return (
      <div className="mb-4">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setIsExpanded(true);
          }}
          className="onyx-btn-secondary !rounded-2xl w-full flex items-center justify-between px-4 py-3 text-xs font-semibold cursor-pointer"
          aria-expanded={false}
        >
          <span className="flex items-center gap-2.5">
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: "var(--onyx-accent-bg)", color: "var(--onyx-accent)" }}
            >
              <KeyRound className="w-3.5 h-3.5" />
            </span>
            <span className="text-[var(--onyx-text-primary)]">Forgot Password</span>
          </span>
          <ChevronDown className="w-4 h-4 text-[var(--onyx-text-tertiary)]" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border transition-all ${
        compact ? "p-3.5 mb-4" : "p-5 sm:p-6 mb-6"
      }`}
      style={{
        background: compact
          ? "linear-gradient(165deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.02) 100%)"
          : "var(--onyx-card)",
        borderColor: compact ? "rgba(255, 255, 255, 0.12)" : "var(--onyx-border)",
        boxShadow: compact
          ? "0 4px 16px rgba(0, 0, 0, 0.25), inset 0 1px 1px rgba(255, 255, 255, 0.15)"
          : "var(--onyx-shadow-card)",
        backdropFilter: compact ? "blur(12px)" : "none",
        WebkitBackdropFilter: compact ? "blur(12px)" : "none",
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b mb-4 flex-wrap gap-2" style={{ borderColor: "var(--onyx-border)" }}>
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: "var(--onyx-accent-bg)", color: "var(--onyx-accent)" }}
          >
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider m-0" style={{ color: "var(--onyx-text-primary)" }}>
              Account Security & Password Reset
            </h4>
            <p className="text-[11px] m-0" style={{ color: "var(--onyx-text-secondary)" }}>
              Choose immediate reset (with current password) or Gmail SMTP email link.
            </p>
          </div>
        </div>

        {/* Collapse toggle in compact mode */}
        <div className="flex items-center gap-2 flex-wrap">
        {compact && (
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setIsExpanded(false);
            }}
            className="onyx-icon-btn !w-7 !h-7"
            title="Hide Forgot Password options"
            aria-label="Collapse Forgot Password section"
            aria-expanded={true}
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        )}
        {/* Method Toggle Buttons with Smooth Sliding Accent Liquid Glass Pill */}
        <div
          ref={methodTrackRef}
          className="relative flex items-center gap-1 p-1 rounded-full border"
          style={{
            background: "linear-gradient(180deg, rgba(0, 0, 0, 0.20) 0%, rgba(255, 255, 255, 0.04) 100%)",
            borderColor: "rgba(255, 255, 255, 0.14)",
            boxShadow: "inset 0 2px 5px rgba(0, 0, 0, 0.28)",
          }}
        >
          <div
            aria-hidden="true"
            className={`onyx-nav-sliding-pill ${methodPillAnimate ? "animate" : ""}`}
            style={{
              ...methodPillStyle,
              background:
                "linear-gradient(180deg, color-mix(in srgb, var(--onyx-accent) 26%, rgba(0, 0, 0, 0.18)) 0%, color-mix(in srgb, var(--onyx-accent) 16%, rgba(255, 255, 255, 0.04)) 60%, color-mix(in srgb, var(--onyx-accent) 34%, rgba(255, 255, 255, 0.08)) 100%)",
              borderColor: "color-mix(in srgb, var(--onyx-accent) 52%, rgba(255, 255, 255, 0.24))",
              boxShadow:
                "inset 0 2px 5px rgba(0, 0, 0, 0.26), inset 0 -1px 0.5px rgba(255, 255, 255, 0.26), inset 0 -2px 8px color-mix(in srgb, var(--onyx-accent) 42%, transparent)",
            }}
          />
          <button
            type="button"
            data-pill-active={activeMethod === "immediate" ? "true" : "false"}
            onClick={() => {
              soundFX.playClick();
              setActiveMethod("immediate");
              setStatusMessage(null);
            }}
            className="relative z-[1] px-3.5 py-1.5 text-[11px] font-semibold rounded-full transition-colors cursor-pointer flex items-center gap-1.5 border border-transparent bg-transparent"
            style={{
              color: activeMethod === "immediate" ? "#FFFFFF" : "var(--onyx-text-secondary)",
            }}
          >
            <KeyRound className="w-3 h-3" />
            <span>I Remember Password</span>
          </button>

          <button
            type="button"
            data-pill-active={activeMethod === "email" ? "true" : "false"}
            onClick={() => {
              soundFX.playClick();
              setActiveMethod("email");
              setStatusMessage(null);
            }}
            className="relative z-[1] px-3.5 py-1.5 text-[11px] font-semibold rounded-full transition-colors cursor-pointer flex items-center gap-1.5 border border-transparent bg-transparent"
            style={{
              color: activeMethod === "email" ? "#FFFFFF" : "var(--onyx-text-secondary)",
            }}
          >
            <Mail className="w-3 h-3" />
            <span>Forgot Password? (Email Link)</span>
          </button>
        </div>
        </div>
      </div>

      {/* METHOD 1: IMMEDIATE RESET (User remembers current password) */}
      {activeMethod === "immediate" && (
        <div className="space-y-3.5">
          <div className="p-3 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[var(--onyx-accent)] shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed" style={{ color: "var(--onyx-text-secondary)" }}>
              <strong className="text-[var(--onyx-text-primary)] block">Immediate Password Update</strong>
              Enter your current password along with your new password. You can click{" "}
              <span className="font-semibold text-[var(--onyx-accent)]">"Update Password Immediately"</span> below, or simply click{" "}
              <span className="font-semibold text-[var(--onyx-text-primary)]">"Save profile"</span> at the bottom of your profile!
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Current Password */}
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: "var(--onyx-text-secondary)" }}>
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrent ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Existing password"
                  className="onyx-input w-full pr-8 text-xs font-mono"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-2.5 top-2.5 text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] bg-transparent border-none cursor-pointer p-0"
                  tabIndex={-1}
                >
                  {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* New Password */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold" style={{ color: "var(--onyx-text-secondary)" }}>
                  New Password
                </label>
                {newPassword && (
                  <span className="text-[10px] font-semibold" style={{ color: strength.color }}>
                    {strength.label}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="onyx-input w-full pr-8 text-xs font-mono"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-2.5 top-2.5 text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] bg-transparent border-none cursor-pointer p-0"
                  tabIndex={-1}
                >
                  {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold" style={{ color: "var(--onyx-text-secondary)" }}>
                  Confirm New Password
                </label>
                {confirmPassword && (
                  <span
                    className="text-[10px] font-semibold"
                    style={{
                      color: newPassword === confirmPassword ? "var(--onyx-success)" : "var(--onyx-error)",
                    }}
                  >
                    {newPassword === confirmPassword ? "✓ Match" : "≠ Mismatch"}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="onyx-input w-full pr-8 text-xs font-mono"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-2.5 top-2.5 text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] bg-transparent border-none cursor-pointer p-0"
                  tabIndex={-1}
                >
                  {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Status Alert */}
          {statusMessage && (
            <div
              className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-medium animate-fadeIn ${
                statusMessage.type === "success"
                  ? "bg-[var(--onyx-success-bg)] border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
                  : "bg-[rgba(255,38,63,0.1)] border-[rgba(255,38,63,0.25)] text-[var(--onyx-error)]"
              }`}
            >
              {statusMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Direct Trigger Button */}
          <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
            <span className="text-[10px] text-[var(--onyx-text-muted)]">
              {currentPassword && newPassword ? "Ready to reset. Click button or Save Profile." : "Enter current and new password above."}
            </span>
            <button
              type="button"
              onClick={handleImmediateChange}
              disabled={busy || !currentPassword || !newPassword || newPassword.length < 8 || newPassword !== confirmPassword}
              className="onyx-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {busy ? <LoaderCircle className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              {busy ? "Updating Password..." : "Update Password Immediately"}
            </button>
          </div>
        </div>
      )}

      {/* METHOD 2: RESET VIA GMAIL SMTP EMAIL LINK (User does NOT remember current password) */}
      {activeMethod === "email" && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] flex items-start gap-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
              style={{ backgroundColor: "rgba(56,189,248,0.15)", color: "#38BDF8" }}
            >
              <Mail className="w-4 h-4" />
            </div>
            <div className="space-y-1">
              <strong className="text-xs text-[var(--onyx-text-primary)] block">
                Official Gmail SMTP Password Recovery
              </strong>
              <p className="text-[11px] leading-relaxed m-0" style={{ color: "var(--onyx-text-secondary)" }}>
                If you have forgotten your existing password, click below to dispatch a secure 1-hour reset link
                from <code className="font-mono text-[var(--onyx-accent)]">onyxplatforms.gg@gmail.com</code> directly to your registered DTU account email.
              </p>
            </div>
          </div>

          {/* Target Email Box */}
          <div
            className="p-3 rounded-xl border flex items-center justify-between flex-wrap gap-2"
            style={{ backgroundColor: "var(--onyx-bg-base)", borderColor: "var(--onyx-border)" }}
          >
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--onyx-text-muted)] block">
                Destination Email Inbox:
              </span>
              <strong className="text-xs font-mono text-[var(--onyx-text-primary)]">
                {effectiveEmail}
              </strong>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] text-[10px] font-bold border border-[var(--onyx-success-border)]">
              <Check className="w-3 h-3" />
              <span>Verified Account</span>
            </div>
          </div>

          {/* Email Dispatch Result */}
          {emailSentResult && (
            <div
              className="p-3 rounded-xl border space-y-2 animate-fadeIn"
              style={{
                backgroundColor: "var(--onyx-success-bg)",
                borderColor: "var(--onyx-success-border)",
                color: "var(--onyx-success)",
              }}
            >
              <div className="flex items-start gap-2 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{emailSentResult}</span>
              </div>
            </div>
          )}

          {/* Email Error */}
          {emailError && (
            <div
              className="p-3 rounded-xl border flex items-center gap-2 text-xs font-medium animate-fadeIn"
              style={{
                backgroundColor: "rgba(255,38,63,0.1)",
                borderColor: "rgba(255,38,63,0.25)",
                color: "var(--onyx-error)",
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{emailError}</span>
            </div>
          )}

          {/* Action Trigger */}
          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              onClick={handleSendEmailReset}
              disabled={emailSending}
              className="onyx-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {emailSending ? (
                <LoaderCircle className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Mail className="w-3.5 h-3.5" />
              )}
              {emailSending ? "Dispatching via Gmail SMTP..." : "Send Password Reset Link via Gmail SMTP"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
