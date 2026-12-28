import { LegalLayout } from "./LegalLayout";
import {
  Lock,
  ShieldCheck,
  UserCheck,
  Clock,
  Trash2,
  Database,
  Cookie,
  Users,
  CheckCircle2,
  Mail,
  MessageCircle,
  FileCheck,
  AlertCircle,
} from "lucide-react";

interface PrivacyPolicyViewProps {
  onNavigateToTerms?: () => void;
  onNavigateToApp?: () => void;
}

export function PrivacyPolicyView({
  onNavigateToTerms,
  onNavigateToApp,
}: PrivacyPolicyViewProps) {
  const sections = [
    { id: "overview", title: "1. Overview", icon: ShieldCheck },
    { id: "data-collected", title: "2. Information We Collect", icon: Database },
    { id: "connected-signin", title: "3. Connected Sign-In Data", icon: UserCheck },
    { id: "data-usage", title: "4. How We Use Information", icon: FileCheck },
    { id: "sharing", title: "5. Sharing & Disclosures", icon: Users },
    { id: "protection", title: "6. How We Protect Data", icon: Lock },
    { id: "retention", title: "7. Data Retention", icon: Clock },
    { id: "your-rights", title: "8. Your Rights & Deletion", icon: Trash2 },
    { id: "cookies", title: "9. Essential Cookies & Preferences", icon: Cookie },
    { id: "children", title: "10. Children's Privacy", icon: AlertCircle },
    { id: "contact", title: "11. Contact & Grievances", icon: Mail },
  ];

  const handleNavigate = (target: "terms" | "privacy" | "app") => {
    if (target === "terms") {
      if (onNavigateToTerms) onNavigateToTerms();
      else window.location.hash = "#terms-of-service";
    } else if (target === "app") {
      if (onNavigateToApp) onNavigateToApp();
      else window.location.hash = "#overview";
    }
  };

  return (
    <LegalLayout
      currentPage="privacy"
      title="Privacy Policy"
      subtitle="A clear explanation of what personal information ONYX DTU collects, why we collect it, and how you can manage or delete it."
      lastUpdated="December 2026"
      onNavigate={handleNavigate}
      sections={sections}
    >
      <div className="space-y-9 sm:space-y-10 leading-relaxed text-sm text-[var(--onyx-text-secondary)]">
        {/* Intro Callout */}
        <div className="onyx-legal-callout-emerald p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-xs font-bold text-[var(--onyx-text-primary)] uppercase tracking-wider">
                Our Privacy Promise
              </h4>
              <p className="text-xs sm:text-[13px] text-[var(--onyx-text-secondary)] leading-relaxed">
                We collect only the information needed to run your player account and organize events fairly. We <strong>never sell, rent, or trade</strong> your personal data.
              </p>
            </div>
          </div>
        </div>

        {/* Section 1 */}
        <section id="overview" className="onyx-legal-section space-y-3">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 01
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            1. Overview
          </h2>
          <p className="text-xs sm:text-sm">
            This Privacy Policy describes how the <strong>ONYX DTU Esports Platform</strong> (<strong>&ldquo;we&rdquo;</strong>, <strong>&ldquo;us&rdquo;</strong>, or <strong>&ldquo;our&rdquo;</strong>) collects, uses, and protects your personal information when you create an account or take part in events. We aim to align with India&apos;s <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong> and general privacy best practices.
          </p>
        </section>

        {/* Section 2 */}
        <section id="data-collected" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 02
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            2. Information We Collect
          </h2>
          <div className="space-y-3 text-xs sm:text-[13px]">
            <div className="onyx-legal-well p-4 space-y-1.5">
              <strong className="text-[var(--onyx-text-primary)] block">2.1 Account &amp; Profile Details</strong>
              <ul className="list-disc pl-5 space-y-1 text-[var(--onyx-text-secondary)]">
                <li>Name, display name, username/gamer tag, email address, and optional profile photo or bio.</li>
                <li>Optional academic details (such as branch and graduation year) and linked in-game IDs you choose to add.</li>
                <li>Your account password is stored only in protected form and is never visible to staff or other users.</li>
              </ul>
            </div>

            <div className="onyx-legal-well p-4 space-y-1.5">
              <strong className="text-[var(--onyx-text-primary)] block">2.2 Event &amp; Competition Activity</strong>
              <ul className="list-disc pl-5 space-y-1 text-[var(--onyx-text-secondary)]">
                <li>Tournament registrations, team memberships, invitations, check-ins, and event attendance records.</li>
                <li>Match outcomes, scores, rankings, and any match proof screenshots you voluntarily upload for verification.</li>
              </ul>
            </div>

            <div className="onyx-legal-well p-4 space-y-1.5">
              <strong className="text-[var(--onyx-text-primary)] block">2.3 Basic Security &amp; Access Information</strong>
              <p className="text-[var(--onyx-text-secondary)]">
                Basic sign-in and request metadata may be kept temporarily to keep accounts safe, prevent abuse, and troubleshoot issues.
              </p>
            </div>
          </div>
        </section>

        {/* Section 3 */}
        <section id="connected-signin" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 03
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            3. Connected Sign-In (Google &amp; Discord)
          </h2>
          <p className="text-xs sm:text-sm">
            When you sign in with <strong>Google</strong> or <strong>Discord</strong>, we receive only the basic details needed to identify your account:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="onyx-legal-well p-3.5 space-y-1">
              <strong className="text-[var(--onyx-text-primary)]">What we receive</strong>
              <p className="text-[var(--onyx-text-secondary)]">
                Account identifier, display name or username, profile image, and verified email address.
              </p>
            </div>
            <div className="onyx-legal-well p-3.5 space-y-1">
              <strong className="text-[var(--onyx-text-primary)]">What we never access</strong>
              <p className="text-[var(--onyx-text-secondary)]">
                Your third-party password, private messages, friends/server lists, files, or payment details.
              </p>
            </div>
          </div>
          <p className="text-xs sm:text-[13px]">
            You may disconnect ONYX at any time directly inside your Google or Discord account settings.
          </p>
        </section>

        {/* Section 4 */}
        <section id="data-usage" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 04
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            4. How We Use Your Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-[13px]">
            <div className="onyx-legal-well p-4 space-y-1">
              <span className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Account Access &amp; Security
              </span>
              <p className="text-[var(--onyx-text-secondary)]">
                To verify your email, sign you in, recover forgotten passwords, and protect against unauthorized access.
              </p>
            </div>
            <div className="onyx-legal-well p-4 space-y-1">
              <span className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Running Tournaments
              </span>
              <p className="text-[var(--onyx-text-secondary)]">
                To manage registrations, teams, check-ins, match schedules, standings, and leaderboards.
              </p>
            </div>
            <div className="onyx-legal-well p-4 space-y-1">
              <span className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Important Updates
              </span>
              <p className="text-[var(--onyx-text-secondary)]">
                To send account verification links, password resets, team invitations, and event notices.
              </p>
            </div>
            <div className="onyx-legal-well p-4 space-y-1">
              <span className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Fair Play &amp; Disputes
              </span>
              <p className="text-[var(--onyx-text-secondary)]">
                To prevent duplicate accounts, verify uploaded match proof, and resolve tournament disputes.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5 */}
        <section id="sharing" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 05
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            5. Sharing &amp; Disclosures
          </h2>
          <div className="onyx-legal-callout-danger p-4 text-xs sm:text-[13px] font-medium text-[var(--onyx-text-primary)]">
            We never sell, rent, or trade your personal information to advertisers or data brokers.
          </div>
          <p className="text-xs sm:text-sm">
            Information is shared only when strictly needed:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px]">
            <li><strong className="text-[var(--onyx-text-primary)]">Visible Competition Info:</strong> Your display name, gamer tag, team name, avatar, and match results may appear on event brackets, rosters, and leaderboards. Your email address is not publicly displayed to other players.</li>
            <li><strong className="text-[var(--onyx-text-primary)]">Essential Service Providers:</strong> Trusted services used to support sign-in, email delivery, and hosting, strictly for operating the platform.</li>
            <li><strong className="text-[var(--onyx-text-primary)]">Safety &amp; Legal Obligations:</strong> If required by law, or to address serious misconduct, harassment, or equipment damage at campus events.</li>
          </ul>
        </section>

        {/* Section 6 */}
        <section id="protection" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 06
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            6. How We Protect Your Information
          </h2>
          <p className="text-xs sm:text-sm">
            We use standard, reasonable safeguards to keep your account and personal information secure — including encrypted connections, protected storage of sign-in credentials, and restricted staff access based on event roles. No online service can guarantee absolute security, so please also use a strong, unique password.
          </p>
        </section>

        {/* Section 7 */}
        <section id="retention" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 07
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            7. Data Retention
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px]">
            <li><strong className="text-[var(--onyx-text-primary)]">Account Profile:</strong> Retained while your account stays active or until you ask us to delete it.</li>
            <li><strong className="text-[var(--onyx-text-primary)]">Past Tournament Results:</strong> Match histories and placements may be retained to keep past brackets accurate for other competitors.</li>
            <li><strong className="text-[var(--onyx-text-primary)]">Security Records:</strong> Routine operational and security logs are cleared periodically.</li>
          </ul>
        </section>

        {/* Section 8 */}
        <section id="your-rights" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 08
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            8. Your Privacy Rights &amp; Data Deletion
          </h2>
          <p className="text-xs sm:text-sm">
            Subject to applicable law (including the DPDP Act 2023), you may request access to, correction of, or deletion of your personal information.
          </p>
          <div className="onyx-legal-callout-amber p-4 sm:p-5 space-y-2 text-xs sm:text-[13px]">
            <strong className="text-[var(--onyx-text-primary)] block">Requesting Account or Data Deletion</strong>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                Email{" "}
                <a href="mailto:onyxplatforms.gg@gmail.com" className="text-[var(--onyx-accent)] hover:underline font-medium">
                  onyxplatforms.gg@gmail.com
                </a>{" "}
                from your registered address with the subject <strong>&ldquo;Account Deletion Request&rdquo;</strong>.
              </li>
              <li>Disconnect ONYX from your Google or Discord account settings if you used third-party sign-in.</li>
              <li>Upon verification, your personal profile details will be deleted or anonymized (past match scores may remain without personal identifiers to preserve tournament history).</li>
            </ul>
          </div>
        </section>

        {/* Section 9 */}
        <section id="cookies" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 09
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            9. Essential Cookies &amp; Preferences
          </h2>
          <p className="text-xs sm:text-sm">
            We use only essential browser storage and cookies needed to keep you signed in, remember basic display preferences (such as dark or light theme), and record your consent choices. We do <strong>not</strong> use third-party advertising cookies or cross-site tracking.
          </p>
        </section>

        {/* Section 10 */}
        <section id="children" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 10
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            10. Children&apos;s Privacy
          </h2>
          <p className="text-xs sm:text-sm">
            This platform is intended for users aged <strong>13 years and older</strong>. We do not knowingly collect personal data from children under 13. If you believe a child under 13 has created an account, please email{" "}
            <a href="mailto:onyxplatforms.gg@gmail.com" className="text-[var(--onyx-accent)] hover:underline font-medium">
              onyxplatforms.gg@gmail.com
            </a>{" "}
            and we will promptly remove it.
          </p>
        </section>

        {/* Section 11 */}
        <section id="contact" className="onyx-legal-section space-y-3 pt-6 border-t border-[var(--onyx-border)]">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--onyx-accent)]">
            Section 11
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            11. Policy Updates &amp; Contact
          </h2>
          <p className="text-xs sm:text-sm">
            We may update this Privacy Policy as platform features change. Any updates will be reflected by the &ldquo;Last Updated&rdquo; date above. For privacy questions, data requests, or grievances, reach out using the contact details below:
          </p>

          <div className="onyx-legal-well p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--onyx-text-muted)]">
                Platform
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
