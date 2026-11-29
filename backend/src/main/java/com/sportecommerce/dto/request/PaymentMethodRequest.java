package com.sportecommerce.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class PaymentMethodRequest {

    /** Mã phương thức/ngân hàng theo danh mục của hệ thống (xem GET /payment-methods/options). */
    @NotBlank(message = "Vui lòng chọn phương thức thanh toán")
    @Size(max = 30, message = "Mã phương thức không hợp lệ")
    private String bankCode;

    @Size(max = 100, message = "Nhãn tối đa 100 ký tự")
    private String label;

    /** 4 số cuối thẻ/tài khoản (không bắt buộc). */
    @Pattern(regexp = "^$|\\d{4}", message = "4 số cuối phải gồm đúng 4 chữ số")
    private String last4;

    private Boolean makeDefault;
}
