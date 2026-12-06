# 02 // Hướng Dẫn Sử Dụng — GridPulse VPP SCADA (User Guide)

> **Bilingual Interactive Walkthrough (VI / EN)** · **Scope:** 3D Microgrid Stage, Living World Choreography, SCADA Command Rail, 50.00 Hz Swing Equation, IEEE 1547-2018 & 5 Deep Labs

---

## 1. Khởi Động Nhanh & Thanh Tiêu Đề SCADA / Quick Start & Masthead Bar

### Tiếng Việt
Ngay khi mở ứng dụng **GridPulse VPP**, giao diện chia làm ba khu vực chức năng rõ ràng:
1. **Thanh Tiêu Đề SCADA (Top Masthead)**: Hiển thị 4 chỉ số sống theo thời gian thực gồm `NADIR` (tần số đáy Hz), `|ROCOF|` (tốc độ biến thiên tần số cực đại Hz/s), `BESS FCR` (công suất phát quán tính ảo đỉnh MW), `SOC / TEMP` (mức pin cuối chu kỳ & nhiệt độ cực đại cell LFP), huy hiệu trạng thái hệ thống (`NOMINAL`, `STABILIZED_FCR`, `FREQUENCY_WARNING`, `UFLS_TRIP`, `OVER_FREQ_TRIP`), nút mở **Tài Liệu Dự Án (`Docs & Tech`)**, chuyển đổi song ngữ **`EN / VI`** và nút mở bảng phím tắt **`?`**.
2. **Không Gian Tác Nghiệp Trên Nếp Gấp (Above-the-Fold Hero Workspace)**: Sân khấu 3D WebGL2 lưới vi mô 5-Bus chiếm phần lớn màn hình bên trái, đi kèm thanh điều khiển SCADA gắn cố định bên phải (`SCADA Command Rail`).
3. **Phòng Thí Nghiệm Kỹ Thuật Chuyên Sâu (Below-the-Fold Deep Workbench)**: Chứa 5 phân hệ mô phỏng chuyên sâu (`01` đến `05`), đồng bộ trực tiếp với mọi tương tác trên sân khấu 3D.

### English
On launch, **GridPulse VPP** opens into a three-zone industrial SCADA workstation:
1. **Compact SCADA Masthead**: Displays live `NADIR` (Hz), `|ROCOF|` (Hz/s), `BESS FCR` (MW), `SOC / TEMP` (`%` & `C`), stability status badge, the interactive **Docs & Tech** dossier launcher, the **`EN / VI`** bilingual switcher, and the **`?`** shortcuts legend trigger.
2. **Above-the-Fold Hero Workspace**: Persistent 3D WebGL2 5-Bus Regional Microgrid campus on the left paired with the docked zero-ellipsis **SCADA Command Rail** on the right.
3. **Deep Engineering Workbench**: Five coupled analytical laboratories below the fold (`SWING_OPF`, `DUCK_CURVE`, `V2G_BLACKSTART`, `NODAL_LMP`, `TELEMETRY`) sharing live state with the 3D scene.

---

## 2. Điều Khiển Sân Khấu 3D & Góc Máy / 3D Microgrid Stage & Camera Presets

### 6 Góc Máy Cài Sẵn (Camera Presets — Top-Right Stage HUD)

| Nút Góc Máy / Button | Mã / Mode | Vị Trí Quan Sát & Mục Đích / Vantage Point & Engineering Focus |
| :--- | :--- | :--- |
| **Campus / Toàn Cảnh** | `HERO` | Góc nhìn toàn cảnh 5-Bus, bao quát từ trạm biến áp `345 kV`, đại lộ EV V2G, ban công kỹ sư điều độ tới tua-bin gió ngoài khơi. |
| **Dispatch / Điều Độ** | `DISPATCH` | Cận cảnh ban công điều độ SCADA, kỹ sư điều độ 3D (`Grid Operations Dispatcher`) và màn hình sóng sin `50.00 Hz`. |
| **345kV** | `SWITCHYARD` | Cận cảnh trạm biến áp `BUS1`, máy cắt `52-L1`, sứ cách điện và hồ quang sự cố `PlasmaSparkArcGLSL` khi cắt đường dây N-1. |
| **BESS** | `BESS` | Cận cảnh cụm pin container Megapack `BUS4`, vòng hào quang quán tính ảo và nội thất cell LFP khi bật chế độ cắt lớp (`BESS Cutaway`). |
| **AI DC** | `AI_CAMPUS` | Cận cảnh trung tâm dữ liệu AI siêu quy mô `BUS5_AI_CAMPUS` với quạt tản nhiệt và dải đèn cảnh báo xung tải `+350 MW`. |
| **Top / Trên Cao** | `TOP` | Góc nhìn trực giao từ trên cao để quan sát toàn bộ cấu trúc 6 hành lang truyền tải 5-Bus và luồng hạt công suất. |

