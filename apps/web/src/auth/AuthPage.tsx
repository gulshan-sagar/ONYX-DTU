import { useState, type FormEvent } from "react";
import { ArrowUpRight, Gamepad2, LoaderCircle, MailCheck, ShieldCheck } from "lucide-react";
import { authClient } from "./auth-client";
import { OnyxLogo } from "../components/OnyxLogo";

type AuthMode = "sign-in" | "sign-up" | "forgot-password" | "reset-password";

interface AuthPageProps {
  googleEnabled: boolean;
  discordEnabled?: boolean;
  onNavigateToTerms?: () => void;
  onNavigateToPrivacy?: () => void;
}

function getFriendlyError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export function AuthPage({
  googleEnabled,
  discordEnabled = false,
  onNavigateToTerms,
  onNavigateToPrivacy,
}: AuthPageProps) {
  const queryToken = typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("token") ||
      (window.location.hash.includes("token=")
        ? new URLSearchParams(
            window.location.hash.includes("?")
              ? window.location.hash.substring(window.location.hash.indexOf("?"))
              : window.location.hash.replace(/^#[^?]*\??/, "?"),
          ).get("token")
        : null)
    : null;

  const [resetToken, setResetToken] = useState<string | null>(queryToken);
  const [mode, setMode] = useState<AuthMode>(
    queryToken || (typeof window !== "undefined" && window.location.pathname === "/reset-password")
      ? "reset-password"
      : "sign-in",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pendingQrTournament =
    typeof window !== "undefined"
      ? Boolean(
          new URLSearchParams(window.location.search).get("joinTournament") ||
            new URLSearchParams(window.location.search).get("joinEvent") ||
            localStorage.getItem("onyx_pending_join_tournament") ||
            localStorage.getItem("onyx_pending_join_event"),
        )
      : false;
  const getReturnUrl = () => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    const pendingTournament =
      params.get("joinTournament") || localStorage.getItem("onyx_pending_join_tournament");
    if (pendingTournament) {
      return `${window.location.origin}/?joinTournament=${encodeURIComponent(pendingTournament)}&checkin=1`;
    }
    const pendingEvent =
      params.get("joinEvent") || localStorage.getItem("onyx_pending_join_event");
    if (pendingEvent) {
      return `${window.location.origin}/?joinEvent=${encodeURIComponent(pendingEvent)}&checkin=1`;
    }
    return window.location.origin;
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (mode === "sign-up" && password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    if (mode === "reset-password" && !resetToken) {
      setError("This password reset link is invalid or missing the token.");
      return;
    }

    setBusy(true);

    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
          callbackURL: getReturnUrl(),
        });
        if (result.error) throw new Error(result.error.message ?? "Unable to create your account.");
        setMessage("Account created! Please verify your email using the link sent by ONYX-Platforms (check your Spam / Junk folder if needed), then sign in below.");
        setMode("sign-in");
        setPassword("");
        setConfirmPassword("");
      } else if (mode === "sign-in") {
        const result = await authClient.signIn.email({
          email: email.trim(),
          password,
          callbackURL: getReturnUrl(),
        });
        if (result.error) throw new Error(result.error.message ?? "Unable to sign in.");
      } else if (mode === "forgot-password") {
        const result = await authClient.requestPasswordReset({
          email: email.trim(),
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) throw new Error(result.error.message ?? "Unable to request a password reset.");
        setMessage("If an account exists for that email, a password reset link has been dispatched.");
      } else {
        const result = await authClient.resetPassword({
          newPassword: password,
          token: resetToken!,
        });
        if (result.error) throw new Error(result.error.message ?? "Unable to reset your password.");
        setMessage("Your password has been changed successfully. You can now sign in.");
        window.history.replaceState({}, "", "/");
        setResetToken(null);
        setMode("sign-in");
        setPassword("");
        setConfirmPassword("");
      }
    } catch (submissionError) {
      setError(getFriendlyError(submissionError));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    setError("");
    setBusy(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: getReturnUrl(),
      });
      if (result.error) throw new Error(result.error.message ?? "Google sign-in could not be started.");
    } catch (submissionError) {
      setError(getFriendlyError(submissionError));
      setBusy(false);
    }
  }

  async function handleDiscordSignIn() {
    setError("");
    setBusy(true);
    try {
      const result = await authClient.signIn.social({
        provider: "discord",
        callbackURL: getReturnUrl(),
      });
      if (result.error) throw new Error(result.error.message ?? "Discord sign-in could not be started.");
    } catch (submissionError) {
      setError(getFriendlyError(submissionError));
      setBusy(false);
    }
  }

  const isSignUp = mode === "sign-up";
  const isReset = mode === "reset-password";
  const isForgot = mode === "forgot-password";
  const heading = isSignUp
    ? "Create your account"
    : isReset
      ? "Choose a new password"
      : isForgot
        ? "Reset your password"
        : "Welcome back";

  return (
    <main className="auth-screen">
      <section className="auth-visual">
        <div className="auth-brand" role="banner">
          <OnyxLogo size="lg" theme="spatial" showText={true} />
        </div>
        <div className="auth-visual-content">
          <div className="auth-eyebrow">
            <span className="auth-eyebrow-dot" />
            THE COMPETITIVE PLAYGROUND
          </div>
          <h1>Every player.<br /><em>Every match.</em><br />One platform.</h1>
          <p>Manage your esports journey, compete in events and keep every result in one place.</p>
          <div className="auth-visual-meta">
            <span className="auth-meta-pill"><Gamepad2 size={15} /> BUILT FOR COMPETITION</span>
            <span className="auth-meta-pill"><ShieldCheck size={15} /> SECURE PLAYER ACCOUNTS</span>
          </div>
        </div>
        <div className="auth-visual-footer">ONYX PLATFORM <span>·</span> COMPETE. CONNECT. CONQUER.</div>
      </section>

      <section className="auth-panel-wrap">
        <div className="auth-panel">
          <div className="auth-mobile-brand">
            <OnyxLogo size="md" theme="spatial" showText={true} />
          </div>
          <div className="auth-panel-top">
            <span>PLAYER ACCESS</span>
            <span>SECURE SIGN IN <ShieldCheck size={13} /></span>
          </div>
          <h2>{heading}<span>.</span></h2>
          <p className="auth-subtitle">
            {isSignUp
              ? "Create one account to take part in ONYX events."
              : isReset
                ? "Your new password must be at least 8 characters."
                : isForgot
                  ? "Enter your account email and we'll send reset instructions."
                  : "Sign in to continue to your player workspace."}
          </p>

          {pendingQrTournament && !isReset && !isForgot && (
            <div
              className="auth-message"
              role="status"
              style={{ marginBottom: "14px" }}
            >
              Tournament QR scanned — sign in or create your ONYX account to land straight on that tournament.
            </div>
          )}

          {(mode === "sign-in" || mode === "sign-up") && (
            <div className="auth-verify-notice" role="note" aria-label="Email verification notice">
              <div className="auth-verify-icon" aria-hidden="true">
                <MailCheck size={16} />
              </div>
              <div className="auth-verify-copy">
                <strong>Verify your email to activate your account</strong>
                <p>
                  Tap the verification link sent by <b>ONYX-Platforms</b> to your email address. Can&apos;t find it? Please check your <b>Spam / Junk</b> folder.
                </p>
              </div>
            </div>
          )}

          {message && <div className="auth-message" role="status">{message}</div>}
          {error && <div className="auth-error" role="alert">{error}</div>}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignUp && (
              <label>
                FULL NAME
                <input
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  required
                  maxLength={80}
                />
              </label>
            )}
            {!isReset && (
              <label>
                EMAIL ADDRESS
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </label>
            )}
            {isReset && !resetToken && (
              <label>
                RESET TOKEN
                <input
                  type="text"
                  value={resetToken || ""}
                  onChange={(event) => setResetToken(event.target.value.trim())}
                  placeholder="Paste 24-character token"
                  required
                />
              </label>
            )}
            {!isForgot && (
              <label>
                {isReset ? "NEW PASSWORD" : "PASSWORD"}
                <input
                  type="password"
                  autoComplete={isSignUp ? "new-password" : isReset ? "new-password" : "current-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  minLength={8}
                  required
                />
              </label>
            )}
            {(isSignUp || isReset) && (
              <label>
                CONFIRM {isReset ? "NEW " : ""}PASSWORD
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Enter password again"
                  minLength={8}
                  required
                />
              </label>
            )}
            {mode === "sign-in" && (
              <button
                type="button"
                className="auth-text-link"
                onClick={() => {
                  setMode("forgot-password");
                  setError("");
                  setMessage("");
                }}
              >
                Forgot password?
              </button>
            )}
            <button className="auth-submit" type="submit" disabled={busy}>
              {busy ? <LoaderCircle size={17} className="auth-spinner" /> : null}
              {busy
                ? "Please wait"
                : isSignUp
                  ? "Create account"
                  : isReset
                    ? "Update password"
                    : isForgot
                      ? "Send reset link"
                      : "Sign in"}
              {!busy && <ArrowUpRight size={16} />}
            </button>
          </form>

          {(mode === "sign-in" || mode === "sign-up") && (googleEnabled || discordEnabled) && (
            <>
              <div className="auth-divider">
                <span /> OR {isSignUp ? "SIGN UP" : "CONTINUE"} WITH <span />
              </div>
              <div className="auth-social-group">
                {googleEnabled && (
                  <button
                    type="button"
                    className="auth-google"
                    onClick={handleGoogleSignIn}
                    disabled={busy}
                  >
                    <GoogleMark /> {isSignUp ? "Sign up with Google" : "Continue with Google"}
                  </button>
                )}
                {discordEnabled && (
                  <button
                    type="button"
                    className="auth-discord"
                    onClick={handleDiscordSignIn}
                    disabled={busy}
                  >
                    <DiscordMark /> {isSignUp ? "Sign up with Discord" : "Continue with Discord"}
                  </button>
                )}
              </div>
            </>
          )}

          <div className="auth-switch">
            {isSignUp ? (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("sign-in");
                    setError("");
                    setMessage("");
                  }}
                >
                  Sign in
                </button>
              </>
            ) : isForgot || isReset ? (
              <>
                Remembered your password?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("sign-in");
                    setError("");
                    setMessage("");
                  }}
                >
                  Back to sign in
                </button>
              </>
            ) : (
              <>
                New to ONYX?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("sign-up");
                    setError("");
                    setMessage("");
                  }}
                >
                  Create an account
                </button>
              </>
            )}
          </div>
          <p className="auth-legal text-center">
            By continuing, you agree to the ONYX{" "}
            <button
              type="button"
              onClick={() => {
                if (onNavigateToTerms) onNavigateToTerms();
                else window.location.hash = "#terms-of-service";
              }}
              className="auth-legal-link"
            >
              Terms of Service
            </button>{" "}
            and{" "}
            <span className="whitespace-nowrap">
              <button
                type="button"
                onClick={() => {
                  if (onNavigateToPrivacy) onNavigateToPrivacy();
                  else window.location.hash = "#privacy-policy";
                }}
                className="auth-legal-link"
              >
                Privacy Policy
              </button>
              .
            </span>
          </p>
          <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-[var(--onyx-text-muted)] font-mono">
            <span className="flex items-center gap-1">
              <ShieldCheck size={12} className="text-[#FF263F]" /> Discord Verified
            </span>
            <span>·</span>
            <span>DPDP Act 2023</span>
            <span>·</span>
            <span>DTU Directorate</span>
          </div>
        </div>
      </section>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" width="18" height="18" className="shrink-0">
      <path fill="#4285F4" d="M19.6 10.23c0-.68-.06-1.36-.18-2H10v3.79h5.38a4.6 4.6 0 0 1-2 3.02v2.47h3.23c1.9-1.75 2.99-4.33 2.99-7.28Z" />
      <path fill="#34A853" d="M10 20c2.7 0 4.97-.9 6.62-2.44l-3.23-2.47c-.9.6-2.05.96-3.39.96-2.6 0-4.8-1.76-5.59-4.13H1.08v2.55A10 10 0 0 0 10 20Z" />
      <path fill="#FBBC05" d="M4.41 11.92A6 6 0 0 1 4.1 10c0-.67.11-1.32.31-1.92V5.53H1.08A10 10 0 0 0 0 10c0 1.61.39 3.14 1.08 4.47l3.33-2.55Z" />
      <path fill="#EA4335" d="M10 3.95c1.47 0 2.79.5 3.83 1.52l2.87-2.87C14.96.99 12.7 0 10 0a10 10 0 0 0-8.92 5.53l3.33 2.55C5.2 5.71 7.4 3.95 10 3.95Z" />
    </svg>
  );
}

function DiscordMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="currentColor" className="shrink-0">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}
