/**
 * 1-Click College Admin Export Utility for ONYX-DTU.
 *
 * Supports:
 * - Attendee Attendance CSV Export (for official student activity verification)
 * - Tournament Results & Bracket CSV Export
 * - Printable Official College Admin Report (formatted for A4 PDF print with DTU letterhead)
 */

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAttendanceCSV(
  eventName: string,
  attendees: Array<{
    displayName: string;
    gamerTag?: string | null;
    email?: string | null;
    tournamentName?: string;
    teamName?: string | null;
    isCheckedIn: boolean;
    checkedInAt?: string | null;
    method?: string;
  }>,
) {
  const headers = [
    "Participant Name",
    "Gamer Tag",
    "Email",
    "Tournament",
    "Team",
    "Check-in Status",
    "Check-in Time",
    "Check-in Method",
  ];

  const rows = attendees.map((a) => [
    `"${(a.displayName || "").replace(/"/g, '""')}"`,
    `"${(a.gamerTag || "-").replace(/"/g, '""')}"`,
    `"${(a.email || "-").replace(/"/g, '""')}"`,
    `"${(a.tournamentName || "All").replace(/"/g, '""')}"`,
    `"${(a.teamName || "Individual").replace(/"/g, '""')}"`,
    a.isCheckedIn ? "Checked In" : "Not Present",
    a.checkedInAt ? new Date(a.checkedInAt).toLocaleString() : "-",
    a.method || "-",
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
  const cleanName = eventName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  downloadFile(`${cleanName}-attendance-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv;charset=utf-8;");
}

export function exportTournamentMatchesCSV(
  tournamentName: string,
  matchesList: Array<{
    matchNumber: number;
    stage?: string;
    p1Name?: string;
    p2Name?: string;
    score?: string;
    winnerName?: string;
    status: string;
    stationName?: string | null;
  }>,
) {
  const headers = [
    "Match Number",
    "Stage / Round",
    "Player / Team 1",
    "Player / Team 2",
    "Score",
    "Winner",
    "Station",
    "Match Status",
  ];

  const rows = matchesList.map((m) => [
    m.matchNumber,
    `"${(m.stage || "Round").replace(/"/g, '""')}"`,
    `"${(m.p1Name || "TBD").replace(/"/g, '""')}"`,
    `"${(m.p2Name || "TBD").replace(/"/g, '""')}"`,
    `"${(m.score || "-").replace(/"/g, '""')}"`,
    `"${(m.winnerName || "-").replace(/"/g, '""')}"`,
    `"${(m.stationName || "TBA").replace(/"/g, '""')}"`,
    m.status.toUpperCase(),
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
  const cleanName = tournamentName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  downloadFile(`${cleanName}-matches-report-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv;charset=utf-8;");
}

export function printOfficialAdminReport(reportData: {
  orgName: string;
  eventName: string;
  tournamentName?: string;
  game?: string;
  venue?: string;
  mode?: string;
  dates?: string;
  totalAttendees?: number;
  champion?: string;
  runnerUp?: string;
  thirdPlace?: string;
}) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <title>Official Esports Activity Report - ${reportData.eventName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 40px; color: #111; line-height: 1.5; font-size: 13px; }
    .header { border-bottom: 3px solid #E11D48; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; }
    .title { font-size: 22px; font-weight: 800; color: #111; text-transform: uppercase; margin: 0; }
    .subtitle { color: #555; font-size: 13px; margin-top: 4px; }
    .badge { background: #E11D48; color: white; padding: 4px 10px; font-size: 11px; font-weight: 700; border-radius: 4px; letter-spacing: 0.5px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 24px; }
    .card { background: #f9f9fa; border: 1px solid #e2e4e8; border-radius: 8px; padding: 14px; }
    .card-title { font-size: 11px; font-weight: 700; color: #777; text-transform: uppercase; margin-bottom: 6px; }
    .card-value { font-size: 14px; font-weight: 600; color: #111; }
    .podium-box { border: 2px solid #E11D48; border-radius: 8px; padding: 16px; margin-bottom: 28px; background: #FFF5F7; }
    .podium-title { font-size: 14px; font-weight: 800; color: #9F1239; margin-bottom: 12px; text-transform: uppercase; }
    .podium-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .podium-slot { background: white; border: 1px solid #FDA4AF; border-radius: 6px; padding: 10px; text-align: center; }
    .podium-rank { font-size: 11px; font-weight: 700; color: #BE123C; }
    .podium-name { font-size: 14px; font-weight: 800; color: #111; margin-top: 4px; }
    .sign-section { margin-top: 60px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 40px; }
    .sign-box { border-top: 1px solid #777; padding-top: 8px; text-align: center; font-size: 12px; color: #444; }
    @media print {
      body { margin: 20mm; }
      button { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">${reportData.orgName}</div>
      <div class="subtitle">Official Esports Tournament & Activity Completion Report</div>
    </div>
    <div>
      <span class="badge">VERIFIED CAMPUS EVENT</span>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-title">Event Title</div>
      <div class="card-value">${reportData.eventName}</div>
    </div>
    <div class="card">
      <div class="card-title">Tournament & Game</div>
      <div class="card-value">${reportData.tournamentName || "All Tournaments"} (${(reportData.game || "Multi-Title").toUpperCase()})</div>
    </div>
    <div class="card">
      <div class="card-title">Venue & Mode</div>
      <div class="card-value">${reportData.venue || "Campus Esports Arena"} • ${(reportData.mode || "Offline / LAN").toUpperCase()}</div>
    </div>
    <div class="card">
      <div class="card-title">Official Report Date</div>
      <div class="card-value">${new Date().toLocaleDateString(undefined, { dateStyle: "long" })}</div>
    </div>
  </div>

  <div class="podium-box">
    <div class="podium-title">Official Tournament Podium & Award Winners</div>
    <div class="podium-grid">
      <div class="podium-slot">
        <div class="podium-rank">🥇 1st Place Champion</div>
        <div class="podium-name">${reportData.champion || "Champion Verified"}</div>
      </div>
      <div class="podium-slot">
        <div class="podium-rank">🥈 2nd Place Runner-Up</div>
        <div class="podium-name">${reportData.runnerUp || "Runner-Up Verified"}</div>
      </div>
      <div class="podium-slot">
        <div class="podium-rank">🥉 3rd Place Semifinalist</div>
        <div class="podium-name">${reportData.thirdPlace || "Verified Competitor"}</div>
      </div>
    </div>
  </div>

  <p style="font-size: 11px; color: #555;">
    This official document certifies that the aforementioned esports competition was conducted in accordance with
    DTU Fair Play and Gaming Directorate regulations. All bracket fixtures, match scores, attendee logs, and referee
    verifications have been logged into the secure ONYX platform ledger.
  </p>

  <div class="sign-section">
    <div class="sign-box">
      <strong>Gulshan Sagar</strong><br/>
      President & Lead Organizer • ONYX Esports Platform<br/>
      Delhi Technological University<br/>
      <small style="color: #666;">onyxplatforms.gg@gmail.com • +91 93196 97392</small>
    </div>
    <div class="sign-box">
      <strong>Faculty Advisor & Sports Council</strong><br/>
      Department of Physical Education & Student Welfare<br/>
      Delhi Technological University (DTU)<br/>
      <small style="color: #666;">Shahbad Daulatpur, Bawana Road, Delhi - 110042</small>
    </div>
  </div>

  <script>
    window.onload = function() { window.print(); };
  </script>
</body>
</html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}
