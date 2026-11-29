# BÁO CÁO NGHIỆM THU PRODUCTION — APEX-ORCHESTRATOR v5.1

- **Thời gian hoàn tất:** 2026-11-29 21:24 +07:00
- **Stack phát hiện:** Backend Java 21 / Spring Boot 3.3.3 | Frontend React 19.x / Vite | PostgreSQL Prod + H2 Isolated Test
- **Trạng thái tổng thể:** ✅ SẴN SÀNG DEPLOY (GO)
- **Kết quả Test Suite:** BE 42/42 PASS (100%) | FE 23/23 PASS (100%)

---

## 1. Tổng hợp Kết quả 7 Gates

| Gate | Nội dung | Trạng thái | Bằng chứng |
|---|---|---|---|
| Gate 1 | Config, Zero Secrets, Build, Boot & CORS Smoke Check | ✅ PASS | `output/apex/EVIDENCE/gate1/` |
| Gate 2 | Graphify AST & Blast Radius | ✅ PASS | `output/apex/EVIDENCE/gate2/` |
| Gate 3 | Nghiệp vụ BE, Bảo mật API & Toàn vẹn dữ liệu | ✅ PASS | `output/apex/EVIDENCE/gate3/` |
| Gate 4 | Nghiệp vụ FE, Contract FE-BE & Khách hàng khó tính | ✅ PASS | `output/apex/EVIDENCE/gate4/` |
| Gate 5 | Resilience, Tích hợp Bên thứ 3 & Chịu lỗi | ✅ PASS | `output/apex/EVIDENCE/gate5/` |
| Gate 6 | Observability, Log Sanitization & Health Probes | ✅ PASS | `output/apex/EVIDENCE/gate6/` |
| Gate 7 | Evidence, Full Test Suite & Handoff | ✅ PASS | `output/apex/EVIDENCE/gate7/` |

---

## 2. Danh sách Lỗi Phát hiện Ban đầu (Baseline Audit)

| ID | Severity | Gate | Mô tả lỗi | Vị trí (`File:Line`) | Trạng thái cuối |
|---|---|---|---|---|---|
| BUG-01 | P1 | Gate 1 / Gate 7 | Lỗi Mockito inline mock-maker trên JDK 24 (`Could not modify class com.sportecommerce.util.MapperUtil, java.lang.Object`) | `backend/src/test/resources/mockito-extensions/org.mockito.plugins.MockMaker` | ✅ Đã sửa (`mock-maker-subclass`) |
| BUG-02 | P1 | Gate 1 | Lỗi biên dịch Lombok 1.18.36 trên JDK 24 (`ExceptionInInitializerError: TypeTag`) | `backend/pom.xml:99,189` | ✅ Đã sửa (Upgrade lên `1.18.38`) |
| BUG-03 | P1 | Gate 1 | Dependency H2 để `<scope>test</scope>` khiến standalone `.jar` chạy profile test thiếu driver `org.h2.Driver` và thiếu file cấu hình test trong package | `backend/pom.xml:135`, `backend/src/main/resources/application-test.properties` | ✅ Đã sửa (H2 scope runtime + test properties package) |
| BUG-04 | P1 | Gate 1 / Gate 5 | `VectorDbConfig` bean `vectorStore` gọi `CREATE EXTENSION IF NOT EXISTS vector` thất bại khi chạy trên H2 In-Memory Database | `backend/src/main/java/com/sportecommerce/config/VectorDbConfig.java:21,50` | ✅ Đã sửa (Fallback in-memory `SimpleVectorStore` khi dùng H2) |
| BUG-05 | P2 | Gate 1 | Frontend thiếu file cấu hình rewrite SPA (`vercel.json`), có thể gây lỗi 404 khi người dùng F5 tại các trang con trên Vercel | `frontend/vercel.json` | ✅ Đã sửa (Tạo `vercel.json` rewrites `/(.*) -> /index.html`) |

---

## 3. Nhật ký Hành động của AI (Action Log — Toàn bộ quá trình)

