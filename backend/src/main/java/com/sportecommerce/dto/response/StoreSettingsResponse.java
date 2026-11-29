package com.sportecommerce.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Cài đặt cửa hàng. Bản công khai không có chính sách đăng nhập (null thì không xuất ra JSON). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class StoreSettingsResponse {
    private String storeName;
    private String hotline;
    private String supportEmail;

    private long freeShipThreshold;
    private int lowStockThreshold;

    private boolean maintenanceEnabled;
    private String maintenanceMessage;

    private boolean bannerEnabled;
    private String bannerText;
    private String bannerType;

    private Integer loginMaxFailures;
    private Integer loginLockMinutes;
}
