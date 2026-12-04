# GridPulse VPP v2.0 — Virtual Power Plant, Microgrid OPF, 50Hz Synthetic Inertia & EV V2G Black-Start Twin

[![CI & GitHub Pages Deploy](https://github.com/tvt987/gridpulse-vpp-energy/actions/workflows/ci-and-deploy.yml/badge.svg)](https://github.com/tvt987/gridpulse-vpp-energy/actions/workflows/ci-and-deploy.yml)
[![Live SCADA Twin](https://img.shields.io/badge/Live_SCADA_Twin-GitHub_Pages-10B981?style=flat)](https://tvt987.github.io/gridpulse-vpp-energy/)
[![.NET 10](https://img.shields.io/badge/.NET_10-Minimal_API_(41_xUnit)-06B6D4?style=flat)](services/gridpulse-kernel-dotnet/)
[![React 18 + Three.js](https://img.shields.io/badge/Frontend-React_18_%2B_Three.js_(32_Vitest)-F59E0B?style=flat)](web/gridpulse-scada/)

**Live Interactive 3D SCADA Twin:** [https://tvt987.github.io/gridpulse-vpp-energy/](https://tvt987.github.io/gridpulse-vpp-energy/)

GridPulse VPP v2.0 is a production-grade Virtual Power Plant (VPP), 5-Bus Microgrid Optimal Power Flow (DC-OPF/LODF), **50.00 Hz Swing-Equation Frequency Control**, and **ISO 15118-20 EV V2G + Grid-Forming Black-Start** digital twin. Built with exact deterministic mathematical parity between a compiled **.NET 10** backend kernel and a zero-cold-start bilingual (**EN / VI**) **TypeScript + Three.js** browser SCADA workstation.

---

## Core Engineering Capabilities (v2.0)

1. **Real Swing-Equation Frequency Physics (`50.00 Hz` Nominal)**
   - Solves $2 H_{\text{eff}} \frac{df}{dt} = f_0 \frac{P_m - P_e}{S_{\text{base}}} - D \cdot \Delta f$ with sub-stepped deterministic integration.
   - Models Utility Solar PV, Offshore Wind, Megapack BESS (`MW`, `MWh`, strict `[10%, 95%]` SoC bounds, `< 140 ms` Grid-Forming Synthetic Inertia & FCR), EV V2G Aggregator Fleet, Gas Peaker Governor Droop, and Hyperscale AI Data-Center step loads (`+350 MW`).
   - Enforces IEEE 1547-2018 protection envelopes: UFLS Load Shedding trip (`< 49.20 Hz`), Over-Frequency trip (`> 50.80 Hz`), and RoCoF withstand (`<= 1.00 Hz/s`).

2. **Interactive 3D Regional Microgrid (Three.js WebGL)**
   - Real-time 3D Solar PV racks, Offshore Wind turbines whose RPM reacts live to grid frequency deviation, glowing Megapack BESS banks with synthetic-inertia pulse halos, HV Transmission Lattice Towers with animated power-flow particles, and Hyperscale AI Data Center campus.
   - Supports `ISO`, `SUBSTATION`, `BESS`, and `TOP` camera presets, pointer orbit, wheel zoom, zero-`innerHTML` DOM mounting (`replaceChildren()`), and graceful SVG fallback when WebGL is unavailable.

3. **24-Hour Duck-Curve & Peak-Aware Bellman DP BESS Arbitrage Optimizer**
   - Exact backward-induction Dynamic Programming solver over `[10%, 95%]` SoC states with cyclic end-of-day SoC sustainability (`SoC(24) >= SoC(0)`) and quadratic rebound-peak congestion protection.
   - Computes hourly Net Load before/after BESS, Locational Marginal Price (`$/MWh`), daily arbitrage profit (`USD`), evening peak shaving (`MW`), and OCGT gas peaker `CO2` avoided (`tonnes`).

4. **EV V2G Aggregator (`ISO 15118-20`) & 4-Stage Grid-Forming Black-Start Restoration (`Tab 04`, New in v2.0)**
   - Simulates `2,000 -> 50,000` bidirectional EV chargers with strict commuter departure SoC floor enforcement (`>= 60.0%`), transparent 78/22 owner-vs-aggregator peak-shaving revenue modeling, and CO2 displacement.
   - Models the 4-stage **Grid-Forming Inverter Black-Start Sequence** (`Islanding` -> `Soft-Start Energization` -> `25-SYNC Feeder Synchronization` -> `Full Load Pick-Up`) across a 37-point live SVG energization timeline with Stage-3 sync-fault injection and 1-click **IEEE 1547 / ISO 15118-20 JSON export**.

5. **Bilingual `EN / VI` Industrial SCADA Interface & Standards Export**
   - Full `EN / VI` toggle across topbar, telemetry pills, workbench tabs, charts, and controls.
   - Live IEEE 1547-2018 Category III compliance verification, IEC 61850-7-420 logical nodes (`MMXU1`, `DSTO1`, `PTUF1`, `PTOF1`, `DRCC1`), OpenADR 3.0 event payloads, and ISO 15118-20 Black-Start JSON artifacts.
   - Verified `0px` horizontal overflow across Desktop (`1440x900`) and Mobile (`390x844`).

---

## Monorepo Architecture

```text
gridpulse-vpp-energy/
├── services/gridpulse-kernel-dotnet/    # .NET 10 Clean Kernel + Minimal API + 41 xUnit Tests
│   ├── GridPulseKernel.sln
│   ├── Dockerfile
│   ├── src/GridPulse.Core/              # SwingEquationEngine, ContingencyAnalyzer, EconomicDispatchOptimizer, V2gBlackStartEngine
│   ├── src/GridPulse.Api/               # Minimal API (/health, /simulate-swing, /dispatch-24h, /n1-contingency, /v2g-blackstart)
│   └── tests/GridPulse.Tests/           # 41 xUnit Physics & WebApplicationFactory API Tests
├── web/gridpulse-scada/                 # React 18 + TypeScript + Three.js + Vite + 32 Vitest Tests
│   └── src/
│       ├── i18n/translations.ts         # Bilingual EN / VI SCADA dictionary
│       ├── engines/gridEngine.ts        # Exact deterministic TS twin of .NET 10 physics kernel
│       └── components/                  # MicrogridScene3D, FrequencyOscilloscope, DuckCurveChart, TelemetryExportTab, V2gBlackStartTab
├── openapi/openapi.yaml                 # OpenAPI 3.1.0 Contract Specification (v2.0.0)
├── docs/
│   ├── ADR-001-Synthetic-Inertia-BESS-Dispatch.md
│   └── ADR-002-Grid-Forming-BlackStart-And-V2G.md
├── docker-compose.yml
└── .github/workflows/ci-and-deploy.yml
```

---

## Local Verification & Quickstart

### 1. Run .NET 10 Physics Kernel & xUnit Suite (`41` tests)
```bash
cd services/gridpulse-kernel-dotnet
dotnet test GridPulseKernel.sln -c Release
dotnet run --project src/GridPulse.Api/GridPulse.Api.csproj
```

### 2. Run TypeScript Twin Tests (`32` tests) & SCADA Frontend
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
| `GET` | `/health` | Service health & IEEE 1547 / IEC 61850 / OpenADR 3.0 / ISO 15118-20 metadata |
| `POST` | `/api/v1/grid/simulate-swing` | 50.00 Hz Swing-Equation frequency transient simulation |
| `POST` | `/api/v1/grid/dispatch-24h` | 24-hour Duck-Curve Bellman DP BESS arbitrage schedule |
| `POST` | `/api/v1/grid/n1-contingency` | N-1 transmission trip DC-OPF loading & FCR comparison |
| `POST` | `/api/v1/grid/v2g-blackstart` | ISO 15118-20 EV V2G Aggregator (`2k–50k` chargers) & 4-stage GFM Black-Start |

---

## Architecture Decision Records

- [docs/ADR-001-Synthetic-Inertia-BESS-Dispatch.md](docs/ADR-001-Synthetic-Inertia-BESS-Dispatch.md) — Grid-Forming VSG Synthetic Inertia & Peak-Aware Bellman DP Dispatch.
- [docs/ADR-002-Grid-Forming-BlackStart-And-V2G.md](docs/ADR-002-Grid-Forming-BlackStart-And-V2G.md) — ISO 15118-20 EV V2G Commuter SoC Floor Guard (`>= 60%`) & 4-Stage GFM Black-Start Restoration Sequence.

**Author:** Truong Van Tinh (`tvt987`)
