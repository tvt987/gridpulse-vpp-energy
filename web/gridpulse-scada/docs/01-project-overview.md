# 01 // Tổng Quan Dự Án — GridPulse VPP (Project Overview)

> **Bilingual Engineering Dossier (VI / EN)** · **Repository:** `gridpulse-vpp-energy` · **Version:** v4.0 Living World SCADA / v3.0 Deterministic Physics Core · **Author:** Truong Van Tinh (`tvt987`)

---

## 1. Tóm Tắt Điều Hành / Executive Summary

### Tiếng Việt
**GridPulse VPP** là nền tảng **Bản Sao Số Nhà Máy Điện Ảo (Virtual Power Plant — VPP)** và **Hệ Thống Điều Độ SCADA Lưới Vi Mô 5-Bus 345 kV / 220 kV** kết hợp trực tiếp giữa vật lý hệ thống điện chuẩn công nghiệp và mô phỏng 3D WebGL2 tương tác thời gian thực. Hệ thống giải đồng thời các bài toán cốt lõi của lưới điện hiện đại: điều tần 50.00 Hz theo phương trình Swing với quán tính ảo BESS dưới 140 ms, tối ưu hóa cắt đỉnh đường cong vịt 24 giờ bằng Quy Hoạch Động Bellman, tổng hợp đội xe điện hai chiều EV V2G theo chuẩn ISO 15118-20, khởi động đen 4 giai đoạn bằng biến tần tạo lưới (Grid-Forming Inverter), phân tách giá nút biên Nodal LMP 5-Bus (DC-OPF) và mô hình nhiệt làm mát chất lỏng cho tổ hợp pin LFP Megapack.

Toàn bộ hạt nhân tính toán được xây dựng với độ tương đồng toán học xác định (**deterministic mathematical parity**) giữa dịch vụ backend **.NET 10 Minimal API** (`services/gridpulse-kernel-dotnet`) và bản sao số **TypeScript + React 18 + Three.js** (`web/gridpulse-scada`), được kiểm chứng chéo qua tập vector chuẩn dùng chung `tests/golden_vectors.json`.

### English
**GridPulse VPP** is a production-grade **Virtual Power Plant (VPP)** and **5-Bus 345 kV / 220 kV Regional Microgrid SCADA Digital Twin** unifying real power-systems physics with an interactive WebGL2 3D coastal power corridor. The platform solves coupled grid-operations challenges in real time: 50.00 Hz Swing-Equation frequency stabilization with sub-140 ms Grid-Forming BESS synthetic inertia, 24-hour Duck-Curve arbitrage via exact backward-induction Bellman Dynamic Programming, ISO 15118-20 bidirectional EV V2G aggregation (`2,000` to `50,000` chargers), 4-stage Grid-Forming Black-Start restoration (`0 s` to `180 s`), 5-Bus DC-OPF Nodal Locational Marginal Pricing (LMP) with curtailment recovery, and C-rate liquid-cooled LFP battery thermal modeling.

Every physics solver executes with strict deterministic parity between the compiled **.NET 10** backend kernel (`GridPulse.Core` / `GridPulse.Api`) and the browser **TypeScript** digital twin (`gridEngine.ts` / `nodalLmpEngine.ts`), verified continuously against shared cross-language golden vectors (`tests/golden_vectors.json`).

---

## 2. Bài Toán Thực Tế Trong Ngành Năng Lượng / Real-World Domain Problem

Lưới điện truyền tải và phân phối giai đoạn 2025–2030 đối mặt với bốn xung đột vật lý và kinh tế xảy ra đồng thời:

