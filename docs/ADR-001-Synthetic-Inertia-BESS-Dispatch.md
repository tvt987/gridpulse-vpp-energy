# ADR-001: Grid-Forming BESS Synthetic Inertia & Peak-Aware Bellman DP Dispatch

- **Status:** Accepted (v1.0)
- **Date:** 2026-12-04
- **Author:** Truong Van Tinh (Principal Systems Architect)
- **Scope:** `GridPulse.Core` (.NET 10) and `gridEngine.ts` (TypeScript Digital Twin)

---

## 1. Context

Modern power grids combining high penetrations of inverter-based resources (Utility Solar PV, Offshore Wind) with hyperscale AI Data Center step loads (`+350 MW` synchronous GPU training surges) suffer from two coupled physical challenges:

1. **Rotational Inertia Erosion & RoCoF Collapse:** Replacing synchronous fossil turbines with grid-following inverters shrinks aggregate inertia $H_{\text{sync}}$, elevating initial Rate-of-Change-of-Frequency ($\text{RoCoF} = df/dt$) during N-1 tie-line trips or rapid load steps beyond the `1.00 Hz/s` IEEE 1547-2018 / ENTSO-E withstand envelope and triggering Stage-1 Under-Frequency Load Shedding (UFLS `< 49.20 Hz`) before slow gas governors (`tau ~ 4.2 s`) can respond.
2. **Duck-Curve Rebound Peaks during Pure Price-Taker BESS Arbitrage:** Naive 24-hour energy arbitrage optimizers that maximize pure LMP spread $\sum (P_h \cdot \text{LMP}_h)$ under a cyclic State-of-Charge constraint ($\text{SoC}_{24} \ge \text{SoC}_0$) discharge aggressively during the single highest-price hour (`18:00`) and recharge at full nameplate power during off-peak hours (`23:00` or `02:00`), inadvertently creating a secondary distribution feeder **rebound peak** exceeding pre-BESS peak load.

## 2. Architectural Decisions

### Decision A: Coupled Swing-Equation ODE with Grid-Forming VSG Synthetic Inertia
We formulate frequency evolution using the canonical per-unit swing equation scaled to `50.00 Hz`:

$$2 \left(H_{\text{sync}} + H_{\text{syn,active}}(t)\right) \frac{df}{dt} = f_0 \cdot \frac{P_m(t) - P_e(t)}{S_{\text{base}}} - D \cdot (f - f_0)$$

- **Sub-140ms BESS Response:** Grid-forming Megapack BESS inverters track proportional frequency droop ($-K_{\text{fcr}} \Delta f$) plus derivative virtual-inertia damping ($-K_{\text{vi}} \frac{df}{dt}$) with a `90 ms` first-order inverter lag ($\tau_{\text{bess}} = 0.09\text{ s}$), achieving active power injection within `25–135 ms` (`< 140 ms` IEEE 1547 / ENTSO-E fast-frequency-response spec).
- **Hard BMS SoC Envelope:** Energy integration strictly bounds BESS State-of-Charge inside `[10.0%, 95.0%]` using bidirectional round-trip efficiency ($\eta_c = \eta_d = 0.94$). When `SoC <= 10.0%`, discharge headroom and under-frequency virtual inertia smoothly drop to `0 MW`, guaranteeing zero physics hallucination.
- **Deterministic Fixed-Step Sub-Stepping:** Both the `.NET 10` backend (`SwingEquationEngine.cs`) and the TypeScript twin (`gridEngine.ts`) integrate with `dt = 0.05 s` and `2x` internal sub-stepping (`0.025 s`), ensuring stiff numerical stability and identical IEEE-754 binary64 trajectories across server and browser.

### Decision B: Exact Bellman Dynamic Programming with Rebound-Peak Guardrail
Rather than heuristic greedy thresholding, the 24-hour Duck-Curve optimizer (`EconomicDispatchOptimizer.cs` / `optimizeDispatch24h`) solves an **exact backward-induction Dynamic Program** over discrete integer SoC states `s ∈ [10%, 95%]` (`86` states × `24` hours):

1. **Cyclic Terminal Sustainability:** Terminal states with `SoC(24) < SoC(0)` are assigned $-\infty$ value, guaranteeing all reported daily arbitrage profit is genuine closed-cycle buy-low / sell-high revenue rather than artificial battery liquidation.
2. **Coincident-Peak Congestion Term:** Each candidate hourly action includes a degradation throughput penalty (`$1.50 / MWh`) and a quadratic distribution feeder congestion term above `70%` of pre-BESS peak net load:
   $$C_{\text{cong}}(h) = 0.85 \cdot \max\left(0, P_{\text{net,after}}(h) - 0.70 \cdot P_{\text{net,peak}}\right)^2$$
   This eliminates overnight rebound peaks and achieves `>100 MW` smooth evening peak shaving while preserving strong midday-to-evening LMP arbitrage margins.

### Decision C: Dual-Runtime Engine Parity (.NET 10 + TypeScript Twin)
- Enterprise SCADA / EMS integrations consume the compiled `.NET 10` Minimal API (`GridPulse.Api`), documented via OpenAPI 3.1.0 and containerized via multi-stage Docker.
- Interactive portfolio evaluation deploys 100% statically on GitHub Pages using an exact TypeScript physics twin (`gridEngine.ts`), eliminating backend cold-start latency while maintaining mathematically verified parity across `25` xUnit tests and `20` Vitest tests.

## 3. Consequences

- **Positive:** Sub-2ms solve time for both 20-second swing transients and 24-hour Bellman DP schedules; zero external solver licenses; reproducible deterministic test assertions across C# and TypeScript.
- **Trade-offs:** 1% integer SoC discretization introduces `±0.5%` quantization relative to continuous LP solvers, which is well within operational utility telemetry tolerances (`±1.0%` BMS SoC measurement error) while remaining strictly bounded and dependency-free.
