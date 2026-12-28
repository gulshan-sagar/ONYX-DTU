/**
 * ONYX DTU Esports - Gemma 4 AI Multimodal Vision & Match Analytics Engine
 * Powers match screenshot analysis, automated Elo rating calculation,
 * dispute management, and the interactive DTU Platform Q&A Assistant.
 */

export interface MatchAnalysisResult {
  game: string;
  gameTitle: string;
  winnerName: string;
  opponentName: string;
  playerScore: number;
  opponentScore: number;
  isWinner: boolean;
  duration: string;
  characterOrTeam: string;
  statsDetail: string;
  skillsPerformed: string[];
  confidence: number;
  deltaRating: number;
  newRating: number;
  verdictExplanation: string;
  rawModelUsed: string;
}

export interface DisputedMatchRecord {
  id: string;
  timestamp: string;
  playerUsername: string;
  opponentUsername: string;
  gameTitle: string;
  game: string;
  initialWinner: string;
  initialScore: string;
  playerReportReason: string;
  status: "PENDING_ADMIN_REVIEW" | "RESOLVED" | "REJECTED";
  resolvedWinner?: string;
  resolvedScore?: string;
  resolvedByAdmin?: string;
  resolvedTimestamp?: string;
  imagePreview?: string;
  initialData: MatchAnalysisResult;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  content: string;
  timestamp: string;
}

export const API_URL =
  (import.meta as any).env?.VITE_API_URL || "http://localhost:8787";

export const GEMMA_MODEL =
  (import.meta as any).env?.VITE_GEMMA_MODEL || "Auto Fallback · Gemini 3 / Gemma 4";

const MAX_CLIENT_UPLOAD_BYTES = 4.2 * 1024 * 1024;
const MAX_CLIENT_IMAGE_DIM = 1600;

function sanitizePolicyReply(text: string): string {
  if (!text) return text;
  if (/academic\s*block\s*\d*/i.test(text)) {
    return "Please refer to the tournament/event description to know the physical venue of that particular event.";
  }
  if (/gulshan\s*sagar|93196\s*97392|onyxplatforms\.gg@gmail\.com/i.test(text)) {
    return "For privacy reasons, I don't share personal names or direct contact details. Please use the in-app Help & Contact section for official support.";
  }
  return text;
}

async function ensureImageWithinLimit(
  base64Data: string,
  mimeType: string,
): Promise<{ base64Data: string; mimeType: string }> {
  const approxBytes = Math.floor((base64Data.length * 3) / 4);
  if (approxBytes <= MAX_CLIENT_UPLOAD_BYTES || typeof document === "undefined") {
    return { base64Data, mimeType };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_CLIENT_IMAGE_DIM / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ base64Data, mimeType });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL("image/jpeg", 0.86);
        const parts = compressed.split(",");
        resolve({
          base64Data: parts[1] || base64Data,
          mimeType: "image/jpeg",
        });
      } catch {
        resolve({ base64Data, mimeType });
      }
    };
    img.onerror = () => resolve({ base64Data, mimeType });
    img.src = `data:${mimeType};base64,${base64Data}`;
  });
}

/**
 * Detects if a model output is merely a meta-reasoning checklist,
 * confidence score, or planning outline with no actual answer.
 */
export function isChecklistOrMetaOnly(text: string): boolean {
  if (!text) return true;
  const t = text.trim();

  // If it mentions Constraint Checklist or Confidence Score
  if (/Constraint Checklist|Confidence Score|User greeting:|User inquiry:|Internal Monologue/i.test(t)) {
    const lines = t.split("\n").map((l) => l.trim()).filter(Boolean);
    const lastLine = lines[lines.length - 1];
    if (
      lastLine.endsWith("Yes.") ||
      lastLine.endsWith("No.") ||
      lastLine.includes("Key facts") ||
      lastLine.includes("Checklist") ||
      lastLine.includes("Confidence Score") ||
      lastLine.startsWith("* User") ||
      /^\d+\./.test(lastLine)
    ) {
      return true;
    }
  }

  // If the text is purely bullet points describing role, tone, target, checklist, etc.
  const lines = t.split("\n").map((l) => l.trim()).filter(Boolean);
  const nonBulletLines = lines.filter(
    (l) => !l.startsWith("*") && !l.startsWith("-") && !/^\d+\./.test(l)
  );
  if (lines.length >= 2 && nonBulletLines.length === 0 && /Role|Tone|Target|Checklist|Inquiry|Greeting|Confidence/i.test(t)) {
    return true;
  }

  return false;
}

