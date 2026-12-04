import React, { useState } from 'react';
import type { Dispatch24hRequest, Dispatch24hResult } from '../engines/gridEngine';
import { TRANSLATIONS, type Locale } from '../i18n/translations';

interface DuckCurveChartProps {
  request: Dispatch24hRequest;
  result: Dispatch24hResult;
  locale: Locale;
  onChangeRequest: (next: Partial<Dispatch24hRequest>) => void;
}

export const DuckCurveChart: React.FC<DuckCurveChartProps> = ({
  request,
  result,
  locale,
  onChangeRequest,
}) => {
  const t = TRANSLATIONS[locale];
  const [selectedHour, setSelectedHour] = useState<number>(18);
  const hours = result.schedule;
  const activeHour = hours[selectedHour] ?? hours[18];

  const width = 920;
  const height = 310;
  const padL = 56;
  const padR = 58;
  const padT = 22;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxMw = Math.max(
    750,
    ...hours.map((h) => Math.max(h.grossLoadMw, h.netLoadBeforeBessMw, h.netLoadAfterBessMw))
  );
  const minMw = Math.min(0, ...hours.map((h) => Math.min(h.netLoadBeforeBessMw, h.netLoadAfterBessMw, h.bessPowerMw)));
  const maxLmp = Math.max(220, ...hours.map((h) => h.lmpUsdPerMwh));

  const xOf = (h: number) => padL + (h / 23) * plotW;
  const yMw = (mw: number) => padT + ((maxMw - mw) / Math.max(100, maxMw - minMw)) * plotH;
  const yLmp = (p: number) => padT + ((maxLmp - p) / maxLmp) * plotH;
  const yZero = yMw(0);

  const lineOf = (fn: (h: (typeof hours)[0]) => number) =>
    hours.map((h, i) => `${i === 0 ? 'M' : 'L'}${xOf(h.hour).toFixed(1)},${yMw(fn(h)).toFixed(1)}`).join(' ');

  const lmpLine = hours
    .map((h, i) => `${i === 0 ? 'M' : 'L'}${xOf(h.hour).toFixed(1)},${yLmp(h.lmpUsdPerMwh).toFixed(1)}`)
    .join(' ');

  const solarArea = `${lineOf((h) => h.solarMw)} L${xOf(23).toFixed(1)},${yZero.toFixed(1)} L${xOf(0).toFixed(1)},${yZero.toFixed(1)} Z`;

  // Secondary SoC Strip
  const socH = 92;
  const ySoc = (pct: number) => 14 + ((100 - pct) / 100) * (socH - 28);
  const socPath = hours
    .map((h, i) => `${i === 0 ? 'M' : 'L'}${xOf(h.hour).toFixed(1)},${ySoc(h.bessSocPct).toFixed(1)}`)
    .join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Financial & Carbon KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">{t.duckProfitLabel}</span>
          <span className="kpi-value text-emerald">${result.totalDailyProfitUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
          <span className="kpi-sub">REV ${result.totalDischargeRevenueUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })} / CHG ${result.totalChargeCostUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">{t.duckPeakShavingLabel}</span>
          <span className="kpi-value text-cyan">-{result.peakShavingMw.toFixed(1)} MW</span>
          <span className="kpi-sub">{result.peakNetLoadBeforeBessMw.toFixed(0)} MW -&gt; {result.peakNetLoadAfterBessMw.toFixed(0)} MW</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">{t.duckCo2Label}</span>
          <span className="kpi-value text-amber">{result.co2AvoidedTonnes.toFixed(1)} tCO2</span>
          <span className="kpi-sub">{result.gasPeakerDisplacedMwh.toFixed(0)} MWh OCGT DISPLACED</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">{t.duckSocBandLabel}</span>
          <span className="kpi-value">{result.minSocReachedPct.toFixed(0)}% - {result.maxSocReachedPct.toFixed(0)}%</span>
          <span className="kpi-sub">CYCLIC END SOC: {result.finalSocPct.toFixed(0)}% (INIT {request.initialSocPct.toFixed(0)}%)</span>
        </div>
      </div>

      <div className="workbench-grid">
        {/* Left: Duck Curve + SoC SVG Charts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">{t.duckChartTitle}</div>
                <div className="panel-subtitle">{t.duckChartSubtitle}</div>
              </div>
              <div className="mono" style={{ fontSize: '11px', color: '#a6bacd' }}>
                HR <span className="text-amber">{activeHour.label}</span> | LMP <span className="text-amber">${activeHour.lmpUsdPerMwh.toFixed(0)}/MWh</span> | BESS <span className="text-cyan">{activeHour.bessPowerMw >= 0 ? '+' : ''}{activeHour.bessPowerMw.toFixed(1)} MW</span>
              </div>
            </div>
            <div className="panel-body" style={{ padding: '10px 12px' }}>
              <svg
                viewBox={`0 0 ${width} ${height}`}
                style={{ width: '100%', height: 'auto', display: 'block', background: '#080d11', border: '1px solid #1f2e3d' }}
              >
                {/* Horizontal MW Grid */}
                {[0, 200, 400, 600, 800].filter((v) => v <= maxMw).map((mw) => (
                  <g key={mw}>
                    <line x1={padL} y1={yMw(mw)} x2={padL + plotW} y2={yMw(mw)} stroke="#16222e" strokeWidth="1" />
                    <text x={padL - 8} y={yMw(mw) + 3} textAnchor="end" fill="#738ca3" fontFamily="JetBrains Mono" fontSize="9.5">
                      {mw}
                    </text>
                  </g>
                ))}

                {/* Right Axis LMP ticks */}
                {[0, 75, 150, 225].filter((v) => v <= maxLmp).map((p) => (
                  <text key={p} x={width - 8} y={yLmp(p) + 3} textAnchor="end" fill="#f59e0b" fontFamily="JetBrains Mono" fontSize="9.5">
                    ${p}
                  </text>
                ))}

                {/* Solar PV Belly Fill */}
                <path d={solarArea} fill="rgba(245, 158, 11, 0.13)" />

                {/* BESS Charge (-) / Discharge (+) Bars */}
                {hours.map((h) => {
                  const cx = xOf(h.hour);
                  const barW = 14;
                  const topY = h.bessPowerMw >= 0 ? yMw(h.bessPowerMw) : yZero;
                  const botY = h.bessPowerMw >= 0 ? yZero : yMw(h.bessPowerMw);
                  const barH = Math.max(1, Math.abs(botY - topY));
                  const isSel = h.hour === selectedHour;
                  return (
                    <g
                      key={h.hour}
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setSelectedHour(h.hour)}
                      onClick={() => setSelectedHour(h.hour)}
                    >
                      <rect
                        x={cx - 16}
                        y={padT}
                        width={32}
                        height={plotH}
                        fill={isSel ? 'rgba(255,255,255,0.04)' : 'transparent'}
                      />
                      <rect
                        x={cx - barW / 2}
                        y={topY}
                        width={barW}
                        height={barH}
                        fill={h.bessPowerMw >= 0 ? 'rgba(6, 182, 212, 0.65)' : 'rgba(16, 185, 129, 0.55)'}
                        stroke={isSel ? '#e6eef5' : 'none'}
                        strokeWidth="1"
                      />
                      {h.hour % 2 === 0 && (
                        <text x={cx} y={height - 10} textAnchor="middle" fill="#647c92" fontFamily="JetBrains Mono" fontSize="9.5">
                          {h.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Gross Load Curve */}
                <path d={lineOf((h) => h.grossLoadMw)} fill="none" stroke="#64748b" strokeWidth="1.4" strokeDasharray="3 3" />

                {/* Duck Curve: Net Load BEFORE BESS */}
                <path d={lineOf((h) => h.netLoadBeforeBessMw)} fill="none" stroke="#ef4444" strokeWidth="2.0" strokeDasharray="5 3" />

                {/* Shaved Duck Curve: Net Load AFTER BESS */}
                <path d={lineOf((h) => h.netLoadAfterBessMw)} fill="none" stroke="#10b981" strokeWidth="2.6" />

                {/* LMP Price Curve */}
                <path d={lmpLine} fill="none" stroke="#f59e0b" strokeWidth="1.8" />

                {/* Active Hour Marker */}
                <line
                  x1={xOf(activeHour.hour)}
                  y1={padT}
                  x2={xOf(activeHour.hour)}
                  y2={padT + plotH}
                  stroke="#e6eef5"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                  opacity="0.55"
                />
              </svg>

              {/* Legend */}
              <div className="mono" style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginTop: '8px', fontSize: '10px', color: '#8ea3b8' }}>
                <span><span className="text-emerald">━━</span> NET LOAD AFTER BESS (MW)</span>
                <span><span className="text-crimson">┅┅</span> NET LOAD BEFORE BESS (DUCK CURVE)</span>
                <span><span className="text-amber">━━</span> LMP ($/MWH)</span>
                <span><span className="text-cyan">■</span> BESS DISCHARGE (+MW)</span>
                <span><span className="text-emerald">■</span> BESS CHARGE (-MW)</span>
              </div>
            </div>
          </div>

          {/* Secondary SoC Trajectory Chart */}
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">{t.duckSocChartTitle}</div>
              <div className="panel-subtitle">{t.duckSocChartSubtitle}</div>
            </div>
            <div className="panel-body" style={{ padding: '8px 12px' }}>
              <svg viewBox={`0 0 ${width} ${socH}`} style={{ width: '100%', height: 'auto', display: 'block', background: '#080d11', border: '1px solid #1f2e3d' }}>
                <line x1={padL} y1={ySoc(95)} x2={padL + plotW} y2={ySoc(95)} stroke="#ef4444" strokeDasharray="4 4" strokeWidth="1" />
                <line x1={padL} y1={ySoc(10)} x2={padL + plotW} y2={ySoc(10)} stroke="#ef4444" strokeDasharray="4 4" strokeWidth="1" />
                <line x1={padL} y1={ySoc(50)} x2={padL + plotW} y2={ySoc(50)} stroke="#1e2d3b" strokeWidth="1" />
                <text x={padL - 8} y={ySoc(95) + 4} textAnchor="end" fill="#f87171" fontFamily="JetBrains Mono" fontSize="10">95%</text>
                <text x={padL - 8} y={ySoc(50) + 4} textAnchor="end" fill="#94a3b8" fontFamily="JetBrains Mono" fontSize="10">50%</text>
                <text x={padL - 8} y={ySoc(10) + 4} textAnchor="end" fill="#f87171" fontFamily="JetBrains Mono" fontSize="10">10%</text>
                <path d={socPath} fill="none" stroke="#06b6d4" strokeWidth="2.2" />
                <circle cx={xOf(activeHour.hour)} cy={ySoc(activeHour.bessSocPct)} r="4" fill="#06b6d4" stroke="#080d11" strokeWidth="1.5" />
                <text x={width - 8} y={ySoc(activeHour.bessSocPct) + 4} textAnchor="end" fill="#67e8f9" fontFamily="JetBrains Mono" fontSize="10.5">
                  {activeHour.bessSocPct.toFixed(0)}%
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* Right: Parameters + Selected Hour Inspector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">{t.duckParamsTitle}</div>
              <div className="panel-subtitle">{t.duckParamsSubtitle}</div>
            </div>
            <div className="panel-body control-stack">
              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">UTILITY SOLAR PV PEAK</span>
                  <span className="slider-val">{request.solarPeakMw} MW</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={500}
                  step={10}
                  value={request.solarPeakMw}
                  onChange={(e) => onChangeRequest({ solarPeakMw: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">AI DATA CENTER BASELOAD</span>
                  <span className="slider-val">{request.aiDataCenterMw} MW</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={360}
                  step={10}
                  value={request.aiDataCenterMw}
                  onChange={(e) => onChangeRequest({ aiDataCenterMw: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">MEGAPACK BESS INVERTER</span>
                  <span className="slider-val">{request.bessPowerMw} MW</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={400}
                  step={10}
                  value={request.bessPowerMw}
                  onChange={(e) => onChangeRequest({ bessPowerMw: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">BESS ENERGY CAPACITY</span>
                  <span className="slider-val">{request.bessCapacityMwh} MWh</span>
                </div>
                <input
                  type="range"
                  min={200}
                  max={1200}
                  step={50}
                  value={request.bessCapacityMwh}
                  onChange={(e) => onChangeRequest({ bessCapacityMwh: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-meta">
                  <span className="slider-label">INITIAL CYCLIC SOC</span>
                  <span className="slider-val">{request.initialSocPct}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={85}
                  step={5}
                  value={request.initialSocPct}
                  onChange={(e) => onChangeRequest({ initialSocPct: Number(e.target.value) })}
                />
              </div>
            </div>
          </div>

          {/* Selected Hour Inspector Table */}
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">{t.duckHourTitle} {activeHour.label}</div>
              <span className={`tag ${activeHour.bessPowerMw > 0 ? 'tag-cyan' : activeHour.bessPowerMw < 0 ? 'tag-ok' : 'tag-warn'}`}>
                {activeHour.bessPowerMw > 0 ? 'DISCHARGING' : activeHour.bessPowerMw < 0 ? 'CHARGING' : 'IDLE'}
              </span>
            </div>
            <div className="panel-body" style={{ padding: 0 }}>
              <div className="table-scroll-wrap">
                <table className="scada-table">
                  <tbody>
                    <tr><td>GROSS LOAD (METRO + AI)</td><td style={{ textAlign: 'right' }}>{activeHour.grossLoadMw.toFixed(1)} MW</td></tr>
                    <tr><td>SOLAR PV / OFFSHORE WIND</td><td style={{ textAlign: 'right' }}>{activeHour.solarMw.toFixed(1)} / {activeHour.windMw.toFixed(1)} MW</td></tr>
                    <tr><td>NET LOAD BEFORE BESS</td><td style={{ textAlign: 'right' }}>{activeHour.netLoadBeforeBessMw.toFixed(1)} MW</td></tr>
                    <tr><td>NET LOAD AFTER BESS</td><td style={{ textAlign: 'right' }} className="text-emerald">{activeHour.netLoadAfterBessMw.toFixed(1)} MW</td></tr>
                    <tr><td>LOCATIONAL MARGINAL PRICE</td><td style={{ textAlign: 'right' }} className="text-amber">${activeHour.lmpUsdPerMwh.toFixed(2)} / MWh</td></tr>
                    <tr><td>BESS SCHEDULED DISPATCH</td><td style={{ textAlign: 'right' }} className="text-cyan">{activeHour.bessPowerMw >= 0 ? '+' : ''}{activeHour.bessPowerMw.toFixed(1)} MW</td></tr>
                    <tr><td>END-OF-HOUR BESS SOC</td><td style={{ textAlign: 'right' }}>{activeHour.bessSocPct.toFixed(1)}%</td></tr>
                    <tr><td>GAS PEAKER RESIDUAL</td><td style={{ textAlign: 'right' }}>{activeHour.gasPeakerMw.toFixed(1)} MW</td></tr>
                    <tr><td>HOURLY CASHFLOW</td><td style={{ textAlign: 'right' }} className={activeHour.hourlyRevenueUsd >= 0 ? 'text-emerald' : 'text-amber'}>${activeHour.hourlyRevenueUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td></tr>
                    <tr><td>CO2 AVOIDED (OCGT)</td><td style={{ textAlign: 'right' }}>{activeHour.co2AvoidedTonnes.toFixed(2)} tCO2</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
