import React, { useMemo } from 'react';
import {
  optimizeDispatch24h,
  simulateV2gAndBlackStart,
  type BessThermalResult,
  type Dispatch24hRequest,
  type MeritOrderDispatchResult,
  type SwingSimulationRequest,
  type SwingSimulationResult,
  type TransmissionLineState,
  type V2gBlackStartRequest,
} from '../engines/gridEngine';
import type { NodalLmpRequest } from '../engines/nodalLmpEngine';
import { TRANSLATIONS, type Locale } from '../i18n/translations';
import { FrequencyOscilloscope } from './FrequencyOscilloscope';
import { DuckCurveChart } from './DuckCurveChart';
import { V2gBlackStartTab } from './V2gBlackStartTab';
import { NodalLmpTab } from './NodalLmpTab';
import { TelemetryExportTab } from './TelemetryExportTab';

export type DeepLabModule = 'SWING_OPF' | 'DUCK_CURVE' | 'V2G_BLACKSTART' | 'NODAL_LMP' | 'TELEMETRY';

export interface WorkbenchDeepProps {
  activeLab: DeepLabModule;
  onSelectLab: (lab: DeepLabModule) => void;
  locale: Locale;
  swingReq: SwingSimulationRequest;
  simulation: SwingSimulationResult;
  unprotectedBaseline: SwingSimulationResult | null;
  activeLines: TransmissionLineState[];
  trippedLineId: string | null;
  bessThermal: BessThermalResult;
  meritOrder: MeritOrderDispatchResult;
  dispatchReq: Dispatch24hRequest;
  onChangeDispatchReq: (partial: Partial<Dispatch24hRequest>) => void;
  v2gReq: V2gBlackStartRequest;
  onChangeV2gReq: (partial: Partial<V2gBlackStartRequest>) => void;
  onApplyFullV2gReq: (next: V2gBlackStartRequest) => void;
  nodalReq: NodalLmpRequest;
  onChangeNodalReq: (partial: Partial<NodalLmpRequest>) => void;
}

/**
 * Single unified below-the-fold chunk (`workbench-deep`, Rule 5) housing all
 * 5 coupled SCADA engineering laboratories while the 3D VPP campus hero stays
 * permanently mounted above!
 */
