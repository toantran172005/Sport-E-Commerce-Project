package com.sportecommerce.dto.response;

import java.time.Instant;

public record PaymentMethodResponse(Long id, String methodType, String bankCode, String bankName,
                                    String label, String last4, boolean isDefault, Instant createdAt) {

    /** Một lựa chọn trong danh mục phương thức/ngân hàng VNPay mà khách có thể đăng ký. */
    public record Option(String bankCode, String bankName, String methodType) {
    }
}
