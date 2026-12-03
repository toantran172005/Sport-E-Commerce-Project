package com.sportecommerce.config;

import com.sportecommerce.security.ClientInfo;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Ghi nhật ký mọi thao tác GHI (thêm/sửa/xóa) thành công của ADMIN/STAFF trên các chức năng quản trị.
 * Chỉ ghi ai làm gì ở đâu, KHÔNG ghi nội dung gửi lên (tránh lưu mật khẩu, dữ liệu cá nhân).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AuditInterceptor implements HandlerInterceptor {

    private static final Set<String> WRITE_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");

    private record Rule(String method, Pattern path, String label) {
        boolean matches(String m, String p) {
            return (method == null || method.equals(m)) && path.matcher(p).matches();
        }
    }

    private static Rule r(String method, String regex, String label) {
        return new Rule(method, Pattern.compile(regex), label);
    }

    // Quy tắc đầu tiên khớp sẽ được dùng
    private static final List<Rule> RULES = List.of(
            r("PATCH", "/api/orders/update-order-status", "Cập nhật trạng thái đơn hàng"),
            r("PATCH", "/api/admin/refunds/\\d+/refunded", "Xác nhận đã hoàn tiền thủ công"),
            r("POST", "/api/admin/refunds/\\d+/vnpay-refund", "Hoàn tiền qua VNPay"),
            r("PUT", "/api/admin/refunds/\\d+/account", "Cập nhật tài khoản nhận hoàn tiền"),
            r("POST", "/api/admin/inventory/import", "Nhập hàng vào kho"),
            r("POST", "/api/admin/inventory/adjust", "Kiểm kê tồn kho"),
            r("PUT", "/api/admin/settings", "Cập nhật cài đặt cửa hàng"),

            r("POST", "/api/admin/users/staff", "Tạo tài khoản nhân viên"),
            r("PUT", "/api/admin/users/staff/\\d+", "Sửa thông tin nhân viên"),
            r("DELETE", "/api/admin/users/staff/\\d+", "Xóa tài khoản nhân viên"),
            r("PATCH", "/api/admin/users/\\d+/lock", "Khóa tài khoản"),
            r("PATCH", "/api/admin/users/\\d+/unlock", "Mở khóa tài khoản"),
            r(null, "/api/admin/users/.*", "Quản lý người dùng"),

            r("POST", "/api/products", "Thêm sản phẩm"),
            r("PUT", "/api/products/\\d+", "Sửa sản phẩm"),
            r("DELETE", "/api/products/\\d+", "Xóa sản phẩm"),
            r("PATCH", "/api/products/\\d+/status", "Đổi trạng thái sản phẩm"),
            r(null, "/api/products/\\d+/(attributes|tags)(/.*)?", "Cập nhật thuộc tính / thẻ sản phẩm"),

            r("POST", "/api/brands", "Thêm thương hiệu"),
            r("PUT", "/api/brands/\\d+", "Sửa thương hiệu"),
            r("DELETE", "/api/brands/\\d+", "Xóa thương hiệu"),
            r("POST", "/api/categories", "Thêm danh mục"),
            r("PUT", "/api/categories/\\d+", "Sửa danh mục"),
            r("DELETE", "/api/categories/\\d+", "Xóa danh mục"),
            r("POST", "/api/tags", "Thêm thẻ sản phẩm"),
            r("PUT", "/api/tags/\\d+", "Sửa thẻ sản phẩm"),
            r("DELETE", "/api/tags/\\d+", "Xóa thẻ sản phẩm"),

            r("POST", "/api/coupons", "Thêm mã giảm giá"),
            r("PUT", "/api/coupons/\\d+", "Sửa mã giảm giá"),
            r(null, "/api/coupons/\\d+/toggle", "Bật/tắt mã giảm giá"),
            r("DELETE", "/api/coupons/\\d+", "Xóa mã giảm giá"),

            r("PUT", "/api(/admin)?/reviews/\\d+/status", "Duyệt / ẩn đánh giá"),
            r("POST", "/api(/admin)?/reviews/\\d+/reply", "Phản hồi đánh giá"),
            r("DELETE", "/api/reviews/\\d+/reply", "Xóa phản hồi đánh giá"),
            r("DELETE", "/api(/admin)?/reviews/\\d+", "Xóa đánh giá")
    );

    private final AuditLogService auditLogService;

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        try {
            String method = request.getMethod();
            if (!WRITE_METHODS.contains(method) || ex != null || response.getStatus() >= 400) {
                return;
            }
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth == null || !(auth.getPrincipal() instanceof UserPrincipal principal) || !principal.isStaff()) {
                return;
            }
            String path = request.getRequestURI();
            String label = labelFor(method, path);
            if (label == null) {
                return;
            }
            auditLogService.record(principal.getId(), principal.getUsername(), principal.getUser().getRole().name(),
                    label, method, path, response.getStatus(), ClientInfo.from(request).ipAddress());
        } catch (Exception e) {
            log.warn("Không ghi được nhật ký thao tác: {}", e.toString());
        }
    }

    private static String labelFor(String method, String path) {
        for (Rule rule : RULES) {
            if (rule.matches(method, path)) {
                return rule.label();
            }
        }
        // Các thao tác ghi khác dưới /api/admin/ vẫn được ghi để không bị sót
        if (path.startsWith("/api/admin/")) {
            return "Thao tác quản trị (" + method + ")";
        }
        return null;
    }
}
