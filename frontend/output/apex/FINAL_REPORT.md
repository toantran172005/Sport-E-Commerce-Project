# BÁO CÁO NGHIỆM THU PRODUCTION — APEX-ORCHESTRATOR v5.1

- **Thời gian hoàn tất:** 2026-12-02 18:50 +07
- **Stack phát hiện:** Backend Java 21 Spring Boot 3.3.3 (Maven, PostgreSQL, Redis, Spring AI) | Frontend React 19 Vite 8 Tailwind CSS 4
- **Trạng thái tổng thể:** ✅ SẴN SÀNG DEPLOY *(kèm lưu ý xoay vòng secret từ link Drive cũ & build lại Docker Backend trên AWS ECS)*
- **Kết quả Test Suite:** BE `44/44` PASS (H2 cô lập) | FE `23/23` PASS

---

## 1. Tổng hợp Kết quả 7 Gates

| Gate | Nội dung | Trạng thái | Bằng chứng |
|---|---|---|---|
| Gate 1 | Config, Zero Secrets, Build, FE Preview Smoke Check | ✅ PASS | `output/apex/EVIDENCE/gate1/` (`secrets-scan.log`, `fe-build.log`, `fe-smoke.log`, `be-build.log`) |
| Gate 2 | Pre-computed Graphify AST (703 nodes, 2239 edges, 0 circular) | ✅ PASS | `config/graphify-out/GRAPH_REPORT.md` |
| Gate 3 | Nghiệp vụ BE, Bảo mật API, CORS, Session Revocation & N+1 | ✅ PASS | Sửa 7 điểm BE + `WishlistAndAuthGuardTest` PASS |
| Gate 4 | Nghiệp vụ FE, Đồng nhất Rating, Dọn dependency thừa | ✅ PASS | Sửa `ProductCard.jsx`, `.env.example`, gỡ `clsx` & `tailwind-merge` |
| Gate 5 | Resilience & Bên thứ 3 (GHTK/GHN cancel retry + timeout) | ✅ PASS | `ShippingIntegrationService.java` (retry 3 lần + fallback `partner_id` + log rõ ràng) |
| Gate 6 | Observability, Log Sanitization & Health Probes | ✅ PASS | `output/apex/EVIDENCE/gate6/sanitization.log` (`BE_DEBUG=0`, `FE_DEBUG=0`) + che URL chứa password trong `VectorDbConfig.java` |
| Gate 7 | Terminal Evidence, Full Test Suite & Action Log | ✅ PASS | `output/apex/EVIDENCE/gate7/` (`be-test.log`: 44/44, `fe-test.log`: 23/23, `DISABLED_TESTS=0`) |

---

## 2. Danh sách Lỗi Phát hiện (Ponytail Audit + APEX Baseline)

| ID | Severity | Gate | Mô tả lỗi | Vị trí (`File:Line`) | Trạng thái cuối |
|---|---|---|---|---|---|
| BUG-01 | P0 | Gate 1 | Lộ link Google Drive chứa file `.env` thật trong README | `README.md:9` | ✅ Đã sửa |
| BUG-02 | P0 | Gate 1/3 | Biến `app.cors.allowed-origins` bị bỏ quên trong `corsConfigurationSource()` | `SecurityConfig.java:53,161` | ✅ Đã sửa |
| BUG-03 | P0 | Gate 3 | Fallback `userId` & hardcode `return 4L` khi thiếu principal | `CartController.java:23`, `WishlistController.java:22` | ✅ Đã sửa |
| BUG-04 | P0 | Gate 3 | Rò rỉ RAM vô hạn ở `recentConversationProducts` (`ConcurrentHashMap`) | `EcommerceAiTools.java:77` | ✅ Đã sửa |
| BUG-05 | P0 | Gate 3 | Kiểm tra thu hồi phiên (`isRevoked`) bỏ qua role `CUSTOMER` | `JwtAuthenticationFilter.java:45` | ✅ Đã sửa |
| BUG-06 | P0 | Gate 6 | `VectorDbConfig` log nguyên `VECTOR_DB_URL` (chứa password) & test chưa cô lập `VECTOR_DB_URL` | `VectorDbConfig.java:64`, `application-test.properties:32` | ✅ Đã sửa |
| BUG-07 | P1 | Gate 4 | `ProductCard` fallback hiển thị sai `5.0` sao khi `avgRating` là `null` | `ProductCard.jsx:145` | ✅ Đã sửa |
| BUG-08 | P1 | Gate 3 | N+1 query cờ `reviewed` khi gọi `getMyOrders` / `getAllOrders` | `MapperUtil.java:64`, `OrderServiceImpl.java:738` | ✅ Đã sửa |
| BUG-09 | P1 | Gate 7 | Thiếu unit test cho `WishlistServiceImpl` (lọc xóa mềm) & guard 401 Controller | `WishlistAndAuthGuardTest.java` | ✅ Đã bổ sung |
| BUG-10 | P2 | Gate 1 | `h2` database để `runtime` scope (đóng gói vào `.jar` production) | `backend/pom.xml:142` | ✅ Đã sửa (`test`) |
| BUG-11 | P2 | Gate 4 | Thư viện thừa `clsx`, `tailwind-merge` và biến `VITE_USE_MOCK` không còn dùng | `frontend/package.json`, `frontend/.env.example` | ✅ Đã dọn |

