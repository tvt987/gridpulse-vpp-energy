import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_DISPATCH_REQUEST,
  DEFAULT_SWING_REQUEST,
  DEFAULT_V2G_BLACKSTART_REQUEST,
  SCENARIO_PRESETS,
  analyzeN1Contingency,
  evaluateBessThermal,
  evaluateMeritOrderDispatch,
  optimizeDispatch24h,
  simulateSwing,
  type Dispatch24hRequest,
  type SwingSimulationRequest,
  type V2gBlackStartRequest,
} from './engines/gridEngine';
import type { BusTargetId, CameraMode } from './components/MicrogridScene3D';
import type { DeepLabModule } from './components/WorkbenchDeep';
import { TRANSLATIONS, type Locale } from './i18n/translations';
import type { NodalLmpRequest } from './engines/nodalLmpEngine';

// Rule 5: Only 2 lazy chunks (graphics-aaa & ONE unified workbench-deep) -> <= 5 T=0 chunks total!
const MicrogridScene3D = lazy(() =>
  import('./components/MicrogridScene3D').then((m) => ({ default: m.MicrogridScene3D })),
);
const WorkbenchDeep = lazy(() =>
  import('./components/WorkbenchDeep').then((m) => ({ default: m.WorkbenchDeep })),
);
const ProjectDocsDrawer = lazy(() =>
  import('./components/ProjectDocsDrawer').then((m) => ({ default: m.ProjectDocsDrawer })),
);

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

const DIURNAL_PRESETS: ReadonlyArray<{
  readonly hour: number;
  readonly timeText: string;
  readonly en: string;
  readonly vi: string;
}> = [
  { hour: 6.25, timeText: '06:15', en: 'Dawn', vi: 'Sáng' },
  { hour: 12.5, timeText: '12:30', en: 'Noon', vi: 'Trưa' },
  { hour: 17.75, timeText: '17:45', en: 'Dusk', vi: 'Chiều' },
  { hour: 21.0, timeText: '21:00', en: 'Night', vi: 'Đêm' },
];

