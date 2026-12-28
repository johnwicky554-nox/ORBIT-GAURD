import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Save,
  Trash2,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  CdmScenario,
  OFFICIAL_CDM_2026_884,
  PRESET_SCENARIOS,
} from './data/cdmData';
import {
  StrategyMode,
  evaluateConjunction,
  formatOddsRatio,
  formatScientificPc,
} from './engine/decisionEngine';
import { OrbitalViewport } from './components/OrbitalViewport';
import { LiveCountdownStrip } from './components/LiveCountdownStrip';
import { UncertaintyDiagram } from './components/UncertaintyDiagram';
import { GlossaryAndFacts } from './components/GlossaryAndFacts';
import { SubmissionKit } from './components/SubmissionKit';

const STORAGE_KEY = 'meghna-guard-saved-scenarios-v1';

interface SavedScenarioEntry {
  id: string;
  savedAt: string;
  scenario: CdmScenario;
}

export default function App() {
  const [scenario, setScenario] = useState<CdmScenario>(OFFICIAL_CDM_2026_884);
  const [activeStrategy, setActiveStrategy] = useState<StrategyMode>('wait-radar');
  const [simHours, setSimHours] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [customBurnActive, setCustomBurnActive] = useState<boolean>(false);

  const [savedList, setSavedList] = useState<SavedScenarioEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedScenarioEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedList));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedList]);

  const evaluation = useMemo(
    () => evaluateConjunction(scenario, simHours, activeStrategy, customBurnActive),
    [scenario, simHours, activeStrategy, customBurnActive]
  );

  const handleSelectPreset = (preset: CdmScenario) => {
    setScenario(preset);
    setSimHours(0);
    setCustomBurnActive(false);
    setActiveStrategy(preset.plannedDeltaVMs === 0 ? 'no-burn' : 'wait-radar');
  };

  const handleQuickJump = (hours: number) => {
    setIsPlaying(false);
    setSimHours(Math.max(0, Math.min(scenario.tcaHours, hours)));
  };

  const handleStrategyChange = (mode: StrategyMode) => {
    setActiveStrategy(mode);
    if (mode === 'burn-now') {
      setCustomBurnActive(true);
    } else if (mode === 'no-burn') {
      setCustomBurnActive(false);
    } else {
      setCustomBurnActive(false);
    }
  };

  const updateField = <K extends keyof CdmScenario>(key: K, value: CdmScenario[K]) => {
    setScenario((prev) => ({
      ...prev,
      id: `custom-${prev.cdmId}`,
      label: `${prev.cdmId} (Modified)`,
      isOfficialCommonCase: false,
      // When user edits miss/sigma/debris, clear anchor so physics recalculates purely
      baselinePc:
        key === 'missDistanceM' || key === 'positionUncertaintyM' || key === 'debrisSizeM'
          ? null
          : prev.baselinePc,
      [key]: value,
    }));
  };

  const handleSaveScenario = () => {
    const entry: SavedScenarioEntry = {
      id: `${Date.now()}`,
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      scenario: { ...scenario },
    };
    setSavedList((prev) => [entry, ...prev].slice(0, 8));
    setSaveMessage('Saved locally to browser storage');
    window.setTimeout(() => setSaveMessage(null), 2200);
  };

  const handleDeleteSaved = (id: string) => {
    setSavedList((prev) => prev.filter((item) => item.id !== id));
  };

  const handleExportReport = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      scenario,
      activeStrategy,
      evaluation: {
        hoursToTca: evaluation.hoursToTca,
        riskLevel: evaluation.riskLevel,
        currentPc: evaluation.currentPc,
        oddsLabel: evaluation.oddsLabel,
        recommendedStrategy: evaluation.recommendedStrategy,
        whyThisMatters: evaluation.whyThisMatters,
        nextThreeChecks: evaluation.nextThreeChecks,
        statedLimitation: evaluation.statedLimitation,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${scenario.cdmId.toLowerCase()}-decision-report.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const accentBorder =
    evaluation.riskAccent === 'emerald'
      ? 'border-emerald-500/40'
      : evaluation.riskAccent === 'amber'
        ? 'border-amber-500/40'
        : 'border-red-500/40';

  const accentText =
    evaluation.riskAccent === 'emerald'
      ? 'text-emerald-400'
      : evaluation.riskAccent === 'amber'
        ? 'text-amber-400'
        : 'text-red-400';

  return (
    <div className="min-h-screen bg-[#07090e] text-[#e2e8f0] flex flex-col">
      {/* Top Bar Contract: Exactly 3 clean zones separated by gap-8 */}
      <header className="no-print sticky top-0 z-30 h-14 px-4 sm:px-6 bg-[#07090e]/95 border-b border-[#1e293b] flex items-center justify-between gap-8">
        <a
          href="#top"
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Meghna Guard
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          <a href="#decision" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Decision Brief
          </a>
          <a href="#simulator" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Simulator
          </a>
          <a href="#timeline" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Timeline
          </a>
          <a href="#glossary" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Glossary
          </a>
          <a href="#submission" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Project Sheet
          </a>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-cyan-500 text-slate-950 rounded-md hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Report</span>
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero 3D Orbital Stage — Unobstructed full-width interactive WebGL viewport */}
        <OrbitalViewport
          scenario={scenario}
          evaluation={evaluation}
          activeStrategy={activeStrategy}
          simHours={simHours}
          setSimHours={setSimHours}
          isPlaying={isPlaying}
          setIsPlaying={setIsPlaying}
          simSpeed={simSpeed}
          setSimSpeed={setSimSpeed}
          customBurnActive={customBurnActive}
          onQuickJump={handleQuickJump}
        />

        {/* Full-Width Live Countdown & Telemetry Ribbon */}
        <LiveCountdownStrip
          scenario={scenario}
          evaluation={evaluation}
          isPlaying={isPlaying}
          onJumpToHour={handleQuickJump}
        />

        {/* Section 01: Conjunction Decision Brief (Matches PDF Worked Example 3-Block Layout) */}
        <section id="decision" className="max-w-[1380px] mx-auto px-4 sm:px-6 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-mono text-cyan-400">
                01. Active Conjunction Decision Brief
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-white tracking-tight text-balance">
                Escape debris collisions without wasting fuel
              </h1>
              <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
                Interactive analysis for <strong className="text-slate-200">{scenario.cdmId}</strong> —{' '}
                {scenario.satelliteName} ({scenario.altitudeKm} km LEO) vs {scenario.debrisName} ({scenario.debrisSizeM} m fragment).
              </p>
            </div>

            {/* Scenario Preset Switcher */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0e131d] border border-[#1e293b] rounded-md">
              {PRESET_SCENARIOS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scenario.id === preset.id
                      ? 'bg-[#1e293b] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {preset.isOfficialCommonCase ? 'CDM-2026-884' : preset.label.split(' (')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Strategy Selector Strip — Immediately mutates 3D scene escape orbit */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 bg-[#0e131d] border border-[#1e293b] rounded-lg px-5 py-4">
            <div>
              <div className="text-xs font-mono text-slate-400">Test maneuver strategy on 3D orbit</div>
              <div className="text-sm font-medium text-white mt-0.5">
                Engine recommends: <span className="text-cyan-400">{evaluation.recommendedLabel}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { mode: 'wait-radar', label: 'Wait for Radar' },
                  { mode: 'burn-now', label: 'Execute ΔV Burn' },
                  { mode: 'no-burn', label: 'No Burn (Save Fuel)' },
                ] as const
              ).map(({ mode, label }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => handleStrategyChange(mode)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeStrategy === mode
                      ? mode === 'burn-now'
                        ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                        : mode === 'wait-radar'
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                          : 'bg-cyan-500/20 border-cyan-500/60 text-cyan-300'
                      : 'bg-[#090d16] border-[#1e293b] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* The 3 Mandatory Scannable Blocks from PDF Section 04 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10 items-stretch">
            {/* Block 1: Risk Gauge & Countdown */}
            <div className={`bg-[#0e131d] border ${accentBorder} rounded-lg p-6 flex flex-col justify-between`}>
              <div>
                <div className="text-xs font-mono text-slate-400">Block 1 · Risk Gauge &amp; Countdown</div>
                <div className={`mt-3 text-xl font-mono font-bold ${accentText}`}>
                  {evaluation.riskBadgeGlyph} {evaluation.riskLevel}
                </div>
                <div className="mt-1 text-base font-semibold text-white">
                  {evaluation.riskHeadline}
                </div>
                <div className="mt-5 pt-4 border-t border-[#1e293b] grid grid-cols-2 gap-4 font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-400">Current Pc</div>
                    <div className="text-lg font-semibold text-white">
                      {formatScientificPc(evaluation.currentPc)}
                    </div>
                    <div className="text-[11px] text-slate-400">{evaluation.oddsLabel}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Burn Cutoff</div>
                    <div className="text-lg font-semibold text-white">
                      {evaluation.isPastBurnDeadline
                        ? 'Passed'
                        : `${evaluation.hoursToBurnDeadline.toFixed(1)} h`}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      T+{evaluation.burnUploadDeadlineHours}h limit
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-5 pt-3 border-t border-[#162032] text-xs font-mono text-slate-400 tabular-nums">
                Effective gap: {evaluation.effectiveMissM.toLocaleString('en-US')} m · Error: ±{evaluation.effectiveUncertaintyM} m
              </div>
            </div>

            {/* Block 2: "Why This Matters" Box */}
            <div className="bg-[#0e131d] border border-[#1e293b] rounded-lg p-6 flex flex-col justify-between">
              <div>
                <div className="text-xs font-mono text-slate-400">Block 2 · Why This Matters</div>
                <h3 className="mt-3 text-base font-semibold text-white">
                  Balancing collision risk, fuel life &amp; flood mapping
                </h3>
                <p className="mt-3 text-sm text-slate-300 leading-relaxed">
                  {evaluation.whyThisMatters}
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-[#162032] flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-400">Fuel after action</span>
                <span className="text-white font-semibold">
                  {evaluation.effectiveFuelRemainingPct.toFixed(1)}% remaining
                </span>
              </div>
            </div>

            {/* Block 3: Next 3 Checks */}
            <div className="bg-[#0e131d] border border-[#1e293b] rounded-lg p-6 flex flex-col justify-between">
              <div>
                <div className="text-xs font-mono text-slate-400">Block 3 · Next 3 Checks</div>
                <ol className="mt-3 space-y-4">
                  {evaluation.nextThreeChecks.map((check) => (
                    <li key={check.step} className="text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-white">
                          {check.step}. {check.title}
                        </span>
                        <span className="text-[11px] font-mono text-cyan-400 whitespace-nowrap shrink-0">
                          {check.dueAt}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">{check.detail}</p>
                    </li>
                  ))}
                </ol>
              </div>
              <button
                type="button"
                onClick={() => handleQuickJump(scenario.nextRadarUpdateHours)}
                className="mt-5 inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 text-xs font-medium text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 rounded-md hover:bg-cyan-500/20 transition-colors cursor-pointer"
              >
                <span>Jump 3D View to Fresh Radar Scan (T+{scenario.nextRadarUpdateHours}h)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Strategy Comparison Matrix + Official Inputs Side-by-Side */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 items-stretch">
            <div className="lg:col-span-8 bg-[#0e131d] border border-[#1e293b] rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-[#1e293b]">
                <h3 className="text-base font-semibold text-white">
                  Escape vs Hold Fuel Trade-Off Comparison
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Side-by-side impact of each operator option on propellant, mission life, and Southern Bangladesh imaging.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#1e293b] bg-[#090d16] text-xs font-mono text-slate-400">
                      <th className="py-3 px-4 font-medium">Option</th>
                      <th className="py-3 px-4 font-medium">Projected Miss</th>
                      <th className="py-3 px-4 font-medium">Projected Pc</th>
                      <th className="py-3 px-4 font-medium">Fuel Left</th>
                      <th className="py-3 px-4 font-medium">Life Impact</th>
                      <th className="py-3 px-4 font-medium">BD Flood Pass</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#162032] font-mono tabular-nums text-xs">
                    {evaluation.strategyRows.map((row) => {
                      const isRec = row.mode === evaluation.recommendedStrategy;
                      return (
                        <tr
                          key={row.mode}
                          onClick={() => handleStrategyChange(row.mode)}
                          className={`cursor-pointer transition-colors ${
                            activeStrategy === row.mode ? 'bg-cyan-500/10' : 'hover:bg-[#131a27]/70'
                          }`}
                        >
                          <td className="py-3.5 px-4 font-sans text-sm text-white">
                            <div className="font-medium">
                              {row.label}
                              {isRec && (
                                <span className="ml-2 text-[11px] font-mono text-cyan-400">
                                  Recommended
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">{row.recommendationNote}</div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-200 whitespace-nowrap">
                            {row.projectedMissM.toLocaleString('en-US')} m
                          </td>
                          <td className="py-3.5 px-4 text-slate-200 whitespace-nowrap">
                            {formatScientificPc(row.projectedPc)}
                          </td>
                          <td className="py-3.5 px-4 text-slate-200 whitespace-nowrap">
                            {row.fuelAfterPct.toFixed(1)}%
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-slate-300">
                            {row.missionLifeDeltaMonths === 0
                              ? '0 mo'
                              : `${row.missionLifeDeltaMonths} mo`}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap font-sans text-xs">
                            <span
                              className={
                                row.floodMappingStatus === 'Protected'
                                  ? 'text-emerald-400'
                                  : row.floodMappingStatus === 'Delayed / At Risk'
                                    ? 'text-amber-400'
                                    : 'text-red-400'
                              }
                            >
                              {row.floodMappingStatus}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Official Input Parameter Snapshot */}
            <div className="lg:col-span-4 bg-[#0e131d] border border-[#1e293b] rounded-lg p-5">
              <h3 className="text-base font-semibold text-white mb-3">
                Active Alert Parameters ({scenario.cdmId})
              </h3>
              <dl className="divide-y divide-[#162032] text-xs font-mono tabular-nums">
                {[
                  ['Protected Satellite', `${scenario.satelliteName} (${scenario.altitudeKm} km)`],
                  ['Intruder Object', `${scenario.debrisName} (~${scenario.debrisSizeM} m)`],
                  ['Initial TCA', `${scenario.tcaHours} hours`],
                  ['Predicted Miss', `${scenario.missDistanceM} meters`],
                  ['Combined Uncertainty', `± ${scenario.positionUncertaintyM} meters`],
                  ['Initial Collision Pc', `${formatScientificPc(evaluation.initialPc)} (${formatOddsRatio(evaluation.initialPc)})`],
                  ['Next Fresh Radar', `In ${scenario.nextRadarUpdateHours} hours`],
                  ['Burn Upload Deadline', `${scenario.burnUploadLeadTimeHours} h before TCA (T+${evaluation.burnUploadDeadlineHours}h)`],
                  ['Fuel Remaining', `${scenario.fuelRemainingPct}% (~${scenario.missionLifeMonthsPerBurn} mo/burn)`],
                  ['Mission Task', `${scenario.scheduledTaskLocation} in ${scenario.scheduledTaskHours} h`],
                ].map(([k, v]) => (
                  <div key={k} className="py-2 flex items-baseline justify-between gap-3">
                    <dt className="text-slate-400 font-sans">{k}</dt>
                    <dd className="text-slate-100 text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Transparent Decision Logic & Stated Limitation */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 bg-[#0e131d] border border-[#1e293b] rounded-lg p-5">
              <h3 className="text-sm font-semibold text-white mb-3">
                Transparent Decision Logic Trace
              </h3>
              <div className="space-y-2.5">
                {evaluation.decisionRules.map((item) => (
                  <div
                    key={item.rule}
                    className="flex items-start justify-between gap-4 py-2 border-b border-[#162032] last:border-b-0"
                  >
                    <div className="flex items-start gap-2.5">
                      {item.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="text-sm text-slate-200">{item.rule}</div>
                        <div className="text-xs font-mono text-slate-400 mt-0.5">
                          {item.evaluated}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-mono whitespace-nowrap shrink-0 ${
                        item.passed ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    >
                      {item.passed ? 'Triggered' : 'Clear'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#0e131d] border border-[#1e293b] rounded-lg p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white mb-2">
                  Stated Model Limitations &amp; Caveats
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {evaluation.statedLimitation}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#162032] text-xs text-slate-400">
                Real satellite operations validate maneuvers with multi-agency radar covariance matrices before uplink.
              </div>
            </div>
          </div>
        </section>

        {/* Section 02: Interactive What-If Simulator & Uncertainty Overlap Visualizer */}
        <section id="simulator" className="max-w-[1380px] mx-auto px-4 sm:px-6 py-12 border-t border-[#1e293b]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-mono text-cyan-400">
                02. Interactive What-If Simulator
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-white tracking-tight">
                Adjust orbital margins, radar accuracy &amp; ΔV burns
              </h2>
              <p className="mt-1 text-sm text-slate-400 max-w-2xl">
                Moving any slider immediately updates the 3D orbital uncertainty bubbles, escape trajectory, collision probability, and fuel trade-off above.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveScenario}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0e131d] border border-[#1e293b] text-slate-200 rounded-md hover:border-cyan-500/60 transition-colors cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Scenario</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectPreset(OFFICIAL_CDM_2026_884)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0e131d] border border-[#1e293b] text-slate-300 rounded-md hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Official Case</span>
              </button>
            </div>
          </div>

          {saveMessage && (
            <div className="mb-4 text-xs font-mono text-emerald-400">{saveMessage}</div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Parameter Sliders */}
            <div className="lg:col-span-6 bg-[#0e131d] border border-[#1e293b] rounded-lg p-6 space-y-5">
              <div>
                <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                  <span className="text-slate-300 font-sans font-medium">Predicted Miss Distance</span>
                  <span className="text-cyan-400">{scenario.missDistanceM} m</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={1800}
                  step={10}
                  value={scenario.missDistanceM}
                  onChange={(e) => updateField('missDistanceM', Number(e.target.value))}
                  className="telemetry-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                  <span className="text-slate-300 font-sans font-medium">Combined Position Uncertainty (±)</span>
                  <span className="text-amber-400">±{scenario.positionUncertaintyM} m</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={1400}
                  step={10}
                  value={scenario.positionUncertaintyM}
                  onChange={(e) => updateField('positionUncertaintyM', Number(e.target.value))}
                  className="telemetry-slider"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                  <span className="text-slate-300 font-sans font-medium">Radar Shrink Factor (After T+{scenario.nextRadarUpdateHours}h)</span>
                  <span className="text-slate-200">{Math.round(scenario.radarOutcomeShrinkFactor * 100)}% of initial</span>
                </div>
                <input
                  type="range"
                  min={0.12}
                  max={0.9}
                  step={0.02}
                  value={scenario.radarOutcomeShrinkFactor}
                  onChange={(e) => updateField('radarOutcomeShrinkFactor', Number(e.target.value))}
                  className="telemetry-slider"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
                <div>
                  <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                    <span className="text-slate-300 font-sans font-medium">Avoidance Burn (ΔV)</span>
                    <span className="text-emerald-400">{scenario.plannedDeltaVMs.toFixed(2)} m/s</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={scenario.plannedDeltaVMs}
                    onChange={(e) => updateField('plannedDeltaVMs', Number(e.target.value))}
                    className="telemetry-slider"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                    <span className="text-slate-300 font-sans font-medium">Fuel Remaining</span>
                    <span className="text-amber-300">{scenario.fuelRemainingPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={100}
                    step={1}
                    value={scenario.fuelRemainingPct}
                    onChange={(e) => updateField('fuelRemainingPct', Number(e.target.value))}
                    className="telemetry-slider"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#162032] grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                    <span className="text-slate-300 font-sans font-medium">Next Radar Arrival</span>
                    <span className="text-slate-200">T+{scenario.nextRadarUpdateHours} h</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={Math.max(2, scenario.tcaHours - 4)}
                    step={0.5}
                    value={scenario.nextRadarUpdateHours}
                    onChange={(e) => updateField('nextRadarUpdateHours', Number(e.target.value))}
                    className="telemetry-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-mono mb-1.5 tabular-nums">
                    <span className="text-slate-300 font-sans font-medium">Time to Closest Approach</span>
                    <span className="text-slate-200">{scenario.tcaHours} h</span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={48}
                    step={1}
                    value={scenario.tcaHours}
                    onChange={(e) => updateField('tcaHours', Number(e.target.value))}
                    className="telemetry-slider"
                  />
                </div>
              </div>
            </div>

            {/* Right: Live Uncertainty Diagram + Saved Scenarios */}
            <div className="lg:col-span-6 flex flex-col gap-6">
              <UncertaintyDiagram
                missDistanceM={evaluation.effectiveMissM}
                uncertaintyM={evaluation.effectiveUncertaintyM}
                currentPc={evaluation.currentPc}
                satelliteName={scenario.satelliteName}
                debrisName={scenario.debrisName}
              />

              {savedList.length > 0 && (
                <div className="bg-[#0e131d] border border-[#1e293b] rounded-lg p-5">
                  <h3 className="text-sm font-semibold text-white mb-3">
                    Saved What-If Scenarios (Browser Storage)
                  </h3>
                  <div className="divide-y divide-[#162032] text-xs">
                    {savedList.map((entry) => (
                      <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => handleSelectPreset(entry.scenario)}
                          className="text-left hover:text-cyan-400 transition-colors cursor-pointer min-w-0"
                        >
                          <div className="font-medium text-slate-200 truncate">
                            {entry.scenario.cdmId} · Miss {entry.scenario.missDistanceM} m · ±{entry.scenario.positionUncertaintyM} m
                          </div>
                          <div className="font-mono text-slate-500">
                            Fuel {entry.scenario.fuelRemainingPct}% · ΔV {entry.scenario.plannedDeltaVMs.toFixed(2)} m/s · Saved {entry.savedAt}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSaved(entry.id)}
                          aria-label="Delete saved scenario"
                          className="p-1.5 text-slate-500 hover:text-red-400 transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Visual Mission Milestone Timeline Section */}
        <section id="timeline" className="max-w-[1380px] mx-auto px-4 sm:px-6 py-12 border-t border-[#1e293b]">
          <div className="mb-8">
            <p className="text-xs font-mono text-cyan-400">Mission Schedule &amp; Deadlines</p>
            <h2 className="mt-1 text-2xl font-semibold text-white tracking-tight">
              From alert receipt to safe passage over Bangladesh
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              {
                hour: 0,
                title: 'CDM Alert Received',
                time: 'T+0h',
                detail: `${scenario.cdmId} flags ${scenario.missDistanceM} m predicted pass with ±${scenario.positionUncertaintyM} m uncertainty.`,
              },
              {
                hour: scenario.nextRadarUpdateHours,
                title: 'Fresh Radar Update',
                time: `T+${scenario.nextRadarUpdateHours}h`,
                detail: `Error bubble shrinks to ~±${Math.round(scenario.positionUncertaintyM * scenario.radarOutcomeShrinkFactor)} m so operators avoid blind fuel burns.`,
              },
              {
                hour: evaluation.burnUploadDeadlineHours,
                title: 'Burn Upload Deadline',
                time: `T+${evaluation.burnUploadDeadlineHours}h`,
                detail: `Maneuver commands must upload ≥${scenario.burnUploadLeadTimeHours} h prior to TCA.`,
              },
              {
                hour: scenario.scheduledTaskHours,
                title: 'Coastal Flood Mapping',
                time: `T+${scenario.scheduledTaskHours}h`,
                detail: `Scheduled imaging pass over ${scenario.scheduledTaskLocation} (protects lives & disaster response).`,
              },
              {
                hour: scenario.tcaHours,
                title: 'Closest Approach (TCA)',
                time: `T+${scenario.tcaHours}h`,
                detail: `Minimum separation at ${scenario.altitudeKm} km altitude (${scenario.orbitalSpeedKmS} km/s relative orbital speed).`,
              },
            ].map((node) => {
              const reached = simHours >= node.hour;
              return (
                <button
                  key={node.title}
                  type="button"
                  onClick={() => handleQuickJump(node.hour)}
                  className={`text-left rounded-lg border p-5 transition-colors cursor-pointer ${
                    reached
                      ? 'bg-cyan-500/10 border-cyan-500/50'
                      : 'bg-[#0e131d] border-[#1e293b] hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className={reached ? 'text-cyan-400 font-semibold' : 'text-slate-400'}>
                      {node.time}
                    </span>
                    <span className="text-slate-500">{reached ? 'Reached' : 'Jump'}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-white">{node.title}</h3>
                  <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{node.detail}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 03: Fact Sheet & Searchable Data Dictionary */}
        <GlossaryAndFacts />

        {/* Section 04: Official Camp Submission Kit & 1-Page Project Sheet */}
        <SubmissionKit />
      </main>

      <footer className="no-print border-t border-[#1e293b] bg-[#07090e] py-8 px-4 sm:px-6">
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            Meghna Guard · Built for the 3rd BSCF National Astronomy Camp-26 (Secondary Group)
          </div>
          <div className="font-mono">
            Reference case: CDM-2026-884 · Meghna-Sat 1 vs SL-16 DEB · LEO 540 km
          </div>
        </div>
      </footer>
    </div>
  );
}
