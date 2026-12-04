import React, { useMemo, useState } from 'react';
import {
  GRID_CONSTANTS,
  buildIec61850Snapshot,
  buildOpenAdr3Payload,
  type Dispatch24hResult,
  type SwingSimulationRequest,
  type SwingSimulationResult,
  type TransmissionLineState,
} from '../engines/gridEngine';
import { TRANSLATIONS, type Locale } from '../i18n/translations';

interface TelemetryExportTabProps {
  swingRequest: SwingSimulationRequest;
  simulation: SwingSimulationResult;
  lines: TransmissionLineState[];
  dispatchResult: Dispatch24hResult;
  locale: Locale;
}

type ExportPayloadKind = 'SCADA_DISPATCH' | 'OPENADR_3' | 'IEC_61850';

export const TelemetryExportTab: React.FC<TelemetryExportTabProps> = ({
  swingRequest,
  simulation,
  lines,
  dispatchResult,
  locale,
}) => {
  const t = TRANSLATIONS[locale];
  const [selectedKind, setSelectedKind] = useState<ExportPayloadKind>('OPENADR_3');
  const [copiedMsg, setCopiedMsg] = useState<string>('');

  const iecSnapshot = useMemo(
    () => buildIec61850Snapshot(swingRequest, simulation, lines),
    [swingRequest, simulation, lines]
  );

  const openAdrPayload = useMemo(
    () => buildOpenAdr3Payload(swingRequest, simulation, dispatchResult),
    [swingRequest, simulation, dispatchResult]
  );

  const scadaDispatchExport = useMemo(
    () => ({
      schema: 'GRIDPULSE-SCADA-DISPATCH-V1',
      generatedAtUtc: new Date().toISOString(),
      summary: {
        totalDailyProfitUsd: dispatchResult.totalDailyProfitUsd,
        peakShavingMw: dispatchResult.peakShavingMw,
        co2AvoidedTonnes: dispatchResult.co2AvoidedTonnes,
        minSocReachedPct: dispatchResult.minSocReachedPct,
        maxSocReachedPct: dispatchResult.maxSocReachedPct,
      },
      hourlySchedule: dispatchResult.schedule,
    }),
    [dispatchResult]
  );

  const activeJson = useMemo(() => {
    const obj =
      selectedKind === 'SCADA_DISPATCH'
        ? scadaDispatchExport
        : selectedKind === 'OPENADR_3'
          ? openAdrPayload
          : iecSnapshot;
    return JSON.stringify(obj, null, 2);
  }, [selectedKind, scadaDispatchExport, openAdrPayload, iecSnapshot]);

  const filename =
    selectedKind === 'SCADA_DISPATCH'
      ? 'gridpulse-scada-dispatch-24h.json'
      : selectedKind === 'OPENADR_3'
        ? 'gridpulse-openadr3-event.json'
        : 'gridpulse-iec61850-snapshot.json';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeJson);
      setCopiedMsg('COPIED TO CLIPBOARD');
      setTimeout(() => setCopiedMsg(''), 2000);
    } catch {
      setCopiedMsg('CLIPBOARD UNAVAILABLE');
      setTimeout(() => setCopiedMsg(''), 2000);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const complianceChecks = [
    {
      clause: 'IEEE 1547-2018 §6.5.2 (UFLS Ride-Through)',
      requirement: `Frequency Nadir >= ${GRID_CONSTANTS.UFLS_TRIP_HZ.toFixed(2)} Hz`,
      measured: `${simulation.nadirFrequencyHz.toFixed(3)} Hz`,
      pass: !simulation.uflsTriggered,
    },
    {
      clause: 'IEEE 1547-2018 §6.5.2 (Over-Freq Ride-Through)',
      requirement: `Frequency Zenith <= ${GRID_CONSTANTS.OVER_FREQ_TRIP_HZ.toFixed(2)} Hz`,
      measured: `${simulation.zenithFrequencyHz.toFixed(3)} Hz`,
      pass: !simulation.overFreqTriggered,
    },
    {
      clause: 'IEEE 1547-2018 Cat-III RoCoF Withstand',
      requirement: `|df/dt| <= ${GRID_CONSTANTS.MAX_SAFE_ROCOF_HZ_PER_SEC.toFixed(2)} Hz/s`,
      measured: `${simulation.maxAbsRocofHzPerSec.toFixed(3)} Hz/s`,
      pass: simulation.maxAbsRocofHzPerSec <= GRID_CONSTANTS.MAX_SAFE_ROCOF_HZ_PER_SEC,
    },
    {
      clause: 'ENTSO-E / Grid-Forming VSG Activation',
      requirement: `BESS Synthetic Inertia Response < ${GRID_CONSTANTS.MAX_SYNTHETIC_INERTIA_RESPONSE_MS.toFixed(0)} ms`,
      measured: swingRequest.bessFcrEnabled ? `${simulation.bessResponseTimeMs.toFixed(1)} ms` : 'BYPASSED',
      pass: swingRequest.bessFcrEnabled && simulation.bessResponseTimeMs <= GRID_CONSTANTS.MAX_SYNTHETIC_INERTIA_RESPONSE_MS,
    },
    {
      clause: 'BMS Safe Operating Envelope',
      requirement: `SoC strictly within [${GRID_CONSTANTS.MIN_SOC_PCT}%, ${GRID_CONSTANTS.MAX_SOC_PCT}%]`,
      measured: `${simulation.minBessSocPct.toFixed(1)}% .. ${simulation.maxBessSocPct.toFixed(1)}%`,
      pass:
        simulation.minBessSocPct >= GRID_CONSTANTS.MIN_SOC_PCT &&
        simulation.maxBessSocPct <= GRID_CONSTANTS.MAX_SOC_PCT,
    },
  ];

  return (
    <div className="workbench-grid">
      {/* Left: IEEE 1547 Compliance + IEC 61850 Logical Nodes */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">{t.telComplianceTitle}</div>
              <div className="panel-subtitle">{t.telComplianceSubtitle}</div>
            </div>
            <span className={`tag ${simulation.ieee1547Compliant ? 'tag-ok' : 'tag-fail'}`}>
              {simulation.ieee1547Compliant ? 'COMPLIANT' : 'NON-COMPLIANT'}
            </span>
          </div>
          <div className="panel-body" style={{ padding: 0 }}>
            <div className="table-scroll-wrap">
              <table className="scada-table">
                <thead>
                  <tr>
                    <th>STANDARD CLAUSE</th>
                    <th>LIMIT</th>
                    <th>MEASURED</th>
                    <th>RESULT</th>
                  </tr>
                </thead>
                <tbody>
                  {complianceChecks.map((row) => (
                    <tr key={row.clause}>
                      <td>{row.clause}</td>
                      <td style={{ color: '#a6bacd' }}>{row.requirement}</td>
                      <td>{row.measured}</td>
                      <td>
                        <span className={`tag ${row.pass ? 'tag-ok' : 'tag-fail'}`}>
                          {row.pass ? 'PASS' : 'FAIL'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">{t.telIecTitle}</div>
            <div className="panel-subtitle">IED: GRIDPULSE_VPP_RTU_01</div>
          </div>
          <div className="panel-body" style={{ padding: 0 }}>
            <div className="table-scroll-wrap">
              <table className="scada-table">
                <thead>
                  <tr>
                    <th>NODE</th>
                    <th>DATA OBJECTS</th>
                    <th>STATE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="text-amber">MMXU1</td>
                    <td>Hz={iecSnapshot.logicalNodes.MMXU1.Hz_mag_f.toFixed(3)} · df/dt={iecSnapshot.logicalNodes.MMXU1.dfdt_mag_f.toFixed(3)} · H_eff={iecSnapshot.logicalNodes.MMXU1.Heff_sec.toFixed(2)}s</td>
                    <td><span className="tag tag-cyan">ONLINE</span></td>
                  </tr>
                  <tr>
                    <td className="text-cyan">DSTO1</td>
                    <td>SoC={iecSnapshot.logicalNodes.DSTO1.Soc_pct.toFixed(1)}% · PeakFCR={iecSnapshot.logicalNodes.DSTO1.PeakFcr_MW.toFixed(1)} MW · Mode={iecSnapshot.logicalNodes.DSTO1.FcrMode}</td>
                    <td><span className={`tag ${swingRequest.bessFcrEnabled ? 'tag-ok' : 'tag-warn'}`}>{swingRequest.bessFcrEnabled ? 'VSG' : 'IDLE'}</span></td>
                  </tr>
                  <tr>
                    <td className="text-crimson">PTUF1 (81U)</td>
                    <td>Trip={iecSnapshot.logicalNodes.PTUF1.StrVal_Hz.toFixed(2)} Hz · Shed={iecSnapshot.logicalNodes.PTUF1.Shed_MW.toFixed(0)} MW</td>
                    <td><span className={`tag ${simulation.uflsTriggered ? 'tag-fail' : 'tag-ok'}`}>{simulation.uflsTriggered ? 'TRIPPED' : 'ARMED'}</span></td>
                  </tr>
                  <tr>
                    <td className="text-crimson">PTOF1 (81O)</td>
                    <td>Trip={iecSnapshot.logicalNodes.PTOF1.StrVal_Hz.toFixed(2)} Hz · Curtailment Interlock</td>
                    <td><span className={`tag ${simulation.overFreqTriggered ? 'tag-fail' : 'tag-ok'}`}>{simulation.overFreqTriggered ? 'TRIPPED' : 'ARMED'}</span></td>
                  </tr>
                  <tr>
                    <td className="text-emerald">DRCC1</td>
                    <td>V2G Peak={iecSnapshot.logicalNodes.DRCC1.PeakV2g_MW.toFixed(1)} MW · Status={iecSnapshot.logicalNodes.DRCC1.GridStatus}</td>
                    <td><span className="tag tag-ok">SYNCED</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Right: 1-Click SCADA & OpenADR 3.0 JSON Export */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <div className="panel-title">{t.telExportTitle}</div>
            <div className="panel-subtitle">{t.telExportSubtitle}</div>
          </div>
          {copiedMsg && <span className="tag tag-ok">{copiedMsg}</span>}
        </div>
        <div className="panel-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            <button
              type="button"
              className={`cam-btn ${selectedKind === 'OPENADR_3' ? 'active' : ''}`}
              onClick={() => setSelectedKind('OPENADR_3')}
            >
              OPENADR 3.0 EVENT
            </button>
            <button
              type="button"
              className={`cam-btn ${selectedKind === 'SCADA_DISPATCH' ? 'active' : ''}`}
              onClick={() => setSelectedKind('SCADA_DISPATCH')}
            >
              24H SCADA SCHEDULE
            </button>
            <button
              type="button"
              className={`cam-btn ${selectedKind === 'IEC_61850' ? 'active' : ''}`}
              onClick={() => setSelectedKind('IEC_61850')}
            >
              IEC 61850 SNAPSHOT
            </button>
          </div>

          <div className="action-grid">
            <button type="button" className="scada-btn scada-btn-amber" onClick={handleCopy}>
              {t.btnCopyJson}
            </button>
            <button type="button" className="scada-btn" onClick={handleDownload}>
              {t.btnDownloadJson} ({filename.split('-').slice(1).join('-').toUpperCase()})
            </button>
          </div>

          <div className="json-viewer">{activeJson}</div>
        </div>
      </div>
    </div>
  );
};
