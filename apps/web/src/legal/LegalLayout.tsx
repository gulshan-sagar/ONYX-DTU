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
  MessageCircle,
  MapPin,
  ChevronRight,
  Trophy,
  Sun,
  Moon,
  UserCheck,
} from "lucide-react";

export interface LegalLayoutProps {
  currentPage: "terms" | "privacy";
  title: string;
  subtitle: string;
  lastUpdated?: string;
  onNavigate: (target: "terms" | "privacy" | "app") => void;
  sections: Array<{ id: string; title: string; icon?: ComponentType<{ className?: string }> }>;
  children: ReactNode;
}

export function LegalLayout({
  currentPage,
  title,
  subtitle,
  lastUpdated = "December 2026",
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
      const scrollPosition = window.scrollY + 150;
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
      const yOffset = -96;
      const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
      setActiveSection(id);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="onyx-legal-shell font-sans antialiased selection:bg-[#FF263F]/20 selection:text-[var(--onyx-text-primary)]">
      {/* Top Sticky Liquid Glass Header */}
      <header className="onyx-legal-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate("app")}
              className="group flex items-center gap-2 transition active:scale-[0.98] text-left bg-transparent border-0 p-0 cursor-pointer"
              title="Return to ONYX DTU Platform"
            >
              <OnyxLogo size="sm" theme="spatial" showText={true} />
            </button>
            <span className="onyx-legal-desktop-only onyx-legal-meta-chip uppercase tracking-wider text-[10px]">
              <ShieldCheck className="w-3 h-3 text-[var(--onyx-accent)]" />
              Policies
            </span>
          </div>

          {/* Right Controls (ordered neatly on mobile next to logo) */}
          <div className="flex items-center gap-1.5 sm:gap-2 order-2 sm:order-3">
            <button
              type="button"
              onClick={toggleAppearance}
              className="onyx-btn-secondary !px-3 !py-1.5 !text-xs flex items-center gap-1.5"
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
              className="onyx-legal-print-btn onyx-btn-secondary !px-3 !py-1.5 !text-xs items-center gap-1.5"
              title="Print document or save as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("app")}
              className="onyx-btn-secondary !px-3.5 !py-1.5 !text-xs flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to App</span>
              <span className="sm:hidden">Back</span>
            </button>
          </div>

          {/* Page Switcher Pills (wraps cleanly on narrow mobile) */}
          <nav
            aria-label="Legal documents"
            className="onyx-legal-pill-track order-3 sm:order-2 w-full sm:w-auto justify-center"
          >
            <button
              type="button"
              onClick={() => onNavigate("terms")}
              className={`onyx-legal-pill flex-1 sm:flex-initial justify-center ${
                currentPage === "terms" ? "active" : ""
              }`}
            >
              <Scale className="w-3.5 h-3.5 shrink-0" />
              <span>Terms of Service</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("privacy")}
              className={`onyx-legal-pill flex-1 sm:flex-initial justify-center ${
                currentPage === "privacy" ? "active" : ""
              }`}
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Privacy Policy</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-10 sm:pb-16 space-y-6 sm:space-y-8">
        {/* Hero Glass Banner */}
        <section className="onyx-legal-glass-card relative overflow-hidden p-6 sm:p-10">
          <div
            aria-hidden="true"
            className="absolute -top-24 -right-24 w-72 h-72 rounded-full pointer-events-none opacity-25"
            style={{
              background:
                "radial-gradient(circle, color-mix(in srgb, var(--onyx-accent) 55%, transparent) 0%, transparent 70%)",
            }}
          />
          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="onyx-legal-meta-chip uppercase tracking-wider text-[10px] text-[var(--onyx-accent)] font-bold">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: "var(--onyx-accent)" }}
                />
                ONYX DTU · Delhi Technological University
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[var(--onyx-text-primary)] leading-tight">
              {title}
              <span style={{ color: "var(--onyx-accent)" }}>.</span>
            </h1>

            <p className="text-sm sm:text-base text-[var(--onyx-text-secondary)] max-w-3xl leading-relaxed">
              {subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="onyx-legal-meta-chip">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Last Updated: <strong className="text-[var(--onyx-text-primary)]">{lastUpdated}</strong>
              </span>
              <span className="onyx-legal-meta-chip">
                <Scale className="w-3.5 h-3.5 text-amber-500" />
                Governing Law: India (New Delhi)
              </span>
              <span className="onyx-legal-meta-chip">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                DPDP Act 2023 Aligned
              </span>
            </div>
          </div>
        </section>

        {/* Compact Horizontal Jump Bar (Mobile & Tablet only) */}
        <div className="onyx-legal-toc-mobile lg:hidden onyx-tactile-scroll flex items-center gap-2 overflow-x-auto pb-1">
          {sections.map((sec, idx) => {
            const isActive = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => scrollTo(sec.id)}
                className={`onyx-legal-pill shrink-0 !py-1.5 !px-3 !text-[11px] ${
                  isActive ? "active" : ""
                }`}
              >
                <span className="opacity-70">{String(idx + 1).padStart(2, "0")}</span>
                <span>{sec.title.replace(/^\d+\.\s*/, "")}</span>
              </button>
            );
          })}
        </div>

        {/* Two-Column Desktop Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
          {/* Sticky Desktop Sidebar */}
          <aside className="onyx-legal-sidebar hidden lg:block lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* Table of Contents */}
            <div className="onyx-legal-glass-card p-5">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--onyx-border)]">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[var(--onyx-text-secondary)]">
                  <FileText className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                  <span>Contents</span>
                </div>
                <span className="text-[11px] text-[var(--onyx-text-muted)]">
                  {sections.length} sections
                </span>
              </div>
              <nav aria-label="Table of contents" className="onyx-tactile-scroll space-y-1 max-h-[48vh] overflow-y-auto pr-1">
                {sections.map((sec, idx) => {
                  const isActive = activeSection === sec.id;
                  const Icon = sec.icon;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => scrollTo(sec.id)}
                      className={`onyx-legal-toc-item group ${isActive ? "active" : ""}`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-[10px] opacity-60 w-5 shrink-0 font-mono">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        {Icon && (
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isActive ? "text-[var(--onyx-accent)]" : "text-[var(--onyx-text-muted)]"
                            }`}
                          />
                        )}
                        <span className="truncate">{sec.title.replace(/^\d+\.\s*/, "")}</span>
                      </div>
                      <ChevronRight
                        className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                          isActive
                            ? "text-[var(--onyx-accent)] translate-x-0.5"
                            : "text-transparent group-hover:text-[var(--onyx-text-muted)]"
                        }`}
                      />
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Key Highlights Card */}
            <div className="onyx-legal-glass-card p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider uppercase text-[var(--onyx-text-secondary)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                <span>At a Glance</span>
              </div>

              <div className="space-y-2.5 text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                <div className="onyx-legal-well p-3 space-y-1">
                  <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Minimal Account Info</span>
                  </div>
                  <p className="text-[11px] text-[var(--onyx-text-secondary)]">
                    We only request basic profile and email details for sign-in and tournament participation — never your messages or passwords.
                  </p>
                </div>

                <div className="onyx-legal-well p-3 space-y-1">
                  <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span>Data Removal</span>
                  </div>
                  <p className="text-[11px] text-[var(--onyx-text-secondary)]">
                    Request account deletion anytime by emailing us, or revoke linked sign-in access directly from your provider settings.
                  </p>
                </div>

                <div className="onyx-legal-well p-3 space-y-1">
                  <div className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-500" />
                    <span>Fair Play First</span>
                  </div>
                  <p className="text-[11px] text-[var(--onyx-text-secondary)]">
                    Zero tolerance for cheating, account sharing, smurfing, or harassment in campus and online events.
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--onyx-border)] space-y-2 text-xs">
                <div className="text-[10px] uppercase font-bold tracking-wider text-[var(--onyx-text-muted)]">
                  Contact Support
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[var(--onyx-accent)] shrink-0" />
                  <a
                    href="mailto:onyxplatforms.gg@gmail.com"
                    className="text-[var(--onyx-text-primary)] hover:text-[var(--onyx-accent)] hover:underline truncate"
                  >
                    onyxplatforms.gg@gmail.com
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <a
                    href="https://wa.me/919319697392"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--onyx-text-primary)] hover:text-[var(--onyx-accent)] hover:underline"
                  >
                    +91 93196 97392 (WhatsApp Only)
                  </a>
                </div>
                <div className="flex items-start gap-2 text-[11px] text-[var(--onyx-text-secondary)]">
                  <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span>Delhi Technological University, Shahbad Daulatpur, Delhi 110042</span>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Reading Card */}
          <main className="lg:col-span-8 space-y-6">
            <article className="onyx-legal-glass-card p-5 sm:p-8 lg:p-10">
              {children}
            </article>

            {/* Bottom Switcher Card */}
            <div className="onyx-legal-glass-card p-5 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[var(--onyx-text-primary)]">
                  {currentPage === "terms"
                    ? "Looking for our Privacy Policy?"
                    : "Need to review our Terms of Service?"}
                </h3>
                <p className="text-xs text-[var(--onyx-text-secondary)]">
                  {currentPage === "terms"
                    ? "Learn what information we collect, how we use it, and how to manage your privacy."
                    : "Read the eligibility criteria, tournament guidelines, and fair play rules."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(currentPage === "terms" ? "privacy" : "terms")}
                className="onyx-btn-primary shrink-0 !px-5 !py-2.5 !text-xs flex items-center gap-2"
              >
                <span>{currentPage === "terms" ? "Read Privacy Policy" : "Read Terms of Service"}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </main>
        </div>
      </div>

      {/* Footer */}
      <footer className="onyx-legal-footer py-8 text-xs text-[var(--onyx-text-secondary)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center gap-2.5 text-center sm:text-left">
            <OnyxLogo size="sm" theme="spatial" showText={true} />
            <span className="hidden sm:inline opacity-40">|</span>
            <span>Delhi Technological University · Esports Platform</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3.5 text-xs">
            <button
              type="button"
              onClick={() => onNavigate("terms")}
              className={`bg-transparent border-0 p-0 cursor-pointer hover:text-[var(--onyx-accent)] transition ${
                currentPage === "terms"
                  ? "text-[var(--onyx-accent)] font-bold"
                  : "text-[var(--onyx-text-secondary)]"
              }`}
            >
              Terms of Service
            </button>
            <span className="opacity-40">·</span>
            <button
              type="button"
              onClick={() => onNavigate("privacy")}
              className={`bg-transparent border-0 p-0 cursor-pointer hover:text-[var(--onyx-accent)] transition ${
                currentPage === "privacy"
                  ? "text-[var(--onyx-accent)] font-bold"
                  : "text-[var(--onyx-text-secondary)]"
              }`}
            >
              Privacy Policy
            </button>
            <span className="opacity-40">·</span>
            <a
              href="mailto:onyxplatforms.gg@gmail.com"
              className="text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-accent)] transition"
            >
              onyxplatforms.gg@gmail.com
            </a>
            <span className="opacity-40">·</span>
            <a
              href="https://wa.me/919319697392"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-accent)] transition"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 text-center text-[11px] text-[var(--onyx-text-muted)]">
          © {new Date().getFullYear()} ONYX DTU Esports Platform. All game titles, logos, and trademarks belong to their respective owners.
        </div>
      </footer>
    </div>
  );
}
