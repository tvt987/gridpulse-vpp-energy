import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_DISPATCH_REQUEST,
  DEFAULT_SWING_REQUEST,
  DEFAULT_V2G_BLACKSTART_REQUEST,
  SCENARIO_PRESETS,
  analyzeN1Contingency,
  optimizeDispatch24h,
  simulateSwing,
  simulateV2gAndBlackStart,
  type Dispatch24hRequest,
  type SwingSimulationRequest,
  type V2gBlackStartRequest,
} from './engines/gridEngine';
import type { CameraMode } from './components/MicrogridScene3D';
import { FrequencyOscilloscope } from './components/FrequencyOscilloscope';
import { TRANSLATIONS, type Locale } from './i18n/translations';
import type { NodalLmpRequest } from './engines/nodalLmpEngine';

const MicrogridScene3D = lazy(() =>
  import('./components/MicrogridScene3D').then((m) => ({ default: m.MicrogridScene3D }))
);
const DuckCurveChart = lazy(() =>
  import('./components/DuckCurveChart').then((m) => ({ default: m.DuckCurveChart }))
);
const TelemetryExportTab = lazy(() =>
  import('./components/TelemetryExportTab').then((m) => ({ default: m.TelemetryExportTab }))
);
const V2gBlackStartTab = lazy(() =>
  import('./components/V2gBlackStartTab').then((m) => ({ default: m.V2gBlackStartTab }))
);
const NodalLmpTab = lazy(() =>
  import('./components/NodalLmpTab').then((m) => ({ default: m.NodalLmpTab }))
);

type WorkbenchTab = 'MICROGRID' | 'DUCK_CURVE' | 'TELEMETRY' | 'V2G_BLACKSTART' | 'NODAL_LMP';

const INITIAL_NODAL_LMP_REQ: NodalLmpRequest = {
  solarInjectionMw: 310.0,
  offshoreWindMw: 240.0,
  gasPeakerMarginalCostUsd: 92.0,
  aiDataCenterLoadMw: 310.0,
  metroBaseLoadMw: 520.0,
  solarFeederLimitMw: 190.0,
  aiFeederLimitMw: 420.0,
  bessDispatchMw: 140.0,
  bessSitingBus: 'BUS4_BESS_DEFAULT',
};

