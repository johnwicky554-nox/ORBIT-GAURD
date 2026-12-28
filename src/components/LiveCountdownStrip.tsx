import React, { useEffect, useState } from 'react';
import { CdmScenario } from '../data/cdmData';
import {
  DecisionEvaluation,
  formatCountdownHours,
  formatScientificPc,
} from '../engine/decisionEngine';

interface LiveCountdownStripProps {
  scenario: CdmScenario;
  evaluation: DecisionEvaluation;
  isPlaying: boolean;
  onJumpToHour: (hour: number) => void;
}

/**
 * Full-width precision telemetry countdown strip displaying all critical mission times
 * from the CDM-2026-884 case: TCA, Fresh Radar Update, Burn Upload Deadline,
 * Coastal Flood-Mapping Pass over Southern Bangladesh, Fuel Remaining, and Pc.
 */
export const LiveCountdownStrip: React.FC<LiveCountdownStripProps> = ({
  scenario,
  evaluation,
  isPlaying,
  onJumpToHour,
}) => {
  // Subtle real-time second tick when simulation is paused so countdown displays feel alive
  const [wallOffsetSec, setWallOffsetSec] = useState(0);

  useEffect(() => {
    setWallOffsetSec(0);
    if (isPlaying) return;
    const timer = window.setInterval(() => {
      setWallOffsetSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, evaluation.currentSimHours, scenario.id]);

  const offsetHours = wallOffsetSec / 3600;

  const tcaLive = Math.max(0, evaluation.hoursToTca - offsetHours);
  const radarLive = Math.max(0, evaluation.hoursToRadarUpdate - offsetHours);
  const cutoffLive = Math.max(0, evaluation.hoursToBurnDeadline - offsetHours);
  const floodLive = Math.max(0, evaluation.hoursToFloodPass - offsetHours);

  const items = [
    {
      label: 'Time to Closest Approach (TCA)',
      value: formatCountdownHours(tcaLive),
      sub: `Alt ${scenario.altitudeKm} km · ${scenario.orbitalSpeedKmS} km/s`,
      targetHour: scenario.tcaHours,
      accent: 'text-white',
    },
    {
      label: 'Next Fresh Radar Update',
      value: evaluation.hasRadarUpdated ? 'Received' : formatCountdownHours(radarLive),
      sub: evaluation.hasRadarUpdated
        ? `Error shrunk to ±${evaluation.effectiveUncertaintyM} m`
        : `Scheduled at T+${scenario.nextRadarUpdateHours}h`,
      targetHour: scenario.nextRadarUpdateHours,
      accent: evaluation.hasRadarUpdated ? 'text-emerald-400' : 'text-amber-400',
    },
    {
      label: 'Burn Upload Deadline',
      value: evaluation.isPastBurnDeadline ? 'Passed' : formatCountdownHours(cutoffLive),
      sub: `${scenario.burnUploadLeadTimeHours}h before TCA (T+${evaluation.burnUploadDeadlineHours}h)`,
      targetHour: evaluation.burnUploadDeadlineHours,
      accent: evaluation.isPastBurnDeadline ? 'text-red-400' : 'text-cyan-400',
    },
    {
      label: 'Bangladesh Flood-Mapping Pass',
      value: floodLive <= 0 ? 'Completed' : formatCountdownHours(floodLive),
      sub: `${scenario.scheduledTaskLocation} (T+${scenario.scheduledTaskHours}h)`,
      targetHour: scenario.scheduledTaskHours,
      accent: 'text-slate-100',
    },
    {
      label: 'Onboard Fuel Remaining',
      value: `${evaluation.effectiveFuelRemainingPct.toFixed(1)}%`,
      sub:
        evaluation.missionLifeCostMonths > 0
          ? `Burn uses ~${evaluation.missionLifeCostMonths} mo life`
          : `1 burn ≈ ~${scenario.missionLifeMonthsPerBurn} mo life`,
      targetHour: scenario.burnPlannedAtHours,
      accent: evaluation.effectiveFuelRemainingPct <= 10 ? 'text-red-400' : 'text-amber-400',
    },
    {
      label: 'Collision Probability (Pc)',
      value: formatScientificPc(evaluation.currentPc),
      sub: `${evaluation.oddsLabel} · NASA threshold 10⁻⁴`,
      targetHour: scenario.tcaHours,
      accent:
        evaluation.riskAccent === 'emerald'
          ? 'text-emerald-400'
          : evaluation.riskAccent === 'amber'
            ? 'text-amber-400'
            : 'text-red-400',
    },
  ];

  return (
    <div
      id="timeline-strip"
      className="w-full bg-[#0e131d] border-b border-[#1e293b]"
    >
      <div className="max-w-[1380px] mx-auto grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y md:divide-y-0 md:divide-x divide-[#1e293b]">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onJumpToHour(item.targetHour)}
            className="text-left px-4 py-3.5 hover:bg-[#131a27] transition-colors cursor-pointer group"
            title={`Jump 3D view to ${item.label}`}
          >
            <div className="text-[11px] font-medium text-slate-400 truncate group-hover:text-slate-300">
              {item.label}
            </div>
            <div className={`mt-1 text-lg font-mono font-semibold tabular-nums ${item.accent}`}>
              {item.value}
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-400 truncate">
              {item.sub}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
