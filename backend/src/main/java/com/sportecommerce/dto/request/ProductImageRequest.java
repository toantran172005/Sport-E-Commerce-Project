package com.sportecommerce.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductImageRequest {
    @NotBlank(message = "Vui lòng tải ảnh lên")
    private String imageUrl;

    private Boolean isPrimary;
    private Integer sortOrder;
}