/**
 * Strips model internal thinking, reasoning outlines, drafts, and planning bullets
 * so the user receives only the clean, final answer.
 */
export function cleanAssistantResponse(raw: string): string {
  if (!raw) return "";
  let cleaned = raw.trim();

  // 1. Strip thought / reasoning / internal tags
  cleaned = cleaned.replace(/<thought>[\s\S]*?<\/thought>/gi, "").trim();
  cleaned = cleaned.replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "").trim();

  // 2. Check for Draft 2 or Final Answer
  const draft2Match = cleaned.match(/(?:[*_~`\s]*)(?:Draft\s*2|Final Answer)[^:]*:[*_~`\s]*([^\n\r]+)/i);
  if (draft2Match && draft2Match[1]) {
    return draft2Match[1].replace(/^[\s*"'`]+|[\s*"'`]+$/g, "").trim();
  }

  // 3. Check for Draft 1
  const draft1Match = cleaned.match(/(?:[*_~`\s]*)(?:Draft\s*1)[^:]*:[*_~`\s]*([^\n\r]+)/i);
  if (draft1Match && draft1Match[1]) {
    return draft1Match[1].replace(/^[\s*"'`]+|[\s*"'`]+$/g, "").trim();
  }

  // 4. Strip planning outline bullets (* Role:, * Context:, * Constraint Checklist, etc.)
  if (/^\s*\*\s*(?:Role|Tone|Target Audience|Key Information|Context|User:|User greeting|User inquiry|Constraint Checklist)/i.test(cleaned)) {
    const lines = cleaned.split("\n").map((l) => l.trim()).filter(Boolean);
    const spokenLines = lines.filter(
      (l) =>
        !l.startsWith("* Role") &&
        !l.startsWith("* Tone") &&
        !l.startsWith("* Target") &&
        !l.startsWith("* Key Information") &&
        !l.startsWith("* Leadership") &&
        !l.startsWith("* Email") &&
        !l.startsWith("* Venue") &&
        !l.startsWith("* Games") &&
        !l.startsWith("* Mechanics") &&
        !l.startsWith("* Dispute") &&
        !l.startsWith("* Communities") &&
        !l.startsWith("* User") &&
        !l.startsWith("* Context") &&
        !l.startsWith("* Constraint") &&
        !l.startsWith("* Acknowledge") &&
        !l.startsWith("* Reiterate") &&
        !l.startsWith("* Provide") &&
        !l.startsWith("* Maintain") &&
        !/^\d+\.\s*(?:Direct|1-2|Under|No\s+reasoning|Key\s+facts)/i.test(l) &&
        !/^(?:Yes|No)\.?$/i.test(l)
    );

    if (spokenLines.length > 0) {
      const candidate = spokenLines[spokenLines.length - 1]
        .replace(/^\*+\s*(?:Draft\s*\d+[^:]*:\s*)?/i, "")
        .replace(/^[\s*"'`]+|[\s*"'`]+$/g, "")
        .trim();
      if (candidate.length > 10) {
        return candidate;
      }
    }
  }

  // 5. If it starts with redundant assistant prefixes like "Assistant:" or "Gemma:"
  cleaned = cleaned.replace(/^(?:Assistant|Gemma|Gemma\s*4):\s*/i, "").trim();

  // 6. If the response is wrapped in unnecessary quotation marks
  if ((cleaned.startsWith('"') && cleaned.endsWith('"')) || (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  return cleaned;
}

/**
 * Resilient JSON Extractor that handles pure JSON, markdown code blocks,
 * and extracts balanced braces even if the model outputs thinking/reasoning text.
 */
export function extractJsonFromText(text: string): any {
  if (!text) return null;

  // 1. Try markdown code block ```json ... ```
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch) {
    try {
      return JSON.parse(codeBlockMatch[1].trim());
    } catch {}
  }

  // 2. Scan for balanced JSON object braces { ... }
  let startIdx = -1;
  let depth = 0;
  let result: any = null;

  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{") {
      if (depth === 0) startIdx = i;
      depth++;
    } else if (text[i] === "}") {
      depth--;
      if (depth === 0 && startIdx !== -1) {
        try {
          const candidate = JSON.parse(text.slice(startIdx, i + 1));
          if (candidate && typeof candidate === "object") {
            result = candidate;
          }
        } catch {}
      }
    }
  }

  return result;
}

/**
 * Multimodal Match Screenshot Analyzer
 */
export async function analyzeMatchScreenshot(
  imageSrc: string,
  currentUserName: string = "Player",
  currentElo: number = 1200,
  totalMatches: number = 0,
  totalWins: number = 0,
  _fileName?: string,
  selectedGameHint?: string,
  orgIdOverride?: string
): Promise<MatchAnalysisResult> {
  // Strip data URL header if present for API payload
  let base64Data = imageSrc;
  let mimeType = "image/jpeg";

  if (imageSrc.startsWith("data:")) {
    const parts = imageSrc.split(",");
    const match = parts[0].match(/:(.*?);/);
    if (match) mimeType = match[1];
    base64Data = parts[1];
  }

  if (mimeType === "image/svg+xml") {
    throw new Error("SVG files cannot be analyzed by AI vision. Please upload a PNG, JPG, or WebP scoreboard screenshot.");
  }

  // Ensure mobile gallery/camera images stay under the 5MB server limit
  const normalized = await ensureImageWithinLimit(base64Data, mimeType);
  base64Data = normalized.base64Data;
  mimeType = normalized.mimeType;

  const gameHintInstruction =
    selectedGameHint && selectedGameHint !== "auto"
      ? `The user has explicitly specified that this screenshot is from: "${selectedGameHint}". Prioritize identifying this game's specific score and metrics.`
      : "";

  const prompt = `
You are an expert esports referee. Analyze this match endscreen / scoreboard screenshot.
Current player username: "${currentUserName}".
Current Elo rating: ${currentElo}, Total Matches: ${totalMatches}, Wins: ${totalWins}.
${gameHintInstruction}

CRITICAL GAME IDENTIFICATION RULES (Do NOT confuse games):
1. EA Sports FC / FIFA (game: "fc26"):
   - Visual cues: Soccer/football pitch, soccer goal nets, football club badges/crests (e.g. Real Madrid, Manchester City, Arsenal, Barcelona, PSG, Bayern, Liverpool, Chelsea, etc.).
   - Scores: Single digit soccer scores (e.g. 2-1, 3-0, 4-2, 1-0, 5-3, 0-0 penalties).
   - Stats: Possession %, Shots (on target), Pass accuracy %, Expected Goals (xG), "Full Time", "FT", "Extra Time", "Match Facts".
   - If you see any soccer/football elements, club names, or "FC", IT IS DEFINITELY "fc26", NOT BGMI and NOT Counter-Strike!

2. Valorant (game: "valorant"):
   - Visual cues: Round score to 13 or 25 (e.g. 13-9, 13-11), Spike icon, Agent portraits (Jett, Reyna, Omen, Sova, Chamber, etc.), ACS (Average Combat Score), K/D/A, Vandal/Phantom.

3. Counter-Strike 2 (game: "cs2"):
   - Visual cues: CT / T blue and orange sides, round score to 13 or 16, bomb defusal kit, weapons (AK-47, M4A4, AWP), ADR (Average Damage per Round), MVPs, Defuses.

4. BGMI / PUBG Mobile (game: "bgmi"):
   - Visual cues: "#1/25 Winner Winner Chicken Dinner", survival time, air drops, alive count, rank rating, Erangel/Miramar/Livik map.

5. Tekken 7 / Tekken 8 (game: "tekken7"):
   - Visual cues: Fighting game health bars, "K.O.", rounds won (e.g. 3-1, 3-0), character portraits (Jin, Kazuya, Paul, King, Mishima), damage dealt.

6. Rainbow Six Siege (game: "r6"):
   - Visual cues: 5v5 tactical operator icons (Ash, Jäger, Thermite), round scores (e.g. 4-2, 5-3, 7-5), bomb/hostage icons.

7. Mortal Kombat 1 (game: "mortal_kombat1"):
   - Visual cues: Fatality, Brutality, Kombat League, character portraits (Scorpion, Sub-Zero, Liu Kang).

8. F1 25 (game: "f1_25"):
   - Visual cues: Formula 1 racing, podium positions (P1, P2), lap times, car liveries.

If the image is unreadable or NOT a gaming match scoreboard, return:
{
  "unreadable": true,
  "reason": "Brief explanation of what is missing or unreadable"
}

Otherwise return ONLY a valid JSON object matching this structure (never invent numbers that are not visible):
{
  "game": "fc26" | "valorant" | "cs2" | "bgmi" | "r6" | "tekken7" | "mortal_kombat1" | "f1_25" | "other",
  "gameTitle": "Full title (e.g. EA Sports FC 26 / Valorant / BGMI)",
  "winnerName": "Winning player, club, or team name visible on screen",
  "opponentName": "Opponent player, club, or team name visible on screen",
  "playerScore": 3,
  "opponentScore": 1,
  "isWinner": true,
  "duration": "MM:SS or Not shown",
  "characterOrTeam": "Club, Agent, or Team used (or Not shown)",
  "statsDetail": "Key stats visible on the scoreboard",
  "skillsPerformed": ["Highlight derived from visible stats"],
  "confidence": 92.0,
  "deltaRating": 24,
  "newRating": 1224,
  "verdictExplanation": "Concise reasoning based strictly on visible scoreboard data"
}
`;

  const orgId =
    orgIdOverride?.trim() ||
    (typeof window !== "undefined"
      ? localStorage.getItem("onyx_selected_org_id")?.trim() || ""
      : "");

  if (!orgId) {
    throw new Error(
      "No active organisation is selected. Please sign in and select an organisation before running AI analysis."
    );
  }

  const endpoint = `${API_URL}/api/organisations/${orgId}/analyzer/analyze`;
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        imageBase64: base64Data,
        mimeType,
        prompt,
      }),
    });
  } catch {
    throw new Error(
      "Unable to reach the AI Analyzer server. Check your connection and try again — no score was guessed."
    );
  }

  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const serverError =
      json && typeof json.error === "string"
        ? json.error
        : `AI Analyzer returned HTTP ${response.status}.`;
    throw new Error(`${serverError} No fake score was generated.`);
  }

  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  const parsed = extractJsonFromText(rawText);
  if (!parsed || typeof parsed !== "object") {
    throw new Error(
      "The AI model did not return a structured scoreboard reading. Please retry with a clearer screenshot."
    );
  }

  if (parsed.unreadable) {
    throw new Error(
      typeof parsed.reason === "string" && parsed.reason.trim()
        ? `Could not read scoreboard: ${parsed.reason.trim()}`
        : "This image does not show a readable match scoreboard. Please capture or upload a clearer endscreen."
    );
  }

  if (
    parsed.playerScore === undefined ||
    parsed.opponentScore === undefined ||
    Number.isNaN(Number(parsed.playerScore)) ||
    Number.isNaN(Number(parsed.opponentScore))
  ) {
    throw new Error(
      "AI Vision could not verify clear numeric scores from this image. Please capture a clearer scoreboard or submit the score manually via Matches."
    );
  }

  const gameKey = String(parsed.game || selectedGameHint || "other").toLowerCase();
  const playerScore = Number(parsed.playerScore);
  const opponentScore = Number(parsed.opponentScore);
  const isWinner = Boolean(parsed.isWinner ?? playerScore > opponentScore);
  const rawDelta = Number(parsed.deltaRating);
  const delta = Number.isFinite(rawDelta) ? rawDelta : isWinner ? 24 : -16;
  const modelLabel =
    typeof json?.modelUsed === "string" && json.modelUsed.trim()
      ? json.modelUsed.trim()
      : "Gemini / Gemma Fallback Chain";

  return {
    game: gameKey,
    gameTitle: String(parsed.gameTitle || getStandardGameTitle(gameKey)),
    winnerName: String(parsed.winnerName || currentUserName),
    opponentName: String(parsed.opponentName || "Opponent"),
    playerScore,
    opponentScore,
    isWinner,
    duration: String(parsed.duration || "Not shown"),
    characterOrTeam: String(parsed.characterOrTeam || "Not shown"),
    statsDetail: String(parsed.statsDetail || "Extracted from scoreboard"),
    skillsPerformed:
      Array.isArray(parsed.skillsPerformed) && parsed.skillsPerformed.length > 0
        ? parsed.skillsPerformed.map((s: unknown) => String(s))
        : ["Verified Scoreboard Read"],
    confidence: Number.isFinite(Number(parsed.confidence)) ? Number(parsed.confidence) : 85,
    deltaRating: delta,
    newRating: Number.isFinite(Number(parsed.newRating))
      ? Number(parsed.newRating)
      : Math.max(800, currentElo + delta),
    verdictExplanation:
      String(
        parsed.verdictExplanation ||
          `AI Vision (${modelLabel}) read ${parsed.gameTitle || gameKey} scoreboard telemetry.`
      ),
    rawModelUsed: modelLabel,
  };
}

export function getStandardGameTitle(game: string): string {
  switch (game) {
    case "fc26":
      return "EA Sports FC 26 (Champions Cup)";
    case "valorant":
      return "Valorant (Spike Cup)";
    case "cs2":
      return "Counter-Strike 2 (Premier Stage)";
    case "bgmi":
      return "BGMI (Campus Battle Royale)";
    case "tekken7":
      return "Tekken 7 (Iron Fist Tournament)";
    case "r6":
      return "Rainbow Six Siege (Tactical Cup)";
    case "mortal_kombat1":
      return "Mortal Kombat 1 (Kombat League)";
    case "f1_25":
      return "F1 25 (Campus Grand Prix)";
    default:
      return "Collegiate Esports Tournament";
  }
}

/**
 * Explicit sample preview generator used ONLY for 1-click demo scoreboards.
 * Never invoked when a real user upload or AI request fails.
 */
export function buildSampleMatchAnalysis(
  sampleType: "valorant" | "tekken" | "fc26" | "bgmi",
  currentUserName: string = "Player",
  currentElo: number = 1200,
): MatchAnalysisResult {
  let game = "fc26";
  let gameTitle = "EA Sports FC 26 (Champions Cup)";
  let characterOrTeam = "Sample Club Formation";
  let statsDetail = "Possession: 58% · Shots: 11 (8 on target) · xG: 3.4";
  let skills = ["Finesse Shot from 22m", "92% Pass Completion", "Clean Sheet Second Half"];
  let playerScore = 4;
  let opponentScore = 2;

  if (sampleType === "valorant") {
    game = "valorant";
    gameTitle = "Valorant (Spike Cup)";
    characterOrTeam = "Duelist (Jett / Reyna)";
    statsDetail = "26 Kills · 12 Deaths · 5 Assists · 284 ACS · 32% HS";
    skills = ["Clutch 1v2 Round 19 on Site A", "First Blood Operator Pickoffs", "Match MVP Awarded"];
    playerScore = 13;
    opponentScore = 9;
  } else if (sampleType === "bgmi") {
    game = "bgmi";
    gameTitle = "BGMI (Campus Battle Royale)";
    characterOrTeam = "Squad Assault Lead";
    statsDetail = "Rank #1 (WWCD) · 11 Kills · 2,420 Damage · 4 Revives";
    skills = ["Final Zone Wipeout", "Sniper Longshot 280m", "Terminator Badge"];
    playerScore = 1;
    opponentScore = 0;
  } else if (sampleType === "tekken") {
    game = "tekken7";
    gameTitle = "Tekken 7 (Iron Fist Tournament)";
    characterOrTeam = "Jin Kazama";
    statsDetail = "Damage: 2,650 HP · 5 Combos · 2 Wall Breaks";
    skills = ["Electric Wind God Fist Punish", "Counter-hit Launch", "3-Round Sweep"];
    playerScore = 3;
    opponentScore = 1;
  }

  const delta = 24;
  return {
    game,
    gameTitle,
    winnerName: currentUserName,
    opponentName: "Sample Opponent",
    playerScore,
    opponentScore,
    isWinner: true,
    duration: "Sample",
    characterOrTeam,
    statsDetail,
    skillsPerformed: skills,
    confidence: 100,
    deltaRating: delta,
    newRating: Math.max(800, currentElo + delta),
    verdictExplanation: "Sample preview data only — upload a real screenshot or use Camera to run live AI analysis.",
    rawModelUsed: "Sample Preview (Not Live AI)",
  };
}

/**
 * Ask Questions about the ONYX-DTU Platform (Live Gemini/Gemma Fallback Chain)
 * Surfaces honest errors on real outages instead of inventing fake AI replies.
 */
export async function askPlatformAssistant(
  question: string,
  history: ChatMessage[] = [],
  orgIdOverride?: string
): Promise<{ reply: string; modelUsed?: string; isError?: boolean }> {
  const trimmed = question.trim();
  if (!trimmed) {
    return {
      reply: "Please ask a question about tournaments, teams, rules, or any feature on ONYX.",
      isError: false,
    };
  }

  const orgId =
    orgIdOverride?.trim() ||
    (typeof window !== "undefined"
      ? localStorage.getItem("onyx_selected_org_id")?.trim() || ""
      : "");

  if (!orgId) {
    return {
      reply: "No active organisation is selected yet. Please sign in and select an organisation to ask the live AI assistant.",
      isError: true,
    };
  }

  const formattedHistory = history
    .filter((h) => h.id !== "welcome-1" && h.content && h.content.trim().length > 0)
    .slice(-6)
    .map((h) => ({
      role: h.role === "model" ? ("model" as const) : ("user" as const),
      text: cleanAssistantResponse(h.content),
    }))
    .filter((h) => h.text.length > 0);

  const endpoint = `${API_URL}/api/organisations/${orgId}/analyzer/analyze`;
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        prompt: trimmed,
        history: formattedHistory,
      }),
    });
  } catch {
    return {
      reply: "Could not reach the AI Assistant right now. Please check your connection and try again, or visit Help & Contact.",
      isError: true,
    };
  }

  const json = await response.json().catch(() => null);
  if (!response.ok) {
    const serverError =
      json && typeof json.error === "string"
        ? json.error
        : `AI Assistant is temporarily unavailable (HTTP ${response.status}).`;
    return {
      reply: serverError,
      isError: true,
    };
  }

  const rawReply = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof rawReply === "string" && rawReply.trim().length > 0 && !isChecklistOrMetaOnly(rawReply)) {
    const cleaned = sanitizePolicyReply(cleanAssistantResponse(rawReply));
    if (cleaned.length > 0 && !isChecklistOrMetaOnly(cleaned)) {
      return {
        reply: cleaned,
        modelUsed: typeof json?.modelUsed === "string" ? json.modelUsed : undefined,
        isError: false,
      };
    }
  }

  return {
    reply: "The AI Assistant returned an empty response. Please rephrase your question and try again.",
    isError: true,
  };
}

