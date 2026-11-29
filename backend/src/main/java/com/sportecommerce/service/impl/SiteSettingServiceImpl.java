package com.sportecommerce.service.impl;

import com.sportecommerce.cache.ProductCacheEvictor;
import com.sportecommerce.dto.request.StoreSettingsRequest;
import com.sportecommerce.dto.response.StoreSettingsResponse;
import com.sportecommerce.entity.SiteSetting;
import com.sportecommerce.exception.AppException;
import com.sportecommerce.repository.SiteSettingRepository;
import com.sportecommerce.service.SiteSettingService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SiteSettingServiceImpl implements SiteSettingService {

    static final String NAME = "store.name";
    static final String HOTLINE = "store.hotline";
    static final String EMAIL = "store.support_email";
    static final String FREE_SHIP = "shop.free_ship_threshold";
    static final String LOW_STOCK = "inventory.low_stock_threshold";
    static final String MAINT_ON = "maintenance.enabled";
    static final String MAINT_MSG = "maintenance.message";
    static final String BANNER_ON = "banner.enabled";
    static final String BANNER_TEXT = "banner.text";
    static final String BANNER_TYPE = "banner.type";
    static final String LOGIN_MAX = "auth.login_max_failures";
    static final String LOGIN_LOCK_MIN = "auth.login_lock_minutes";

    private static final String DEFAULT_NAME = "Delta Sport — Đồ thể thao cho người chơi thật";
    private static final String DEFAULT_HOTLINE = "1900 6868";
    private static final String DEFAULT_EMAIL = "cskh@deltasport.vn";
    private static final String DEFAULT_MAINT_MSG = "Cửa hàng đang bảo trì, vui lòng quay lại sau ít phút.";
    private static final Set<String> BANNER_TYPES = Set.of("INFO", "SUCCESS", "WARNING");
    private static final java.util.regex.Pattern HOTLINE_PATTERN = java.util.regex.Pattern.compile("^[0-9 .+()-]{6,20}$");
    private static final java.util.regex.Pattern EMAIL_PATTERN =
            java.util.regex.Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final SiteSettingRepository repository;
    private final ProductCacheEvictor productCacheEvictor;

    @Value("${app.login.max-failures:5}")
    private int defaultLoginMaxFailures;

    @Value("${app.login.lock-seconds:900}")
    private long defaultLoginLockSeconds;

    /** Bản sao trong bộ nhớ, xóa mỗi khi lưu cài đặt (hệ thống chạy một backend). */
    private volatile Map<String, String> snapshot;

    private Map<String, String> values() {
        Map<String, String> s = snapshot;
        if (s == null) {
            s = repository.findAll().stream()
                    .filter(x -> x.getValue() != null)
                    .collect(Collectors.toMap(SiteSetting::getKey, SiteSetting::getValue, (a, b) -> b, HashMap::new));
            snapshot = s;
        }
        return s;
    }

    private String str(String key, String def) {
        String v = values().get(key);
        return v == null ? def : v;
    }

    private long num(String key, long def) {
        try {
            String v = values().get(key);
            return v == null || v.isBlank() ? def : Long.parseLong(v.trim());
        } catch (NumberFormatException e) {
            return def;
        }
    }

    private boolean bool(String key) {
        return "true".equalsIgnoreCase(str(key, "false"));
    }

    @Override
    public long getFreeShipThreshold() {
        return Math.max(0, num(FREE_SHIP, 1_000_000L));
    }

    @Override
    public int getLowStockThreshold() {
        return (int) Math.max(1, num(LOW_STOCK, 10));
    }

    @Override
    public boolean isMaintenanceEnabled() {
        return bool(MAINT_ON);
    }

    @Override
    public String getMaintenanceMessage() {
        String m = str(MAINT_MSG, DEFAULT_MAINT_MSG);
        return m.isBlank() ? DEFAULT_MAINT_MSG : m;
    }

    @Override
    public int getLoginMaxFailures() {
        return (int) Math.max(1, num(LOGIN_MAX, defaultLoginMaxFailures));
    }

    @Override
    public long getLoginLockSeconds() {
        String v = values().get(LOGIN_LOCK_MIN);
        if (v == null || v.isBlank()) {
            return defaultLoginLockSeconds;
        }
        return Math.max(1, num(LOGIN_LOCK_MIN, defaultLoginLockSeconds / 60)) * 60;
    }

    private StoreSettingsResponse.StoreSettingsResponseBuilder base() {
        return StoreSettingsResponse.builder()
                .storeName(str(NAME, DEFAULT_NAME))
                .hotline(str(HOTLINE, DEFAULT_HOTLINE))
                .supportEmail(str(EMAIL, DEFAULT_EMAIL))
                .freeShipThreshold(getFreeShipThreshold())
                .lowStockThreshold(getLowStockThreshold())
                .maintenanceEnabled(isMaintenanceEnabled())
                .maintenanceMessage(getMaintenanceMessage())
                .bannerEnabled(bool(BANNER_ON))
                .bannerText(str(BANNER_TEXT, ""))
                .bannerType(str(BANNER_TYPE, "INFO"));
    }

    @Override
    @Transactional(readOnly = true)
    public StoreSettingsResponse getPublicSettings() {
        return base().build();
    }

    @Override
    @Transactional(readOnly = true)
    public StoreSettingsResponse getAdminSettings() {
        return base()
                .loginMaxFailures(getLoginMaxFailures())
                .loginLockMinutes((int) (getLoginLockSeconds() / 60))
                .build();
    }

    @Override
    @Transactional
    public StoreSettingsResponse update(Long actorId, StoreSettingsRequest r) {
        long oldLowStock = getLowStockThreshold();

        if (r.getStoreName() != null) {
            save(NAME, requireText(r.getStoreName(), "tên cửa hàng", 150), actorId);
        }
        if (r.getHotline() != null) {
            String h = r.getHotline().trim();
            if (!HOTLINE_PATTERN.matcher(h).matches()) {
                throw bad("Hotline chỉ gồm số, khoảng trắng và các ký tự + - ( ) . (từ 6 đến 20 ký tự)");
            }
            save(HOTLINE, h, actorId);
        }
        if (r.getSupportEmail() != null) {
            String e = r.getSupportEmail().trim();
            if (e.length() > 150 || !EMAIL_PATTERN.matcher(e).matches()) {
                throw bad("Email nhận liên hệ không hợp lệ");
            }
            save(EMAIL, e, actorId);
        }
        if (r.getFreeShipThreshold() != null) {
            long v = r.getFreeShipThreshold();
            if (v < 0 || v > 100_000_000L) {
                throw bad("Ngưỡng miễn phí ship phải từ 0 đến 100.000.000 đồng (0 là không áp dụng)");
            }
            save(FREE_SHIP, String.valueOf(v), actorId);
        }
        if (r.getLowStockThreshold() != null) {
            int v = r.getLowStockThreshold();
            if (v < 1 || v > 1000) {
                throw bad("Ngưỡng sắp hết hàng phải từ 1 đến 1000");
            }
            save(LOW_STOCK, String.valueOf(v), actorId);
        }
        if (r.getMaintenanceEnabled() != null) {
            save(MAINT_ON, String.valueOf(r.getMaintenanceEnabled()), actorId);
        }
        if (r.getMaintenanceMessage() != null) {
            String m = r.getMaintenanceMessage().trim();
            if (m.length() > 300) {
                throw bad("Nội dung bảo trì tối đa 300 ký tự");
            }
            save(MAINT_MSG, m, actorId);
        }
        if (r.getBannerEnabled() != null) {
            save(BANNER_ON, String.valueOf(r.getBannerEnabled()), actorId);
        }
        if (r.getBannerText() != null) {
            String t = r.getBannerText().trim();
            if (t.length() > 200) {
                throw bad("Nội dung thông báo tối đa 200 ký tự");
            }
            save(BANNER_TEXT, t, actorId);
        }
        if (r.getBannerType() != null) {
            String t = r.getBannerType().trim().toUpperCase();
            if (!BANNER_TYPES.contains(t)) {
                throw bad("Loại thông báo không hợp lệ");
            }
            save(BANNER_TYPE, t, actorId);
        }
        if (r.getLoginMaxFailures() != null) {
            int v = r.getLoginMaxFailures();
            if (v < 3 || v > 20) {
                throw bad("Số lần đăng nhập sai tối đa phải từ 3 đến 20");
            }
            save(LOGIN_MAX, String.valueOf(v), actorId);
        }
        if (r.getLoginLockMinutes() != null) {
            int v = r.getLoginLockMinutes();
            if (v < 1 || v > 1440) {
                throw bad("Thời gian khóa đăng nhập phải từ 1 đến 1440 phút");
            }
            save(LOGIN_LOCK_MIN, String.valueOf(v), actorId);
        }

        // Làm mới bản sao trong bộ nhớ SAU khi commit để request đọc xen giữa không nạp lại dữ liệu cũ
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                snapshot = null;
            }
        });
        if (r.getLowStockThreshold() != null && r.getLowStockThreshold() != oldLowStock) {
            productCacheEvictor.evictAfterCommit(); // danh sách sản phẩm đang cache theo ngưỡng cũ
        }
        snapshot = null; // nạp lại từ DB (đã gồm các giá trị vừa lưu trong giao dịch này) cho phản hồi
        return getAdminSettings();
    }

    private void save(String key, String value, Long actorId) {
        SiteSetting setting = repository.findById(key).orElseGet(() -> SiteSetting.builder().key(key).build());
        setting.setValue(value);
        setting.setUpdatedAt(Instant.now());
        setting.setUpdatedBy(actorId);
        repository.save(setting);
    }

    private static String requireText(String v, String label, int max) {
        String t = v.trim();
        if (t.isEmpty()) {
            throw bad("Vui lòng nhập " + label);
        }
        if (t.length() > max) {
            throw bad(label.substring(0, 1).toUpperCase() + label.substring(1) + " tối đa " + max + " ký tự");
        }
        return t;
    }

    private static AppException bad(String message) {
        return new AppException(message, HttpStatus.BAD_REQUEST);
    }
}
