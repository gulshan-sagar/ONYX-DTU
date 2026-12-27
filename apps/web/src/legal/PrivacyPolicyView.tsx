import { LegalLayout } from "./LegalLayout";
import {
  Lock,
  ShieldCheck,
  Radio,
  Server,
  Trash2,
  Database,
  Cookie,
  Users,
  CheckCircle2,
  Mail,
  Phone,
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
    { id: "overview", title: "1. Overview & Commitment", icon: ShieldCheck },
    { id: "data-collected", title: "2. Information We Collect", icon: Database },
    { id: "discord-data", title: "3. Discord OAuth2 Data Processing", icon: Radio },
    { id: "data-usage", title: "4. How We Use Information", icon: FileCheck },
    { id: "third-parties", title: "5. Third-Party Disclosures & Sharing", icon: Users },
    { id: "security-encryption", title: "6. Security & Token Encryption", icon: Lock },
    { id: "retention", title: "7. Data Retention Policy", icon: Server },
    { id: "account-deletion", title: "8. Account Deletion & Right to Erasure", icon: Trash2 },
    { id: "cookies", title: "9. Cookies & Local Storage", icon: Cookie },
    { id: "children", title: "10. Children & Minimum Age Policy", icon: AlertCircle },
    { id: "contact-dpo", title: "11. Grievance Officer & Contact", icon: Mail },
  ];

  const handleNavigate = (target: "terms" | "privacy" | "app") => {
    if (target === "terms") {
      if (onNavigateToTerms) onNavigateToTerms();
      else {
        window.location.hash = "#terms-of-service";
      }
    } else if (target === "app") {
      if (onNavigateToApp) onNavigateToApp();
      else {
        window.location.hash = "#overview";
      }
    }
  };

  return (
    <LegalLayout
      currentPage="privacy"
      title="Platform Privacy & Data Protection Policy"
      subtitle="How the ONYX DTU Esports Platform collects, encrypts, processes, and protects your personal data, Discord authentication tokens, and tournament records."
      lastUpdated="November 2026"
      version="2.4.0"
      onNavigate={handleNavigate}
      sections={sections}
    >
      <div className="space-y-12 leading-relaxed text-sm text-[var(--onyx-text-secondary)]">
        {/* Intro Callout Box */}
        <div className="p-5 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 backdrop-blur-sm">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[var(--onyx-text-primary)] uppercase tracking-wider font-mono">
                Privacy-First Campus Esports Operations
              </h4>
              <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                The ONYX Esports Directorate at Delhi Technological University is committed to protecting your privacy. We collect only what is strictly necessary to run secure tournaments, authenticate player identities through Discord, prevent smurfing, and calculate campus ratings. We never sell, monetize, or broker your personal data.
              </p>
            </div>
          </div>
        </div>

        {/* Section 1 */}
        <section id="overview" className="space-y-4 pt-2">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 01</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            1. Overview & Statutory Commitment
          </h2>
          <p>
            This Privacy Policy explains how the <strong>ONYX Esports Directorate, Delhi Technological University (DTU)</strong> (referred to as <strong>"ONYX"</strong>, <strong>"we"</strong>, <strong>"us"</strong>, or <strong>"our"</strong>) processes personal data across the ONYX web application, tournament engines, Discord integrations, and campus LAN arenas.
          </p>
          <p className="text-xs">
            We adhere to the statutory mandates of the <strong>Digital Personal Data Protection Act, 2023 (DPDP Act, India)</strong>, align with international principles established under the <strong>General Data Protection Regulation (GDPR)</strong>, and strictly fulfill the <strong>Discord Developer Terms of Service and Developer Policy</strong> for third-party OAuth2 applications.
          </p>
        </section>

        {/* Section 2 */}
        <section id="data-collected" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 02</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            2. Categories of Information We Collect
          </h2>
          <p>
            We collect personal information through direct inputs, OAuth2 third-party authenticators (Discord and Google), and platform telemetry:
          </p>

          <div className="space-y-3 text-xs">
            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-2">
              <div className="flex items-center gap-2 font-bold text-[var(--onyx-text-primary)] uppercase font-mono">
                <Database className="w-4 h-4 text-cyan-400" />
                <span>2.1 Direct Account Information</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[var(--onyx-text-secondary)]">
                <li><strong>Full Name & Display Name:</strong> Used on tournament certificates, match scorecards, and live broadcast overlays.</li>
                <li><strong>Email Address:</strong> Used for account credentials, tournament check-in notices, password recovery, and match notifications.</li>
                <li><strong>Password Hash:</strong> Cryptographically salted and hashed using modern key derivation functions (Argon2 / Bcrypt). Plain-text passwords are never visible or stored.</li>
                <li><strong>Gamer Handles:</strong> Linked in-game identifiers (Riot ID, Steam ID, Discord Tag, PSN ID, Xbox Gamertag) to verify match lobby players.</li>
                <li><strong>Collegiate Affiliation:</strong> DTU student roll number or institutional credentials (used solely to verify campus bracket eligibility).</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-2">
              <div className="flex items-center gap-2 font-bold text-[var(--onyx-text-primary)] uppercase font-mono">
                <Server className="w-4 h-4 text-purple-400" />
                <span>2.2 Tournament & Match Telemetry</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[var(--onyx-text-secondary)]">
                <li>Match results, kills, deaths, assists, round scores, and bracket placements.</li>
                <li>Elo ratings and ranking points computed for the DTU Campus Leaderboard.</li>
                <li>Match proof screenshots uploaded by players to the AI Match Analyzer (processed for score extraction and preserved for referee audit).</li>
                <li>Station booking timestamps and gaming rig usage history in the DTU LAN Arena.</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-2">
              <div className="flex items-center gap-2 font-bold text-[var(--onyx-text-primary)] uppercase font-mono">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>2.3 Technical & Security Metadata</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[var(--onyx-text-secondary)]">
                <li>IP address and browser User-Agent headers (stored temporarily in security logs to defend against brute-force attacks and DDOS).</li>
                <li>Essential session cookies for active authentication states.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Section 3 */}
        <section id="discord-data" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#5865F2] tracking-widest">
            <span>SECTION 03 · DISCORD OAUTH2 TRANSPARENCY</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight flex items-center gap-3">
            <span>3. Discord OAuth2 Data Processing</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#5865F2]/20 border border-[#5865F2]/40 text-[#5865F2] font-mono font-bold uppercase">
              Developer Verified
            </span>
          </h2>
          <p>
            When you choose <strong>"Continue with Discord"</strong> or connect your Discord account in ONYX settings, we utilize Discord's official OAuth2 API:
          </p>

          <div className="p-5 rounded-xl border border-[#5865F2]/30 bg-[#5865F2]/10 space-y-4">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#5865F2]" />
              <span>Exact Discord Data Retrieved</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1">
                <span className="font-mono font-bold text-[#5865F2]">Discord User ID (Snowflake)</span>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Permanent unique numerical ID used to correlate your Discord identity with your ONYX player profile.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1">
                <span className="font-mono font-bold text-[#5865F2]">Username & Display Name</span>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Used to populate your public competitive profile and assign match roles in campus tournament channels.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1">
                <span className="font-mono font-bold text-[#5865F2]">Avatar Hash & Image</span>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Cached avatar link from Discord CDN used as your default profile picture on live tournament brackets.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1">
                <span className="font-mono font-bold text-[#5865F2]">Verified Email</span>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Verified email associated with your Discord account used to confirm single-sign-on and dispatch match notices.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[var(--onyx-bg-surface)] border border-emerald-500/30 text-xs space-y-1.5">
              <div className="font-bold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Explicit Privacy Boundaries (What We NEVER Access)</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-[var(--onyx-text-secondary)]">
                <li>We do NOT read your private messages (DMs), group messages, or voice calls.</li>
                <li>We do NOT view your server membership list, friends list, or connected connections.</li>
                <li>We do NOT access payment credentials, Discord Nitro subscription info, or billing data.</li>
                <li>We do NOT send unsolicited direct messages or modify any Discord settings.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Section 4 */}
        <section id="data-usage" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 04</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            4. Purpose & Legal Basis for Processing
          </h2>
          <p>
            We process your personal information strictly for legitimate collegiate esports operations:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1.5">
              <span className="font-bold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Single Sign-On & Authentication
              </span>
              <p className="text-[var(--onyx-text-muted)]">
                Authenticating your identity, verifying student credentials, and safeguarding account access via Better-Auth and Discord OAuth2.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1.5">
              <span className="font-bold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Tournament Brackets & Seeding
              </span>
              <p className="text-[var(--onyx-text-muted)]">
                Generating competitive brackets, scheduling match slots, enforcing roster locks, and computing Elo leaderboards.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1.5">
              <span className="font-bold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Automated Discord Notifications
              </span>
              <p className="text-[var(--onyx-text-muted)]">
                Broadcasting match lobby credentials, check-in reminders, bracket progressions, and podium announcements via webhooks.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1.5">
              <span className="font-bold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Anti-Cheat & Fair Play Audits
              </span>
              <p className="text-[var(--onyx-text-muted)]">
                Preventing smurf accounts, multi-accounting, unauthorized ringers, and investigating referee protests.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5 */}
        <section id="third-parties" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 05</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            5. Third-Party Sharing & Data Disclosures
          </h2>
          <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-950/10 text-xs text-rose-300 font-semibold mb-3">
            Absolute Commitment: We NEVER sell, license, rent, or trade your personal data to advertisers, telemetry aggregators, or commercial data brokers.
          </div>
          <p className="text-xs">
            Personal data is disclosed only to trusted infrastructural sub-processors strictly necessary to deliver platform features:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-[var(--onyx-text-secondary)]">
            <li>
              <strong>Discord Inc. (OAuth2 & Webhooks):</strong> Token verification and automated event announcement delivery adhering to Discord Developer Guidelines.
            </li>
            <li>
              <strong>Google LLC (Google Sign-In):</strong> Identity verification when users authenticate via Google.
            </li>
            <li>
              <strong>Transactional Email Relays (Gmail SMTP / Resend):</strong> Dispatching security notices, password reset links, and critical tournament check-ins.
            </li>
            <li>
              <strong>Institutional Compliance:</strong> In the rare event of severe cheating, harassment, or physical hardware destruction at the DTU Gaming Arena, relevant logs may be escalated to the DTU Proctorial Board or Sports Directorate.
            </li>
          </ul>
        </section>

        {/* Section 6 */}
        <section id="security-encryption" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 06</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            6. Security, Storage & Token Encryption
          </h2>
          <p className="text-xs">
            We implement defense-in-depth security standards to protect player data from unauthorized access, interception, or tampering:
          </p>
          <div className="space-y-2.5 text-xs">
            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1">
              <span className="font-bold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                OAuth Token Encryption at Rest
              </span>
              <p className="text-[var(--onyx-text-muted)]">
                Third-party OAuth2 access tokens and refresh tokens from Discord are encrypted at rest using server-side keys (<code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-primary)] font-mono">encryptOAuthTokens: true</code>) before storage in PostgreSQL.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1">
              <span className="font-bold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                Transport Layer Security (TLS 1.3 / HTTPS)
              </span>
              <p className="text-[var(--onyx-text-muted)]">
                All network communication between your browser, the ONYX API, and external Discord endpoints is encrypted via TLS 1.3 with strict HSTS headers.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1">
              <span className="font-bold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                Strict Cookie Architecture
              </span>
              <p className="text-[var(--onyx-text-muted)]">
                Authentication session tokens are stored in <code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-primary)] font-mono">HttpOnly</code>, <code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-primary)] font-mono">Secure</code>, and <code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-primary)] font-mono">SameSite</code> cookies, shielding them against malicious scripts and cross-site scripting (XSS) vectors.
              </p>
            </div>
          </div>
        </section>

        {/* Section 7 */}
        <section id="retention" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 07</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            7. Data Retention & Archival Policy
          </h2>
          <div className="space-y-2 text-xs">
            <p>
              <strong>7.1 Active Player Accounts:</strong> Account data and gaming tags are retained as long as your account remains active or until you request account deletion.
            </p>
            <p>
              <strong>7.2 Competitive Tournament Records:</strong> Historical tournament brackets, team rosters, and match scores are preserved in an archived sports database to maintain tournament integrity, historical champion recognition, and campus esports records.
            </p>
            <p>
              <strong>7.3 Security Audit Logs:</strong> Server access and authentication logs are automatically rotated and purged after 90 days.
            </p>
          </div>
        </section>

        {/* Section 8 */}
        <section id="account-deletion" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-rose-400 tracking-widest">
            <span>SECTION 08 · RIGHT TO ERASURE & ACCOUNT DELETION</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight flex items-center gap-3">
            <span>8. Account Deletion & Right to Erasure</span>
            <Trash2 className="w-5 h-5 text-rose-500" />
          </h2>
          <p>
            In full compliance with <strong>Section 12 of the DPDP Act 2023 (Right to Correction and Erasure)</strong>, <strong>GDPR Article 17 (Right to Erasure)</strong>, and <strong>Discord Developer Policies</strong>, every registered user has the right to permanently delete their account and personal data.
          </p>

          <div className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-5">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)]">How to Exercise Your Deletion Rights:</h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-4 rounded-xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-2">
                <div className="font-mono font-bold text-[#FF263F] uppercase text-[11px]">
                  Step A: In-App Self-Service
                </div>
                <p className="text-[11px] text-[var(--onyx-text-muted)] leading-relaxed">
                  Log into ONYX, open <strong>Settings → Governance & Account</strong>, and click <strong>"Request Account Deletion"</strong>.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-2">
                <div className="font-mono font-bold text-[#5865F2] uppercase text-[11px]">
                  Step B: Unlink Discord
                </div>
                <p className="text-[11px] text-[var(--onyx-text-muted)] leading-relaxed">
                  In your Discord desktop/mobile app: go to <strong>Settings → Authorized Apps → ONYX DTU → Deauthorize</strong>.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-2">
                <div className="font-mono font-bold text-emerald-400 uppercase text-[11px]">
                  Step C: Written Request
                </div>
                <p className="text-[11px] text-[var(--onyx-text-muted)] leading-relaxed">
                  Email <code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-primary)] font-mono">onyxplatforms.gg@gmail.com</code> with subject <strong className="text-[var(--onyx-text-primary)]">"Account Deletion Request"</strong>.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/20 space-y-2 text-xs">
              <span className="font-bold text-rose-300 uppercase font-mono text-[11px]">
                What Happens When You Delete Your Account:
              </span>
              <ul className="list-disc pl-5 space-y-1 text-[var(--onyx-text-secondary)]">
                <li>Your profile details (full name, email, avatar, bio, gaming IDs) are permanently wiped from the active database within <strong>48 hours</strong>.</li>
                <li>All linked Discord OAuth2 tokens, refresh tokens, and authentication cookies are irrevocably destroyed.</li>
                <li>Your active tournament entries and team memberships are withdrawn.</li>
                <li>To prevent breaking historical tournament brackets for past teammates and competitors, past match scores are <strong>pseudonymized</strong> (displaying <em>[Deleted Competitor]</em> with all personal metadata scrubbed).</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Section 9 */}
        <section id="cookies" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 09</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            9. Cookies & Browser Local Storage
          </h2>
          <p className="text-xs">
            ONYX uses only <strong>strictly necessary</strong> cookies and local storage tokens to deliver functional platform capabilities:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1">
              <span className="font-bold text-[var(--onyx-text-primary)] font-mono">better-auth.session_token</span>
              <p className="text-[11px] text-[var(--onyx-text-muted)]">
                HttpOnly, Secure cookie verifying your authenticated session state across requests.
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1">
              <span className="font-bold text-[var(--onyx-text-primary)] font-mono">onyx_theme & onyx_sidebar_hidden</span>
              <p className="text-[11px] text-[var(--onyx-text-muted)]">
                Local storage items caching your interface preferences (Spatial Dark / Minimal Light, sidebar collapse).
              </p>
            </div>
          </div>
          <p className="text-xs text-[var(--onyx-text-muted)]">
            We do not load third-party marketing cookies, cross-site trackers, or commercial advertising beacons.
          </p>
        </section>

        {/* Section 10 */}
        <section id="children" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 10</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            10. Children's Privacy & Minimum Age Policy
          </h2>
          <p className="text-xs">
            The ONYX Platform is intended strictly for collegiate students and esports competitors aged <strong>13 years and older</strong>. We do not knowingly collect personal data from children under 13. If you believe a minor under 13 has created an account without parental consent, please contact our Directorate immediately at <code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-primary)] font-mono">onyxplatforms.gg@gmail.com</code> and we will promptly purge the account data.
          </p>
        </section>

        {/* Section 11 */}
        <section id="contact-dpo" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 11</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            11. Data Protection Officer & Directorate Contacts
          </h2>
          <p className="text-xs">
            For questions regarding this Privacy Policy, data subject access requests, Discord unlinking assistance, or grievance redressal under the DPDP Act 2023, reach out directly to our Directorate:
          </p>

          <div className="p-5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <span className="text-[var(--onyx-text-muted)] font-mono text-[10px] uppercase">
                  DATA PROTECTION OFFICER
                </span>
                <p className="font-semibold text-[var(--onyx-text-primary)]">Gulshan Sagar</p>
                <p className="text-[var(--onyx-text-secondary)]">Lead Organizer & Data Governance Officer</p>
                <p className="text-[var(--onyx-text-secondary)]">ONYX Esports Directorate, Delhi Technological University</p>
              </div>

              <div className="space-y-1.5">
                <span className="text-[var(--onyx-text-muted)] font-mono text-[10px] uppercase">
                  DIRECT CONTACT CHANNELS
                </span>
                <p className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#FF263F]" />
                  <a href="mailto:onyxplatforms.gg@gmail.com" className="text-[var(--onyx-text-primary)] hover:text-[#FF263F] hover:underline">
                    onyxplatforms.gg@gmail.com
                  </a>
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <a
                    href="https://wa.me/919319697392"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--onyx-text-primary)] hover:text-[#FF263F] hover:underline font-mono"
                  >
                    +91 93196 97392 (WhatsApp Only)
                  </a>
                </p>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Shahbad Daulatpur, Bawana Road, Delhi - 110042, India
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </LegalLayout>
  );
}
