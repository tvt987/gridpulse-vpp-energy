import React, { useMemo, useState } from 'react';
import {
  analyzeNodalLmp,
  buildNodalLmpAuditPayload,
  type BessSitingBus,
  type NodalLmpRequest,
} from '../engines/nodalLmpEngine';
import { TRANSLATIONS, type Locale } from '../i18n/translations';

interface NodalLmpTabProps {
  request: NodalLmpRequest;
  locale: Locale;
  onChangeRequest: (partial: Partial<NodalLmpRequest>) => void;
}

const BUS_COORDS: Record<string, { x: number; y: number; shortLabel: string }> = {
  BUS1_SUBSTATION: { x: 430, y: 112, shortLabel: 'BUS1 // HV SLACK' },
  BUS2_SOLAR: { x: 145, y: 175, shortLabel: 'BUS2 // SOLAR PV' },
  BUS3_WIND: { x: 715, y: 175, shortLabel: 'BUS3 // WIND PARK' },
  BUS4_BESS: { x: 235, y: 300, shortLabel: 'BUS4 // BESS HUB' },
  BUS5_AI_CAMPUS: { x: 625, y: 300, shortLabel: 'BUS5 // AI CAMPUS' },
};

function getLmpColor(lmp: number, status: string): { stroke: string; fill: string; text: string } {
  if (lmp < 0 || status === 'NEGATIVE_CURTAILED') {
    return { stroke: '#ef4444', fill: 'rgba(239, 68, 68, 0.22)', text: '#fca5a5' };
  }
  if (status === 'OPTIMAL_RELIEVED') {
    return { stroke: '#06b6d4', fill: 'rgba(6, 182, 212, 0.22)', text: '#67e8f9' };
  }
  if (lmp >= 135 || status === 'CONGESTED_HIGH') {
    return { stroke: '#f97316', fill: 'rgba(249, 115, 22, 0.22)', text: '#fdba74' };
  }
  if (lmp >= 105) {
    return { stroke: '#f59e0b', fill: 'rgba(245, 158, 11, 0.16)', text: '#fcd34d' };
  }
  return { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.16)', text: '#6ee7b7' };
}

