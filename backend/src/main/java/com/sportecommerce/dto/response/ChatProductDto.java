package com.sportecommerce.dto.response;

import lombok.Builder;

@Builder
public record ChatProductDto(
        Long id,
        String name,
        String slug,
        String imageUrl,
        Double basePrice,
        Double salePrice,
        Double avgRating,
        Integer reviewCount,
        String brandName,
        String categoryName,
        Long defaultVariantId,
        String defaultVariantSize,
        String defaultVariantColor
) {
}
