import { useState } from "react";
import {
  Calculator,
  Swords,
  Trophy,
  Shield,
  Crosshair,
  Target,
  Flame,
  Gamepad2,
  Car,
  CheckCircle2,
  RefreshCw,
  Award,
  Zap,
  Plus,
  Minus,
  Trash2,
  TrendingUp,
  BarChart3,
  Info,
  Check,
} from "lucide-react";
import { soundFX } from "../audio/soundFX";
import { useTheme } from "../theme/ThemeContext";

type SupportedGame =
  | "valorant"
  | "cs2"
  | "bgmi"
  | "f1_25"
  | "r6_siege"
  | "tekken7"
  | "fc26"
  | "mortal_kombat1";

interface TactileSliderInputProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  hint?: string;
  icon?: React.ReactNode;
  onChange: (val: number) => void;
}

function TactileSliderInput({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  hint,
  icon,
  onChange,
}: TactileSliderInputProps) {
  const handleDecrement = () => {
    soundFX.playClick();
    onChange(Math.max(min, value - step));
  };

  const handleIncrement = () => {
    soundFX.playClick();
    onChange(Math.min(max, value + step));
  };

  return (
    <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] hover:border-[var(--onyx-border-strong)] transition-all space-y-2 shadow-[var(--onyx-shadow-card)]">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
          {icon && <span className="text-[var(--onyx-accent)]">{icon}</span>}
          <span>{label}</span>
        </label>
        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] text-[var(--onyx-text-primary)] shadow-inner">
          {value} {unit && <span className="text-[10px] text-[var(--onyx-text-secondary)] font-sans">{unit}</span>}
        </span>
      </div>

      {hint && (
        <p className="text-[10px] text-[var(--onyx-text-tertiary)] -mt-1 leading-tight">
          {hint}
        </p>
      )}

      <div className="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={handleDecrement}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="w-7 h-7 rounded-lg border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:border-[var(--onyx-border-strong)] active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all flex items-center justify-center shrink-0"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <div className="flex-1 relative flex items-center">
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full h-2 rounded-full appearance-none cursor-pointer bg-[var(--onyx-bg-base)] border border-[var(--onyx-border)] shadow-[inset_0_1px_3px_rgba(0,0,0,0.18)] accent-[var(--onyx-accent)] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={handleIncrement}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
          className="w-7 h-7 rounded-lg border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:border-[var(--onyx-border-strong)] active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all flex items-center justify-center shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>

        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const val = Number(e.target.value);
            if (!isNaN(val)) {
              onChange(Math.max(min, Math.min(max, val)));
            }
          }}
          className="onyx-input !h-7 !py-0 !px-1.5 w-16 text-center font-mono font-bold text-xs rounded-lg border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)]"
        />
      </div>
    </div>
  );
}