// ──────────────── Local Storage Dispute Notes ──────────────────────────
// NOTE: Disputes stored locally NEVER mutate official Postgres leaderboard Elo.
// Official standings are computed strictly from verified matches in Postgres.

const DISPUTES_KEY = "onyx_analyzer_disputes";

export function getDisputes(): DisputedMatchRecord[] {
  try {
    const raw = localStorage.getItem(DISPUTES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveDispute(dispute: DisputedMatchRecord): void {
  try {
    const existing = getDisputes();
    const updated = [dispute, ...existing.filter((d) => d.id !== dispute.id)];
    localStorage.setItem(DISPUTES_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent("onyx_disputes_updated", { detail: updated }));
  } catch (err) {
    console.error("Failed to save dispute", err);
  }
}

export function resolveDisputeAsAdmin(
  disputeId: string,
  trueWinner: string,
  playerScore: number,
  opponentScore: number,
  adminName: string
): DisputedMatchRecord | null {
  try {
    const existing = getDisputes();
    const target = existing.find((d) => d.id === disputeId);
    if (!target) return null;

    target.status = "RESOLVED";
    target.resolvedWinner = trueWinner;
    target.resolvedScore = `${playerScore} - ${opponentScore}`;
    target.resolvedByAdmin = adminName;
    target.resolvedTimestamp = new Date().toISOString();

    const isPlayerWin = trueWinner.toLowerCase() === target.playerUsername.toLowerCase();
    const baseElo = target.initialData.newRating - target.initialData.deltaRating;
    const delta = isPlayerWin ? 24 : -16;
    target.initialData.winnerName = trueWinner;
    target.initialData.isWinner = isPlayerWin;
    target.initialData.playerScore = playerScore;
    target.initialData.opponentScore = opponentScore;
    target.initialData.deltaRating = delta;
    target.initialData.newRating = Math.max(800, baseElo + delta);

    localStorage.setItem(DISPUTES_KEY, JSON.stringify(existing));
    window.dispatchEvent(new CustomEvent("onyx_disputes_updated", { detail: existing }));

    return target;
  } catch (err) {
    console.error("Failed to resolve dispute", err);
    return null;
  }
}

/**
 * AI Esports Shoutcaster Commentary Engine ("Gemma Caster")
 * Generates electrifying play-by-play collegiate esports commentary.
 */
export function generateShoutcasterCommentary(
  result: MatchAnalysisResult,
  _playerName: string = "Player"
): string {
  const isWinner = result.isWinner;
  const game = result.game;
  const score = `${result.playerScore} to ${result.opponentScore}`;
  const skills = result.skillsPerformed.length > 0
    ? result.skillsPerformed.join(" and ")
    : "tactical precision";

  switch (game) {
    case "fc26":
      return isWinner
        ? `What an absolute barnburner at the ONYX DTU Arena! ${result.winnerName} takes down ${result.opponentName} with a resounding ${score} victory! Executing ${skills}, they dominated the pitch and claim +${result.deltaRating} Elo on the campus leaderboard!`
        : `Fierce battle on the pitch! In a closely fought Champions Cup clash, ${result.winnerName} edged out the victory ${score}. ${result.opponentName} displayed incredible heart with ${skills}, but time ran out on the comeback!`;
    case "valorant":
      return isWinner
        ? `LADIES AND GENTLEMEN, WHAT A SERIES! ${result.winnerName} locks down match point to defeat ${result.opponentName} ${score}! With jaw-dropping heroics including ${skills}, they bag a stellar +${result.deltaRating} Elo boost!`
        : `Defeat on the spike site! Despite clutch moments from ${result.opponentName} featuring ${skills}, ${result.winnerName} takes the victory ${score}. Remarkable collegiate grit on display!`;
    case "bgmi":
      return `WINNER WINNER CHICKEN DINNER! ${result.winnerName} wipes out the final zone with total combat authority! Displaying ${skills}, they claim the #1 Champion circle and +${result.deltaRating} Elo on campus!`;
    case "cs2":
      return isWinner
        ? `CLUTCH PLAY AT THE ARENA! ${result.winnerName} defuses the threat and secures a commanding ${score} victory against ${result.opponentName}! Delivering ${skills}, they soar up the DTU Premier Stage!`
        : `Intense rounds on the server! ${result.winnerName} takes down ${result.opponentName} ${score}. Outstanding tactical effort with ${skills}!`;
    case "tekken7":
      return `K.O.! An absolute fighting masterclass! ${result.winnerName} unleashes devastating punishment to take the Iron Fist set ${score} against ${result.opponentName}! Powered by ${skills}!`;
    default:
      return `Incredible championship performance at ONYX DTU Arena! ${result.winnerName} seals the ${score} victory over ${result.opponentName}, demonstrating ${skills} and banking +${result.deltaRating} Elo points!`;
  }
}

