package com.sportecommerce.dto.response;

import com.sportecommerce.enums.OrderStatus;
import com.sportecommerce.enums.PaymentMethod;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * 1 khoản thanh toán cần hoàn tiền cho khách (đơn đã thu tiền nhưng bị hủy/trả hàng).
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RefundItemResponse {
    private Long paymentId;
    private Long orderId;
    private String orderCode;
    private OrderStatus orderStatus;
    private String customerName;
    private String customerEmail;
    private String customerPhone;
    private Double amount;
    private PaymentMethod method;
    private String transactionCode;
    private Instant paidAt;
    private Instant refundedAt;
    private String refundNote;

    /** Tài khoản nhận tiền hoàn khách đã cung cấp (có thể chưa có). */
    private String refundBankCode;
    private String refundBankName;
    private String refundAccountNumber;
    private String refundAccountHolder;
    private String refundTransactionCode;
    /** VNPAY_API | MANUAL (khi đã hoàn). */
    private String refundChannel;
    /** Lý do lần gọi API VNPay gần nhất thất bại. */
    private String refundError;
    /** Có thể thử hoàn qua API VNPay (đơn thanh toán VNPay, chưa hoàn). */
    private Boolean vnpayRefundable;
    /** Hoàn tự động qua VNPay có đang bật không (tắt = tính năng đang hoàn thiện, hoàn thủ công). */
    private Boolean vnpayRefundEnabled;
    /** Hệ thống đang gọi API hoàn tiền VNPay (chưa có kết quả). */
    private Boolean refundInProgress;
    /** Được phép bấm "Đã hoàn thủ công": đơn COD/không qua API, hoặc đơn VNPay mà API đã báo lỗi. */
    private Boolean manualRefundAllowed;
}