### Thao Tác Chuột & Tương Tác Trực Tiếp 3D (Direct 3D Interaction)
- **Xoay góc nhìn (Orbit)**: Nhấn giữ và kéo chuột trái trên khung hình 3D.
- **Thu phóng (Zoom)**: Nhấn giữ `Ctrl` / `Meta` / `Alt` + cuộn chuột (hoặc bấm nút `+` / `-` trên thanh HUD). Cuộn chuột thông thường không giữ phím sẽ cuộn trang mượt mà mà không bị kẹt trên canvas (Rule 12 anti-scroll-trap).
- **Chú thích động khi rê chuột (Hover-Only 3D Callouts)**: Đưa con trỏ qua từng công trình để xem thẻ thông số live (không gây rối nhãn cố định).
- **Click Trực Tiếp Vào 3D Để Biến Đổi Trạng Thái (Click-to-Mutate)**:
  - Click **`L1_TIELINE` / `BUS1_SUB`**: Cắt hoặc đóng lại sự cố đứt đường dây liên kết `L1_TIELINE_NORTH` (`N-1`).
  - Click **`BUS2_SOLAR`**: Bật/tắt đám mây che phủ làm sụt `-200 MW` điện mặt trời (`SOLAR_CLOUD_FRONT`).
  - Click **`BUS3_WIND`**: Chuyển sang chế độ tách đảo & khởi động đen `GFM Black-Start`.
  - Click **`BUS4_BESS`**: Bật/tắt chế độ điều tần quán tính ảo `BESS FCR (<140ms)`.
  - Click **`BUS5_AI_CAMPUS`**: Tiêm xung tải bước trung tâm dữ liệu AI `+350 MW`.
- **Nút `BESS Cutaway / Cắt BESS`**: Kích hoạt mặt phẳng cắt ngang `SectionCutawayGLSL` xuyên vỏ container Megapack để lộ các giá đỡ cell LFP đổi màu theo nhiệt độ thực tế (`< 35 C` xanh ngọc, `35–46 C` vàng hổ phách, `>= 46 C` đỏ cảnh báo).
- **Nút FPS Telemetry (`60 FPS · ... | GPU/SW`)**: Click (hoặc bấm phím `Space`) để tạm dừng / chạy tiếp hoạt ảnh sân khấu 3D.

---

## 3. Thanh Biên Đạo Thế Giới Sống & Kỹ Sư Điều Độ / Living World Choreography & Grid Operations Dispatcher

Thanh **`VPP LIVING DISPATCH / ĐIỀU ĐỘ LƯỚI SỐNG`** ở cạnh dưới sân khấu 3D cho phép bạn chuyển thủ công giữa **4 pha vận hành thực tế** hoặc bật chế độ tự động luân chuyển (**`Auto: ON / OFF`**, `9.0 s` mỗi pha). Hãy chuyển góc máy sang **`Campus`** hoặc **`Dispatch`** để quan sát rõ phản ứng đồng bộ của **Grid Operations Dispatcher** và toàn bộ lưới:

