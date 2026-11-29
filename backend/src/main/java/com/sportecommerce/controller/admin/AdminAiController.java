package com.sportecommerce.controller.admin;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.service.ai.ProductVectorSyncService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/ai")
public class AdminAiController {

    private final ProductVectorSyncService productVectorSyncService;

    public AdminAiController(ProductVectorSyncService productVectorSyncService) {
        this.productVectorSyncService = productVectorSyncService;
    }

    @PostMapping("/sync-products")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Integer> syncProducts() {
        int count = productVectorSyncService.syncAllProducts();
        return ApiResponse.success("Đồng bộ sản phẩm vào vector database thành công", count);
    }
}
