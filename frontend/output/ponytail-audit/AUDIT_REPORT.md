# Ponytail Audit Report — Sport E-commerce (Delta Sport)

**Ngày kiểm toán:** 2026-12-02  
**Phạm vi:** Toàn bộ repository (`backend/`, `frontend/`, `README.md`)  
**Chế độ:** Chỉ đọc và xuất báo cáo (không chỉnh sửa mã nguồn).

---

## What this repo does

Đây là hệ thống thương mại điện tử bán đồ thể thao (Delta Sport) gồm Backend Java 21 / Spring Boot 3.3.3 (PostgreSQL Neon, Redis Upstash, Spring AI Chatbot, VNPay, GHN/GHTK) và Frontend React 19 / Vite / Tailwind CSS triển khai trên Vercel + AWS ECS.  
**Giả định tải lượng:** Web bán hàng công khai với nhiều khách hàng mua sắm đồng thời (hàng chục đến vài trăm người dùng song song) và có thể chạy từ 1 đến nhiều container Backend trên AWS ECS.

---

## Must fix

1. **Lộ link Google Drive chứa file `.env` thật ngay trong `README.md`** (`README.md:L9`)
   - **What this is:** Dòng hướng dẫn tải file cấu hình môi trường cho nhóm phát triển.
   - **Problem:** Link Google Drive chia sẻ công khai ngay trong tài liệu gốc của repo chứa mật khẩu Database, Redis, Gmail, JWT Secret, VNPay Hash Secret và Token GHTK thật. Bất kỳ ai mở repo đều có thể lấy toàn quyền truy cập hệ thống.
   - **Fix:** Xóa ngay link Google Drive khỏi `README.md`, tắt chia sẻ công khai thư mục Drive đó và xoay vòng (đổi mới) các mật khẩu/API key quan trọng.
   - **If we skip it:** Rò rỉ toàn bộ dữ liệu khách hàng, đơn hàng và có thể bị lợi dụng tạo đơn thật/gửi mail spam bằng tài khoản của dự án.

2. **Biến cấu hình `app.cors.allowed-origins` bị bỏ quên hoàn toàn trong `SecurityConfig`** (`backend/src/main/java/com/sportecommerce/config/SecurityConfig.java:L53-54, L161-175`)
   - **What this is:** Cấu hình danh sách domain Frontend được phép gọi API Backend (CORS).
   - **Problem:** Class khai báo `@Value("${app.cors.allowed-origins:...}") private String allowedOrigins;` nhưng hàm `corsConfigurationSource()` lại viết cứng 4 origin và chỉ đọc `extraCorsOrigins`, hoàn toàn không dùng `allowedOrigins`. Khi đổi `CORS_ALLOWED_ORIGINS` trên AWS ECS sẽ không có hiệu lực.
   - **Fix:** Tách chuỗi `allowedOrigins` theo dấu phẩy để nạp vào `origins` (hoặc xóa field `allowedOrigins` thừa nếu chỉ dùng `extraCorsOrigins`).
   - **If we skip it:** DevOps cấu hình biến `CORS_ALLOWED_ORIGINS` khi đổi domain mới nhưng trình duyệt vẫn bị chặn CORS mà rất khó tìm ra nguyên nhân.

3. **Cơ chế fallback `userId` và hardcode `return 4L` trong `CartController` và `WishlistController`** (`backend/src/main/java/com/sportecommerce/controller/CartController.java:L23-31`, `WishlistController.java:L22-30`)
   - **What this is:** Hàm `resolveUserId` xác định người dùng đang thao tác trên giỏ hàng và danh sách yêu thích.
   - **Problem:** Nếu `userPrincipal == null`, code cho phép lấy `userId` từ query parameter của client (`fallbackUserId`) hoặc mặc định trả về `4L`. Dù `SecurityConfig` đang yêu cầu đăng nhập cho `/api/cart/**` và `/api/wishlist/**`, đây là lỗ hổng phòng thủ chiều sâu (IDOR) nếu route bị nới lỏng hoặc gọi trong context không có principal.
   - **Fix:** Xóa tham số `@RequestParam Long userId` và bỏ `return 4L`; ném `401 Unauthorized` ngay khi `userPrincipal == null`.
   - **If we skip it:** Một sai sót nhỏ trong `SecurityConfig` sẽ cho phép người ngoài xem/xóa giỏ hàng hoặc yêu thích của tài khoản bất kỳ (đặc biệt là user ID 4).

