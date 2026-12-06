# 03 // Công Nghệ Bên Trong — Kiến Trúc & Ngăn Xếp Kỹ Thuật (Tech Stack & Architecture)

> **Bilingual System Architecture Specification (VI / EN)** · **Parity:** `.NET 10` Minimal API `<->` `React 18 + Three.js` Twin · **Hardening:** 60 FPS SwiftShader Anti-Lag, 0 PointLights, Strict OWASP CSP

---

## 1. Ngăn Xếp Công Nghệ Chính Xác / Verified Technology Stack

### Frontend SCADA & 3D Digital Twin (`web/gridpulse-scada/package.json`)

| Thành Phần / Layer | Công Nghệ & Phiên Bản Chính Xác / Exact Package & Version | Vai Trò Trong Dự Án / Architectural Role |
| :--- | :--- | :--- |
| **UI Framework** | `react ^18.3.1`, `react-dom ^18.3.1` | Giao diện SCADA phản ứng nhanh, `React.lazy` + `Suspense` chunk splitting, không phụ thuộc UI framework nặng |
| **3D Graphics Engine** | `three ^0.170.0`, `@types/three ^0.170.0` | Kết xuất WebGL2 hành lang năng lượng 5-Bus, 8 shader GLSL tùy biến, vật liệu PBR sinh thủ tục và dàn nhân vật sống |
| **Language & Type Safety** | `typescript ^5.7.2` (`ES2022`, `strict: true`, `noUnusedLocals`, `noUnusedParameters`) | Kiểu tĩnh chặt cho toàn bộ công thức vật lý, giao thức xuất SCADA và đồ họa WebGL |
| **Build & Bundler** | `vite ^6.0.6`, `@vitejs/plugin-react ^4.3.4` | Đóng gói `base: './'`, chia chunk tường minh theo phân hệ và nhập trực tiếp tài liệu Markdown qua `?raw` |
| **Frontend Testing** | `vitest ^2.1.8` (runtime `v2.1.9`) | Hơn 108 bài kiểm thử đơn vị, đối chiếu Golden Vectors, biên đạo Living World và khóa hồi quy Wave 9/11 |

### Backend Physics Kernel (`services/gridpulse-kernel-dotnet/`)

| Thành Phần / Layer | Công Nghệ & Phiên Bản Chính Xác / Exact Package & Version | Vai Trò Trong Dự Án / Architectural Role |
| :--- | :--- | :--- |
| **Runtime & SDK** | `.NET 10` (`net10.0`, `Nullable: enable`, `TreatWarningsAsErrors: true`) | Biên dịch lõi tính toán vật lý hiệu năng cao, zero warning tolerance |
| **Web API & Contract** | ASP.NET Core Minimal API, `Microsoft.AspNetCore.OpenApi 10.0.12`, OpenAPI `3.1.0` (`openapi/openapi.yaml`) | Phơi bày 8 điểm cuối REST chuẩn hóa với kiểm tra biên đầu vào chặt chẽ (`HTTP 400`) |
| **Backend Testing** | `xunit 2.9.3`, `xunit.runner.visualstudio 3.1.4`, `Microsoft.AspNetCore.Mvc.Testing 10.0.0`, `Microsoft.NET.Test.Sdk 17.14.1`, `coverlet.collector 6.0.4` | Kiểm thử vật lý độc lập, tích hợp HTTP bằng `WebApplicationFactory` và đối chiếu `golden_vectors.json` |
| **Container & CI/CD** | Multi-stage `Dockerfile`, `docker-compose.yml`, GitHub Actions (`Node 22` + `.NET 10.0.x`) | Kiểm thử `.NET 10` trước, tiếp nối `npm test` + `npm run build` và triển khai tự động lên GitHub Pages |

---

## 2. Kiến Trúc Monorepo & Đồng Nhất Hai Môi Trường / Monorepo & Dual-Runtime Parity Architecture

