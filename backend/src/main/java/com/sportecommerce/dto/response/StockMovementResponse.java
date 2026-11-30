package com.sportecommerce.dto.response;

import com.sportecommerce.enums.StockMovementType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StockMovementResponse {
    private Long id;
    private Long variantId;
    private Long productId;
    private String productName;
    private String sku;
    /** Cỡ / màu của phân loại, ví dụ "41 · Trắng". */
    private String variantLabel;
    private StockMovementType type;
    private Integer quantityChange;
    private Integer stockAfter;
    private String note;
    private Long orderId;
    /** Tên nhân viên thực hiện; null nếu hệ thống tự ghi. */
    private String createdByName;
    private Instant createdAt;
}
