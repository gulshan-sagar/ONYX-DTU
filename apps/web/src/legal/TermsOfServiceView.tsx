import { LegalLayout } from "./LegalLayout";
import {
  ShieldCheck,
  Scale,
  Users,
  Radio,
  Trophy,
  AlertTriangle,
  Gamepad2,
  Trash2,
  HelpCircle,
  FileText,
  CheckCircle2,
  Mail,
  Phone,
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
    { id: "accounts", title: "2. Player Accounts & Credentials", icon: Users },
    { id: "discord-auth", title: "3. Discord Authentication & Bot Services", icon: Radio },
    { id: "registrations", title: "4. Tournament Registrations & Rosters", icon: Trophy },
    { id: "fair-play", title: "5. Fair Play, Anti-Cheat & Conduct", icon: ShieldCheck },
    { id: "lan-stations", title: "6. LAN Arena & Gaming Stations", icon: Gamepad2 },
    { id: "disputes", title: "7. Referee Authority & Disputes", icon: AlertTriangle },
    { id: "account-deletion", title: "8. Account Deletion & Termination", icon: Trash2 },
    { id: "intellectual-property", title: "9. IP & Game Trademarks", icon: FileText },
    { id: "liability", title: "10. Disclaimers & Limitation of Liability", icon: HelpCircle },
    { id: "governing-law", title: "11. Governing Law & Directorate Contacts", icon: Mail },
  ];

  const handleNavigate = (target: "terms" | "privacy" | "app") => {
    if (target === "privacy") {
      if (onNavigateToPrivacy) onNavigateToPrivacy();
      else {
        window.location.hash = "#privacy-policy";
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
      currentPage="terms"
      title="Terms of Service & Tournament Agreement"
      subtitle="These Terms of Service govern your access to and use of the ONYX DTU Esports Operations Platform, Discord authentication, campus LAN facilities, and competitive tournament registrations."
      lastUpdated="November 2026"
      version="2.4.0"
      onNavigate={handleNavigate}
      sections={sections}
    >
      <div className="space-y-12 leading-relaxed text-sm text-[var(--onyx-text-secondary)]">
        {/* Intro Highlight Box */}
        <div className="p-5 rounded-2xl border border-[#FF263F]/30 bg-[#FF263F]/5 backdrop-blur-sm">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#FF263F] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[var(--onyx-text-primary)] uppercase tracking-wider font-mono">
                Official DTU Esports Directorate Charter
              </h4>
              <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
                By creating an account, authenticating via Discord OAuth2, entering tournament brackets, or booking gaming stations at Delhi Technological University (DTU), you enter into a legally binding agreement with the ONYX Esports Directorate. If you do not agree to these terms, do not access or use the platform.
              </p>
            </div>
          </div>
        </div>

        {/* Section 1 */}
        <section id="acceptance" className="space-y-4 pt-2">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 01</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            1. Acceptance of Terms & Eligibility
          </h2>
          <p>
            The ONYX Platform (referred to as <strong>"ONYX"</strong>, <strong>"we"</strong>, <strong>"us"</strong>, or the <strong>"Platform"</strong>) is the official collegiate esports operations and tournament management suite developed for and operated by the <strong>Esports Directorate of Delhi Technological University (DTU)</strong>, Shahbad Daulatpur, Bawana Road, Delhi, India.
          </p>
          <div className="space-y-2">
            <h3 className="text-base font-bold text-[var(--onyx-text-primary)]">1.1 Eligibility Criteria</h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-[var(--onyx-text-secondary)]">
              <li>
                <strong>Minimum Age:</strong> You must be at least 13 years old (or the legal age of digital consent in your jurisdiction) to register an account or link Discord authentication.
              </li>
              <li>
                <strong>Campus & Collegiate Standing:</strong> Participation in DTU-exclusive events requires verified collegiate status (valid DTU student roll number or institutional email). Open invitational brackets may accept guest collegiate competitors subject to specific tournament bylaws.
              </li>
              <li>
                <strong>Sanction Status:</strong> Any individual currently banned or under disciplinary suspension by DTU Administration, the ONYX Directorate, publisher anti-cheat systems (e.g. Riot Vanguard, Valve VAC), or professional esports governing bodies is strictly disqualified from competing.
              </li>
            </ul>
          </div>
        </section>

        {/* Section 2 */}
        <section id="accounts" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 02</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            2. Player Accounts, Identities & Credentials
          </h2>
          <p>
            To register for tournaments, book LAN gaming stations, track Elo, and access competitive stats, you must maintain an active ONYX player account.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-4">
            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-2">
              <div className="text-xs font-bold text-[var(--onyx-text-primary)] uppercase font-mono flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Single Account Rule</span>
              </div>
              <p className="text-xs text-[var(--onyx-text-muted)] leading-relaxed">
                Each competitor is strictly permitted <strong>one</strong> ONYX account. Registering duplicate or "smurf" accounts to bypass brackets or elo brackets results in immediate disqualification and a 1-year collegiate ban.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-2">
              <div className="text-xs font-bold text-[var(--onyx-text-primary)] uppercase font-mono flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Gamer Tags & Handles</span>
              </div>
              <p className="text-xs text-[var(--onyx-text-muted)] leading-relaxed">
                Your display name and linked gaming handles (Riot ID, Steam ID, Discord Tag, PSN ID, Xbox Gamertag) must remain respectful, non-offensive, and free of hate speech, vulgarity, or impersonation.
              </p>
            </div>
          </div>
          <p className="text-xs">
            You are exclusively responsible for safeguarding your login credentials (passwords, email access, session cookies). You agree to immediately notify the Directorate of any suspected unauthorized access via <code className="px-1.5 py-0.5 rounded bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-primary)] font-mono">onyxplatforms.gg@gmail.com</code>.
          </p>
        </section>

        {/* Section 3 */}
        <section id="discord-auth" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#5865F2] tracking-widest">
            <span>SECTION 03 · DISCORD OAUTH2 & BOT POLICIES</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight flex items-center gap-3">
            <span>3. Discord Authentication & Automation Services</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#5865F2]/20 border border-[#5865F2]/40 text-[#5865F2] font-mono font-bold uppercase">
              Discord Verified
            </span>
          </h2>
          <p>
            ONYX integrates with Discord APIs via official OAuth2 protocols and webhook event dispatchers to provide single-sign-on (SSO), verify gaming identities, and dispatch automated tournament announcements.
          </p>

          <div className="p-5 rounded-xl border border-[#5865F2]/30 bg-[#5865F2]/10 space-y-3">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#5865F2]" />
              <span>OAuth2 Scopes Requested & Permitted Use</span>
            </h3>
            <p className="text-xs text-[var(--onyx-text-secondary)]">
              When authenticating with Discord, ONYX requests only the minimum necessary OAuth2 scopes:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1">
                <span className="font-mono font-bold text-[#5865F2]">1. identify</span>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Accesses your unique Discord Snowflake ID, Discord username, display nickname, and avatar hash to build your competitive player card and verify you on campus voice/text channels.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1">
                <span className="font-mono font-bold text-[#5865F2]">2. email</span>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Accesses your Discord-verified email address solely to match existing accounts, prevent duplicate registrations, and send critical tournament match schedules.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-bold text-[var(--onyx-text-primary)]">3.2 What ONYX Never Accesses</h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-[var(--onyx-text-secondary)]">
              <li>We <strong>NEVER</strong> request or store your Discord account password.</li>
              <li>We <strong>NEVER</strong> access your private direct messages (DMs), group messages, or voice audio streams.</li>
              <li>We <strong>NEVER</strong> modify your Discord profile, join unauthorized guilds on your behalf, or charge payment methods linked to Discord Nitro.</li>
              <li>OAuth2 access tokens and refresh tokens are securely encrypted in our database using industry-grade cryptography (<code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-primary)] font-mono">encryptOAuthTokens: true</code>).</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-bold text-[var(--onyx-text-primary)]">3.3 Discord Webhooks & Bot Match Alerts</h3>
            <p className="text-xs">
              Tournament organizers configure Discord Webhooks to automatically push match lobby codes, bracket seedings, check-in alerts, and podium results into dedicated campus Discord servers. You agree not to abuse, spam, reverse-engineer, or tamper with ONYX webhook payloads.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-bold text-[var(--onyx-text-primary)]">3.4 Revoking Discord Authorization</h3>
            <p className="text-xs">
              You retain total control over your Discord connection. You may revoke ONYX's access at any moment through your Discord client: navigate to <strong>User Settings → Authorized Apps → ONYX DTU → Deauthorize</strong>.
            </p>
          </div>
        </section>

        {/* Section 4 */}
        <section id="registrations" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 04</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            4. Tournament Registrations, Rosters & Check-ins
          </h2>
          <p>
            ONYX provides automated bracket generation (Single Elimination, Double Elimination, Swiss System, Round Robin) for official collegiate titles including Valorant, Counter-Strike 2, BGMI, EA Sports FC / FIFA, Rocket League, and fighting games.
          </p>
          <div className="space-y-3 text-xs">
            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1">
              <span className="font-bold text-[var(--onyx-text-primary)]">4.1 Team Captain Responsibilities:</span>
              <p className="text-[var(--onyx-text-muted)]">
                The designated team captain is legally responsible for verifying that every team member satisfies eligibility rules, linking accurate in-game IDs, and submitting roster changes prior to the <strong>Roster Lock Deadline</strong>.
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1">
              <span className="font-bold text-[var(--onyx-text-primary)]">4.2 Check-in Deadlines & No-Shows:</span>
              <p className="text-[var(--onyx-text-muted)]">
                Teams and solo free agents must complete digital check-in on the ONYX platform 15 to 45 minutes prior to scheduled match time (per event guidelines). Failure to check in by the countdown deadline results in an automatic match forfeit (loss) and potential bracket restructuring.
              </p>
            </div>
            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-1">
              <span className="font-bold text-[var(--onyx-text-primary)]">4.3 Substitute Players (Ringers):</span>
              <p className="text-[var(--onyx-text-muted)]">
                Substitutes must be pre-registered on the official team roster before tournament bracket generation. Utilizing unregistered "ringers" or external players during a live match results in instantaneous team disqualification and forfeit of all podium rewards.
              </p>
            </div>
          </div>
        </section>

        {/* Section 5 */}
        <section id="fair-play" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 05</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            5. Competitive Integrity, Fair Play & Anti-Cheat
          </h2>
          <p>
            The ONYX Directorate maintains a zero-tolerance policy regarding conduct that impairs the integrity or spirit of competition.
          </p>
          <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-950/20 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-400 uppercase font-mono">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <span>Strictly Prohibited Infractions</span>
            </div>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-[var(--onyx-text-secondary)]">
              <li><strong>Cheat Software & Hardware:</strong> Use of aimbots, wallhacks, triggerbots, ESP, recoil scripts, unauthorized macros, or third-party memory hooks.</li>
              <li><strong>Exploiting & Glitching:</strong> Intentionally reproducing game bugs, map glitches, or unintended physics to gain an illicit competitive advantage.</li>
              <li><strong>Smurfing & Account Sharing:</strong> Playing under another student's account or allowing an unregistered higher-ranked player to compete on your behalf.</li>
              <li><strong>Match Fixing & Bribery:</strong> Intentionally throwing matches, colluding with opposing teams to manipulate bracket seedings, or betting on tournament outcomes.</li>
              <li><strong>Toxicity & Harassment:</strong> Hate speech, racial/gender/caste slurs, personal threats, doxxing, or unsportsmanlike conduct in chat, Discord, or LAN stages.</li>
              <li><strong>Stream Sniping & Ghosting:</strong> Watching official broadcast streams or receiving outside information regarding opponent positions during active rounds.</li>
            </ul>
          </div>
        </section>

        {/* Section 6 */}
        <section id="lan-stations" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 06</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            6. DTU Gaming Arena & LAN Station Guidelines
          </h2>
          <p>
            When utilizing on-campus gaming stations, esports labs, or LAN arena setups at Delhi Technological University:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-[var(--onyx-text-secondary)]">
            <li>
              <strong>Hardware Respect:</strong> You must treat all DTU gaming rigs, high-refresh displays, mechanical keyboards, gaming mice, and audio gear with utmost care. Intentional physical damage ("rage quitting" or striking equipment) incurs immediate replacement liability and institutional disciplinary action.
            </li>
            <li>
              <strong>Peripherals Policy:</strong> Players may connect personal mice, keyboards, and headsets only after inspection and approval by the station referee. Installing unverified USB drives or executables on arena rigs is strictly forbidden.
            </li>
            <li>
              <strong>Booking Fairness:</strong> Gaming station reservations made via the ONYX Station Booking module are limited to official practice blocks and scheduled tournament matches. Unattended stations may be released after a 10-minute grace period.
            </li>
          </ul>
        </section>

        {/* Section 7 */}
        <section id="disputes" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 07</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            7. Referee Authority, Match Verification & Disputes
          </h2>
          <p>
            ONYX tournament referees and tournament directors oversee every official match.
          </p>
          <div className="space-y-2 text-xs">
            <p>
              <strong>7.1 AI Match Analyzer & Proof of Victory:</strong> Players must upload unmodified end-of-game victory screenshots or match result screens. The ONYX AI Match Analyzer processes screenshots to extract kill-death ratios, scores, and match duration. Submitting forged, cropped, or doctored screenshots results in forfeiture.
            </p>
            <p>
              <strong>7.2 Dispute Time Limit:</strong> Match outcome disputes must be lodged within <strong>15 minutes</strong> of round conclusion by submitting a formal protest to the designated match referee or via the official ONYX Discord helpdesk channel.
            </p>
            <p>
              <strong>7.3 Finality of Decisions:</strong> Rulings delivered by the Chief Tournament Referee or ONYX Lead Directorate (Gulshan Sagar) are definitive, final, and non-appealable once recorded into the tournament bracket database.
            </p>
          </div>
        </section>

        {/* Section 8 */}
        <section id="account-deletion" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-rose-400 tracking-widest">
            <span>SECTION 08 · COMPLIANCE & ERASURE</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight flex items-center gap-3">
            <span>8. Account Deletion & Termination of Service</span>
            <Trash2 className="w-5 h-5 text-rose-500" />
          </h2>
          <p>
            We respect your digital autonomy and comply fully with the <strong>Digital Personal Data Protection Act 2023 (DPDP Act, India)</strong>, <strong>GDPR Right to Erasure</strong>, and <strong>Discord Developer Data Deletion Policies</strong>.
          </p>

          <div className="p-5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-4">
            <h3 className="text-sm font-bold text-[var(--onyx-text-primary)]">8.1 How to Delete Your Account</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1.5">
                <span className="font-mono font-bold text-[#FF263F]">Method 1: In-App Settings</span>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Navigate to <strong>Settings → Governance & Account → Request Account Deletion</strong> to initiate instant account deactivation.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1.5">
                <span className="font-mono font-bold text-[#5865F2]">Method 2: Unlink Discord</span>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Deauthorize ONYX in Discord client (<strong>Settings → Authorized Apps → ONYX → Deauthorize</strong>) to revoke tokens immediately.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] space-y-1.5">
                <span className="font-mono font-bold text-emerald-400">Method 3: Direct Email</span>
                <p className="text-[11px] text-[var(--onyx-text-muted)]">
                  Send an email from your registered address to <code className="px-1 py-0.5 rounded bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-primary)] font-mono">onyxplatforms.gg@gmail.com</code> with subject "Account Deletion".
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs pt-2">
              <h4 className="font-bold text-[var(--onyx-text-primary)]">8.2 Deletion Timelines & Effects:</h4>
              <ul className="list-disc pl-5 space-y-1 text-[var(--onyx-text-secondary)]">
                <li>Your personal identifiers (full name, email, password hashes, gaming tags, bio, avatar) and OAuth2 tokens are permanently deleted from active databases within <strong>48 hours</strong>.</li>
                <li>All active login sessions and authentication cookies are immediately invalidated.</li>
                <li><strong>Historical Tournament Integrity:</strong> To preserve the integrity of historical brackets and match outcomes for remaining competitors, past match scores are pseudonymized (displaying <em>[Withdrawn Player]</em> or historical gamer tag without personal contact metadata).</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Section 9 */}
        <section id="intellectual-property" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 09</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            9. Intellectual Property & Game Publisher Disclaimers
          </h2>
          <p className="text-xs">
            ONYX DTU is an independent collegiate platform. All rights, title, and interest in the ONYX platform codebase, branding, spatial UI design system, live broadcast overlay templates, and tournament software are owned by the ONYX development team and Delhi Technological University.
          </p>
          <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] text-xs text-[var(--onyx-text-muted)] space-y-2">
            <p className="font-bold text-[var(--onyx-text-primary)] font-mono uppercase text-[11px]">
              Third-Party Game Trademarks & Non-Affiliation
            </p>
            <p>
              All game titles, trademarks, logos, character assets, and publisher IP referenced on ONYX—including but not limited to <em>Valorant</em> (© Riot Games, Inc.), <em>Counter-Strike 2</em> (© Valve Corporation), <em>Battlegrounds Mobile India / BGMI</em> (© KRAFTON, Inc.), <em>EA Sports FC / FIFA</em> (© Electronic Arts Inc.), <em>Rocket League</em> (© Psyonix LLC), and <em>Discord</em> (© Discord Inc.)—are the exclusive intellectual property of their respective copyright holders.
            </p>
            <p>
              ONYX DTU is not endorsed by, directly affiliated with, maintained, or sponsored by any publisher. Tournaments operate under standard community tournament guidelines provided by each publisher.
            </p>
          </div>
        </section>

        {/* Section 10 */}
        <section id="liability" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 10</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            10. Disclaimers & Limitation of Liability
          </h2>
          <p className="text-xs">
            THE ONYX PLATFORM, MATCH SERVICES, AND CAMPUS ARENA AMENITIES ARE PROVIDED ON AN <strong>"AS IS"</strong> AND <strong>"AS AVAILABLE"</strong> BASIS WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED.
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs text-[var(--onyx-text-secondary)]">
            <li>We do not guarantee uninterrupted or error-free platform uptime during server migrations, campus LAN maintenance, or ISP outages.</li>
            <li>In no event shall ONYX, the DTU Esports Directorate, student organizers, or Delhi Technological University be liable for indirect, incidental, punitive, or consequential damages resulting from lost match progress, game client crashes, server disconnects, or hardware faults.</li>
            <li>Prize pools, certificates, and trophy distributions are contingent upon compliance with collegiate financial bylaws and event sponsor disbursements.</li>
          </ul>
        </section>

        {/* Section 11 */}
        <section id="governing-law" className="space-y-4 pt-2 border-t border-[var(--onyx-border)]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-[#FF263F] tracking-widest">
            <span>SECTION 11</span>
          </div>
          <h2 className="text-2xl font-black text-[var(--onyx-text-primary)] tracking-tight">
            11. Governing Law, Modifications & Directorate Contacts
          </h2>
          <p className="text-xs">
            These Terms of Service are governed by and construed in accordance with the <strong>Laws of India</strong>. Any dispute arising out of or relating to these terms shall be subject to the exclusive jurisdiction of the competent courts in <strong>New Delhi, India</strong>.
          </p>
          <p className="text-xs">
            We reserve the right to revise these Terms periodically. Notice of significant amendments will be broadcast via our platform announcement banner and official Discord server. Continued use constitutes acceptance of revised terms.
          </p>

          <div className="p-5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-glass-surface)] space-y-3">
            <h3 className="text-xs font-bold text-[var(--onyx-text-primary)] uppercase font-mono tracking-wider">
              Official Directorate Contact & Legal Inquiries
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <span className="text-[var(--onyx-text-muted)] font-mono text-[10px] uppercase">
                  DIRECTORATE LEAD
                </span>
                <p className="font-semibold text-[var(--onyx-text-primary)]">Gulshan Sagar</p>
                <p className="text-[var(--onyx-text-secondary)]">President & Lead Tournament Organizer</p>
                <p className="text-[var(--onyx-text-secondary)]">DTU Esports Directorate, Delhi Technological University</p>
              </div>

              <div className="space-y-1.5">
                <span className="text-[var(--onyx-text-muted)] font-mono text-[10px] uppercase">
                  COMMUNICATION CHANNELS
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