const ScadaSkeleton: React.FC<{ label: string; height?: number }> = ({ label, height = 420 }) => (
  <div className="panel scada-skeleton" style={{ minHeight: `${height}px` }}>
    <div className="panel-header">
      <div className="panel-title">{label}</div>
      <span className="tag tag-cyan">LAZY CHUNK</span>
    </div>
    <div className="scada-skeleton-body">
      <div className="skeleton-bar" style={{ width: '68%' }} />
      <div className="skeleton-bar" style={{ width: '92%' }} />
      <div className="skeleton-bar" style={{ width: '81%' }} />
      <div className="skeleton-grid-box" />
    </div>
  </div>
);

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>('EN');
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('MICROGRID');
  const [cameraMode, setCameraMode] = useState<CameraMode>('ISO');
  const [stagePaused, setStagePaused] = useState(false);
  const [cameraResetTick, setCameraResetTick] = useState(0);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string>('AI_SURGE_UNPROTECTED');
  const [trippedLineId, setTrippedLineId] = useState<string | null>(null);

  const t = TRANSLATIONS[locale];

  const [swingReq, setSwingReq] = useState<SwingSimulationRequest>({
    ...DEFAULT_SWING_REQUEST,
    disturbanceType: 'AI_LOAD_SURGE',
    disturbanceMagnitudeMw: 350,
    bessFcrEnabled: false,
    evV2gEnabled: false,
  });

  const [dispatchReq, setDispatchReq] = useState<Dispatch24hRequest>(DEFAULT_DISPATCH_REQUEST);
  const [v2gReq, setV2gReq] = useState<V2gBlackStartRequest>(DEFAULT_V2G_BLACKSTART_REQUEST);
  const [nodalReq, setNodalReq] = useState<NodalLmpRequest>(INITIAL_NODAL_LMP_REQ);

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

  const dispatchResult = useMemo(() => {
    if (activeTab !== 'DUCK_CURVE' && activeTab !== 'TELEMETRY') return null;
    return optimizeDispatch24h(dispatchReq);
  }, [activeTab, dispatchReq]);

  const v2gResult = useMemo(() => {
    if (activeTab !== 'V2G_BLACKSTART') return null;
    return simulateV2gAndBlackStart(v2gReq);
  }, [activeTab, v2gReq]);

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

  useEffect(() => {
    const TAB_ORDER: readonly WorkbenchTab[] = [
      'MICROGRID',
      'DUCK_CURVE',
      'TELEMETRY',
      'V2G_BLACKSTART',
      'NODAL_LMP',
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key >= '1' && e.key <= '5') {
        const nextTab = TAB_ORDER[Number(e.key) - 1];
        if (nextTab) setActiveTab(nextTab);
      } else if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        setStagePaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        setCameraMode('ISO');
        setCameraResetTick((c) => c + 1);
      } else if (e.key === 'l' || e.key === 'L') {
        setLocale((prev) => (prev === 'EN' ? 'VI' : 'EN'));
      } else if (e.key === '?') {
        setShowShortcuts((s) => !s);
      } else if (e.key === 'Escape') {
        setShowShortcuts(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="scada-shell">
      {/* Top Industrial SCADA Header */}
      <header className="scada-header">
        <div className="header-top-row">
          <div className="brand-block">
            <div className="brand-mark">GP50</div>
            <div style={{ minWidth: 0 }}>
              <div className="brand-title">{t.brandTitle}</div>
              <div className="brand-subtitle">{t.brandSubtitle}</div>
            </div>
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <div className="lang-toggle" role="group" aria-label="Language toggle">
              <button
                type="button"
                className={`lang-btn ${locale === 'EN' ? 'active' : ''}`}
                onClick={() => setLocale('EN')}
                aria-pressed={locale === 'EN'}
              >
                EN
              </button>
              <button
                type="button"
                className={`lang-btn ${locale === 'VI' ? 'active' : ''}`}
                onClick={() => setLocale('VI')}
                aria-pressed={locale === 'VI'}
              >
                VI
              </button>
            </div>
            <button
              type="button"
              data-testid="shortcuts-toggle-btn"
              onClick={() => setShowShortcuts((s) => !s)}
              aria-expanded={showShortcuts}
              title={t.shortcutLegend}
              className={`cam-btn ${showShortcuts ? 'active' : ''}`}
              style={{ padding: '6px 10px' }}
            >
              ?
            </button>
          </div>
        </div>

        <div className="header-telemetry">
          <div className="telemetry-pill">
            <span className="telemetry-pill-label">{t.pillGridNadir}</span>
            <span className={`telemetry-pill-value ${simulation.uflsTriggered ? 'text-crimson' : 'text-emerald'}`}>
              {simulation.nadirFrequencyHz.toFixed(3)} HZ
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="telemetry-pill-label">{t.pillPeakRocof}</span>
            <span className={`telemetry-pill-value ${simulation.maxAbsRocofHzPerSec > 1 ? 'text-crimson' : 'text-amber'}`}>
              {simulation.maxAbsRocofHzPerSec.toFixed(3)} HZ/S
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="telemetry-pill-label">{t.pillBessPeak}</span>
            <span className="telemetry-pill-value text-cyan">
              {simulation.peakBessDispatchMw >= 0 ? '+' : ''}{simulation.peakBessDispatchMw.toFixed(0)} MW
            </span>
          </div>
          <div className="telemetry-pill">
            <span className="telemetry-pill-label">{t.pillBessSoc}</span>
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

      {/* 5 Workbench Tabs */}
      <nav className="tab-bar" aria-label="SCADA Workbench Tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'MICROGRID' ? 'active' : ''}`}
          onClick={() => setActiveTab('MICROGRID')}
        >
          {t.tabMicrogrid}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'DUCK_CURVE' ? 'active' : ''}`}
          onClick={() => setActiveTab('DUCK_CURVE')}
        >
          {t.tabDuckCurve}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'TELEMETRY' ? 'active' : ''}`}
          onClick={() => setActiveTab('TELEMETRY')}
        >
          {t.tabTelemetry}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'V2G_BLACKSTART' ? 'active' : ''}`}
          onClick={() => setActiveTab('V2G_BLACKSTART')}
        >
          {t.tabV2gBlackStart}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'NODAL_LMP' ? 'active' : ''}`}
          onClick={() => setActiveTab('NODAL_LMP')}
        >
          {t.tabNodalLmp}
        </button>
      </nav>

      {/* TAB 01: 3D Microgrid & Swing Control */}
      {activeTab === 'MICROGRID' && (
        <div className="workbench-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
            <Suspense fallback={<ScadaSkeleton label={t.loadingModule} height={495} />}>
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
                locale={locale}
                onCameraModeChange={setCameraMode}
                paused={stagePaused}
                cameraResetTick={cameraResetTick}
                onTogglePause={() => setStagePaused((p) => !p)}
              />
            </Suspense>

            <FrequencyOscilloscope
              simulation={simulation}
              comparisonWithoutBess={unprotectedBaseline}
              locale={locale}
            />

            {/* N-1 Transmission Thermal Loading Table */}
            <div className="panel cv-auto">
              <div className="panel-header">
                <div className="panel-title">{t.corridorTitle}</div>
                <div className="panel-subtitle">
                  {trippedLineId ? `${t.corridorActiveFault}: ${trippedLineId}` : t.corridorAllEnergized}
                </div>
              </div>
              <div className="panel-body" style={{ padding: 0 }}>
                <div className="table-scroll-wrap">
                  <table className="scada-table">
                    <thead>
                      <tr>
                        <th>{t.thLineId}</th>
                        <th>{t.thCorridor}</th>
                        <th>{t.thFlowCap}</th>
                        <th>{t.thThermalLoad}</th>
                        <th>{t.thBreaker}</th>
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
                            <td style={{ whiteSpace: 'nowrap' }}>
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
          </div>

          {/* Right Control Desk */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">{t.actionTitle}</div>
                <div className="panel-subtitle">{t.actionSubtitle}</div>
              </div>
              <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className="action-grid">
                  <button
                    type="button"
                    className={`scada-btn scada-btn-fcr ${swingReq.bessFcrEnabled ? 'engaged' : ''}`}
                    onClick={toggleBessFcr}
                  >
                    <span>
                      {swingReq.bessFcrEnabled ? t.btnFcrEngaged : t.btnFcrEngage}
                    </span>
                    <span className="mono">{swingReq.bessFcrEnabled ? `${simulation.bessResponseTimeMs.toFixed(0)}MS` : 'OFF'}</span>
                  </button>

                  <button type="button" className="scada-btn scada-btn-danger" onClick={triggerN1Trip}>
                    {t.btnTripN1}
                  </button>
                  <button type="button" className="scada-btn scada-btn-danger" onClick={triggerAiSurge}>
                    {t.btnInjectAi}
                  </button>
                  <button type="button" className="scada-btn scada-btn-amber" onClick={triggerCloudFront}>
                    {t.btnCloudFront}
                  </button>
                  <button type="button" className="scada-btn" onClick={() => applyPreset('NOMINAL_BALANCED')}>
                    {t.btnRestoreNominal}
                  </button>
                </div>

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
                      <span className="text-crimson" style={{ fontWeight: 700 }}>
                        {locale === 'VI'
                          ? `CẢNH BÁO // SA THẢI TẢI UFLS TẠI t=${simulation.tripTimeSec?.toFixed(2)}s.`
                          : `ALARM // UFLS LOAD SHEDDING TRIP AT t=${simulation.tripTimeSec?.toFixed(2)}s.`}
                      </span>{' '}
                      {locale === 'VI'
                        ? `Tần số sụt xuống ${simulation.nadirFrequencyHz.toFixed(3)} Hz (<49.20 Hz). Kích hoạt BESS FCR ở trên để ổn định lưới trong <140 ms.`
                        : `Frequency plunged to ${simulation.nadirFrequencyHz.toFixed(3)} Hz (<49.20 Hz). Engage BESS Synthetic Inertia FCR above to stabilize microgrid within <140 ms.`}
                    </>
                  ) : simulation.overFreqTriggered ? (
                    <>
                      <span className="text-crimson" style={{ fontWeight: 700 }}>
                        {locale === 'VI'
                          ? `CẢNH BÁO // NGẮT BẢO VỆ QUÁ TẦN TẠI t=${simulation.tripTimeSec?.toFixed(2)}s.`
                          : `ALARM // OVER-FREQUENCY PROTECTION TRIP AT t=${simulation.tripTimeSec?.toFixed(2)}s.`}
                      </span>{' '}
                      {locale === 'VI'
                        ? `Tần số đỉnh đạt ${simulation.zenithFrequencyHz.toFixed(3)} Hz (>50.80 Hz). Kích hoạt hấp thụ sạc BESS FCR để chống vượt tốc tua-bin.`
                        : `Zenith hit ${simulation.zenithFrequencyHz.toFixed(3)} Hz (>50.80 Hz). Engage BESS FCR Charging Absorption to arrest turbine overspeed.`}
                    </>
                  ) : simulation.status === 'STABILIZED_FCR' ? (
                    <>
                      <span className="text-cyan" style={{ fontWeight: 700 }}>
                        {locale === 'VI'
                          ? 'ỔN ĐỊNH // QUÁN TÍNH ẢO VSG ĐÃ TRIỆT TIÊU QUÁ ĐỘ.'
                          : 'STABILIZED // VSG SYNTHETIC INERTIA ARRESTED TRANSIENT.'}
                      </span>{' '}
                      {locale === 'VI'
                        ? `Megapack BESS phát ${simulation.peakBessDispatchMw >= 0 ? '+' : ''}${simulation.peakBessDispatchMw.toFixed(1)} MW trong ${simulation.bessResponseTimeMs.toFixed(0)} ms, giữ đáy tần số ${simulation.nadirFrequencyHz.toFixed(3)} Hz (H_eff=${simulation.effectiveInertiaH.toFixed(2)} s).`
                        : `Megapack BESS dispatched ${simulation.peakBessDispatchMw >= 0 ? '+' : ''}${simulation.peakBessDispatchMw.toFixed(1)} MW in ${simulation.bessResponseTimeMs.toFixed(0)} ms, holding nadir at ${simulation.nadirFrequencyHz.toFixed(3)} Hz (H_eff=${simulation.effectiveInertiaH.toFixed(2)} s).`}
                    </>
                  ) : (
                    <>
                      <span className="text-emerald" style={{ fontWeight: 700 }}>
                        {locale === 'VI'
                          ? 'ĐỊNH MỨC // LƯỚI VI MÔ ĐỒNG BỘ TẠI 50.000 HZ.'
                          : 'NOMINAL // MICROGRID SYNCHRONIZED AT 50.000 HZ.'}
                      </span>{' '}
                      {locale === 'VI'
                        ? 'Cả 5 nút nguồn cân bằng. Tiêm sự cố N-1 hoặc xung tải +350 MW AI DC để kiểm thử dao động tần số.'
                        : 'All 5 buses balanced. Inject an N-1 tie-line trip or +350 MW AI data center step surge to stress-test swing dynamics.'}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Scenario Presets */}
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">{t.presetTitle}</div>
                <div className="panel-subtitle">{t.presetSubtitle}</div>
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
                    <span style={{ color: '#8ea3b8' }}>{t.presetLoad}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* DER & Physics Sliders */}
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">{t.sliderPanelTitle}</div>
                <div className="panel-subtitle">{t.sliderPanelSubtitle}</div>
              </div>
              <div className="panel-body control-stack">
                <div className="slider-row">
                  <div className="slider-meta">
                    <span className="slider-label">{t.sliderDisturbance}</span>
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
                    <span className="slider-label">{t.sliderBessRating}</span>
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
                    <span className="slider-label">{t.sliderInitialSoc}</span>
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
                    <span className="slider-label">{t.sliderVirtualInertia}</span>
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
                    <span className="slider-label">{t.sliderEvV2g}</span>
                    <span className="slider-val">{swingReq.evV2gEnabled ? `${swingReq.evV2gCapacityMw} MW` : t.offline}</span>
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

      {/* TAB 02: 24h Duck Curve & BESS Arbitrage (Lazy Chunk) */}
      {activeTab === 'DUCK_CURVE' && dispatchResult && (
        <Suspense fallback={<ScadaSkeleton label={t.loadingModule} />}>
          <DuckCurveChart
            request={dispatchReq}
            result={dispatchResult}
            locale={locale}
            onChangeRequest={(partial) => setDispatchReq((prev) => ({ ...prev, ...partial }))}
          />
        </Suspense>
      )}

      {/* TAB 03: IEEE 1547 / IEC 61850 / OpenADR 3.0 Export (Lazy Chunk) */}
      {activeTab === 'TELEMETRY' && dispatchResult && (
        <Suspense fallback={<ScadaSkeleton label={t.loadingModule} />}>
          <TelemetryExportTab
            swingRequest={swingReq}
            simulation={simulation}
            lines={activeLines}
            dispatchResult={dispatchResult}
            locale={locale}
          />
        </Suspense>
      )}

      {/* TAB 04: EV V2G Aggregator & Grid-Forming Black-Start (Lazy Chunk) */}
      {activeTab === 'V2G_BLACKSTART' && v2gResult && (
        <Suspense fallback={<ScadaSkeleton label={t.loadingModule} />}>
          <V2gBlackStartTab
            request={v2gReq}
            result={v2gResult}
            locale={locale}
            onChangeRequest={(partial) => setV2gReq((prev) => ({ ...prev, ...partial }))}
            onApplyFullRequest={(next) => setV2gReq(next)}
          />
        </Suspense>
      )}

      {/* TAB 05: 5-Bus Nodal LMP & Renewable Curtailment Heatmap (Lazy Chunk) */}
      {activeTab === 'NODAL_LMP' && (
        <Suspense fallback={<ScadaSkeleton label={t.loadingModule} />}>
          <NodalLmpTab
            request={nodalReq}
            locale={locale}
            onChangeRequest={(partial) => setNodalReq((prev) => ({ ...prev, ...partial }))}
          />
        </Suspense>
      )}

      <footer className="scada-footer">
        <span>{t.footerLeft}</span>
        <span>{t.footerRight}</span>
      </footer>

      {showShortcuts && (
        <aside
          data-testid="shortcut-legend-pill"
          className="shortcut-popover"
          aria-label={t.shortcutTitle}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-hairline)', paddingBottom: 6 }}>
            <span style={{ fontWeight: 700, color: 'var(--amber)', fontSize: 10 }}>{t.shortcutTitle}</span>
            <button
              type="button"
              onClick={() => setShowShortcuts(false)}
              className="cam-btn"
              style={{ padding: '2px 6px', fontSize: 9 }}
            >
              {t.shortcutClose}
            </button>
          </div>
          <div className="shortcut-grid">
            <div className="shortcut-row">
              <span>{t.shortcutTabs}</span>
              <kbd className="shortcut-kbd">1-5</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutPlayPause}</span>
              <kbd className="shortcut-kbd">Space</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutResetCam}</span>
              <kbd className="shortcut-kbd">R</kbd>
            </div>
            <div className="shortcut-row">
              <span>{t.shortcutLang}</span>
              <kbd className="shortcut-kbd">L</kbd>
            </div>
            <div className="shortcut-row" style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border-hairline)', paddingTop: 6 }}>
              <span>{t.shortcutLegend}</span>
              <kbd className="shortcut-kbd">?</kbd>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};
