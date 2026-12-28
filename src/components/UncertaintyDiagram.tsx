import React from 'react';
import { formatScientificPc, NASA_ACTION_THRESHOLD } from '../engine/decisionEngine';

interface UncertaintyDiagramProps {
  missDistanceM: number;
  uncertaintyM: number;
  currentPc: number;
  satelliteName: string;
  debrisName: string;
}

/**
 * Scaled SVG 2D cross-section explaining WHY a 420 m miss still overlaps
 * when position uncertainty is ±650 m, plus a logarithmic Pc risk gauge
 * anchored on NASA's 1-in-10,000 (10^-4) maneuver planning threshold.
 */
export const UncertaintyDiagram: React.FC<UncertaintyDiagramProps> = ({
  missDistanceM,
  uncertaintyM,
  currentPc,
  satelliteName,
  debrisName,
}) => {
  const overlap = uncertaintyM > missDistanceM;
  const maxSpan = Math.max(1000, missDistanceM + uncertaintyM * 1.15);
  const pxPerMeter = 180 / maxSpan;

  const satX = 160;
  const debX = satX + Math.min(240, missDistanceM * pxPerMeter);
  const centerY = 92;
  const bubbleR = Math.max(16, Math.min(82, uncertaintyM * pxPerMeter));

  // Logarithmic Pc bar from 1e-6 (safe) to 1e-2 (critical)
  const logPc = Math.log10(Math.max(1e-6, Math.min(1e-2, currentPc)));
  const pcPct = ((logPc - -6) / (-2 - -6)) * 100;
  const thresholdPct = ((Math.log10(NASA_ACTION_THRESHOLD) - -6) / 4) * 100; // 50%

  return (
    <div className="bg-[#090d16] border border-[#1e293b] rounded-lg p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h4 className="text-sm font-semibold text-white">
            Uncertainty Bubble Cross-Section (TCA Plane)
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            {overlap
              ? `Overlap detected: ±${uncertaintyM} m margin is wider than the ${missDistanceM.toLocaleString('en-US')} m predicted gap.`
              : `Clear margin: ${missDistanceM.toLocaleString('en-US')} m gap exceeds the ±${uncertaintyM} m error bubble.`}
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-300">
          {overlap ? '▲ Paths Overlap' : '● Clear Separation'}
        </div>
      </div>

      <svg
        viewBox="0 0 540 175"
        className="w-full h-auto bg-[#07090e] border border-[#162032] rounded-md"
        role="img"
        aria-label={`Uncertainty bubble diagram comparing ${missDistanceM} meter miss distance against plus or minus ${uncertaintyM} meter error`}
      >
        {/* Subtle grid */}
        {[90, 180, 270, 360, 450].map((x) => (
          <line key={x} x1={x} y1={0} x2={x} y2={175} stroke="#162032" strokeWidth="1" />
        ))}
        <line x1={0} y1={centerY} x2={540} y2={centerY} stroke="#1e293b" strokeDasharray="3 4" />

        {/* Meghna-Sat 1 bubble */}
        <circle
          cx={satX}
          cy={centerY}
          r={bubbleR}
          fill="#06b6d4"
          fillOpacity="0.14"
          stroke="#06b6d4"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        {/* Debris bubble */}
        <circle
          cx={debX}
          cy={centerY}
          r={bubbleR * 0.92}
          fill={overlap ? '#ef4444' : '#64748b'}
          fillOpacity={overlap ? '0.16' : '0.1'}
          stroke={overlap ? '#ef4444' : '#64748b'}
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />

        {/* Hard bodies */}
        <circle cx={satX} cy={centerY} r={5} fill="#22d3ee" />
        <circle cx={debX} cy={centerY} r={4} fill="#ef4444" />

        {/* Miss distance bracket */}
        <line x1={satX} y1={28} x2={debX} y2={28} stroke="#fbbf24" strokeWidth="1.5" />
        <line x1={satX} y1={22} x2={satX} y2={34} stroke="#fbbf24" strokeWidth="1.5" />
        <line x1={debX} y1={22} x2={debX} y2={34} stroke="#fbbf24" strokeWidth="1.5" />
        <text
          x={(satX + debX) / 2}
          y={19}
          textAnchor="middle"
          fill="#fbbf24"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
        >
          Miss {missDistanceM.toLocaleString('en-US')} m
        </text>

        {/* Labels */}
        <text
          x={satX}
          y={156}
          textAnchor="middle"
          fill="#67e8f9"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
        >
          {satelliteName} (±{uncertaintyM} m)
        </text>
        <text
          x={Math.min(470, debX + 24)}
          y={156}
          textAnchor="middle"
          fill="#fca5a5"
          fontSize="11"
          fontFamily="IBM Plex Mono, monospace"
        >
          {debrisName}
        </text>
      </svg>

      {/* Logarithmic Collision Probability Bar vs NASA 10^-4 Threshold */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 mb-1.5">
          <span>Safe (10⁻⁶)</span>
          <span className="text-amber-300">NASA threshold (10⁻⁴)</span>
          <span>Critical (10⁻²)</span>
        </div>
        <div className="relative h-2.5 bg-[#131a27] rounded-full overflow-visible border border-[#1e293b]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              currentPc < NASA_ACTION_THRESHOLD
                ? 'bg-emerald-500'
                : currentPc < 1e-3
                  ? 'bg-amber-500'
                  : 'bg-red-500'
            }`}
            style={{ width: `${Math.max(3, Math.min(100, pcPct))}%` }}
          />
          <div
            className="absolute top-[-4px] bottom-[-4px] w-0.5 bg-white"
            style={{ left: `${thresholdPct}%` }}
            title="NASA 1 in 10,000 maneuver threshold"
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono tabular-nums">
          <span className="text-slate-400">Current risk position</span>
          <span className="text-white font-semibold">Pc = {formatScientificPc(currentPc)}</span>
        </div>
      </div>
    </div>
  );
};
