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
  livingDispatchTitle: string;
  livingAutoOn: string;
  livingAutoOff: string;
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
    livingDispatchTitle: 'VPP LIVING DISPATCH',
    livingAutoOn: 'Auto: ON',
    livingAutoOff: 'Auto: OFF',
  },
  VI: {
    brandTitle: 'GRIDPULSE VPP // LƯỚI VI MÔ 5-BUS OPF & 50HZ',
    brandSubtitle: 'PHƯƠNG TRÌNH SWING (.NET 10 + TS) · BESS (<140MS) · IEEE 1547 / IEC 61850',
    pillGridNadir: 'ĐÁY HZ',
    pillPeakRocof: '|ROCOF|',
    pillBessPeak: 'BESS FCR',
    pillBessSoc: 'SOC / NHIỆT',
    tabMicrogrid: '01 // LƯỚI VI MÔ 3D & ĐIỀU TẦN 50HZ',
    tabDuckCurve: '02 // ĐƯỜNG CONG VỊT 24H & BESS',
    tabTelemetry: '03 // ĐO LƯỜNG IEEE 1547 / IEC 61850',
    tabV2gBlackStart: '04 // EV V2G & KHỞI ĐỘNG ĐEN',
    tabNodalLmp: '05 // GIÁ NÚT LMP & CẮT GIẢM TÁI TẠO',
    loadingModule: 'ĐANG NẠP PHÂN HỆ SCADA...',
    sceneTitle: 'LƯỚI VI MÔ 5-BUS // MÔ HÌNH 3D THỜI GIAN THỰC',
    sceneSubtitle: 'KÉO ĐỂ XOAY · CLICK TRẠM ĐỂ TƯƠNG TÁC · ĐIỀU TẦN 50HZ',
    sceneFreqNadir: 'TẦN SỐ ĐÁY',
    sceneBessFcr: 'BESS FCR',
    sceneVsgActive: 'VSG BẬT (<140MS)',
    sceneBypassed: 'ĐANG TẮT',
    legendSolarSub: '345KV / PV',
    legendBess: 'BESS FCR',
    legendNominal: 'ỔN ĐỊNH',
    legendOverload: 'N-1 / QUÁ TẢI',
    railSkyTitle: 'ÁNH SÁNG',
    railActionTitle: 'ĐIỀU KHIỂN SCADA',
    railThermalTitle: 'NHIỆT & LCOE',
    oscTitle: 'DAO ĐỘNG KÝ TẦN SỐ 50.00 HZ (PHƯƠNG TRÌNH SWING)',
    oscSubtitle: '2H · df/dt = f0 · (Pm - Pe) / S_base - D · delta_f · UFLS < 49.20 HZ · QUÁ > 50.80 HZ',
    oscLegendFreq: 'TẦN SỐ LƯỚI THỰC TẾ (HZ)',
    oscLegendBess: 'CÔNG SUẤT QUÁN TÍNH ẢO BESS (MW)',
    oscLegendGhost: 'ĐƯỜNG CƠ SỞ KHÔNG BESS',
    oscOverFreqLabel: 'NGẮT QUÁ TẦN (50.80 HZ)',
    oscUflsLabel: 'SA THẢI UFLS (49.20 HZ)',
    oscNominalLabel: 'ĐỊNH MỨC 50.00 HZ',
    corridorTitle: 'TẢI NHIỆT 6 ĐƯỜNG DÂY TRUYỀN TẢI 5-BUS (DC-OPF / LODF)',
    corridorAllEnergized: 'CẢ 6 TUYẾN ĐANG ĐÓNG ĐIỆN',
    corridorActiveFault: 'SỰ CỐ N-1 ĐANG BẬT',
    thLineId: 'MÃ TUYẾN',
    thCorridor: 'TUYẾN TRUYỀN TẢI',
    thFlowCap: 'LƯU LƯỢNG / ĐỊNH MỨC',
    thThermalLoad: 'TẢI NHIỆT',
    thBreaker: 'MÁY CẮT',
    actionTitle: 'TIÊM SỰ CỐ & ĐIỀU TẦN FCR',
    actionSubtitle: 'THAO TÁC SCADA 1-CHẠM',
    btnFcrEngaged: 'BESS FCR (<140MS): BẬT',
    btnFcrEngage: 'BẬT BESS FCR (<140MS)',
    btnTripN1: 'Cắt N-1 345kV',
    btnInjectAi: 'Xung AI +350MW',
    btnCloudFront: 'Mây Che -200MW',
    btnBlackStart: 'Khởi Động Đen',
    btnBessCutaway: 'Cắt Lớp BESS',
    btnRestoreNominal: 'Khôi Phục 50Hz',
    presetTitle: 'KỊCH BẢN SCADA',
    presetSubtitle: '5 BÀI TOÁN CHUẨN',
    presetLoad: 'NẠP',
    sliderPanelTitle: 'DER & QUÁN TÍNH',
    sliderPanelSubtitle: 'SWING ODE',
    sliderDisturbance: 'Nhiễu Công Suất',
    sliderBessRating: 'Công Suất BESS',
    sliderInitialSoc: 'Mức Pin SoC %',
    sliderVirtualInertia: 'Quán Tính H_syn',
    sliderEvV2g: 'Đội Xe EV V2G',
    sliderAmbientTemp: 'Nhiệt Môi Trường',
    offline: 'TẮT',
    duckProfitLabel: 'LỢI NHUẬN BESS 24H',
    duckPeakShavingLabel: 'CẮT ĐỈNH BUỔI TỐI',
    duckCo2Label: 'GIẢM PHÁT THẢI CO2',
    duckSocBandLabel: 'BIÊN AN TOÀN [10-95%]',
    duckChartTitle: 'ĐƯỜNG CONG VỊT 24 GIỜ, GIÁ LMP & BELLMAN DP',
    duckChartSubtitle: 'CHỌN TỪNG GIỜ ĐỂ XEM LỊCH SẠC/XẢ TỐI ƯU',
    duckSocChartTitle: 'QUỸ ĐẠO MỨC PIN BESS (SOC %) // GIỚI HẠN [10%, 95%]',
    duckSocChartSubtitle: 'CHÍNH SÁCH TỐI ƯU QUY HOẠCH ĐỘNG BELLMAN',
    duckParamsTitle: 'THÔNG SỐ ĐIỀU ĐỘ KINH TẾ',
    duckParamsSubtitle: 'TỐI ƯU BELLMAN THỜI GIAN THỰC',
    duckHourTitle: 'THÔNG SỐ GIỜ',
    telComplianceTitle: 'MA TRẬN TUÂN THỦ IEEE 1547-2018 HẠNG III',
    telComplianceSubtitle: 'ĐỐI CHIẾU TRỰC TIẾP VỚI QUÁ ĐỘ TẦN SỐ',
    telIecTitle: 'BẢN ĐỒ NÚT LOGIC IEC 61850-7-420',
    telExportTitle: 'XUẤT IEC 61850 SCL, OPENADR 3.0 & CSV',
    telExportSubtitle: 'GÓI TIN CHUẨN CÔNG NGHIỆP',
    btnCopyJson: 'SAO CHÉP',
    btnDownloadJson: 'TẢI XUỐNG',
    copiedToast: 'ĐÃ SAO CHÉP',
    v2gKpiPower: 'PHÁT ĐIỆN EV V2G',
    v2gKpiFloor: 'SÀN PIN DI CHUYỂN (>=60%)',
    v2gKpiOwnerPayout: 'THU NHẬP CHỦ XE EV',
    v2gKpiBlackStart: 'KHỞI ĐỘNG ĐEN GFM',
    v2gTimelineTitle: 'KHỞI ĐỘNG ĐEN 4 GIAI ĐOẠN (0S -> 180S)',
    v2gTimelineSubtitle: 'TÁCH ĐẢO -> KÍCH TỪ MỀM -> 25-SYNC -> ĐÓNG ĐỦ TẢI',
    v2gStagesTitle: 'MA TRẬN LIÊN ĐỘNG KHỞI ĐỘNG ĐEN (IEEE 1547)',
    v2gStagesSubtitle: 'KIỂM ĐỊNH KHỞI ĐỘNG MỀM VSM & 25-SYNC',
    v2gPresetsTitle: 'KỊCH BẢN V2G & KHỞI ĐỘNG ĐEN',
    v2gControlsTitle: 'THÔNG SỐ EV V2G & BESS GFM',
    v2gExportTitle: 'XUẤT BÁO CÁO IEEE 1547 / ISO 15118-20',
    v2gFaultInject: 'TIÊM LỖI LỆCH PHA 25-SYNC',
    v2gFaultClear: 'XÓA LỖI ĐỒNG BỘ PHA',
    lmpKpiSolar: 'GIÁ NÚT PV (BUS2)',
    lmpKpiAi: 'GIÁ NÚT AI (BUS5)',
    lmpKpiCurtail: 'CẮT GIẢM TÁI TẠO',
    lmpKpiSavings: 'THU HỒI HÀNG NĂM',
    lmpMapTitle: 'BẢN ĐỒ NHIỆT GIÁ NÚT LMP 5-BUS & CẮT GIẢM TÁI TẠO',
    lmpMapSubtitle: 'LMP = NĂNG LƯỢNG + NGHẼN + TỔN THẤT · CHỌN NÚT',
    lmpTableTitle: 'PHÂN TÁCH GIÁ NÚT LMP 5-BUS & GIÁ BÓNG NGHẼN',
    lmpTableSubtitle: 'BẤT BIẾN CỘNG: LMP_i = NĂNG LƯỢNG + NGHẼN_i + TỔN THẤT_i',
    lmpSitingTitle: 'TỐI ƯU VỊ TRÍ BESS',
    lmpRelocateBtn: 'DI DỜI BESS TỚI BUS2_SOLAR',
    lmpRestoreBus4Btn: 'ĐƯA BESS VỀ BUS4_BESS',
    lmpControlsTitle: 'THÔNG SỐ DC-OPF & GIỚI HẠN',
    lmpExportTitle: 'XUẤT BÁO CÁO GIÁ NÚT LMP',
    footerLeft: 'GRIDPULSE-VPP-ENERGY v4.0 (v3.0 CORE) // KIẾN TRÚC BỞI TRƯƠNG VĂN TÌNH (TVT987)',
    footerRight: 'ĐỒNG NHẤT: LÕI .NET 10 <-> BẢN SAO TS · OWASP CSP NGHIÊM NGẶT · GOLDEN VECTORS',
    shortcutTitle: 'PHÍM TẮT SCADA',
    shortcutTabs: 'Chuyển Phân Hệ',
    shortcutPlayPause: 'Chạy / Dừng 3D',
    shortcutResetCam: 'Đặt Lại Camera',
    shortcutLang: 'Đổi EN / VI',
    shortcutLegend: 'Bảng Phím Tắt',
    shortcutClose: 'ESC',
    livingDispatchTitle: 'ĐIỀU ĐỘ LƯỚI SỐNG',
    livingAutoOn: 'Tự Động: BẬT',
    livingAutoOff: 'Tự Động: TẮT',
  },
};
