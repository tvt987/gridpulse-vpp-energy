export type Locale = 'EN' | 'VI';

export interface ScadaTranslations {
  brandTitle: string;
  brandSubtitle: string;
  pillGridNadir: string;
  pillPeakRocof: string;
  pillBessPeak: string;
  pillBessSoc: string;
  tabMicrogrid: string;
  tabDuckCurve: string;
  tabTelemetry: string;
  tabV2gBlackStart: string;
  tabNodalLmp: string;
  loadingModule: string;
  sceneTitle: string;
  sceneSubtitle: string;
  sceneFreqNadir: string;
  sceneBessFcr: string;
  sceneVsgActive: string;
  sceneBypassed: string;
  legendSolarSub: string;
  legendBess: string;
  legendNominal: string;
  legendOverload: string;
  railSkyTitle: string;
  railActionTitle: string;
  railThermalTitle: string;
  oscTitle: string;
  oscSubtitle: string;
  oscLegendFreq: string;
  oscLegendBess: string;
  oscLegendGhost: string;
  oscOverFreqLabel: string;
  oscUflsLabel: string;
  oscNominalLabel: string;
  corridorTitle: string;
  corridorAllEnergized: string;
  corridorActiveFault: string;
  thLineId: string;
  thCorridor: string;
  thFlowCap: string;
  thThermalLoad: string;
  thBreaker: string;
  actionTitle: string;
  actionSubtitle: string;
  btnFcrEngaged: string;
  btnFcrEngage: string;
  btnTripN1: string;
  btnInjectAi: string;
  btnCloudFront: string;
  btnBlackStart: string;
  btnBessCutaway: string;
  btnRestoreNominal: string;
  presetTitle: string;
  presetSubtitle: string;
  presetLoad: string;
  sliderPanelTitle: string;
  sliderPanelSubtitle: string;
  sliderDisturbance: string;
  sliderBessRating: string;
  sliderInitialSoc: string;
  sliderVirtualInertia: string;
  sliderEvV2g: string;
  sliderAmbientTemp: string;
  offline: string;
  duckProfitLabel: string;
  duckPeakShavingLabel: string;
  duckCo2Label: string;
  duckSocBandLabel: string;
  duckChartTitle: string;
  duckChartSubtitle: string;
  duckSocChartTitle: string;
  duckSocChartSubtitle: string;
  duckParamsTitle: string;
  duckParamsSubtitle: string;
  duckHourTitle: string;
  telComplianceTitle: string;
  telComplianceSubtitle: string;
  telIecTitle: string;
  telExportTitle: string;
  telExportSubtitle: string;
  btnCopyJson: string;
  btnDownloadJson: string;
  copiedToast: string;
  v2gKpiPower: string;
  v2gKpiFloor: string;
  v2gKpiOwnerPayout: string;
  v2gKpiBlackStart: string;
  v2gTimelineTitle: string;
  v2gTimelineSubtitle: string;
  v2gStagesTitle: string;
  v2gStagesSubtitle: string;
  v2gPresetsTitle: string;
  v2gControlsTitle: string;
  v2gExportTitle: string;
  v2gFaultInject: string;
  v2gFaultClear: string;
  lmpKpiSolar: string;
  lmpKpiAi: string;
  lmpKpiCurtail: string;
  lmpKpiSavings: string;
  lmpMapTitle: string;
  lmpMapSubtitle: string;
  lmpTableTitle: string;
  lmpTableSubtitle: string;
  lmpSitingTitle: string;
  lmpRelocateBtn: string;
  lmpRestoreBus4Btn: string;
  lmpControlsTitle: string;
  lmpExportTitle: string;
  footerLeft: string;
  footerRight: string;
  shortcutTitle: string;
  shortcutTabs: string;
  shortcutPlayPause: string;
  shortcutResetCam: string;
  shortcutLang: string;
  shortcutLegend: string;
  shortcutClose: string;
}

