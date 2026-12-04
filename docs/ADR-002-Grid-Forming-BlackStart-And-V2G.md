# ADR-002: ISO 15118-20 EV V2G Aggregator & 4-Stage Grid-Forming Black-Start Sequence

- **Status:** Accepted (v2.0)
- **Date:** 2026-12-04
- **Author:** Truong Van Tinh (Principal Systems Architect)
- **Scope:** `GridPulse.Core/Physics/V2gBlackStartEngine.cs` (.NET 10), `GridPulse.Api` (`POST /api/v1/grid/v2g-blackstart`), and `gridEngine.ts` + `V2gBlackStartTab.tsx` (TypeScript SCADA Twin)

---

## 1. Context

Following `ADR-001` (sub-140 ms BESS synthetic inertia and 24-hour Bellman DP Duck-Curve arbitrage), utility-scale Virtual Power Plants face two next-generation operational mandates in 2026:

1. **Mass-Scale Bidirectional EV Aggregation (`2,000 -> 50,000` Chargers) Without Commuter Range Anxiety:** Aggregating residential and fleet AC/DC bidirectional EV wallboxes over **ISO 15118-20** (TLS 1.3 mutual authentication, `AC_BPT` / `DC_BPT` dynamic mode) can unlock `50–250+ MW` of evening peak-shaving capacity. However, unbounded V2G dispatch risks draining commuter batteries below emergency departure thresholds, destroying driver enrollment trust.
2. **Autonomous Grid-Forming (GFM) Inverter Black-Start Restoration:** When an external `345 kV` transmission corridor collapses into a regional dark-bus blackout (`0.00 Hz`, `0.00 pu`), conventional grid-following (GFL) PV/wind/EV inverters cannot self-energize. A Grid-Forming Megapack BESS acting as a Virtual Synchronous Machine (VSM) must establish voltage and frequency reference (`1.00 pu`, `50.00 Hz`), suppress transformer magnetizing inrush (`<= 1.45 pu`), synchronize ISO 15118-20 EV V2G feeders through IEEE 1547 / 2030.7 sync-check relays (`25-SYNC`, $|\Delta\theta| \le 5.0^\circ$), and stage cold-load pick-up up to full microgrid restoration.

---

## 2. Architectural Decisions

### Decision A: Hard Commuter Departure SoC Floor Guard (`>= 60.0%`)
For an aggregated EV fleet of $N_{\text{conn}} \in [2{,}000,\, 50{,}000]$ chargers with participation rate $\rho \in [10\%, 100\%]$ ($N_{\text{enr}} = \text{round}(N_{\text{conn}} \cdot \rho)$), average battery capacity $E_{\text{ev}}$ (`kWh`), inverter efficiency $\eta_{\text{v2g}} = 0.92$, and dispatch window $T_d$ (`hours`):

1. **Regulatory Floor Clamp:** The enforced commuter departure floor is strictly clamped to $\text{SoC}_{\text{floor}} = \text{clamp}(\text{SoC}_{\text{req}},\, 60.0\%,\, 90.0\%)$. The `.NET 10` Minimal API additionally rejects any HTTP payload requesting `CommuterSocFloorPct < 60.0` with `HTTP 400 Bad Request`.
2. **Dual Power/Energy Envelope:**
   $$P_{\text{inv,max}} = \frac{N_{\text{enr}} \cdot P_{\text{chg}} \cdot \eta_{\text{v2g}}}{1000}, \quad E_{\text{usable}} = \frac{N_{\text{enr}} \cdot E_{\text{ev}}}{1000} \cdot \frac{\max(0,\, \text{SoC}_0 - \text{SoC}_{\text{floor}})}{100} \cdot \eta_{\text{v2g}}$$
   $$P_{\text{v2g}} = \min\left(P_{\text{inv,max}},\; \frac{E_{\text{usable}}}{T_d}\right)$$
   This guarantees mathematically that $\text{SoC}_{\text{post}} \ge \text{SoC}_{\text{floor}} \ge 60.0\%$ for all positive dispatches (`SocFloorViolated === false`). When $\text{SoC}_0 \le \text{SoC}_{\text{floor}}$, dispatch gracefully clamps to `0.0 MW` without violating commuter reserves.
3. **Transparent Revenue Sharing:** Peak-shaving net arbitrage spread deducts off-peak recharge losses ($\eta_{\text{rt}} = 0.85$) and cycling degradation (`$18.00/MWh`), clamping negative spreads to `$0.00/MWh` and sharing `78%` directly to participating EV owners (`22%` VPP aggregator margin).

### Decision B: 4-Stage Deterministic Grid-Forming Black-Start State Machine (`0s -> 180s`)
The restoration kernel executes four sequential protection-interlocked stages and emits a 37-point (`5 s` resolution) deterministic energization timeline:

| Stage | Window | Engineering Objective & Interlock Criterion |
| :--- | :--- | :--- |
| **S1 `ISLANDING`** | `0s – 15s` | Open tie-line breaker `52-L1`, verify dead-bus (`< 0.02 pu`), arm Megapack GFM VSM reference oscillator. |
| **S2 `SOFT_START_ENERGIZATION`** | `15s – 45s` | Closed-loop V/f soft ramp (`0.00 -> 1.00 pu` @ `50.00 Hz`), keeping magnetizing inrush `<= 1.45 pu`. Requires `GFM SoC >= 25.0%` and `P_gfm >= 1.10 * P_critical`; otherwise aborts cleanly (`BLACKSTART_ABORTED`). |
| **S3 `FEEDER_SYNCHRONIZATION`** | `45s – 105s` | Synchronize ISO 15118-20 EV V2G fleet and auxiliary DER feeders via `25-SYNC` relay (`|Δθ| <= 5.0°`). Fault injection triggers phase drift (`8.4°`) and inrush (`1.82 pu`), blocking closure and holding the critical island (`PARTIAL_ISLAND_HOLD`). |
| **S4 `FULL_LOAD_PICKUP`** | `105s – 180s` | Staged cold-load pick-up of metro feeders and AI Campus. Requires `P_gfm + P_v2g + P_der_sync >= 1.05 * P_full`; shortfall gracefully caps load pick-up to `95%` of synchronized capacity (`PARTIAL_ISLAND_HOLD`). |

### Decision C: Cross-Runtime Verification & Bilingual SCADA Operations
- Exact numeric parity is enforced across `V2gBlackStartEngine.cs` (`41` xUnit tests including `WebApplicationFactory` endpoint validation) and `gridEngine.ts` (`32` Vitest tests).
- The React SCADA workstation exposes an `EN / VI` bilingual toggle and 1-click **IEEE 1547 / ISO 15118-20** JSON artifact export (`schema: IEEE-1547-2018-ISO-15118-20-BLACKSTART-V2`).

---

## 3. Consequences

- **Positive:** Eliminates commuter battery-drain liability via hard mathematical invariants; gives grid operators an auditable, interactive fault-injection simulator for GFM Black-Start sequences; zero external dependencies and `< 1 ms` solve time.
- **Trade-offs:** Transformer magnetizing inrush and sync-check phase angle trajectories use deterministic quasi-steady envelope equations rather than microsecond EMT (Electromagnetic Transients) switching models; this preserves sub-millisecond browser & REST API interactivity while honoring IEEE 1547 / 2030.7 protection boundaries.