| Pha / Phase | Mã & Màu Nhấn | Cử Chỉ Kỹ Sư Điều Độ (Dispatcher Gesture) | Hoạt Động Đồng Bộ Trên Lưới 3D / Live 3D Microgrid Choreography |
| :--- | :--- | :--- | :--- |
| **01 · Solar Surplus** (`Dư Công Suất Nắng`) | `SOLAR_SURPLUS` · `#f59e0b` | `MONITOR_SOLAR`: Quan sát bàn SCADA, tay trái hiệu chỉnh bảng điều khiển, tay phải hướng về cánh đồng pin PV. | Luồng hạt xung vàng tăng tối đa (`solarFlowIntensity: 1.0`, tốc độ `1.45x`) nạp từ `BUS2_SOLAR` sang `BUS4_BESS` và trạm `BUS1`; 4 xe EV di chuyển nhịp nhàng trên đại lộ thông minh. |
| **02 · V2G Peak Shave** (`Xả Pin EV Cắt Đỉnh`) | `V2G_PEAK_SHAVE` · `#10b981` | `SIGNAL_V2G`: Đưa tay phát lệnh điều độ xả ngược công suất về phía trạm sạc V2G 3 khoang. | 3 xe EV tự động rẽ vào 3 khoang sạc nhanh V2G (`v2gDockTarget: 1.0`), phóng **3 vòng cung năng lượng xanh ngọc** kèm 18 gói xung trực tiếp về máy biến áp trạm biến áp `BUS1` để cắt đỉnh tải. |
| **03 · Line Drone Scan** (`Drone Quét Nhiệt Đường Dây`) | `LINE_DRONE_SCAN` · `#06b6d4` | `TRACK_DRONE`: Nâng máy tính bảng hiện trường màu xanh lam (`rightTabletMesh`) theo dõi luồng nhiệt FLIR trực tiếp. | Quad-drone hạ độ cao xuống `5.9 m`, mở rộng nón laser quét nhiệt xanh lam dọc các cột cao thế `345 kV / 220 kV` trong khi 5 tua-bin gió ngoài khơi tăng tốc (`1.92x`). |
| **04 · 50.00 Hz Lock** (`Ổn Định Tần Số 50Hz`) | `FREQ_LOCK_50HZ` · `#34d399` | `SIGNOFF_50HZ`: Xác nhận hoàn tất cân bằng lưới, thanh LED ban công và vòng hào quang bàn SCADA khóa xanh ngọc. | Vòng khóa tần số kép và 12 đèn hiệu đồng bộ trên đỉnh trạm `BUS1` rực sáng cực đại (`freqLockCrownIntensity -> 1.0`), đồng hồ điều độ giữ cứng **`50.00 Hz`**. |

> **Mẹo thực hành / Pro Tip:** Bấm vào bất kỳ nút pha nào (`Solar Surplus`, `V2G Peak Shave`, `Line Drone Scan`, `50.00 Hz Lock`) sẽ tạm tắt chế độ tự động (`Auto: OFF`) để bạn quan sát lâu tùy thích. Bấm **`Auto: OFF -> Auto: ON`** để tiếp tục chu trình tuần hoàn 36 giây.

---

## 4. Thanh Điều Khiển SCADA Bên Phải / Right Docked SCADA Command Rail

1. **Ánh Sáng & Hành Lang Bầu Trời (`SKY CORRIDOR`)**:
   - Chọn nhanh 4 mốc thời gian trong ngày: **`06:15 Dawn`**, **`12:30 Noon`**, **`17:45 Dusk`** (mặc định), **`21:00 Night`**, hoặc kéo thanh trượt liên tục từ `0.00h` đến `23.75h`. Hệ thống `SkyDiurnalPMREM` tự động cập nhật góc mặt trời, bản đồ phản xạ môi trường IBL, bóng đổ và sương mù khí quyển.
2. **Thao Tác Can Thiệp 1-Chạm (`SCADA INTERVENTION`)**:
   - **`BESS FCR (<140MS)`**: Bật/tắt đồng thời quán tính ảo BESS và đội xe EV V2G; hiển thị thời gian đáp ứng thực (ví dụ `65ms` hoặc `OFF`).
   - **`Inject N-1 Fault`**: Cắt đường dây `L1_TIELINE_NORTH` (`260 MW` nhập khẩu) ở trạng thái không có BESS để kiểm chứng kịch bản sụp tần số và quá tải tuyến dự phòng, sau đó bật lại `BESS FCR` để thấy hệ thống cứu lưới tức thì.
   - **`AI Surge +350MW`**: Tiêm xung phụ tải trung tâm dữ liệu AI `+350 MW` ở trạng thái chưa bảo vệ, chuyển camera tới `AI_CAMPUS`.
   - **`Cloud -200MW PV`**: Kích hoạt mặt trận mây che di chuyển trên `BUS2_SOLAR`, giảm đột ngột `200 MW` quang năng.
   - **`GFM Black-Start`**: Chuyển sang kịch bản tách đảo khởi động đen và mở tự động phân hệ `03 // GFM Black-Start & 50k EV V2G`.
   - **`BESS Cutaway`** & **`Restore 50Hz`**: Bật cắt lớp tổ hợp pin hoặc khôi phục toàn bộ lưới về kịch bản cân bằng định mức `50.00 Hz`.
