import { CdmScenario } from '../data/cdmData';

export const NASA_ACTION_THRESHOLD = 1e-4; // 1 in 10,000
export const HIGH_EMERGENCY_THRESHOLD = 1e-3; // 1 in 1,000

export type StrategyMode = 'wait-radar' | 'burn-now' | 'no-burn';

export type RiskLevel = 'GREEN-CLEAR' | 'AMBER-HOLD' | 'RED-MANEUVER' | 'RED-CRITICAL';

export interface StrategyComparisonRow {
  mode: StrategyMode;
  label: string;
  fuelAfterPct: number;
  fuelUsedPct: number;
  missionLifeDeltaMonths: number;
  projectedPc: number;
  projectedMissM: number;
  floodMappingStatus: 'Protected' | 'Delayed / At Risk' | 'High Loss Risk';
  recommendationNote: string;
}

export interface DecisionEvaluation {
  currentSimHours: number;
  hoursToTca: number;
  burnUploadDeadlineHours: number;
  hoursToBurnDeadline: number;
  hoursToRadarUpdate: number;
  hoursToFloodPass: number;
  hasRadarUpdated: boolean;
  isPastBurnDeadline: boolean;
  isBurnExecuted: boolean;
  effectiveMissM: number;
  effectiveUncertaintyM: number;
  uncertaintyOverlaps: boolean;
  currentPc: number;
  initialPc: number;
  postRadarPc: number;
  postBurnPc: number;
  oddsLabel: string;
  riskLevel: RiskLevel;
  riskHeadline: string;
  riskBadgeGlyph: string;
  riskAccent: 'emerald' | 'amber' | 'red';
  recommendedStrategy: StrategyMode;
  recommendedLabel: string;
  whyThisMatters: string;
  nextThreeChecks: Array<{
    step: number;
    title: string;
    detail: string;
    dueAt: string;
  }>;
  decisionRules: Array<{
    rule: string;
    evaluated: string;
    passed: boolean;
  }>;
  statedLimitation: string;
  escapeSeparationKm: number; // Visualized 3D separation boost from delta-V
  strategyRows: StrategyComparisonRow[];
  effectiveFuelRemainingPct: number;
  missionLifeCostMonths: number;
}

/**
 * Simplified 2D circular Gaussian conjunction probability approximation.
 * Scales smoothly with miss distance (d), 1-sigma combined uncertainty (sigma),
 * and hard-body combined radius (R), anchored precisely to 8.5e-4 for CDM-2026-884
 * when matching the official baseline parameters.
 */
export function computeCollisionProbability(
  missDistanceM: number,
  uncertaintyM: number,
  debrisSizeM: number,
  anchor?: { baselinePc: number | null; miss: number; sigma: number }
): number {
  const safeSigma = Math.max(25, uncertaintyM);
  const safeMiss = Math.max(0, missDistanceM);
  // Effective hard-body combined radius (~satellite bus ~2.2m + debris size + safety envelope)
  const hardBodyRadius = 2.2 + Math.max(0.1, debrisSizeM);

  const rawGaussianPc = (miss: number, sigma: number) => {
    const r2 = hardBodyRadius * hardBodyRadius;
    const s2 = sigma * sigma;
    const exponent = -(miss * miss) / (2 * s2);
    // Standard isotropic 2D Gaussian integral approximation: (R^2 / 2σ^2) * exp(-d^2 / 2σ^2)
    // Scale factor accounts for elliptical along-track / cross-track covariance projection
    const kCalibration = 18.2;
    return Math.min(0.95, Math.max(1e-9, kCalibration * (r2 / (2 * s2)) * Math.exp(exponent)));
  };

  const currentRaw = rawGaussianPc(safeMiss, safeSigma);

  if (anchor && anchor.baselinePc !== null) {
    const anchorRaw = rawGaussianPc(anchor.miss, anchor.sigma);
    if (anchorRaw > 0) {
      const scaled = (currentRaw / anchorRaw) * anchor.baselinePc;
      return Math.min(0.95, Math.max(1e-9, scaled));
    }
  }

  return currentRaw;
}

export function formatScientificPc(pc: number): string {
  if (pc >= 0.01) return `${(pc * 100).toFixed(2)}%`;
  const exp = Math.floor(Math.log10(pc));
  const mantissa = pc / Math.pow(10, exp);
  const supMap: Record<string, string> = {
    '-': '⁻',
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
  };
  const expStr = String(exp)
    .split('')
    .map((ch) => supMap[ch] || ch)
    .join('');
  return `${mantissa.toFixed(1)} × 10${expStr}`;
}

