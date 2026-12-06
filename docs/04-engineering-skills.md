# 04 // Kỹ Năng Kỹ Thuật Đã Dùng — Ma Trận Năng Lực (Engineering Skills Matrix)

> **Solution Architect & Principal Engineering Competencies Demonstrated in `gridpulse-vpp-energy`** · **Bilingual VI / EN**

---

## 1. Tổng Quan Ma Trận Năng Lực / Competency Matrix Overview

Dự án **GridPulse VPP** không phải là giao diện mô phỏng tĩnh mà là hệ thống kỹ thuật đa ngành kết hợp **Kiến Trúc Phần Mềm Doanh Nghiệp (.NET 10 + TypeScript)**, **Toán Lý Hệ Thống Điện & Tối Ưu Hóa**, **Đồ Họa WebGL2/GLSL Thời Gian Thực**, **Tối Ưu Hiệu Năng 60 FPS** và **Kỷ Luật Bảo Mật/Kiểm Thử CI/CD**.

| Trụ Cột Năng Lực / Pillar | Cấp Độ Thể Hiện / Level | Bằng Chứng Trực Tiếp Trong Mã Nguồn / Codebase Evidence |
| :--- | :--- | :--- |
| **System Architecture & Dual-Runtime Parity** | Solution Architect | Clean Architecture monorepo, `.NET 10` Minimal API + OpenAPI 3.1.0, `ADR-001..003`, `tests/golden_vectors.json` |
| **Power Systems Physics & Operations Research** | Domain Specialist | `SwingEquationEngine`, `EconomicDispatchOptimizer` (Bellman DP), `NodalLmpEngine` (DC-OPF), `V2gBlackStartEngine`, `BessThermalModel` |
| **Real-Time 3D WebGL2 & Custom GLSL** | Senior Graphics Engineer | `Three.js r170`, 8 custom GLSL shaders, Procedural PBR Foundry, `SkyDiurnalPMREM`, articulated Living World actors |
| **Performance & Browser Reliability Engineering** | Principal Performance | `StudioStageRuntime` (WebGL2 `fenceSync`, shadow caching, 0 PointLights, 0 `setState` in `rAF`, `tvt:pause-bg-webgl`, Vite chunking) |
| **Security, Testing & Automated Delivery** | Enterprise DevSecOps | Strict OWASP CSP, XSS-free pure-React Markdown renderer, xUnit + `WebApplicationFactory` + Vitest + Playwright visual QA + GitHub Actions |

---

## 2. Kiến Trúc Hệ Thống & Thiết Kế Doanh Nghiệp / Enterprise Architecture Patterns