export const NodalLmpTab: React.FC<NodalLmpTabProps> = ({
  request,
  locale,
  onChangeRequest,
}) => {
  const t = TRANSLATIONS[locale];
  const [selectedBusId, setSelectedBusId] = useState<string>('BUS2_SOLAR');
  const [copiedMsg, setCopiedMsg] = useState<string>('');

  const result = useMemo(() => analyzeNodalLmp(request), [request]);
  const selectedBus = useMemo(
    () => result.buses.find((b) => b.busId === selectedBusId) ?? result.buses[1],
    [result.buses, selectedBusId]
  );

  const auditJson = useMemo(
    () => JSON.stringify(buildNodalLmpAuditPayload(request, result), null, 2),
    [request, result]
  );

  const isRelocatedToSolar = request.bessSitingBus === 'BUS2_SOLAR_CONGESTED';

  const handleToggleRelocateSolar = () => {
    onChangeRequest({
      bessSitingBus: isRelocatedToSolar ? 'BUS4_BESS_DEFAULT' : 'BUS2_SOLAR_CONGESTED',
    });
    setSelectedBusId('BUS2_SOLAR');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(auditJson);
      setCopiedMsg(t.copiedToast);
      setTimeout(() => setCopiedMsg(''), 2000);
    } catch {
      setCopiedMsg('CLIPBOARD UNAVAILABLE');
      setTimeout(() => setCopiedMsg(''), 2000);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([auditJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gridpulse-dcopf-nodal-lmp-v3.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const bessVisualBusId =
    request.bessSitingBus === 'BUS2_SOLAR_CONGESTED'
      ? 'BUS2_SOLAR'
      : request.bessSitingBus === 'BUS5_AI_CAMPUS'
        ? 'BUS5_AI_CAMPUS'
        : 'BUS4_BESS';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* KPI Ribbon */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">{t.lmpKpiSolar}</span>
          <span className={`kpi-value ${result.solarBusLmpUsd < 0 ? 'text-crimson' : 'text-emerald'}`}>
            {result.solarBusLmpUsd < 0 ? '-' : '+'}${Math.abs(result.solarBusLmpUsd).toFixed(2)}/MWh
          </span>
          <span className="kpi-sub">
            {result.solarBusLmpUsd < 0 ? 'NEGATIVE CURTAILMENT FLOOR' : 'POSITIVE MARKET CLEARING'} · SYS ${result.systemEnergyPriceUsd.toFixed(1)}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">{t.lmpKpiAi}</span>
          <span className={`kpi-value ${result.aiCampusLmpUsd >= 135 ? 'text-amber' : 'text-cyan'}`}>
            +${result.aiCampusLmpUsd.toFixed(2)}/MWh
          </span>
          <span className="kpi-sub">
            NODAL SPREAD: ${result.maxNodalSpreadUsd.toFixed(2)}/MWh · {result.bindingConstraintCount} BINDING
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">{t.lmpKpiCurtail}</span>
          <span className={`kpi-value ${result.totalCurtailmentMw > 0.5 ? 'text-crimson' : 'text-emerald'}`}>
            {result.totalCurtailmentMw.toFixed(1)} MW
          </span>
          <span className="kpi-sub">
            RECOVERED: +{result.curtailmentRecoveredMw.toFixed(1)} MW · RENT ${result.hourlyCongestionRentUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}/h
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">{t.lmpKpiSavings}</span>
          <span className="kpi-value text-amber">
            ${(result.annualizedCurtailmentSavingsUsd / 1_000_000).toFixed(2)}M/yr
          </span>
          <span className="kpi-sub">
            1,400 PEAK SOLAR HRS/YR · {result.baselineDefaultSiting.curtailedRenewableMw.toFixed(0)} -&gt; {result.relocatedSolarSiting.curtailedRenewableMw.toFixed(0)} MW
          </span>
        </div>
      </div>

      <div className="workbench-grid">
        {/* Left: SVG 5-Bus Nodal LMP Heatmap + Decomposition Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">{t.lmpMapTitle}</div>
                <div className="panel-subtitle">{t.lmpMapSubtitle}</div>
              </div>
              <span className={`tag ${result.negativePriceDetected ? 'tag-fail' : 'tag-ok'}`}>
                {result.negativePriceDetected ? 'NEGATIVE LMP CURTAILMENT' : 'POSITIVE NODAL CLEARING'}
              </span>
            </div>
            <div className="panel-body" style={{ padding: '10px 12px' }}>
              <svg
                viewBox="0 0 860 390"
                style={{ width: '100%', height: 'auto', display: 'block', background: '#080d11', border: '1px solid #1f2e3d' }}
              >
                {/* Subtle Engineering Grid */}
                {[80, 160, 240, 320].map((y) => (
                  <line key={y} x1="0" y1={y} x2="860" y2={y} stroke="#111d27" strokeWidth="1" />
                ))}
                {[140, 285, 430, 575, 720].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="390" stroke="#111d27" strokeWidth="1" />
                ))}

                {/* Corridor Ring Tie L6 (Solar -> AI Backup) */}
                <line
                  x1={BUS_COORDS.BUS2_SOLAR.x}
                  y1={BUS_COORDS.BUS2_SOLAR.y}
                  x2={BUS_COORDS.BUS5_AI_CAMPUS.x}
                  y2={BUS_COORDS.BUS5_AI_CAMPUS.y}
                  stroke="#24384c"
                  strokeWidth="1.6"
                  strokeDasharray="6 5"
                />

                {/* 4 Monitored Corridors with Shadow Price Pills */}
                {result.constraints.map((c) => {
                  const from = BUS_COORDS[c.fromBus];
                  const to = BUS_COORDS[c.toBus];
                  if (!from || !to) return null;
                  const mx = (from.x + to.x) / 2;
                  const my = (from.y + to.y) / 2;
                  const strokeColor = c.isBinding
                    ? '#ef4444'
                    : c.loadingPct >= 85
                      ? '#f59e0b'
                      : '#10b981';

                  return (
                    <g key={c.lineId}>
                      <line
                        x1={from.x}
                        y1={from.y}
                        x2={to.x}
                        y2={to.y}
                        stroke={strokeColor}
                        strokeWidth={c.isBinding ? 4.2 : 2.6}
                        strokeDasharray={c.isBinding ? '8 4' : undefined}
                      />
                      <rect
                        x={mx - 68}
                        y={my - 17}
                        width="136"
                        height="34"
                        rx="3"
                        fill="rgba(8, 13, 17, 0.94)"
                        stroke={strokeColor}
                        strokeWidth="1"
                      />
                      <text
                        x={mx}
                        y={my - 3}
                        textAnchor="middle"
                        fill="#e6eef5"
                        fontFamily="JetBrains Mono"
                        fontSize="9.5"
                        fontWeight="700"
                      >
                        {c.lineId.replace('_', ' ')} · {c.loadingPct.toFixed(0)}%
                      </text>
                      <text
                        x={mx}
                        y={my + 10}
                        textAnchor="middle"
                        fill={c.isBinding ? '#fca5a5' : '#8ea3b8'}
                        fontFamily="JetBrains Mono"
                        fontSize="9"
                      >
                        {c.isBinding
                          ? `BINDING mu=$${c.shadowPriceUsdPerMwh.toFixed(0)}/MWh`
                          : `${c.flowMw.toFixed(0)}/${c.thermalLimitMw.toFixed(0)} MW`}
                      </text>
                    </g>
                  );
                })}

                {/* 5 Interactive Bus Nodes */}
                {result.buses.map((bus) => {
                  const pt = BUS_COORDS[bus.busId];
                  if (!pt) return null;
                  const style = getLmpColor(bus.totalLmpUsdPerMwh, bus.status);
                  const isSel = bus.busId === selectedBusId;
                  const hasRelocatedBess = bus.busId === bessVisualBusId;

                  return (
                    <g
                      key={bus.busId}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedBusId(bus.busId)}
                    >
                      {isSel && (
                        <rect
                          x={pt.x - 94}
                          y={pt.y - 46}
                          width="188"
                          height="92"
                          rx="6"
                          fill="none"
                          stroke="#e6eef5"
                          strokeWidth="1.5"
                          strokeDasharray="4 3"
                        />
                      )}
                      <rect
                        x={pt.x - 88}
                        y={pt.y - 40}
                        width="176"
                        height="80"
                        rx="4"
                        fill="#0f1720"
                        stroke={style.stroke}
                        strokeWidth="2"
                      />
                      <rect
                        x={pt.x - 88}
                        y={pt.y - 40}
                        width="176"
                        height="20"
                        rx="4"
                        fill={style.fill}
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 26}
                        textAnchor="middle"
                        fill="#e6eef5"
                        fontFamily="JetBrains Mono"
                        fontSize="10"
                        fontWeight="700"
                      >
                        {pt.shortLabel}
                      </text>
                      <text
                        x={pt.x}
                        y={pt.y + 4}
                        textAnchor="middle"
                        fill={style.text}
                        fontFamily="JetBrains Mono"
                        fontSize="16"
                        fontWeight="700"
                      >
                        {bus.totalLmpUsdPerMwh < 0 ? '-' : '+'}${Math.abs(bus.totalLmpUsdPerMwh).toFixed(2)}/MWh
                      </text>
                      <text
                        x={pt.x}
                        y={pt.y + 22}
                        textAnchor="middle"
                        fill="#a6bacd"
                        fontFamily="JetBrains Mono"
                        fontSize="9.2"
                      >
                        {bus.curtailmentMw > 0.1
                          ? `CURTAILED: -${bus.curtailmentMw.toFixed(0)} MW`
                          : `E:${bus.energyComponentUsd.toFixed(0)} C:${bus.congestionComponentUsd >= 0 ? '+' : ''}${bus.congestionComponentUsd.toFixed(0)} L:${bus.lossComponentUsd >= 0 ? '+' : ''}${bus.lossComponentUsd.toFixed(1)}`}
                      </text>

                      {/* Active Megapack BESS Siting Marker */}
                      {hasRelocatedBess && (
                        <g>
                          <rect
                            x={pt.x - 66}
                            y={pt.y + 44}
                            width="132"
                            height="18"
                            rx="3"
                            fill="rgba(6, 182, 212, 0.24)"
                            stroke="#06b6d4"
                            strokeWidth="1.2"
                          />
                          <text
                            x={pt.x}
                            y={pt.y + 56}
                            textAnchor="middle"
                            fill="#67e8f9"
                            fontFamily="JetBrains Mono"
                            fontSize="9.5"
                            fontWeight="700"
                          >
                            BESS SITED ({request.bessDispatchMw.toFixed(0)} MW)
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Selected Bus Waterfall Bar */}
              {selectedBus && (
                <div
                  className="mono"
                  style={{
                    marginTop: '10px',
                    padding: '9px 12px',
                    background: '#080d11',
                    border: '1px solid #1f2e3d',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: '10px',
                    fontSize: '11px',
                  }}
                >
                  <span>
                    <strong className="text-amber">{selectedBus.busId}</strong> · {selectedBus.busName}
                  </span>
                  <span>
                    ENERGY <strong className="text-emerald">${selectedBus.energyComponentUsd.toFixed(2)}</strong>
                    {' + '}CONG <strong className={selectedBus.congestionComponentUsd < 0 ? 'text-crimson' : 'text-amber'}>
                      {selectedBus.congestionComponentUsd >= 0 ? '+' : ''}${selectedBus.congestionComponentUsd.toFixed(2)}
                    </strong>
                    {' + '}LOSS <strong className="text-cyan">
                      {selectedBus.lossComponentUsd >= 0 ? '+' : ''}${selectedBus.lossComponentUsd.toFixed(2)}
                    </strong>
                    {' = '}
                    <strong style={{ color: '#e6eef5' }}>${selectedBus.totalLmpUsdPerMwh.toFixed(2)}/MWh</strong>
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 5-Bus Decomposition Table */}
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">{t.lmpTableTitle}</div>
                <div className="panel-subtitle">{t.lmpTableSubtitle}</div>
              </div>
              <span className="tag tag-cyan">ACTIVE: {result.activeSitingBus}</span>
            </div>
            <div className="panel-body" style={{ padding: 0 }}>
              <div className="table-scroll-wrap">
                <table className="scada-table">
                  <thead>
                    <tr>
                      <th>BUS ID</th>
                      <th>ENERGY ($)</th>
                      <th>CONGESTION ($)</th>
                      <th>LOSS ($)</th>
                      <th>TOTAL LMP</th>
                      <th>CURTAILED</th>
                      <th>STATE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.buses.map((b) => {
                      const tagCls =
                        b.status === 'NEGATIVE_CURTAILED'
                          ? 'tag-fail'
                          : b.status === 'CONGESTED_HIGH'
                            ? 'tag-warn'
                            : b.status === 'OPTIMAL_RELIEVED'
                              ? 'tag-cyan'
                              : 'tag-ok';
                      return (
                        <tr
                          key={b.busId}
                          style={{ cursor: 'pointer', background: b.busId === selectedBusId ? 'rgba(245, 158, 11, 0.06)' : undefined }}
                          onClick={() => setSelectedBusId(b.busId)}
                        >
                          <td className="text-amber">{b.busId}</td>
                          <td>${b.energyComponentUsd.toFixed(2)}</td>
                          <td className={b.congestionComponentUsd < 0 ? 'text-crimson' : b.congestionComponentUsd > 0 ? 'text-amber' : ''}>
                            {b.congestionComponentUsd >= 0 ? '+' : ''}${b.congestionComponentUsd.toFixed(2)}
                          </td>
                          <td className="text-cyan">
                            {b.lossComponentUsd >= 0 ? '+' : ''}${b.lossComponentUsd.toFixed(2)}
                          </td>
                          <td style={{ fontWeight: 700 }} className={b.totalLmpUsdPerMwh < 0 ? 'text-crimson' : 'text-emerald'}>
                            ${b.totalLmpUsdPerMwh.toFixed(2)}/MWh
                          </td>
                          <td className={b.curtailmentMw > 0 ? 'text-crimson' : ''}>
                            {b.curtailmentMw.toFixed(1)} MW
                          </td>
                          <td>
                            <span className={`tag ${tagCls}`}>{b.status}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* JSON Export */}
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">{t.lmpExportTitle}</div>
                <div className="panel-subtitle">SCHEMA: GRIDPULSE-DCOPF-NODAL-LMP-V3</div>
              </div>
              {copiedMsg && <span className="tag tag-ok">{copiedMsg}</span>}
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="action-grid">
                <button type="button" className="scada-btn scada-btn-amber" onClick={handleCopy}>
                  {t.btnCopyJson}
                </button>
                <button type="button" className="scada-btn" onClick={handleDownload}>
                  {t.btnDownloadJson} (NODAL LMP)
                </button>
              </div>
              <div className="json-viewer" style={{ maxHeight: '200px' }}>
                {auditJson}
              </div>
            </div>
          </div>
        </div>

        {/* Right: 1-Click Relocate BESS Toggle + Comparison + Sliders */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">{t.lmpSitingTitle}</div>
              <span className={`tag ${isRelocatedToSolar ? 'tag-ok' : 'tag-warn'}`}>
                {isRelocatedToSolar ? 'SOLAR CO-LOCATED' : 'DEFAULT SITING'}
              </span>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                className={`scada-btn scada-btn-fcr ${isRelocatedToSolar ? 'engaged' : ''}`}
                onClick={handleToggleRelocateSolar}
              >
                <span>{isRelocatedToSolar ? t.lmpRestoreBus4Btn : t.lmpRelocateBtn}</span>
                <span className="mono">{isRelocatedToSolar ? 'BUS2' : 'BUS4'}</span>
              </button>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px' }}>
                {(['BUS4_BESS_DEFAULT', 'BUS2_SOLAR_CONGESTED', 'BUS5_AI_CAMPUS'] as BessSitingBus[]).map((busOpt) => (
                  <button
                    key={busOpt}
                    type="button"
                    className={`cam-btn ${request.bessSitingBus === busOpt ? 'active' : ''}`}
                    style={{ padding: '7px 6px', textAlign: 'center' }}
                    onClick={() => onChangeRequest({ bessSitingBus: busOpt })}
                  >
                    {busOpt === 'BUS4_BESS_DEFAULT' ? 'BUS4 HUB' : busOpt === 'BUS2_SOLAR_CONGESTED' ? 'BUS2 SOLAR' : 'BUS5 AI'}
                  </button>
                ))}
              </div>

              {/* Before vs After Siting Comparison Box */}
              <div className="table-scroll-wrap">
                <table className="scada-table">
                  <thead>
                    <tr>
                      <th>METRIC</th>
                      <th>BUS4 DEFAULT</th>
                      <th>BUS2 RELOCATED</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>SOLAR BUS LMP</td>
                      <td className="text-crimson">${result.baselineDefaultSiting.solarBusLmpUsd.toFixed(2)}</td>
                      <td className="text-emerald">${result.relocatedSolarSiting.solarBusLmpUsd.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td>CURTAILED SOLAR</td>
                      <td className="text-crimson">{result.baselineDefaultSiting.curtailedRenewableMw.toFixed(1)} MW</td>
                      <td className="text-emerald">{result.relocatedSolarSiting.curtailedRenewableMw.toFixed(1)} MW</td>
                    </tr>
                    <tr>
                      <td>MAX NODAL SPREAD</td>
                      <td className="text-amber">${result.baselineDefaultSiting.maxNodalSpreadUsd.toFixed(2)}</td>
                      <td className="text-cyan">${result.relocatedSolarSiting.maxNodalSpreadUsd.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td>CONGESTION RENT</td>
                      <td>${result.baselineDefaultSiting.hourlyCongestionRentUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}/h</td>
                      <td>${result.relocatedSolarSiting.hourlyCongestionRentUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}/h</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  background: '#080d11',
                  border: `1px solid ${result.negativePriceDetected ? '#ef4444' : '#10b981'}`,
                  fontFamily: 'var(--font-mono)',
                  fontSize: '11px',
                  lineHeight: 1.5,
                  color: '#cbd5e1',
                }}
              >
                {result.optimizationVerdict}
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">{t.lmpControlsTitle}</div>
              <div className="panel-subtitle">LIVE DC-OPF RE-SOLVE</div>
            </div>
            <div className="panel-body control-stack">
              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">BUS2 SOLAR PV INJECTION</span>
                  <span className="slider-val text-amber">{request.solarInjectionMw.toFixed(0)} MW</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={440}
                  step={10}
                  value={request.solarInjectionMw}
                  onChange={(e) => onChangeRequest({ solarInjectionMw: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">L2 SOLAR FEEDER THERMAL LIMIT</span>
                  <span className="slider-val text-crimson">{request.solarFeederLimitMw.toFixed(0)} MW</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={360}
                  step={10}
                  value={request.solarFeederLimitMw}
                  onChange={(e) => onChangeRequest({ solarFeederLimitMw: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">MEGAPACK BESS SITING CAPACITY</span>
                  <span className="slider-val text-cyan">{request.bessDispatchMw.toFixed(0)} MW</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={280}
                  step={10}
                  value={request.bessDispatchMw}
                  onChange={(e) => onChangeRequest({ bessDispatchMw: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">BUS5 AI DATA CENTER LOAD</span>
                  <span className="slider-val">{request.aiDataCenterLoadMw.toFixed(0)} MW</span>
                </div>
                <input
                  type="range"
                  min={120}
                  max={460}
                  step={10}
                  value={request.aiDataCenterLoadMw}
                  onChange={(e) => onChangeRequest({ aiDataCenterLoadMw: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">L5 AI FEEDER THERMAL LIMIT</span>
                  <span className="slider-val">{request.aiFeederLimitMw.toFixed(0)} MW</span>
                </div>
                <input
                  type="range"
                  min={240}
                  max={560}
                  step={10}
                  value={request.aiFeederLimitMw}
                  onChange={(e) => onChangeRequest({ aiFeederLimitMw: Number(e.target.value) })}
                />
              </div>

              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">GAS PEAKER MARGINAL COST</span>
                  <span className="slider-val">${request.gasPeakerMarginalCostUsd.toFixed(0)} / MWh</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={180}
                  step={2}
                  value={request.gasPeakerMarginalCostUsd}
                  onChange={(e) => onChangeRequest({ gasPeakerMarginalCostUsd: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
