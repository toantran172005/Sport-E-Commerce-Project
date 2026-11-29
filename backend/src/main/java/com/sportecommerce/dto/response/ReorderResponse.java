package com.sportecommerce.dto.response;

import java.util.List;

/**
 * Kết quả "Mua lại": các món đã thêm vào giỏ, các món bị bỏ qua (kèm lý do) và giỏ hàng sau khi thêm.
 */
public record ReorderResponse(List<Added> addedItems, List<Skipped> skippedItems, CartResponse cart) {

    public record Added(Long productId, Long variantId, String productName, int quantity, String note) {
    }

    public record Skipped(String productName, String reason) {
    }
}
