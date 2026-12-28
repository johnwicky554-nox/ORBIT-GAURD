export interface CdmScenario {
  id: string;
  cdmId: string;
  label: string;
  isOfficialCommonCase?: boolean;
  satelliteName: string;
  satelliteRole: string;
  altitudeKm: number;
  orbitalSpeedKmS: number;
  debrisName: string;
  debrisSizeM: number;
  debrisDescription: string;
  tcaHours: number;
  missDistanceM: number;
  positionUncertaintyM: number;
  baselinePc: number | null; // Explicit anchor for CDM-2026-884 (8.5e-4)
  nextRadarUpdateHours: number;
  burnUploadLeadTimeHours: number; // hours BEFORE TCA deadline
  fuelRemainingPct: number;
  fuelCostPerBurnPct: number; // % fuel consumed by one avoidance burn
  missionLifeMonthsPerBurn: number;
  scheduledTaskName: string;
  scheduledTaskLocation: string;
  scheduledTaskHours: number;
  radarOutcomeShrinkFactor: number; // Multiplier applied after fresh radar arrives (e.g., 0.25 = 4x tighter)
  radarOutcomeMissShiftM: number; // Shift in predicted miss distance after radar update
  plannedDeltaVMs: number; // m/s avoidance burn magnitude
  burnPlannedAtHours: number; // hours from T+0 when burn executes
}

export const OFFICIAL_CDM_2026_884: CdmScenario = {
  id: 'cdm-2026-884',
  cdmId: 'CDM-2026-884',
  label: 'CDM-2026-884 (Official Case)',
  isOfficialCommonCase: true,
  satelliteName: 'Meghna-Sat 1',
  satelliteRole: 'Active Earth-Observation Satellite',
  altitudeKm: 540,
  orbitalSpeedKmS: 7.5,
  debrisName: 'SL-16 DEB',
  debrisSizeM: 0.4,
  debrisDescription: 'Dead Rocket Fragment (Uncontrollable)',
  tcaHours: 26,
  missDistanceM: 420,
  positionUncertaintyM: 650,
  baselinePc: 8.5e-4,
  nextRadarUpdateHours: 5,
  burnUploadLeadTimeHours: 12,
  fuelRemainingPct: 18,
  fuelCostPerBurnPct: 3.5,
  missionLifeMonthsPerBurn: 2,
  scheduledTaskName: 'Coastal flood-mapping pass',
  scheduledTaskLocation: 'Southern Bangladesh',
  scheduledTaskHours: 18,
  radarOutcomeShrinkFactor: 0.28, // 650m -> ~182m (typical ground-radar refinement before deadline)
  radarOutcomeMissShiftM: 90,
  plannedDeltaVMs: 0.45,
  burnPlannedAtHours: 12,
};

export const PRESET_SCENARIOS: CdmScenario[] = [
  OFFICIAL_CDM_2026_884,
  {
    id: 'radar-clears-pass',
    cdmId: 'CDM-2026-901',
    label: 'False Alarm (Radar Clears)',
    satelliteName: 'Meghna-Sat 1',
    satelliteRole: 'Active Earth-Observation Satellite',
    altitudeKm: 540,
    orbitalSpeedKmS: 7.5,
    debrisName: 'COSMOS-2251 DEB',
    debrisSizeM: 0.18,
    debrisDescription: 'High-speed fairing fragment',
    tcaHours: 24,
    missDistanceM: 580,
    positionUncertaintyM: 720,
    baselinePc: null,
    nextRadarUpdateHours: 4,
    burnUploadLeadTimeHours: 12,
    fuelRemainingPct: 18,
    fuelCostPerBurnPct: 3.5,
    missionLifeMonthsPerBurn: 2,
    scheduledTaskName: 'Cyclone cloud-top imaging pass',
    scheduledTaskLocation: 'Bay of Bengal',
    scheduledTaskHours: 16,
    radarOutcomeShrinkFactor: 0.18,
    radarOutcomeMissShiftM: 280,
    plannedDeltaVMs: 0.0,
    burnPlannedAtHours: 11,
  },
  {
    id: 'urgent-high-risk',
    cdmId: 'CDM-2026-919',
    label: 'Critical Overlap (Burn Required)',
    satelliteName: 'Meghna-Sat 1',
    satelliteRole: 'Active Earth-Observation Satellite',
    altitudeKm: 540,
    orbitalSpeedKmS: 7.5,
    debrisName: 'FENGYUN-1C DEB',
    debrisSizeM: 0.65,
    debrisDescription: 'Dense upper-stage hull shard',
    tcaHours: 19,
    missDistanceM: 120,
    positionUncertaintyM: 340,
    baselinePc: null,
    nextRadarUpdateHours: 6,
    burnUploadLeadTimeHours: 12,
    fuelRemainingPct: 18,
    fuelCostPerBurnPct: 3.5,
    missionLifeMonthsPerBurn: 2,
    scheduledTaskName: 'Coastal flood-mapping pass',
    scheduledTaskLocation: 'Southern Bangladesh',
    scheduledTaskHours: 15,
    radarOutcomeShrinkFactor: 0.55,
    radarOutcomeMissShiftM: -30,
    plannedDeltaVMs: 0.85,
    burnPlannedAtHours: 6.5,
  },
  {
    id: 'low-fuel-tight-window',
    cdmId: 'CDM-2026-942',
    label: 'Low-Fuel Reserve (6% Left)',
    satelliteName: 'Meghna-Sat 1',
    satelliteRole: 'Active Earth-Observation Satellite',
    altitudeKm: 540,
    orbitalSpeedKmS: 7.5,
    debrisName: 'SL-16 DEB-B',
    debrisSizeM: 0.25,
    debrisDescription: 'Tumbling debris fragment',
    tcaHours: 22,
    missDistanceM: 390,
    positionUncertaintyM: 580,
    baselinePc: null,
    nextRadarUpdateHours: 4.5,
    burnUploadLeadTimeHours: 12,
    fuelRemainingPct: 6,
    fuelCostPerBurnPct: 3.5,
    missionLifeMonthsPerBurn: 2,
    scheduledTaskName: 'Monsoon river-gauge pass',
    scheduledTaskLocation: 'Meghna Delta',
    scheduledTaskHours: 17,
    radarOutcomeShrinkFactor: 0.3,
    radarOutcomeMissShiftM: 120,
    plannedDeltaVMs: 0.35,
    burnPlannedAtHours: 9.5,
  },
];

