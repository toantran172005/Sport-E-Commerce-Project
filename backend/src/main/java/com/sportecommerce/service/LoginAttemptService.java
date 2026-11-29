package com.sportecommerce.service;

import com.sportecommerce.exception.AppException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * Giới hạn đăng nhập sai THEO TÀI KHOẢN (lưu trong Redis).
 * Nginx chỉ giới hạn theo IP, nên kẻ dò mật khẩu đổi IP liên tục vẫn qua được; lớp này chặn theo email.
 * Nếu Redis lỗi thì bỏ qua (không để Redis hỏng làm cả hệ thống không đăng nhập được).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class LoginAttemptService {

    private final StringRedisTemplate redisTemplate;
    private final SiteSettingService siteSettingService;

    /** Ném 429 nếu tài khoản đang bị tạm khóa do nhập sai quá nhiều lần. */
    public void assertNotLocked(String email) {
        try {
            String key = key(email);
            long lockSeconds = siteSettingService.getLoginLockSeconds();
            String value = redisTemplate.opsForValue().get(key);
            if (value != null && parse(value) >= siteSettingService.getLoginMaxFailures()) {
                Long ttl = redisTemplate.getExpire(key);
                long minutes = Math.max(1, (ttl == null || ttl < 0 ? lockSeconds : ttl) / 60 + 1);
                throw new AppException("Bạn đã nhập sai mật khẩu quá nhiều lần, vui lòng thử lại sau khoảng "
                        + minutes + " phút hoặc dùng chức năng quên mật khẩu", HttpStatus.TOO_MANY_REQUESTS);
            }
        } catch (AppException e) {
            throw e;
        } catch (Exception e) {
            log.warn("Không kiểm tra được giới hạn đăng nhập (Redis): {}", e.toString());
        }
    }

    public void recordFailure(String email) {
        try {
            String key = key(email);
            long lockSeconds = siteSettingService.getLoginLockSeconds();
            int maxFailures = siteSettingService.getLoginMaxFailures();
            Long count = redisTemplate.opsForValue().increment(key);
            if (count != null && count == 1L) {
                redisTemplate.expire(key, Duration.ofSeconds(lockSeconds));
            } else if (count != null && count == maxFailures) {
                // Đủ số lần sai: tính lại thời gian khóa từ lúc này
                redisTemplate.expire(key, Duration.ofSeconds(lockSeconds));
            }
        } catch (Exception e) {
            log.warn("Không ghi được lần đăng nhập sai (Redis): {}", e.toString());
        }
    }

    public void clear(String email) {
        try {
            redisTemplate.delete(key(email));
        } catch (Exception e) {
            log.warn("Không xóa được bộ đếm đăng nhập sai (Redis): {}", e.toString());
        }
    }

    private String key(String email) {
        return "login:fail:" + (email == null ? "" : email.trim().toLowerCase());
    }

    private static long parse(String v) {
        try {
            return Long.parseLong(v);
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
