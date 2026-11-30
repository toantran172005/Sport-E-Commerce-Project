package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.response.StatisticsDtos;
import com.sportecommerce.service.StatisticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

/** Thống kê cho trang quản trị. Đường dẫn /api/admin/** chỉ cho ADMIN/STAFF (SecurityConfig). */
@RestController
@RequestMapping("/api/admin/statistics")
@RequiredArgsConstructor
public class StatisticsController {

    private final StatisticsService statisticsService;

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<StatisticsDtos.Overview>> overview() {
        return ResponseEntity.ok(ApiResponse.success(statisticsService.getOverview()));
    }

    @GetMapping("/catalog")
    public ResponseEntity<ApiResponse<StatisticsDtos.CatalogStats>> catalog() {
        return ResponseEntity.ok(ApiResponse.success(statisticsService.getCatalogStats()));
    }

    @GetMapping("/revenue")
    public ResponseEntity<ApiResponse<StatisticsDtos.RevenueSeries>> revenue(
            @RequestParam(defaultValue = "DAY") String granularity,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.success(statisticsService.getRevenue(granularity, from, to)));
    }

    @GetMapping("/order-status")
    public ResponseEntity<ApiResponse<List<StatisticsDtos.StatusCount>>> orderStatus(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.success(statisticsService.getOrderStatusBreakdown(from, to)));
    }

    @GetMapping("/top-products")
    public ResponseEntity<ApiResponse<List<StatisticsDtos.TopProduct>>> topProducts(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "5") int limit) {
        return ResponseEntity.ok(ApiResponse.success(statisticsService.getTopProducts(from, to, limit)));
    }

    @GetMapping("/category-share")
    public ResponseEntity<ApiResponse<List<StatisticsDtos.CategoryShare>>> categoryShare(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(ApiResponse.success(statisticsService.getCategoryShare(from, to)));
    }
}