1. **Suy Giảm Quán Tính Quay & Sụp Đổ Tần Số (Rotational Inertia Erosion & RoCoF Collapse)**
   - Khi điện mặt trời (`BUS2_SOLAR`) và điện gió ngoài khơi (`BUS3_WIND`) thay thế tổ máy tua-bin đồng bộ truyền thống, quán tính hệ thống $H_{\text{sync}}$ giảm mạnh.
   - Đồng thời, các trung tâm dữ liệu AI siêu quy mô (`BUS5_AI_CAMPUS`) tạo ra xung tải bước lên tới `+350 MW` khi khởi chạy huấn luyện GPU đồng bộ, hoặc sự cố đứt đường dây liên kết `N-1` (`L1_TIELINE_NORTH`, `345 kV / 350 MW`) gây thiếu hụt công suất tức thời.
   - Tốc độ biến thiên tần số (`|RoCoF| = |df/dt|`) dễ vượt ngưỡng chịu đựng `1.00 Hz/s` của **IEEE 1547-2018**, kéo tần số xuống dưới ngưỡng sa thải phụ tải tự động **UFLS (`< 49.20 Hz`)** trước khi bộ điều tốc tua-bin khí OCGT (`tau ~ 4.2 s`) kịp phản ứng.

2. **Đường Cong Vịt 24 Giờ & Hiệu Ứng Đỉnh Hồi Phục (Duck-Curve Ramp & Rebound Peaks)**
   - Điện mặt trời dư thừa buổi trưa ép giá điện xuống thấp trong khi đỉnh tiêu thụ buổi tối (`18:00–21:00`) dựng đứng.
   - Các thuật toán kinh doanh chênh lệch giá (arbitrage) đơn giản chỉ tối đa hóa lợi nhuận thường sạc pin tối đa vào giờ thấp điểm ban đêm, vô tình tạo ra **đỉnh phụ tải thứ cấp (rebound peak)** làm quá tải đường dây phân phối.

3. **Nghẽn Truyền Tải, Giá Nút LMP Âm & Cắt Giảm Năng Lượng Tái Tạo (Thermal Congestion & Curtailment)**
   - Khi `BUS2_SOLAR` phát `310 MW` qua nhánh xuất tuyến `L2_SOLAR_FEEDER` có giới hạn nhiệt `190 MW`, phần năng lượng `120 MW` bị mắc kẹt không thể truyền sang trung tâm phụ tải `BUS5_AI_CAMPUS`.
   - Giá biên nút tại `BUS2_SOLAR` rơi xuống sàn cắt giảm giá âm (`<= -$18.00/MWh`, mặc định `-$24.00/MWh`), trong khi `BUS5_AI_CAMPUS` phải mua điện với mức giá nghẽn rất cao. Đặt pin BESS ở sai nút (`BUS4_BESS_DEFAULT`) không giải quyết được điểm nghẽn phía thượng nguồn.

4. **Tổng Hợp EV V2G Không Gây Lo Âu Hành Trình & Khởi Động Đen Không Lưới (Safe V2G & Dark-Bus Black-Start)**
   - Huy động hàng chục nghìn bộ sạc EV hai chiều mà không có sàn bảo vệ mức pin khởi hành sẽ làm mất niềm tin chủ xe.
   - Khi mất điện diện rộng (`0.00 Hz`, `0.00 pu`), các biến tần bám lưới (Grid-Following) không thể tự đóng điện; lưới vi mô cần biến tần tạo lưới (Grid-Forming VSM) để kích từ mềm, kìm dòng xung kích máy biến áp (`<= 1.45 pu`) và đồng bộ pha qua rơ-le `25-SYNC` (`|delta_theta| <= 5.0 deg`).

---

## 3. Mục Tiêu Hệ Thống & Năng Lực Cốt Lõi / System Goals & Flagship Capabilities