3. **Chỉ Số Nhiệt LFP & LCOE (`THERMAL & LCOE`)**:
   - Theo dõi trực tiếp tốc độ xả `C-RATE`, nhiệt độ đỉnh `CELL PEAK (C)`, giá thành điện hỗn hợp `LCOE ($/MWh)` và lợi nhuận arbitrage thường niên `ARB PNL ($M/yr)`.
4. **5 Thanh Trượt Vật Lý Thời Gian Thực (`DER & INERTIA`)**:
   - `Disturbance MW` (`0–420 MW`): Biên độ nhiễu sự cố.
   - `BESS Power MW` (`50–450 MW`): Công suất định mức biến tần Megapack.
   - `Initial SoC %` (`10–95%`): Mức pin ban đầu (kéo về `10%` để kiểm chứng biên an toàn BMS tự khóa công suất xả bằng `0 MW`).
   - `Virtual H_syn` (`0.5–8.0 s`): Hằng số quán tính ảo do biến tần tạo lưới tổng hợp.
   - `Ambient Temp` (`15–44 C`): Nhiệt độ môi trường tác động trực tiếp lên `BessThermalModel` và màu sắc giá đỡ cell LFP trong mô hình 3D.

---

## 5. Quy Trình Thực Hành 5 Phòng Thí Nghiệm Chuyên Sâu / 5 Deep Engineering Labs Walkthrough

### Lab 01 — Phương Trình Swing 50.00 Hz, IEEE 1547-2018, N-1 OPF & Nhiệt BESS (`SWING_OPF`)
- **Dao Động Ký Tần Số 50.00 Hz (`FrequencyOscilloscope`)**: Quan sát nghiệm phương trình vi phân Swing:
  ```text
  2 * (H_sync + H_syn_active) * (df/dt) = f0 * (Pm - Pe) / S_base - D * (f - f0)
  ```
- **Kiểm Chứng Chuẩn IEEE 1547-2018 Hạng III**:
  - Ngưỡng an toàn tần số làm việc bình thường: `49.50 Hz` đến `50.50 Hz`.
  - Ngưỡng sa thải phụ tải dưới tần số (**UFLS Trip**): `< 49.20 Hz`.
  - Ngưỡng cắt bảo vệ quá tần số (**Over-Freq Trip**): `> 50.80 Hz`.
  - Ngưỡng chịu đựng tốc độ biến thiên tần số (**RoCoF Withstand**): `|df/dt| <= 1.00 Hz/s`.
  - Đường nét đứt màu xám (**Unprotected Baseline**) cho phép so sánh trực quan biên độ cứu lưới khi bật vs. tắt `BESS FCR`.
- **Bảng 6 Hành Lang Truyền Tải (`DC-OPF / LODF`)**, **Bảng Merit-Order LCOE** (`SOLAR_PV $24`, `OFFSHORE_WIND $38`, `MEGAPACK_BESS`, `TIELINE_IMPORT $78`, `GAS_PEAKER_OCGT`) và **Bảng Nhiệt LFP** (`DERATING > 42 C`, `THERMAL_TRIP >= 52 C`).

### Lab 02 — Đường Cong Vịt 24 Giờ & Quy Hoạch Động Bellman (`DUCK_CURVE`)
- Điều chỉnh đỉnh công suất Solar PV, phụ tải AI Data Center và dung lượng BESS để tái giải tức thì bài toán **Bellman Dynamic Programming** trên `86` mức SoC (`10%–95%`).
- Click/hover từng giờ `00:00–23:00` để xem quyết định sạc/xả tối ưu, mức tiết giảm phát thải `CO2` (`0.42 tCO2/MWh` tua-bin khí) và đường quỹ đạo SoC bảo toàn chu kỳ `SoC(24) >= SoC(0)`.