---

## 3. Nhật ký Hành động của AI (Action Log)

| # | Bước | Loại hành động | Mô tả chi tiết việc AI đã làm & Nguyên nhân gốc | File tác động | Kết quả |
|---|---|---|---|---|---|
| 1 | Bước 2 | `FIX_SECURITY` | Gỡ link Google Drive chứa `.env` khỏi README | `README.md` | ✅ Local (chưa commit) |
| 2 | Bước 2 | `FIX_CONFIG` | Dùng `allowedOrigins` kết hợp `extraCorsOrigins` trong `corsConfigurationSource()` | `SecurityConfig.java` | ✅ Local (chưa commit) |
| 3 | Bước 2 | `FIX_SECURITY` | Xóa `fallbackUserId` & `return 4L`, ép trả `401 Unauthorized` khi chưa đăng nhập | `CartController.java`, `WishlistController.java` | ✅ Local (chưa commit) |
| 4 | Bước 2 | `FIX_SCALE` | Đổi `recentConversationProducts` sang Caffeine Cache (`max=1000`, TTL 2h) chống rò rỉ RAM | `EcommerceAiTools.java` | ✅ Local (chưa commit) |
| 5 | Bước 2 | `FIX_SECURITY` | Áp dụng kiểm tra `sessionService.isRevoked(sessionId)` cho mọi vai trò kể cả `CUSTOMER` | `JwtAuthenticationFilter.java` | ✅ Local (chưa commit) |
| 6 | Bước 2 | `FIX_PERF` | Thêm `mapOrdersToOrderDetailResponses` batch 1 câu SQL cho `getMyOrders`/`getAllOrders` | `MapperUtil.java`, `OrderServiceImpl.java` | ✅ Local (chưa commit) |
| 7 | Bước 2 | `FIX_LEAN` | Chuyển `com.h2database:h2` từ `runtime` sang `test` scope | `backend/pom.xml` | ✅ Local (chưa commit) |
| 8 | Bước 3 | `FIX_UI_LEAN` | Sửa fallback rating `ProductCard` về `0.0`, gỡ `clsx` & `tailwind-merge`, bỏ `VITE_USE_MOCK` | `ProductCard.jsx`, `package.json`, `.env.example` | ✅ Local (chưa commit) |
| 9 | Bước 4 | `ADD_TEST` | Thêm `WishlistAndAuthGuardTest` kiểm chứng lọc xóa mềm & guard 401 | `WishlistAndAuthGuardTest.java` | ✅ 44/44 BE PASS |
| 10 | Bước 5 | `FIX_LOG_ISOLATION` | Xóa in URL có password khỏi log `VectorDbConfig` và cô lập `VECTOR_DB_URL` về H2 khi test | `VectorDbConfig.java`, `application-test.properties` | ✅ PASS |

---

## 4. Lưu ý & Việc cần làm trước/sau khi Deploy

- **Bảo mật bắt buộc:** Nhớ tắt chia sẻ công khai thư mục Google Drive cũ và xoay vòng mật khẩu/API key nếu repo đã từng được mở công khai.
- **Git:** Toàn bộ sửa đổi hiện đang ở máy **local (chưa commit / chưa push)** theo quy tắc chỉ commit khi có lệnh của bạn.
- **AWS ECS:** Sau khi bạn ra lệnh commit & push lên `main`, nhớ build lại Docker image Backend và bấm **Force new deployment** trên AWS ECS để các bản vá Backend (GHTK cancel retry, CORS, Revoked Session, Wishlist, Review, Return 7 ngày) có hiệu lực trên server thật.
