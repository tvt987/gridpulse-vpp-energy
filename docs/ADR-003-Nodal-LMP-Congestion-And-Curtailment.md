# ADR-003: 5-Bus DC-OPF Nodal Locational Marginal Pricing (LMP), Thermal Congestion & BESS Siting Optimization

- **Status:** Accepted (v3.0)
- **Date:** 2026-12-04
- **Author:** Truong Van Tinh (Principal Systems Architect)
- **Scope:** `GridPulse.Core/Physics/NodalLmpEngine.cs` (.NET 10), `GridPulse.Api` (`POST /api/v1/grid/nodal-lmp`), `nodalLmpEngine.ts` + `NodalLmpTab.tsx` (TypeScript SCADA Twin), Strict OWASP CSP & `React.lazy` Code-Splitting

---

## 1. Context

Wholesale ISO/RTO energy markets (CAISO, ERCOT, PJM, MISO) clear power via **Nodal Locational Marginal Pricing (LMP)** rather than a single flat system tariff. When utility-scale solar farms inject `300+ MW` behind thermally constrained `220 kV` radial trunks (`L2_SOLAR_FEEDER`) while hyperscale AI data centers simultaneously create high-demand load pockets (`BUS5_AI_CAMPUS`), three operational pathologies emerge:

1. **Negative Nodal LMP & Zero-Carbon Curtailment:** Trapped solar MWh cannot export across the binding corridor, driving the local nodal clearing price down to the Production Tax Credit / REC curtailment floor (`<= -$18.00/MWh`) while distant load pockets clear above `+$150/MWh`.
2. **Sub-Optimal Legacy BESS Siting:** A Megapack BESS located behind a different substation bus (`BUS4_BESS`) cannot absorb surplus electrons trapped on the upstream side of a binding solar export trunk (`L2_SOLAR_FEEDER`).
3. **Browser Cold-Load Weight & Security Hardening:** Adding a 5th interactive SCADA workbench alongside a Three.js WebGL twin requires strict lazy code-splitting (`React.lazy` + `Suspense`) and an OWASP Content-Security-Policy (`script-src 'self'`, zero `unsafe-eval`, zero `innerHTML`) to keep initial bundle size lean and enterprise-hardened.

---

## 2. Architectural Decisions

### Decision A: Exact 3-Component Nodal LMP Decomposition (`Energy + Congestion + Loss`)
For every bus $i \in \{\text{BUS1}, \dots, \text{BUS5}\}$, `NodalLmpEngine` enforces the exact additive DC-OPF identity:

$$\text{LMP}_i = \lambda_{\text{energy}} + \text{Congestion}_i + \text{Loss}_i$$

- **System Marginal Energy ($\lambda_{\text{energy}}$):** Evaluated at the `345 kV` HV reference slack bus (`BUS1_SUBSTATION`), where $\text{Congestion}_1 = 0$ and $\text{Loss}_1 = 0$, scaling with marginal OCGT peaker fuel cost and net thermal dispatch need.
- **Thermal Binding Constraints & Shadow Prices ($\mu_\ell$):**
  - When `BUS2_SOLAR` net export exceeds `L2_SOLAR_FEEDER` thermal rating, excess solar is curtailed and the binding corridor shadow price $\mu_{L2} = |\text{Congestion}_2|$ depresses `BUS2_SOLAR` to the negative curtailment floor (`<= -$18.00/MWh`).
  - When `BUS5_AI_CAMPUS` + metro feeder load exceeds `L5_AI_MAIN` thermal rating, a positive congestion shadow price $\mu_{L5}$ lifts AI Campus LMP into a high-price load pocket (`CONGESTED_HIGH`).
- **Directional Marginal Resistive Loss Component ($\text{Loss}_i$):** Sending/export renewable buses (`BUS2_SOLAR`, `BUS3_WIND`) carry a negative marginal loss factor (injecting additional MW far from load increases $I^2 R$ corridor losses), whereas the distant load center (`BUS5_AI_CAMPUS`) carries a positive marginal loss adder.

### Decision B: 1-Click BESS Siting Relocator (`BUS4_BESS -> BUS2_SOLAR_CONGESTED / BUS5_AI_CAMPUS`)
Relocating BESS dispatch capacity directly to `BUS2_SOLAR_CONGESTED` absorbs surplus PV generation *upstream* of `L2_SOLAR_FEEDER`:
- Eliminates `120 MW -> 0 MW` solar curtailment under default `310 MW PV / 190 MW limit / 140 MW BESS` conditions.
- Recovers `BUS2_SOLAR` LMP from `-$24.00/MWh` to positive `+$96+/MWh`, collapsing the max nodal price spread by `> $100/MWh` and unlocking `$16M+/yr` in annualized curtailed renewable energy recovery (`1,400` congested solar peak hours/year).
- Relocating to `BUS5_AI_CAMPUS` directly relieves `L5_AI_MAIN` load-pocket congestion, demonstrating real trade-offs between renewable-side vs. load-side storage siting.

### Decision C: `React.lazy` Subsystem Splitting & Strict OWASP CSP
- `MicrogridScene3D` (Three.js WebGL), `DuckCurveChart`, `TelemetryExportTab`, `V2gBlackStartTab`, and `NodalLmpTab` are loaded asynchronously via `React.lazy` + `Suspense` with a dark graphite SCADA skeleton fallback.
- `index.html` enforces a strict OWASP `<meta http-equiv="Content-Security-Policy">` (`default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'`, zero `'unsafe-eval'`), verified with `0` console errors in headless Chromium.

---

## 3. Consequences

- **Positive:** Complete deterministic parity verified across `59` `.NET 10` xUnit tests and `47` Vitest tests (`106` total automated CI tests); initial JS entry payload drops sharply while keeping instant interaction; zero SAST hits.
- **Trade-offs:** The 5-bus PTDF shift-factor sensitivity uses closed-form radial/ring corridor projections rather than a full sparse LU matrix factorization; this guarantees deterministic sub-millisecond evaluation in both C# and TypeScript while faithfully preserving all DC-OPF LMP signs, binding shadow prices, and BESS siting economics.