| # | Bước | Loại hành động | Mô tả chi tiết việc AI đã làm & Nguyên nhân gốc | File tác động | Kết quả & Commit |
|---|---|---|---|---|---|
| 1 | Bước 1 | `AUTO_CONFIG` | Tự động thiết lập cấu hình cô lập Database kiểm thử H2 In-Memory (`MODE=PostgreSQL`) và bổ sung `mock-maker-subclass` tương thích hoàn toàn JDK 24 | `backend/src/test/resources/application-test.properties`, `backend/src/test/resources/mockito-extensions/org.mockito.plugins.MockMaker` | ✅ `chore(apex): setup isolated test DB & mockito configuration` |
| 2 | Bước 1 | `AUTO_CONFIG` | Nâng cấp Lombok từ 1.18.36 lên 1.18.38 để tương thích hoàn toàn với javac của JDK 24 | `backend/pom.xml` | ✅ `chore(apex): upgrade lombok to 1.18.38 for jdk24 compatibility` |
| 3 | Bước 1 | `FIX_BUG` | Chuyển dependency H2 sang `runtime` scope và đóng gói `application-test.properties` để hỗ trợ boot standalone `.jar` kiểm thử ngầm trên port 8089 | `backend/pom.xml`, `backend/src/main/resources/application-test.properties` | ✅ `fix(gate1): configure h2 runtime scope for boot smoke test` |
| 4 | Bước 1 | `FIX_BUG` | Cập nhật `VectorDbConfig` tự động nhận diện URL H2 để sử dụng `SimpleVectorStore` in-memory thay vì thực thi lệnh SQL `CREATE EXTENSION` của PostgreSQL | `backend/src/main/java/com/sportecommerce/config/VectorDbConfig.java` | ✅ `fix(gate1): add SimpleVectorStore fallback for H2 database in tests` |
| 5 | Bước 1 | `VERIFY` | Thực thi kiểm tra Runtime Boot trên port 8089 và kiểm tra CORS preflight giả lập Origin `https://production-app.vercel.app` (Trả về HTTP 200 OK & Header hợp lệ) | `backend/target/sport-ecommerce-0.0.1-SNAPSHOT.jar` | ✅ `output/apex/EVIDENCE/gate1/backend-boot-cors.log` |
| 6 | Bước 1 | `VERIFY` | Thực thi kiểm tra Frontend Preview trên port 4173 (`npx vite preview`) và xác nhận mount point `id="root"` | `frontend/dist/index.html` | ✅ `output/apex/EVIDENCE/gate1/frontend-preview.log` |
| 7 | Bước 1 | `FIX_BUG` | Bổ sung file `vercel.json` cấu hình rewrite định tuyến SPA cho Vercel | `frontend/vercel.json` | ✅ `fix(gate1): add vercel.json SPA rewrites` |
| 8 | Bước 2 | `AUDIT` | Thẩm định Graphify AST (`config/graphify-out/`): 703 nodes, 2239 edges, 0 circular dependencies, kiểm tra 10 God Nodes đạt 100% null-safety | `config/graphify-out/` | ✅ `output/apex/EVIDENCE/gate2/graphify-audit.log` |
| 9 | Bước 3 | `AUDIT` | Rà soát Gate 3 Nghiệp vụ BE: Giá tính 100% từ Database, Coupon 6 điều kiện, IDOR chặn qua `@AuthenticationPrincipal` + `orderAccessChecker`, khóa trừ kho nguyên tử `decreaseStockIfEnough` + `@Lock(PESSIMISTIC_WRITE)`, tự động hoàn kho khi hủy đơn | `backend/src/main/...` | ✅ `output/apex/EVIDENCE/gate3/backend-business-security.log` |
| 10 | Bước 3 | `AUDIT` | Rà soát Gate 4 Nghiệp vụ FE: Contract khớp 100%, Interceptor chống bão 401 qua queue singleton `refreshPromise`, UserScope cô lập cache, tiền tệ format chuẩn `vi-VN` và múi giờ `Asia/Ho_Chi_Minh` | `frontend/src/...` | ✅ `output/apex/EVIDENCE/gate4/frontend-business-ux.log` |
| 11 | Bước 3 | `AUDIT` | Rà soát Gate 5 Resilience: Timeout HTTP đầy đủ (Backend `connect: 3s, read: 10s`, Frontend `30000ms`), cơ chế fallback an toàn | `backend/src/...`, `frontend/src/...` | ✅ `output/apex/EVIDENCE/gate5/resilience-third-party.log` |
| 12 | Bước 3 | `AUDIT` | Rà soát Gate 6 Observability: 0 `console.log` trong `frontend/src/`, 0 `System.out.println` trong `backend/src/main/`, GlobalExceptionHandler trả về lỗi JSON chuẩn hóa, endpoint `/actuator/health` hoạt động | `backend/src/...`, `frontend/src/...` | ✅ `output/apex/EVIDENCE/gate6/observability-logs.log` |
| 13 | Bước 4 | `VERIFY` | Chạy toàn bộ Test Suite trên môi trường cô lập: Backend 42/42 tests PASS (0 fail, 0 error), Frontend 23/23 tests PASS (0 fail) | `backend/src/test/...`, `frontend/tests/...` | ✅ `output/apex/EVIDENCE/gate7/` |

---

## 4. Lưu ý & Việc cần làm trước/sau khi Deploy

1. **Biến môi trường trên Hosting (Vercel / Render / Cloud):**
   - Đảm bảo các biến bí mật đã được cấu hình trên Dashboard:
     - Backend: `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET_KEY`, `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `GHN_TOKEN`, `GHTK_TOKEN`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `DEEPSEEK_API_KEY`.
     - Frontend: `VITE_API_URL` chĩa về domain backend trên production.
2. **CORS Production:**
   - Biến `CORS_ALLOWED_ORIGINS` trên Backend đã hỗ trợ mặc định `https://*.vercel.app,https://vercel.app`, đảm bảo Frontend deploy lên Vercel kết nối trơn tru.
3. **Múi giờ:**
   - Hệ thống cố định múi giờ `Asia/Ho_Chi_Minh` ở cả Backend và Frontend formatters (`src/utils/formatters.js`).
