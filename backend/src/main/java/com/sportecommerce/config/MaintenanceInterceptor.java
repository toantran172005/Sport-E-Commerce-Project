package com.sportecommerce.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.service.SiteSettingService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.nio.charset.StandardCharsets;

/**
 * Chế độ bảo trì: khi bật, mọi API trả 503 cho khách. ADMIN/STAFF vẫn dùng bình thường.
 * Vẫn cho qua: đăng nhập (để admin vào được), cài đặt công khai (để hiện trang bảo trì), health và
 * các callback thanh toán (VNPay vẫn gọi về khi đang bảo trì).
 */
@Component
@RequiredArgsConstructor
public class MaintenanceInterceptor implements HandlerInterceptor {

    private final SiteSettingService siteSettingService;
    private final ObjectMapper objectMapper;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        if (HttpMethod.OPTIONS.matches(request.getMethod()) || !siteSettingService.isMaintenanceEnabled()) {
            return true;
        }
        String path = request.getRequestURI();
        if (path.startsWith("/api/auth/") || path.startsWith("/api/settings/") || path.startsWith("/actuator/")
                || path.equals("/api/payments/vnpay-ipn") || path.equals("/api/payments/webhook")) {
            return true;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof UserPrincipal principal && principal.isStaff()) {
            return true;
        }
        response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setHeader("Retry-After", "300");
        response.getWriter().write(objectMapper.writeValueAsString(
                ApiResponse.error(siteSettingService.getMaintenanceMessage())));
        return false;
    }
}
