# GridPulse VPP — Virtual Power Plant, Microgrid OPF & 50Hz BESS Frequency Control Twin

[![CI & GitHub Pages Deploy](https://github.com/tvt987/gridpulse-vpp-energy/actions/workflows/ci-and-deploy.yml/badge.svg)](https://github.com/tvt987/gridpulse-vpp-energy/actions/workflows/ci-and-deploy.yml)
[![Live SCADA Twin](https://img.shields.io/badge/Live_SCADA_Twin-GitHub_Pages-10B981?style=flat)](https://tvt987.github.io/gridpulse-vpp-energy/)
[![.NET 10](https://img.shields.io/badge/.NET_10-Minimal_API-06B6D4?style=flat)](services/gridpulse-kernel-dotnet/)
[![React 18 + Three.js](https://img.shields.io/badge/Frontend-React_18_%2B_Three.js-F59E0B?style=flat)](web/gridpulse-scada/)

**Live Interactive 3D SCADA Twin:** [https://tvt987.github.io/gridpulse-vpp-energy/](https://tvt987.github.io/gridpulse-vpp-energy/)

GridPulse VPP is a production-grade Virtual Power Plant (VPP), 5-Bus Microgrid Optimal Power Flow (DC-OPF/LODF), and **50.00 Hz Swing-Equation Grid Frequency Control** digital twin. Built with exact deterministic mathematical parity between a compiled **.NET 10** backend kernel and a zero-cold-start **TypeScript + Three.js** browser SCADA workstation.

---

## Core Engineering Capabilities

1. **Real Swing-Equation Frequency Physics (`50.00 Hz` Nominal)**
   - Solves $2 H_{\text{eff}} \frac{df}{dt} = f_0 \frac{P_m - P_e}{S_{\text{base}}} - D \cdot \Delta f$ with sub-stepped deterministic integration.
   - Models Utility Solar PV, Offshore Wind, Megapack BESS (`MW`, `MWh`, strict `[10%, 95%]` SoC bounds, `< 140 ms` Grid-Forming Synthetic Inertia & FCR), EV V2G Aggregator Fleet, Gas Peaker Governor Droop, and Hyperscale AI Data-Center step loads (`+350 MW`).
   - Enforces IEEE 1547-2018 protection envelopes: UFLS Load Shedding trip (`< 49.20 Hz`), Over-Frequency trip (`> 50.80 Hz`), and RoCoF withstand (`<= 1.00 Hz/s`).

2. **Interactive 3D Regional Microgrid (Three.js WebGL)**
   - Real-time 3D Solar PV racks, Offshore Wind turbines whose RPM reacts live to grid frequency deviation, glowing Megapack BESS banks with synthetic-inertia pulse halos, HV Transmission Lattice Towers with animated power-flow particles, and Hyperscale AI Data Center campus.
   - Triggering **TRIP N-1 TIE-LINE** or **INJECT 350MW AI LOAD SURGE** turns overloaded corridors crimson and slows rotor speed until operators engage **BESS SYNTHETIC INERTIA FCR**.
   - Supports `ISO`, `SUBSTATION`, and `TOP` camera modes, pointer orbit, wheel zoom, and graceful SVG fallback when WebGL is unavailable.

3. **24-Hour Duck-Curve & Peak-Aware Bellman DP BESS Arbitrage Optimizer**
   - Exact backward-induction Dynamic Programming solver over `[10%, 95%]` SoC states with cyclic end-of-day SoC sustainability (`SoC(24) >= SoC(0)`) and quadratic rebound-peak congestion protection.
   - Computes hourly Net Load before/after BESS, Locational Marginal Price (`$/MWh`), daily arbitrage profit (`USD`), evening peak shaving (`MW`), and OCGT gas peaker `CO2` avoided (`tonnes`).

4. **IEEE 1547 / IEC 61850 / OpenADR 3.0 Telemetry & Export**
   - Live IEEE 1547-2018 Category III compliance verification table.
   - IEC 61850-7-420 logical node mapping (`MMXU1`, `DSTO1`, `PTUF1`, `PTOF1`, `DRCC1`).
   - 1-click JSON copy & download for 24h SCADA Dispatch Schedules, OpenADR 3.0 Event Payloads, and IEC 61850 Telemetry Snapshots.

---

## Monorepo Architecture

```text
gridpulse-vpp-energy/
├── services/gridpulse-kernel-dotnet/    # .NET 10 Clean Kernel + Minimal API + 25 xUnit Tests
│   ├── GridPulseKernel.sln
│   ├── Dockerfile
│   ├── src/GridPulse.Core/              # SwingEquationEngine, ContingencyAnalyzer, EconomicDispatchOptimizer
│   ├── src/GridPulse.Api/               # Minimal API (/health, /simulate-swing, /dispatch-24h, /n1-contingency)
│   └── tests/GridPulse.Tests/           # 25 xUnit Physics & WebApplicationFactory API Tests
├── web/gridpulse-scada/                 # React 18 + TypeScript + Three.js + Vite + 20 Vitest Tests
│   └── src/
│       ├── engines/gridEngine.ts        # Exact deterministic TS twin of .NET 10 physics kernel
│       └── components/                  # MicrogridScene3D, FrequencyOscilloscope, DuckCurveChart, TelemetryExportTab
├── openapi/openapi.yaml                 # OpenAPI 3.1.0 Contract Specification
├── docs/ADR-001-Synthetic-Inertia-BESS-Dispatch.md
├── docker-compose.yml
└── .github/workflows/ci-and-deploy.yml
```

---

## Local Verification & Quickstart

### 1. Run .NET 10 Physics Kernel & xUnit Suite
```bash
cd services/gridpulse-kernel-dotnet
dotnet test GridPulseKernel.sln -c Release
dotnet run --project src/GridPulse.Api/GridPulse.Api.csproj
```

### 2. Run TypeScript Twin Tests & SCADA Frontend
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
| `GET` | `/health` | Service health & IEEE 1547 / IEC 61850 metadata |
| `POST` | `/api/v1/grid/simulate-swing` | 50.00 Hz Swing-Equation frequency transient simulation |
| `POST` | `/api/v1/grid/dispatch-24h` | 24-hour Duck-Curve Bellman DP BESS arbitrage schedule |
| `POST` | `/api/v1/grid/n1-contingency` | N-1 transmission trip DC-OPF loading & FCR comparison |

---

## Architecture Decision Record

See [docs/ADR-001-Synthetic-Inertia-BESS-Dispatch.md](docs/ADR-001-Synthetic-Inertia-BESS-Dispatch.md) for mathematical derivations of Grid-Forming VSG synthetic inertia, hard BMS SoC protection, and peak-aware Bellman DP dispatch.

**Author:** Truong Van Tinh (`tvt987`)
