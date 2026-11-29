package com.sportecommerce.event;

/** Một khoản thanh toán vừa chuyển sang "chờ hoàn tiền" (VD: tiền VNPay về sau khi đơn đã bị hủy). Phát trong transaction, xử lý sau commit. */
public record RefundRequestedEvent(Long orderId, Long customerId) {
}
