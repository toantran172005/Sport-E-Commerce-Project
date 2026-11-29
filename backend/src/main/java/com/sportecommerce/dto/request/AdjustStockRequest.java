package com.sportecommerce.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

/** Kiểm kê: đặt lại số lượng thực tế cho một hoặc nhiều phân loại (bắt buộc có lý do). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdjustStockRequest {

    @NotEmpty(message = "Vui lòng nhập số lượng thực tế cho ít nhất một phân loại")
    @Valid
    private List<Item> items;

    @NotBlank(message = "Vui lòng nhập lý do kiểm kê")
    @Size(max = 255, message = "Lý do tối đa 255 ký tự")
    private String reason;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Item {
        @NotNull(message = "Vui lòng chọn phân loại sản phẩm")
        private Long variantId;

        @NotNull(message = "Vui lòng nhập số lượng thực tế")
        @Min(value = 0, message = "Số lượng thực tế không được âm")
        @Max(value = 10000000, message = "Số lượng thực tế quá lớn")
        private Integer newStock;
    }
}