### Tiếng Việt
- **Kiến Trúc Sạch & Tách Biệt Lõi Vật Lý (Clean Architecture Separation)**: Tách rạch ròi lớp hạt nhân thuần (`GridPulse.Core` không phụ thuộc ASP.NET Core) khỏi lớp giao tiếp HTTP (`GridPulse.Api`), giúp kiểm thử vật lý nhanh ở mức mili-giây và dễ dàng nhúng vào worker nền hoặc gRPC/MQTT gateway trong tương lai.
- **Chiến Lược Đồng Nhất Hai Môi Trường (Cross-Language Deterministic Parity)**: Thiết kế cùng một đặc tả toán học chạy song song trên `.NET 10` (C#) và `TypeScript` (trình duyệt), được khóa chặt bằng bộ vector kiểm chứng `tests/golden_vectors.json` (`GRIDPULSE-VPP-GOLDEN-VECTORS-V1`) để triệt tiêu sai lệch giữa bản triển khai tĩnh và máy chủ sản xuất.
- **Kỷ Luật Ghi Nhận Quyết Định Kiến Trúc (ADR Discipline)**: Mọi đánh đổi kỹ thuật trọng yếu đều được lập hồ sơ rõ ràng trong `docs/ADR-001` (Quán tính ảo & Bellman DP), `docs/ADR-002` (EV V2G sàn SoC `>= 60%` & khởi động đen 4 bước), và `docs/ADR-003` (Giá nút LMP 5-Bus, cắt giảm tái tạo & OWASP CSP).
- **Thiết Kế Hợp Đồng API Chuẩn Hóa (Contract-First OpenAPI 3.1.0)**: Khai báo rõ `openapi/openapi.yaml`, đăng ký `JsonStringEnumConverter` và trả mã lỗi `HTTP 400 Bad Request` tường minh khi vi phạm miền vật lý (như số lượng EV ngoài `[2000, 50000]` hay `CommuterSocFloorPct < 60%`).

### English
- **Clean Architecture & Pure Domain Isolation**: `GridPulse.Core` encapsulates all 7 deterministic physics and market engines with zero ASP.NET framework coupling, while `GridPulse.Api` registers them as stateless singletons behind validated Minimal API routes.
- **Cross-Language Golden-Vector Parity**: Shared `tests/golden_vectors.json` enforces identical numerical outputs across compiled `.NET 10` C# (`GoldenVectorsParityTests.cs`) and browser TypeScript (`goldenVectorsParity.test.ts`).
- **Architecture Decision Records (ADRs)**: Concrete engineering trade-offs — such as quadratic rebound-peak penalties in Bellman DP and strict commuter departure SoC clamping — are formally documented in `ADR-001` through `ADR-003`.

---

## 3. Toán Ứng Dụng, Vật Lý Lưới Điện & Nghiên Cứu Vận Hành / Applied Math, Physics & OR

| Kỹ Năng Toán / Vật Lý / Skill | Ứng Dụng Thực Tế Trong Dự Án / Concrete Application |
| :--- | :--- |
| **Tích Phân Phương Trình Vi Phân Cứng (Stiff ODE Sub-Stepping)** | Giải phương trình Swing `50.00 Hz` với `dt = 0.05 s`, chia 2 bước con `0.025 s`, kết hợp hàm đáp ứng biến tần bậc nhất `tau = 0.09 s` và điều tốc khí `tau ~ 4.2 s`. |
| **Quy Hoạch Động Ngược (Backward-Induction Bellman DP)** | Giải chính xác chính sách sạc/xả tối ưu trên lưới `86` trạng thái SoC x `24` giờ với ràng buộc biên chu kỳ `SoC(24) >= SoC(0)` và hàm phạt nghẽn bậc hai chống đỉnh hồi phục. |
| **Tối Ưu Luồng Công Suất & Giá Bóng (DC-OPF / LODF & Shadow Pricing)** | Mô hình hóa phân bố lại trào lưu công suất sau sự cố `N-1`, phân tách `LMP = Energy + Congestion + Loss` và giải bài toán định vị BESS thu hồi `120 MW` cắt giảm điện mặt trời. |
| **Mô Hình Nhiệt Động Lực & Lão Hóa Pin (Thermal & Arrhenius Modeling)** | Tính tổn thất ohmic phụ thuộc C-rate, cân bằng nhiệt hệ thống chiller chất lỏng, hằng số thời gian nhiệt `240 s`, đường cong derating (`42 C -> 52 C`) và hệ số suy giảm tuổi thọ Arrhenius. |
| **Giao Thức Lưới Điện Thông Minh (Utility Interoperability Standards)** | Triển khai ánh xạ nút logic `IEC 61850-7-420`, xuất tệp `IEC 61850 SCL XML`, sự kiện `OpenADR 3.0 JSON`, khung truyền thông `ISO 15118-20 V2G` và ma trận kiểm định `IEEE 1547-2018 Category III`. |

---

## 4. Đồ Họa 3D WebGL2, GLSL & Biên Đạo Thế Giới Sống / 3D Graphics, GLSL & Choreography

- **Lập Trình Shader GLSL (Vertex & Fragment)**: Tự viết 8 shader chuyên biệt (`WaterFresnelGLSL` với đạo hàm sóng Gerstner giải tích và GGX specular, `AtmosphericSkyGLSL`, `TerrainSplatFogGLSL`, `VolumetricFieldGLSL`, `PlasmaSparkArcGLSL`, `SectionCutawayGLSL`, `InteriorParallaxGLSL`, `CausticWaterGLSL`).
- **Sinh Vật Liệu PBR Thủ Tục & Ánh Sáng IBL (Procedural PBR & PMREM)**: Xây dựng bộ sinh bản đồ albedo/normal/roughness không cần asset mạng (`proceduralPbrFoundry.ts`, `gridTextures.ts`) kết hợp `SkyDiurnalPMREM` thay đổi ánh sáng theo chu kỳ mặt trời 24 giờ.
- **Tối Ưu Hình Học & Hoạt Ảnh Nhân Vật (Instancing & Articulated Rigs)**: Sử dụng `THREE.InstancedMesh` cho tấm PV, cây ven biển, vạch dẫn đại lộ, đèn hiệu đồng bộ 50 Hz và 60+ gói xung năng lượng Bezier; dựng nhân vật `Grid Operations Dispatcher` phân khớp (thân, đầu, mắt chớp, 2 tay, tai nghe, máy tính bảng) cùng `quad-drone` quét nhiệt và đội xe EV vận hành theo máy trạng thái thuần `microgridActivityDirector.ts`.
- **Chiếu Không Gian 3D -> 2D Không Gây Re-render (`HoverCalloutManager`)**: Chiếu tọa độ 3D sang màn hình 2D và điều khiển trực tiếp vị trí thẻ SVG/HTML bằng `translate3d` qua React refs trong vòng lặp khung hình.

---

## 5. Kỹ Nghệ Hiệu Năng, Bảo Mật & Kiểm Thử Tự Động / Performance, Security & QA Rigor

### Hiệu Năng & Độ Ổn Định Trình Duyệt (Performance Engineering)
- **Kiểm Soát Hàng Đợi GPU Trên Mọi Phần Cứng**: Tự động nhận diện GPU thật vs. SwiftShader, áp dụng `WebGL2 fenceSync`, `shadowMap.autoUpdate = false`, `preserveDrawingBuffer: false`, giảm tỷ lệ DPR thích ứng và tạm dừng hoàn toàn WebGL (`0% GPU`) khi người dùng chuyển tab, cuộn khuất màn hình hoặc mở trình đọc tài liệu (`tvt:pause-bg-webgl`).
- **Tối Ưu Gói Tải & Phản Hồi Khung Hình**: Tách chunk tường minh trong Vite (`react`, `three`, `graphics-aaa`, `workbench-deep`, `ProjectDocsDrawer`), trì hoãn hydrate phân hệ dưới nếp gấp `240 ms` để giữ số yêu cầu mạng ban đầu tối thiểu, loại bỏ hoàn toàn `backdrop-filter` đắt đỏ và tránh cấp phát đối tượng mới trong `requestAnimationFrame`.

### Bảo Mật & An Toàn Giao Diện (AppSec & Zero-XSS UX)
- **Hardened CSP & Zero External Supply Chain**: Chính sách `Content-Security-Policy` khóa `script-src 'self'`, `object-src 'none'`, không `'unsafe-eval'`, không CDN ngoài.
- **Trình Đọc Tài Liệu React Thuần Không XSS (`ProjectDocsDrawer.tsx`)**: Tự thiết kế bộ phân tích và hiển thị Markdown bằng React JSX thuần (tiêu đề, bảng, khối mã, danh sách, liên kết an toàn `http/https`), tuyệt đối không sử dụng `dangerouslySetInnerHTML`, `innerHTML`, `eval` hay thư viện phân tích HTML bên ngoài.

### Kiểm Thử Tự Động & CI/CD (Verification & DevOps Discipline)
- **Kiểm Thử Đa Tầng (Multi-Layer Verification)**:
  - **Backend `.NET 10`**: xUnit tests cho từng engine vật lý, kiểm thử tích hợp HTTP `WebApplicationFactory`, và kiểm thử đối chiếu `GoldenVectorsParityTests.cs` ở cấu hình `-c Release` với `TreatWarningsAsErrors=true`.
  - **Frontend `Vitest`**: Kiểm thử vật lý (`gridEngine.test.ts`), đối chiếu chéo (`goldenVectorsParity.test.ts`), biên đạo Living World (`microgridActivityDirector.test.ts`), khóa hồi quy hiệu năng/bảo mật (`wave9Smoothness.test.ts`), và kiểm thử tài liệu (`projectDocs.test.ts`).
  - **Visual & Responsive QA (`Playwright`)**: Kiểm chứng trình duyệt thật trên cả Desktop (`1440x900`) và Mobile (`390x844`) với `0` lỗi console/pageerror và `0px` tràn ngang (`horizontal overflow`).
- **Quy Trình CI/CD Hai Chặng (`.github/workflows/ci-and-deploy.yml`)**: Cổng `.NET 10 Release` chạy trước, kích hoạt cổng `Node 22` (`npm ci && npm test && npm run build`) và tự động triển khai bản tĩnh lên GitHub Pages khi toàn bộ bài kiểm thử đạt xanh 100%.
