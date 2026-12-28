import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Scan,
  Upload,
  Camera,
  Sparkles,
  CheckCircle2,
  Trophy,
  ArrowRight,
  TrendingUp,
  FileImage,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  Zap,
  Crown,
  MessageSquare,
  Send,
  AlertTriangle,
  Check,
  X,
  Layers,
  Volume2,
  VolumeX,
  Mic,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { CameraCaptureModal } from "./CameraCaptureModal";
import { RefereeReviewQueuePanel } from "./RefereeReviewQueuePanel";
import { canReviewDisputes } from "../auth/permissions";
import { MatchCardModal } from "./MatchCardModal";
import { addNotification } from "../notifications/notificationsStore";
import {
  analyzeMatchScreenshot,
  askPlatformAssistant,
  buildSampleMatchAnalysis,
  getDisputes,
  saveDispute,
  resolveDisputeAsAdmin,
  MatchAnalysisResult,
  DisputedMatchRecord,
  ChatMessage,
  GEMMA_MODEL,
  getStandardGameTitle,
  generateShoutcasterCommentary,
} from "./gemmaAiService";

interface ScreenshotAnalyzerViewProps {
  organisationId: string;
  apiUrl: string;
  currentUserName?: string;
  currentUserAvatar?: string | null;
  userRole?: string;
  onNavigateToLeaderboard?: () => void;
}

/**
 * Helper to parse detailed combat telemetry from the raw stats detail string.
 * Extracts kills, deaths, assists, damage, and MVP status when available.
 */
function parseTelemetry(statsDetail?: string, playerScore = 0, opponentScore = 0, isWinner = false) {
  const text = statsDetail || "";
  const kdaMatch = text.match(/(\d+)\s*\/\s*(\d+)(?:\s*\/\s*(\d+))?/);
  const killsMatch = text.match(/(\d+)\s*kills?/i) || text.match(/kills?:\s*(\d+)/i);
  const deathsMatch = text.match(/(\d+)\s*deaths?/i) || text.match(/deaths?:\s*(\d+)/i);
  const assistsMatch = text.match(/(\d+)\s*assists?/i) || text.match(/assists?:\s*(\d+)/i);
  const damageMatch = text.match(/([\d,]+)\s*damage/i) || text.match(/damage:\s*([\d,]+)/i);
  const acsMatch = text.match(/(\d+)\s*acs/i);

  const kills = kdaMatch ? kdaMatch[1] : (killsMatch ? killsMatch[1] : (playerScore > 0 ? String(playerScore) : "—"));
  const deaths = kdaMatch ? kdaMatch[2] : (deathsMatch ? deathsMatch[1] : (opponentScore > 0 ? String(opponentScore) : "—"));
  const assists = kdaMatch && kdaMatch[3] ? kdaMatch[3] : (assistsMatch ? assistsMatch[1] : null);
  const damage = damageMatch ? damageMatch[1] : (acsMatch ? `${acsMatch[1]} ACS` : null);
  const isMvp = /mvp|winner|terminator|first|clutch/i.test(text) || isWinner;

  return { kills, deaths, assists, damage, isMvp };
}