4. **Rò rỉ bộ nhớ vô hạn trong `EcommerceAiTools.recentConversationProducts`** (`backend/src/main/java/com/sportecommerce/service/ai/EcommerceAiTools.java:L77`)
   - **What this is:** Bộ nhớ tạm lưu danh sách ID sản phẩm vừa gợi ý theo từng `conversationId` để chatbot nhớ ngữ cảnh.
   - **Problem:** Dùng `new ConcurrentHashMap<>()` mà không có giới hạn số phần tử (max size) hay thời gian hết hạn (TTL), và không bao giờ dọn dẹp. Mỗi cuộc trò chuyện mới sẽ chiếm thêm RAM vĩnh viễn cho tới khi container AWS ECS hết bộ nhớ.
   - **Fix:** Thay `ConcurrentHashMap` bằng Caffeine Cache đã có sẵn trong `pom.xml` (ví dụ `maximumSize(1000)` và `expireAfterAccess(Duration.ofHours(2))`).
   - **If we skip it:** Container Backend chạy lâu ngày sẽ phình RAM và tự crash (`OutOfMemoryError`), làm gián đoạn toàn bộ cửa hàng.

5. **Thu hồi phiên đăng nhập (Revoked Session) bỏ qua vai trò `CUSTOMER`** (`backend/src/main/java/com/sportecommerce/security/JwtAuthenticationFilter.java:L45-49`)
   - **What this is:** Bộ lọc kiểm tra JWT ở mỗi request để chặn token của phiên đã bị đăng xuất.
   - **Problem:** Code chỉ kiểm tra `sessionService.isRevoked(...)` khi `tokenRole` là `ADMIN` hoặc `STAFF`. Khi khách hàng (`CUSTOMER`) bấm "Đăng xuất khỏi tất cả thiết bị" hoặc bị mất máy và thu hồi phiên, Access Token cũ vẫn tiếp tục đặt hàng/đổi thông tin được cho tới khi tự hết hạn (15 phút).
   - **Fix:** Bỏ điều kiện giới hạn `ADMIN`/`STAFF` để kiểm tra `sessionService.isRevoked(...)` cho mọi tài khoản có `sessionId` trong token.
   - **If we skip it:** Chức năng "Đăng xuất thiết bị" của khách hàng không có tác dụng chặn ngay kẻ gian đang giữ Access Token.

---

## Should fix

6. **Thẻ sản phẩm hiển thị sai `5.0` sao khi `avgRating` là `null`/`undefined`** (`frontend/src/components/product/ProductCard.jsx:L145`)
   - **What this is:** Hiển thị điểm đánh giá trung bình trên thẻ sản phẩm ở trang chủ và danh mục.
   - **Problem:** Code viết `product.avgRating?.toFixed(1) || '5.0'`. Trong khi `ProductDetailPage.jsx` và `ReviewList.jsx` đã sửa về `0.0` cho sản phẩm chưa có đánh giá, thẻ sản phẩm ngoài danh mục vẫn rơi về `5.0` nếu trường `avgRating` bị thiếu/`null`.
   - **Fix:** Đổi thành `(product.avgRating ?? 0).toFixed(1)` cho đồng nhất với trang chi tiết sản phẩm.
   - **If we skip it:** Sản phẩm mới chưa ai đánh giá bị hiện 5.0 sao ngoài danh mục, nhưng bấm vào xem chi tiết lại hiện 0.0 sao.

7. **N+1 query khi nạp cờ `reviewed` trong danh sách đơn hàng** (`backend/src/main/java/com/sportecommerce/util/MapperUtil.java:L183-193`)
   - **What this is:** Ánh xạ danh sách đơn hàng (`getMyOrders`, `getAllOrders`) kèm trạng thái từng sản phẩm đã đánh giá hay chưa.
   - **Problem:** `OrderServiceImpl` gọi `mapOrderToOrderDetailResponse(o, items)` không truyền trước tập `reviewedItemIds`, nên `MapperUtil` chạy 1 câu SQL `findReviewedOrderItemIds` cho từng đơn hàng một. Nếu có 200 đơn hàng sẽ phát sinh thêm 200 câu SQL thừa.
   - **Fix:** Trong `OrderServiceImpl.getMyOrders` và `getAllOrders`, gom toàn bộ `itemIds` từ `allItems`, gọi `findReviewedOrderItemIds` 1 lần duy nhất rồi truyền `Set<Long>` vào overload sẵn có của `MapperUtil`.
   - **If we skip it:** Trang quản lý đơn hàng của Admin sẽ chậm rõ rệt và tăng tải kết nối lên DB Neon khi số lượng đơn tăng lên.

8. **Thiếu test tự động cho các luồng nghiệp vụ trọng yếu (`OrderServiceImpl`, `WishlistServiceImpl`, `ShippingIntegrationService`)** (`backend/src/test/java/`)
   - **What this is:** Bộ kiểm thử tự động Backend hiện có 7 file test (chủ yếu cho Payment, Notification, Idempotency, Admin lock).
   - **Problem:** Chưa có test cho các luồng dễ gây thiệt hại nhất: đặt hàng + trừ kho nguyên tử khi hết hàng, tính tiền/mã giảm giá, lọc sản phẩm đã xóa mềm trong Wishlist, và retry hủy đơn GHTK.
   - **Fix:** Viết 3–4 unit test tập trung cho `OrderServiceImpl.placeOrder` (race hết hàng + áp mã giảm giá), `WishlistServiceImpl.getWishlistProductIds` (bỏ qua sản phẩm có `deletedAt != null`), và `ShippingIntegrationService.cancelOrderGHTK` (retry khi `success=false`).
   - **If we skip it:** Các lỗi sửa tay sau này rất dễ làm hỏng lại logic trừ kho, đếm badge yêu thích hoặc tạo nhầm đơn thật GHTK mà không phát hiện sớm.

