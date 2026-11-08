import { useState, type FormEvent } from "react";
import { ArrowUpRight, Gamepad2, LoaderCircle, ShieldCheck } from "lucide-react";
import { authClient } from "./auth-client";

type AuthMode = "sign-in" | "sign-up" | "forgot-password" | "reset-password";

interface AuthPageProps {
  googleEnabled: boolean;
}

function getFriendlyError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export function AuthPage({ googleEnabled }: AuthPageProps) {
  const resetToken = new URLSearchParams(window.location.search).get("token");
  const [mode, setMode] = useState<AuthMode>(
    window.location.pathname === "/reset-password" && resetToken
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (mode === "sign-up" && password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    if (mode === "reset-password" && !resetToken) {
      setError("This password reset link is invalid or incomplete.");
      return;
    }

    setBusy(true);

    try {
      if (mode === "sign-up") {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
          callbackURL: window.location.origin,
        });
        if (result.error) throw new Error(result.error.message ?? "Unable to create your account.");
        setMessage("Account created. Check your inbox for the verification email before signing in.");
        setMode("sign-in");
        setPassword("");
        setConfirmPassword("");
      } else if (mode === "sign-in") {
        const result = await authClient.signIn.email({
          email: email.trim(),
          password,
          callbackURL: window.location.origin,
        });
        if (result.error) throw new Error(result.error.message ?? "Unable to sign in.");
      } else if (mode === "forgot-password") {
        const result = await authClient.requestPasswordReset({
          email: email.trim(),
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) throw new Error(result.error.message ?? "Unable to request a password reset.");
        setMessage("If an account exists for that email, a password reset link will be sent.");
      } else {
        const result = await authClient.resetPassword({
          newPassword: password,
          token: resetToken!,
        });
        if (result.error) throw new Error(result.error.message ?? "Unable to reset your password.");
        setMessage("Your password has been changed. You can now sign in.");
        window.history.replaceState({}, "", "/");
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
        callbackURL: window.location.origin,
      });
      if (result.error) throw new Error(result.error.message ?? "Google sign-in could not be started.");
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
        <div className="auth-brand"><img className="auth-brand-lockup" src="/onyx-lockup.svg" alt="ONYX Event Operations" /></div>
        <div className="auth-visual-content">
          <div className="auth-eyebrow"><span /> THE COMPETITIVE PLAYGROUND</div>
          <h1>Every player.<br /><em>Every match.</em><br />One platform.</h1>
          <p>Manage your esports journey, compete in events and keep every result in one place.</p>
          <div className="auth-visual-meta"><span><Gamepad2 size={16} /> BUILT FOR COMPETITION</span><span><ShieldCheck size={16} /> SECURE PLAYER ACCOUNTS</span></div>
        </div>
        <div className="auth-visual-footer">ONYX PLATFORM <span>·</span> COMPETE. CONNECT. CONQUER.</div>
      </section>

      <section className="auth-panel-wrap">
        <div className="auth-panel">
          <div className="auth-mobile-brand"><div className="brand-mark"><img src="/onyx-mark.svg" alt="" /></div><strong>ONYX<span className="brand-dot">.</span></strong></div>
          <div className="auth-panel-top"><span>PLAYER ACCESS</span><span>SECURE SIGN IN <ShieldCheck size={13} /></span></div>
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

          {message && <div className="auth-message" role="status">{message}</div>}
          {error && <div className="auth-error" role="alert">{error}</div>}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignUp && (
              <label>FULL NAME<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" required maxLength={80} /></label>
            )}
            {!isReset && (
              <label>EMAIL ADDRESS<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
            )}
            {!isForgot && (
              <label>PASSWORD<input type="password" autoComplete={isSignUp ? "new-password" : isReset ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>
            )}
            {(isSignUp || isReset) && (
              <label>CONFIRM PASSWORD<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter password again" minLength={8} required /></label>
            )}
            {mode === "sign-in" && <button type="button" className="auth-text-link" onClick={() => { setMode("forgot-password"); setError(""); setMessage(""); }}>Forgot password?</button>}
            <button className="auth-submit" type="submit" disabled={busy}>
              {busy ? <LoaderCircle size={17} className="auth-spinner" /> : null}
              {busy ? "Please wait" : isSignUp ? "Create account" : isReset ? "Update password" : isForgot ? "Send reset link" : "Sign in"}
              {!busy && <ArrowUpRight size={16} />}
            </button>
          </form>

          {mode === "sign-in" && googleEnabled && (
            <>
              <div className="auth-divider"><span /> OR CONTINUE WITH <span /></div>
              <button type="button" className="auth-google" onClick={handleGoogleSignIn} disabled={busy}>
                <GoogleMark /> Continue with Google
              </button>
            </>
          )}

          <div className="auth-switch">
            {isSignUp ? <>Already have an account? <button onClick={() => { setMode("sign-in"); setError(""); setMessage(""); }}>Sign in</button></>
              : isForgot || isReset ? <>Remembered your password? <button onClick={() => { setMode("sign-in"); setError(""); setMessage(""); }}>Back to sign in</button></>
                : <>New to ONYX? <button onClick={() => { setMode("sign-up"); setError(""); setMessage(""); }}>Create an account</button></>}
          </div>
          <p className="auth-legal">By continuing, you agree to use the platform responsibly and follow each event's rules.</p>
        </div>
      </section>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" width="18" height="18">
      <path fill="#4285F4" d="M19.6 10.23c0-.68-.06-1.36-.18-2H10v3.79h5.38a4.6 4.6 0 0 1-2 3.02v2.47h3.23c1.9-1.75 2.99-4.33 2.99-7.28Z" />
      <path fill="#34A853" d="M10 20c2.7 0 4.97-.9 6.62-2.44l-3.23-2.47c-.9.6-2.05.96-3.39.96-2.6 0-4.8-1.76-5.59-4.13H1.08v2.55A10 10 0 0 0 10 20Z" />
      <path fill="#FBBC05" d="M4.41 11.92A6 6 0 0 1 4.1 10c0-.67.11-1.32.31-1.92V5.53H1.08A10 10 0 0 0 0 10c0 1.61.39 3.14 1.08 4.47l3.33-2.55Z" />
      <path fill="#EA4335" d="M10 3.95c1.47 0 2.79.5 3.83 1.52l2.87-2.87C14.96.99 12.7 0 10 0a10 10 0 0 0-8.92 5.53l3.33 2.55C5.2 5.71 7.4 3.95 10 3.95Z" />
    </svg>
  );
}