```text
gridpulse-vpp-energy/
├── tests/golden_vectors.json                    # Single Source of Truth (GRIDPULSE-VPP-GOLDEN-VECTORS-V1)
├── openapi/openapi.yaml                         # OpenAPI 3.1.0 REST Contract
├── docs/                                        # 4 Standalone Bilingual Docs + ADR-001, ADR-002, ADR-003
├── services/gridpulse-kernel-dotnet/
│   ├── src/GridPulse.Core/
│   │   ├── Models/GridModels.cs                 # Immutable request/response records & IEEE/ISO constants
│   │   └── Physics/
│   │       ├── SwingEquationEngine.cs           # 50.00 Hz Swing ODE (dt=0.05s, 2x sub-stepping = 0.025s)
│   │       ├── ContingencyAnalyzer.cs           # 5-Bus 6-corridor N-1 DC-OPF / LODF analysis
│   │       ├── EconomicDispatchOptimizer.cs     # 24h x 86-SoC exact backward-induction Bellman DP
│   │       ├── V2gBlackStartEngine.cs           # ISO 15118-20 V2G (2k-50k EVs) & 4-stage GFM Black-Start
│   │       ├── NodalLmpEngine.cs                # 5-Bus LMP = Energy + Congestion + Loss & BESS siting
│   │       ├── BessThermalModel.cs              # C-Rate ohmic loss, chiller heat balance & Arrhenius wear
│   │       └── MeritOrderDispatchEngine.cs      # Merit-order stack, blended LCOE & annualized PnL
│   ├── src/GridPulse.Api/Program.cs             # 8 Minimal API endpoints (/health + 7 POST /api/v1/grid/*)
│   └── tests/GridPulse.Tests/                   # xUnit Physics + WebApplicationFactory + Golden Vector Parity
└── web/gridpulse-scada/
    ├── docs/                                    # Mirrored 4 Bilingual Markdown Docs imported via Vite ?raw
    └── src/
        ├── engines/                             # gridEngine.ts, nodalLmpEngine.ts, microgridActivityDirector.ts
        ├── graphics/                            # StudioStageRuntime, 8 GLSL shaders, Procedural PBR & PMREM, Living Actors
        ├── scene/buildMicrogridCampus.ts        # 5-Bus coastal ridge terrain, substations, PV, wind, BESS, AI DC
        ├── components/                          # Lazy MicrogridScene3D, unified WorkbenchDeep, lazy ProjectDocsDrawer
        └── i18n/translations.ts                 # Bilingual EN / VI SCADA dictionary (zero emojis)
```

### Danh Sách Điểm Cuối API Biên Dịch (`services/gridpulse-kernel-dotnet/src/GridPulse.Api/Program.cs`)

| Phương Thức / Method | Đường Dẫn / Route | Hạt Nhân Xử Lý / Core Engine |
| :--- | :--- | :--- |
| `GET` | `/health` | Trạng thái dịch vụ `3.0.0`, tần số định mức `50.0 Hz`, danh sách chuẩn tuân thủ |
| `POST` | `/api/v1/grid/simulate-swing` | `SwingEquationEngine` — Mô phỏng quá độ tần số `50.00 Hz` và đáp ứng BESS FCR |
| `POST` | `/api/v1/grid/dispatch-24h` | `EconomicDispatchOptimizer` — Tối ưu hóa lịch sạc/xả 24h bằng Bellman DP |
| `POST` | `/api/v1/grid/n1-contingency` | `ContingencyAnalyzer` — Phân tích sự cố đứt dây `N-1` trên 6 hành lang truyền tải |
| `POST` | `/api/v1/grid/v2g-blackstart` | `V2gBlackStartEngine` — Điều phối EV V2G (`2k–50k` bộ sạc, sàn `>= 60%`) & khởi động đen 4 bước |
| `POST` | `/api/v1/grid/nodal-lmp` | `NodalLmpEngine` — Phân tách giá nút LMP 5-Bus, cắt giảm tái tạo và di dời vị trí BESS |
| `POST` | `/api/v1/grid/bess-thermal` | `BessThermalModel` — Tính nhiệt độ đỉnh cell LFP, hệ số suy giảm công suất và lão hóa Arrhenius |
| `POST` | `/api/v1/grid/merit-order` | `MeritOrderDispatchEngine` — Xếp hạng phát điện chi phí biên và tính LCOE hỗn hợp |

---

## 3. Hạt Nhân Vật Lý & Tối Ưu Hóa Thực / Real Physics & Optimization Engines

