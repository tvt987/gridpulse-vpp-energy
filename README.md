# GridPulse VPP v3.0 — Virtual Power Plant, Microgrid OPF, 50Hz Synthetic Inertia, EV V2G Black-Start & Nodal LMP Twin

[![CI & GitHub Pages Deploy](https://github.com/tvt987/gridpulse-vpp-energy/actions/workflows/ci-and-deploy.yml/badge.svg)](https://github.com/tvt987/gridpulse-vpp-energy/actions/workflows/ci-and-deploy.yml)
[![Live SCADA Twin](https://img.shields.io/badge/Live_SCADA_Twin-GitHub_Pages-10B981?style=flat)](https://tvt987.github.io/gridpulse-vpp-energy/)
[![.NET 10](https://img.shields.io/badge/.NET_10-Minimal_API_(59_xUnit)-06B6D4?style=flat)](services/gridpulse-kernel-dotnet/)
[![React 18 + Three.js](https://img.shields.io/badge/Frontend-React_18_%2B_Three.js_(47_Vitest)-F59E0B?style=flat)](web/gridpulse-scada/)
[![CI Tests](https://img.shields.io/badge/Verified_CI_Tests-106_Passed-10B981?style=flat)](.github/workflows/ci-and-deploy.yml)

**Live Interactive 3D SCADA Twin:** [https://tvt987.github.io/gridpulse-vpp-energy/](https://tvt987.github.io/gridpulse-vpp-energy/)

GridPulse VPP v3.0 is a production-grade Virtual Power Plant (VPP), 5-Bus Microgrid Optimal Power Flow (DC-OPF/LODF), **50.00 Hz Swing-Equation Frequency Control**, **ISO 15118-20 EV V2G + Grid-Forming Black-Start**, and **5-Bus Nodal Locational Marginal Pricing (LMP) Congestion & Curtailment** digital twin. Built with exact deterministic mathematical parity between a compiled **.NET 10** backend kernel (`59` xUnit tests) and a hardened, lazy-loaded, bilingual (**EN / VI**) **TypeScript + Three.js** SCADA workstation (`47` Vitest tests — **`106` total verified CI tests**).

---

## Core Engineering Capabilities (v3.0)

1. **Real Swing-Equation Frequency Physics (`50.00 Hz` Nominal)**
   - Solves $2 H_{\text{eff}} \frac{df}{dt} = f_0 \frac{P_m - P_e}{S_{\text{base}}} - D \cdot \Delta f$ with sub-stepped deterministic integration.
   - Models Utility Solar PV, Offshore Wind, Megapack BESS (`MW`, `MWh`, strict `[10%, 95%]` SoC bounds, `< 140 ms` Grid-Forming Synthetic Inertia & FCR), EV V2G Aggregator Fleet, Gas Peaker Governor Droop, and Hyperscale AI Data-Center step loads (`+350 MW`).
   - Enforces IEEE 1547-2018 protection envelopes: UFLS Load Shedding trip (`< 49.20 Hz`), Over-Frequency trip (`> 50.80 Hz`), and RoCoF withstand (`<= 1.00 Hz/s`).

2. **Interactive 3D Regional Microgrid (Lazy-Loaded Three.js WebGL)**
   - Real-time 3D Solar PV racks, Offshore Wind turbines reacting live to grid frequency deviation, glowing Megapack BESS banks with synthetic-inertia pulse halos, HV Transmission Lattice Towers with animated power-flow particles, and Hyperscale AI Data Center campus.
   - Supports `ISO`, `SUBSTATION`, `BESS`, and `TOP` camera presets, zero-`innerHTML` DOM mounting (`replaceChildren()`), `React.lazy` + `Suspense` chunk splitting, and graceful SVG fallback.

3. **24-Hour Duck-Curve & Peak-Aware Bellman DP BESS Arbitrage Optimizer (`Tab 02`)**
   - Exact backward-induction Dynamic Programming solver over `[10%, 95%]` SoC states with cyclic end-of-day SoC sustainability (`SoC(24) >= SoC(0)`) and quadratic rebound-peak congestion protection.

4. **EV V2G Aggregator (`ISO 15118-20`) & 4-Stage Grid-Forming Black-Start Restoration (`Tab 04`)**
   - Simulates `2,000 -> 50,000` bidirectional EV chargers with strict commuter departure SoC floor enforcement (`>= 60.0%`), 78/22 owner-vs-aggregator peak-shaving revenue split, and CO2 displacement.
   - Models the 4-stage Grid-Forming Inverter Black-Start Sequence (`Islanding` -> `Soft-Start Energization` -> `25-SYNC Feeder Synchronization` -> `Full Load Pick-Up`) across a 37-point live SVG energization timeline with Stage-3 sync-fault injection and 1-click IEEE 1547 / ISO 15118-20 JSON export.

5. **5-Bus Nodal LMP Congestion & Renewable Curtailment Engine (`Tab 05`, New in v3.0)**
   - Exact additive 3-component DC-OPF Nodal LMP decomposition (`LMP = Energy + Congestion + Marginal Loss` `$/MWh`) across all 5 buses (`BUS1_SUBSTATION`..`BUS5_AI_CAMPUS`).
   - Detects binding thermal corridor constraints (`L2_SOLAR_FEEDER`, `L3_WIND_CABLE`, `L4_BESS_DIRECT`, `L5_AI_MAIN`) trapping solar PV behind negative LMP (`<= -$18/MWh`) curtailment floors.
   - Interactive **SVG 5-Bus Nodal LMP & Curtailment Heatmap** with 1-click **"RELOCATE BESS TO CONGESTED BUS (BUS2_SOLAR)"** siting optimizer proving complete curtailment recovery (`120 MW -> 0 MW`), positive LMP restoration, and annualized value capture.

6. **Enterprise Hardening: Strict OWASP CSP, Lazy Code-Splitting & Bilingual `EN / VI` UI**
   - Strict `<meta http-equiv="Content-Security-Policy">` (`script-src 'self'`, zero `'unsafe-eval'`, `object-src 'none'`), `0` SAST findings, `0` UI emojis, and `0px` horizontal overflow across Desktop (`1440x900`) & Mobile (`390x844`).
   - Tabs `02`, `03`, `04`, `05` and `MicrogridScene3D` split into asynchronous `React.lazy` chunks with SCADA skeleton fallbacks.

---

## Monorepo Architecture

```text
gridpulse-vpp-energy/
├── services/gridpulse-kernel-dotnet/    # .NET 10 Clean Kernel + Minimal API + 59 xUnit Tests
│   ├── GridPulseKernel.sln
│   ├── Dockerfile
│   ├── src/GridPulse.Core/              # SwingEquationEngine, ContingencyAnalyzer, EconomicDispatchOptimizer, V2gBlackStartEngine, NodalLmpEngine
│   ├── src/GridPulse.Api/               # Minimal API (/health, /simulate-swing, /dispatch-24h, /n1-contingency, /v2g-blackstart, /nodal-lmp)
│   └── tests/GridPulse.Tests/           # 59 xUnit Physics & WebApplicationFactory API Tests
├── web/gridpulse-scada/                 # React 18 + TypeScript + Three.js + Vite + 47 Vitest Tests
│   └── src/
│       ├── i18n/translations.ts         # Bilingual EN / VI SCADA dictionary (zero emojis)
│       ├── engines/                     # gridEngine.ts + nodalLmpEngine.ts (exact .NET 10 twin)
│       └── components/                  # Lazy-loaded MicrogridScene3D, DuckCurveChart, TelemetryExportTab, V2gBlackStartTab, NodalLmpTab
├── openapi/openapi.yaml                 # OpenAPI 3.1.0 Contract Specification (v3.0.0)
├── docs/
│   ├── ADR-001-Synthetic-Inertia-BESS-Dispatch.md
│   ├── ADR-002-Grid-Forming-BlackStart-And-V2G.md
│   └── ADR-003-Nodal-LMP-Congestion-And-Curtailment.md
├── docker-compose.yml
└── .github/workflows/ci-and-deploy.yml
```

---

## Local Verification & Quickstart

### 1. Run .NET 10 Physics Kernel & xUnit Suite (`59` tests)
```bash
cd services/gridpulse-kernel-dotnet
dotnet test GridPulseKernel.sln -c Release
dotnet run --project src/GridPulse.Api/GridPulse.Api.csproj
```

### 2. Run TypeScript Twin Tests (`47` tests) & SCADA Frontend
```bash
cd web/gridpulse-scada
npm ci
npm test
npm run build
npm run dev
```

### 3. Run Full Stack via Docker Compose
```bash
docker compose up --build
```

---

## API Endpoints (`openapi/openapi.yaml`)

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health & IEEE 1547 / IEC 61850 / OpenADR 3.0 / ISO 15118-20 / DC-OPF Nodal LMP metadata |
| `POST` | `/api/v1/grid/simulate-swing` | 50.00 Hz Swing-Equation frequency transient simulation |
| `POST` | `/api/v1/grid/dispatch-24h` | 24-hour Duck-Curve Bellman DP BESS arbitrage schedule |
| `POST` | `/api/v1/grid/n1-contingency` | N-1 transmission trip DC-OPF loading & FCR comparison |
| `POST` | `/api/v1/grid/v2g-blackstart` | ISO 15118-20 EV V2G Aggregator (`2k–50k` chargers) & 4-stage GFM Black-Start |
| `POST` | `/api/v1/grid/nodal-lmp` | 5-bus DC-OPF Nodal LMP decomposition, curtailment & BESS siting relocation analysis |

---

## Architecture Decision Records

- [docs/ADR-001-Synthetic-Inertia-BESS-Dispatch.md](docs/ADR-001-Synthetic-Inertia-BESS-Dispatch.md) — Grid-Forming VSG Synthetic Inertia & Peak-Aware Bellman DP Dispatch.
- [docs/ADR-002-Grid-Forming-BlackStart-And-V2G.md](docs/ADR-002-Grid-Forming-BlackStart-And-V2G.md) — ISO 15118-20 EV V2G Commuter SoC Floor Guard (`>= 60%`) & 4-Stage GFM Black-Start Restoration Sequence.
- [docs/ADR-003-Nodal-LMP-Congestion-And-Curtailment.md](docs/ADR-003-Nodal-LMP-Congestion-And-Curtailment.md) — 5-Bus DC-OPF Nodal LMP (`Energy + Congestion + Loss`), Negative-Price Curtailment & BESS Siting Optimization.

**Author:** Truong Van Tinh (`tvt987`)