9. **Thư viện H2 Database bị đóng gói vào bản build Production** (`backend/pom.xml:L140-143`)
   - **What this is:** Khai báo dependency `com.h2database:h2` dùng cho database in-memory khi chạy test.
   - **Problem:** Đang khai báo `<scope>runtime</scope>` thay vì `<scope>test</scope>`, khiến driver H2 bị đóng gói vào file `.jar` production trong Docker image AWS ECS.
   - **Fix:** Đổi `<scope>runtime</scope>` thành `<scope>test</scope>` trong `backend/pom.xml`.
   - **If we skip it:** Tăng dung lượng Docker image production không cần thiết và tăng bề mặt rủi ro nếu cấu hình môi trường bị lệch profile.

10. **Thư viện và biến môi trường Frontend cài thừa không sử dụng** (`frontend/package.json:L16, L21`, `frontend/.env.example:L3`)
    - **What this is:** Danh sách package npm và file cấu hình mẫu của Frontend.
    - **Problem:** Hai thư viện `clsx` và `tailwind-merge` được cài trong `dependencies` nhưng không được import ở bất kỳ file nào trong toàn bộ `frontend/src`. Biến `VITE_USE_MOCK=false` trong `.env` / `.env.example` cũng không còn file nào đọc nữa.
    - **Fix:** Gỡ `clsx`, `tailwind-merge` khỏi `package.json` (`npm uninstall clsx tailwind-merge`) và xóa dòng `VITE_USE_MOCK` khỏi `.env.example`.
    - **If we skip it:** Kéo dài thời gian cài đặt trên Vercel/CI và gây hiểu nhầm cho thành viên mới về cấu hình mock không còn tồn tại.

---

## Nice to have

11. **Kết nối SSE lưu trong RAM cục bộ theo từng process** (`backend/src/main/java/com/sportecommerce/service/impl/NotificationStreamServiceImpl.java:L24-26`)
    - **What this is:** Kênh đẩy thông báo real-time (Server-Sent Events) cho khách hàng và nhân viên.
    - **Problem:** Danh sách `SseEmitter` nằm trong bộ nhớ RAM của từng instance Backend. Nếu AWS ECS chạy từ 2 container trở lên, đơn hàng cập nhật ở container A sẽ không gửi được thông báo tức thời cho trình duyệt đang kết nối ở container B.
    - **Fix:** Khi cần chạy nhiều instance ECS song song, phát tín hiệu `publish` qua Redis Pub/Sub (đã có sẵn kết nối Redis) để mọi container cùng đẩy SSE.
    - **If we skip it:** Hoạt động bình thường với 1 container ECS, nhưng sẽ bị sót thông báo real-time khi scale ngang.

12. **Frontend tải toàn bộ 1000 sản phẩm vào RAM và `sessionStorage` ngay khi mở trang** (`frontend/src/context/CatalogContext.jsx:L94`)
    - **What this is:** Cơ chế nạp sẵn danh mục sản phẩm cho thanh tìm kiếm gợi ý và bộ lọc phía client.
    - **Problem:** Hiện cửa hàng có 242 sản phẩm nên tải khá nhanh, nhưng khi kho hàng vượt 1.000 sản phẩm, truy vấn `size: 1000` sẽ phình dung lượng JSON tải ban đầu và bỏ sót sản phẩm từ vị trí 1001 trở đi.
    - **Fix:** Chuyển tìm kiếm gợi ý trên Header sang gọi API có debounce `/api/products?keyword=...&size=6` khi danh mục lớn lên.
    - **If we skip it:** Ở quy mô hiện tại (242 SP) vẫn ổn, nhưng sẽ chậm lần tải đầu tiên khi số sản phẩm tăng mạnh.

---

**Verdict:** Cần xử lý ngay **Mục 1** (gỡ link `.env` khỏi `README.md` và xoay vòng mật khẩu) trước khi công khai repo; tiếp theo là **Mục 2, 3, 4, 5** để khóa chặt bảo mật và tránh rò rỉ RAM trên AWS ECS.

**Lean:** `-60 lines, -3 dependencies possible` (`clsx`, `tailwind-merge` ở Frontend; thu hẹp `h2` về `test` scope ở Backend).

**Not checked:** Chưa chạy kiểm thử tích hợp thực tế với PostgreSQL/Redis thật (`mvn test`), chưa đọc sâu từng trang CRUD nhỏ trong `frontend/src/pages/admin/` (trừ Dashboard, Refunds, Reviews, Staff) và chưa kiểm tra cấu hình hạ tầng AWS ECS/ECR/CloudWatch trực tiếp trên tài khoản AWS.