export interface GlossaryEntry {
  term: string;
  acronym?: string;
  meaning: string;
  cdmExample: string;
}

export const DATA_DICTIONARY: GlossaryEntry[] = [
  {
    term: 'Conjunction Data Message',
    acronym: 'CDM',
    meaning:
      'Official alert card warning that two orbiting objects are predicted to pass dangerously close.',
    cdmExample: 'CDM-2026-884 flags Meghna-Sat 1 and SL-16 DEB.',
  },
  {
    term: 'Time of Closest Approach',
    acronym: 'TCA',
    meaning:
      'Exact countdown until the two objects reach their minimum predicted separation.',
    cdmExample: '26 hours from alert receipt at 540 km altitude.',
  },
  {
    term: 'Miss Distance',
    meaning:
      'Predicted gap (in meters) between the satellite and the debris object at TCA.',
    cdmExample: '420 meters predicted separation for Meghna-Sat 1.',
  },
  {
    term: 'Position Uncertainty (± m)',
    meaning:
      'Margin of error around predicted paths; shrinks as newer ground radar scans arrive closer to TCA.',
    cdmExample: '±650 m initially — wider than the 420 m predicted gap.',
  },
  {
    term: 'Collision Probability',
    acronym: 'Pc',
    meaning:
      'Statistical odds of impact (for example, 1 in 1,000 = 10⁻³ is 10× riskier than 1 in 10,000 = 10⁻⁴).',
    cdmExample: '8.5 × 10⁻⁴ (about 1 in 1,175), above NASA’s 1-in-10,000 threshold.',
  },
  {
    term: 'Avoidance Burn',
    acronym: 'ΔV',
    meaning:
      'Small thruster push that slightly alters the satellite’s orbit so it passes the danger point earlier or later.',
    cdmExample: 'Uses fuel (~2 months of mission life) and requires upload ≥12 h before TCA.',
  },
];

export interface FactSheetItem {
  id: string;
  title: string;
  metricHighlight: string;
  body: string;
}

export const FACT_SHEET_ITEMS: FactSheetItem[] = [
  {
    id: 'extreme-speeds',
    title: 'Extreme Orbital Speeds',
    metricHighlight: '~7.5 km/s in LEO',
    body: 'Objects in Low Earth Orbit travel roughly 10 times faster than a rifle bullet. Even a 10 cm bolt carries enough kinetic energy to destroy an entire satellite on impact.',
  },
  {
    id: 'uncertainty-bubbles',
    title: 'Uncertainty Bubbles',
    metricHighlight: '420 m vs ±650 m',
    body: 'Ground radar gives an estimated path plus a position uncertainty (± meters). A 420 m predicted miss means nothing on its own if uncertainty is ±650 m — the two error paths still overlap.',
  },
  {
    id: 'why-not-dodge-all',
    title: 'Why Operators Don’t Dodge Every Alert',
    metricHighlight: '18% fuel remaining',
    body: 'Firing thrusters burns limited onboard fuel (shortening mission life by ~2 months per burn), pauses imaging passes such as coastal flood mapping, and can shift the satellite into a new debris path.',
  },
  {
    id: 'nasa-threshold',
    title: 'Real-World Decision Threshold',
    metricHighlight: 'Pc > 10⁻⁴ (1 in 10,000)',
    body: 'Agencies like NASA typically begin maneuver planning when Collision Probability exceeds 1 in 10,000, while checking whether fresh radar passes shrink uncertainty before the burn upload deadline.',
  },
];

export const OFFICIAL_SUBMISSION_INFO = {
  eventTitle: '3rd BSCF National Astronomy Camp-26',
  group: 'Secondary Group (Classes 9–10)',
  deadline: 'December 31, 2026 — 11:59 PM (BDT)',
  socialHandle: '@bscf_24',
  hashtags: '#3rdBSCFAstroCamp #AstroCamp26 #BSCF #BSCFYouthNetwork #AstroCampSecondary',
  captionTemplate: (teamName: string, solutionName: string) =>
    `Secondary Group | Team: ${teamName || '[Your Team Name]'} – ${solutionName || 'Meghna Guard'}\n` +
    `We built an interactive 3D orbital collision-avoidance simulator for Meghna-Sat 1 (CDM-2026-884) that tracks uncertainty bubbles, live deadlines, and fuel trade-offs — helping operators survive close approaches without wasting propellant. Try our scenario timeline and test a radar update before the burn upload deadline!\n` +
    `Submitted for: 3rd BSCF National Astronomy Camp | @bscf_24\n` +
    `#3rdBSCFAstroCamp #AstroCamp26 #BSCF #BSCFYouthNetwork #AstroCampSecondary`,
};
