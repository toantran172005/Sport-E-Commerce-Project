package com.sportecommerce.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

/** Yêu cầu hoàn tất giao dịch ở cổng thanh toán giả lập (chỉ dev/test). */
@Getter
@Setter
public class MockPaymentRequest {

    @NotNull(message = "Vui lòng chọn đơn hàng")
    private Long orderId;

    /** true: giả lập thanh toán thành công; false: giả lập khách hủy/thất bại. */
    @NotNull(message = "Thiếu kết quả thanh toán thử nghiệm")
    private Boolean success;
}
