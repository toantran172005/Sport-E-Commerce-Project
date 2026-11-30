package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.StoreSettingsRequest;
import com.sportecommerce.dto.response.StoreSettingsResponse;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.service.SiteSettingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/settings/store: công khai (footer, banner, bảo trì, ngưỡng freeship).
 * GET/PUT /api/admin/settings: chỉ ADMIN (SecurityConfig).
 */
@RestController
@RequiredArgsConstructor
public class SiteSettingController {

    private final SiteSettingService siteSettingService;

    @GetMapping("/api/settings/store")
    public ResponseEntity<ApiResponse<StoreSettingsResponse>> getPublic() {
        return ResponseEntity.ok(ApiResponse.success(siteSettingService.getPublicSettings()));
    }

    @GetMapping("/api/admin/settings")
    public ResponseEntity<ApiResponse<StoreSettingsResponse>> getForAdmin() {
        return ResponseEntity.ok(ApiResponse.success(siteSettingService.getAdminSettings()));
    }

    @PutMapping("/api/admin/settings")
    public ResponseEntity<ApiResponse<StoreSettingsResponse>> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody StoreSettingsRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã lưu cài đặt",
                siteSettingService.update(principal.getId(), request)));
    }
}
