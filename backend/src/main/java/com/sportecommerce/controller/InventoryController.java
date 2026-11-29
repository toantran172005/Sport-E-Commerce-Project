package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.AdjustStockRequest;
import com.sportecommerce.dto.request.ImportStockRequest;
import com.sportecommerce.dto.response.PageResponse;
import com.sportecommerce.dto.response.StockMovementResponse;
import com.sportecommerce.enums.StockMovementType;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.service.InventoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Nhập hàng, kiểm kê và sổ kho. /api/admin/** chỉ cho ADMIN/STAFF (SecurityConfig). */
@RestController
@RequestMapping("/api/admin/inventory")
@RequiredArgsConstructor
public class InventoryController {

    private final InventoryService inventoryService;

    @PostMapping("/import")
    public ResponseEntity<ApiResponse<List<StockMovementResponse>>> importStock(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ImportStockRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã nhập hàng vào kho",
                inventoryService.importStock(principal.getId(), request)));
    }

    @PostMapping("/adjust")
    public ResponseEntity<ApiResponse<List<StockMovementResponse>>> adjustStock(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody AdjustStockRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã cập nhật số lượng kiểm kê",
                inventoryService.adjustStock(principal.getId(), request)));
    }

    @GetMapping("/movements")
    public ResponseEntity<ApiResponse<PageResponse<StockMovementResponse>>> getMovements(
            @RequestParam(required = false) StockMovementType type,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), safeSize, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        return ResponseEntity.ok(ApiResponse.success(inventoryService.getMovements(type, keyword, pageable)));
    }
}
