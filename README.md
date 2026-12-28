# Meghna Guard — Orbital Debris & Collision Avoidance Simulator

Interactive 3D collision-avoidance simulator and fuel-safe decision engine built for **Meghna-Sat 1 (`CDM-2026-884`)** as part of the **3rd BSCF National Astronomy Camp-26 — Secondary Group (Classes 9–10)**.

## Key Features

- **Dynamic 3D Orbital Viewport (Three.js / WebGL)**:
  - Composite procedural 3D models for **Meghna-Sat 1** (gold MLI bus, articulated solar wings, optical nadir camera, S-band dish, animated ΔV thruster plume) and **SL-16 DEB** (tumbling rocket fragment with crimson radar cage).
  - Procedurally textured Earth highlighting **Bangladesh & the Bay of Bengal** directly beneath the coastal flood-mapping pass.
  - Real-time **uncertainty bubbles (± m)** that visually shrink once the **T+5h fresh radar update** arrives.
  - Dynamic **emerald escape trajectory arc** showing orbital separation when a ΔV avoidance burn is executed.
  - Smooth damped camera presets (`Orbit Overview`, `Conjunction`, `Follow Sat`, `Bangladesh Pass`) and a collapsible bottom control dock (`H` shortcut).
- **Live Mission Countdowns**:
  - Tracks **TCA (26h)**, **Next Fresh Radar Update (5h)**, **Burn Upload Deadline (14h / 12h before TCA)**, **Southern Bangladesh Coastal Flood-Mapping Pass (18h)**, **Onboard Fuel Remaining (18%)**, and **Collision Probability (`Pc = 8.5 × 10⁻⁴`)**.
- **Transparent Decision Logic & 3-Block Output**:
  - Implements **Block 1 (Risk Gauge & Countdown)**, **Block 2 ("Why This Matters")**, **Block 3 (Next 3 Checks)**, explicit rule checks, and **Stated Limitations**.
  - Compares **Wait for Radar Update** vs **Execute ΔV Burn Now** vs **No Burn (Conserve Fuel)** side by side.
- **Interactive What-If Simulator & Local Persistence**:
  - Live sliders for miss distance, uncertainty margin, radar shrink factor, ΔV burn strength, fuel reserve, and timing.
  - Scaled SVG uncertainty overlap cross-section & logarithmic `Pc` bar calibrated against NASA's `10⁻⁴` (1-in-10,000) threshold.
  - Save custom scenarios locally and export full JSON decision reports.
- **Camp Submission Kit**:
  - Complete plain-language **Data Dictionary / Glossary**, **Space Debris Fact Sheet**, **Mandatory Caption Generator**, and printable **1-Page Project Sheet**.

## Common Case Baseline (`CDM-2026-884`)

| Parameter | Value |
| --- | --- |
| Protected Satellite | Meghna-Sat 1 (Earth-Observation, 540 km LEO) |
| Intruder Object | SL-16 DEB (~0.4 m dead rocket fragment) |
| Time to Closest Approach (TCA) | 26 hours |
| Predicted Miss Distance | 420 meters |
| Combined Position Uncertainty | ± 650 meters |
| Collision Probability (`Pc`) | `8.5 × 10⁻⁴` (~1 in 1,175) |
| Next Fresh Radar Update | 5 hours |
| Burn Upload Deadline | 12 hours before TCA (14 hours from T+0) |
| Fuel Remaining | 18% (~2 months mission life lost per burn) |
| Scheduled Mission Task | Coastal flood-mapping pass over Southern Bangladesh (18 hours) |

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Model Limitations

Uses a simplified 2D circular Gaussian collision-probability model calibrated to `CDM-2026-884` (`8.5 × 10⁻⁴`) and a linear along-track ΔV offset. It does not ingest live Space-Track/CelesTrak TLEs, atmospheric drag shifts at 540 km, or secondary debris conjunction checks.
