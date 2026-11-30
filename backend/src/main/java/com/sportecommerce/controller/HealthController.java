package com.sportecommerce.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

/**
 * Endpoint công khai phục vụ kiểm tra trạng thái máy chủ (Health Check)
 * và giữ server thức (Anti-sleep ping trên Render Free Tier từ cron-job.org / UptimeRobot).
 */
@RestController
public class HealthController {

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, Object>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "timestamp", Instant.now().toString(),
                "service", "sport-ecommerce-backend"
        ));
    }
}
