package com.sportecommerce.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReturnOrderRequest {

    @NotBlank(message = "Lý do trả hàng không được để trống")
    @Size(max = 500, message = "Lý do trả hàng không được vượt quá 500 ký tự")
    private String reason;
}