### Lab 03 — Tổng Hợp EV V2G (ISO 15118-20) & Khởi Động Đen 4 Giai Đoạn (`V2G_BLACKSTART`)
- Điều chỉnh quy mô đội xe từ `2,000` đến `50,000` bộ sạc, tỷ lệ tham gia và sàn pin khởi hành (`>= 60.0%`, không bao giờ vi phạm `SocFloorViolated === false`).
- Quan sát đồ thị SVG 37 điểm (`0 s -> 180 s`) đi qua 4 bước liên động: `S1 ISLANDING (0–15s)` -> `S2 SOFT_START_ENERGIZATION (15–45s, inrush <= 1.45 pu)` -> `S3 FEEDER_SYNCHRONIZATION (45–105s, rơ-le 25-SYNC |delta_theta| <= 5.0 deg)` -> `S4 FULL_LOAD_PICKUP (105–180s)`.
- Bấm **`INJECT STAGE-3 25-SYNC FAULT`** để tiêm lỗi lệch pha `8.4 deg` và kiểm chứng cơ chế giữ đảo an toàn (`PARTIAL_ISLAND_HOLD`).

### Lab 04 — Bản Đồ Nhiệt Giá Nút LMP 5-Bus & Tối Ưu Vị Trí BESS (`NODAL_LMP`)
- Kiểm tra bất biến cộng chính xác tại cả 5 nút: `LMP_i = Energy + Congestion_i + Loss_i`.
- Ở cấu hình mặc định (`BUS2_SOLAR` phát `310 MW`, giới hạn tuyến `L2_SOLAR_FEEDER` là `190 MW`), quan sát `BUS2_SOLAR` bị cắt giảm `120 MW` với giá âm `<= -$18/MWh`.
- Bấm **`RELOCATE BESS TO BUS2_SOLAR`** để di dời tổ hợp pin sang thượng nguồn điểm nghẽn: cắt giảm tái tạo giảm tức thì từ `120 MW -> 0 MW`, giá nút `BUS2` khôi phục dương và hiển thị giá trị tiết kiệm thường niên (`$M/yr`).

### Lab 05 — Ma Trận Tuân Thủ IEEE 1547 & Xuất Gói Tin SCADA (`TELEMETRY`)
- Chọn một trong 4 định dạng đầu ra chuẩn công nghiệp (`IEC 61850 SCL XML`, `OpenADR 3.0 JSON`, `IEC 61850-7-420 Snapshot JSON`, `24h Dispatch CSV`) rồi bấm **`COPY PAYLOAD`** hoặc **`DOWNLOAD`** để tải tệp tin kiểm toán máy đọc được.

---

## 6. Bảng Phím Tắt Nhanh / Keyboard Shortcuts Reference

| Phím / Key | Chức Năng / Action | Ghi Chú An Toàn / Guard |
| :--- | :--- | :--- |
| `1` – `5` | Chuyển nhanh giữa 5 phòng thí nghiệm chuyên sâu (`SWING_OPF` .. `TELEMETRY`) | Tự động bỏ qua khi con trỏ đang nhập trong `INPUT` / `TEXTAREA` / `SELECT` |
| `Space` | Tạm dừng / Tiếp tục mô phỏng sân khấu 3D WebGL2 | Cập nhật trạng thái tức thì trên nút FPS |
| `R` | Đặt lại góc máy 3D về chế độ `HERO` và tắt `BESS Cutaway` | Xóa góc xoay orbit & mức thu phóng |
| `L` | Chuyển đổi nhanh ngôn ngữ hiển thị `EN <-> VI` | Đồng bộ cả HUD 3D, bảng thông số và Docs Reader |
| `?` | Mở / Đóng bảng chú thích phím tắt SCADA | Hoạt động ngoài ô nhập liệu |
| `Esc` | Đóng cửa sổ `Docs & Tech` hoặc bảng phím tắt đang mở | Tự động khôi phục luồng WebGL nền (`tvt:pause-bg-webgl: false`) |