| Phân Hệ / Subsystem | Năng Lực Kỹ Thuật Cốt Lõi / Flagship Capability | Chuẩn Công Nghiệp / Standards |
| :--- | :--- | :--- |
| **50.00 Hz Swing ODE & VSG FCR** | Giải phương trình Swing với bước con `0.025 s`, điều khiển quán tính ảo BESS phản hồi `< 140 ms`, bảo vệ SoC cứng `[10%, 95%]` | IEEE 1547-2018 Cat III, ENTSO-E FCR |
| **5-Bus DC-OPF / N-1 LODF** | Mô phỏng sự cố đứt dây `L1_TIELINE_NORTH` trên 6 tuyến truyền tải, so sánh trực tiếp kịch bản Có BESS vs. Không BESS | NERC N-1, DC-OPF / LODF |
| **BESS C-Rate Thermal & Merit-Order** | Tính tổn thất ohmic, nhiệt độ cực đại cell LFP (`42 C` derating, `52 C` trip), hệ số lão hóa Arrhenius và thứ tự phát điện LCOE | Liquid-Cooled LFP BMS Envelope |
| **24h Duck-Curve Bellman DP** | Quy hoạch động ngược chính xác trên `86` trạng thái SoC x `24` giờ, ràng buộc bền vững chu kỳ `SoC(24) >= SoC(0)` và phạt nghẽn bậc hai | Closed-Cycle Economic Dispatch |
| **EV V2G & 4-Stage GFM Black-Start** | Điều phối `2,000–50,000` bộ sạc EV với sàn `SoC >= 60.0%`, chia doanh thu `78% / 22%`, chuỗi khởi động đen 4 bước `0 s -> 180 s` | ISO 15118-20, IEEE 2030.7, 25-SYNC |
| **5-Bus Nodal LMP & BESS Siting** | Phân tách cộng chính xác `LMP = Energy + Congestion + Loss`, bản đồ nhiệt 5-Bus, tối ưu di dời BESS 1-chạm sang `BUS2_SOLAR` | Wholesale ISO/RTO Nodal LMP |
| **SCADA Interoperability Export** | Xuất trực tiếp gói tin `IEC 61850 SCL XML`, `OpenADR 3.0 JSON`, `IEC 61850-7-420 Snapshot` và `CSV` điều độ 24 giờ | IEC 61850-7-420, OpenADR 3.0 |

---

## 4. Thế Giới Sống 3D & Dàn Nhân Vật Vận Hành / Living World 3D Actors

Sân khấu 3D `buildMicrogridCampus.ts` + `livingMicrogridActors.ts` được dẫn dắt bởi máy trạng thái biên đạo `microgridActivityDirector.ts` (4 pha chu kỳ 9 giây/pha), biến lưới điện 5-Bus thành một hành lang năng lượng ven biển sống động:

1. **Ban Công Điều Độ SCADA & Kỹ Sư Điều Độ 3D (Elevated SCADA Balcony & Grid Operations Dispatcher)**
   - Đặt trên hai trụ móng ven biển tại tọa độ `[13.2, 6.2, 15.8]` với lan can kính an toàn trong suốt và thanh LED đồng bộ màu theo pha hoạt động.
   - Nhân vật kỹ sư điều độ 3D có cấu trúc thân-đầu-tay phân khớp, nhịp thở tự nhiên, chớp mắt chu kỳ `3.9 s`, tai nghe đàm thoại có micro cần, huy hiệu phát sáng màu ngọc lục bảo, máy tính bảng hiện trường bật lên trong pha quét nhiệt drone và cử chỉ tay biểu cảm theo từng pha (`MONITOR_SOLAR`, `SIGNAL_V2G`, `TRACK_DRONE`, `SIGNOFF_50HZ`).
   - Bàn điều độ SCADA trang bị màn hình `CanvasTexture` (`512x256`) hiển thị sóng sin `50.00 Hz`, đường cong tham chiếu PV, biểu đồ cột tải 4 nguồn (`PV`, `V2G`, `WND`, `BES`) và vòng khóa đồng bộ nổi phía trên.

2. **Đại Lộ Lưới Thông Minh, Trạm Sạc V2G 3 Khoang & Đội Xe EV (Smart-Grid Boulevard, 3-Bay V2G Hub & EV Fleet)**
   - Nằm trên trục tầm nhìn trung tâm giữa `BUS2 Solar`, `BUS1 Substation`, `BUS4 BESS` và `BUS5 AI Campus` với vạch dẫn hướng phát sáng dạng `InstancedMesh`.
   - Gồm **4 xe điện** (3 xe EV hỗ trợ đấu nối tự động vào 3 khoang sạc nhanh V2G và 1 xe trung chuyển chạy liên tục). Trong pha **V2G Peak Shave**, 3 xe EV cập bến và phóng **3 vòng cung năng lượng màu xanh ngọc** kèm 18 gói xung năng lượng trực tiếp tới 3 máy biến áp trạm `BUS1`.

