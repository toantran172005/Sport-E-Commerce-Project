package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.config.VNPayConfig;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;

/**
 * Trạng thái kết nối các dịch vụ (chỉ xem). /api/admin/system/** chỉ cho ADMIN (SecurityConfig).
 * Chỉ kiểm tra thật với DB và Redis; các dịch vụ bên ngoài chỉ kiểm tra "đã cấu hình chưa"
 * (không gọi ra ngoài để tránh tốn hạn mức và tránh lộ khóa). Không trả về bất kỳ khóa bí mật nào.
 */
@RestController
@RequestMapping("/api/admin/system")
@RequiredArgsConstructor
public class SystemStatusController {

    public record Item(String key, String label, String status, String detail) {
    }

    private final JdbcTemplate jdbcTemplate;
    private final StringRedisTemplate redisTemplate;
    private final VNPayConfig vnPayConfig;

    @Value("${spring.mail.username:}")
    private String mailUsername;
    @Value("${spring.mail.host:}")
    private String mailHost;
    @Value("${shipping.ghn.token:}")
    private String ghnToken;
    @Value("${shipping.ghn.shop-id:}")
    private String ghnShopId;
    @Value("${shipping.ghtk.token:}")
    private String ghtkToken;
    @Value("${app.storage.cloudinary.cloud-name:}")
    private String cloudName;
    @Value("${app.storage.cloudinary.api-key:}")
    private String cloudKey;

    @GetMapping("/status")
    public ResponseEntity<ApiResponse<List<Item>>> status() {
        List<Item> items = new ArrayList<>();

        try {
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            items.add(new Item("db", "Cơ sở dữ liệu (PostgreSQL)", "OK", "Kết nối bình thường"));
        } catch (Exception e) {
            items.add(new Item("db", "Cơ sở dữ liệu (PostgreSQL)", "ERROR", "Không kết nối được"));
        }

        try {
            String pong = redisTemplate.execute((org.springframework.data.redis.core.RedisCallback<String>)
                    (RedisConnection c) -> c.ping());
            items.add(new Item("redis", "Redis (OTP, phiên đăng nhập, khóa đăng nhập)", "OK",
                    "Kết nối bình thường" + (pong == null ? "" : " (" + pong + ")")));
        } catch (Exception e) {
            items.add(new Item("redis", "Redis (OTP, phiên đăng nhập, khóa đăng nhập)", "ERROR",
                    "Không kết nối được. OTP và khóa đăng nhập sẽ không hoạt động"));
        }

        items.add(configured("mail", "Email (gửi OTP, thông báo đơn)",
                notBlank(mailUsername) && notBlank(mailHost), "Đã cấu hình máy chủ " + mailHost,
                "Chưa cấu hình MAIL_USERNAME / MAIL_PASSWORD"));

        boolean vnpayOk = notBlank(vnPayConfig.getTmnCode()) && notBlank(vnPayConfig.getHashSecret());
        String mode = vnPayConfig.getPayUrl() != null && vnPayConfig.getPayUrl().contains("sandbox")
                ? "môi trường thử (sandbox)" : "môi trường thật";
        String vnpayDetail = "Đã cấu hình, " + mode + (vnPayConfig.isMockEnabled() ? ", ĐANG BẬT cổng giả lập" : "");
        Item vnpay = configured("vnpay", "VNPay (thanh toán và hoàn tiền)", vnpayOk, vnpayDetail,
                "Chưa cấu hình VNPAY_TMN_CODE / VNPAY_HASH_SECRET");
        items.add(vnPayConfig.isMockEnabled() && vnpayOk
                ? new Item(vnpay.key(), vnpay.label(), "WARN", vnpayDetail) : vnpay);

        items.add(configured("ghn", "Giao Hàng Nhanh (GHN)", notBlank(ghnToken) && notBlank(ghnShopId),
                "Đã cấu hình", "Chưa cấu hình GHN_TOKEN / GHN_SHOP_ID"));
        items.add(configured("ghtk", "Giao Hàng Tiết Kiệm (GHTK)", notBlank(ghtkToken),
                "Đã cấu hình", "Chưa cấu hình GHTK_TOKEN"));
        items.add(configured("cloudinary", "Cloudinary (lưu ảnh)", notBlank(cloudName) && notBlank(cloudKey),
                "Đã cấu hình", "Chưa cấu hình Cloudinary, ảnh sẽ không tải lên được"));

        return ResponseEntity.ok(ApiResponse.success(items));
    }

    private static Item configured(String key, String label, boolean ok, String okDetail, String missingDetail) {
        return ok ? new Item(key, label, "CONFIGURED", okDetail) : new Item(key, label, "MISSING", missingDetail);
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank() && !s.startsWith("${");
    }
}