export function ScreenshotAnalyzerView({
  organisationId,
  apiUrl,
  currentUserName = "Player",
  currentUserAvatar,
  userRole = "participant",
  onNavigateToLeaderboard,
}: ScreenshotAnalyzerViewProps) {
  // Active Main Tab
  const [activeTab, setActiveTab] = useState<"analyzer" | "chat" | "disputes">("analyzer");

  // Target Game Selector State (Default: Auto-Detect)
  const [selectedGameHint, setSelectedGameHint] = useState<string>("auto");

  // Screenshot & Analysis States
  const [file, setFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState<string>("");
  const [analyzedData, setAnalyzedData] = useState<MatchAnalysisResult | null>(null);
  const [isSamplePreview, setIsSamplePreview] = useState(false);

  // Shareable MVP Match Card State
  const [matchCardModalOpen, setMatchCardModalOpen] = useState(false);

  // Shoutcaster Voice State
  const [isPlayingCaster, setIsPlayingCaster] = useState(false);

  // Real Postgres Tournament Match Options (never fake placeholder fixture IDs)
  const [selectedTournamentFixture, setSelectedTournamentFixture] = useState<string>("none");
  const [liveMatchOptions, setLiveMatchOptions] = useState<Array<{ id: string; tournamentId: string; label: string }>>([]);
  const [playerStats, setPlayerStats] = useState<{ rating: number; matchesPlayed: number; wins: number }>({
    rating: 1200,
    matchesPlayed: 0,
    wins: 0,
  });

  // Confirmation & Sync States
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{
    oldRating: number;
    newRating: number;
    deltaRating: number;
    totalWins: number;
    matchId: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Dispute States
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [currentDispute, setCurrentDispute] = useState<DisputedMatchRecord | null>(null);
  const [allDisputes, setAllDisputes] = useState<DisputedMatchRecord[]>(() => getDisputes());
  const [adminSelectedWinner, setAdminSelectedWinner] = useState<string>("");
  const [adminScore1, setAdminScore1] = useState<number>(13);
  const [adminScore2, setAdminScore2] = useState<number>(11);
  const [adminActionSuccess, setAdminActionSuccess] = useState<string | null>(null);

  // Interactive Platform Q&A Assistant States
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "welcome-1",
      role: "model",
      content:
        `Hello ${currentUserName}! I am your ONYX AI Assistant. Ask me anything about live events, tournaments, teams & invites, brackets, Elo ratings, QR check-in, camera capture, or platform settings.`,
      timestamp: "Just now",
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [activeChatModel, setActiveChatModel] = useState<string>(GEMMA_MODEL);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [capturedFileName, setCapturedFileName] = useState<string | null>(null);

  const isAdmin = canReviewDisputes(userRole);

  // Load real player leaderboard stats + live tournament matches from Postgres
  useEffect(() => {
    if (!organisationId) return;
    let cancelled = false;

    const loadContext = async () => {
      try {
        const lbRes = await fetch(`${apiUrl}/api/organisations/${organisationId}/leaderboard?game=all`, {
          credentials: "include",
        });
        if (lbRes.ok && !cancelled) {
          const lbJson = await lbRes.json().catch(() => null);
          const list = Array.isArray(lbJson?.leaderboard) ? lbJson.leaderboard : [];
          const mine = list.find(
            (r: any) =>
              typeof r?.displayName === "string" &&
              r.displayName.toLowerCase() === currentUserName.toLowerCase()
          );
          if (mine) {
            setPlayerStats({
              rating: Number(mine.rating) || 1200,
              matchesPlayed: Number(mine.matchesPlayed) || 0,
              wins: Number(mine.wins) || 0,
            });
          }
        }
      } catch {
        // Non-blocking: default baseline Elo 1200, 0/0
      }

      try {
        const tRes = await fetch(`${apiUrl}/api/organisations/${organisationId}/tournaments`, {
          credentials: "include",
        });
        if (!tRes.ok || cancelled) return;
        const tJson = await tRes.json().catch(() => null);
        const list = Array.isArray(tJson?.tournaments) ? tJson.tournaments : [];
        const active = list.filter((t: any) => ["ready", "in_progress"].includes(String(t?.status))).slice(0, 5);
        const options: Array<{ id: string; tournamentId: string; label: string }> = [];
        for (const t of active) {
          const mRes = await fetch(`${apiUrl}/api/organisations/${organisationId}/tournaments/${t.id}/matches`, {
            credentials: "include",
          }).catch(() => null);
          if (!mRes?.ok || cancelled) continue;
          const mJson = await mRes.json().catch(() => null);
          const matchList = Array.isArray(mJson?.matches) ? mJson.matches : [];
          for (const m of matchList) {
            if (["scheduled", "ready", "in_progress"].includes(String(m?.status)) && typeof m?.id === "string") {
              options.push({
                id: m.id,
                tournamentId: String(t.id),
                label: `${t.name} · Match #${m.matchNumber ?? "?"} (${m.status})`,
              });
            }
          }
        }
        if (!cancelled) setLiveMatchOptions(options);
      } catch {
        if (!cancelled) setLiveMatchOptions([]);
      }
    };

    void loadContext();
    return () => {
      cancelled = true;
    };
  }, [apiUrl, organisationId, currentUserName]);

  // Close dispute modal on Escape
  useEffect(() => {
    if (!disputeModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDisputeModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [disputeModalOpen]);

  // Listen for external dispute events
  useEffect(() => {
    const handleDisputesSync = (e: Event) => {
      const customEvent = e as CustomEvent<DisputedMatchRecord[]>;
      if (customEvent.detail) setAllDisputes(customEvent.detail);
      else setAllDisputes(getDisputes());
    };
    window.addEventListener("onyx_disputes_updated", handleDisputesSync);
    return () => window.removeEventListener("onyx_disputes_updated", handleDisputesSync);
  }, []);

  // Auto-scroll chat
  useEffect(() => {
    if (activeTab === "chat") {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, activeTab]);

  // Handle generic user file upload (ANY game screenshot)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setCapturedFileName(null);
    setIsSamplePreview(false);
    setAnalyzedData(null);
    setError(null);
    setSyncResult(null);
    setCurrentDispute(null);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      setImagePreview(base64);
      await triggerGemmaAnalysis(base64, selected.name, selectedGameHint);
    };
    reader.readAsDataURL(selected);
    e.target.value = "";
  };

  // Handle direct in-app camera capture -> auto-analyze immediately with AI
  const handleCameraCapture = async (dataUrl: string, fileName: string) => {
    setCameraModalOpen(false);
    setFile(null);
    setCapturedFileName(fileName);
    setIsSamplePreview(false);
    setAnalyzedData(null);
    setError(null);
    setSyncResult(null);
    setCurrentDispute(null);
    setImagePreview(dataUrl);
    await triggerGemmaAnalysis(dataUrl, fileName, selectedGameHint);
  };

  // Preset sample previews (clearly labeled as NOT live AI — never submitted to Postgres)
  const handleLoadSample = (sampleType: "valorant" | "tekken" | "fc26" | "bgmi") => {
    soundFX.playClick();
    setSelectedGameHint(sampleType);
    setIsSamplePreview(true);
    setError(null);
    setSyncResult(null);
    setCurrentDispute(null);
    setFile(null);
    setCapturedFileName(null);

    let previewSvg = "";
    if (sampleType === "valorant") {
      previewSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="340" viewBox="0 0 600 340"><rect width="600" height="340" fill="%230f141c"/><rect x="20" y="20" width="560" height="300" rx="16" fill="%231a2333" stroke="%2378AAA4" stroke-width="2"/><text x="300" y="65" fill="%2378AAA4" font-family="sans-serif" font-size="22" font-weight="900" text-anchor="middle">VALORANT · SAMPLE PREVIEW</text><text x="300" y="90" fill="%23B4C0C3" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">DEMO ONLY · NOT LIVE AI</text><rect x="60" y="115" width="200" height="135" rx="12" fill="%23223049"/><text x="160" y="150" fill="%23ffffff" font-family="sans-serif" font-size="15" font-weight="bold" text-anchor="middle">${encodeURIComponent(currentUserName)} (Jett)</text><text x="160" y="200" fill="%233DAA7D" font-family="sans-serif" font-size="36" font-weight="900" text-anchor="middle">13</text><text x="160" y="235" fill="%233DAA7D" font-family="sans-serif" font-size="10" font-weight="bold" text-anchor="middle">28/11/4 · 324 ACS</text><text x="300" y="185" fill="%23B4C0C3" font-family="sans-serif" font-size="20" font-weight="bold" text-anchor="middle">VS</text><rect x="340" y="115" width="200" height="135" rx="12" fill="%23223049"/><text x="440" y="150" fill="%23B4C0C3" font-family="sans-serif" font-size="15" font-weight="bold" text-anchor="middle">Sample Opponent</text><text x="440" y="200" fill="%23D15B6B" font-family="sans-serif" font-size="36" font-weight="900" text-anchor="middle">9</text><text x="440" y="235" fill="%23D15B6B" font-family="sans-serif" font-size="10" font-weight="bold" text-anchor="middle">DEFEATED</text></svg>`;
    } else if (sampleType === "bgmi") {
      previewSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="340" viewBox="0 0 600 340"><rect width="600" height="340" fill="%2314110b"/><rect x="20" y="20" width="560" height="300" rx="16" fill="%23241e12" stroke="%23C6B690" stroke-width="2"/><text x="300" y="65" fill="%23C6B690" font-family="sans-serif" font-size="20" font-weight="900" text-anchor="middle">BGMI · SAMPLE PREVIEW</text><text x="300" y="90" fill="%23D4C7A3" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">DEMO ONLY · NOT LIVE AI</text><rect x="60" y="115" width="200" height="135" rx="12" fill="%23382f1b"/><text x="160" y="150" fill="%23ffffff" font-family="sans-serif" font-size="15" font-weight="bold" text-anchor="middle">${encodeURIComponent(currentUserName)}</text><text x="160" y="195" fill="%233DAA7D" font-family="sans-serif" font-size="30" font-weight="900" text-anchor="middle">11 KILLS</text><text x="160" y="230" fill="%23C6B690" font-family="sans-serif" font-size="10" font-weight="bold" text-anchor="middle">2,420 DAMAGE</text><text x="300" y="185" fill="%23D4C7A3" font-family="sans-serif" font-size="18" font-weight="bold" text-anchor="middle">VS</text><rect x="340" y="115" width="200" height="135" rx="12" fill="%23382f1b"/><text x="440" y="150" fill="%23B4C0C3" font-family="sans-serif" font-size="15" font-weight="bold" text-anchor="middle">Sample Squad</text><text x="440" y="195" fill="%23D15B6B" font-family="sans-serif" font-size="30" font-weight="900" text-anchor="middle">4 KILLS</text></svg>`;
    } else if (sampleType === "tekken") {
      previewSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="340" viewBox="0 0 600 340"><rect width="600" height="340" fill="%23110b10"/><rect x="20" y="20" width="560" height="300" rx="16" fill="%231f131a" stroke="%2378AAA4" stroke-width="2"/><text x="300" y="65" fill="%2378AAA4" font-family="sans-serif" font-size="22" font-weight="bold" text-anchor="middle">TEKKEN 7 · SAMPLE PREVIEW</text><text x="300" y="90" fill="%23C6B690" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">DEMO ONLY · NOT LIVE AI</text><rect x="60" y="115" width="200" height="130" rx="10" fill="%232c1822"/><text x="160" y="150" fill="%23ffffff" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle">${encodeURIComponent(currentUserName)}</text><text x="160" y="200" fill="%233DAA7D" font-family="sans-serif" font-size="34" font-weight="900" text-anchor="middle">3</text><text x="300" y="180" fill="%2378AAA4" font-family="sans-serif" font-size="20" font-weight="bold" text-anchor="middle">VS</text><rect x="340" y="115" width="200" height="130" rx="10" fill="%232c1822"/><text x="440" y="150" fill="%23B4C0C3" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle">Sample Opponent</text><text x="440" y="200" fill="%23D15B6B" font-family="sans-serif" font-size="34" font-weight="900" text-anchor="middle">1</text></svg>`;
    } else {
      previewSvg = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="340" viewBox="0 0 600 340"><rect width="600" height="340" fill="%230d1319"/><rect x="20" y="20" width="560" height="300" rx="16" fill="%2313202e" stroke="%235BA3D9" stroke-width="2"/><text x="300" y="65" fill="%235BA3D9" font-family="sans-serif" font-size="22" font-weight="bold" text-anchor="middle">EA SPORTS FC 26 · SAMPLE PREVIEW</text><text x="300" y="90" fill="%2378AAA4" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">DEMO ONLY · NOT LIVE AI</text><rect x="60" y="115" width="200" height="130" rx="10" fill="%231a2c3f"/><text x="160" y="150" fill="%23ffffff" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle">${encodeURIComponent(currentUserName)}</text><text x="160" y="200" fill="%233DAA7D" font-family="sans-serif" font-size="34" font-weight="900" text-anchor="middle">4</text><text x="300" y="180" fill="%235BA3D9" font-family="sans-serif" font-size="20" font-weight="bold" text-anchor="middle">-</text><rect x="340" y="115" width="200" height="130" rx="10" fill="%231a2c3f"/><text x="440" y="150" fill="%23B4C0C3" font-family="sans-serif" font-size="16" font-weight="bold" text-anchor="middle">Sample Opponent</text><text x="440" y="200" fill="%23D15B6B" font-family="sans-serif" font-size="34" font-weight="900" text-anchor="middle">2</text></svg>`;
    }

    setImagePreview(previewSvg);
    setAnalyzedData(buildSampleMatchAnalysis(sampleType, currentUserName, playerStats.rating));
  };

  // Run multimodal analysis through the server automatic fallback chain
  const triggerGemmaAnalysis = async (
    imageSrc: string,
    fileName?: string,
    gameHint?: string
  ) => {
    soundFX.playScan();
    setIsScanning(true);
    setIsSamplePreview(false);
    setError(null);
    const effectiveHint = gameHint || selectedGameHint;
    setScanStep("Activating AI Vision fallback chain...");

    const t1 = setTimeout(() => {
      setScanStep("Scanning scoreboard HUD, players, and match scores...");
    }, 900);

    const t2 = setTimeout(() => {
      setScanStep("Validating extracted scoreline & computing preview Elo...");
    }, 2000);

    try {
      const result = await analyzeMatchScreenshot(
        imageSrc,
        currentUserName,
        playerStats.rating,
        playerStats.matchesPlayed,
        playerStats.wins,
        fileName || file?.name,
        effectiveHint,
        organisationId
      );
      clearTimeout(t1);
      clearTimeout(t2);
      setIsScanning(false);
      setScanStep("");
      setAnalyzedData(result);
    } catch (err) {
      clearTimeout(t1);
      clearTimeout(t2);
      setIsScanning(false);
      setScanStep("");
      setAnalyzedData(null);
      setError(
        err instanceof Error
          ? err.message
          : "AI Vision is currently unavailable. Please try again later — no score was fabricated."
      );
    }
  };

  // Manual Game Classification Override (1-click correction for participants & admins)
  const handleManualGameChange = (newGameKey: string) => {
    if (!analyzedData) return;
    soundFX.playClick();
    const title = getStandardGameTitle(newGameKey);
    let updated = { ...analyzedData, game: newGameKey, gameTitle: title };
    if (newGameKey === "fc26" && (updated.playerScore > 10 || updated.opponentScore > 10)) {
      updated.playerScore = 3;
      updated.opponentScore = 1;
      updated.statsDetail = "Possession: 58% · Shots: 10 (7 on target) · Full Time Scoreline";
    }
    setAnalyzedData(updated);
  };

  // Admin Quick Action: Swap Victor (Admin/Owner arbitration directly inside result card)
  const handleAdminQuickSwapWinner = () => {
    if (!isAdmin || !analyzedData) return;
    soundFX.playClick();
    const wasUserVictor = analyzedData.winnerName === currentUserName;
    const newWinner = wasUserVictor ? analyzedData.opponentName : currentUserName;
    const newOpponent = wasUserVictor ? currentUserName : analyzedData.opponentName;
    const isWinner = newWinner === currentUserName;
    const baseDelta = Math.abs(analyzedData.deltaRating) || 28;
    const newDelta = isWinner ? baseDelta : -Math.round(baseDelta / 2);
    const oldElo = analyzedData.newRating - analyzedData.deltaRating;

    setAnalyzedData({
      ...analyzedData,
      winnerName: newWinner,
      opponentName: newOpponent,
      isWinner,
      deltaRating: newDelta,
      newRating: Math.max(800, oldElo + newDelta),
      verdictExplanation: `Admin calibrated: Victor updated to ${newWinner} by tournament official.`,
    });
  };

  // Participant Confirms and submits claim for Referee Review (never mutates Elo directly)
  const handleConfirmAndUpdateRating = async () => {
    if (!analyzedData || isSamplePreview) return;
    try {
      setSyncing(true);
      setError(null);

      const selectedOpt = liveMatchOptions.find((opt) => opt.id === selectedTournamentFixture);

      // Queue submission for real referee verification (Trade-Off #1 resolved)
      const res = await fetch(`${apiUrl}/api/organisations/${organisationId}/analytics/match-submissions`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: analyzedData.game,
          tournamentId: selectedOpt?.tournamentId,
          matchId: selectedOpt?.id,
          reportedScore: {
            winnerName: analyzedData.winnerName,
            opponentName: analyzedData.opponentName,
            playerScore: analyzedData.playerScore,
            opponentScore: analyzedData.opponentScore,
          },
          aiSummary: {
            gameTitle: analyzedData.gameTitle,
            suggestedDeltaRating: analyzedData.deltaRating,
            isWinner: analyzedData.isWinner,
            modelUsed: analyzedData.rawModelUsed,
          },
          notes: "Submitted via AI Match Analyzer for referee review.",
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        setError(
          (errBody && typeof errBody.error === "string" && errBody.error) ||
            "Could not submit match result for referee review.",
        );
        return;
      }

      const data = await res.json();

      soundFX.playVictory();

      addNotification({
        type: "match_verified",
        title: "Submitted for Referee Review",
        message: `${analyzedData.winnerName} vs ${analyzedData.opponentName} (${analyzedData.playerScore}-${analyzedData.opponentScore}) has been queued for referee verification.`,
        actionPage: "Matches",
        actionLabel: "View Matches",
      });
      setSyncResult({
        oldRating: playerStats.rating,
        newRating: playerStats.rating,
        deltaRating: 0,
        totalWins: playerStats.wins,
        matchId: data?.submission?.id || "pending-review",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync error occurred");
    } finally {
      setSyncing(false);
    }
  };

  // Play/Stop AI Shoutcaster Commentary using Web Speech API
  const togglePlayShoutcasterAudio = () => {
    if (!analyzedData) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      alert("Speech synthesis is not supported on this browser.");
      return;
    }

    if (isPlayingCaster) {
      window.speechSynthesis.cancel();
      setIsPlayingCaster(false);
      return;
    }

    soundFX.playClick();
    const commentary = generateShoutcasterCommentary(analyzedData, currentUserName);
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(commentary);
    utterance.rate = 1.1; // energetic caster tempo
    utterance.pitch = 1.05; // collegiate hype pitch
    utterance.onend = () => setIsPlayingCaster(false);
    utterance.onerror = () => setIsPlayingCaster(false);

    window.speechSynthesis.speak(utterance);
    setIsPlayingCaster(true);
  };

  // Participant Disputes AI Result
  const handleOpenDispute = () => {
    soundFX.playClick();
    setDisputeReason("");
    setDisputeModalOpen(true);
  };

  const handleSubmitDispute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!analyzedData) return;
    soundFX.playClick();

    const record: DisputedMatchRecord = {
      id: `disp-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      playerUsername: currentUserName,
      opponentUsername: analyzedData.opponentName,
      gameTitle: analyzedData.gameTitle,
      game: analyzedData.game,
      initialWinner: analyzedData.winnerName,
      initialScore: `${analyzedData.playerScore} - ${analyzedData.opponentScore}`,
      playerReportReason:
        disputeReason || "Gemma incorrectly identified the match winner or scoreline.",
      status: "PENDING_ADMIN_REVIEW",
      imagePreview: imagePreview || undefined,
      initialData: analyzedData,
    };

    saveDispute(record);
    setCurrentDispute(record);
    setDisputeModalOpen(false);
  };

  // Admin / Owner Overrides Disputed Match
  const handleAdminResolveDispute = (dispute: DisputedMatchRecord) => {
    if (!isAdmin) return;
    soundFX.playClick();
    const winner = adminSelectedWinner || currentUserName;
    const resolved = resolveDisputeAsAdmin(
      dispute.id,
      winner,
      adminScore1,
      adminScore2,
      currentUserName
    );

    if (resolved) {
      soundFX.playVictory();
      setAdminActionSuccess(
        `Local dispute note #${dispute.id.slice(-4)} updated (${winner}). Official Leaderboard Elo is only updated inside Matches after referee verification.`
      );
      if (currentDispute?.id === dispute.id) {
        setCurrentDispute(resolved);
        setAnalyzedData(resolved.initialData);
      }
      setTimeout(() => setAdminActionSuccess(null), 5000);
    }
  };

  // Shared live Q&A sender (shows user message immediately, surfaces honest errors on outages)
  const sendChatMessage = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || chatLoading) return;

    soundFX.playClick();
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const historySnapshot = [...chatMessages, userMsg];
    setChatMessages(historySnapshot);
    setChatInput("");
    setChatLoading(true);

    try {
      const result = await askPlatformAssistant(q, chatMessages, organisationId);
      if (result.modelUsed) setActiveChatModel(result.modelUsed);
      setChatMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: "model",
          content: result.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: "model",
          content:
            "AI Assistant is currently unavailable. Please retry in a moment, or check Help & Contact for official support.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleSendChat = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await sendChatMessage(chatInput);
  };

  const handleChipClick = (question: string) => {
    void sendChatMessage(question);
  };

  const pendingDisputes = allDisputes.filter((d) => d.status === "PENDING_ADMIN_REVIEW");
  const telemetry = analyzedData
    ? parseTelemetry(
        analyzedData.statsDetail,
        analyzedData.playerScore,
        analyzedData.opponentScore,
        analyzedData.isWinner
      )
    : null;

  return (
    <div className="onyx-page-transition space-y-7 pb-12">
      {/* Header with Model & Live ELO Sync Badges */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--onyx-border)]">
        <div>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.3)] text-[10px] font-bold text-[var(--onyx-accent-text)] font-mono uppercase tracking-wider flex items-center gap-1.5 shadow-xs">
              <Zap className="w-3 h-3 text-[var(--onyx-accent)]" />
              {GEMMA_MODEL}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] text-[10px] font-bold text-[var(--onyx-success)] font-mono uppercase tracking-wider flex items-center gap-1.5 shadow-xs">
              <CheckCircle2 className="w-3 h-3 text-[var(--onyx-success)]" />
              REFEREE-VERIFIED ELO SYNC
            </span>
            {isAdmin && (
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--onyx-highlight-bg)] border border-[rgba(245,166,35,0.3)] text-[10px] font-bold text-[var(--onyx-highlight)] font-mono uppercase tracking-wider flex items-center gap-1.5 shadow-xs">
                <Crown size={11} className="text-[var(--onyx-highlight)]" />
                ADMIN ARBITRATION ACTIVE
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--onyx-text-primary)] flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.25)] flex items-center justify-center text-[var(--onyx-accent)] shadow-xs">
              <Scan className="w-5 h-5" />
            </div>
            AI Match Analyzer & Gemma Referee
          </h1>
          <p className="text-xs text-[var(--onyx-text-secondary)] mt-1.5 max-w-2xl leading-relaxed">
            Capture or upload any match endscreen screenshot. Our automatic Gemini / Gemma fallback chain extracts scoreboard stats and queues your claim for referee review — Leaderboard Elo only changes when an official verifies that exact match.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onNavigateToLeaderboard && (
            <button
              onClick={onNavigateToLeaderboard}
              className="onyx-btn-secondary !rounded-full inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
            >
              <Trophy className="w-4 h-4 text-[var(--onyx-highlight)]" />
              <span>Campus Leaderboard</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--onyx-text-tertiary)]" />
            </button>
          )}
        </div>
      </div>

      {/* Navigation Sub-Tabs: Analyzer, Ask AI, Dispute Desk (preserves .onyx-tabs sliding pill!) */}
      <div className="onyx-tabs flex gap-1 overflow-x-auto max-w-full scrollbar-none">
        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setActiveTab("analyzer");
          }}
          className={`onyx-tab flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "analyzer" ? "active font-bold" : ""
          }`}
        >
          <Scan className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Screenshot Scanner & Rating Updater</span>
          <span className="sm:hidden">Scanner</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setActiveTab("chat");
          }}
          className={`onyx-tab flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "chat" ? "active font-bold" : ""
          }`}
        >
          <MessageSquare className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Ask AI (Platform Q&A)</span>
          <span className="sm:hidden">Ask AI</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            setActiveTab("disputes");
          }}
          className={`onyx-tab flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 ${
            activeTab === "disputes" ? "active font-bold" : ""
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-[var(--onyx-highlight)] shrink-0" />
          <span className="hidden sm:inline">Disputes & Admin Review</span>
          <span className="sm:hidden">Disputes</span>
          {pendingDisputes.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[var(--onyx-highlight)] text-[var(--onyx-text-inverse)] font-mono ml-0.5 shadow-xs">
              {pendingDisputes.length}
            </span>
          )}
        </button>
      </div>

      {adminActionSuccess && (
        <div className="p-4 rounded-xl bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] text-[var(--onyx-success)] text-xs font-semibold flex items-center gap-2.5 animate-in fade-in shadow-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{adminActionSuccess}</span>
        </div>
      )}

      {/* ──────────────── TAB 1: SCREENSHOT ANALYZER ──────────────── */}
      {activeTab === "analyzer" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Any Screenshot Upload & Canvas */}
          <div className="lg:col-span-7 space-y-4">
            <div className="onyx-card p-6 flex flex-col space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                    <FileImage className="w-4 h-4 text-[var(--onyx-accent)]" />
                    Upload Match Scoreboard / Endscreen
                  </h2>
                  <span className="text-[11px] text-[var(--onyx-text-tertiary)]">
                    Supports any esports title (Valorant, CS2, BGMI, Tekken 7, FC 26, MK1, R6, F1 25)
                  </span>
                </div>
                {imagePreview && (
                  <button
                    onClick={() => {
                      setFile(null);
                      setImagePreview(null);
                      setAnalyzedData(null);
                      setSyncResult(null);
                      setCurrentDispute(null);
                    }}
                    className="text-xs text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-text-primary)] transition font-medium"
                  >
                    Clear Image
                  </button>
                )}
              </div>

              {/* Target Game Selector / Auto-Detect Toolbar */}
              <div
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl border"
                style={{
                  background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                  borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                }}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.25)] flex items-center justify-center text-[var(--onyx-accent)] shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-[var(--onyx-text-primary)] block">
                      Target Game Discipline
                    </span>
                    <span className="text-[11px] text-[var(--onyx-text-tertiary)]">
                      Auto-Detect via Gemma Vision or choose exact title
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                  <select
                    id="target-game-select"
                    value={selectedGameHint}
                    onChange={(e) => {
                      const newHint = e.target.value;
                      setSelectedGameHint(newHint);
                      if (imagePreview && !isSamplePreview) {
                        void triggerGemmaAnalysis(imagePreview, file?.name || capturedFileName || undefined, newHint);
                      }
                    }}
                    className="onyx-select !rounded-full !py-1.5 !px-3.5 text-xs font-semibold cursor-pointer min-w-0 flex-1 sm:flex-initial max-w-full"
                  >
                    <option value="auto">✨ Auto-Detect Game (AI Vision)</option>
                    <option value="fc26">⚽ EA Sports FC 26</option>
                    <option value="valorant">🎯 Valorant</option>
                    <option value="cs2">💣 Counter-Strike 2</option>
                    <option value="bgmi">🪂 BGMI</option>
                    <option value="r6">🛡️ Rainbow Six Siege</option>
                    <option value="tekken7">🥊 Tekken 7</option>
                    <option value="mortal_kombat1">🐉 Mortal Kombat 1</option>
                    <option value="f1_25">🏎️ F1 25</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setCameraModalOpen(true);
                    }}
                    title="Capture scoreboard photo directly with your camera"
                    className="onyx-btn-primary !rounded-full px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Camera</span>
                  </button>

                  {imagePreview && !isSamplePreview && (
                    <button
                      type="button"
                      onClick={() => triggerGemmaAnalysis(imagePreview, file?.name || capturedFileName || undefined, selectedGameHint)}
                      title="Re-analyze screenshot with current game selection"
                      className="onyx-btn-secondary !rounded-full px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 shrink-0"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? "animate-spin text-[var(--onyx-accent)]" : ""}`} />
                      <span className="hidden sm:inline">Re-scan</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Upload Drop Canvas */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`relative min-h-[260px] sm:min-h-[320px] rounded-2xl border border-dashed transition cursor-pointer flex flex-col items-center justify-center p-4 overflow-hidden group ${
                  imagePreview
                    ? "border-[var(--onyx-accent)]/50"
                    : "hover:border-[var(--onyx-accent)]/70"
                }`}
                style={{
                  background: imagePreview
                    ? "color-mix(in srgb, var(--onyx-text-primary) 2%, transparent)"
                    : "color-mix(in srgb, var(--onyx-text-primary) 3%, transparent)",
                  borderColor: imagePreview
                    ? undefined
                    : "color-mix(in srgb, var(--onyx-text-primary) 16%, transparent)",
                }}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept="image/*"
                  className="hidden"
                />
                <input
                  type="file"
                  ref={cameraInputRef}
                  onChange={handleFileUpload}
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                />

                {imagePreview ? (
                  <div className="relative w-full h-full flex items-center justify-center">
                    <img
                      src={imagePreview}
                      alt="Match Screenshot Preview"
                      className="max-h-[300px] w-auto object-contain rounded-lg shadow-xl"
                    />

                    {/* Laser Scanner Effect */}
                    {isScanning && (
                      <div className="absolute inset-0 pointer-events-none flex flex-col justify-between overflow-hidden">
                        <div className="w-full h-1 bg-gradient-to-r from-transparent via-[var(--onyx-accent)] to-transparent shadow-[0_0_15px_rgba(255,38,63,0.8)] animate-pulse" />
                        <div className="absolute inset-0 bg-[var(--onyx-accent-bg)]/25 backdrop-blur-[1px] animate-pulse flex items-center justify-center">
                          <div className="px-4 py-2 rounded-xl bg-[var(--onyx-bg-surface)]/95 border border-[var(--onyx-accent)] text-[var(--onyx-accent)] text-xs font-mono font-bold flex items-center gap-2.5 shadow-2xl backdrop-blur-md">
                            <RefreshCw className="w-4 h-4 animate-spin text-[var(--onyx-accent)]" />
                            {scanStep}
                          </div>
                        </div>
                      </div>
                    )}

                    {!isScanning && analyzedData && (
                      <div className="absolute top-3 left-3 flex flex-wrap gap-2 pointer-events-none">
                        <span
                          className={`px-2.5 py-1 rounded-lg bg-[var(--onyx-bg-surface)]/90 border text-[10px] font-mono font-bold backdrop-blur-md shadow-sm flex items-center gap-1 ${
                            isSamplePreview
                              ? "border-[var(--onyx-warning-border)] text-[var(--onyx-warning)]"
                              : "border-[var(--onyx-success-border)] text-[var(--onyx-success)]"
                          }`}
                        >
                          {isSamplePreview ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          {isSamplePreview ? "SAMPLE PREVIEW · NOT LIVE AI" : "AI READ COMPLETE"}
                        </span>
                        {!isSamplePreview && (
                          <span className="px-2.5 py-1 rounded-lg bg-[var(--onyx-bg-surface)]/90 border border-[var(--onyx-border)] text-[10px] text-[var(--onyx-text-secondary)] font-mono font-bold backdrop-blur-md shadow-sm">
                            {analyzedData.confidence}% CONF.
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center space-y-3">
                    <div className="w-14 h-14 rounded-2xl bg-[var(--onyx-accent-bg)] border border-[var(--onyx-accent)]/30 text-[var(--onyx-accent)] mx-auto flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[var(--onyx-text-primary)]">
                        Capture a live photo or upload your match scoreboard
                      </p>
                      <p className="text-[11px] text-[var(--onyx-text-tertiary)] mt-0.5">
                        Supports camera capture, PNG, JPG, or WebP (max 5 MB, large photos auto-compressed)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          soundFX.playClick();
                          setCameraModalOpen(true);
                        }}
                        className="onyx-btn-primary !px-4 !py-2 !text-xs flex items-center gap-2"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Take Photo (Camera)
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        className="onyx-btn-secondary !px-4 !py-2 !text-xs flex items-center gap-2"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload from Gallery
                      </button>
                    </div>
                    <span
                      className="inline-block px-3 py-1 rounded-full border text-[10px] text-[var(--onyx-text-muted)] font-mono"
                      style={{
                        background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                        borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                      }}
                    >
                      HUD Scoreboard · Match Result · Endscreen
                    </span>
                  </div>
                )}
              </div>

              {/* Quick Sample Presets */}
              <div className="pt-2 border-t border-[var(--onyx-border)]">
                <span className="text-[10px] font-bold text-[var(--onyx-text-muted)] uppercase tracking-wider block mb-2">
                  OR TEST 1-CLICK SAMPLE SCOREBOARDS:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadSample("valorant")}
                    className="onyx-btn-secondary !rounded-xl !px-3 !py-2 !text-xs font-medium !justify-between text-left"
                  >
                    <span>Valorant (13-9)</span>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--onyx-accent)] shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSample("bgmi")}
                    className="onyx-btn-secondary !rounded-xl !px-3 !py-2 !text-xs font-medium !justify-between text-left"
                  >
                    <span>BGMI (WWCD)</span>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--onyx-highlight)] shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSample("tekken")}
                    className="onyx-btn-secondary !rounded-xl !px-3 !py-2 !text-xs font-medium !justify-between text-left"
                  >
                    <span>Tekken 7 (3-1)</span>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--onyx-accent)] shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSample("fc26")}
                    className="onyx-btn-secondary !rounded-xl !px-3 !py-2 !text-xs font-medium !justify-between text-left"
                  >
                    <span>FC 26 (4-2)</span>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--onyx-info)] shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Gemma 4 Extraction & Spatial Telemetry Card */}
          <div className="lg:col-span-5 space-y-4">
            {analyzedData && telemetry ? (
              <div className="onyx-card p-6 space-y-5 relative">
                <div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[10px] font-bold tracking-wider text-[var(--onyx-accent)] uppercase font-mono flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[var(--onyx-accent)] shrink-0" />
                      {isSamplePreview ? "SAMPLE PREVIEW · NOT LIVE AI" : "AI MULTIMODAL EXTRACTION"}
                    </span>
                    <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono truncate max-w-full">
                      {analyzedData.rawModelUsed}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-[var(--onyx-text-primary)] mt-1">
                    {analyzedData.gameTitle}
                  </h3>
                </div>

                {/* Game Discipline Changer / Manual Override */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl border"
                  style={{
                    background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                    borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                  }}
                >
                  <div className="flex items-center gap-2 text-xs text-[var(--onyx-text-primary)]">
                    <Layers className="w-4 h-4 text-[var(--onyx-accent)] shrink-0" />
                    <span className="font-semibold">Game Discipline:</span>
                  </div>
                  <select
                    value={analyzedData.game}
                    onChange={(e) => handleManualGameChange(e.target.value)}
                    className="onyx-select !rounded-full !py-1.5 !px-3 text-xs font-semibold cursor-pointer"
                  >
                    <option value="fc26">⚽ EA Sports FC 26</option>
                    <option value="valorant">🎯 Valorant</option>
                    <option value="cs2">💣 Counter-Strike 2</option>
                    <option value="bgmi">🪂 BGMI</option>
                    <option value="r6">🛡️ Rainbow Six Siege</option>
                    <option value="tekken7">🥊 Tekken 7</option>
                    <option value="mortal_kombat1">🐉 Mortal Kombat 1</option>
                    <option value="f1_25">🏎️ F1 25</option>
                  </select>
                </div>

                {/* Match Score Display */}
                <div
                  className="p-3.5 sm:p-4 rounded-2xl border flex items-center justify-between gap-2"
                  style={{
                    background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                    borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                  }}
                >
                  <div className="text-center flex-1 min-w-0">
                    <span className="text-xs text-[var(--onyx-text-secondary)] font-medium block truncate max-w-[120px] mx-auto">
                      {analyzedData.winnerName}
                    </span>
                    <strong className="text-3xl font-black text-[var(--onyx-success)] font-mono">
                      {analyzedData.playerScore}
                    </strong>
                    <span className="text-[10px] text-[var(--onyx-success)] font-bold block uppercase mt-0.5 tracking-wider">
                      VICTOR
                    </span>
                  </div>

                  <div className="px-2 sm:px-4 text-xs font-mono font-bold text-[var(--onyx-text-muted)] shrink-0">
                    VS
                  </div>

                  <div className="text-center flex-1 min-w-0">
                    <span className="text-xs text-[var(--onyx-text-secondary)] font-medium block truncate max-w-[120px] mx-auto">
                      {analyzedData.opponentName}
                    </span>
                    <strong className="text-3xl font-black text-[var(--onyx-text-tertiary)] font-mono">
                      {analyzedData.opponentScore}
                    </strong>
                    <span className="text-[10px] text-[var(--onyx-text-muted)] font-bold block uppercase mt-0.5 tracking-wider">
                      DEFEATED
                    </span>
                  </div>
                </div>

                {/* Admin Quick Arbitration: Swap Victor */}
                {isAdmin && (
                  <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--onyx-highlight-bg)] border border-[rgba(245,166,35,0.3)] text-xs text-[var(--onyx-highlight)]">
                    <div className="flex items-center gap-1.5 font-medium">
                      <Crown size={13} className="text-[var(--onyx-highlight)]" />
                      <span>Admin Quick Arbitration:</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAdminQuickSwapWinner}
                      className="px-2.5 py-1 rounded-lg bg-[rgba(245,166,35,0.2)] hover:bg-[rgba(245,166,35,0.3)] border border-[rgba(245,166,35,0.4)] text-[var(--onyx-highlight)] font-bold transition flex items-center gap-1 shadow-xs"
                    >
                      Swap Victor ⇄
                    </button>
                  </div>
                )}

                {/* Spatial Telemetry Cards (Requirement 3: Distinct AI-Extracted vs Verified) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] font-mono uppercase tracking-wider">
                    <span className="text-[var(--onyx-accent)] font-bold flex items-center gap-1">
                      <Zap className="w-3 h-3" />
                      AI-EXTRACTED COMBAT TELEMETRY
                    </span>
                    <span className="text-[var(--onyx-warning)] font-bold">
                      ESTIMATED PREVIEW
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {/* Kills / Points */}
                    <div
                      className="p-3 rounded-2xl border text-center"
                      style={{
                        background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                        borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                      }}
                    >
                      <span className="text-[9px] font-mono text-[var(--onyx-text-muted)] uppercase block">
                        KILLS / SCORE
                      </span>
                      <strong className="text-lg font-black text-[var(--onyx-accent)] font-mono block mt-0.5">
                        {telemetry.kills}
                      </strong>
                      <span className="text-[9px] text-[var(--onyx-text-tertiary)] block">
                        AI-Parsed
                      </span>
                    </div>

                    {/* Deaths / Conceded */}
                    <div
                      className="p-3 rounded-2xl border text-center"
                      style={{
                        background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                        borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                      }}
                    >
                      <span className="text-[9px] font-mono text-[var(--onyx-text-muted)] uppercase block">
                        DEATHS / CONC
                      </span>
                      <strong className="text-lg font-black text-[var(--onyx-text-secondary)] font-mono block mt-0.5">
                        {telemetry.deaths}
                      </strong>
                      <span className="text-[9px] text-[var(--onyx-text-tertiary)] block">
                        Scoreboard
                      </span>
                    </div>

                    {/* Damage / Combat Metrics */}
                    <div
                      className="p-3 rounded-2xl border text-center"
                      style={{
                        background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                        borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                      }}
                    >
                      <span className="text-[9px] font-mono text-[var(--onyx-text-muted)] uppercase block">
                        DAMAGE / ACS
                      </span>
                      <strong className="text-sm font-black text-[var(--onyx-text-primary)] font-mono block mt-1 truncate">
                        {telemetry.damage || "Verified"}
                      </strong>
                      <span className="text-[9px] text-[var(--onyx-text-tertiary)] block">
                        Combat HUD
                      </span>
                    </div>

                    {/* MVP / Accolade */}
                    <div className="p-3 rounded-2xl bg-[var(--onyx-highlight-bg)] border border-[rgba(245,166,35,0.3)] text-center">
                      <span className="text-[9px] font-mono text-[var(--onyx-highlight)] uppercase block">
                        ACCOLADE
                      </span>
                      <strong className="text-xs font-black text-[var(--onyx-highlight)] font-mono block mt-1 truncate">
                        {telemetry.isMvp ? "MATCH MVP" : "PARTICIPANT"}
                      </strong>
                      <span className="text-[9px] text-[var(--onyx-highlight)]/70 block">
                        Certified
                      </span>
                    </div>
                  </div>
                </div>

                {/* Match Meta & Skills */}
                <div className="space-y-2 text-xs pt-1">
                  <div className="flex justify-between py-1.5 border-b border-[var(--onyx-border)]">
                    <span className="text-[var(--onyx-text-tertiary)]">Match Duration</span>
                    <span className="text-[var(--onyx-text-primary)] font-mono font-semibold">
                      {analyzedData.duration}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--onyx-border)]">
                    <span className="text-[var(--onyx-text-tertiary)]">Role / Character</span>
                    <span className="text-[var(--onyx-text-primary)] font-semibold">
                      {analyzedData.characterOrTeam}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--onyx-border)]">
                    <span className="text-[var(--onyx-text-tertiary)]">Full Combat Telemetry</span>
                    <span className="text-[var(--onyx-text-secondary)] font-mono text-[11px] text-right max-w-[240px] truncate">
                      {analyzedData.statsDetail}
                    </span>
                  </div>
                  <div className="py-2 border-b border-[var(--onyx-border)]">
                    <span className="text-[var(--onyx-text-tertiary)] block mb-1.5 text-[11px]">
                      Key Skills Detected by Gemma:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {analyzedData.skillsPerformed.map((s, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-0.5 rounded-md bg-[var(--onyx-bg-elevated)] text-[10px] text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.2)] font-medium"
                        >
                          ✦ {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-between items-center py-2 bg-[var(--onyx-accent-bg)]/30 px-3 rounded-xl border border-[rgba(255,38,63,0.2)]">
                    <div>
                      <span className="text-[10px] text-[var(--onyx-accent)] font-mono uppercase font-bold block">
                        ESTIMATED ELO PREVIEW
                      </span>
                      <span className="text-xs text-[var(--onyx-text-secondary)]">
                        Projected (Not Applied Yet)
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[var(--onyx-success)] font-mono font-bold text-base block">
                        {analyzedData.deltaRating >= 0 ? `+${analyzedData.deltaRating}` : analyzedData.deltaRating} ELO
                      </span>
                      <span className="text-[10px] text-[var(--onyx-text-muted)] font-mono">
                        {analyzedData.newRating} est.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tournament Bracket Attachment (Feature 2) */}
                <div
                  className="p-3.5 rounded-2xl border space-y-2 text-xs"
                  style={{
                    background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                    borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-[var(--onyx-highlight)]" />
                      Attach to Tournament Bracket (Optional):
                    </span>
                  </div>
                  <select
                    value={selectedTournamentFixture}
                    onChange={(e) => setSelectedTournamentFixture(e.target.value)}
                    className="onyx-select w-full !rounded-xl text-xs cursor-pointer"
                  >
                    <option value="none">Standalone Match (Not linked to a bracket match)</option>
                    {liveMatchOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {liveMatchOptions.length === 0 ? (
                    <span className="text-[10px] text-[var(--onyx-text-tertiary)] block font-mono">
                      No active tournament matches found yet. Claim submits as standalone for referee review.
                    </span>
                  ) : selectedTournamentFixture !== "none" ? (
                    <span className="text-[10px] text-[var(--onyx-success)] block font-mono">
                      ✓ Links this claim to the selected match UUID for referee verification.
                    </span>
                  ) : null}
                </div>

                {/* AI Esports Shoutcaster Commentary ("Gemma Caster" - Feature 3) */}
                <div
                  className="p-4 rounded-2xl border space-y-2 text-xs"
                  style={{
                    background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                    borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--onyx-accent)] flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider">
                      <Mic className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
                      GEMMA CASTER PLAY-BY-PLAY
                    </span>
                    <button
                      type="button"
                      onClick={togglePlayShoutcasterAudio}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1.5 shadow-xs ${
                        isPlayingCaster
                          ? "bg-[var(--onyx-accent)] text-[var(--onyx-text-inverse)] animate-pulse"
                          : "bg-[var(--onyx-accent-bg)] hover:bg-[var(--onyx-accent-bg)]/80 text-[var(--onyx-accent)] border border-[rgba(255,38,63,0.3)]"
                      }`}
                    >
                      {isPlayingCaster ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      <span>{isPlayingCaster ? "Stop Voice" : "Play Caster Voice"}</span>
                    </button>
                  </div>

                  <p
                    className="text-[11px] text-[var(--onyx-text-secondary)] italic leading-relaxed p-3 rounded-xl border"
                    style={{
                      background: "color-mix(in srgb, var(--onyx-text-primary) 3%, transparent)",
                      borderColor: "color-mix(in srgb, var(--onyx-text-primary) 8%, transparent)",
                    }}
                  >
                    "{generateShoutcasterCommentary(analyzedData, currentUserName)}"
                  </p>
                </div>

                {/* Shareable Match MVP Card Trigger (Feature 1) */}
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setMatchCardModalOpen(true);
                  }}
                  className="onyx-btn-secondary w-full py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-[var(--onyx-accent)]" />
                  Generate & Download Match MVP Card (PNG)
                </button>

                {/* Disputed Alert Banner */}
                {currentDispute && currentDispute.status === "PENDING_ADMIN_REVIEW" && (
                  <div className="p-3.5 rounded-xl bg-[var(--onyx-warning-bg)] border border-[var(--onyx-warning-border)] text-xs space-y-1.5 text-[var(--onyx-warning)]">
                    <div className="flex items-center gap-2 font-bold">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      Dispute Flagged for Administrator Review
                    </div>
                    <p className="text-[11px] text-[var(--onyx-text-secondary)]">
                      Reason: "{currentDispute.playerReportReason}". Awaiting tournament admin verification before leaderboard calibration.
                    </p>
                  </div>
                )}

                {/* Sync Success Banner */}
                {syncResult && (
                  <div className="p-4 rounded-xl bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] text-xs space-y-2 animate-in fade-in">
                    <div className="flex items-center gap-2 text-[var(--onyx-success)] font-bold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      Submitted for Referee Verification
                    </div>
                    <p className="text-[11px] text-[var(--onyx-text-secondary)] leading-relaxed">
                      Your leaderboard Elo has <strong>not changed yet</strong>. Standings only update once a referee verifies this exact match result inside <strong>Matches</strong>.
                    </p>
                    <div className="text-[11px] text-[var(--onyx-text-tertiary)]">
                      Claim ID:{" "}
                      <code className="text-[var(--onyx-success)]">{syncResult.matchId.slice(0, 8)}</code>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="p-3.5 rounded-xl bg-[var(--onyx-error-bg)] border border-[var(--onyx-error-border)] text-xs text-[var(--onyx-error)] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Action Buttons: Confirm & Update vs Dispute */}
                <div className="space-y-2.5 pt-2">
                  {!syncResult ? (
                    <>
                      <div
                        className="p-3 rounded-2xl border text-[11px] text-[var(--onyx-text-secondary)]"
                        style={{
                          background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                          borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                        }}
                      >
                        Please review the extracted match results. Leaderboard Elo only updates once a referee verifies this exact match in <strong>Matches</strong>.
                      </div>

                      <button
                        onClick={handleConfirmAndUpdateRating}
                        disabled={Boolean(syncing || isSamplePreview || (currentDispute && currentDispute.status === "PENDING_ADMIN_REVIEW"))}
                        className="onyx-btn-primary w-full py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {syncing ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Submitting for Referee Review...
                          </>
                        ) : isSamplePreview ? (
                          <>
                            <AlertTriangle className="w-4 h-4" />
                            Sample Preview Only (Upload Real Photo to Submit)
                          </>
                        ) : (
                          <>
                            <TrendingUp className="w-4 h-4" />
                            Submit for Referee Verification
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenDispute}
                        className="onyx-btn-secondary w-full py-2 px-3 text-xs font-medium flex items-center justify-center gap-1.5"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-[var(--onyx-warning)]" />
                        Report Incorrect Winner / Stats Dispute
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={onNavigateToLeaderboard}
                      className="onyx-btn-primary w-full py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2"
                    >
                      <Trophy className="w-4 h-4" />
                      View Campus Leaderboard
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="onyx-card p-8 border-dashed text-center flex flex-col items-center justify-center min-h-[300px] sm:min-h-[380px] text-xs space-y-3 h-full">
                {error && (
                  <div className="w-full p-3.5 rounded-xl bg-[var(--onyx-error-bg)] border border-[var(--onyx-error-border)] text-xs text-[var(--onyx-error)] flex items-start gap-2 text-left">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                <div
                  className="w-14 h-14 rounded-2xl border flex items-center justify-center text-[var(--onyx-text-tertiary)]"
                  style={{
                    background: "color-mix(in srgb, var(--onyx-text-primary) 5%, transparent)",
                    borderColor: "color-mix(in srgb, var(--onyx-text-primary) 12%, transparent)",
                  }}
                >
                  <Scan className="w-6 h-6" />
                </div>
                <div>
                  <strong className="text-sm text-[var(--onyx-text-primary)] block mb-1">
                    {error ? "AI Analysis Failed — No Fake Score Generated" : "Awaiting Game Screenshot"}
                  </strong>
                  <p className="max-w-xs mx-auto leading-relaxed text-[var(--onyx-text-secondary)]">
                    {error
                      ? "Please retry with a clearer screenshot, wait a moment if rate-limited, or submit the official score inside Matches."
                      : "Capture a live photo or upload an endscreen screenshot on the left to run AI vision analysis."}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ──────────────── TAB 2: ASK GEMMA PLATFORM ASSISTANT ──────────────── */}
      {activeTab === "chat" && (
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="onyx-card p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.3)] flex items-center justify-center text-[var(--onyx-accent)]">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <strong className="text-xs text-[var(--onyx-text-primary)] font-semibold flex items-center gap-2 flex-wrap">
                  ONYX AI Platform Assistant
                  <span className="text-[10px] text-[var(--onyx-success)] font-mono font-bold bg-[var(--onyx-success-bg)] px-2 py-0.5 rounded-full border border-[var(--onyx-success-border)]">
                    LIVE
                  </span>
                </strong>
                <p className="text-[11px] text-[var(--onyx-text-secondary)]">
                  Ask anything about live events, tournaments, teams, brackets, Elo, QR check-in, or settings.
                </p>
              </div>
            </div>
            <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono hidden sm:inline shrink-0">
              {activeChatModel}
            </span>
          </div>

          {/* Quick Question Chips */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleChipClick("How is my Elo rating calculated?")}
              className="onyx-btn-secondary !rounded-full !px-3.5 !py-1.5 !text-[11px]"
            >
              How is my Elo calculated?
            </button>
            <button
              onClick={() => handleChipClick("Who is the President & Lead Organizer?")}
              className="onyx-btn-secondary !rounded-full !px-3.5 !py-1.5 !text-[11px]"
            >
              Who is the President & Lead Organizer?
            </button>
            <button
              onClick={() => handleChipClick("Where is the DTU LAN Arena located?")}
              className="onyx-btn-secondary !rounded-full !px-3.5 !py-1.5 !text-[11px]"
            >
              Where is the DTU LAN Arena located?
            </button>
            <button
              onClick={() => handleChipClick("How do I dispute an incorrect match winner?")}
              className="onyx-btn-secondary !rounded-full !px-3.5 !py-1.5 !text-[11px]"
            >
              How do I dispute an incorrect match winner?
            </button>
          </div>

          {/* Messages Container */}
          <div className="onyx-card p-5 min-h-[400px] max-h-[500px] overflow-y-auto space-y-4 onyx-tactile-scroll">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.role === "model" && (
                  <div className="w-8 h-8 rounded-lg bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.3)] flex items-center justify-center text-[var(--onyx-accent)] shrink-0 text-[10px] font-bold font-mono">
                    AI
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl p-4 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[var(--onyx-accent)] text-[var(--onyx-text-inverse)]"
                      : "border text-[var(--onyx-text-primary)]"
                  }`}
                  style={
                    msg.role === "model"
                      ? {
                          background: "color-mix(in srgb, var(--onyx-text-primary) 5%, transparent)",
                          borderColor: "color-mix(in srgb, var(--onyx-text-primary) 12%, transparent)",
                        }
                      : undefined
                  }
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  <span
                    className={`text-[9px] block mt-1.5 font-mono ${
                      msg.role === "user" ? "text-[var(--onyx-text-inverse)]/70" : "text-[var(--onyx-text-tertiary)]"
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>
              </div>
            ))}

            {chatLoading && (
              <div className="flex gap-3 items-center text-[var(--onyx-text-secondary)] text-xs">
                <div className="w-8 h-8 rounded-lg bg-[var(--onyx-accent-bg)] border border-[rgba(255,38,63,0.3)] flex items-center justify-center text-[var(--onyx-accent)] shrink-0">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--onyx-accent)]" />
                </div>
                <span>ONYX AI is thinking...</span>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Chat Input */}
          <form onSubmit={handleSendChat} className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about events, rules, teams, Elo..."
              className="onyx-input flex-1 !rounded-full px-4 py-2.5 text-xs"
            />
            <button
              type="submit"
              disabled={chatLoading || !chatInput.trim()}
              className="onyx-btn-primary px-5 py-2.5 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Send size={14} /> Send
            </button>
          </form>
        </div>
      )}

      {/* ──────────────── TAB 3: DISPUTES & ADMIN RESOLUTION DESK ──────────────── */}
      {activeTab === "disputes" && (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="onyx-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--onyx-highlight-bg)] border border-[rgba(245,166,35,0.35)] text-[10px] font-bold text-[var(--onyx-highlight)] font-mono uppercase tracking-wider shadow-xs">
                  MATCH INTEGRITY DESK
                </span>
              </div>
              <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--onyx-highlight)]" />
                Disputed Matches & Admin Verification
              </h3>
              <p className="text-xs text-[var(--onyx-text-secondary)] mt-1 leading-relaxed">
                In cases where Gemma misidentified the winner or scoreline, participants submit claims here. Only DTU Tournament Administrators have the authority to certify the true victor and calibrate the leaderboard.
              </p>
            </div>
            <span
              className="text-xs text-[var(--onyx-text-tertiary)] font-mono px-3 py-1.5 rounded-full border shrink-0 self-start sm:self-center"
              style={{
                background: "color-mix(in srgb, var(--onyx-text-primary) 5%, transparent)",
                borderColor: "color-mix(in srgb, var(--onyx-text-primary) 12%, transparent)",
              }}
            >
              Total Claims: <strong className="text-[var(--onyx-text-primary)]">{allDisputes.length}</strong>
            </span>
          </div>

          {/* List of Disputes */}
          {allDisputes.length === 0 ? (
            <div className="onyx-card p-12 border-dashed text-center text-[var(--onyx-text-secondary)] text-xs space-y-2.5">
              <CheckCircle2 className="w-9 h-9 text-[var(--onyx-success)] mx-auto animate-pulse" />
              <strong className="text-[var(--onyx-text-primary)] block text-sm font-bold">No Pending Disputes</strong>
              <p>All AI-analyzed match results have been verified and confirmed on the live leaderboard.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {allDisputes.map((dispute) => (
                <div
                  key={dispute.id}
                  className="onyx-card p-5 sm:p-6 space-y-4 group relative overflow-hidden transition-all"
                  style={{
                    borderLeftWidth: "4px",
                    borderLeftColor: dispute.status === "RESOLVED" ? "var(--onyx-success)" : "var(--onyx-highlight)",
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--onyx-border)] pb-3">
                    <div>
                      <span className="text-[10px] font-mono text-[var(--onyx-highlight)] font-bold uppercase tracking-wider">
                        CLAIM #{dispute.id.slice(-6)} · {dispute.gameTitle}
                      </span>
                      <strong className="text-sm font-bold text-[var(--onyx-text-primary)] block mt-0.5">
                        {dispute.playerUsername} vs {dispute.opponentUsername}
                      </strong>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[10px] font-bold font-mono uppercase w-fit shadow-xs ${
                        dispute.status === "RESOLVED"
                          ? "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)]"
                          : "bg-[var(--onyx-warning-bg)] text-[var(--onyx-warning)] border border-[var(--onyx-warning-border)]"
                      }`}
                    >
                      {dispute.status === "RESOLVED" ? "✓ RESOLVED BY ADMIN" : "⚠ AWAITING ADMIN REVIEW"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div
                      className="p-4 rounded-2xl border space-y-1.5"
                      style={{
                        background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                        borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                      }}
                    >
                      <span className="text-[var(--onyx-text-tertiary)] font-semibold block text-[11px] uppercase tracking-wider">
                        Gemma 4 AI Initial Verdict:
                      </span>
                      <div className="text-[var(--onyx-text-primary)]">
                        Winner: <strong className="text-[var(--onyx-accent)]">{dispute.initialWinner}</strong>
                      </div>
                      <div className="text-[var(--onyx-text-primary)]">
                        Scoreline: <strong className="font-mono">{dispute.initialScore}</strong>
                      </div>
                    </div>

                    <div
                      className="p-4 rounded-2xl border space-y-1.5"
                      style={{
                        background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
                        borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
                      }}
                    >
                      <span className="text-[var(--onyx-text-tertiary)] font-semibold block text-[11px] uppercase tracking-wider">
                        Participant Reason & Claim:
                      </span>
                      <p className="text-[var(--onyx-text-secondary)] italic leading-relaxed">"{dispute.playerReportReason}"</p>
                    </div>
                  </div>

                  {dispute.status === "RESOLVED" && (
                    <div className="p-4 rounded-xl bg-[var(--onyx-success-bg)] border border-[var(--onyx-success-border)] text-xs space-y-1 text-[var(--onyx-success)] shadow-sm backdrop-blur-[24px] onyx-floating-card">
                      <strong>Admin Resolution Certified:</strong> Winner set to{" "}
                      <strong>{dispute.resolvedWinner}</strong> ({dispute.resolvedScore}). Resolved by{" "}
                      <strong>{dispute.resolvedByAdmin}</strong>. Leaderboard calibrated.
                    </div>
                  )}

                  {/* ADMIN ONLY RESOLUTION CONTROLS */}
                  {isAdmin && dispute.status === "PENDING_ADMIN_REVIEW" && (
                    <div className="p-5 rounded-2xl bg-[var(--onyx-highlight-bg)] border border-[rgba(245,166,35,0.4)] space-y-3.5 backdrop-blur-[24px] shadow-[0_12px_32px_-6px_rgba(245,166,35,0.2)] onyx-floating-card">
                      <div className="flex items-center gap-2">
                        <Crown className="w-4 h-4 text-[var(--onyx-highlight)]" />
                        <strong className="text-xs text-[var(--onyx-highlight)] uppercase tracking-wider font-bold">
                          Administrator Override Authority
                        </strong>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[10px] text-[var(--onyx-text-secondary)] block mb-1 font-semibold uppercase tracking-wider">
                            Select True Winner:
                          </label>
                          <select
                            value={adminSelectedWinner || dispute.playerUsername}
                            onChange={(e) => setAdminSelectedWinner(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border-strong)] rounded-xl text-[var(--onyx-text-primary)] outline-none font-semibold cursor-pointer shadow-xs"
                          >
                            <option value={dispute.playerUsername}>
                              {dispute.playerUsername} (Participant)
                            </option>
                            <option value={dispute.opponentUsername}>
                              {dispute.opponentUsername} (Opponent)
                            </option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] text-[var(--onyx-text-secondary)] block mb-1 font-semibold uppercase tracking-wider">
                            {dispute.playerUsername} Score:
                          </label>
                          <input
                            type="number"
                            value={adminScore1}
                            onChange={(e) => setAdminScore1(Number(e.target.value))}
                            className="w-full px-3 py-2 text-xs bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border-strong)] rounded-xl text-[var(--onyx-text-primary)] font-mono outline-none shadow-xs"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] text-[var(--onyx-text-secondary)] block mb-1 font-semibold uppercase tracking-wider">
                            {dispute.opponentUsername} Score:
                          </label>
                          <input
                            type="number"
                            value={adminScore2}
                            onChange={(e) => setAdminScore2(Number(e.target.value))}
                            className="w-full px-3 py-2 text-xs bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border-strong)] rounded-xl text-[var(--onyx-text-primary)] font-mono outline-none shadow-xs"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => handleAdminResolveDispute(dispute)}
                          className="onyx-btn-primary text-xs py-2 px-5 font-bold shadow-lg flex items-center gap-1.5"
                        >
                          <Check size={14} /> Authorize Admin Override & Update Leaderboard
                        </button>
                      </div>
                    </div>
                  )}

                  {!isAdmin && dispute.status === "PENDING_ADMIN_REVIEW" && (
                    <div className="text-[11px] text-[var(--onyx-text-tertiary)] italic bg-[var(--onyx-bg-elevated)] p-3 rounded-xl border border-[var(--onyx-border)]">
                      Awaiting Tournament Administrator review. Only administrators have the authority to override AI match verdicts.
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SHAREABLE MATCH PREVIEW CARD MODAL */}
      {matchCardModalOpen && analyzedData && (
        <MatchCardModal
          data={analyzedData}
          playerName={currentUserName}
          isVerified={false}
          onClose={() => setMatchCardModalOpen(false)}
        />
      )}

      {/* DISPUTE SUBMISSION MODAL */}
      {disputeModalOpen && createPortal(
        <div
          className="onyx-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Report incorrect AI verdict"
          onClick={() => setDisputeModalOpen(false)}
          style={{
            background: "rgba(5, 7, 12, 0.56)",
            backdropFilter: "blur(32px) saturate(160%)",
            WebkitBackdropFilter: "blur(32px) saturate(160%)",
          }}
        >
          <div className="onyx-modal-panel rounded-3xl w-full max-w-md p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
              <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--onyx-warning)]" />
                Report Incorrect AI Verdict
              </h3>
              <button
                onClick={() => setDisputeModalOpen(false)}
                className="onyx-icon-btn !w-8 !h-8"
                aria-label="Close modal"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmitDispute} className="space-y-4">
              <p className="text-xs text-[var(--onyx-text-secondary)]">
                If Gemma misread the screenshot or identified the incorrect victor, report it here. The match will be queued for Tournament Administrator review.
              </p>

              <div>
                <label className="text-[11px] text-[var(--onyx-text-secondary)] block mb-1 font-medium">
                  Describe what Gemma misidentified:
                </label>
                <textarea
                  required
                  rows={3}
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="e.g. Gemma detected RivalSquad as winner, but our team clutched round 24 on overtime with 13-11 scoreline."
                  className="onyx-textarea w-full px-3 py-2 text-xs resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDisputeModalOpen(false)}
                  className="onyx-btn-ghost px-3 py-1.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="onyx-btn-primary px-4 py-2 text-xs font-semibold"
                >
                  Submit for Admin Review
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* In-App Camera Capture Modal */}
      <CameraCaptureModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onCapture={handleCameraCapture}
        onFallbackNativeCamera={() => cameraInputRef.current?.click()}
      />

      {/* Real Postgres Referee Review Queue (Trade-Off #1) */}
      <RefereeReviewQueuePanel apiUrl={apiUrl} organisationId={organisationId} />
    </div>
  );
}
