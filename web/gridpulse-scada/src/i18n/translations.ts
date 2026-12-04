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
    brandTitle: 'GRIDPULSE VPP // MICROGRID OPF & 50HZ FREQUENCY TWIN',
    brandSubtitle:
      'SWING-EQUATION KERNEL (.NET 10 + TS PARITY) · MEGAPACK BESS (<140MS) · IEEE 1547 / IEC 61850 / ISO 15118-20',
    pillGridNadir: 'GRID NADIR',
    pillPeakRocof: 'PEAK |ROCOF|',
    pillBessPeak: 'BESS FCR PEAK',
    pillBessSoc: 'BESS SOC',
    tabMicrogrid: '01 // 3D VPP MICROGRID & 50HZ SWING',
    tabDuckCurve: '02 // 24H DUCK-CURVE & BESS ARBITRAGE',
    tabTelemetry: '03 // IEEE 1547 / IEC 61850 TELEMETRY',
    tabV2gBlackStart: '04 // EV V2G AGGREGATOR & BLACK-START',
    tabNodalLmp: '05 // NODAL LMP & CURTAILMENT HEATMAP',
    loadingModule: 'HYDRATING SCADA SUBSYSTEM MODULE...',
    sceneTitle: 'REGIONAL 5-BUS SMART MICROGRID // 3D LIVE DIGITAL TWIN',
    sceneSubtitle: 'DRAG TO ORBIT · SCROLL TO ZOOM · REAL-TIME SWING & THERMAL FLOW TELEMETRY',
    sceneFreqNadir: 'FREQ NADIR',
    sceneBessFcr: 'BESS FCR',
    sceneVsgActive: 'VSG ACTIVE (<140MS)',
    sceneBypassed: 'BYPASSED',
    legendSolarSub: 'SOLAR PV & HV SUB',
    legendBess: 'MEGAPACK BESS FCR',
    legendNominal: 'NOMINAL / WIND / AI DC',
    legendOverload: 'OVERLOAD / N-1 TRIP',
    oscTitle: '50.00 HZ SWING-EQUATION FREQUENCY OSCILLOSCOPE',
    oscSubtitle: '2H · df/dt = f0 · (Pm - Pe) / S_base - D · delta_f · UFLS < 49.20 HZ · OVER-FREQ > 50.80 HZ',
    oscLegendFreq: 'ACTIVE GRID FREQUENCY (HZ)',
    oscLegendBess: 'BESS SYNTHETIC INERTIA / FCR (MW)',
    oscLegendGhost: 'UNPROTECTED BASELINE (NO BESS)',
    oscOverFreqLabel: 'OVER-FREQ TRIP (50.80 HZ)',
    oscUflsLabel: 'UFLS BLACKOUT TRIP (49.20 HZ)',
    oscNominalLabel: 'NOMINAL 50.00 HZ',
    corridorTitle: '5-BUS TRANSMISSION CORRIDOR LOADING (DC-OPF / LODF)',
    corridorAllEnergized: 'ALL 6 CORRIDORS ENERGIZED',
    corridorActiveFault: 'N-1 CONTINGENCY ACTIVE',
    thLineId: 'LINE ID',
    thCorridor: 'CORRIDOR',
    thFlowCap: 'FLOW / CAP',
    thThermalLoad: 'THERMAL LOAD',
    thBreaker: 'BREAKER',
    actionTitle: 'CONTINGENCY INJECTION & FCR INTERVENTION',
    actionSubtitle: '1-CLICK SCADA OPERATOR ACTIONS',
    btnFcrEngaged: 'BESS SYNTHETIC INERTIA FCR: ENGAGED',
    btnFcrEngage: 'ENGAGE BESS SYNTHETIC INERTIA FCR',
    btnTripN1: 'TRIP N-1 TIE-LINE (-260MW)',
    btnInjectAi: 'INJECT 350MW AI LOAD SURGE',
    btnCloudFront: 'CLOUD FRONT (-200MW SOLAR)',
    btnRestoreNominal: 'RESTORE 50.00 HZ NOMINAL',
    presetTitle: 'SCADA DISTURBANCE PRESETS',
    presetSubtitle: '5 VALIDATED BENCHMARK CASES',
    presetLoad: 'LOAD',
    sliderPanelTitle: 'DER FLEET & INERTIA PARAMETERS',
    sliderPanelSubtitle: 'LIVE SWING RE-SOLVE',
    sliderDisturbance: 'DISTURBANCE MAGNITUDE',
    sliderBessRating: 'MEGAPACK BESS RATING',
    sliderInitialSoc: 'INITIAL BESS SOC [10-95%]',
    sliderVirtualInertia: 'BESS VIRTUAL INERTIA H_SYN',
    sliderEvV2g: 'EV V2G AGGREGATOR FLEET',
    offline: 'OFFLINE',
    duckProfitLabel: '24H BESS ARBITRAGE PROFIT',
    duckPeakShavingLabel: 'EVENING PEAK SHAVING',
    duckCo2Label: 'GAS PEAKER CO2 AVOIDED',
    duckSocBandLabel: 'SOC GUARDRAIL BAND [10-95%]',
    duckChartTitle: '24-HOUR DUCK-CURVE NET LOAD, LMP & BELLMAN DP BESS DISPATCH',
    duckChartSubtitle: 'CLICK OR HOVER ANY HOUR TO INSPECT OPTIMAL CHARGE/DISCHARGE SCHEDULE',
    duckSocChartTitle: 'BESS STATE-OF-CHARGE (SOC %) TRAJECTORY // STRICT [10%, 95%] BOUNDS',
    duckSocChartSubtitle: 'BELLMAN DYNAMIC PROGRAMMING OPTIMAL CONTROL POLICY',
    duckParamsTitle: 'ECONOMIC DISPATCH PARAMETERS',
    duckParamsSubtitle: 'REAL-TIME BELLMAN RE-SOLVE',
    duckHourTitle: 'DISPATCH TELEMETRY',
    telComplianceTitle: 'IEEE 1547-2018 CATEGORY III COMPLIANCE MATRIX',
    telComplianceSubtitle: 'LIVE VERIFICATION AGAINST CURRENT SWING-EQUATION TRANSIENT',
    telIecTitle: 'IEC 61850-7-420 LOGICAL NODE TELEMETRY MAP',
    telExportTitle: 'SCADA & OPENADR 3.0 PAYLOAD EXPORT',
    telExportSubtitle: 'DETERMINISTIC MACHINE-READABLE ARTIFACTS',
    btnCopyJson: 'COPY JSON PAYLOAD',
    btnDownloadJson: 'DOWNLOAD JSON',
    copiedToast: 'COPIED TO CLIPBOARD',
    v2gKpiPower: 'ISO 15118-20 V2G DISPATCH',
    v2gKpiFloor: 'COMMUTER SOC FLOOR GUARD',
    v2gKpiOwnerPayout: 'EV OWNER PEAK-SHAVING PAYOUT',
    v2gKpiBlackStart: 'GFM BLACK-START RESTORATION',
    v2gTimelineTitle: '4-STAGE GRID-FORMING INVERTER BLACK-START TIMELINE (0S -> 180S)',
    v2gTimelineSubtitle: 'ISLANDING -> SOFT-START ENERGIZATION -> 25-SYNC FEEDERS -> FULL LOAD PICK-UP',
    v2gStagesTitle: 'IEEE 1547 / 2030.7 BLACK-START STAGE INTERLOCK MATRIX',
    v2gStagesSubtitle: 'CLOSED-LOOP VSM SOFT-START & SYNCHRONIZATION VERIFICATION',
    v2gPresetsTitle: 'V2G & BLACK-START STRESS SCENARIOS',
    v2gControlsTitle: 'ISO 15118-20 FLEET & GFM BESS PARAMETERS',
    v2gExportTitle: 'IEEE 1547 / ISO 15118-20 BLACK-START JSON EXPORT',
    v2gFaultInject: 'INJECT STAGE-3 25-SYNC PHASE FAULT',
    v2gFaultClear: 'CLEAR STAGE-3 SYNC FAULT (NOMINAL)',
    lmpKpiSolar: 'SOLAR BUS (BUS2) NODAL LMP',
    lmpKpiAi: 'AI CAMPUS (BUS5) NODAL LMP',
    lmpKpiCurtail: 'TRAPPED RENEWABLE CURTAILMENT',
    lmpKpiSavings: 'ANNUALIZED BESS SITING RECOVERY',
    lmpMapTitle: '5-BUS NODAL LMP & RENEWABLE CURTAILMENT HEATMAP (DC-OPF)',
    lmpMapSubtitle: 'LMP = ENERGY + CONGESTION + MARGINAL LOSS · CLICK ANY BUS FOR PRICE WATERFALL',
    lmpTableTitle: '5-BUS NODAL LMP DECOMPOSITION & BINDING CORRIDOR SHADOW PRICES',
    lmpTableSubtitle: 'EXACT ADDITIVE INVARIANT: LMP_i = LAMBDA_ENERGY + CONGESTION_i + LOSS_i',
    lmpSitingTitle: 'BESS SITING OPTIMIZATION & CONGESTION RELIEF',
    lmpRelocateBtn: 'RELOCATE BESS TO CONGESTED BUS (BUS2_SOLAR)',
    lmpRestoreBus4Btn: 'RETURN BESS TO DEFAULT HUB (BUS4_BESS)',
    lmpControlsTitle: 'DC-OPF GENERATION, LOAD & THERMAL LIMITS',
    lmpExportTitle: 'DC-OPF NODAL LMP AUDIT JSON EXPORT',
    footerLeft: 'GRIDPULSE-VPP-ENERGY v3.0 // ARCHITECTED BY TRUONG VAN TINH (TVT987)',
    footerRight: 'DETERMINISTIC PARITY: .NET 10 KERNEL <-> TYPESCRIPT BROWSER TWIN · STRICT OWASP CSP · LAZY CHUNKS',
    shortcutTitle: 'SCADA STUDIO SHORTCUTS',
    shortcutTabs: 'Switch Tabs',
    shortcutPlayPause: 'Play / Pause 3D',
    shortcutResetCam: 'Reset Camera',
    shortcutLang: 'Toggle EN / VI',
    shortcutLegend: 'Shortcut Legend',
    shortcutClose: 'ESC',
  },
  VI: {
    brandTitle: 'GRIDPULSE VPP // BẢN SAO SỐ LƯỚI VI MÔ OPF & TẦN SỐ 50HZ',
    brandSubtitle:
      'LÕI PHƯƠNG TRÌNH DAO ĐỘNG (.NET 10 + TS) · BESS QUÁN TÍNH ẢO (<140MS) · IEEE 1547 / IEC 61850 / ISO 15118-20',
    pillGridNadir: 'TẦN SỐ ĐÁY',
    pillPeakRocof: 'ĐỈNH |ROCOF|',
    pillBessPeak: 'ĐỈNH BESS FCR',
    pillBessSoc: 'MỨC PIN BESS',
    tabMicrogrid: '01 // LƯỚI VI MÔ 3D & ĐIỀU TẦN 50HZ',
    tabDuckCurve: '02 // ĐƯỜNG CONG VỊT 24H & KINH DOANH BESS',
    tabTelemetry: '03 // ĐO LƯỜNG IEEE 1547 / IEC 61850',
    tabV2gBlackStart: '04 // TỔNG HỢP EV V2G & KHỞI ĐỘNG ĐEN',
    tabNodalLmp: '05 // BẢN ĐỒ GIÁ NÚT LMP & CẮT GIẢM TÁI TẠO',
    loadingModule: 'ĐANG NẠP PHÂN HỆ SCADA...',
    sceneTitle: 'LƯỚI VI MÔ THÔNG MINH 5-BUS // MÔ HÌNH 3D THỜI GIAN THỰC',
    sceneSubtitle: 'KÉO ĐỂ XOAY · CUỘN ĐỂ PHÓNG TO · GIÁM SÁT DAO ĐỘNG TẦN SỐ & QUÁ TẢI ĐƯỜNG DÂY',
    sceneFreqNadir: 'TẦN SỐ ĐÁY',
    sceneBessFcr: 'BESS FCR',
    sceneVsgActive: 'VSG KÍCH HOẠT (<140MS)',
    sceneBypassed: 'ĐANG TẮT',
    legendSolarSub: 'ĐIỆN MẶT TRỜI & TRẠM 345KV',
    legendBess: 'PIN MEGAPACK BESS FCR',
    legendNominal: 'ỔN ĐỊNH / ĐIỆN GIÓ / AI DC',
    legendOverload: 'QUÁ TẢI / SỰ CỐ N-1',
    oscTitle: 'DAO ĐỘNG KÝ TẦN SỐ 50.00 HZ (PHƯƠNG TRÌNH SWING)',
    oscSubtitle: '2H · df/dt = f0 · (Pm - Pe) / S_base - D · delta_f · SA THẢI UFLS < 49.20 HZ · QUÁ TẦN > 50.80 HZ',
    oscLegendFreq: 'TẦN SỐ LƯỚI THỰC TẾ (HZ)',
    oscLegendBess: 'CÔNG SUẤT QUÁN TÍNH ẢO BESS (MW)',
    oscLegendGhost: 'ĐƯỜNG CƠ SỞ KHÔNG CÓ BESS',
    oscOverFreqLabel: 'NGẮT QUÁ TẦN (50.80 HZ)',
    oscUflsLabel: 'SA THẢI UFLS (49.20 HZ)',
    oscNominalLabel: 'ĐỊNH MỨC 50.00 HZ',
    corridorTitle: 'TẢI NHIỆT 6 ĐƯỜNG DÂY TRUYỀN TẢI 5-BUS (DC-OPF / LODF)',
    corridorAllEnergized: 'CẢ 6 ĐƯỜNG DÂY ĐANG ĐÓNG ĐIỆN',
    corridorActiveFault: 'SỰ CỐ N-1 ĐANG KÍCH HOẠT',
    thLineId: 'MÃ ĐƯỜNG DÂY',
    thCorridor: 'TUYẾN TRUYỀN TẢI',
    thFlowCap: 'LƯU LƯỢNG / ĐỊNH MỨC',
    thThermalLoad: 'MANG TẢI NHIỆT',
    thBreaker: 'MÁY CẮT',
    actionTitle: 'TIÊM SỰ CỐ & CAN THIỆP ĐIỀU TẦN FCR',
    actionSubtitle: 'THAO TÁC SCADA 1-CHẠM',
    btnFcrEngaged: 'QUÁN TÍNH ẢO BESS FCR: ĐÃ KÍCH HOẠT',
    btnFcrEngage: 'KÍCH HOẠT QUÁN TÍNH ẢO BESS FCR',
    btnTripN1: 'CẮT ĐƯỜNG DÂY LIÊN KẾT N-1 (-260MW)',
    btnInjectAi: 'TIÊM XUNG TẢI AI DC (+350MW)',
    btnCloudFront: 'MÂY CHE QUANG ĐIỆN (-200MW)',
    btnRestoreNominal: 'KHÔI PHỤC ĐỊNH MỨC 50.00 HZ',
    presetTitle: 'KỊCH BẢN SỰ CỐ SCADA CHUẨN',
    presetSubtitle: '5 BÀI TOÁN KIỂM ĐỊNH',
    presetLoad: 'NẠP',
    sliderPanelTitle: 'THÔNG SỐ NGUỒN DER & QUÁN TÍNH LƯỚI',
    sliderPanelSubtitle: 'GIẢI TỨC THỜI PHƯƠNG TRÌNH SWING',
    sliderDisturbance: 'BIÊN ĐỘ NHIỄU CÔNG SUẤT',
    sliderBessRating: 'CÔNG SUẤT BESS MEGAPACK',
    sliderInitialSoc: 'MỨC PIN BESS BAN ĐẦU [10-95%]',
    sliderVirtualInertia: 'QUÁN TÍNH ẢO BESS H_SYN',
    sliderEvV2g: 'ĐỘI XE EV V2G HỖ TRỢ',
    offline: 'NGOẠI TUYẾN',
    duckProfitLabel: 'LỢI NHUẬN CHÊNH GIÁ BESS 24H',
    duckPeakShavingLabel: 'CẮT ĐỈNH TẢI BUỔI TỐI',
    duckCo2Label: 'GIẢM PHÁT THẢI CO2 TUA-BIN KHÍ',
    duckSocBandLabel: 'BIÊN AN TOÀN PIN SOC [10-95%]',
    duckChartTitle: 'ĐƯỜNG CONG VỊT 24 GIỜ, GIÁ BIÊN LMP & TỐI ƯU HÓA BELLMAN DP',
    duckChartSubtitle: 'CHỌN HOẶC RÊ CHUỘT VÀO TỪNG GIỜ ĐỂ XEM LỊCH SẠC/XẢ TỐI ƯU',
    duckSocChartTitle: 'QUỸ ĐẠO MỨC PIN BESS (SOC %) // GIỚI HẠN NGHIÊM NGẶT [10%, 95%]',
    duckSocChartSubtitle: 'CHÍNH SÁCH ĐIỀU KHIỂN TỐI ƯU QUY HOẠCH ĐỘNG BELLMAN',
    duckParamsTitle: 'THÔNG SỐ ĐIỀU ĐỘ KINH TẾ',
    duckParamsSubtitle: 'TỐI ƯU BELLMAN THỜI GIAN THỰC',
    duckHourTitle: 'THÔNG SỐ ĐIỀU ĐỘ GIỜ',
    telComplianceTitle: 'MA TRẬN TUÂN THỦ IEEE 1547-2018 HẠNG III',
    telComplianceSubtitle: 'ĐỐI CHIẾU TRỰC TIẾP VỚI QUÁ ĐỘ TẦN SỐ HIỆN TẠI',
    telIecTitle: 'BẢN ĐỒ NÚT LOGIC IEC 61850-7-420',
    telExportTitle: 'XUẤT DỮ LIỆU SCADA & OPENADR 3.0',
    telExportSubtitle: 'GÓI TIN CHUẨN CÔNG NGHIỆP',
    btnCopyJson: 'SAO CHÉP JSON',
    btnDownloadJson: 'TẢI TỆP JSON',
    copiedToast: 'ĐÃ SAO CHÉP VÀO BỘ NHỚ TẠM',
    v2gKpiPower: 'CÔNG SUẤT PHÁT EV V2G (ISO 15118-20)',
    v2gKpiFloor: 'BẢO VỆ SÀN PIN DI CHUYỂN (>=60%)',
    v2gKpiOwnerPayout: 'THU NHẬP CẮT ĐỈNH MỖI CHỦ XE EV',
    v2gKpiBlackStart: 'KHỞI ĐỘNG ĐEN BỘ NGHỊCH LƯU GFM',
    v2gTimelineTitle: 'TIẾN TRÌNH KHỞI ĐỘNG ĐEN 4 GIAI ĐOẠN (0S -> 180S)',
    v2gTimelineSubtitle: 'TÁCH ĐẢO -> KÍCH TỪ MỀM -> ĐỒNG BỘ 25-SYNC -> ĐÓNG ĐỦ TẢI',
    v2gStagesTitle: 'MA TRẬN LIÊN ĐỘNG 4 GIAI ĐOẠN KHỞI ĐỘNG ĐEN (IEEE 1547 / 2030.7)',
    v2gStagesSubtitle: 'KIỂM ĐỊNH KHỞI ĐỘNG MỀM VSM & RƠ-LE ĐỒNG BỘ 25-SYNC',
    v2gPresetsTitle: 'KỊCH BẢN KIỂM THỬ V2G & KHỞI ĐỘNG ĐEN',
    v2gControlsTitle: 'THÔNG SỐ ĐỘI XE ISO 15118-20 & BESS GFM',
    v2gExportTitle: 'XUẤT BÁO CÁO JSON IEEE 1547 / ISO 15118-20',
    v2gFaultInject: 'TIÊM LỖI LỆCH PHA 25-SYNC GIAI ĐOẠN 3',
    v2gFaultClear: 'XÓA LỖI ĐỒNG BỘ (CHẾ ĐỘ CHUẨN)',
    lmpKpiSolar: 'GIÁ BIÊN NÚT ĐIỆN MẶT TRỜI (BUS2)',
    lmpKpiAi: 'GIÁ BIÊN NÚT TRUNG TÂM AI (BUS5)',
    lmpKpiCurtail: 'CÔNG SUẤT TÁI TẠO BỊ CẮT GIẢM',
    lmpKpiSavings: 'GIÁ TRỊ THU HỒI BESS HÀNG NĂM',
    lmpMapTitle: 'BẢN ĐỒ NHIỆT GIÁ NÚT LMP 5-BUS & CẮT GIẢM NĂNG LƯỢNG TÁI TẠO',
    lmpMapSubtitle: 'LMP = NĂNG LƯỢNG + NGHẼN MẠCH + TỔN THẤT BIÊN · CHỌN NÚT ĐỂ XEM PHÂN TÁCH GIÁ',
    lmpTableTitle: 'PHÂN TÁCH GIÁ NÚT LMP 5-BUS & GIÁ BÓNG NGHẼN ĐƯỜNG DÂY',
    lmpTableSubtitle: 'BẤT BIẾN CỘNG CHÍNH XÁC: LMP_i = LAMBDA_ENERGY + CONGESTION_i + LOSS_i',
    lmpSitingTitle: 'TỐI ƯU VỊ TRÍ ĐẶT BESS & GIẢI TỎA NGHẼN MẠCH',
    lmpRelocateBtn: 'DI DỜI BESS TỚI NÚT NGHẼN MẶT TRỜI (BUS2_SOLAR)',
    lmpRestoreBus4Btn: 'ĐƯA BESS VỀ TRẠM MẶC ĐỊNH (BUS4_BESS)',
    lmpControlsTitle: 'THÔNG SỐ PHÁT ĐIỆN, PHỤ TẢI & GIỚI HẠN NHIỆT DC-OPF',
    lmpExportTitle: 'XUẤT BÁO CÁO KIỂM TOÁN GIÁ NÚT LMP (JSON)',
    footerLeft: 'GRIDPULSE-VPP-ENERGY v3.0 // KIẾN TRÚC BỞI TRƯƠNG VĂN TÌNH (TVT987)',
    footerRight: 'ĐỒNG NHẤT TOÁN HỌC: LÕI .NET 10 <-> BẢN SAO TYPESCRIPT · OWASP CSP NGHIÊM NGẶT · LAZY CHUNKS',
    shortcutTitle: 'PHÍM TẮT SCADA PRO',
    shortcutTabs: 'Chuyển Tab',
    shortcutPlayPause: 'Chạy / Dừng 3D',
    shortcutResetCam: 'Đặt lại Camera',
    shortcutLang: 'Đổi EN / VI',
    shortcutLegend: 'Bảng phím tắt',
    shortcutClose: 'ESC',
  },
};
