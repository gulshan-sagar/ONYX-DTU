import { useState, useEffect } from "react";
import {
  Trophy,
  Swords,
  Sparkles,
  CheckCircle2,
  X,
  Target,
  Award,
  Users,
  Flame,
  TrendingUp,
  Check,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";

interface MatchFixture {
  id: string;
  matchNumber: number;
  round: string;
  participantA: { id: string; name: string; gamerTag?: string | null; seed?: number | null };
  participantB: { id: string; name: string; gamerTag?: string | null; seed?: number | null };
  actualWinnerId?: string | null;
}

interface PickemChallengeModalProps {
  isOpen: boolean;
  onClose: () => void;
  tournamentId: string;
  tournamentName: string;
  gameTitle: string;
  currentUserName?: string;
}

interface AnalystRank {
  rank: number;
  name: string;
  gamerTag: string;
  points: number;
  correctPicks: number;
  totalPicks: number;
  badge: string;
}

export function PickemChallengeModal({
  isOpen,
  onClose,
  tournamentId,
  tournamentName,
  gameTitle,
  currentUserName = "Player",
}: PickemChallengeModalProps) {
  const [activeTab, setActiveTab] = useState<"picks" | "leaderboard">("picks");
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [lockedIn, setLockedIn] = useState(false);

  // Sample bracket fixtures for the tournament
  const fixtures: MatchFixture[] = [
    {
      id: "qf1",
      matchNumber: 1,
      round: "Quarterfinals",
      participantA: { id: "p1", name: "Rohan Sharma", gamerTag: "ShadowStriker", seed: 1 },
      participantB: { id: "p2", name: "Kunal Verma", gamerTag: "BlazeWolf", seed: 8 },
      actualWinnerId: "p1",
    },
    {
      id: "qf2",
      matchNumber: 2,
      round: "Quarterfinals",
      participantA: { id: "p3", name: "Devansh Verma", gamerTag: "TekkenBeast", seed: 4 },
      participantB: { id: "p4", name: "Aman Gupta", gamerTag: "ThunderGod", seed: 5 },
      actualWinnerId: "p3",
    },
    {
      id: "qf3",
      matchNumber: 3,
      round: "Quarterfinals",
      participantA: { id: "p5", name: "Priya Nair", gamerTag: "CyberQueen", seed: 2 },
      participantB: { id: "p6", name: "Ananya Iyer", gamerTag: "FrostBite", seed: 7 },
      actualWinnerId: "p5",
    },
    {
      id: "qf4",
      matchNumber: 4,
      round: "Quarterfinals",
      participantA: { id: "p7", name: "Vikram Sethi", gamerTag: "TitanEcho", seed: 3 },
      participantB: { id: "p8", name: "Siddharth Das", gamerTag: "GhostDrift", seed: 6 },
      actualWinnerId: "p7",
    },
    {
      id: "sf1",
      matchNumber: 5,
      round: "Semifinals",
      participantA: { id: "p1", name: "Rohan Sharma", gamerTag: "ShadowStriker", seed: 1 },
      participantB: { id: "p3", name: "Devansh Verma", gamerTag: "TekkenBeast", seed: 4 },
      actualWinnerId: "p1",
    },
    {
      id: "sf2",
      matchNumber: 6,
      round: "Semifinals",
      participantA: { id: "p5", name: "Priya Nair", gamerTag: "CyberQueen", seed: 2 },
      participantB: { id: "p7", name: "Vikram Sethi", gamerTag: "TitanEcho", seed: 3 },
      actualWinnerId: "p5",
    },
    {
      id: "gf1",
      matchNumber: 7,
      round: "Grand Finals",
      participantA: { id: "p1", name: "Rohan Sharma", gamerTag: "ShadowStriker", seed: 1 },
      participantB: { id: "p5", name: "Priya Nair", gamerTag: "CyberQueen", seed: 2 },
      actualWinnerId: "p1",
    },
  ];

  const campusLeaderboard: AnalystRank[] = [
    { rank: 1, name: "Arjun Khanna", gamerTag: "ProphetX", points: 375, correctPicks: 7, totalPicks: 7, badge: "Grandmaster Scout" },
    { rank: 2, name: "Neha Gupta", gamerTag: "OracleQueen", points: 325, correctPicks: 6, totalPicks: 7, badge: "Master Analyst" },
    { rank: 3, name: currentUserName, gamerTag: "CampusPro", points: 275, correctPicks: 5, totalPicks: 7, badge: "Tactical Scout" },
    { rank: 4, name: "Varun Mehta", gamerTag: "ClutchSeeker", points: 250, correctPicks: 5, totalPicks: 7, badge: "Tactical Scout" },
    { rank: 5, name: "Meera Sen", gamerTag: "VoidWalker", points: 200, correctPicks: 4, totalPicks: 7, badge: "Apprentice" },
  ];

  // Load saved picks
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem(`onyx_pickem_${tournamentId}`);
      if (saved) {
        try {
          setPicks(JSON.parse(saved));
          setLockedIn(true);
        } catch {
          // ignore corrupted data
        }
      }
    }
  }, [tournamentId]);

  if (!isOpen) return null;

  const handleSelectWinner = (fixtureId: string, participantId: string) => {
    if (lockedIn) return;
    soundFX.playClick();
    setPicks((prev) => ({
      ...prev,
      [fixtureId]: participantId,
    }));
  };

  const handleLockIn = () => {
    soundFX.playPredict();
    setLockedIn(true);
    if (typeof window !== "undefined") {
      localStorage.setItem(`onyx_pickem_${tournamentId}`, JSON.stringify(picks));
    }
  };

  const handleUnlock = () => {
    soundFX.playClick();
    setLockedIn(false);
  };

  // Calculate stats
  let totalScore = 0;
  let correctCount = 0;
  fixtures.forEach((f) => {
    if (picks[f.id] && picks[f.id] === f.actualWinnerId) {
      correctCount += 1;
      const pts = f.round === "Grand Finals" ? 100 : f.round === "Semifinals" ? 50 : 25;
      totalScore += pts;
    }
  });

  return (
    <div
      className="modal-backdrop animate-in fade-in duration-200"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="app-modal max-w-3xl w-full p-6 sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pickem-modal-title"
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <span className="text-[10px] font-mono font-bold tracking-wider uppercase flex items-center gap-1.5 text-[var(--onyx-amber)]">
              <Target className="w-3.5 h-3.5" />
              CAMPUS BRACKET PREDICTOR
            </span>
            <h2 id="pickem-modal-title" className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--onyx-text-primary)] mt-1">
              {tournamentName} · Pick'em Challenge<span className="text-[var(--onyx-accent)]">.</span>
            </h2>
            <p className="text-xs text-[var(--onyx-text-secondary)] mt-1">
              Predict tournament match winners before brackets conclude. Climb the DTU Campus Analyst Leaderboard!
            </p>
          </div>
          <button
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)] transition"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-2 border-b border-[var(--onyx-border)] mb-5">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setActiveTab("picks");
            }}
            className={`pb-2.5 px-3 text-xs font-semibold transition border-b-2 ${
              activeTab === "picks"
                ? "border-[var(--onyx-accent)] text-[var(--onyx-accent)]"
                : "border-transparent text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)]"
            }`}
          >
            My Bracket Picks
          </button>
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setActiveTab("leaderboard");
            }}
            className={`pb-2.5 px-3 text-xs font-semibold transition border-b-2 flex items-center gap-1.5 ${
              activeTab === "leaderboard"
                ? "border-[var(--onyx-accent)] text-[var(--onyx-accent)]"
                : "border-transparent text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)]"
            }`}
          >
            <Trophy className="w-3.5 h-3.5 text-[var(--onyx-amber)]" />
            Campus Analyst Rankings
          </button>
        </div>

        {activeTab === "picks" ? (
          <div>
            {/* Scorecard Strip */}
            <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] mb-5 text-center">
              <div>
                <span className="text-[10px] text-[var(--onyx-text-tertiary)] uppercase tracking-wider block font-bold">
                  Your Points
                </span>
                <span className="text-xl font-extrabold text-[var(--onyx-amber)] font-mono">
                  {totalScore} PTS
                </span>
              </div>
              <div className="border-x border-[var(--onyx-border)]">
                <span className="text-[10px] text-[var(--onyx-text-tertiary)] uppercase tracking-wider block font-bold">
                  Accuracy
                </span>
                <span className="text-xl font-extrabold text-[var(--onyx-success)] font-mono">
                  {fixtures.length > 0
                    ? `${Math.round((correctCount / fixtures.length) * 100)}%`
                    : "0%"}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[var(--onyx-text-tertiary)] uppercase tracking-wider block font-bold">
                  Correct Picks
                </span>
                <span className="text-xl font-extrabold text-[var(--onyx-accent)] font-mono">
                  {correctCount} / {fixtures.length}
                </span>
              </div>
            </div>

            {/* Match Fixtures List */}
            <div className="space-y-3 max-h-[48vh] overflow-y-auto pr-1">
              {fixtures.map((fixture) => {
                const selectedId = picks[fixture.id];
                const isCorrect = selectedId && selectedId === fixture.actualWinnerId;
                const isEvaluated = Boolean(fixture.actualWinnerId);

                return (
                  <div
                    key={fixture.id}
                    className="p-3.5 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] hover:border-[var(--onyx-border-strong)] transition"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[var(--onyx-text-secondary)] mb-2.5">
                      <span className="font-semibold text-[var(--onyx-text-primary)]">
                        Match #{fixture.matchNumber} · {fixture.round}
                      </span>
                      {isEvaluated && selectedId && (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                            isCorrect
                              ? "bg-[var(--onyx-success-bg)] text-[var(--onyx-success)] border border-[var(--onyx-success-border)]"
                              : "bg-[var(--onyx-error-bg)] text-[var(--onyx-error)] border border-[var(--onyx-error-border)]"
                          }`}
                        >
                          {isCorrect ? (
                            <>
                              <Check className="w-3 h-3" /> Correct
                            </>
                          ) : (
                            "Missed"
                          )}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {/* Participant A */}
                      <button
                        type="button"
                        disabled={lockedIn}
                        onClick={() => handleSelectWinner(fixture.id, fixture.participantA.id)}
                        className={`p-2.5 rounded-lg border text-left transition flex items-center justify-between ${
                          selectedId === fixture.participantA.id
                            ? "bg-[var(--onyx-accent-bg)] border-[var(--onyx-accent)] text-[var(--onyx-text-primary)] shadow-sm"
                            : "bg-[var(--onyx-bg-surface)] border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] hover:border-[var(--onyx-border-strong)] hover:text-[var(--onyx-text-primary)]"
                        } ${lockedIn ? "cursor-default" : "cursor-pointer"}`}
                      >
                        <div>
                          <strong className="text-xs block font-bold text-[var(--onyx-text-primary)]">
                            {fixture.participantA.name}
                          </strong>
                          <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
                            Seed #{fixture.participantA.seed} · "{fixture.participantA.gamerTag}"
                          </span>
                        </div>
                        {selectedId === fixture.participantA.id && (
                          <span className="w-5 h-5 rounded-full bg-[var(--onyx-accent)] text-white flex items-center justify-center font-bold text-xs shrink-0">
                            ✓
                          </span>
                        )}
                      </button>

                      {/* Participant B */}
                      <button
                        type="button"
                        disabled={lockedIn}
                        onClick={() => handleSelectWinner(fixture.id, fixture.participantB.id)}
                        className={`p-2.5 rounded-lg border text-left transition flex items-center justify-between ${
                          selectedId === fixture.participantB.id
                            ? "bg-[var(--onyx-accent-bg)] border-[var(--onyx-accent)] text-[var(--onyx-text-primary)] shadow-sm"
                            : "bg-[var(--onyx-bg-surface)] border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] hover:border-[var(--onyx-border-strong)] hover:text-[var(--onyx-text-primary)]"
                        } ${lockedIn ? "cursor-default" : "cursor-pointer"}`}
                      >
                        <div>
                          <strong className="text-xs block font-bold text-[var(--onyx-text-primary)]">
                            {fixture.participantB.name}
                          </strong>
                          <span className="text-[10px] text-[var(--onyx-text-tertiary)] font-mono">
                            Seed #{fixture.participantB.seed} · "{fixture.participantB.gamerTag}"
                          </span>
                        </div>
                        {selectedId === fixture.participantB.id && (
                          <span className="w-5 h-5 rounded-full bg-[var(--onyx-accent)] text-white flex items-center justify-center font-bold text-xs shrink-0">
                            ✓
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Lock in Bar */}
            <div className="border-t border-[var(--onyx-border)] pt-4 flex items-center justify-between">
              <span className="text-xs text-[var(--onyx-text-secondary)]">
                {Object.keys(picks).length} of {fixtures.length} matches predicted
              </span>
              <div className="flex items-center gap-2">
                {lockedIn ? (
                  <button
                    type="button"
                    onClick={handleUnlock}
                    className="onyx-btn-secondary text-xs"
                  >
                    Edit Predictions
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleLockIn}
                    disabled={Object.keys(picks).length === 0}
                    className="onyx-btn-primary text-xs inline-flex items-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Lock In Predictions
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Campus Analyst Leaderboard */
          <div>
            <div className="p-3.5 rounded-xl bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-amber)]/30 mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-[var(--onyx-amber)]/15 border border-[var(--onyx-amber)]/30 text-[var(--onyx-amber)] flex items-center justify-center font-bold text-lg">
                  🏆
                </span>
                <div>
                  <strong className="text-xs text-[var(--onyx-text-primary)] block">
                    Campus Bracket Prediction League
                  </strong>
                  <span className="text-[11px] text-[var(--onyx-text-secondary)]">
                    Highest scoring scouts earn the DTU Esports Analyst Award!
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[var(--onyx-bg-surface)] text-[var(--onyx-amber)] border border-[var(--onyx-amber)]/30 text-[10px] font-mono font-bold">
                SEASON 2026
              </span>
            </div>

            <div className="divide-y divide-[var(--onyx-border)] max-h-[50vh] overflow-y-auto">
              {campusLeaderboard.map((user) => (
                <div
                  key={user.rank}
                  className={`py-3 px-3.5 rounded-lg flex items-center justify-between transition ${
                    user.name === currentUserName
                      ? "bg-[var(--onyx-accent-bg)] border border-[var(--onyx-accent)]/30"
                      : "hover:bg-[var(--onyx-bg-elevated)]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-mono font-bold text-xs ${
                        user.rank === 1
                          ? "bg-[var(--onyx-amber)] text-black"
                          : user.rank === 2
                          ? "bg-slate-300 text-slate-900"
                          : user.rank === 3
                          ? "bg-amber-700 text-white"
                          : "text-[var(--onyx-text-tertiary)]"
                      }`}
                    >
                      {user.rank}
                    </span>
                    <div>
                      <strong className="text-xs text-[var(--onyx-text-primary)] block">
                        {user.name}
                        {user.name === currentUserName && (
                          <span className="ml-1.5 text-[9px] text-[var(--onyx-accent)] uppercase font-mono font-bold">
                            (You)
                          </span>
                        )}
                      </strong>
                      <div className="flex items-center gap-2 text-[10px] text-[var(--onyx-text-secondary)]">
                        <span>"{user.gamerTag}"</span>
                        <span>·</span>
                        <span className="text-[var(--onyx-amber)] font-medium">{user.badge}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-sm font-bold font-mono text-[var(--onyx-amber)] block">
                      {user.points} PTS
                    </span>
                    <span className="text-[10px] text-[var(--onyx-text-tertiary)]">
                      {user.correctPicks}/{user.totalPicks} correct
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--onyx-border)] pt-4 flex justify-end">
              <button className="onyx-btn-primary text-xs" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
