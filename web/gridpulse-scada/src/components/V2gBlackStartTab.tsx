import React, { useMemo, useState } from 'react';
import {
  V2G_BLACKSTART_PRESETS,
  buildIso15118BlackStartPayload,
  type V2gBlackStartRequest,
  type V2gBlackStartResult,
} from '../engines/gridEngine';
import { TRANSLATIONS, type Locale } from '../i18n/translations';

interface V2gBlackStartTabProps {
  request: V2gBlackStartRequest;
  result: V2gBlackStartResult;
  locale: Locale;
  onChangeRequest: (partial: Partial<V2gBlackStartRequest>) => void;
  onApplyFullRequest: (next: V2gBlackStartRequest) => void;
}

export const V2gBlackStartTab: React.FC<V2gBlackStartTabProps> = ({
  request,
  result,
  locale,
  onChangeRequest,
  onApplyFullRequest,
}) => {
  const t = TRANSLATIONS[locale];
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [activePresetId, setActivePresetId] = useState<string>('NOMINAL_18K');
  const [copiedMsg, setCopiedMsg] = useState<string>('');

  const exportPayload = useMemo(
    () => buildIso15118BlackStartPayload(request, result),
    [request, result]
  );
  const exportJson = useMemo(() => JSON.stringify(exportPayload, null, 2), [exportPayload]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportJson);
      setCopiedMsg(t.copiedToast);
      setTimeout(() => setCopiedMsg(''), 2000);
    } catch {
      setCopiedMsg('CLIPBOARD UNAVAILABLE');
      setTimeout(() => setCopiedMsg(''), 2000);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exportJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gridpulse-ieee1547-iso15118-blackstart-v2.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // SVG Timeline geometry
  const width = 880;
  const height = 286;
  const padL = 56;
  const padR = 56;
  const padT = 32;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxLoadAxis = Math.max(700, Math.ceil((request.fullMicrogridLoadMw + 80) / 100) * 100);
  const xOf = (sec: number) => padL + (sec / 180) * plotW;
  const yMw = (mw: number) => padT + ((maxLoadAxis - mw) / maxLoadAxis) * plotH;
  const yPu = (pu: number) => padT + ((1.2 - pu) / 1.2) * plotH;

  const buildPath = (fn: (pt: V2gBlackStartResult['timeline'][0]) => number, scaleY: (v: number) => number) =>
    result.timeline
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(pt.timeSec).toFixed(1)},${scaleY(fn(pt)).toFixed(1)}`)
      .join(' ');

  const loadPath = buildPath((p) => p.restoredLoadMw, yMw);
  const bessPath = buildPath((p) => p.bessGfmOutputMw, yMw);
  const v2gPath = buildPath((p) => p.evV2gSupportMw, yMw);
  const voltPath = buildPath((p) => p.voltagePu, yPu);

  const activePt =
    hoverIdx !== null && result.timeline[hoverIdx]
      ? result.timeline[hoverIdx]
      : result.timeline[result.timeline.length - 1];

  const statusTagClass =
    result.restorationStatus === 'RESTORED_NOMINAL'
      ? 'tag-ok'
      : result.restorationStatus === 'PARTIAL_ISLAND_HOLD'
        ? 'tag-warn'
        : 'tag-fail';

  const stageBands = [
    { start: 0, end: 15, label: 'S1 ISLAND', fill: 'rgba(148, 163, 184, 0.08)' },
    { start: 15, end: 45, label: 'S2 SOFT-START', fill: 'rgba(245, 158, 11, 0.08)' },
    { start: 45, end: 105, label: 'S3 25-SYNC + V2G', fill: 'rgba(6, 182, 212, 0.08)' },
    { start: 105, end: 180, label: 'S4 FULL LOAD PICK-UP', fill: 'rgba(16, 185, 129, 0.08)' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Top KPI Ribbon */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">{t.v2gKpiPower}</span>
          <span className="kpi-value text-cyan">+{result.v2gFleet.dispatchableV2gPowerMw.toFixed(1)} MW</span>
          <span className="kpi-sub">
            {result.v2gFleet.enrolledEvCount.toLocaleString('en-US')} / {result.v2gFleet.connectedEvCount.toLocaleString('en-US')} EV · {result.v2gFleet.dispatchedEnergyMwh.toFixed(0)} MWh
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">{t.v2gKpiFloor}</span>
          <span className={`kpi-value ${result.v2gFleet.socFloorViolated ? 'text-crimson' : 'text-emerald'}`}>
            {result.v2gFleet.postDispatchSocPct.toFixed(1)}% &gt;= {result.v2gFleet.enforcedSocFloorPct.toFixed(0)}%
          </span>
          <span className="kpi-sub">
            {result.v2gFleet.socFloorGuardActive ? 'FLOOR GUARD CLAMPING ACTIVE' : 'HEADROOM AVAILABLE'} · INIT {result.v2gFleet.fleetInitialSocPct.toFixed(0)}%
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">{t.v2gKpiOwnerPayout}</span>
          <span className="kpi-value text-amber">${result.v2gFleet.ownerMonthlyPayoutUsd.toFixed(2)}/mo</span>
          <span className="kpi-sub">
            ${result.v2gFleet.ownerDailyPayoutUsd.toFixed(2)}/day · FLEET ${result.v2gFleet.totalFleetDailyRevenueUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}/d
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">{t.v2gKpiBlackStart}</span>
          <span
            className={`kpi-value ${
              result.restorationStatus === 'RESTORED_NOMINAL'
                ? 'text-emerald'
                : result.restorationStatus === 'PARTIAL_ISLAND_HOLD'
                  ? 'text-amber'
                  : 'text-crimson'
            }`}
          >
            {result.restoredLoadPct.toFixed(0)}% ({result.totalRestorationTimeSec.toFixed(0)}s)
          </span>
          <span className="kpi-sub">
            {result.restorationStatus} · INRUSH {result.peakTransformerInrushPu.toFixed(2)} PU
          </span>
        </div>
      </div>

      <div className="workbench-grid">
        {/* Left: Live SVG Black-Start Timeline + 4-Stage Interlock Matrix */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">{t.v2gTimelineTitle}</div>
                <div className="panel-subtitle">{t.v2gTimelineSubtitle}</div>
              </div>
              {activePt && (
                <div className="mono" style={{ fontSize: '11px', color: '#a6bacd' }}>
                  t={activePt.timeSec}s | V=<span className="text-amber">{activePt.voltagePu.toFixed(3)} pu</span> | f=
                  <span className="text-emerald">{activePt.frequencyHz.toFixed(2)} Hz</span> | LOAD=
                  <span className="text-cyan">{activePt.restoredLoadMw.toFixed(0)} MW</span>
                </div>
              )}
            </div>
            <div className="panel-body" style={{ padding: '10px 12px' }}>
              <svg
                viewBox={`0 0 ${width} ${height}`}
                style={{ width: '100%', height: 'auto', display: 'block', background: '#080d11', border: '1px solid #1f2e3d' }}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * width;
                  const ratio = Math.min(1, Math.max(0, (relX - padL) / plotW));
                  const idx = Math.round(ratio * (result.timeline.length - 1));
                  setHoverIdx(idx);
                }}
                onMouseLeave={() => setHoverIdx(null)}
              >
                {/* 4 Stage Background Bands */}
                {stageBands.map((band) => {
                  const x1 = xOf(band.start);
                  const x2 = xOf(band.end);
                  return (
                    <g key={band.label}>
                      <rect x={x1} y={padT} width={x2 - x1} height={plotH} fill={band.fill} />
                      <line x1={x1} y1={padT} x2={x1} y2={padT + plotH} stroke="#233445" strokeDasharray="3 3" strokeWidth="1" />
                      <text
                        x={(x1 + x2) / 2}
                        y={padT - 10}
                        textAnchor="middle"
                        fill="#a6bacd"
                        fontFamily="JetBrains Mono"
                        fontSize="10"
                        fontWeight="600"
                      >
                        {band.label}
                      </text>
                    </g>
                  );
                })}

                {/* Horizontal MW Grid */}
                {[0, 200, 400, 600, 800].filter((mw) => mw <= maxLoadAxis).map((mw) => (
                  <g key={mw}>
                    <line x1={padL} y1={yMw(mw)} x2={padL + plotW} y2={yMw(mw)} stroke="#16222e" strokeWidth="1" />
                    <text x={padL - 8} y={yMw(mw) + 4} textAnchor="end" fill="#8ea3b8" fontFamily="JetBrains Mono" fontSize="10.5">
                      {mw}
                    </text>
                  </g>
                ))}

                {/* Right Voltage pu Axis */}
                {[0, 0.5, 1.0].map((pu) => (
                  <text key={pu} x={width - 6} y={yPu(pu) + 4} textAnchor="end" fill="#f59e0b" fontFamily="JetBrains Mono" fontSize="10.5">
                    {pu.toFixed(1)}pu
                  </text>
                ))}

                {/* Time Ticks */}
                {[0, 15, 45, 75, 105, 140, 180].map((sec) => (
                  <text key={sec} x={xOf(sec)} y={height - 10} textAnchor="middle" fill="#8ea3b8" fontFamily="JetBrains Mono" fontSize="10.5">
                    {sec}s
                  </text>
                ))}

                {/* 1.0 pu Target Voltage Line */}
                <line x1={padL} y1={yPu(1.0)} x2={padL + plotW} y2={yPu(1.0)} stroke="rgba(245, 158, 11, 0.35)" strokeDasharray="4 4" strokeWidth="1" />

                {/* Curves */}
                <path d={bessPath} fill="none" stroke="#06b6d4" strokeWidth="2.0" />
                <path d={v2gPath} fill="none" stroke="#818cf8" strokeWidth="2.0" />
                <path d={loadPath} fill="none" stroke="#10b981" strokeWidth="2.6" />
                <path d={voltPath} fill="none" stroke="#f59e0b" strokeWidth="1.9" strokeDasharray="5 3" />

                {/* Active Scrubber */}
                {activePt && (
                  <g>
                    <line
                      x1={xOf(activePt.timeSec)}
                      y1={padT}
                      x2={xOf(activePt.timeSec)}
                      y2={padT + plotH}
                      stroke="#e6eef5"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                      opacity="0.65"
                    />
                    <circle cx={xOf(activePt.timeSec)} cy={yMw(activePt.restoredLoadMw)} r="4" fill="#10b981" stroke="#080d11" strokeWidth="1.5" />
                    <circle cx={xOf(activePt.timeSec)} cy={yPu(activePt.voltagePu)} r="3.5" fill="#f59e0b" stroke="#080d11" strokeWidth="1.5" />
                  </g>
                )}
              </svg>

              <div className="mono" style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginTop: '8px', fontSize: '10px', color: '#a6bacd' }}>
                <span><span className="text-emerald">━━</span> RESTORED MICROGRID LOAD (MW)</span>
                <span><span className="text-cyan">━━</span> GFM BESS OUTPUT (MW)</span>
                <span><span style={{ color: '#818cf8' }}>━━</span> ISO 15118-20 EV V2G (MW)</span>
                <span><span className="text-amber">┅┅</span> BUS VOLTAGE RAMP (PU)</span>
              </div>
            </div>
          </div>

          {/* 4-Stage Restoration Sequence Table */}
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">{t.v2gStagesTitle}</div>
                <div className="panel-subtitle">{t.v2gStagesSubtitle}</div>
              </div>
              <span className={`tag ${statusTagClass}`}>{result.restorationStatus}</span>
            </div>
            <div className="panel-body" style={{ padding: 0 }}>
              <div className="table-scroll-wrap">
                <table className="scada-table">
                  <thead>
                    <tr>
                      <th>STAGE</th>
                      <th>WINDOW</th>
                      <th>V_BUS / FREQ</th>
                      <th>PHASE / INRUSH</th>
                      <th>ENERGIZED</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.stages.map((st) => {
                      const cls =
                        st.status === 'PASSED'
                          ? 'tag-ok'
                          : st.status === 'DEGRADED'
                            ? 'tag-warn'
                            : 'tag-fail';
                      return (
                        <tr key={st.code}>
                          <td>
                            <div className="text-amber" style={{ fontWeight: 700 }}>
                              S{st.stageIndex} · {st.code}
                            </div>
                            <div style={{ fontSize: '10px', color: '#a6bacd', marginTop: '2px' }}>
                              {st.interlockSummary}
                            </div>
                          </td>
                          <td>{st.startSec}s - {st.endSec}s</td>
                          <td>
                            {st.achievedVoltagePu.toFixed(3)} pu / {st.frequencyHz.toFixed(2)} Hz
                          </td>
                          <td>
                            {st.phaseErrorDeg.toFixed(1)} deg / {st.peakInrushPu.toFixed(2)} pu
                          </td>
                          <td className="text-cyan">{st.energizedLoadMw.toFixed(0)} MW</td>
                          <td>
                            <span className={`tag ${cls}`}>{st.status}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 1-Click IEEE 1547 / ISO 15118-20 JSON Export */}
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">{t.v2gExportTitle}</div>
                <div className="panel-subtitle">SCHEMA: IEEE-1547-2018-ISO-15118-20-BLACKSTART-V2</div>
              </div>
              {copiedMsg && <span className="tag tag-ok">{copiedMsg}</span>}
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="action-grid">
                <button type="button" className="scada-btn scada-btn-amber" onClick={handleCopy}>
                  {t.btnCopyJson}
                </button>
                <button type="button" className="scada-btn" onClick={handleDownload}>
                  {t.btnDownloadJson} (IEEE 1547 / ISO 15118)
                </button>
              </div>
              <div className="json-viewer" style={{ maxHeight: '220px' }}>
                {exportJson}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Presets + Fault Toggle + Sliders */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">{t.v2gPresetsTitle}</div>
              <span className={`tag ${result.ieee1547BlackStartCompliant ? 'tag-ok' : 'tag-fail'}`}>
                {result.ieee1547BlackStartCompliant ? 'IEEE 1547 PASS' : 'INTERLOCK HOLD'}
              </span>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                className={`scada-btn ${request.blackStartFaultInjected ? 'scada-btn-amber' : 'scada-btn-danger'}`}
                onClick={() =>
                  onChangeRequest({ blackStartFaultInjected: !request.blackStartFaultInjected })
                }
              >
                {request.blackStartFaultInjected ? t.v2gFaultClear : t.v2gFaultInject}
              </button>

              <div className="preset-list">
                {V2G_BLACKSTART_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`preset-item ${activePresetId === preset.id ? 'active' : ''}`}
                    onClick={() => {
                      setActivePresetId(preset.id);
                      onApplyFullRequest({ ...request, ...preset.request });
                    }}
                  >
                    <span>
                      <strong className="text-amber">{preset.code}</strong> ·{' '}
                      {locale === 'VI' ? preset.labelVi : preset.labelEn}
                    </span>
                    <span style={{ color: '#8ea3b8' }}>{t.presetLoad}</span>
                  </button>
                ))}
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  background: '#080d11',
                  border: `1px solid ${result.ieee1547BlackStartCompliant ? '#10b981' : '#f59e0b'}`,
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  lineHeight: 1.5,
                  color: '#cbd5e1',
                }}
              >
                {result.complianceVerdict}
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">{t.v2gControlsTitle}</div>
              <div className="panel-subtitle">2,000 - 50,000 EV FLEET</div>
            </div>
            <div className="panel-body control-stack">
              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">CONNECTED BIDIRECTIONAL EV CHARGERS</span>
                  <span className="slider-val text-cyan">{request.connectedEvCount.toLocaleString('en-US')} EVs</span>
                </div>
                <input
                  type="range"
                  min={2000}
                  max={50000}
                  step={1000}
                  value={request.connectedEvCount}
                  onChange={(e) => onChangeRequest({ connectedEvCount: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">ISO 15118-20 CHARGER RATING</span>
                  <span className="slider-val">{request.chargerPowerKw.toFixed(1)} kW AC/DC</span>
                </div>
                <input
                  type="range"
                  min={7}
                  max={22}
                  step={0.5}
                  value={request.chargerPowerKw}
                  onChange={(e) => onChangeRequest({ chargerPowerKw: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">EV FLEET ARRIVAL SOC</span>
                  <span className="slider-val">{request.fleetInitialSocPct.toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={95}
                  step={1}
                  value={request.fleetInitialSocPct}
                  onChange={(e) => onChangeRequest({ fleetInitialSocPct: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">COMMUTER SOC FLOOR GUARD [&gt;=60%]</span>
                  <span className="slider-val text-emerald">{request.commuterSocFloorPct.toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={85}
                  step={1}
                  value={request.commuterSocFloorPct}
                  onChange={(e) => onChangeRequest({ commuterSocFloorPct: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">EVENING PEAK DISPATCH WINDOW</span>
                  <span className="slider-val">{request.dispatchDurationHours.toFixed(1)} h</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.5}
                  value={request.dispatchDurationHours}
                  onChange={(e) => onChangeRequest({ dispatchDurationHours: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">PEAK LMP TARIFF</span>
                  <span className="slider-val text-amber">${request.peakTariffUsdPerMwh.toFixed(0)} / MWh</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={420}
                  step={5}
                  value={request.peakTariffUsdPerMwh}
                  onChange={(e) => onChangeRequest({ peakTariffUsdPerMwh: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">GFM BESS BLACK-START RATING</span>
                  <span className="slider-val">{request.gridFormingBessMw.toFixed(0)} MW</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={450}
                  step={10}
                  value={request.gridFormingBessMw}
                  onChange={(e) => onChangeRequest({ gridFormingBessMw: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">GFM BESS RESERVE SOC [MIN 25%]</span>
                  <span className="slider-val">{request.gridFormingBessSocPct.toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={95}
                  step={1}
                  value={request.gridFormingBessSocPct}
                  onChange={(e) => onChangeRequest({ gridFormingBessSocPct: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">FULL MICROGRID RESTORATION LOAD</span>
                  <span className="slider-val">{request.fullMicrogridLoadMw.toFixed(0)} MW</span>
                </div>
                <input
                  type="range"
                  min={350}
                  max={900}
                  step={10}
                  value={request.fullMicrogridLoadMw}
                  onChange={(e) => onChangeRequest({ fullMicrogridLoadMw: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