1. **Phương Trình Dao Động Tần Số (Swing Equation ODE — `SwingEquationEngine.cs` / `gridEngine.ts`)**:
   - Tích phân bước cố định `dt = 0.05 s` với `2x` bước con (`0.025 s`) đảm bảo ổn định số cho mạch quán tính ảo cứng và khớp IEEE-754 binary64 giữa C# và TypeScript.
   - BESS phản hồi theo độ trễ bậc nhất `tau = 0.09 s` (tổng hợp droop tỷ lệ `-K_fcr * delta_f` và đạo hàm quán tính ảo `-K_vi * df/dt`), đạt ngưỡng kích hoạt công suất dưới `140 ms` và tự triệt tiêu công suất xả khi `SoC <= 10.0%`.
2. **Quy Hoạch Động Bellman Chính Xác (`EconomicDispatchOptimizer.cs` / `optimizeDispatch24h`)**:
   - Quy hoạch ngược trên không gian trạng thái rời rạc `86` mức SoC (`10%..95%`) x `24` giờ.
   - Gán giá trị `-Infinity` cho trạng thái cuối ngày `SoC(24) < SoC(0)` (đảm bảo kinh doanh chênh lệch giá khép kín) và bổ sung chi phí lão hóa `$1.50/MWh` cùng hàm phạt nghẽn bậc hai trên ngưỡng `70%` đỉnh phụ tải ròng để triệt tiêu đỉnh hồi phục.
3. **Phân Tách Giá Nút LMP & Giá Bóng Nghẽn (`NodalLmpEngine.cs` / `nodalLmpEngine.ts`)**:
   - Đảm bảo bất biến cộng chính xác từng nút `LMP_i = Energy + Congestion_i + Loss_i`, mô phỏng giá bóng ràng buộc nhiệt (`L2_SOLAR_FEEDER`, `L5_AI_MAIN`), sàn giá âm cắt giảm tái tạo (`<= -$18.00/MWh`) và so sánh tức thời hai kịch bản đặt BESS (`BUS4_BESS_DEFAULT` vs. `BUS2_SOLAR_CONGESTED` / `BUS5_AI_CAMPUS`).
4. **Máy Trạng Thái Biên Đạo Thế Giới Sống (`microgridActivityDirector.ts`)**:
   - Hàm thuần túy bất biến (`stepMicrogridActivityState`, `evaluateMicrogridChoreography`) kẹp bước thời gian `maxStepSec = 0.05 s`, xuất snapshot đồng bộ cho kỹ sư điều độ, 4 xe EV, quad-drone, vòng khóa 50 Hz và 3 dòng xung công suất mà không sinh rác bộ nhớ.

---

## 4. Kiến Trúc Đồ Họa WebGL2, 8 Shader GLSL & Chiến Lược Chống Lag 60 FPS / 3D Pipeline & 60 FPS SwiftShader Strategy

### 8 Shader GLSL Tùy Biến (`src/graphics/glslShaderLibrary.ts`) & PBR Thủ Tục (`proceduralPbrFoundry.ts`)
- **8 Shader GLSL**: `WaterFresnelGLSL` (sóng Gerstner giải tích 4 quãng tám + lấp lánh GGX + phản chiếu đường chân trời), `AtmosphericSkyGLSL`, `TerrainSplatFogGLSL` (địa hình `112x112` 25,088 tam giác có bóng mây động), `VolumetricFieldGLSL` (dải dòng chảy truyền tải 3 pha và mái vòm quán tính ảo BESS), `PlasmaSparkArcGLSL` (hồ quang sự cố `N-1`), `SectionCutawayGLSL` (mặt phẳng cắt lớp Megapack BESS), `InteriorParallaxGLSL`, `CausticWaterGLSL`.
- **100% Procedural PBR & `DisposableRegistry`**: Mọi vân bề mặt (bê tông kiến trúc, kim loại titan/obsidian, tấm pin mặt trời đơn tinh thể, khe tản nhiệt BESS, vách kính trung tâm dữ liệu AI) được sinh trực tiếp từ thuật toán trong bộ nhớ — **0 tệp ảnh/CDN ngoài** — và được giải phóng triệt để khi unmount.

### Chiến Lược 60 FPS & Chống Nghẽn SwiftShader (`src/graphics/studioStageRuntime.ts`)

