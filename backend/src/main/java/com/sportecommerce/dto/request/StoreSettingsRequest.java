package com.sportecommerce.dto.request;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Cập nhật từng phần: trường nào là null thì giữ nguyên giá trị cũ.
 * Việc kiểm tra giá trị nằm ở SiteSettingServiceImpl để thông báo lỗi bằng tiếng Việt thống nhất.
 */
@Getter
@Setter
@NoArgsConstructor
public class StoreSettingsRequest {
    private String storeName;
    private String hotline;
    private String supportEmail;

    private Long freeShipThreshold;
    private Integer lowStockThreshold;

    private Boolean maintenanceEnabled;
    private String maintenanceMessage;

    private Boolean bannerEnabled;
    private String bannerText;
    private String bannerType;

    private Integer loginMaxFailures;
    private Integer loginLockMinutes;
}