export function GameCalculatorsView() {
  const [activeGame, setActiveGame] = useState<SupportedGame>("valorant");
  const { setGameTheme } = useTheme();

  const handleGameChange = (game: SupportedGame) => {
    soundFX.playClick();
    setActiveGame(game);
    setGameTheme(game);
  };

  // Valorant Calculator States
  const [valRounds, setValRounds] = useState<number>(20);
  const [valDamage, setValDamage] = useState<number>(3100);
  const [valKills, setValKills] = useState<number>(22);
  const [valFirstBloods, setValFirstBloods] = useState<number>(4);
  const [valMultiKills, setValMultiKills] = useState<number>(3);
  const [valBannedMaps, setValBannedMaps] = useState<string[]>([]);

  const handleResetValorant = () => {
    soundFX.playClick();
    setValRounds(20);
    setValDamage(3100);
    setValKills(22);
    setValFirstBloods(4);
    setValMultiKills(3);
  };

  // CS2 Rating States
  const [csRounds, setCsRounds] = useState<number>(22);
  const [csKills, setCsKills] = useState<number>(20);
  const [csDeaths, setCsDeaths] = useState<number>(14);
  const [csAssists, setCsAssists] = useState<number>(5);
  const [csDamage, setCsDamage] = useState<number>(1980);
  const [csKastRounds, setCsKastRounds] = useState<number>(16);
  const [csBannedMaps, setCsBannedMaps] = useState<string[]>([]);

  const handleResetCS2 = () => {
    soundFX.playClick();
    setCsRounds(22);
    setCsKills(20);
    setCsDeaths(14);
    setCsAssists(5);
    setCsDamage(1980);
    setCsKastRounds(16);
  };

  // BGMI Multi-Team Calculator
  const [bgmiTeams, setBgmiTeams] = useState<
    Array<{ id: number; name: string; placement: number; kills: number }>
  >([
    { id: 1, name: "DTU Phoenix", placement: 1, kills: 11 },
    { id: 2, name: "Netaji Snipers", placement: 2, kills: 7 },
    { id: 3, name: "Vortex Gaming", placement: 3, kills: 5 },
    { id: 4, name: "Bawana Beasts", placement: 4, kills: 6 },
    { id: 5, name: "Delhi Gladiators", placement: 5, kills: 3 },
  ]);

  const handleResetBGMI = () => {
    soundFX.playClick();
    setBgmiTeams([
      { id: 1, name: "DTU Phoenix", placement: 1, kills: 11 },
      { id: 2, name: "Netaji Snipers", placement: 2, kills: 7 },
      { id: 3, name: "Vortex Gaming", placement: 3, kills: 5 },
      { id: 4, name: "Bawana Beasts", placement: 4, kills: 6 },
      { id: 5, name: "Delhi Gladiators", placement: 5, kills: 3 },
    ]);
  };

  const updateBgmiTeam = (id: number, field: "name" | "placement" | "kills", val: string | number) => {
    setBgmiTeams((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: val } : t))
    );
  };

  const removeBgmiTeam = (id: number) => {
    soundFX.playClick();
    setBgmiTeams((prev) => prev.filter((t) => t.id !== id));
  };

  // F1 25 States
  const [f1Pos, setF1Pos] = useState<number>(1);
  const [f1FastestLap, setF1FastestLap] = useState<boolean>(true);
  const [f1SprintPos, setF1SprintPos] = useState<number>(2);
  const [f1PenaltySeconds, setF1PenaltySeconds] = useState<number>(0);
  const [f1IntervalToLeader, setF1IntervalToLeader] = useState<number>(0);

  const handleResetF1 = () => {
    soundFX.playClick();
    setF1Pos(1);
    setF1FastestLap(true);
    setF1SprintPos(2);
    setF1PenaltySeconds(0);
    setF1IntervalToLeader(0);
  };

  // R6 Siege States
  const [r6RoundsWon, setR6RoundsWon] = useState<number>(7);
  const [r6RoundsLost, setR6RoundsLost] = useState<number>(4);
  const [r6DefuserPlants, setR6DefuserPlants] = useState<number>(2);
  const [r6DefuserDisables, setR6DefuserDisables] = useState<number>(1);

  const handleResetR6 = () => {
    soundFX.playClick();
    setR6RoundsWon(7);
    setR6RoundsLost(4);
    setR6DefuserPlants(2);
    setR6DefuserDisables(1);
  };

  // FC 26 Interactive Aggregate State
  const [fcLeg1Home, setFcLeg1Home] = useState<number>(2);
  const [fcLeg1Away, setFcLeg1Away] = useState<number>(1);
  const [fcLeg2Home, setFcLeg2Home] = useState<number>(1);
  const [fcLeg2Away, setFcLeg2Away] = useState<number>(1);

  // Tekken 7 Interactive State
  const [tekkenFormat, setTekkenFormat] = useState<"FT2" | "FT3">("FT2");
  const [tekkenP1Wins, setTekkenP1Wins] = useState<number>(2);
  const [tekkenP2Wins, setTekkenP2Wins] = useState<number>(1);

  // Calculation formulas
  // Valorant ACS Formula: (Damage / Rounds) + (Kills * 150 / Rounds) + (First Bloods * 50 / Rounds) + (MultiKills * 30 / Rounds)
  const valACS = Math.round(
    valRounds > 0
      ? valDamage / valRounds +
          (valKills * 150) / valRounds +
          (valFirstBloods * 50) / valRounds +
          (valMultiKills * 30) / valRounds
      : 0
  );
  const valTier =
    valACS >= 320 ? "Radiant MVP" : valACS >= 260 ? "Immortal" : valACS >= 210 ? "Diamond" : "Gold / Silver";

  // CS2 ADR and Rating 2.0 approximation
  const csADR = csRounds > 0 ? (csDamage / csRounds).toFixed(1) : "0.0";
  const csKPR = csRounds > 0 ? (csKills / csRounds).toFixed(2) : "0.0";
  const csDPR = csRounds > 0 ? (csDeaths / csRounds).toFixed(2) : "0.0";
  const csKAST = csRounds > 0 ? Math.round((csKastRounds / csRounds) * 100) : 0;
  const csRating = (
    0.0073 * Number(csKAST) +
    0.3591 * Number(csKPR) -
    0.5329 * Number(csDPR) +
    0.0032 * (Number(csADR) || 0) +
    0.158
  ).toFixed(2);

  // BGMI official Krafton matrix
  const bgmiPlacementPoints: Record<number, number> = {
    1: 10,
    2: 6,
    3: 5,
    4: 4,
    5: 3,
    6: 2,
    7: 1,
    8: 1,
  };
  const getBgmiTeamTotal = (placement: number, kills: number) => {
    const placePts = bgmiPlacementPoints[placement] || 0;
    return placePts + kills;
  };
  const sortedBgmiStandings = [...bgmiTeams].sort((a, b) => {
    const totalA = getBgmiTeamTotal(a.placement, a.kills);
    const totalB = getBgmiTeamTotal(b.placement, b.kills);
    if (totalB !== totalA) return totalB - totalA;
    if (a.placement !== b.placement) return a.placement - b.placement;
    return b.kills - a.kills;
  });

  // F1 Points Matrix (FIA Standard)
  const f1PointsMap: Record<number, number> = {
    1: 25,
    2: 18,
    3: 15,
    4: 12,
    5: 10,
    6: 8,
    7: 6,
    8: 4,
    9: 2,
    10: 1,
  };
  const f1SprintMap: Record<number, number> = {
    1: 8,
    2: 7,
    3: 6,
    4: 5,
    5: 4,
    6: 3,
    7: 2,
    8: 1,
  };
  const f1RacePts = f1PointsMap[f1Pos] || 0;
  const f1FastestLapBonus = f1FastestLap && f1Pos <= 10 ? 1 : 0;
  const f1SprintPts = f1SprintMap[f1SprintPos] || 0;
  const f1TotalWeekendPoints = f1RacePts + f1FastestLapBonus + f1SprintPts;

  const toggleMapVeto = (mapList: string[], setMapList: (m: string[]) => void, mapName: string) => {
    soundFX.playClick();
    if (mapList.includes(mapName)) {
      setMapList(mapList.filter((m) => m !== mapName));
    } else {
      setMapList([...mapList, mapName]);
    }
  };

  return (
    <div className="onyx-page-transition space-y-6">
      {/* 1. Header: Calm, spatial tournament calculator deck */}
      <div className="p-6 sm:p-7 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[var(--onyx-accent-bg)] border border-[rgba(120,170,164,0.25)] text-[10px] font-bold text-[var(--onyx-accent)] font-mono uppercase tracking-wider flex items-center gap-1.5">
                <Calculator className="w-3 h-3 text-[var(--onyx-accent)]" />
                ESPORTS ALGORITHMS & SCORING
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium text-[var(--onyx-text-tertiary)] bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)]">
                DTU REGULATION 2026
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--onyx-text-primary)] flex items-center gap-1">
              Game Tournament Calculators<span className="text-[var(--onyx-accent)]">.</span>
            </h1>
            <p className="text-xs text-[var(--onyx-text-secondary)] max-w-2xl leading-relaxed">
              Official collegiate competition formulas for Valorant ACS, CS2 Rating 2.0, BGMI Battle Royale, F1 25 FIA Points, and R6 Siege.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
            <button
              onClick={() => {
                if (activeGame === "valorant") handleResetValorant();
                else if (activeGame === "cs2") handleResetCS2();
                else if (activeGame === "bgmi") handleResetBGMI();
                else if (activeGame === "f1_25") handleResetF1();
                else if (activeGame === "r6_siege") handleResetR6();
              }}
              className="onyx-btn-secondary text-xs"
              title="Reset current game calculator inputs to tournament defaults"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[var(--onyx-accent)]" />
              Reset Defaults
            </button>
          </div>
        </div>
      </div>

      {/* 2. Game Selection Ribbon */}
      <div className="flex items-center gap-1.5 overflow-x-auto p-1.5 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] scrollbar-none">
        {[
          { key: "valorant" as const, label: "Valorant", tag: "Tactical FPS", icon: Crosshair },
          { key: "cs2" as const, label: "Counter Strike 2", tag: "MR12 / Rating 2.0", icon: Target },
          { key: "bgmi" as const, label: "BGMI", tag: "Krafton 16-Team", icon: Flame },
          { key: "f1_25" as const, label: "F1 25", tag: "FIA Grand Prix", icon: Car },
          { key: "r6_siege" as const, label: "Rainbow Six Siege", tag: "Defusal & Bomb", icon: Shield },
          { key: "tekken7" as const, label: "Tekken 7", tag: "FT2 / FT3", icon: Swords },
          { key: "fc26" as const, label: "EA FC 26", tag: "Aggregate", icon: Trophy },
          { key: "mortal_kombat1" as const, label: "Mortal Kombat 1", tag: "Kombat League", icon: Zap },
        ].map((g) => {
          const IconComponent = g.icon;
          const isActive = activeGame === g.key;
          return (
            <button
              key={g.key}
              onClick={() => handleGameChange(g.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-2 border ${
                isActive
                  ? "bg-[var(--onyx-accent)] text-[var(--onyx-text-inverse)] border-[var(--onyx-accent)] shadow-sm font-semibold"
                  : "bg-transparent text-[var(--onyx-text-secondary)] border-transparent hover:text-[var(--onyx-text-primary)] hover:bg-[var(--onyx-bg-hover)]"
              }`}
            >
              <IconComponent className={`w-3.5 h-3.5 ${isActive ? "text-[var(--onyx-text-inverse)]" : "text-[var(--onyx-accent)]"}`} />
              <span>{g.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                  isActive
                    ? "bg-[rgba(0,0,0,0.18)] text-[var(--onyx-text-inverse)]"
                    : "bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border-subtle)] text-[var(--onyx-text-tertiary)]"
                }`}
              >
                {g.tag}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3. VALORANT CALCULATOR */}
      {activeGame === "valorant" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-[var(--onyx-border)]">
              <h2 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <Crosshair className="w-4 h-4 text-[var(--onyx-accent)]" />
                Valorant Average Combat Score (ACS) Calculator
              </h2>
              <span className="text-[11px] font-mono text-[var(--onyx-text-tertiary)] bg-[var(--onyx-bg-elevated)] px-2 py-0.5 rounded border border-[var(--onyx-border-subtle)]">
                Regulation: First to 13 (OT Win-by-2)
              </span>
            </div>

            {/* Tactile Sliders Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <TactileSliderInput
                label="Rounds Played"
                value={valRounds}
                min={13}
                max={35}
                unit="rounds"
                hint="Minimum 13 rounds for regulation finish"
                onChange={setValRounds}
              />
              <TactileSliderInput
                label="Total Combat Damage"
                value={valDamage}
                min={0}
                max={8000}
                step={25}
                unit="HP"
                hint="Cumulative damage across all rounds"
                onChange={setValDamage}
              />
              <TactileSliderInput
                label="Total Kills"
                value={valKills}
                min={0}
                max={60}
                unit="kills"
                hint="Raw frags registered on scoreboard"
                onChange={setValKills}
              />
              <TactileSliderInput
                label="First Bloods (Opening Kills)"
                value={valFirstBloods}
                min={0}
                max={20}
                unit="FB"
                hint="+50 ACS bonus weight per first kill"
                onChange={setValFirstBloods}
              />
              <div className="sm:col-span-2">
                <TactileSliderInput
                  label="Multi-Kill Rounds (3k / 4k / Ace)"
                  value={valMultiKills}
                  min={0}
                  max={15}
                  unit="rounds"
                  hint="+30 ACS bonus points per multi-kill round"
                  onChange={setValMultiKills}
                />
              </div>
            </div>

            {/* Formula Explanation Callout */}
            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] text-[11px] text-[var(--onyx-text-secondary)] flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[var(--onyx-accent)] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[var(--onyx-text-primary)] block mb-0.5">Riot Games VCT Formula:</strong>
                <code className="font-mono text-[10px] text-[var(--onyx-accent)] bg-[var(--onyx-bg-surface)] px-1.5 py-0.5 rounded border border-[var(--onyx-border-subtle)]">
                  ACS = (Damage + Kills×150 + FirstBloods×50 + MultiKills×30) / Rounds
                </code>
              </div>
            </div>

            {/* Official Valorant Map Pool Veto Rules */}
            <div className="pt-3 border-t border-[var(--onyx-border)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--onyx-text-secondary)]">
                  DTU Collegiate Active Map Pool (Click to simulate Map Veto):
                </span>
                <span className="text-[10px] font-mono text-[var(--onyx-text-tertiary)]">
                  {valBannedMaps.length} Vetoed
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["Ascent", "Bind", "Haven", "Split", "Sunset", "Lotus", "Abyss"].map((m) => {
                  const isBanned = valBannedMaps.includes(m);
                  return (
                    <button
                      key={m}
                      onClick={() => toggleMapVeto(valBannedMaps, setValBannedMaps, m)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono transition-all border ${
                        isBanned
                          ? "bg-[var(--onyx-error-bg)] text-[var(--onyx-error)] border-[var(--onyx-error-border)] line-through opacity-70"
                          : "bg-[var(--onyx-bg-elevated)] border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:border-[var(--onyx-accent)]"
                      }`}
                      title={isBanned ? `Click to un-ban ${m}` : `Click to ban ${m}`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Spatial Result Summary Card */}
          <div className="p-6 rounded-2xl border border-[var(--onyx-border-strong)] bg-gradient-to-br from-[var(--onyx-bg-surface)] via-[var(--onyx-bg-surface)] to-[var(--onyx-bg-elevated)] flex flex-col justify-between shadow-[var(--onyx-shadow-elevated)] relative overflow-hidden">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="onyx-badge onyx-badge-accent font-mono uppercase text-[9px]">
                  ACS Output
                </span>
                <span className="text-[10px] font-mono text-[var(--onyx-text-tertiary)]">
                  VCT Standard
                </span>
              </div>

              <div>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-4xl font-black text-[var(--onyx-text-primary)] font-mono tracking-tight">
                    {valACS}
                  </h3>
                  <span className="text-sm font-semibold text-[var(--onyx-accent)] font-mono">
                    ACS
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <Award className="w-4 h-4 text-[var(--onyx-highlight)]" />
                  <span className="text-xs font-bold text-[var(--onyx-highlight)] tracking-wide">
                    {valTier}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--onyx-text-secondary)] mt-2.5 leading-relaxed">
                  Calculated using the Riot VCT formula: Damage per round + Kill bonus weight + Opening Kill multiplier + Multi-kill modifiers.
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[var(--onyx-border)] text-xs">
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Avg Damage/Round (ADR):</span>
                  <strong className="text-[var(--onyx-text-primary)] font-mono">
                    {(valDamage / valRounds).toFixed(1)} HP
                  </strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Kill/Round Ratio:</span>
                  <strong className="text-[var(--onyx-text-primary)] font-mono">
                    {(valKills / valRounds).toFixed(2)}
                  </strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>First Blood Impact:</span>
                  <strong className="text-[var(--onyx-accent)] font-mono">
                    {valKills > 0 ? `${((valFirstBloods / valKills) * 100).toFixed(0)}% of frags` : "0%"}
                  </strong>
                </div>
              </div>
            </div>

            <div className="pt-5 mt-4 border-t border-[var(--onyx-border)]">
              <button
                onClick={handleResetValorant}
                className="onyx-btn-secondary w-full text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Parameters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. COUNTER STRIKE 2 (CS2) */}
      {activeGame === "cs2" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-[var(--onyx-border)]">
              <h2 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <Target className="w-4 h-4 text-[var(--onyx-accent)]" />
                CS2 HLTV Rating 2.0 & ADR Calculator
              </h2>
              <span className="text-[11px] font-mono text-[var(--onyx-text-tertiary)] bg-[var(--onyx-bg-elevated)] px-2 py-0.5 rounded border border-[var(--onyx-border-subtle)]">
                MR12 Format (First to 13)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <TactileSliderInput
                label="Rounds Played"
                value={csRounds}
                min={12}
                max={35}
                unit="rounds"
                onChange={setCsRounds}
              />
              <TactileSliderInput
                label="Kills"
                value={csKills}
                min={0}
                max={50}
                unit="kills"
                onChange={setCsKills}
              />
              <TactileSliderInput
                label="Deaths"
                value={csDeaths}
                min={0}
                max={40}
                unit="deaths"
                onChange={setCsDeaths}
              />
              <TactileSliderInput
                label="Assists"
                value={csAssists}
                min={0}
                max={30}
                unit="assists"
                onChange={setCsAssists}
              />
              <TactileSliderInput
                label="Total Damage"
                value={csDamage}
                min={0}
                max={5000}
                step={25}
                unit="HP"
                onChange={setCsDamage}
              />
              <TactileSliderInput
                label="KAST Rounds"
                value={csKastRounds}
                min={0}
                max={csRounds}
                unit="rounds"
                hint={`Max: ${csRounds} rounds played`}
                onChange={(val) => setCsKastRounds(Math.min(csRounds, val))}
              />
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] text-[11px] text-[var(--onyx-text-secondary)] flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[var(--onyx-accent)] shrink-0 mt-0.5" />
              <div>
                <strong className="text-[var(--onyx-text-primary)] block mb-0.5">HLTV Rating 2.0 Formula:</strong>
                <code className="font-mono text-[10px] text-[var(--onyx-accent)] bg-[var(--onyx-bg-surface)] px-1.5 py-0.5 rounded border border-[var(--onyx-border-subtle)]">
                  Rating = 0.0073×KAST% + 0.3591×KPR - 0.5329×DPR + 0.0032×ADR + 0.158
                </code>
              </div>
            </div>

            {/* Active Duty Map Pool */}
            <div className="pt-3 border-t border-[var(--onyx-border)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--onyx-text-secondary)]">
                  Active Duty Map Pool (Click to simulate Map Veto):
                </span>
                <span className="text-[10px] font-mono text-[var(--onyx-text-tertiary)]">
                  {csBannedMaps.length} Vetoed
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["Mirage", "Inferno", "Nuke", "Dust II", "Ancient", "Anubis", "Vertigo"].map((m) => {
                  const isBanned = csBannedMaps.includes(m);
                  return (
                    <button
                      key={m}
                      onClick={() => toggleMapVeto(csBannedMaps, setCsBannedMaps, m)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono transition-all border ${
                        isBanned
                          ? "bg-[var(--onyx-error-bg)] text-[var(--onyx-error)] border-[var(--onyx-error-border)] line-through opacity-70"
                          : "bg-[var(--onyx-bg-elevated)] border-[var(--onyx-border)] text-[var(--onyx-text-secondary)] hover:text-[var(--onyx-text-primary)] hover:border-[var(--onyx-accent)]"
                      }`}
                      title={isBanned ? `Click to un-ban ${m}` : `Click to ban ${m}`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Spatial Result Summary Card */}
          <div className="p-6 rounded-2xl border border-[var(--onyx-border-strong)] bg-gradient-to-br from-[var(--onyx-bg-surface)] via-[var(--onyx-bg-surface)] to-[var(--onyx-bg-elevated)] flex flex-col justify-between shadow-[var(--onyx-shadow-elevated)] relative overflow-hidden">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="onyx-badge onyx-badge-champagne font-mono uppercase text-[9px]">
                  HLTV 2.0 Rating
                </span>
                <span className="text-[10px] font-mono text-[var(--onyx-text-tertiary)]">
                  Valve Standard
                </span>
              </div>

              <div>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-4xl font-black text-[var(--onyx-text-primary)] font-mono tracking-tight">
                    {csRating}
                  </h3>
                  <span className="text-sm font-semibold text-[var(--onyx-highlight)] font-mono">
                    2.0
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <Award className="w-4 h-4 text-[var(--onyx-highlight)]" />
                  <span className="text-xs font-bold text-[var(--onyx-highlight)] tracking-wide">
                    {Number(csRating) >= 1.3 ? "Elite S-Tier" : Number(csRating) >= 1.05 ? "Positive Impact" : "Average"}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--onyx-text-secondary)] mt-2.5 leading-relaxed">
                  Composite rating weighted by Kill Percentage, Death Ratio, Round Survival (KAST), and Damage per Round.
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[var(--onyx-border)] text-xs">
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>ADR (Damage / Round):</span>
                  <strong className="text-[var(--onyx-text-primary)] font-mono">{csADR} HP</strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>KAST Percentage:</span>
                  <strong className="text-[var(--onyx-accent)] font-mono">{csKAST}%</strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Kills Per Round (KPR):</span>
                  <strong className="text-[var(--onyx-text-primary)] font-mono">{csKPR}</strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Deaths Per Round (DPR):</span>
                  <strong className="text-[var(--onyx-text-primary)] font-mono">{csDPR}</strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>K/D Differential:</span>
                  <strong
                    className={`font-mono ${
                      csKills - csDeaths >= 0 ? "text-[var(--onyx-success)]" : "text-[var(--onyx-error)]"
                    }`}
                  >
                    {csKills - csDeaths >= 0 ? `+${csKills - csDeaths}` : csKills - csDeaths}
                  </strong>
                </div>
              </div>
            </div>

            <div className="pt-5 mt-4 border-t border-[var(--onyx-border)]">
              <button
                onClick={handleResetCS2}
                className="onyx-btn-secondary w-full text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Parameters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. BGMI (BATTLEGROUNDS MOBILE INDIA) */}
      {activeGame === "bgmi" && (
        <div className="p-5 sm:p-6 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-[var(--onyx-border)]">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                  <Flame className="w-4 h-4 text-[var(--onyx-accent)]" />
                  BGMI Official Krafton 16-Team Point Matrix
                </h2>
                <span className="onyx-badge onyx-badge-accent font-mono text-[9px]">
                  ESL / KRAFTON REGULATION
                </span>
              </div>
              <p className="text-[11px] text-[var(--onyx-text-secondary)] mt-1">
                1st: 10 pts • 2nd: 6 pts • 3rd: 5 pts • 4th: 4 pts • 5th: 3 pts • 6th: 2 pts • 7th-8th: 1 pt • Finish: +1 pt
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  soundFX.playClick();
                  setBgmiTeams((prev) => [
                    ...prev,
                    { id: Date.now(), name: `Team ${prev.length + 1}`, placement: Math.min(16, prev.length + 1), kills: 2 },
                  ]);
                }}
                className="onyx-btn-primary text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Squad
              </button>
              <button
                onClick={handleResetBGMI}
                className="onyx-btn-secondary text-xs"
                title="Reset to default 5 squads"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--onyx-border)]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] text-[10px] text-[var(--onyx-text-secondary)] uppercase tracking-wider font-semibold">
                  <th className="py-2.5 px-3">Standings</th>
                  <th className="py-2.5 px-3">Squad Name</th>
                  <th className="py-2.5 px-3 text-center">Placement (1-16)</th>
                  <th className="py-2.5 px-3 text-center">Place Pts</th>
                  <th className="py-2.5 px-3 text-center">Finishes (Kills)</th>
                  <th className="py-2.5 px-3 text-right">Total Pts</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--onyx-border)]">
                {sortedBgmiStandings.map((team, idx) => {
                  const placePts = bgmiPlacementPoints[team.placement] || 0;
                  const total = placePts + team.kills;
                  return (
                    <tr
                      key={team.id}
                      className="hover:bg-[var(--onyx-bg-hover)] transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-[var(--onyx-text-primary)]">
                        {idx === 0 ? (
                          <span className="text-[var(--onyx-highlight)] flex items-center gap-1">
                            <Trophy className="w-3.5 h-3.5" /> 1st WWCD
                          </span>
                        ) : (
                          `#${idx + 1}`
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={team.name}
                          onChange={(e) => updateBgmiTeam(team.id, "name", e.target.value)}
                          className="onyx-input !h-7 !py-0 !px-2 font-bold text-xs bg-[var(--onyx-bg-input)] border-[var(--onyx-border)] w-40"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          min="1"
                          max="16"
                          value={team.placement}
                          onChange={(e) =>
                            updateBgmiTeam(team.id, "placement", Math.max(1, Math.min(16, Number(e.target.value))))
                          }
                          className="onyx-input !h-7 !py-0 !px-1.5 w-16 text-center font-mono text-xs bg-[var(--onyx-bg-input)] border-[var(--onyx-border)] inline-block"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-[var(--onyx-text-secondary)] font-semibold">
                        +{placePts}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          min="0"
                          max="50"
                          value={team.kills}
                          onChange={(e) =>
                            updateBgmiTeam(team.id, "kills", Math.max(0, Number(e.target.value)))
                          }
                          className="onyx-input !h-7 !py-0 !px-1.5 w-16 text-center font-mono font-bold text-xs text-[var(--onyx-accent)] bg-[var(--onyx-bg-input)] border-[var(--onyx-border)] inline-block"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-[var(--onyx-highlight)] text-sm">
                        {total}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => removeBgmiTeam(team.id)}
                          className="p-1 rounded text-[var(--onyx-text-tertiary)] hover:text-[var(--onyx-error)] hover:bg-[var(--onyx-error-bg)] transition-colors"
                          title="Delete squad"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. F1 25 (FORMULA 1) */}
      {activeGame === "f1_25" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-[var(--onyx-border)]">
              <h2 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <Car className="w-4 h-4 text-[var(--onyx-accent)]" />
                F1 25 FIA Grand Prix & Sprint Scoring Calculator
              </h2>
              <span className="text-[11px] font-mono text-[var(--onyx-text-tertiary)] bg-[var(--onyx-bg-elevated)] px-2 py-0.5 rounded border border-[var(--onyx-border-subtle)]">
                Official FIA 25-18-15 Matrix
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <TactileSliderInput
                label="Feature Race Finish Position"
                value={f1Pos}
                min={1}
                max={20}
                unit="Pos"
                hint="P1-P10 award championship points"
                onChange={setF1Pos}
              />
              <TactileSliderInput
                label="Sprint Race Finish Position"
                value={f1SprintPos}
                min={1}
                max={20}
                unit="Pos"
                hint="P1-P8 award sprint points"
                onChange={setF1SprintPos}
              />
            </div>

            {/* Fastest Lap Card */}
            <div className="p-4 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] flex items-center justify-between">
              <div>
                <strong className="text-xs text-[var(--onyx-text-primary)] block font-semibold">
                  Fastest Lap Award (+1 Point)
                </strong>
                <span className="text-[11px] text-[var(--onyx-text-secondary)]">
                  Only eligible if finishing in top 10 positions (Currently P{f1Pos}:{" "}
                  {f1Pos <= 10 ? (
                    <span className="text-[var(--onyx-success)] font-medium">Eligible</span>
                  ) : (
                    <span className="text-[var(--onyx-text-tertiary)]">Not in Top 10</span>
                  )}
                  )
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={f1FastestLap}
                  onChange={(e) => {
                    soundFX.playClick();
                    setF1FastestLap(e.target.checked);
                  }}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-[var(--onyx-bg-surface)] border border-[var(--onyx-border)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--onyx-text-secondary)] peer-checked:after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--onyx-accent)] peer-checked:border-[var(--onyx-accent)]" />
              </label>
            </div>

            {/* Penalty and Interval Stewards notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <TactileSliderInput
                label="FIA Stewards Penalty"
                value={f1PenaltySeconds}
                min={0}
                max={30}
                step={5}
                unit="sec"
                hint="Time penalty applied after chequered flag"
                onChange={setF1PenaltySeconds}
              />
              <TactileSliderInput
                label="Gap to Leader"
                value={f1IntervalToLeader}
                min={0}
                max={60}
                unit="sec"
                hint="Timing delta to race winner"
                onChange={setF1IntervalToLeader}
              />
            </div>
          </div>

          {/* Spatial Result Summary Card */}
          <div className="p-6 rounded-2xl border border-[var(--onyx-border-strong)] bg-gradient-to-br from-[var(--onyx-bg-surface)] via-[var(--onyx-bg-surface)] to-[var(--onyx-bg-elevated)] flex flex-col justify-between shadow-[var(--onyx-shadow-elevated)] relative overflow-hidden">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="onyx-badge onyx-badge-champagne font-mono uppercase text-[9px]">
                  Championship Pts
                </span>
                <span className="text-[10px] font-mono text-[var(--onyx-text-tertiary)]">
                  FIA F1 25
                </span>
              </div>

              <div>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-4xl font-black text-[var(--onyx-text-primary)] font-mono tracking-tight">
                    {f1TotalWeekendPoints}
                  </h3>
                  <span className="text-sm font-semibold text-[var(--onyx-highlight)] font-mono">
                    PTS
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <Award className="w-4 h-4 text-[var(--onyx-highlight)]" />
                  <span className="text-xs font-bold text-[var(--onyx-highlight)] tracking-wide">
                    {f1Pos === 1 ? "Grand Prix Winner" : f1Pos <= 3 ? "Podium Finisher" : f1Pos <= 10 ? "Points Scorer" : "Did Not Score"}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--onyx-text-secondary)] mt-2.5 leading-relaxed">
                  Total points accumulated across the Grand Prix feature race, Sprint session, and fastest lap bonus.
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[var(--onyx-border)] text-xs">
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Grand Prix Points (P{f1Pos}):</span>
                  <strong className="text-[var(--onyx-text-primary)] font-mono">+{f1RacePts}</strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Sprint Race Points (P{f1SprintPos}):</span>
                  <strong className="text-[var(--onyx-text-primary)] font-mono">+{f1SprintPts}</strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Fastest Lap Bonus:</span>
                  <strong className="text-[var(--onyx-success)] font-mono">+{f1FastestLapBonus}</strong>
                </div>
                {f1PenaltySeconds > 0 && (
                  <div className="flex justify-between items-center text-[var(--onyx-error)]">
                    <span>Active Time Penalty:</span>
                    <strong className="font-mono">+{f1PenaltySeconds}s</strong>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-5 mt-4 border-t border-[var(--onyx-border)]">
              <button
                onClick={handleResetF1}
                className="onyx-btn-secondary w-full text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Parameters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. RAINBOW SIX SIEGE */}
      {activeGame === "r6_siege" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-[var(--onyx-border)]">
              <h2 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <Shield className="w-4 h-4 text-[var(--onyx-accent)]" />
                Rainbow Six Siege Tactical Regulation
              </h2>
              <span className="text-[11px] font-mono text-[var(--onyx-text-tertiary)] bg-[var(--onyx-bg-elevated)] px-2 py-0.5 rounded border border-[var(--onyx-border-subtle)]">
                First to 7 (OT Win-by-2)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <TactileSliderInput
                label="Rounds Won"
                value={r6RoundsWon}
                min={0}
                max={15}
                unit="rounds"
                onChange={setR6RoundsWon}
              />
              <TactileSliderInput
                label="Rounds Lost"
                value={r6RoundsLost}
                min={0}
                max={15}
                unit="rounds"
                onChange={setR6RoundsLost}
              />
              <TactileSliderInput
                label="Defusers Planted"
                value={r6DefuserPlants}
                min={0}
                max={10}
                unit="plants"
                hint="+50 objective score per successful plant"
                onChange={setR6DefuserPlants}
              />
              <TactileSliderInput
                label="Defusers Disabled / Retakes"
                value={r6DefuserDisables}
                min={0}
                max={10}
                unit="disables"
                hint="+75 objective score per counter-defusal"
                onChange={setR6DefuserDisables}
              />
            </div>
          </div>

          {/* Spatial Result Summary Card */}
          <div className="p-6 rounded-2xl border border-[var(--onyx-border-strong)] bg-gradient-to-br from-[var(--onyx-bg-surface)] via-[var(--onyx-bg-surface)] to-[var(--onyx-bg-elevated)] flex flex-col justify-between shadow-[var(--onyx-shadow-elevated)] relative overflow-hidden">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="onyx-badge onyx-badge-accent font-mono uppercase text-[9px]">
                  Match Result
                </span>
                <span className="text-[10px] font-mono text-[var(--onyx-text-tertiary)]">
                  Ubisoft Regulation
                </span>
              </div>

              <div>
                <h3
                  className={`text-3xl font-black font-mono tracking-tight ${
                    r6RoundsWon > r6RoundsLost
                      ? "text-[var(--onyx-success)]"
                      : r6RoundsWon < r6RoundsLost
                      ? "text-[var(--onyx-error)]"
                      : "text-[var(--onyx-warning)]"
                  }`}
                >
                  {r6RoundsWon > r6RoundsLost ? "VICTORY" : r6RoundsWon < r6RoundsLost ? "DEFEAT" : "DRAW"}
                </h3>
                <span className="text-xs font-bold text-[var(--onyx-text-secondary)] mt-1.5 block">
                  Round Diff:{" "}
                  <strong className="font-mono text-[var(--onyx-text-primary)]">
                    {r6RoundsWon - r6RoundsLost >= 0 ? `+${r6RoundsWon - r6RoundsLost}` : r6RoundsWon - r6RoundsLost}
                  </strong>
                </span>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[var(--onyx-border)] text-xs">
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Final Scoreline:</span>
                  <strong className="text-[var(--onyx-text-primary)] font-mono text-sm">
                    {r6RoundsWon} - {r6RoundsLost}
                  </strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Objective Points:</span>
                  <strong className="text-[var(--onyx-accent)] font-mono">
                    +{r6DefuserPlants * 50 + r6DefuserDisables * 75} PTS
                  </strong>
                </div>
                <div className="flex justify-between items-center text-[var(--onyx-text-secondary)]">
                  <span>Overtime Threshold:</span>
                  <strong className="text-[var(--onyx-text-secondary)] font-mono">
                    {r6RoundsWon >= 6 && r6RoundsLost >= 6 ? "Active (OT Win-by-2)" : "Standard Regulation"}
                  </strong>
                </div>
              </div>
            </div>

            <div className="pt-5 mt-4 border-t border-[var(--onyx-border)]">
              <button
                onClick={handleResetR6}
                className="onyx-btn-secondary w-full text-xs"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Parameters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. FIGHTING / FOOTBALL QUICK RULES & CALCULATORS */}
      {(activeGame === "tekken7" || activeGame === "mortal_kombat1" || activeGame === "fc26") && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-surface)] shadow-[var(--onyx-shadow-card)] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
              <h2 className="text-sm font-bold text-[var(--onyx-text-primary)] flex items-center gap-2">
                <Gamepad2 className="w-4 h-4 text-[var(--onyx-accent)]" />
                {activeGame === "tekken7"
                  ? "Tekken 7 (Iron Fist Tournament) FT2 / FT3 Rules"
                  : activeGame === "fc26"
                  ? "EA Sports FC 26 2-Leg Aggregate Rules"
                  : "Mortal Kombat 1 Tournament Standard"}
              </h2>
              <span className="text-[11px] font-mono text-[var(--onyx-text-tertiary)] bg-[var(--onyx-bg-elevated)] px-2 py-0.5 rounded border border-[var(--onyx-border-subtle)]">
                DTU Collegiate Rulebook
              </span>
            </div>

            <p className="text-xs text-[var(--onyx-text-secondary)] leading-relaxed">
              {activeGame === "tekken7"
                ? "Standard double-elimination bracket matches are First to 2 (FT2), with Winners Finals, Losers Finals, and Grand Finals played First to 3 (FT3). Each match consists of 60-second rounds, best 3 of 5 rounds."
                : activeGame === "fc26"
                ? "Standard matches are 6-minute halves with Tactical Defending. Knockout ties with aggregate score use Extra Time (Classic) and Penalty Shootout. Away goals rule does not apply."
                : "Standard double-elimination bracket is FT3 (Best of 5 games), 90 seconds round timer. Fatal Blows allowed once per match, Kombatants may swap characters only upon match loss."}
            </p>

            {/* Interactive Calculator Section for FC26 */}
            {activeGame === "fc26" && (
              <div className="pt-4 border-t border-[var(--onyx-border)] space-y-3.5">
                <span className="text-xs font-semibold text-[var(--onyx-text-primary)] block">
                  Knockout 2-Leg Aggregate Match Score Calculator:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] space-y-2">
                    <strong className="text-xs text-[var(--onyx-text-secondary)] block">Leg 1 (Campus Stadium)</strong>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        value={fcLeg1Home}
                        onChange={(e) => setFcLeg1Home(Math.max(0, Number(e.target.value)))}
                        className="onyx-input !h-8 w-14 text-center font-mono font-bold"
                      />
                      <span className="text-xs text-[var(--onyx-text-tertiary)] font-bold">vs</span>
                      <input
                        type="number"
                        min="0"
                        value={fcLeg1Away}
                        onChange={(e) => setFcLeg1Away(Math.max(0, Number(e.target.value)))}
                        className="onyx-input !h-8 w-14 text-center font-mono font-bold"
                      />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border border-[var(--onyx-border)] bg-[var(--onyx-bg-elevated)] space-y-2">
                    <strong className="text-xs text-[var(--onyx-text-secondary)] block">Leg 2 (Host Arena)</strong>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        value={fcLeg2Home}
                        onChange={(e) => setFcLeg2Home(Math.max(0, Number(e.target.value)))}
                        className="onyx-input !h-8 w-14 text-center font-mono font-bold"
                      />
                      <span className="text-xs text-[var(--onyx-text-tertiary)] font-bold">vs</span>
                      <input
                        type="number"
                        min="0"
                        value={fcLeg2Away}
                        onChange={(e) => setFcLeg2Away(Math.max(0, Number(e.target.value)))}
                        className="onyx-input !h-8 w-14 text-center font-mono font-bold"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Interactive Tracker for Tekken 7 */}
            {activeGame === "tekken7" && (
              <div className="pt-4 border-t border-[var(--onyx-border)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--onyx-text-primary)]">
                    Series Score Tracker:
                  </span>
                  <div className="flex gap-1.5">
                    {(["FT2", "FT3"] as const).map((fmt) => (
                      <button
                        key={fmt}
                        onClick={() => {
                          soundFX.playClick();
                          setTekkenFormat(fmt);
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-all ${
                          tekkenFormat === fmt
                            ? "bg-[var(--onyx-accent)] text-[var(--onyx-text-inverse)]"
                            : "bg-[var(--onyx-bg-elevated)] border border-[var(--onyx-border)] text-[var(--onyx-text-secondary)]"
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3.5">
                  <TactileSliderInput
                    label="Player 1 Game Wins"
                    value={tekkenP1Wins}
                    min={0}
                    max={tekkenFormat === "FT2" ? 2 : 3}
                    onChange={setTekkenP1Wins}
                  />
                  <TactileSliderInput
                    label="Player 2 Game Wins"
                    value={tekkenP2Wins}
                    min={0}
                    max={tekkenFormat === "FT2" ? 2 : 3}
                    onChange={setTekkenP2Wins}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Spatial Result Summary Card */}
          <div className="p-6 rounded-2xl border border-[var(--onyx-border-strong)] bg-gradient-to-br from-[var(--onyx-bg-surface)] via-[var(--onyx-bg-surface)] to-[var(--onyx-bg-elevated)] flex flex-col justify-between shadow-[var(--onyx-shadow-elevated)] relative overflow-hidden">
            <div className="space-y-4">
              <span className="onyx-badge onyx-badge-accent font-mono uppercase text-[9px]">
                Tournament Decision
              </span>

              {activeGame === "fc26" ? (
                <div>
                  <h3 className="text-3xl font-black font-mono text-[var(--onyx-text-primary)]">
                    {fcLeg1Home + fcLeg2Away} - {fcLeg1Away + fcLeg2Home}
                  </h3>
                  <span className="text-xs font-bold text-[var(--onyx-accent)] mt-1.5 block">
                    {fcLeg1Home + fcLeg2Away > fcLeg1Away + fcLeg2Home
                      ? "Team A Advances on Aggregate"
                      : fcLeg1Home + fcLeg2Away < fcLeg1Away + fcLeg2Home
                      ? "Team B Advances on Aggregate"
                      : "Aggregate Tied -> Extra Time & Penalties"}
                  </span>
                </div>
              ) : activeGame === "tekken7" ? (
                <div>
                  <h3 className="text-3xl font-black font-mono text-[var(--onyx-text-primary)]">
                    {tekkenP1Wins} - {tekkenP2Wins}
                  </h3>
                  <span className="text-xs font-bold text-[var(--onyx-highlight)] mt-1.5 block">
                    {tekkenP1Wins >= (tekkenFormat === "FT2" ? 2 : 3)
                      ? "Player 1 Wins Series"
                      : tekkenP2Wins >= (tekkenFormat === "FT2" ? 2 : 3)
                      ? "Player 2 Wins Series"
                      : "Series In Progress"}
                  </span>
                </div>
              ) : (
                <div>
                  <h3 className="text-2xl font-black font-mono text-[var(--onyx-text-primary)]">
                    FT3 STANDARD
                  </h3>
                  <span className="text-xs font-bold text-[var(--onyx-accent)] mt-1.5 block">
                    Double Elimination Format
                  </span>
                </div>
              )}

              <p className="text-[11px] text-[var(--onyx-text-secondary)] leading-relaxed pt-2 border-t border-[var(--onyx-border)]">
                Administered under DTU Esports Council Official Rules. Results are logged to the match ledger and leaderboard.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