| Cơ Chế Tối Ưu / Optimization Mechanism | Triển Khai Thực Tế Trong Mã Nguồn / Actual Codebase Implementation |
| :--- | :--- |
| **Zero PointLights Policy** | Cấm tuyệt đối `new THREE.PointLight` (khóa bởi `wave9Smoothness.test.ts`). Toàn bộ ánh sáng sử dụng `SkyDiurnalPMREM` IBL + 1 `DirectionalLight` đổ bóng + 1 `DirectionalLight` ánh trăng + 1 `HemisphereLight`. |
| **Dual-Tier GPU / SwiftShader Detection** | `detectRenderTier` phân tách `high-gpu` (DPR thích ứng `1.25` trên iGPU / `1.5` trên dGPU cùng `hwDprScale` hạ bậc động, `2048px PCFSoftShadowMap`) và `balanced-swiftshader` (`maxDpr: 1.0`, `512px PCFShadowMap`, tắt bloom). |
| **Non-Blocking WebGL2 `fenceSync`** | Trên SwiftShader, phát hành `gl2.fenceSync` + kiểm tra không chặn `clientWaitSync` (hạn `180 ms`) kết hợp nhịp giãn `130 ms` bằng `setTimeout` để không bao giờ gây nghẽn hàng đợi compositor hay ảnh chụp Playwright. |
| **Dirty-Checked Shadow Caching** | `renderer.shadowMap.autoUpdate = false`; chỉ gọi `invalidateShadows()` khi giờ chiếu sáng mặt trời (`diurnalHour`), trạng thái cắt lớp (`bessCutaway`) hoặc kích thước viewport thay đổi. |
| **Zero Per-Frame Heap Allocation & Zero `setState` in `rAF`** | Sử dụng `StageScratchPool` (`Vector3`, `Matrix4`, `Raycaster`, `Color`) cấp phát một lần duy nhất; cập nhật HUD FPS và thẻ 3D Callout trực tiếp qua DOM `ref` thay vì gọi React `setState` trong vòng lặp khung hình. |
| **Auto-Pause Lifecycle & `tvt:pause-bg-webgl`** | Tự động dừng vòng lặp WebGL về `0% GPU` khi chuyển tab (`visibilitychange`), cuộn khuất khung nhìn (`IntersectionObserver threshold: 0.05`), nhường băng thông `240 ms` khi cuộn trang (`scrollingUntilMs`), và lắng nghe sự kiện tùy biến `tvt:pause-bg-webgl` khi người dùng mở cửa sổ tài liệu `ProjectDocsDrawer`. |
| **Unified Rule 14 Telemetry** | `preserveDrawingBuffer: false` bắt buộc; `deriveRule14Fps` tính toán thống nhất FPS (`<= 60`) trực tiếp từ thời gian render CPU thực `cpuFrameMsEma`. |

---

## 5. Bảo Mật OWASP CSP & Phân Tách Gói Tải / Security Hardening & Code-Splitting

1. **Chính Sách Bảo Mật Nội Dung Nghiêm Ngặt (`web/gridpulse-scada/index.html`)**:
   ```text
   default-src 'self';
   script-src 'self';
   style-src 'self' 'unsafe-inline';
   font-src 'self';
   img-src 'self' data: blob:;
   connect-src 'self';
   object-src 'none';
   base-uri 'self';
   form-action 'self';
   ```
   Đi kèm `X-Content-Type-Options: nosniff` và `referrer: strict-origin-when-cross-origin`. Tuyệt đối không dùng `'unsafe-eval'`, không tải script/font CDN bên ngoài (`unpkg`, `jsdelivr`, `fonts.googleapis.com`), không dùng `dangerouslySetInnerHTML` hay `innerHTML` ở bất kỳ thành phần nào kể cả trình đọc Markdown `ProjectDocsDrawer`.
2. **Phân Tách Gói Tải Tối Ưu (`vite.config.ts` & `App.tsx`)**:
   - Chuẩn hóa đường dẫn Windows (`id.split('\\').join('/')`) để đảm bảo các vendor chunk không bao giờ sụp về `index.js`.
   - Chia rõ 4 nhóm tĩnh/lười: `react`, `three`, `graphics-aaa` (`MicrogridScene3D`), `workbench-deep` (trì hoãn hydrate `240 ms` sau hero paint), cộng thêm chunk lười riêng cho `ProjectDocsDrawer` + 4 tệp Markdown `?raw`.
3. **Chống Kẹt Cuộn & Chi Phí Blur (`scada.css`)**:
   - Cấm tuyệt đối `backdrop-filter` trên canvas WebGL2 (giảm gánh nặng Skia compositor), dùng `overflow-x: clip` thay cho `overflow-x: hidden`, và hỗ trợ đầy đủ `@media (prefers-reduced-motion: reduce)`.
