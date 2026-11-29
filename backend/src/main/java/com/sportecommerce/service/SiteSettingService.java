package com.sportecommerce.service;

import com.sportecommerce.dto.request.StoreSettingsRequest;
import com.sportecommerce.dto.response.StoreSettingsResponse;

public interface SiteSettingService {

    /** Bản công khai (footer, banner, bảo trì, ngưỡng freeship). Không gồm chính sách đăng nhập. */
    StoreSettingsResponse getPublicSettings();

    /** Bản đầy đủ cho quản trị viên. */
    StoreSettingsResponse getAdminSettings();

    StoreSettingsResponse update(Long actorId, StoreSettingsRequest request);

    /** Miễn phí ship khi tiền hàng từ mức này (đồng); 0 = tắt. */
    long getFreeShipThreshold();

    /** Phân loại có tồn kho dưới mức này là "sắp hết hàng". */
    int getLowStockThreshold();

    boolean isMaintenanceEnabled();

    String getMaintenanceMessage();

    int getLoginMaxFailures();

    long getLoginLockSeconds();
}
