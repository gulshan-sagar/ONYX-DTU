import { useState, useEffect, type ReactNode, type ComponentType } from "react";
import { OnyxLogo } from "../components/OnyxLogo";
import { useAppearance } from "../design-system/AppearanceContext";
import {
  ShieldCheck,
  Scale,
  FileText,
  Lock,
  ArrowLeft,
  Printer,
  Trash2,
  Mail,
  Phone,
  MapPin,
  ChevronRight,
  Radio,
  Trophy,
  Sun,
  Moon,
} from "lucide-react";

export interface LegalLayoutProps {
  currentPage: "terms" | "privacy";
  title: string;
  subtitle: string;
  lastUpdated?: string;
  version?: string;
  onNavigate: (target: "terms" | "privacy" | "app") => void;
  sections: Array<{ id: string; title: string; icon?: ComponentType<{ className?: string }> }>;
  children: ReactNode;
}

export function LegalLayout({
  currentPage,
  title,
  subtitle,
  lastUpdated = "November 2026",
  version = "2.4.0",
  onNavigate,
  sections,
  children,
}: LegalLayoutProps) {
  const [activeSection, setActiveSection] = useState<string>(sections[0]?.id || "");
  const { resolvedAppearance, setAppearance } = useAppearance();

  const toggleAppearance = () => {
    setAppearance(resolvedAppearance === "light" ? "dark" : "light");
  };

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 140;
      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i].id);
        if (el && el.offsetTop <= scrollPosition) {
          setActiveSection(sections[i].id);
          break;
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [sections]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const yOffset = -90;
      const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
      setActiveSection(id);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-[var(--onyx-bg-canvas)] text-[var(--onyx-text-primary)] font-sans antialiased selection:bg-[#FF263F]/20 selection:text-[var(--onyx-text-primary)]">
      {/* Top Navigation Header */}
      <header className="sticky top-0 z-50 backdrop-blur-xl bg-[var(--onyx-bg-canvas)]/90 border-b border-[var(--onyx-border)] transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand & Badge */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("app")}
              className="group flex items-center gap-2.5 transition active:scale-[0.98] text-left"
              title="Return to ONYX DTU Platform"
            >
              <OnyxLogo size="sm" theme="spatial" showText={true} />
            </button>
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-[var(--onyx-border)] text-xs text-[var(--onyx-text-muted)]">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--onyx-glass-surface)] border border-[var(--onyx-border)] font-mono text-[10px] text-[var(--onyx-text-secondary)] font-semibold uppercase tracking-wider">
                <ShieldCheck className="w-3 h-3 text-[#FF263F]" />
                Legal & Governance
              </span>
            </div>
          </div>

          {/* Center Tabs: Terms vs Privacy */}
          <nav className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--onyx-glass-surface)] border border-[var(--onyx-border)] shadow-inner">
            <button
              type="button"
              onClick={() => onNavigate("terms")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                currentPage === "terms"
                  ? "bg-[#FF263F] text-white shadow-lg shadow-[#FF263F]/25"
                  : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Terms of Service</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("privacy")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                currentPage === "privacy"
                  ? "bg-[#FF263F] text-white shadow-lg shadow-[#FF263F]/25"
                  : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Privacy Policy</span>
            </button>
          </nav>

          {/* Right Action buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleAppearance}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] hover:bg-[var(--onyx-bg-hover)] text-xs text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] transition"
              title={`Switch to ${resolvedAppearance === "light" ? "Dark" : "Light"} theme`}
              aria-label="Toggle theme appearance"
            >
              {resolvedAppearance === "light" ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] hover:bg-[var(--onyx-bg-hover)] text-xs text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] transition"
              title="Print document or save as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("app")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--onyx-glass-surface)] hover:bg-[var(--onyx-bg-hover)] border border-[var(--onyx-border)] text-xs font-medium text-[var(--onyx-text-primary)] transition active:scale-[0.98]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to Platform</span>
              <span className="sm:hidden">Back</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="relative overflow-hidden border-b border-[var(--onyx-border)] bg-gradient-to-b from-[var(--onyx-bg-secondary)] via-[var(--onyx-bg-canvas)] to-[var(--onyx-bg-canvas)] py-12 sm:py-16">
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#FF263F]/20 blur-3xl" />
          <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-[#38BDF8]/15 blur-3xl" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2 mb-4 text-xs font-mono">
            <span className="px-2.5 py-0.5 rounded-full bg-[#FF263F]/15 border border-[#FF263F]/30 text-[#FF475D] font-bold tracking-wide uppercase">
              DELHI TECHNOLOGICAL UNIVERSITY
            </span>
            <span className="text-[var(--onyx-text-muted)]">·</span>
            <span className="text-[var(--onyx-text-secondary)] font-medium">ESPORTS OPERATIONS DIRECTORATE</span>
            <span className="text-[var(--onyx-text-muted)]">·</span>
            <span className="text-[var(--onyx-text-muted)]">DISCORD AUTHENTICATION & APP VERIFICATION</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--onyx-text-primary)] mb-4">
            {title}
            <span className="text-[#FF263F]">.</span>
          </h1>

          <p className="text-base sm:text-lg text-[var(--onyx-text-secondary)] max-w-3xl leading-relaxed mb-6">
            {subtitle}
          </p>

          {/* Metadata Badges */}
          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--onyx-glass-surface)] border border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Effective Date: <strong className="text-[var(--onyx-text-primary)] font-semibold">{lastUpdated}</strong></span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--onyx-glass-surface)] border border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] font-mono">
              <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Platform Revision: <strong className="text-[var(--onyx-text-primary)] font-semibold">v{version}</strong></span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--onyx-glass-surface)] border border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] font-mono">
              <Radio className="w-3.5 h-3.5 text-[#5865F2]" />
              <span>Discord Developer Verified</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--onyx-glass-surface)] border border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] font-mono">
              <Scale className="w-3.5 h-3.5 text-amber-400" />
              <span>DPDP Act 2023 & GDPR Compliant</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Sidebar (Sticky TOC + Key Info) */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* Table of Contents */}
            <div className="rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] p-5 backdrop-blur-md shadow-xl">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--onyx-border)]">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[var(--onyx-text-secondary)] font-mono">
                  <FileText className="w-3.5 h-3.5 text-[#FF263F]" />
                  <span>Table of Contents</span>
                </div>
                <span className="text-[10px] font-mono text-[var(--onyx-text-muted)]">
                  {sections.length} Sections
                </span>
              </div>
              <nav className="space-y-1 max-h-[50vh] overflow-y-auto pr-1">
                {sections.map((sec, idx) => {
                  const isActive = activeSection === sec.id;
                  const Icon = sec.icon;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => scrollTo(sec.id)}
                      className={`w-full flex items-center justify-between text-left px-3 py-2 rounded-xl text-xs font-medium transition group ${
                        isActive
                          ? "bg-[#FF263F]/15 border border-[#FF263F]/30 text-[#FF263F] font-bold"
                          : "text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)] border border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="font-mono text-[10px] text-[var(--onyx-text-muted)] w-5 shrink-0">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        {Icon && <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-[#FF263F]" : "text-[var(--onyx-text-muted)]"}`} />}
                        <span className="truncate">{sec.title}</span>
                      </div>
                      <ChevronRight className={`w-3.5 h-3.5 shrink-0 transition-transform ${isActive ? "text-[#FF263F] translate-x-0.5" : "text-transparent group-hover:text-[var(--onyx-text-muted)]"}`} />
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Quick Summary Card: Discord Scopes & Account Rights */}
            <div className="rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] p-5 backdrop-blur-md shadow-xl space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[var(--onyx-text-secondary)] font-mono">
                <ShieldCheck className="w-3.5 h-3.5 text-[#5865F2]" />
                <span>Discord & Account Highlights</span>
              </div>

              <div className="space-y-3 text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                <div className="p-3 rounded-xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1.5">
                  <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                    <Radio className="w-3 h-3 text-[#5865F2]" />
                    <span>OAuth2 Scopes Requested</span>
                  </div>
                  <p className="text-[11px] text-[var(--onyx-text-muted)]">
                    Only <code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-primary)] border border-[var(--onyx-border-subtle)] font-mono">identify</code> and <code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-primary)] border border-[var(--onyx-border-subtle)] font-mono">email</code>. We never read messages, server member lists, or passwords.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1.5">
                  <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                    <Trash2 className="w-3 h-3 text-rose-400" />
                    <span>Right to Account Erasure</span>
                  </div>
                  <p className="text-[11px] text-[var(--onyx-text-muted)]">
                    You can permanently delete your player profile and unlink Discord anytime in Settings or via email. Purged within 48 hours.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1.5">
                  <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                    <Trophy className="w-3 h-3 text-amber-400" />
                    <span>Fair Play & Anti-Cheat</span>
                  </div>
                  <p className="text-[11px] text-[var(--onyx-text-muted)]">
                    Zero tolerance for cheating, smurfing, ringers, or harassment in campus LAN and online tournaments.
                  </p>
                </div>
              </div>

              {/* Direct Directorate Contact */}
              <div className="pt-3 border-t border-[var(--onyx-border)] space-y-2 text-xs">
                <div className="text-[10px] uppercase font-mono font-bold text-[var(--onyx-text-muted)]">
                  DIRECTORATE GRIEVANCE OFFICER
                </div>
                <div className="flex items-center gap-2 text-[var(--onyx-text-secondary)]">
                  <Mail className="w-3.5 h-3.5 text-[#FF263F]" />
                  <a
                    href="mailto:onyxplatforms.gg@gmail.com"
                    className="text-[var(--onyx-text-primary)] hover:text-[#FF263F] hover:underline truncate"
                  >
                    onyxplatforms.gg@gmail.com
                  </a>
                </div>
                <div className="flex items-center gap-2 text-[var(--onyx-text-secondary)]">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <a href="tel:+919319697392" className="text-[var(--onyx-text-primary)] hover:text-[#FF263F] hover:underline font-mono">
                    +91 93196 97392
                  </a>
                </div>
                <div className="flex items-start gap-2 text-[var(--onyx-text-secondary)] text-[11px]">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>Delhi Technological University, Shahbad Daulatpur, Delhi 110042</span>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Main Article */}
          <main className="lg:col-span-8 space-y-12">
            {children}

            {/* Bottom Navigation Switcher */}
            <div className="p-6 sm:p-8 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[var(--onyx-text-primary)] mb-1">
                  {currentPage === "terms" ? "Looking for our Privacy Policy?" : "Need to review Tournament Terms?"}
                </h3>
                <p className="text-xs text-[var(--onyx-text-secondary)]">
                  {currentPage === "terms"
                    ? "Read how ONYX handles player personal data, Discord OAuth tokens, and encryption."
                    : "Review the competitive rules, LAN station guidelines, and participant code of conduct."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(currentPage === "terms" ? "privacy" : "terms")}
                className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF263F] hover:bg-[#FF475D] text-white text-xs font-semibold shadow-lg shadow-[#FF263F]/25 transition active:scale-[0.98]"
              >
                <span>{currentPage === "terms" ? "Read Privacy Policy" : "Read Terms of Service"}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </main>
        </div>
      </div>

      {/* Official Footer */}
      <footer className="border-t border-[var(--onyx-border)] bg-[var(--onyx-bg-canvas)] py-10 mt-16 text-xs text-[var(--onyx-text-secondary)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <OnyxLogo size="sm" theme="spatial" showText={true} />
            <span className="hidden sm:inline text-[var(--onyx-border)]">|</span>
            <span className="text-[var(--onyx-text-secondary)]">Delhi Technological University · Esports Operations Directorate</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => onNavigate("terms")}
              className={`hover:text-[#FF263F] transition ${currentPage === "terms" ? "text-[#FF263F] font-bold" : "text-[var(--onyx-text-secondary)]"}`}
            >
              Terms of Service
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onNavigate("privacy")}
              className={`hover:text-[#FF263F] transition ${currentPage === "privacy" ? "text-[#FF263F] font-bold" : "text-[var(--onyx-text-secondary)]"}`}
            >
              Privacy Policy
            </button>
            <span>·</span>
            <a
              href="mailto:onyxplatforms.gg@gmail.com"
              className="text-[var(--onyx-text-secondary)] hover:text-[#FF263F] transition"
            >
              onyxplatforms.gg@gmail.com
            </a>
            <span>·</span>
            <button
              type="button"
              onClick={() => onNavigate("app")}
              className="text-[#FF263F] hover:underline font-semibold"
            >
              Enter Platform →
            </button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 text-center text-[11px] text-[var(--onyx-text-muted)]">
          © {new Date().getFullYear()} ONYX DTU Esports Platform. All tournament titles, game logos, and Discord marks are the property of their respective trademark holders.
        </div>
      </footer>
    </div>
  );
}
