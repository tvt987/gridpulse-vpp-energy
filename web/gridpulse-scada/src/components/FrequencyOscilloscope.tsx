import React, { useMemo, useState } from 'react';
import { GRID_CONSTANTS, type SwingSimulationResult } from '../engines/gridEngine';
import { TRANSLATIONS, type Locale } from '../i18n/translations';

interface FrequencyOscilloscopeProps {
  simulation: SwingSimulationResult;
  comparisonWithoutBess?: SwingSimulationResult | null;
  locale: Locale;
}

export const FrequencyOscilloscope: React.FC<FrequencyOscilloscopeProps> = ({
  simulation,
  comparisonWithoutBess,
  locale,
}) => {
  const t = TRANSLATIONS[locale];
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const height = 258;
  const padL = 56;
  const padR = 58;
  const padT = 22;
  const padB = 32;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const { minF, maxF, maxT, freqPath, ghostPath, bessPath } = useMemo(() => {
    const series = simulation.series;
    const allF = series.map((p) => p.frequencyHz);
    if (comparisonWithoutBess) {
      for (const p of comparisonWithoutBess.series) allF.push(p.frequencyHz);
    }
    const rawMin = Math.min(48.8, ...allF);
    const rawMax = Math.max(51.0, ...allF);
    const minFreq = Math.floor((rawMin - 0.1) * 10) / 10;
    const maxFreq = Math.ceil((rawMax + 0.1) * 10) / 10;
    const duration = series[series.length - 1]?.timeSec || 20;

    const xOf = (t: number) => padL + (t / duration) * plotW;
    const yOf = (f: number) => padT + ((maxFreq - f) / Math.max(0.2, maxFreq - minFreq)) * plotH;
    const yBess = (mw: number) => padT + plotH * 0.5 - (mw / 340) * (plotH * 0.44);

    const buildLine = (pts: { timeSec: number; frequencyHz: number }[]) =>
      pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.timeSec).toFixed(1)},${yOf(p.frequencyHz).toFixed(1)}`).join(' ');

    const bessLine = series
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.timeSec).toFixed(1)},${yBess(p.bessOutputMw).toFixed(1)}`)
      .join(' ');

    return {
      minF: minFreq,
      maxF: maxFreq,
      maxT: duration,
      freqPath: buildLine(series),
      ghostPath: comparisonWithoutBess ? buildLine(comparisonWithoutBess.series) : '',
      bessPath: bessLine,
    };
  }, [simulation, comparisonWithoutBess, plotH, plotW]);

  const yOf = (f: number) => padT + ((maxF - f) / Math.max(0.2, maxF - minF)) * plotH;
  const xOf = (t: number) => padL + (t / maxT) * plotW;

  const yNom = yOf(GRID_CONSTANTS.NOMINAL_FREQUENCY_HZ);
  const yUfls = yOf(GRID_CONSTANTS.UFLS_TRIP_HZ);
  const yOver = yOf(GRID_CONSTANTS.OVER_FREQ_TRIP_HZ);

  const traceColor = simulation.uflsTriggered || simulation.overFreqTriggered
    ? '#ef4444'
    : simulation.status === 'STABILIZED_FCR'
      ? '#10b981'
      : '#f59e0b';

  const activePoint =
    hoverIdx !== null && simulation.series[hoverIdx]
      ? simulation.series[hoverIdx]
      : simulation.series[Math.min(simulation.series.length - 1, 32)];

  const yTicks = [50.8, 50.4, 50.0, 49.6, 49.2, 48.8].filter((v) => v >= minF && v <= maxF);

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-title">{t.oscTitle}</div>
          <div className="panel-subtitle">{t.oscSubtitle}</div>
        </div>
        {activePoint && (
          <div className="mono" style={{ fontSize: '11px', color: '#a6bacd' }}>
            t={activePoint.timeSec.toFixed(1)}s | f=<span style={{ color: traceColor, fontWeight: 700 }}>{activePoint.frequencyHz.toFixed(3)} Hz</span> | BESS=<span className="text-cyan">{activePoint.bessOutputMw >= 0 ? '+' : ''}{activePoint.bessOutputMw.toFixed(1)} MW</span> | RoCoF={activePoint.rocofHzPerSec.toFixed(3)} Hz/s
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
            const tRatio = Math.min(1, Math.max(0, (relX - padL) / plotW));
            const idx = Math.round(tRatio * (simulation.series.length - 1));
            setHoverIdx(idx);
          }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Danger bands: Over-Frequency > 50.80 Hz and UFLS < 49.20 Hz */}
          <rect
            x={padL}
            y={padT}
            width={plotW}
            height={Math.max(0, yOver - padT)}
            fill="rgba(239, 68, 68, 0.14)"
          />
          <rect
            x={padL}
            y={yUfls}
            width={plotW}
            height={Math.max(0, padT + plotH - yUfls)}
            fill="rgba(239, 68, 68, 0.14)"
          />

          {/* Horizontal frequency gridlines */}
          {yTicks.map((tick) => {
            const y = yOf(tick);
            const isNom = Math.abs(tick - 50.0) < 0.01;
            const isTrip = Math.abs(tick - 49.2) < 0.01 || Math.abs(tick - 50.8) < 0.01;
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + plotW}
                  y2={y}
                  stroke={isTrip ? '#ef4444' : isNom ? '#3b556e' : '#16222e'}
                  strokeWidth={isNom || isTrip ? 1.1 : 0.8}
                  strokeDasharray={isTrip ? '5 4' : isNom ? '3 3' : undefined}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill={isTrip ? '#f87171' : '#94a3b8'}
                  fontFamily="JetBrains Mono"
                  fontSize="10.5"
                >
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Vertical time gridlines */}
          {[0, 2, 5, 10, 15, 20].map((sec) => {
            const x = xOf(sec);
            return (
              <g key={sec}>
                <line x1={x} y1={padT} x2={x} y2={padT + plotH} stroke="#14202b" strokeWidth="1" />
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontFamily="JetBrains Mono"
                  fontSize="10.5"
                >
                  {sec}s
                </text>
              </g>
            );
          })}

          {/* Threshold Annotations with non-colliding dark pill backdrops */}
          <g>
            <rect x={padL + 10} y={Math.max(padT + 2, yOver - 16)} width="166" height="14" rx="2" fill="rgba(8, 13, 17, 0.88)" />
            <text x={padL + 15} y={Math.max(padT + 12, yOver - 6)} fill="#f87171" fontFamily="JetBrains Mono" fontSize="9.5" fontWeight="600">
              {t.oscOverFreqLabel}
            </text>
          </g>
          <g>
            <rect x={padL + plotW - 190} y={yUfls + 4} width="182" height="14" rx="2" fill="rgba(8, 13, 17, 0.88)" />
            <text x={padL + plotW - 12} y={yUfls + 14} textAnchor="end" fill="#f87171" fontFamily="JetBrains Mono" fontSize="9.5" fontWeight="600">
              {t.oscUflsLabel}
            </text>
          </g>
          <g>
            <rect x={padL + plotW - 128} y={yNom - 16} width="120" height="14" rx="2" fill="rgba(8, 13, 17, 0.85)" />
            <text x={padL + plotW - 12} y={yNom - 6} textAnchor="end" fill="#94a3b8" fontFamily="JetBrains Mono" fontSize="9.5">
              {t.oscNominalLabel}
            </text>
          </g>

          {/* Right Axis Label: BESS MW */}
          <text x={width - 6} y={padT + 11} textAnchor="end" fill="#22d3ee" fontFamily="JetBrains Mono" fontSize="10">
            +300MW
          </text>
          <text x={width - 6} y={padT + plotH / 2 + 4} textAnchor="end" fill="#22d3ee" fontFamily="JetBrains Mono" fontSize="10">
            0 MW
          </text>
          <text x={width - 6} y={padT + plotH - 3} textAnchor="end" fill="#22d3ee" fontFamily="JetBrains Mono" fontSize="10">
            -300MW
          </text>

          {/* Ghost baseline curve (Without BESS) when comparing */}
          {ghostPath && (
            <path
              d={ghostPath}
              fill="none"
              stroke="#ef4444"
              strokeWidth="1.4"
              strokeDasharray="4 4"
              opacity="0.55"
            />
          )}

          {/* BESS Power Dispatch Curve */}
          <path d={bessPath} fill="none" stroke="#06b6d4" strokeWidth="1.6" opacity="0.85" />

          {/* Main Grid Frequency Trace */}
          <path d={freqPath} fill="none" stroke={traceColor} strokeWidth="2.4" />

          {/* Hover Scrubber */}
          {activePoint && (
            <g>
              <line
                x1={xOf(activePoint.timeSec)}
                y1={padT}
                x2={xOf(activePoint.timeSec)}
                y2={padT + plotH}
                stroke="#f59e0b"
                strokeWidth="1"
                strokeDasharray="2 2"
                opacity="0.8"
              />
              <circle
                cx={xOf(activePoint.timeSec)}
                cy={yOf(activePoint.frequencyHz)}
                r="4"
                fill={traceColor}
                stroke="#080d11"
                strokeWidth="1.5"
              />
            </g>
          )}
        </svg>

        <div className="mono" style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginTop: '8px', fontSize: '10px', color: '#a6bacd' }}>
          <span><span style={{ color: traceColor }}>━━</span> {t.oscLegendFreq}</span>
          <span><span style={{ color: '#06b6d4' }}>━━</span> {t.oscLegendBess}</span>
          {ghostPath && <span><span style={{ color: '#ef4444' }}>┅┅</span> {t.oscLegendGhost}</span>}
        </div>
      </div>
    </div>
  );
};