3. **Drone Bốn Cánh Quét Nhiệt Đường Dây Cao Thế (Thermal Line-Inspection Quad-Drone)**
   - Cấu trúc khung carbon 4 cánh xoay tốc độ cao, thân điều khiển hàng không, cụm camera nhiệt FLIR gimbal dưới bụng và nón laser quét nhiệt màu xanh lam (`AdditiveBlending`) kèm vòng chiếu định vị mặt đất/cột điện.
   - Tự động hạ độ cao từ `7.8 m` xuống `5.9 m` trong pha **Line Drone Scan** để rà soát nhiệt dọc cột cao thế khi tua-bin gió ngoài khơi tăng tốc (`1.92x`).

4. **Vòng Khóa Tần Số 50.00 Hz & Dòng Xung Công Suất Hai Chiều (50.00 Hz Stabilization Crown & Pulse Packets)**
   - Vòng hào quang kép kèm 12 đèn hiệu đồng bộ xoay phía trên trạm biến áp `BUS1` rực sáng cực đại trong pha **50.00 Hz Lock**.
   - Ba luồng hạt xung công suất `InstancedMesh` chạy dọc quỹ đạo Bezier bậc hai: **Vàng (Solar PV -> BESS/Substation)**, **Xanh Ngọc (V2G/BESS -> AI Campus)** và **Xanh Lam (Offshore Wind -> Substation/North Tie-Line)**.

---

## 5. Giá Trị Kinh Doanh & Kỹ Thuật / Business & Engineering ROI

| Chỉ Số ROI / Metric | Kết Quả Định Lượng Trong GridPulse VPP / Verified Quantitative Impact |
| :--- | :--- |
| **Ngăn Chặn Mất Điện Diện Rộng (Blackout Avoidance)** | Giữ tần số đáy trên ngưỡng UFLS `49.20 Hz` và `|RoCoF| <= 1.00 Hz/s` ngay khi xảy ra xung tải AI `+350 MW` hoặc đứt dây `N-1 345 kV` nhờ BESS FCR `< 140 ms`. |
| **Thu Hồi Cắt Giảm Tái Tạo (Curtailment Recovery)** | Di dời 1-chạm tổ hợp BESS từ `BUS4` sang `BUS2_SOLAR_CONGESTED` xóa hoàn toàn `120 MW -> 0 MW` cắt giảm điện mặt trời, kéo giá nút từ `-$24.00/MWh` về `+$96+/MWh` và thu hồi hơn `$16M/năm` (`1,400` giờ cao điểm nghẽn/năm). |
| **Kinh Doanh Chênh Lệch Giá Bền Vững (Closed-Cycle Arbitrage)** | Quy hoạch động Bellman loại bỏ đỉnh hồi phục ban đêm, cắt trên `100 MW` đỉnh phụ tải buổi tối và đảm bảo bảo toàn dung lượng cuối ngày `SoC(24) >= SoC(0)`. |
| **Kinh Tế Chia Sẻ EV V2G (Prosumer V2G Economics)** | Phân bổ minh bạch `78%` doanh thu cắt đỉnh cho chủ xe EV và `22%` biên lợi nhuận điều phối VPP sau khi trừ hao mòn pin `$18.00/MWh` và tổn thất sạc lại (`85%`), đồng thời khóa cứng sàn pin khởi hành `>= 60.0%`. |
| **Hiệu Quả Triển Khai & Tích Hợp SCADA** | Kiến trúc đồng nhất `.NET 10 <-> TypeScript` giúp triển khai bản demo web tĩnh không cần server tốn chi phí trên GitHub Pages, trong khi sẵn sàng kết nối vận hành thực qua REST API chuẩn OpenAPI 3.1.0 và xuất trực tiếp `IEC 61850 SCL XML` / `OpenADR 3.0`. |
