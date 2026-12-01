package com.sportecommerce.dto.response;

import com.sportecommerce.enums.OrderStatus;
import lombok.*;

import java.time.Instant;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OrderDetailResponse {
    private Long id;
    private String orderCode;
    private OrderStatus status;
    private Double subTotal;
    private Double discountAmount;
    private Double shippingFee;
    private Double totalAmount;
    private String recipientSnapshot;
    private String shippingAddressSnapshot;
    private String recipientName;
    private String recipientPhone;
    private String recipientAddress;
    private String note;
    private String cancelReason;
    private Instant placedAt;
    private Instant confirmedAt;
    /** Lúc khách xác nhận đã nhận hàng (null nếu chưa); đã xác nhận thì không thể trả hàng. */
    private Instant receivedConfirmedAt;
    private Instant canceledAt;
    private Instant createdAt;
    private Instant updatedAt;

    private String paymentMethod;
    private String paymentStatus;
    /** Hạn thanh toán (chỉ có khi đơn online đang chờ thanh toán). Quá hạn đơn bị tự hủy. */
    private Instant paymentExpiresAt;
    private String shippingProviderCode;
    private String shippingProviderName;
    private String trackingNumber;
    private String customerName;
    private String customerPhone;
    private String customerEmail;

    private UserSummary user;
    private ShipmentSummary shipment;
    private PaymentSummary payment;
    private List<OrderItemSummary> orderItems;
    /** Các mốc đổi trạng thái (cũ → mới) để hiển thị lộ trình đơn hàng cho khách; chỉ có ở API chi tiết đơn. */
    private List<StatusHistoryEntry> statusHistory;
    /** Lý do khách yêu cầu trả hàng (chỉ khi đơn đang ở RETURN_REQUESTED hoặc chi tiết đơn đã từng yêu cầu). */
    private String returnReason;
    /** Lý do nhân viên từ chối yêu cầu trả hàng gần nhất (đơn đã quay về DELIVERED); chỉ có ở API chi tiết đơn. */
    private String returnRejectedReason;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class StatusHistoryEntry {
        private OrderStatus status;
        private Instant createdAt;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class UserSummary {
        private Long id;
        private String fullName;
        private String email;
        private String phoneNumber;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ShipmentSummary {
        private ProviderInfo provider;
        private String trackingNumber;
        private String status;
        private Double shippingFee;
        private Instant shippedAt;
        private Instant deliveredAt;
        private java.time.LocalDate estimatedDeliveryDate;

        @Getter
        @Setter
        @NoArgsConstructor
        @AllArgsConstructor
        @Builder
        public static class ProviderInfo {
            private String code;
            private String name;
        }
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class PaymentSummary {
        private String method;
        private String status;
        private Double amount;
        private String transactionCode;
        private Instant paidAt;
        /** Thông tin hoàn tiền (chỉ chủ đơn và nhân viên xem được). */
        private Instant refundedAt;
        private String refundTransactionCode;
        private String refundBankCode;
        private String refundBankName;
        private String refundAccountNumber;
        private String refundAccountHolder;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class OrderItemSummary {
        private Long id;
        private Long productId;
        private Long variantId;
        private String productName;
        private String productNameSnapshot;
        private String skuSnapshot;
        private String variantSnapshot;
        private Double unitPrice;
        private Double price;
        private Integer quantity;
        private Double subtotal;
        private String imageUrl;
        private boolean reviewed;
    }
}
