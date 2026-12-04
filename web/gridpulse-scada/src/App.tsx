import React, { useMemo, useState } from 'react';
import {
  DEFAULT_DISPATCH_REQUEST,
  DEFAULT_SWING_REQUEST,
  SCENARIO_PRESETS,
  analyzeN1Contingency,
  optimizeDispatch24h,
  simulateSwing,
  type Dispatch24hRequest,
  type SwingSimulationRequest,
} from './engines/gridEngine';
import { MicrogridScene3D, type CameraMode } from './components/MicrogridScene3D';
import { FrequencyOscilloscope } from './components/FrequencyOscilloscope';
import { DuckCurveChart } from './components/DuckCurveChart';
import { TelemetryExportTab } from './components/TelemetryExportTab';

type WorkbenchTab = 'MICROGRID' | 'DUCK_CURVE' | 'TELEMETRY';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('MICROGRID');
  const [cameraMode, setCameraMode] = useState<CameraMode>('ISO');
  const [activePresetId, setActivePresetId] = useState<string>('AI_SURGE_UNPROTECTED');
  const [trippedLineId, setTrippedLineId] = useState<string | null>(null);

  const [swingReq, setSwingReq] = useState<SwingSimulationRequest>({
    ...DEFAULT_SWING_REQUEST,
    disturbanceType: 'AI_LOAD_SURGE',
    disturbanceMagnitudeMw: 350,
    bessFcrEnabled: false,
    evV2gEnabled: false,
  });

  const [dispatchReq, setDispatchReq] = useState<Dispatch24hRequest>(DEFAULT_DISPATCH_REQUEST);

  const simulation = useMemo(() => simulateSwing(swingReq), [swingReq]);

  const unprotectedBaseline = useMemo(() => {
    if (!swingReq.bessFcrEnabled || swingReq.disturbanceType === 'NONE') return null;
    return simulateSwing({ ...swingReq, bessFcrEnabled: false, evV2gEnabled: false });
  }, [swingReq]);

  const contingencyAnalysis = useMemo(() => {
    return analyzeN1Contingency({
      trippedLineId: trippedLineId ?? 'L1_TIELINE_NORTH',
      solarPvMw: swingReq.solarPvMw,
      offshoreWindMw: swingReq.offshoreWindMw,
      gasPeakerMw: swingReq.gasPeakerMw,
      tieLineImportMw: swingReq.tieLineImportMw,
      baseLoadMw: swingReq.baseLoadMw,
      aiDataCenterMw:
        swingReq.aiDataCenterBaseMw +
        (swingReq.disturbanceType === 'AI_LOAD_SURGE' ? swingReq.disturbanceMagnitudeMw : 0),
      bessPowerRatingMw: swingReq.bessPowerRatingMw,
      bessCapacityMwh: swingReq.bessCapacityMwh,
      bessInitialSocPct: swingReq.bessInitialSocPct,
      bessFcrEnabled: swingReq.bessFcrEnabled,
      evV2gEnabled: swingReq.evV2gEnabled,
    });
  }, [swingReq, trippedLineId]);

  // Display live transmission lines: if no line is actively tripped, show energized pre-fault + surge loading
  const activeLines = useMemo(() => {
    if (trippedLineId) {
      return contingencyAnalysis.lines;
    }
    const surgeMw = swingReq.disturbanceType === 'AI_LOAD_SURGE' ? swingReq.disturbanceMagnitudeMw : 0;
    const bessInject = swingReq.bessFcrEnabled ? Math.max(0, simulation.peakBessDispatchMw) : 0;
    return contingencyAnalysis.lines.map((line) => {
      let flow = line.preFaultFlowMw;
      if (line.lineId === 'L5_AI_MAIN') {
        flow = Math.max(60, line.preFaultFlowMw + surgeMw * 0.45 - bessInject * 0.45);
      } else if (line.lineId === 'L4_BESS_DIRECT') {
        flow = Math.max(30, line.preFaultFlowMw + bessInject * 0.8);
      }
      const loadingPct = Math.round((flow / line.capacityMw) * 1000) / 10;
      return {
        ...line,
        isTripped: false,
        postFaultFlowMw: Math.round(flow * 10) / 10,
        loadingPct,
        isOverloaded: loadingPct > 100,
      };
    });
  }, [contingencyAnalysis.lines, trippedLineId, swingReq, simulation.peakBessDispatchMw]);

  const dispatchResult = useMemo(() => optimizeDispatch24h(dispatchReq), [dispatchReq]);

  const applyPreset = (presetId: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setTrippedLineId(preset.trippedLineId);
    setSwingReq({ ...DEFAULT_SWING_REQUEST, ...preset.request });
  };

  const triggerN1Trip = () => {
    setActivePresetId('N1_TIELINE_TRIP');
    setTrippedLineId('L1_TIELINE_NORTH');
    setSwingReq((prev) => ({
      ...DEFAULT_SWING_REQUEST,
      ...prev,
      tieLineImportMw: 260,
      baseLoadMw: 790,
      aiDataCenterBaseMw: 150,
      disturbanceType: 'N1_TIELINE_TRIP',
      disturbanceMagnitudeMw: 260,
    }));
  };

  const triggerAiSurge = () => {
    setActivePresetId('AI_SURGE_UNPROTECTED');
    setTrippedLineId(null);
    setSwingReq((prev) => ({
      ...DEFAULT_SWING_REQUEST,
      ...prev,
      tieLineImportMw: 120,
      baseLoadMw: 650,
      aiDataCenterBaseMw: 150,
      disturbanceType: 'AI_LOAD_SURGE',
      disturbanceMagnitudeMw: 350,
    }));
  };

  const triggerCloudFront = () => {
    setActivePresetId('CLOUD_FRONT_RAMP');
    setTrippedLineId(null);
    setSwingReq((prev) => ({
      ...prev,
      solarPvMw: 260,
      disturbanceType: 'SOLAR_CLOUD_FRONT',
      disturbanceMagnitudeMw: 200,
    }));
  };

  const toggleBessFcr = () => {
    setSwingReq((prev) => ({
      ...prev,
      bessFcrEnabled: !prev.bessFcrEnabled,
      evV2gEnabled: !prev.bessFcrEnabled,
    }));
  };

  const statusClass =
    simulation.status === 'UFLS_TRIP' || simulation.status === 'OVER_FREQ_TRIP'
      ? 'status-trip'
      : simulation.status === 'STABILIZED_FCR'
        ? 'status-fcr'
        : simulation.status === 'FREQUENCY_WARNING'
          ? 'status-warning'
          : 'status-nominal';

  return (
    <div className="scada-shell">
      {/* Top Industrial SCADA Header */}
      <header className="scada-header">
        <div className="brand-block">
          <div className="brand-mark">GP50</div>
          <div>
            <div className="brand-title">GRIDPULSE VPP // MICROGRID OPF &amp; 50HZ FREQUENCY TWIN</div>
            <div className="brand-subtitle">
              SWING-EQUATION KERNEL (.NET 10 + TS PARITY) · MEGAPACK BESS SYNTHETIC INERTIA (&lt;140MS) · IEEE 1547 / IEC 61850
            </div>
          </div>
        </div>

        <div className="header-telemetry">
          <div className="telemetry-pill">
            <span className="telemetry-pill-label">GRID NADIR</span>
            <span className={`telemetry-pill-value ${simulation.uflsTriggered ? 'text-crimson' : 'text-emerald'}`}>
              {simulation.nadirFrequencyHz.toFixed(3)} HZ
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="telemetry-pill-label">PEAK |ROCOF|</span>
            <span className={`telemetry-pill-value ${simulation.maxAbsRocofHzPerSec > 1 ? 'text-crimson' : 'text-amber'}`}>
              {simulation.maxAbsRocofHzPerSec.toFixed(3)} HZ/S
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="telemetry-pill-label">BESS FCR PEAK</span>
            <span className="telemetry-pill-value text-cyan">
              {simulation.peakBessDispatchMw >= 0 ? '+' : ''}{simulation.peakBessDispatchMw.toFixed(0)} MW
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="telemetry-pill-label">BESS SOC</span>
            <span className="telemetry-pill-value">
              {simulation.finalBessSocPct.toFixed(1)}%
            </span>
          </div>
          <div className={`status-badge ${statusClass}`}>
            <span className="status-dot" />
            {simulation.status}
          </div>
        </div>
      </header>

      {/* 3 Workbench Tabs */}
      <nav className="tab-bar" aria-label="SCADA Workbench Tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'MICROGRID' ? 'active' : ''}`}
          onClick={() => setActiveTab('MICROGRID')}
        >
          01 // 3D VPP MICROGRID &amp; 50HZ SWING CONTROL
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'DUCK_CURVE' ? 'active' : ''}`}
          onClick={() => setActiveTab('DUCK_CURVE')}
        >
          02 // 24H DUCK-CURVE &amp; BESS ARBITRAGE DISPATCH
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'TELEMETRY' ? 'active' : ''}`}
          onClick={() => setActiveTab('TELEMETRY')}
        >
          03 // IEEE 1547 / IEC 61850 TELEMETRY &amp; SCADA EXPORT
        </button>
      </nav>

      {/* TAB 01: 3D Microgrid & Swing Control */}
      {activeTab === 'MICROGRID' && (
        <div className="workbench-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <MicrogridScene3D
              simulation={simulation}
              lines={activeLines}
              bessFcrEnabled={swingReq.bessFcrEnabled}
              disturbanceType={swingReq.disturbanceType}
              solarPvMw={swingReq.solarPvMw}
              aiDataCenterMw={
                swingReq.aiDataCenterBaseMw +
                (swingReq.disturbanceType === 'AI_LOAD_SURGE' ? swingReq.disturbanceMagnitudeMw : 0)
              }
              cameraMode={cameraMode}
              onCameraModeChange={setCameraMode}
            />

            <FrequencyOscilloscope
              simulation={simulation}
              comparisonWithoutBess={unprotectedBaseline}
            />

            {/* N-1 Transmission Thermal Loading Table */}
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">5-BUS TRANSMISSION CORRIDOR LOADING (DC-OPF / LODF)</div>
                <div className="panel-subtitle">
                  {trippedLineId ? `N-1 CONTINGENCY ACTIVE: ${trippedLineId} OPEN` : 'ALL 6 CORRIDORS ENERGIZED'}
                </div>
              </div>
              <div className="panel-body" style={{ padding: 0 }}>
                <table className="scada-table">
                  <thead>
                    <tr>
                      <th>LINE ID</th>
                      <th>CORRIDOR</th>
                      <th>FLOW / CAP</th>
                      <th>THERMAL LOAD</th>
                      <th>BREAKER</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeLines.map((l) => {
                      const barColor = l.isTripped
                        ? '#475569'
                        : l.isOverloaded
                          ? '#ef4444'
                          : l.loadingPct >= 82
                            ? '#f59e0b'
                            : '#10b981';
                      return (
                        <tr key={l.lineId}>
                          <td className="text-amber">{l.lineId}</td>
                          <td>{l.name}</td>
                          <td>{l.postFaultFlowMw.toFixed(0)} / {l.capacityMw.toFixed(0)} MW</td>
                          <td>
                            <span className="bar-track">
                              <span
                                className="bar-fill"
                                style={{ width: `${Math.min(100, l.loadingPct)}%`, background: barColor, display: 'block' }}
                              />
                            </span>
                            <span style={{ color: barColor }}>{l.loadingPct.toFixed(1)}%</span>
                          </td>
                          <td>
                            <span className={`tag ${l.isTripped ? 'tag-fail' : l.isOverloaded ? 'tag-warn' : 'tag-ok'}`}>
                              {l.isTripped ? 'TRIPPED' : l.isOverloaded ? 'OVERLOAD' : 'CLOSED'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right Control Desk */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">CONTINGENCY INJECTION &amp; FCR INTERVENTION</div>
                <div className="panel-subtitle">1-CLICK SCADA OPERATOR ACTIONS</div>
              </div>
              <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className="action-grid">
                  <button
                    type="button"
                    className={`scada-btn scada-btn-fcr ${swingReq.bessFcrEnabled ? 'engaged' : ''}`}
                    onClick={toggleBessFcr}
                  >
                    <span>
                      {swingReq.bessFcrEnabled
                        ? 'BESS SYNTHETIC INERTIA FCR: ENGAGED'
                        : 'ENGAGE BESS SYNTHETIC INERTIA FCR'}
                    </span>
                    <span className="mono">{swingReq.bessFcrEnabled ? `${simulation.bessResponseTimeMs.toFixed(0)}MS` : 'OFF'}</span>
                  </button>

                  <button type="button" className="scada-btn scada-btn-danger" onClick={triggerN1Trip}>
                    TRIP N-1 TIE-LINE (-260MW)
                  </button>
                  <button type="button" className="scada-btn scada-btn-danger" onClick={triggerAiSurge}>
                    INJECT 350MW AI LOAD SURGE
                  </button>
                  <button type="button" className="scada-btn scada-btn-amber" onClick={triggerCloudFront}>
                    CLOUD FRONT (-200MW SOLAR)
                  </button>
                  <button type="button" className="scada-btn" onClick={() => applyPreset('NOMINAL_BALANCED')}>
                    RESTORE 50.00 HZ NOMINAL
                  </button>
                </div>

                {/* Instant Stabilization Verdict Box */}
                <div
                  style={{
                    padding: '10px 12px',
                    background: '#080d11',
                    border: `1px solid ${simulation.uflsTriggered || simulation.overFreqTriggered ? '#ef4444' : '#1f2e3d'}`,
                    fontFamily: 'var(--font-mono)',
                    fontSize: '11px',
                    lineHeight: 1.5,
                    color: '#cbd5e1',
                  }}
                >
                  {simulation.uflsTriggered ? (
                    <>
                      <span className="text-crimson" style={{ fontWeight: 700 }}>ALARM // UFLS LOAD SHEDDING TRIP AT t={simulation.tripTimeSec?.toFixed(2)}s.</span>{' '}
                      Frequency plunged to {simulation.nadirFrequencyHz.toFixed(3)} Hz (&lt;49.20 Hz). Engage BESS Synthetic Inertia FCR above to stabilize microgrid within &lt;140 ms.
                    </>
                  ) : simulation.overFreqTriggered ? (
                    <>
                      <span className="text-crimson" style={{ fontWeight: 700 }}>ALARM // OVER-FREQUENCY PROTECTION TRIP AT t={simulation.tripTimeSec?.toFixed(2)}s.</span>{' '}
                      Zenith hit {simulation.zenithFrequencyHz.toFixed(3)} Hz (&gt;50.80 Hz). Engage BESS FCR Charging Absorption to arrest turbine overspeed.
                    </>
                  ) : simulation.status === 'STABILIZED_FCR' ? (
                    <>
                      <span className="text-cyan" style={{ fontWeight: 700 }}>STABILIZED // VSG SYNTHETIC INERTIA ARRESTED TRANSIENT.</span>{' '}
                      Megapack BESS dispatched {simulation.peakBessDispatchMw >= 0 ? '+' : ''}{simulation.peakBessDispatchMw.toFixed(1)} MW in {simulation.bessResponseTimeMs.toFixed(0)} ms, holding nadir at {simulation.nadirFrequencyHz.toFixed(3)} Hz (H_eff={simulation.effectiveInertiaH.toFixed(2)} s).
                    </>
                  ) : (
                    <>
                      <span className="text-emerald" style={{ fontWeight: 700 }}>NOMINAL // MICROGRID SYNCHRONIZED AT 50.000 HZ.</span>{' '}
                      All 5 buses balanced. Inject an N-1 tie-line trip or +350 MW AI data center step surge to stress-test swing dynamics.
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Scenario Presets */}
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">SCADA DISTURBANCE PRESETS</div>
                <div className="panel-subtitle">5 VALIDATED BENCHMARK CASES</div>
              </div>
              <div className="panel-body preset-list">
                {SCENARIO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`preset-item ${activePresetId === preset.id ? 'active' : ''}`}
                    onClick={() => applyPreset(preset.id)}
                  >
                    <span>
                      <strong className="text-amber">{preset.code}</strong> · {preset.label}
                    </span>
                    <span style={{ color: '#647c92' }}>LOAD</span>
                  </button>
                ))}
              </div>
            </div>

            {/* DER & Physics Sliders */}
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">DER FLEET &amp; INERTIA PARAMETERS</div>
                <div className="panel-subtitle">LIVE SWING RE-SOLVE</div>
              </div>
              <div className="panel-body control-stack">
                <div className="slider-row">
                  <div className="slider-meta">
                    <span className="slider-label">DISTURBANCE MAGNITUDE</span>
                    <span className="slider-val">{swingReq.disturbanceMagnitudeMw} MW</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={420}
                    step={10}
                    value={swingReq.disturbanceMagnitudeMw}
                    onChange={(e) =>
                      setSwingReq((prev) => ({ ...prev, disturbanceMagnitudeMw: Number(e.target.value) }))
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-meta">
                    <span className="slider-label">MEGAPACK BESS RATING</span>
                    <span className="slider-val">{swingReq.bessPowerRatingMw} MW</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={450}
                    step={10}
                    value={swingReq.bessPowerRatingMw}
                    onChange={(e) =>
                      setSwingReq((prev) => ({ ...prev, bessPowerRatingMw: Number(e.target.value) }))
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-meta">
                    <span className="slider-label">INITIAL BESS SOC [10-95%]</span>
                    <span className="slider-val">{swingReq.bessInitialSocPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={95}
                    step={1}
                    value={swingReq.bessInitialSocPct}
                    onChange={(e) =>
                      setSwingReq((prev) => ({ ...prev, bessInitialSocPct: Number(e.target.value) }))
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-meta">
                    <span className="slider-label">BESS VIRTUAL INERTIA H_SYN</span>
                    <span className="slider-val">{swingReq.bessSyntheticInertiaH.toFixed(1)} s</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={8.0}
                    step={0.5}
                    value={swingReq.bessSyntheticInertiaH}
                    onChange={(e) =>
                      setSwingReq((prev) => ({ ...prev, bessSyntheticInertiaH: Number(e.target.value) }))
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-meta">
                    <span className="slider-label">EV V2G AGGREGATOR FLEET</span>
                    <span className="slider-val">{swingReq.evV2gEnabled ? `${swingReq.evV2gCapacityMw} MW` : 'OFFLINE'}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={140}
                    step={10}
                    value={swingReq.evV2gCapacityMw}
                    onChange={(e) =>
                      setSwingReq((prev) => ({ ...prev, evV2gCapacityMw: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 02: 24h Duck Curve & BESS Arbitrage */}
      {activeTab === 'DUCK_CURVE' && (
        <DuckCurveChart
          request={dispatchReq}
          result={dispatchResult}
          onChangeRequest={(partial) => setDispatchReq((prev) => ({ ...prev, ...partial }))}
        />
      )}

      {/* TAB 03: IEEE 1547 / IEC 61850 / OpenADR 3.0 Export */}
      {activeTab === 'TELEMETRY' && (
        <TelemetryExportTab
          swingRequest={swingReq}
          simulation={simulation}
          lines={activeLines}
          dispatchResult={dispatchResult}
        />
      )}

      <footer className="scada-footer">
        <span>GRIDPULSE-VPP-ENERGY v1.0 // ARCHITECTED BY TRUONG VAN TINH (TVT987)</span>
        <span>DETERMINISTIC ENGINE PARITY: .NET 10 KERNEL &lt;-&gt; TYPESCRIPT BROWSER TWIN · ZERO COLD-START</span>
      </footer>
    </div>
  );
};