export const WorkbenchDeep: React.FC<WorkbenchDeepProps> = ({
  activeLab,
  onSelectLab,
  locale,
  swingReq,
  simulation,
  unprotectedBaseline,
  activeLines,
  trippedLineId,
  bessThermal,
  meritOrder,
  dispatchReq,
  onChangeDispatchReq,
  v2gReq,
  onChangeV2gReq,
  onApplyFullV2gReq,
  nodalReq,
  onChangeNodalReq,
}) => {
  const t = TRANSLATIONS[locale];

  const dispatchResult = useMemo(() => {
    if (activeLab !== 'DUCK_CURVE' && activeLab !== 'TELEMETRY') return null;
    return optimizeDispatch24h(dispatchReq);
  }, [activeLab, dispatchReq]);

  const v2gResult = useMemo(() => {
    if (activeLab !== 'V2G_BLACKSTART') return null;
    return simulateV2gAndBlackStart(v2gReq);
  }, [activeLab, v2gReq]);

  const labs: ReadonlyArray<{ readonly id: DeepLabModule; readonly labelEn: string; readonly labelVi: string }> = [
    { id: 'SWING_OPF', labelEn: '01 // 50Hz Swing, Merit-Order & Thermal', labelVi: '01 // Dao Dong 50Hz & Nhiet BESS' },
    { id: 'DUCK_CURVE', labelEn: '02 // 24h Duck-Curve Bellman DP', labelVi: '02 // Duong Cong Vit Bellman DP' },
    { id: 'V2G_BLACKSTART', labelEn: '03 // GFM Black-Start & 50k EV V2G', labelVi: '03 // Khoi Dong Den & 50k EV V2G' },
    { id: 'NODAL_LMP', labelEn: '04 // 5-Bus Nodal LMP DC-OPF', labelVi: '04 // Gia Nut LMP 5-Bus DC-OPF' },
    { id: 'TELEMETRY', labelEn: '05 // IEEE 1547 / IEC 61850 SCL Export', labelVi: '05 // Xuat IEEE 1547 / SCL XML' },
  ];

  return (
    <section className="deep-workbench-section" id="deep-workbench" aria-label="SCADA Deep Engineering Workbench">
      <div className="deep-lab-nav" role="tablist" aria-label="Engineering Workbench Labs">
        {labs.map((lab) => (
          <button
            key={lab.id}
            type="button"
            role="tab"
            aria-selected={activeLab === lab.id}
            className={`deep-lab-btn ${activeLab === lab.id ? 'active' : ''}`}
            onClick={() => onSelectLab(lab.id)}
          >
            {locale === 'VI' ? lab.labelVi : lab.labelEn}
          </button>
        ))}
      </div>

      {activeLab === 'SWING_OPF' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <FrequencyOscilloscope
            simulation={simulation}
            comparisonWithoutBess={unprotectedBaseline}
            locale={locale}
          />

          <div className="workbench-grid">
            {/* 6-Corridor N-1 Transmission Thermal Table */}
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
                          ? '#64748b'
                          : l.isOverloaded
                            ? '#ef4444'
                            : l.loadingPct >= 82
                              ? '#f59e0b'
                              : '#10b981';
                        return (
                          <tr key={l.lineId}>
                            <td className="text-amber">{l.lineId}</td>
                            <td>{l.name}</td>
                            <td>
                              {l.postFaultFlowMw.toFixed(0)} / {l.capacityMw.toFixed(0)} MW
                            </td>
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

            {/* Merit-Order Economic Dispatch + BESS C-Rate Thermal Envelope */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
              <div className="panel">
                <div className="panel-header">
                  <div className="panel-title">
                    {locale === 'VI' ? 'XEP HANG PHAT DIEN MERIT-ORDER & LCOE' : 'MERIT-ORDER DISPATCH STACK & LCOE'}
                  </div>
                  <span className="tag tag-ok">LCOE ${meritOrder.blendedLcoeUsdPerMwh.toFixed(2)}/MWh</span>
                </div>
                <div className="panel-body" style={{ padding: 0 }}>
                  <div className="table-scroll-wrap">
                    <table className="scada-table">
                      <thead>
                        <tr>
                          <th>UNIT</th>
                          <th>DISPATCH</th>
                          <th>MC ($/MWh)</th>
                          <th>UTIL</th>
                        </tr>
                      </thead>
                      <tbody>
                        {meritOrder.stack.map((u) => (
                          <tr key={u.unitId}>
                            <td className="text-cyan">{u.unitId}</td>
                            <td>
                              {u.dispatchedMw.toFixed(0)} / {u.availableMw.toFixed(0)} MW
                            </td>
                            <td className="text-amber">${u.marginalCostUsdPerMwh.toFixed(0)}</td>
                            <td>{u.utilizationPct.toFixed(0)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <div className="panel-title">
                    {locale === 'VI' ? 'MO HINH NHIET BESS & C-RATE' : 'BESS C-RATE LIQUID-COOLED THERMAL ENVELOPE'}
                  </div>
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
                <div className="panel-body" style={{ padding: 0 }}>
                  <div className="table-scroll-wrap">
                    <table className="scada-table">
                      <tbody>
                        <tr>
                          <td>C-RATE / OHMIC LOSS</td>
                          <td style={{ textAlign: 'right' }}>
                            {bessThermal.cRate.toFixed(3)} C · {bessThermal.powerLossMw.toFixed(2)} MW
                          </td>
                        </tr>
                        <tr>
                          <td>HEAT GEN / CHILLER REJECTION</td>
                          <td style={{ textAlign: 'right' }}>
                            {bessThermal.heatGenerationKw.toFixed(0)} / {bessThermal.effectiveCoolingKw.toFixed(0)} kW
                          </td>
                        </tr>
                        <tr>
                          <td>PEAK LFP CELL TEMP / COOLANT dT</td>
                          <td style={{ textAlign: 'right' }} className={bessThermal.peakCellTempC > 42 ? 'text-amber' : 'text-emerald'}>
                            {bessThermal.peakCellTempC.toFixed(2)} C · +{bessThermal.coolantDeltaTC.toFixed(2)} C
                          </td>
                        </tr>
                        <tr>
                          <td>DERATE FACTOR / ARRHENIUS WEAR</td>
                          <td style={{ textAlign: 'right' }}>
                            {(bessThermal.derateFactor * 100).toFixed(0)}% · {bessThermal.arrheniusWearMultiplier.toFixed(2)}x
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeLab === 'DUCK_CURVE' && dispatchResult && (
        <DuckCurveChart
          request={dispatchReq}
          result={dispatchResult}
          locale={locale}
          onChangeRequest={onChangeDispatchReq}
        />
      )}

      {activeLab === 'V2G_BLACKSTART' && v2gResult && (
        <V2gBlackStartTab
          request={v2gReq}
          result={v2gResult}
          locale={locale}
          onChangeRequest={onChangeV2gReq}
          onApplyFullRequest={onApplyFullV2gReq}
        />
      )}

      {activeLab === 'NODAL_LMP' && (
        <NodalLmpTab
          request={nodalReq}
          locale={locale}
          onChangeRequest={onChangeNodalReq}
        />
      )}

      {activeLab === 'TELEMETRY' && dispatchResult && (
        <TelemetryExportTab
          swingRequest={swingReq}
          simulation={simulation}
          lines={activeLines}
          dispatchResult={dispatchResult}
          locale={locale}
        />
      )}
    </section>
  );
};
