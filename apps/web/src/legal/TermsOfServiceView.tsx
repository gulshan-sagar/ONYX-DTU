import { LegalLayout } from "./LegalLayout";
import {
  ShieldCheck,
  Scale,
  Users,
  UserCheck,
  Trophy,
  AlertTriangle,
  Gamepad2,
  Trash2,
  HelpCircle,
  FileText,
  CheckCircle2,
  Mail,
  MessageCircle,
} from "lucide-react";

interface TermsOfServiceViewProps {
  onNavigateToPrivacy?: () => void;
  onNavigateToApp?: () => void;
}

export function TermsOfServiceView({
  onNavigateToPrivacy,
  onNavigateToApp,
}: TermsOfServiceViewProps) {
  const sections = [
    { id: "acceptance", title: "1. Acceptance & Eligibility", icon: Scale },
    { id: "accounts", title: "2. Player Accounts", icon: Users },
    { id: "connected-signin", title: "3. Connected Sign-In", icon: UserCheck },
    { id: "registrations", title: "4. Tournaments & Rosters", icon: Trophy },
    { id: "fair-play", title: "5. Fair Play & Conduct", icon: ShieldCheck },
    { id: "arena-equipment", title: "6. Campus Arena & Equipment", icon: Gamepad2 },
    { id: "disputes", title: "7. Match Verification & Disputes", icon: AlertTriangle },
    { id: "account-deletion", title: "8. Account Deletion", icon: Trash2 },
    { id: "intellectual-property", title: "9. Intellectual Property", icon: FileText },
    { id: "liability", title: "10. Disclaimers & Liability", icon: HelpCircle },
    { id: "governing-law", title: "11. Governing Law & Contact", icon: Mail },
  ];

  const handleNavigate = (target: "terms" | "privacy" | "app") => {
    if (target === "privacy") {
      if (onNavigateToPrivacy) onNavigateToPrivacy();
      else window.location.hash = "#privacy-policy";
    } else if (target === "app") {
      if (onNavigateToApp) onNavigateToApp();
      else window.location.hash = "#overview";
    }
  };

  return (
    <LegalLayout
      currentPage="terms"
      title="Terms of Service"
      subtitle="The rules and conditions for using the ONYX DTU platform, participating in tournaments, and accessing campus gaming events."
      lastUpdated="December 2026"
      onNavigate={handleNavigate}
      sections={sections}
    >
      <div className="space-y-9 sm:space-y-10 leading-relaxed text-sm text-[var(--onyx-text-secondary)]">
        {/* Intro Callout */}
        <div className="onyx-legal-callout-accent p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[var(--onyx-accent)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-xs font-bold text-[var(--onyx-text-primary)] uppercase tracking-wider">
                Agreement to Terms
              </h4>
              <p className="text-xs sm:text-[13px] text-[var(--onyx-text-secondary)] leading-relaxed">
                By creating an account, registering for events, or using the ONYX DTU platform, you agree to follow these Terms of Service. If you do not agree, please do not use the platform.
              </p>
            </div>
          </div>
        </div>

        {/* Section 1 */}
        <section id="acceptance" className="onyx-legal-section space-y-3">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 01
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            1. Acceptance &amp; Eligibility
          </h2>
          <p className="text-xs sm:text-sm">
            The ONYX platform (<strong>&ldquo;ONYX&rdquo;</strong>, <strong>&ldquo;we&rdquo;</strong>, or <strong>&ldquo;us&rdquo;</strong>) is operated for esports events and community competitions associated with <strong>Delhi Technological University (DTU)</strong>, New Delhi, India.
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px]">
            <li>
              <strong className="text-[var(--onyx-text-primary)]">Minimum Age:</strong> You must be at least 13 years old (or the legal age of digital consent in your location) to create an account.
            </li>
            <li>
              <strong className="text-[var(--onyx-text-primary)]">Event Eligibility:</strong> Campus-exclusive tournaments require valid student eligibility as specified in the event rules. Open events may welcome guest participants subject to published guidelines.
            </li>
            <li>
              <strong className="text-[var(--onyx-text-primary)]">Good Standing:</strong> Players currently suspended or banned by event organizers, DTU authorities, or game publishers for cheating or misconduct are not eligible to compete.
            </li>
          </ul>
        </section>

        {/* Section 2 */}
        <section id="accounts" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 02
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            2. Player Accounts
          </h2>
          <p className="text-xs sm:text-sm">
            An ONYX account is required to join events, manage teams, track match history, and participate in rankings.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            <div className="onyx-legal-well p-4 space-y-1.5">
              <div className="text-xs font-bold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>One Account Per Player</span>
              </div>
              <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                Each participant may hold only one account. Duplicate or &ldquo;smurf&rdquo; accounts used to bypass brackets or rankings may be removed and banned from events.
              </p>
            </div>
            <div className="onyx-legal-well p-4 space-y-1.5">
              <div className="text-xs font-bold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Respectful Identities</span>
              </div>
              <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                Display names, usernames, profile images, and linked game tags must be respectful and free from offensive content, hate speech, or impersonation.
              </p>
            </div>
          </div>
          <p className="text-xs sm:text-[13px]">
            You are responsible for keeping your sign-in credentials secure and for activity under your account. Notify us promptly at{" "}
            <a href="mailto:onyxplatforms.gg@gmail.com" className="text-[var(--onyx-accent)] hover:underline font-medium">
              onyxplatforms.gg@gmail.com
            </a>{" "}
            if you suspect unauthorized access.
          </p>
        </section>

        {/* Section 3 */}
        <section id="connected-signin" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 03
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            3. Connected Sign-In Accounts
          </h2>
          <p className="text-xs sm:text-sm">
            If you choose to sign in using a third-party provider such as <strong>Google</strong> or <strong>Discord</strong>, we only request basic account details (such as your name or username, profile picture, and verified email address) to create and verify your player profile.
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px]">
            <li>We never ask for your third-party password and never read your private messages, contacts, or unrelated account content.</li>
            <li>You can revoke ONYX&apos;s access at any time directly from your Google or Discord account settings.</li>
          </ul>
        </section>

        {/* Section 4 */}
        <section id="registrations" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 04
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            4. Tournament Registrations &amp; Rosters
          </h2>
          <div className="space-y-3 text-xs sm:text-[13px]">
            <div className="onyx-legal-well p-4 space-y-1">
              <strong className="text-[var(--onyx-text-primary)]">4.1 Team Captains</strong>
              <p className="text-[var(--onyx-text-secondary)]">
                Team captains are responsible for ensuring all roster members meet event eligibility rules and confirming lineups before registration closes or the event begins.
              </p>
            </div>
            <div className="onyx-legal-well p-4 space-y-1">
              <strong className="text-[var(--onyx-text-primary)]">4.2 Check-In &amp; Punctuality</strong>
              <p className="text-[var(--onyx-text-secondary)]">
                Participants and teams must complete check-in and join matches within the deadlines announced for each event. Late arrivals or no-shows may result in a forfeit.
              </p>
            </div>
            <div className="onyx-legal-well p-4 space-y-1">
              <strong className="text-[var(--onyx-text-primary)]">4.3 Substitutes</strong>
              <p className="text-[var(--onyx-text-secondary)]">
                Only pre-registered team members may compete. Using unregistered substitutes (&ldquo;ringers&rdquo;) during a match may lead to immediate disqualification and forfeiture of rewards.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5 */}
        <section id="fair-play" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 05
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            5. Fair Play &amp; Code of Conduct
          </h2>
          <p className="text-xs sm:text-sm">
            We maintain a zero-tolerance stance against behavior that harms competitive fairness or participant safety.
          </p>
          <div className="onyx-legal-callout-danger p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400" style={{ color: "var(--onyx-error, #e11d48)" }}>
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Prohibited Conduct</span>
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px] text-[var(--onyx-text-secondary)]">
              <li><strong className="text-[var(--onyx-text-primary)]">Cheating:</strong> Using unauthorized software, hacks, scripts, macros, or third-party tools that grant an unfair advantage.</li>
              <li><strong className="text-[var(--onyx-text-primary)]">Exploits:</strong> Intentionally abusing game bugs or glitches during official matches.</li>
              <li><strong className="text-[var(--onyx-text-primary)]">Account Sharing &amp; Smurfing:</strong> Playing under someone else&apos;s identity or allowing another player to compete for you.</li>
              <li><strong className="text-[var(--onyx-text-primary)]">Match Fixing:</strong> Intentionally losing, colluding to alter standings, or wagering on event outcomes.</li>
              <li><strong className="text-[var(--onyx-text-primary)]">Harassment:</strong> Abusive language, discrimination, threats, doxxing, or unsportsmanlike behavior online or in person.</li>
              <li><strong className="text-[var(--onyx-text-primary)]">Stream Sniping:</strong> Watching live broadcasts or receiving outside help during an active match.</li>
            </ul>
          </div>
        </section>

        {/* Section 6 */}
        <section id="arena-equipment" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 06
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            6. Campus Arena &amp; Equipment Guidelines
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px]">
            <li><strong className="text-[var(--onyx-text-primary)]">Care of Equipment:</strong> Treat all venue computers, displays, controllers, and accessories with care. Intentional damage may result in replacement liability and disciplinary action.</li>
            <li><strong className="text-[var(--onyx-text-primary)]">Personal Peripherals:</strong> Personal gear may be used only with organizer approval. Installing unapproved files or software on venue equipment is prohibited.</li>
            <li><strong className="text-[var(--onyx-text-primary)]">Fair Reservations:</strong> Reserved stations are for scheduled play and approved practice. Unattended reservations may be reassigned after a short grace period.</li>
          </ul>
        </section>

        {/* Section 7 */}
        <section id="disputes" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 07
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            7. Match Verification &amp; Disputes
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px]">
            <li><strong className="text-[var(--onyx-text-primary)]">Genuine Match Proof:</strong> When submitting screenshots or score evidence, uploads must be genuine and unedited. Submitting altered or fabricated results leads to disqualification.</li>
            <li><strong className="text-[var(--onyx-text-primary)]">Dispute Window:</strong> Match disputes should be raised promptly — within <strong>15 minutes</strong> of the match ending — with an assigned match referee or event organizer.</li>
            <li><strong className="text-[var(--onyx-text-primary)]">Final Decisions:</strong> Decisions made by the tournament referee or event leadership after reviewing evidence are final.</li>
          </ul>
        </section>

        {/* Section 8 */}
        <section id="account-deletion" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 08
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            8. Account Deletion &amp; Termination
          </h2>
          <p className="text-xs sm:text-sm">
            You may stop using ONYX or request deletion of your account at any time. We may also suspend or terminate accounts that violate these Terms or disrupt events.
          </p>
          <div className="onyx-legal-well p-4 sm:p-5 space-y-2.5 text-xs sm:text-[13px]">
            <p className="font-semibold text-[var(--onyx-text-primary)]">How to request account deletion:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                Send an email from your registered address to{" "}
                <a href="mailto:onyxplatforms.gg@gmail.com" className="text-[var(--onyx-accent)] hover:underline font-medium">
                  onyxplatforms.gg@gmail.com
                </a>{" "}
                with the subject <strong>&ldquo;Account Deletion&rdquo;</strong>.
              </li>
              <li>If you signed in with Google or Discord, you may also revoke ONYX&apos;s access from your provider&apos;s account settings.</li>
            </ul>
            <p className="text-[var(--onyx-text-secondary)] pt-1">
              Once processed, your personal profile details and sign-in access are removed. To preserve fair historical results for other participants, past match records may remain in anonymized form without personal contact details.
            </p>
          </div>
        </section>

        {/* Section 9 */}
        <section id="intellectual-property" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 09
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            9. Intellectual Property &amp; Game Trademarks
          </h2>
          <p className="text-xs sm:text-sm">
            The ONYX name, branding, graphics, and platform content belong to their respective owners and may not be copied or reused for commercial purposes without permission.
          </p>
          <div className="onyx-legal-well p-4 text-xs text-[var(--onyx-text-secondary)] space-y-1.5">
            <strong className="text-[var(--onyx-text-primary)] block">Third-Party Trademarks</strong>
            <p>
              All game titles, logos, and brand names referenced in events are the property of their respective copyright and trademark holders. ONYX DTU is not sponsored by, endorsed by, or affiliated with any game publisher unless expressly stated for a specific event.
            </p>
          </div>
        </section>

        {/* Section 10 */}
        <section id="liability" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 10
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            10. Disclaimers &amp; Limitation of Liability
          </h2>
          <p className="text-xs sm:text-sm">
            The platform and event services are provided on an <strong>&ldquo;as is&rdquo;</strong> and <strong>&ldquo;as available&rdquo;</strong> basis without warranties of any kind.
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px]">
            <li>We do not guarantee uninterrupted availability during maintenance, network disruptions, or unexpected outages.</li>
            <li>To the fullest extent permitted by law, ONYX DTU and its organizers are not liable for indirect or consequential losses, game crashes, disconnects, or third-party service interruptions.</li>
            <li>Any event awards, prizes, or certificates are subject to verification of eligibility and applicable event rules.</li>
          </ul>
        </section>

        {/* Section 11 */}
        <section id="governing-law" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 11
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            11. Governing Law, Updates &amp; Contact
          </h2>
          <p className="text-xs sm:text-sm">
            These Terms are governed by the <strong>laws of India</strong>, and any disputes are subject to the exclusive jurisdiction of the courts in <strong>New Delhi, India</strong>. We may update these Terms from time to time; continued use of the platform after updates constitutes acceptance.
          </p>

          <div className="onyx-legal-well p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--onyx-text-muted)]">
                Address
              </span>
              <p className="font-semibold text-[var(--onyx-text-primary)]">ONYX DTU Esports Platform</p>
              <p className="text-[var(--onyx-text-secondary)]">
                Delhi Technological University, Shahbad Daulatpur, Bawana Road, Delhi – 110042, India
              </p>
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--onyx-text-muted)]">
                Contact
              </span>
              <p className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[var(--onyx-accent)] shrink-0" />
                <a href="mailto:onyxplatforms.gg@gmail.com" className="text-[var(--onyx-text-primary)] hover:text-[var(--onyx-accent)] hover:underline">
                  onyxplatforms.gg@gmail.com
                </a>
              </p>
              <p className="flex items-center gap-1.5">
                <MessageCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <a
                  href="https://wa.me/919319697392"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--onyx-text-primary)] hover:text-[var(--onyx-accent)] hover:underline"
                >
                  +91 93196 97392 (WhatsApp Only)
                </a>
              </p>
            </div>
          </div>
        </section>
      </div>
    </LegalLayout>
  );
}