export const TRANSLATIONS: Record<Locale, ScadaTranslations> = {
  EN: {
    brandTitle: 'GRIDPULSE VPP // 5-BUS MICROGRID OPF & 50HZ TWIN',
    brandSubtitle: 'SWING ODE (.NET 10 + TS) · MEGAPACK BESS (<140MS) · IEEE 1547 / IEC 61850',
    pillGridNadir: 'NADIR',
    pillPeakRocof: '|ROCOF|',
    pillBessPeak: 'BESS FCR',
    pillBessSoc: 'SOC / TEMP',
    tabMicrogrid: '01 // 3D VPP MICROGRID & 50HZ SWING',
    tabDuckCurve: '02 // 24H DUCK-CURVE & BESS ARBITRAGE',
    tabTelemetry: '03 // IEEE 1547 / IEC 61850 TELEMETRY',
    tabV2gBlackStart: '04 // EV V2G AGGREGATOR & BLACK-START',
    tabNodalLmp: '05 // NODAL LMP & CURTAILMENT HEATMAP',
    loadingModule: 'HYDRATING SCADA MODULE...',
    sceneTitle: 'REGIONAL 5-BUS MICROGRID // LIVE 3D DIGITAL TWIN',
    sceneSubtitle: 'DRAG TO ORBIT · CLICK BUSES TO MUTATE · REAL-TIME 50HZ FLOW',
    sceneFreqNadir: 'FREQ NADIR',
    sceneBessFcr: 'BESS FCR',
    sceneVsgActive: 'VSG ACTIVE (<140MS)',
    sceneBypassed: 'BYPASSED',
    legendSolarSub: '345KV / SOLAR',
    legendBess: 'BESS FCR',
    legendNominal: 'NOMINAL',
    legendOverload: 'N-1 / OVERLOAD',
    railSkyTitle: 'SKY CORRIDOR',
    railActionTitle: 'SCADA INTERVENTION',
    railThermalTitle: 'THERMAL & LCOE',
    oscTitle: '50.00 HZ SWING-EQUATION FREQUENCY OSCILLOSCOPE',
    oscSubtitle: '2H · df/dt = f0 · (Pm - Pe) / S_base - D · delta_f · UFLS < 49.20 HZ · OVER > 50.80 HZ',
    oscLegendFreq: 'ACTIVE GRID FREQUENCY (HZ)',
    oscLegendBess: 'BESS SYNTHETIC INERTIA / FCR (MW)',
    oscLegendGhost: 'UNPROTECTED BASELINE (NO BESS)',
    oscOverFreqLabel: 'OVER-FREQ TRIP (50.80 HZ)',
    oscUflsLabel: 'UFLS BLACKOUT TRIP (49.20 HZ)',
    oscNominalLabel: 'NOMINAL 50.00 HZ',
    corridorTitle: '5-BUS TRANSMISSION CORRIDOR LOADING (DC-OPF / LODF)',
    corridorAllEnergized: 'ALL 6 CORRIDORS ENERGIZED',
    corridorActiveFault: 'N-1 FAULT ACTIVE',
    thLineId: 'LINE ID',
    thCorridor: 'CORRIDOR',
    thFlowCap: 'FLOW / CAP',
    thThermalLoad: 'THERMAL LOAD',
    thBreaker: 'BREAKER',
    actionTitle: 'CONTINGENCY INJECTION & FCR',
    actionSubtitle: '1-CLICK SCADA ACTIONS',
    btnFcrEngaged: 'BESS FCR (<140MS): ON',
    btnFcrEngage: 'ENGAGE BESS FCR (<140MS)',
    btnTripN1: 'Inject N-1 Fault',
    btnInjectAi: 'AI Surge +350MW',
    btnCloudFront: 'Cloud -200MW PV',
    btnBlackStart: 'GFM Black-Start',
    btnBessCutaway: 'BESS Cutaway',
    btnRestoreNominal: 'Restore 50Hz',
    presetTitle: 'SCADA PRESETS',
    presetSubtitle: '5 BENCHMARK CASES',
    presetLoad: 'LOAD',
    sliderPanelTitle: 'DER & INERTIA',
    sliderPanelSubtitle: 'LIVE SWING ODE',
    sliderDisturbance: 'Disturbance MW',
    sliderBessRating: 'BESS Power MW',
    sliderInitialSoc: 'Initial SoC %',
    sliderVirtualInertia: 'Virtual H_syn',
    sliderEvV2g: 'EV V2G Fleet',
    sliderAmbientTemp: 'Ambient Temp',
    offline: 'OFFLINE',
    duckProfitLabel: '24H BESS ARBITRAGE PROFIT',
    duckPeakShavingLabel: 'EVENING PEAK SHAVING',
    duckCo2Label: 'GAS PEAKER CO2 AVOIDED',
    duckSocBandLabel: 'SOC GUARDRAIL [10-95%]',
    duckChartTitle: '24-HOUR DUCK-CURVE NET LOAD, LMP & BELLMAN DP DISPATCH',
    duckChartSubtitle: 'CLICK OR HOVER ANY HOUR TO INSPECT OPTIMAL CHARGE/DISCHARGE',
    duckSocChartTitle: 'BESS STATE-OF-CHARGE (SOC %) // STRICT [10%, 95%] BOUNDS',
    duckSocChartSubtitle: 'BELLMAN DYNAMIC PROGRAMMING OPTIMAL CONTROL POLICY',
    duckParamsTitle: 'ECONOMIC DISPATCH PARAMETERS',
    duckParamsSubtitle: 'REAL-TIME BELLMAN RE-SOLVE',
    duckHourTitle: 'DISPATCH TELEMETRY',
    telComplianceTitle: 'IEEE 1547-2018 CATEGORY III COMPLIANCE MATRIX',
    telComplianceSubtitle: 'LIVE VERIFICATION AGAINST CURRENT SWING TRANSIENT',
    telIecTitle: 'IEC 61850-7-420 LOGICAL NODE TELEMETRY MAP',
    telExportTitle: 'IEC 61850 SCL, OPENADR 3.0 & CSV EXPORT',
    telExportSubtitle: 'DETERMINISTIC MACHINE-READABLE ARTIFACTS',
    btnCopyJson: 'COPY PAYLOAD',
    btnDownloadJson: 'DOWNLOAD',
    copiedToast: 'COPIED',
    v2gKpiPower: 'ISO 15118-20 V2G DISPATCH',
    v2gKpiFloor: 'COMMUTER SOC FLOOR GUARD',
    v2gKpiOwnerPayout: 'EV OWNER PEAK PAYOUT',
    v2gKpiBlackStart: 'GFM BLACK-START RESTORE',
    v2gTimelineTitle: '4-STAGE GRID-FORMING INVERTER BLACK-START (0S -> 180S)',
    v2gTimelineSubtitle: 'ISLANDING -> SOFT-START -> 25-SYNC -> FULL LOAD PICK-UP',
    v2gStagesTitle: 'IEEE 1547 / 2030.7 BLACK-START INTERLOCK MATRIX',
    v2gStagesSubtitle: 'CLOSED-LOOP VSM SOFT-START & 25-SYNC VERIFICATION',
    v2gPresetsTitle: 'V2G & BLACK-START SCENARIOS',
    v2gControlsTitle: 'ISO 15118-20 FLEET & GFM BESS',
    v2gExportTitle: 'IEEE 1547 / ISO 15118-20 BLACK-START EXPORT',
    v2gFaultInject: 'INJECT STAGE-3 25-SYNC FAULT',
    v2gFaultClear: 'CLEAR STAGE-3 SYNC FAULT',
    lmpKpiSolar: 'SOLAR BUS (BUS2) LMP',
    lmpKpiAi: 'AI CAMPUS (BUS5) LMP',
    lmpKpiCurtail: 'TRAPPED CURTAILMENT',
    lmpKpiSavings: 'ANNUAL BESS RECOVERY',
    lmpMapTitle: '5-BUS NODAL LMP & RENEWABLE CURTAILMENT HEATMAP (DC-OPF)',
    lmpMapSubtitle: 'LMP = ENERGY + CONGESTION + LOSS · CLICK ANY BUS',
    lmpTableTitle: '5-BUS NODAL LMP DECOMPOSITION & SHADOW PRICES',
    lmpTableSubtitle: 'ADDITIVE INVARIANT: LMP_i = ENERGY + CONGESTION_i + LOSS_i',
    lmpSitingTitle: 'BESS SITING OPTIMIZATION',
    lmpRelocateBtn: 'RELOCATE BESS TO BUS2_SOLAR',
    lmpRestoreBus4Btn: 'RETURN BESS TO BUS4_BESS',
    lmpControlsTitle: 'DC-OPF GENERATION & LIMITS',
    lmpExportTitle: 'DC-OPF NODAL LMP AUDIT EXPORT',
    footerLeft: 'GRIDPULSE-VPP-ENERGY v4.0 (v3.0 CORE) // ARCHITECTED BY TRUONG VAN TINH (TVT987)',
    footerRight: 'PARITY: .NET 10 KERNEL <-> TS TWIN · STRICT OWASP CSP · SHARED GOLDEN VECTORS',
    shortcutTitle: 'SCADA SHORTCUTS',
    shortcutTabs: 'Switch Labs',
    shortcutPlayPause: 'Play / Pause 3D',
    shortcutResetCam: 'Reset Camera',
    shortcutLang: 'Toggle EN / VI',
    shortcutLegend: 'Shortcut Legend',
    shortcutClose: 'ESC',
  },
  VI: {
    brandTitle: 'GRIDPULSE VPP // LUOI VI MO 5-BUS OPF & 50HZ',
    brandSubtitle: 'PHUONG TRINH SWING (.NET 10 + TS) · BESS (<140MS) · IEEE 1547 / IEC 61850',
    pillGridNadir: 'DAY HZ',
    pillPeakRocof: '|ROCOF|',
    pillBessPeak: 'BESS FCR',
    pillBessSoc: 'SOC / NHIET',
    tabMicrogrid: '01 // LUOI VI MO 3D & DIEU TAN 50HZ',
    tabDuckCurve: '02 // DUONG CONG VIT 24H & BESS',
    tabTelemetry: '03 // DO LUONG IEEE 1547 / IEC 61850',
    tabV2gBlackStart: '04 // EV V2G & KHOI DONG DEN',
    tabNodalLmp: '05 // GIA NUT LMP & CAT GIAM TAI TAO',
    loadingModule: 'DANG NAP PHAN HE SCADA...',
    sceneTitle: 'LUOI VI MO 5-BUS // MO HINH 3D THOI GIAN THUC',
    sceneSubtitle: 'KEO DE XOAY · CLICK TRAM DE TUONG TAC · DIEU TAN 50HZ',
    sceneFreqNadir: 'TAN SO DAY',
    sceneBessFcr: 'BESS FCR',
    sceneVsgActive: 'VSG BAT (<140MS)',
    sceneBypassed: 'DANG TAT',
    legendSolarSub: '345KV / PV',
    legendBess: 'BESS FCR',
    legendNominal: 'ON DINH',
    legendOverload: 'N-1 / QUA TAI',
    railSkyTitle: 'ANH SANG',
    railActionTitle: 'DIEU KHIEN SCADA',
    railThermalTitle: 'NHIET & LCOE',
    oscTitle: 'DAO DONG KY TAN SO 50.00 HZ (PHUONG TRINH SWING)',
    oscSubtitle: '2H · df/dt = f0 · (Pm - Pe) / S_base - D · delta_f · UFLS < 49.20 HZ · QUA > 50.80 HZ',
    oscLegendFreq: 'TAN SO LUOI THUC TE (HZ)',
    oscLegendBess: 'CONG SUAT QUAN TINH AO BESS (MW)',
    oscLegendGhost: 'DUONG CO SO KHONG BESS',
    oscOverFreqLabel: 'NGAT QUA TAN (50.80 HZ)',
    oscUflsLabel: 'SA THAI UFLS (49.20 HZ)',
    oscNominalLabel: 'DINH MUC 50.00 HZ',
    corridorTitle: 'TAI NHIET 6 DUONG DAY TRUYEN TAI 5-BUS (DC-OPF / LODF)',
    corridorAllEnergized: 'CA 6 TUYEN DANG DONG DIEN',
    corridorActiveFault: 'SU CO N-1 DANG BAT',
    thLineId: 'MA TUYEN',
    thCorridor: 'TUYEN TRUYEN TAI',
    thFlowCap: 'LUU LUONG / DINH MUC',
    thThermalLoad: 'TAI NHIET',
    thBreaker: 'MAY CAT',
    actionTitle: 'TIEM SU CO & DIEU TAN FCR',
    actionSubtitle: 'THAO TAC SCADA 1-CHAM',
    btnFcrEngaged: 'BESS FCR (<140MS): BAT',
    btnFcrEngage: 'BAT BESS FCR (<140MS)',
    btnTripN1: 'Cat N-1 345kV',
    btnInjectAi: 'Xung AI +350MW',
    btnCloudFront: 'May Che -200MW',
    btnBlackStart: 'Khoi Dong Den',
    btnBessCutaway: 'Cat Lop BESS',
    btnRestoreNominal: 'Khoi Phuc 50Hz',
    presetTitle: 'KICH BAN SCADA',
    presetSubtitle: '5 BAI TOAN CHUAN',
    presetLoad: 'NAP',
    sliderPanelTitle: 'DER & QUAN TINH',
    sliderPanelSubtitle: 'SWING ODE',
    sliderDisturbance: 'Nhieu Cong Suat',
    sliderBessRating: 'Cong Suat BESS',
    sliderInitialSoc: 'Muc Pin SoC %',
    sliderVirtualInertia: 'Quan Tinh H_syn',
    sliderEvV2g: 'Doi Xe EV V2G',
    sliderAmbientTemp: 'Nhiet Moi Truong',
    offline: 'TAT',
    duckProfitLabel: 'LOI NHUAN BESS 24H',
    duckPeakShavingLabel: 'CAT DINH BUOI TOI',
    duckCo2Label: 'GIAM PHAT THAI CO2',
    duckSocBandLabel: 'BIEN AN TOAN [10-95%]',
    duckChartTitle: 'DUONG CONG VIT 24 GIO, GIA LMP & BELLMAN DP',
    duckChartSubtitle: 'CHON TUNG GIO DE XEM LICH SAC/XA TOI UU',
    duckSocChartTitle: 'QUY DAO MUC PIN BESS (SOC %) // GIOI HAN [10%, 95%]',
    duckSocChartSubtitle: 'CHINH SACH TOI UU QUY HOACH DONG BELLMAN',
    duckParamsTitle: 'THONG SO DIEU DO KINH TE',
    duckParamsSubtitle: 'TOI UU BELLMAN THOI GIAN THUC',
    duckHourTitle: 'THONG SO GIO',
    telComplianceTitle: 'MA TRAN TUAN THU IEEE 1547-2018 HANG III',
    telComplianceSubtitle: 'DOI CHIEU TRUC TIEP VOI QUA DO TAN SO',
    telIecTitle: 'BAN DO NUT LOGIC IEC 61850-7-420',
    telExportTitle: 'XUAT IEC 61850 SCL, OPENADR 3.0 & CSV',
    telExportSubtitle: 'GOI TIN CHUAN CONG NGHIEP',
    btnCopyJson: 'SAO CHEP',
    btnDownloadJson: 'TAI XUONG',
    copiedToast: 'DA SAO CHEP',
    v2gKpiPower: 'PHAT DIEN EV V2G',
    v2gKpiFloor: 'SAN PIN DI CHUYEN (>=60%)',
    v2gKpiOwnerPayout: 'THU NHAP CHU XE EV',
    v2gKpiBlackStart: 'KHOI DONG DEN GFM',
    v2gTimelineTitle: 'KHOI DONG DEN 4 GIAI DOAN (0S -> 180S)',
    v2gTimelineSubtitle: 'TACH DAO -> KICH TU MEM -> 25-SYNC -> DONG DU TAI',
    v2gStagesTitle: 'MA TRAN LIEN DONG KHOI DONG DEN (IEEE 1547)',
    v2gStagesSubtitle: 'KIEM DINH KHOI DONG MEM VSM & 25-SYNC',
    v2gPresetsTitle: 'KICH BAN V2G & KHOI DONG DEN',
    v2gControlsTitle: 'THONG SO EV V2G & BESS GFM',
    v2gExportTitle: 'XUAT BAO CAO IEEE 1547 / ISO 15118-20',
    v2gFaultInject: 'TIEM LOI LECH PHA 25-SYNC',
    v2gFaultClear: 'XOA LOI DONG BO PHA',
    lmpKpiSolar: 'GIA NUT PV (BUS2)',
    lmpKpiAi: 'GIA NUT AI (BUS5)',
    lmpKpiCurtail: 'CAT GIAM TAI TAO',
    lmpKpiSavings: 'THU HOI HANG NAM',
    lmpMapTitle: 'BAN DO NHIET GIA NUT LMP 5-BUS & CAT GIAM TAI TAO',
    lmpMapSubtitle: 'LMP = NANG LUONG + NGHEN + TON THAT · CHON NUT',
    lmpTableTitle: 'PHAN TACH GIA NUT LMP 5-BUS & GIA BONG NGHEN',
    lmpTableSubtitle: 'BAT BIEN CONG: LMP_i = NANG LUONG + NGHEN_i + TON THAT_i',
    lmpSitingTitle: 'TOI UU VI TRI BESS',
    lmpRelocateBtn: 'DI DOI BESS TOI BUS2_SOLAR',
    lmpRestoreBus4Btn: 'DUA BESS VE BUS4_BESS',
    lmpControlsTitle: 'THONG SO DC-OPF & GIOI HAN',
    lmpExportTitle: 'XUAT BAO CAO GIA NUT LMP',
    footerLeft: 'GRIDPULSE-VPP-ENERGY v4.0 (v3.0 CORE) // KIEN TRUC BOI TRUONG VAN TINH (TVT987)',
    footerRight: 'DONG NHAT: LOI .NET 10 <-> BAN SAO TS · OWASP CSP NGHIEM NGAT · GOLDEN VECTORS',
    shortcutTitle: 'PHIM TAT SCADA',
    shortcutTabs: 'Chuyen Phan He',
    shortcutPlayPause: 'Chay / Dung 3D',
    shortcutResetCam: 'Dat Lai Camera',
    shortcutLang: 'Doi EN / VI',
    shortcutLegend: 'Bang Phim Tat',
    shortcutClose: 'ESC',
  },
};