const StageSkeleton: React.FC<{ label: string; height?: number }> = ({ label, height = 640 }) => (
  <div className="panel scada-skeleton" style={{ minHeight: `${height}px` }}>
    <div className="panel-header">
      <div className="panel-title">{label}</div>
      <span className="tag tag-cyan">WEBGL2</span>
    </div>
    <div className="scada-skeleton-body">
      <div className="skeleton-bar" style={{ width: '58%' }} />
      <div className="skeleton-grid-box" />
    </div>
  </div>
);

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>('EN');
  const [activeLab, setActiveLab] = useState<DeepLabModule>('SWING_OPF');
  const [cameraMode, setCameraMode] = useState<CameraMode>('HERO');
  const [diurnalHour, setDiurnalHour] = useState<number>(17.75); // 17:45 Dusk Golden-Indigo Power Corridor
  const [bessCutaway, setBessCutaway] = useState<boolean>(false);
  const [islandBlackStartActive, setIslandBlackStartActive] = useState<boolean>(false);
  const [ambientTempC, setAmbientTempC] = useState<number>(28.0);
  const [stagePaused, setStagePaused] = useState(false);
  const [cameraResetTick, setCameraResetTick] = useState(0);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [deepMounted, setDeepMounted] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string>('NOMINAL_BALANCED');
  const [trippedLineId, setTrippedLineId] = useState<string | null>(null);

  // Defer below-the-fold deep workbench chunk hydration slightly after initial hero paint
  // so T=0 fires strictly <= 4 JS fetches (index, react, three, graphics-aaa) with zero socket backlog.
  useEffect(() => {
    const timerId = window.setTimeout(() => setDeepMounted(true), 240);
    return () => window.clearTimeout(timerId);
  }, []);

  const t = TRANSLATIONS[locale];

  // Hero arrives in stabilized live VPP FCR state with emerald-cyan synthetic inertia ready
  const [swingReq, setSwingReq] = useState<SwingSimulationRequest>({
    ...DEFAULT_SWING_REQUEST,
    disturbanceType: 'AI_LOAD_SURGE',
    disturbanceMagnitudeMw: 280,
    bessFcrEnabled: true,
    evV2gEnabled: true,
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
    const aiTotal =
      swingReq.aiDataCenterBaseMw +
      (swingReq.disturbanceType === 'AI_LOAD_SURGE' ? swingReq.disturbanceMagnitudeMw : 0);
    const bessInject = swingReq.bessFcrEnabled ? Math.max(0, simulation.peakBessDispatchMw) : 0;
    const l4Flow = Math.max(45, 65 + bessInject * 0.85);
    const l6Flow = Math.max(20, swingReq.solarPvMw * 0.28);
    return contingencyAnalysis.lines.map((line) => {
      let flow = line.preFaultFlowMw;
      if (line.lineId === 'L5_AI_MAIN') {
        // BUS5 AI Data Center feeder carries AI demand net of local BESS (L4) & solar ring tie (L6)
        flow = Math.max(80, aiTotal - l4Flow - l6Flow);
      } else if (line.lineId === 'L4_BESS_DIRECT') {
        flow = l4Flow;
      } else if (line.lineId === 'L6_SOLAR_BACKUP') {
        flow = l6Flow;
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

  const bessThermal = useMemo(
    () =>
      evaluateBessThermal({
        dispatchPowerMw: swingReq.bessFcrEnabled ? simulation.peakBessDispatchMw || 160 : 25,
        bessCapacityMwh: swingReq.bessCapacityMwh,
        socPct: simulation.finalBessSocPct,
        ambientTempC,
        chillerCoolingKw: 12000,
        eventDurationSec: 180,
      }),
    [swingReq.bessFcrEnabled, swingReq.bessCapacityMwh, simulation.peakBessDispatchMw, simulation.finalBessSocPct, ambientTempC],
  );

  const baselineArbitrageProfit = useMemo(() => optimizeDispatch24h(dispatchReq).totalDailyProfitUsd, [dispatchReq]);

  const meritOrder = useMemo(
    () =>
      evaluateMeritOrderDispatch({
        demandMw:
          swingReq.baseLoadMw +
          swingReq.aiDataCenterBaseMw +
          (swingReq.disturbanceType === 'AI_LOAD_SURGE' ? swingReq.disturbanceMagnitudeMw * 0.5 : 0),
        solarAvailMw: swingReq.disturbanceType === 'SOLAR_CLOUD_FRONT' ? Math.max(20, swingReq.solarPvMw - 200) : swingReq.solarPvMw,
        windAvailMw: swingReq.offshoreWindMw,
        bessAvailMw: swingReq.bessFcrEnabled ? swingReq.bessPowerRatingMw : 0,
        tieLineAvailMw: trippedLineId === 'L1_TIELINE_NORTH' ? 0 : 180,
        gasPeakerAvailMw: swingReq.gasPeakerMaxMw,
        dailyArbitrageProfitUsd: baselineArbitrageProfit,
      }),
    [swingReq, trippedLineId, baselineArbitrageProfit],
  );

  const applyPreset = useCallback((presetId: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setTrippedLineId(preset.trippedLineId);
    setIslandBlackStartActive(false);
    setSwingReq({ ...DEFAULT_SWING_REQUEST, ...preset.request });
  }, []);

  const triggerN1Trip = useCallback(() => {
    setActivePresetId('N1_TIELINE_TRIP');
    setTrippedLineId('L1_TIELINE_NORTH');
    setIslandBlackStartActive(false);
    setBessCutaway(false);
    setCameraMode('SWITCHYARD');
    setActiveLab('SWING_OPF');
    setSwingReq((prev) => ({
      ...DEFAULT_SWING_REQUEST,
      ...prev,
      tieLineImportMw: 260,
      baseLoadMw: 790,
      aiDataCenterBaseMw: 150,
      disturbanceType: 'N1_TIELINE_TRIP',
      disturbanceMagnitudeMw: 260,
      bessFcrEnabled: false,
      evV2gEnabled: false,
    }));
  }, []);

  const triggerAiSurge = useCallback(() => {
    setActivePresetId('AI_SURGE_UNPROTECTED');
    setTrippedLineId(null);
    setIslandBlackStartActive(false);
    setBessCutaway(false);
    setCameraMode('AI_CAMPUS');
    setSwingReq((prev) => ({
      ...DEFAULT_SWING_REQUEST,
      ...prev,
      tieLineImportMw: 120,
      baseLoadMw: 650,
      aiDataCenterBaseMw: 150,
      disturbanceType: 'AI_LOAD_SURGE',
      disturbanceMagnitudeMw: 350,
      bessFcrEnabled: false,
      evV2gEnabled: false,
    }));
  }, []);

  const triggerCloudFront = useCallback(() => {
    setActivePresetId('CLOUD_FRONT_RAMP');
    setTrippedLineId(null);
    setIslandBlackStartActive(false);
    setBessCutaway(false);
    setCameraMode('HERO');
    setSwingReq((prev) => ({
      ...prev,
      solarPvMw: 260,
      disturbanceType: prev.disturbanceType === 'SOLAR_CLOUD_FRONT' ? 'NONE' : 'SOLAR_CLOUD_FRONT',
      disturbanceMagnitudeMw: prev.disturbanceType === 'SOLAR_CLOUD_FRONT' ? 0 : 200,
    }));
  }, []);

  const toggleBessFcr = useCallback(() => {
    setSwingReq((prev) => ({
      ...prev,
      bessFcrEnabled: !prev.bessFcrEnabled,
      evV2gEnabled: !prev.bessFcrEnabled,
    }));
  }, []);

  const toggleBessCutaway = useCallback(() => {
    setBessCutaway((prev) => {
      const next = !prev;
      setCameraMode(next ? 'BESS' : 'HERO');
      return next;
    });
  }, []);

  const toggleBlackStartMode = useCallback(() => {
    setIslandBlackStartActive((prev) => {
      const next = !prev;
      if (next) {
        setTrippedLineId('L1_TIELINE_NORTH');
        setActiveLab('V2G_BLACKSTART');
        setCameraMode('BESS');
      } else {
        setTrippedLineId(null);
        setCameraMode('HERO');
      }
      return next;
    });
  }, []);

  // Direct 3D Click-to-Mutate handler
  const handleBusClick = useCallback(
    (targetId: BusTargetId) => {
      if (targetId === 'L1_TIELINE' || targetId === 'BUS1_SUB') {
        if (trippedLineId === 'L1_TIELINE_NORTH') {
          applyPreset('NOMINAL_BALANCED');
        } else {
          triggerN1Trip();
        }
      } else if (targetId === 'BUS4_BESS') {
        toggleBessFcr();
      } else if (targetId === 'BUS2_SOLAR') {
        triggerCloudFront();
      } else if (targetId === 'BUS5_AI_CAMPUS') {
        triggerAiSurge();
      } else if (targetId === 'BUS3_WIND') {
        toggleBlackStartMode();
      }
    },
    [trippedLineId, applyPreset, triggerN1Trip, toggleBessFcr, triggerCloudFront, triggerAiSurge, toggleBlackStartMode],
  );

  const statusClass =
    simulation.status === 'UFLS_TRIP' || simulation.status === 'OVER_FREQ_TRIP'
      ? 'status-trip'
      : simulation.status === 'STABILIZED_FCR'
        ? 'status-fcr'
        : simulation.status === 'FREQUENCY_WARNING'
          ? 'status-warning'
          : 'status-nominal';

  useEffect(() => {
    const LAB_ORDER: readonly DeepLabModule[] = [
      'SWING_OPF',
      'DUCK_CURVE',
      'V2G_BLACKSTART',
      'NODAL_LMP',
      'TELEMETRY',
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
        const nextLab = LAB_ORDER[Number(e.key) - 1];
        if (nextLab) setActiveLab(nextLab);
      } else if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        setStagePaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        setBessCutaway(false);
        setCameraMode('HERO');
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
      {/* Compact <= 52px Substation Slate-Obsidian Masthead */}
      <header className="scada-masthead">
        <div className="masthead-brand">
          <div className="brand-mark">GP50</div>
          <div className="brand-copy">
            <div className="brand-title">GRIDPULSE VPP</div>
            <div className="brand-badge-inline">DETERMINISTIC TWIN</div>
          </div>
        </div>

        <div className="masthead-telemetry">
          <div className="mini-kpi">
            <span className="mini-kpi-label">{t.pillGridNadir}</span>
            <span className={`mini-kpi-val ${simulation.uflsTriggered ? 'text-crimson' : 'text-emerald'}`}>
              {simulation.nadirFrequencyHz.toFixed(3)} Hz
            </span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi-label">{t.pillPeakRocof}</span>
            <span className={`mini-kpi-val ${simulation.maxAbsRocofHzPerSec > 1 ? 'text-crimson' : 'text-amber'}`}>
              {simulation.maxAbsRocofHzPerSec.toFixed(2)} Hz/s
            </span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi-label">{t.pillBessPeak}</span>
            <span className="mini-kpi-val text-cyan">
              {simulation.peakBessDispatchMw >= 0 ? '+' : ''}
              {simulation.peakBessDispatchMw.toFixed(0)} MW
            </span>
          </div>
          <div className="mini-kpi">
            <span className="mini-kpi-label">{t.pillBessSoc}</span>
            <span className="mini-kpi-val">
              {simulation.finalBessSocPct.toFixed(1)}% · {bessThermal.peakCellTempC.toFixed(1)} C
            </span>
          </div>
          <div className={`status-badge ${statusClass}`}>
            <span className="status-dot" />
            {simulation.status}
          </div>
        </div>

        <div className="masthead-actions">
          <Suspense fallback={null}>
            <ProjectDocsDrawer locale={locale} />
          </Suspense>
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
          >
            ?
          </button>
        </div>
      </header>

      {/* ABOVE THE FOLD: Persistent Hero 3D Microgrid Campus (>= 68% width x >= 650px) + Docked Zero-Ellipsis SCADA Rail */}
      <main className="hero-workspace">
        <div className="hero-viewport-col">
          <Suspense fallback={<StageSkeleton label={t.loadingModule} height={660} />}>
            <MicrogridScene3D
              simulation={simulation}
              lines={activeLines}
              bessThermal={bessThermal}
              bessFcrEnabled={swingReq.bessFcrEnabled}
              disturbanceType={swingReq.disturbanceType}
              solarPvMw={swingReq.solarPvMw}
              aiDataCenterMw={
                swingReq.aiDataCenterBaseMw +
                (swingReq.disturbanceType === 'AI_LOAD_SURGE' ? swingReq.disturbanceMagnitudeMw : 0)
              }
              cameraMode={cameraMode}
              diurnalHour={diurnalHour}
              bessCutaway={bessCutaway}
              islandBlackStartActive={islandBlackStartActive}
              locale={locale}
              onCameraModeChange={setCameraMode}
              onBusClick={handleBusClick}
              onToggleCutaway={toggleBessCutaway}
              paused={stagePaused}
              cameraResetTick={cameraResetTick}
              onTogglePause={() => setStagePaused((p) => !p)}
            />
          </Suspense>
        </div>

        {/* Right Docked SCADA Command Rail (Zero Ellipsis EN & VI) */}
        <aside className="command-rail" aria-label="SCADA Command Rail">
          {/* 1. Diurnal Atmosphere & Sky Corridor Controls */}
          <div className="rail-card">
            <div className="rail-card-head">
              <span className="rail-title">{t.railSkyTitle}</span>
              <span className="rail-meta">{diurnalHour.toFixed(2)}h</span>
            </div>
            <div className="diurnal-grid">
              {DIURNAL_PRESETS.map((dp) => {
                const isActive = Math.abs(diurnalHour - dp.hour) < 0.75;
                return (
                  <button
                    key={dp.timeText}
                    type="button"
                    className={`diurnal-btn ${isActive ? 'active' : ''}`}
                    onClick={() => setDiurnalHour(dp.hour)}
                  >
                    <span className="diurnal-time">{dp.timeText}</span>
                    <span className="diurnal-name">{locale === 'VI' ? dp.vi : dp.en}</span>
                  </button>
                );
              })}
            </div>
            <input
              type="range"
              aria-label="Diurnal solar hour"
              min={0}
              max={23.75}
              step={0.25}
              value={diurnalHour}
              onChange={(e) => setDiurnalHour(Number(e.target.value))}
            />
          </div>

          {/* 2. 1-Click SCADA Contingency & Intervention */}
          <div className="rail-card">
            <div className="rail-card-head">
              <span className="rail-title">{t.railActionTitle}</span>
              <span className="rail-meta">{activePresetId === 'N1_TIELINE_TRIP' ? 'N-1' : '50HZ'}</span>
            </div>

            <button
              type="button"
              className={`scada-btn scada-btn-fcr ${swingReq.bessFcrEnabled ? 'engaged' : ''}`}
              onClick={toggleBessFcr}
            >
              <span>{swingReq.bessFcrEnabled ? t.btnFcrEngaged : t.btnFcrEngage}</span>
              <span className="mono">{swingReq.bessFcrEnabled ? `${simulation.bessResponseTimeMs.toFixed(0)}ms` : 'OFF'}</span>
            </button>

            <div className="rail-action-grid">
              <button type="button" className="scada-btn scada-btn-danger" onClick={triggerN1Trip}>
                {t.btnTripN1}
              </button>
              <button type="button" className="scada-btn scada-btn-danger" onClick={triggerAiSurge}>
                {t.btnInjectAi}
              </button>
              <button type="button" className="scada-btn scada-btn-amber" onClick={triggerCloudFront}>
                {t.btnCloudFront}
              </button>
              <button
                type="button"
                className={`scada-btn ${islandBlackStartActive ? 'scada-btn-amber' : ''}`}
                onClick={toggleBlackStartMode}
              >
                {t.btnBlackStart}
              </button>
              <button
                type="button"
                className={`scada-btn ${bessCutaway ? 'scada-btn-amber' : ''}`}
                onClick={toggleBessCutaway}
              >
                {t.btnBessCutaway}
              </button>
              <button
                type="button"
                className="scada-btn"
                onClick={() => {
                  setBessCutaway(false);
                  setCameraMode('HERO');
                  applyPreset('NOMINAL_BALANCED');
                }}
              >
                {t.btnRestoreNominal}
              </button>
            </div>
          </div>

          {/* 3. Live BESS C-Rate Thermal & Merit-Order LCOE Readout */}
          <div className="rail-card">
            <div className="rail-card-head">
              <span className="rail-title">{t.railThermalTitle}</span>
              <span
                className={`tag ${
                  bessThermal.status === 'NOMINAL'
                    ? 'tag-ok'
                    : bessThermal.status === 'DERATING'
                      ? 'tag-warn'
                      : 'tag-fail'
                }`}
              >
                {bessThermal.status}
              </span>
            </div>
            <div className="micro-metrics-grid">
              <div className="micro-metric">
                <span className="micro-label">C-RATE</span>
                <span className="micro-val text-cyan">{bessThermal.cRate.toFixed(2)} C</span>
              </div>
              <div className="micro-metric">
                <span className="micro-label">CELL PEAK</span>
                <span className={`micro-val ${bessThermal.peakCellTempC > 42 ? 'text-amber' : 'text-emerald'}`}>
                  {bessThermal.peakCellTempC.toFixed(1)} C
                </span>
              </div>
              <div className="micro-metric">
                <span className="micro-label">LCOE</span>
                <span className="micro-val text-amber">${meritOrder.blendedLcoeUsdPerMwh.toFixed(1)}/MWh</span>
              </div>
              <div className="micro-metric">
                <span className="micro-label">ARB PNL</span>
                <span className="micro-val text-emerald">
                  ${(meritOrder.annualizedArbitragePnlUsd / 1_000_000).toFixed(1)}M/yr
                </span>
              </div>
            </div>
          </div>

          {/* 4. DER & Inertia Live Sliders */}
          <div className="rail-card">
            <div className="rail-card-head">
              <span className="rail-title">{t.sliderPanelTitle}</span>
              <span className="rail-meta">ODE</span>
            </div>
            <div className="control-stack">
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
                  <span className="slider-label">{t.sliderAmbientTemp}</span>
                  <span className="slider-val">{ambientTempC.toFixed(0)} C</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={44}
                  step={1}
                  value={ambientTempC}
                  onChange={(e) => setAmbientTempC(Number(e.target.value))}
                />
              </div>
            </div>
          </div>
        </aside>
      </main>

      {/* BELOW THE FOLD: Single Unified Lazy Workbench Chunk (`workbench-deep`, deferred post-hero) */}
      {deepMounted ? (
        <Suspense fallback={<StageSkeleton label={t.loadingModule} height={340} />}>
          <WorkbenchDeep
            activeLab={activeLab}
            onSelectLab={setActiveLab}
            locale={locale}
            swingReq={swingReq}
            simulation={simulation}
            unprotectedBaseline={unprotectedBaseline}
            activeLines={activeLines}
            trippedLineId={trippedLineId}
            bessThermal={bessThermal}
            meritOrder={meritOrder}
            dispatchReq={dispatchReq}
            onChangeDispatchReq={(partial) => setDispatchReq((prev) => ({ ...prev, ...partial }))}
            v2gReq={v2gReq}
            onChangeV2gReq={(partial) => setV2gReq((prev) => ({ ...prev, ...partial }))}
            onApplyFullV2gReq={(next) => setV2gReq(next)}
            nodalReq={nodalReq}
            onChangeNodalReq={(partial) => setNodalReq((prev) => ({ ...prev, ...partial }))}
          />
        </Suspense>
      ) : (
        <StageSkeleton label={t.loadingModule} height={340} />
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
          <div className="shortcut-head">
            <span className="text-amber" style={{ fontWeight: 700, fontSize: 10 }}>
              {t.shortcutTitle}
            </span>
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
            <div className="shortcut-row shortcut-row-full">
              <span>{t.shortcutLegend}</span>
              <kbd className="shortcut-kbd">?</kbd>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};
