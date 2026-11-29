package com.sportecommerce.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

/** Nhập hàng: cộng thêm số lượng cho một hoặc nhiều phân loại. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportStockRequest {

    @NotEmpty(message = "Vui lòng nhập số lượng cho ít nhất một phân loại")
    @Valid
    private List<Item> items;

    @Size(max = 255, message = "Ghi chú tối đa 255 ký tự")
    private String note;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Item {
        @NotNull(message = "Vui lòng chọn phân loại sản phẩm")
        private Long variantId;

        @NotNull(message = "Vui lòng nhập số lượng nhập")
        @Min(value = 1, message = "Số lượng nhập phải lớn hơn 0")
        @Max(value = 100000, message = "Mỗi lần chỉ nhập tối đa 100.000 sản phẩm cho một phân loại")
        private Integer quantity;
    }
}
