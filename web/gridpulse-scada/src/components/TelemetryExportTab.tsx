import React, { useMemo, useState } from 'react';
import {
  GRID_CONSTANTS,
  buildDispatchCsv,
  buildIec61850SclXml,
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

type ExportPayloadKind = 'IEC_61850_SCL' | 'OPENADR_3' | 'CSV_24H' | 'IEC_61850';

export const TelemetryExportTab: React.FC<TelemetryExportTabProps> = ({
  swingRequest,
  simulation,
  lines,
  dispatchResult,
  locale,
}) => {
  const t = TRANSLATIONS[locale];
  const [selectedKind, setSelectedKind] = useState<ExportPayloadKind>('IEC_61850_SCL');
  const [copiedMsg, setCopiedMsg] = useState<string>('');

  const iecSnapshot = useMemo(
    () => buildIec61850Snapshot(swingRequest, simulation, lines),
    [swingRequest, simulation, lines],
  );

  const openAdrPayload = useMemo(
    () => buildOpenAdr3Payload(swingRequest, simulation, dispatchResult),
    [swingRequest, simulation, dispatchResult],
  );

  const sclXml = useMemo(
    () => buildIec61850SclXml(swingRequest, simulation, lines),
    [swingRequest, simulation, lines],
  );

  const dispatchCsv = useMemo(() => buildDispatchCsv(dispatchResult), [dispatchResult]);

  const activeText = useMemo(() => {
    if (selectedKind === 'IEC_61850_SCL') return sclXml;
    if (selectedKind === 'CSV_24H') return dispatchCsv;
    if (selectedKind === 'OPENADR_3') return JSON.stringify(openAdrPayload, null, 2);
    return JSON.stringify(iecSnapshot, null, 2);
  }, [selectedKind, sclXml, dispatchCsv, openAdrPayload, iecSnapshot]);

  const filename =
    selectedKind === 'IEC_61850_SCL'
      ? 'gridpulse-iec61850-scl.xml'
      : selectedKind === 'CSV_24H'
        ? 'gridpulse-dispatch-24h.csv'
        : selectedKind === 'OPENADR_3'
          ? 'gridpulse-openadr3-event.json'
          : 'gridpulse-iec61850-snapshot.json';

  const mimeType =
    selectedKind === 'IEC_61850_SCL'
      ? 'application/xml'
      : selectedKind === 'CSV_24H'
        ? 'text/csv'
        : 'application/json';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeText);
      setCopiedMsg(t.copiedToast);
      setTimeout(() => setCopiedMsg(''), 2000);
    } catch {
      setCopiedMsg('CLIPBOARD UNAVAILABLE');
      setTimeout(() => setCopiedMsg(''), 2000);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeText], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const complianceChecks = [
    {
      clause: 'IEEE 1547-2018 Sec 6.5.2 (UFLS Ride-Through)',
      requirement: `Frequency Nadir >= ${GRID_CONSTANTS.UFLS_TRIP_HZ.toFixed(2)} Hz`,
      measured: `${simulation.nadirFrequencyHz.toFixed(3)} Hz`,
      pass: !simulation.uflsTriggered,
    },
    {
      clause: 'IEEE 1547-2018 Sec 6.5.2 (Over-Freq Ride-Through)',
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
      requirement: `BESS Synthetic Inertia < ${GRID_CONSTANTS.MAX_SYNTHETIC_INERTIA_RESPONSE_MS.toFixed(0)} ms`,
      measured: swingRequest.bessFcrEnabled ? `${simulation.bessResponseTimeMs.toFixed(1)} ms` : 'BYPASSED',
      pass:
        swingRequest.bessFcrEnabled &&
        simulation.bessResponseTimeMs <= GRID_CONSTANTS.MAX_SYNTHETIC_INERTIA_RESPONSE_MS,
    },
    {
      clause: 'BMS Safe Operating Envelope',
      requirement: `SoC within [${GRID_CONSTANTS.MIN_SOC_PCT}%, ${GRID_CONSTANTS.MAX_SOC_PCT}%]`,
      measured: `${simulation.minBessSocPct.toFixed(1)}% .. ${simulation.maxBessSocPct.toFixed(1)}%`,
      pass:
        simulation.minBessSocPct >= GRID_CONSTANTS.MIN_SOC_PCT &&
        simulation.maxBessSocPct <= GRID_CONSTANTS.MAX_SOC_PCT,
    },
  ];

  return (
    <div className="workbench-grid">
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
                    <td>
                      Hz={iecSnapshot.logicalNodes.MMXU1.Hz_mag_f.toFixed(3)} · df/dt=
                      {iecSnapshot.logicalNodes.MMXU1.dfdt_mag_f.toFixed(3)} · H_eff=
                      {iecSnapshot.logicalNodes.MMXU1.Heff_sec.toFixed(2)}s
                    </td>
                    <td>
                      <span className="tag tag-cyan">ONLINE</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="text-cyan">DSTO1</td>
                    <td>
                      SoC={iecSnapshot.logicalNodes.DSTO1.Soc_pct.toFixed(1)}% · PeakFCR=
                      {iecSnapshot.logicalNodes.DSTO1.PeakFcr_MW.toFixed(1)} MW
                    </td>
                    <td>
                      <span className={`tag ${swingRequest.bessFcrEnabled ? 'tag-ok' : 'tag-warn'}`}>
                        {swingRequest.bessFcrEnabled ? 'VSG' : 'IDLE'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="text-crimson">PTUF1 (81U)</td>
                    <td>
                      Trip={iecSnapshot.logicalNodes.PTUF1.StrVal_Hz.toFixed(2)} Hz · Shed=
                      {iecSnapshot.logicalNodes.PTUF1.Shed_MW.toFixed(0)} MW
                    </td>
                    <td>
                      <span className={`tag ${simulation.uflsTriggered ? 'tag-fail' : 'tag-ok'}`}>
                        {simulation.uflsTriggered ? 'TRIPPED' : 'ARMED'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="text-crimson">PTOF1 (81O)</td>
                    <td>Trip={iecSnapshot.logicalNodes.PTOF1.StrVal_Hz.toFixed(2)} Hz · Curtailment</td>
                    <td>
                      <span className={`tag ${simulation.overFreqTriggered ? 'tag-fail' : 'tag-ok'}`}>
                        {simulation.overFreqTriggered ? 'TRIPPED' : 'ARMED'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="text-emerald">DRCC1</td>
                    <td>
                      V2G Peak={iecSnapshot.logicalNodes.DRCC1.PeakV2g_MW.toFixed(1)} MW · Status=
                      {iecSnapshot.logicalNodes.DRCC1.GridStatus}
                    </td>
                    <td>
                      <span className="tag tag-ok">SYNCED</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Right: IEC 61850 SCL XML + OpenADR 3.0 + CSV + A4 Dispatch PDF */}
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
              className={`cam-btn ${selectedKind === 'IEC_61850_SCL' ? 'active' : ''}`}
              onClick={() => setSelectedKind('IEC_61850_SCL')}
            >
              IEC 61850 SCL XML
            </button>
            <button
              type="button"
              className={`cam-btn ${selectedKind === 'OPENADR_3' ? 'active' : ''}`}
              onClick={() => setSelectedKind('OPENADR_3')}
            >
              OPENADR 3.0 JSON
            </button>
            <button
              type="button"
              className={`cam-btn ${selectedKind === 'CSV_24H' ? 'active' : ''}`}
              onClick={() => setSelectedKind('CSV_24H')}
            >
              24H DISPATCH CSV
            </button>
            <button
              type="button"
              className={`cam-btn ${selectedKind === 'IEC_61850' ? 'active' : ''}`}
              onClick={() => setSelectedKind('IEC_61850')}
            >
              IEC JSON
            </button>
          </div>

          <div className="action-grid">
            <button type="button" className="scada-btn scada-btn-amber" onClick={handleCopy}>
              {t.btnCopyJson}
            </button>
            <button type="button" className="scada-btn" onClick={handleDownload}>
              {t.btnDownloadJson} ({filename.split('.').pop()?.toUpperCase()})
            </button>
            <button
              type="button"
              className="scada-btn scada-btn-fcr"
              onClick={handlePrintPdf}
            >
              <span>{locale === 'VI' ? 'IN BAO CAO A4 SCADA PDF' : 'PRINT A4 SCADA DISPATCH PDF'}</span>
              <span className="mono">A4</span>
            </button>
          </div>

          <div className="json-viewer">{activeText}</div>
        </div>
      </div>
    </div>
  );
};