export function formatOddsRatio(pc: number): string {
  if (pc >= 0.5) return `~1 in ${(1 / pc).toFixed(1)}`;
  const denom = Math.round(1 / Math.max(pc, 1e-9));
  if (denom >= 1_000_000) return `< 1 in 1,000,000`;
  return `~1 in ${denom.toLocaleString('en-US')}`;
}

export function formatCountdownHours(hours: number): string {
  if (hours <= 0) return '00:00:00';
  const totalSec = Math.round(hours * 3600);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function evaluateConjunction(
  scenario: CdmScenario,
  currentSimHours: number,
  activeStrategy: StrategyMode,
  customBurnActive: boolean
): DecisionEvaluation {
  const clampedHours = Math.max(0, Math.min(scenario.tcaHours, currentSimHours));
  const hoursToTca = Math.max(0, scenario.tcaHours - clampedHours);
  const burnUploadDeadlineHours = Math.max(0, scenario.tcaHours - scenario.burnUploadLeadTimeHours);
  const hoursToBurnDeadline = burnUploadDeadlineHours - clampedHours;
  const hoursToRadarUpdate = scenario.nextRadarUpdateHours - clampedHours;
  const hoursToFloodPass = scenario.scheduledTaskHours - clampedHours;

  const hasRadarUpdated = clampedHours >= scenario.nextRadarUpdateHours;
  const isPastBurnDeadline = clampedHours > burnUploadDeadlineHours;

  const anchor =
    scenario.baselinePc !== null
      ? {
          baselinePc: scenario.baselinePc,
          miss: scenario.missDistanceM,
          sigma: scenario.positionUncertaintyM,
        }
      : undefined;

  const initialPc = computeCollisionProbability(
    scenario.missDistanceM,
    scenario.positionUncertaintyM,
    scenario.debrisSizeM,
    anchor
  );

  // State after fresh radar scan arrives
  const refinedMissM = Math.max(40, Math.round(scenario.missDistanceM + scenario.radarOutcomeMissShiftM));
  const refinedUncertaintyM = Math.max(45, Math.round(scenario.positionUncertaintyM * scenario.radarOutcomeShrinkFactor));

  const postRadarPc = computeCollisionProbability(
    refinedMissM,
    refinedUncertaintyM,
    scenario.debrisSizeM,
    anchor
  );

  // Along-track orbital phasing shift from a ΔV burn (~1.2 km miss per 0.1 m/s executed 12h before TCA)
  const leadTimeFactor = Math.max(0.25, (scenario.tcaHours - scenario.burnPlannedAtHours) / 14);
  const deltaVBoostM = Math.round(scenario.plannedDeltaVMs * 3200 * leadTimeFactor);

  // When a burn is active/executed via user strategy or custom slider toggle
  const shouldApplyBurnNow =
    customBurnActive ||
    (activeStrategy === 'burn-now' && clampedHours >= Math.min(scenario.burnPlannedAtHours, burnUploadDeadlineHours)) ||
    (activeStrategy === 'burn-now' && scenario.plannedDeltaVMs > 0);

  const isBurnExecuted =
    (activeStrategy === 'burn-now' && scenario.plannedDeltaVMs > 0) ||
    (customBurnActive && scenario.plannedDeltaVMs > 0 && clampedHours >= scenario.burnPlannedAtHours);

  const preBurnMiss = hasRadarUpdated ? refinedMissM : scenario.missDistanceM;
  const preBurnSigma = hasRadarUpdated ? refinedUncertaintyM : scenario.positionUncertaintyM;

  const postBurnMissM = preBurnMiss + deltaVBoostM;
  const postBurnPc = computeCollisionProbability(
    postBurnMissM,
    preBurnSigma,
    scenario.debrisSizeM,
    anchor
  );

  const effectiveMissM =
    activeStrategy === 'burn-now' || (isBurnExecuted && activeStrategy !== 'no-burn')
      ? postBurnMissM
      : preBurnMiss;

  const effectiveUncertaintyM = preBurnSigma;
  const uncertaintyOverlaps = effectiveUncertaintyM > effectiveMissM;

  const currentPc =
    activeStrategy === 'burn-now' || (isBurnExecuted && activeStrategy !== 'no-burn')
      ? postBurnPc
      : hasRadarUpdated
        ? postRadarPc
        : initialPc;

  const effectiveFuelRemainingPct =
    activeStrategy === 'burn-now' || (isBurnExecuted && activeStrategy !== 'no-burn')
      ? Math.max(0, scenario.fuelRemainingPct - scenario.fuelCostPerBurnPct)
      : scenario.fuelRemainingPct;

  const missionLifeCostMonths =
    activeStrategy === 'burn-now' || (isBurnExecuted && activeStrategy !== 'no-burn')
      ? scenario.missionLifeMonthsPerBurn
      : 0;

  // Transparent rule-based recommendation engine (works independently of UI tab)
  const canWaitForRadar =
    scenario.nextRadarUpdateHours < burnUploadDeadlineHours &&
    burnUploadDeadlineHours - scenario.nextRadarUpdateHours >= 2;

  const radarClearsRisk = postRadarPc < NASA_ACTION_THRESHOLD && refinedUncertaintyM < refinedMissM;
  const lowFuelConstraint = scenario.fuelRemainingPct <= 10;

  let recommendedStrategy: StrategyMode;
  if (initialPc < NASA_ACTION_THRESHOLD && !uncertaintyOverlaps) {
    recommendedStrategy = 'no-burn';
  } else if (!hasRadarUpdated && canWaitForRadar && initialPc < HIGH_EMERGENCY_THRESHOLD) {
    recommendedStrategy = 'wait-radar';
  } else if (hasRadarUpdated && radarClearsRisk) {
    recommendedStrategy = 'no-burn';
  } else {
    recommendedStrategy = 'burn-now';
  }

  // Risk state (never hue-only; includes explicit glyph & text label)
  let riskLevel: RiskLevel;
  let riskHeadline: string;
  let riskBadgeGlyph: string;
  let riskAccent: 'emerald' | 'amber' | 'red';

  if (currentPc < NASA_ACTION_THRESHOLD && !uncertaintyOverlaps) {
    riskLevel = 'GREEN-CLEAR';
    riskHeadline = 'Safe separation — hold fuel';
    riskBadgeGlyph = '●';
    riskAccent = 'emerald';
  } else if (!hasRadarUpdated && canWaitForRadar && currentPc >= NASA_ACTION_THRESHOLD && currentPc < HIGH_EMERGENCY_THRESHOLD) {
    riskLevel = 'AMBER-HOLD';
    riskHeadline = 'Wait for radar update before burning';
    riskBadgeGlyph = '▲';
    riskAccent = 'amber';
  } else if (currentPc >= HIGH_EMERGENCY_THRESHOLD || (uncertaintyOverlaps && isPastBurnDeadline)) {
    riskLevel = 'RED-CRITICAL';
    riskHeadline = isPastBurnDeadline
      ? 'Past burn upload deadline — monitor pass'
      : 'Urgent avoidance burn recommended';
    riskBadgeGlyph = '✖';
    riskAccent = 'red';
  } else {
    riskLevel = 'RED-MANEUVER';
    riskHeadline = 'Plan ΔV avoidance burn before deadline';
    riskBadgeGlyph = '▲';
    riskAccent = 'red';
  }

  const recommendedLabel =
    recommendedStrategy === 'wait-radar'
      ? 'Wait for Radar Update (Hold Fuel)'
      : recommendedStrategy === 'burn-now'
        ? 'Prepare & Execute ΔV Burn'
        : 'No Burn — Conserve Fuel';

  const windowBufferHours = Math.max(0, burnUploadDeadlineHours - scenario.nextRadarUpdateHours).toFixed(1);

  const whyThisMatters =
    recommendedStrategy === 'wait-radar'
      ? `${scenario.satelliteName} faces a ${formatScientificPc(initialPc)} (${formatOddsRatio(initialPc)}) collision probability — above NASA’s 1-in-10,000 threshold — because the ±${scenario.positionUncertaintyM} m error bubble is wider than the ${scenario.missDistanceM} m miss distance. However, firing thrusters immediately would waste ${scenario.fuelCostPerBurnPct}% of the remaining ${scenario.fuelRemainingPct}% fuel (~${scenario.missionLifeMonthsPerBurn} months of mission life) and interrupt the ${scenario.scheduledTaskName} over ${scenario.scheduledTaskLocation} in ${scenario.scheduledTaskHours} h. Waiting for the fresh radar pass in ${scenario.nextRadarUpdateHours} h still leaves a ${windowBufferHours} h buffer before the burn upload deadline (${burnUploadDeadlineHours} h from now).`
      : recommendedStrategy === 'burn-now'
        ? `Even with limited fuel (${scenario.fuelRemainingPct}% remaining), the collision odds (${formatScientificPc(currentPc)}, ${formatOddsRatio(currentPc)}) and overlapping ±${effectiveUncertaintyM} m error bubble exceed safe margins for a ${scenario.orbitalSpeedKmS} km/s impact. Uploading a small ${scenario.plannedDeltaVMs.toFixed(2)} m/s avoidance burn before T+${burnUploadDeadlineHours}h protects the satellite while minimizing disruption to the ${scenario.scheduledTaskLocation} pass.`
        : `Refined tracking keeps the predicted gap (${effectiveMissM} m) cleanly outside the ±${effectiveUncertaintyM} m error bubble, dropping collision odds to ${formatScientificPc(currentPc)}. Holding off on thrusters saves ${scenario.fuelCostPerBurnPct}% propellant (~${scenario.missionLifeMonthsPerBurn} months of mission life) and preserves the ${scenario.scheduledTaskName} schedule.`;

  const nextThreeChecks = [
    {
      step: 1,
      title: hasRadarUpdated ? 'Review updated ephemeris & shrunk bubble' : 'Ingest fresh ground-radar update',
      detail: hasRadarUpdated
        ? `Uncertainty narrowed from ±${scenario.positionUncertaintyM} m to ±${refinedUncertaintyM} m; recompute Pc (${formatScientificPc(postRadarPc)}).`
        : `Wait for the radar scan at T+${scenario.nextRadarUpdateHours}h to shrink the ±${scenario.positionUncertaintyM} m error margin before committing fuel.`,
      dueAt: hasRadarUpdated ? 'Completed' : `In ${Math.max(0, scenario.nextRadarUpdateHours - clampedHours).toFixed(1)} h`,
    },
    {
      step: 2,
      title: 'Lock Go / No-Go before upload cutoff',
      detail: `If post-radar Pc remains > 10⁻⁴ (1 in 10,000), upload the ${scenario.plannedDeltaVMs.toFixed(2)} m/s ΔV burn command (${lowFuelConstraint ? 'extra caution: low fuel!' : `costs ~${scenario.missionLifeMonthsPerBurn} mo life`}).`,
      dueAt: hoursToBurnDeadline > 0 ? `Deadline in ${hoursToBurnDeadline.toFixed(1)} h` : 'Cutoff passed',
    },
    {
      step: 3,
      title: `Confirm ${scenario.scheduledTaskName}`,
      detail: `Verify pointing lock and ground-station downlink for ${scenario.scheduledTaskLocation} (T+${scenario.scheduledTaskHours}h), then verify safe pass at TCA (T+${scenario.tcaHours}h).`,
      dueAt: hoursToFloodPass > 0 ? `In ${hoursToFloodPass.toFixed(1)} h` : 'Pass completed',
    },
  ];

  const decisionRules = [
    {
      rule: 'Collision Probability > NASA Action Threshold (10⁻⁴)',
      evaluated: `Pc = ${formatScientificPc(currentPc)} vs 1.0 × 10⁻⁴`,
      passed: currentPc > NASA_ACTION_THRESHOLD,
    },
    {
      rule: 'Position Uncertainty Exceeds Predicted Miss Distance',
      evaluated: `±${effectiveUncertaintyM} m vs ${effectiveMissM} m gap`,
      passed: uncertaintyOverlaps,
    },
    {
      rule: 'Fresh Radar Arrives ≥ 2 h Before Burn Upload Deadline',
      evaluated: `Radar T+${scenario.nextRadarUpdateHours}h · Cutoff T+${burnUploadDeadlineHours}h (${windowBufferHours} h buffer)`,
      passed: canWaitForRadar,
    },
    {
      rule: 'Fuel Reserve Impact & Mission Trade-off Check',
      evaluated: `${scenario.fuelRemainingPct}% left · 1 burn ≈ ${scenario.missionLifeMonthsPerBurn} mo lost`,
      passed: scenario.fuelRemainingPct <= 20,
    },
  ];

  const strategyRows: StrategyComparisonRow[] = [
    {
      mode: 'wait-radar',
      label: 'Wait for Radar (Recommended Hold)',
      fuelAfterPct: radarClearsRisk ? scenario.fuelRemainingPct : Math.max(0, scenario.fuelRemainingPct - scenario.fuelCostPerBurnPct),
      fuelUsedPct: radarClearsRisk ? 0 : scenario.fuelCostPerBurnPct,
      missionLifeDeltaMonths: radarClearsRisk ? 0 : -scenario.missionLifeMonthsPerBurn,
      projectedPc: postRadarPc,
      projectedMissM: refinedMissM,
      floodMappingStatus: radarClearsRisk ? 'Protected' : 'Delayed / At Risk',
      recommendationNote: radarClearsRisk
        ? `Uncertainty shrinks to ±${refinedUncertaintyM} m — Pc falls below 10⁻⁴, saving 100% of burn fuel.`
        : `Refined Pc stays elevated; triggers informed burn before T+${burnUploadDeadlineHours}h cutoff.`,
    },
    {
      mode: 'burn-now',
      label: `Execute ΔV Burn Now (${scenario.plannedDeltaVMs.toFixed(2)} m/s)`,
      fuelAfterPct: Math.max(0, scenario.fuelRemainingPct - scenario.fuelCostPerBurnPct),
      fuelUsedPct: scenario.fuelCostPerBurnPct,
      missionLifeDeltaMonths: -scenario.missionLifeMonthsPerBurn,
      projectedPc: postBurnPc,
      projectedMissM: postBurnMissM,
      floodMappingStatus: 'Delayed / At Risk',
      recommendationNote: `Guarantees wide separation (+${deltaVBoostM.toLocaleString('en-US')} m) immediately, but spends fuel before radar confirms risk.`,
    },
    {
      mode: 'no-burn',
      label: 'Do Nothing (Skip Maneuver)',
      fuelAfterPct: scenario.fuelRemainingPct,
      fuelUsedPct: 0,
      missionLifeDeltaMonths: 0,
      projectedPc: hasRadarUpdated ? postRadarPc : initialPc,
      projectedMissM: hasRadarUpdated ? refinedMissM : scenario.missDistanceM,
      floodMappingStatus: (hasRadarUpdated ? postRadarPc : initialPc) > NASA_ACTION_THRESHOLD ? 'High Loss Risk' : 'Protected',
      recommendationNote:
        (hasRadarUpdated ? postRadarPc : initialPc) > NASA_ACTION_THRESHOLD
          ? `Saves fuel, but accepts ${formatOddsRatio(hasRadarUpdated ? postRadarPc : initialPc)} risk of total satellite loss at 7.5 km/s.`
          : 'Safe option once fresh tracking lowers Pc below NASA’s 1-in-10,000 threshold.',
    },
  ];

  const statedLimitation =
    'Assumes a simplified 2D circular Gaussian error bubble around the predicted conjunction and a fixed linear along-track shift from ΔV. Does not ingest live Space-Track/CelesTrak TLE ephemerides, atmospheric drag fluctuations at 540 km, secondary conjunction screening against neighboring satellites, or 3D covariance ellipsoid orientation.';

  return {
    currentSimHours: clampedHours,
    hoursToTca,
    burnUploadDeadlineHours,
    hoursToBurnDeadline,
    hoursToRadarUpdate,
    hoursToFloodPass,
    hasRadarUpdated,
    isPastBurnDeadline,
    isBurnExecuted: isBurnExecuted || shouldApplyBurnNow,
    effectiveMissM,
    effectiveUncertaintyM,
    uncertaintyOverlaps,
    currentPc,
    initialPc,
    postRadarPc,
    postBurnPc,
    oddsLabel: formatOddsRatio(currentPc),
    riskLevel,
    riskHeadline,
    riskBadgeGlyph,
    riskAccent,
    recommendedStrategy,
    recommendedLabel,
    whyThisMatters,
    nextThreeChecks,
    decisionRules,
    statedLimitation,
    escapeSeparationKm: activeStrategy === 'burn-now' || isBurnExecuted ? Math.max(0.28, Math.min(1.6, deltaVBoostM / 1100)) : 0,
    strategyRows,
    effectiveFuelRemainingPct,
    missionLifeCostMonths,
  };
}
