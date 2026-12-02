package com.sportecommerce.util;

import com.sportecommerce.dto.response.CouponResponse;
import com.sportecommerce.dto.response.PaymentResponse;
import com.sportecommerce.dto.response.PlaceOrderResponse;
import com.sportecommerce.entity.Coupon;
import com.sportecommerce.entity.Order;
import com.sportecommerce.entity.OrderItem;
import com.sportecommerce.entity.Payment;
import com.sportecommerce.dto.response.CategoryResponse;
import com.sportecommerce.dto.response.ProductImageResponse;
import com.sportecommerce.dto.response.ProductResponse;
import com.sportecommerce.dto.response.ProductSummaryResponse;
import com.sportecommerce.dto.response.ProductVariantResponse;
import com.sportecommerce.dto.response.UserResponse;
import com.sportecommerce.entity.Category;
import com.sportecommerce.entity.Product;
import com.sportecommerce.entity.ProductImage;
import com.sportecommerce.entity.ProductVariant;
import com.sportecommerce.entity.User;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import com.sportecommerce.repository.ReviewRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class MapperUtil {

    /** Thời gian giữ đơn chờ thanh toán online (phút); phải trùng với job hủy đơn quá hạn. */
    @Value("${app.order.unpaid-expire-minutes:1440}")
    private long unpaidExpireMinutes = 1440;

    @Autowired(required = false)
    private ReviewRepository reviewRepository;

    public PlaceOrderResponse mapOrderToPlaceOrderResponse(Order order) {
        return PlaceOrderResponse
                .builder()
                .orderId(order.getId())
                .orderCode(order.getOrderCode())
                .totalAmount(order.getTotalAmount())
                .build();
    }

    public com.sportecommerce.dto.response.OrderDetailResponse mapOrderToOrderDetailResponse(Order order) {
        return mapOrderToOrderDetailResponse(order, null, false);
    }

    public com.sportecommerce.dto.response.OrderDetailResponse mapOrderToOrderDetailResponse(Order order, List<OrderItem> items) {
        return mapOrderToOrderDetailResponse(order, items, false, null);
    }

    public com.sportecommerce.dto.response.OrderDetailResponse mapOrderToOrderDetailResponse(
            Order order, List<OrderItem> items, Set<Long> preloadedReviewedItemIds) {
        return mapOrderToOrderDetailResponse(order, items, false, preloadedReviewedItemIds);
    }

    /** Batch-map danh sách đơn hàng chỉ với 1 câu SQL kiểm tra trạng thái đánh giá (tránh N+1 query). */
    public List<com.sportecommerce.dto.response.OrderDetailResponse> mapOrdersToOrderDetailResponses(
            List<Order> orders, java.util.Map<Long, List<OrderItem>> itemsByOrderId) {
        if (orders == null || orders.isEmpty()) {
            return Collections.emptyList();
        }
        List<Long> allItemIds = itemsByOrderId.values().stream()
                .flatMap(List::stream)
                .map(OrderItem::getId)
                .filter(Objects::nonNull)
                .collect(Collectors.toList());
        Set<Long> reviewedIds = (reviewRepository != null && !allItemIds.isEmpty())
                ? new HashSet<>(reviewRepository.findReviewedOrderItemIds(allItemIds))
                : Collections.emptySet();
        return orders.stream()
                .map(o -> mapOrderToOrderDetailResponse(
                        o,
                        itemsByOrderId.getOrDefault(o.getId(), Collections.emptyList()),
                        reviewedIds))
                .collect(Collectors.toList());
    }

    /** Dùng cho API chi tiết 1 đơn: kèm các mốc trạng thái để dựng lộ trình giao hàng. */
    public com.sportecommerce.dto.response.OrderDetailResponse mapOrderToOrderDetailResponseWithHistory(Order order) {
        return mapOrderToOrderDetailResponse(order, null, true, null);
    }

    private com.sportecommerce.dto.response.OrderDetailResponse mapOrderToOrderDetailResponse(
            Order order, List<OrderItem> items, boolean includeHistory) {
        return mapOrderToOrderDetailResponse(order, items, includeHistory, null);
    }

    private com.sportecommerce.dto.response.OrderDetailResponse mapOrderToOrderDetailResponse(
            Order order, List<OrderItem> items, boolean includeHistory, Set<Long> preloadedReviewedItemIds) {
        String providerCode = null;
        String providerName = null;
        String trackingNum = null;
        com.sportecommerce.dto.response.OrderDetailResponse.ShipmentSummary shipmentSummary = null;

        if (order.getShipment() != null) {
            com.sportecommerce.entity.Shipment s = order.getShipment();
            trackingNum = s.getTrackingNumber();
            if (s.getProvider() != null) {
                providerCode = s.getProvider().getCode();
                providerName = s.getProvider().getName();
            }
            shipmentSummary = com.sportecommerce.dto.response.OrderDetailResponse.ShipmentSummary.builder()
                    .provider(com.sportecommerce.dto.response.OrderDetailResponse.ShipmentSummary.ProviderInfo.builder()
                            .code(providerCode)
                            .name(providerName)
                            .build())
                    .trackingNumber(trackingNum)
                    .status(s.getStatus() != null ? s.getStatus().name() : null)
                    .shippingFee(s.getShippingFee())
                    .shippedAt(s.getShippedAt())
                    .deliveredAt(s.getDeliveredAt())
                    .estimatedDeliveryDate(s.getEstimatedDeliveryDate())
                    .build();
        }

        List<com.sportecommerce.dto.response.OrderDetailResponse.StatusHistoryEntry> historyEntries = null;
        if (includeHistory && order.getOrderStatusHistories() != null) {
            historyEntries = order.getOrderStatusHistories().stream()
                    .filter(h -> h.getStatus() != null && h.getCreatedAt() != null)
                    .sorted(java.util.Comparator.comparing(com.sportecommerce.entity.OrderStatusHistory::getCreatedAt))
                    .map(h -> com.sportecommerce.dto.response.OrderDetailResponse.StatusHistoryEntry.builder()
                            .status(h.getStatus())
                            .createdAt(h.getCreatedAt())
                            .build())
                    .collect(Collectors.toList());
        }

        String returnReason = null;
        String returnRejectedReason = null;
        boolean pendingReturn = order.getStatus() == com.sportecommerce.enums.OrderStatus.RETURN_REQUESTED;
        if ((includeHistory || pendingReturn) && order.getOrderStatusHistories() != null) {
            List<com.sportecommerce.entity.OrderStatusHistory> sorted = order.getOrderStatusHistories().stream()
                    .filter(h -> h.getStatus() != null && h.getCreatedAt() != null)
                    .sorted(java.util.Comparator.comparing(com.sportecommerce.entity.OrderStatusHistory::getCreatedAt))
                    .collect(Collectors.toList());
            for (int i = 0; i < sorted.size(); i++) {
                com.sportecommerce.entity.OrderStatusHistory h = sorted.get(i);
                if (h.getStatus() == com.sportecommerce.enums.OrderStatus.RETURN_REQUESTED) {
                    returnReason = h.getNote();
                    if (i + 1 < sorted.size() && sorted.get(i + 1).getStatus() == com.sportecommerce.enums.OrderStatus.DELIVERED) {
                        returnRejectedReason = sorted.get(i + 1).getNote();
                    }
                }
            }
        }

        String payMethod = null;
        String payStatus = null;
        com.sportecommerce.dto.response.OrderDetailResponse.PaymentSummary paymentSummary = null;
        if (order.getPayment() != null) {
            com.sportecommerce.entity.Payment p = order.getPayment();
            payMethod = p.getMethod() != null ? p.getMethod().name() : null;
            payStatus = p.getStatus() != null ? p.getStatus().name() : null;
            paymentSummary = com.sportecommerce.dto.response.OrderDetailResponse.PaymentSummary.builder()
                    .method(payMethod)
                    .status(payStatus)
                    .amount(p.getAmount())
                    .transactionCode(p.getTransactionCode())
                    .paidAt(p.getPaidAt())
                    .refundedAt(p.getRefundedAt())
                    .refundTransactionCode(p.getRefundTransactionCode())
                    .refundBankCode(p.getRefundBankCode())
                    .refundBankName(p.getRefundBankName())
                    .refundAccountNumber(p.getRefundAccountNumber())
                    .refundAccountHolder(p.getRefundAccountHolder())
                    .build();
        }

        java.time.Instant paymentExpiresAt = null;
        if (order.getStatus() == com.sportecommerce.enums.OrderStatus.PENDING
                && order.getPayment() != null
                && order.getPayment().getMethod() != com.sportecommerce.enums.PaymentMethod.COD
                && order.getPayment().getStatus() != com.sportecommerce.enums.PaymentStatus.PAID
                && order.getCreatedAt() != null) {
            paymentExpiresAt = order.getCreatedAt().plus(java.time.Duration.ofMinutes(unpaidExpireMinutes));
        }

        com.sportecommerce.dto.response.OrderDetailResponse.UserSummary userSummary = null;
        String custName = null;
        String custPhone = null;
        String custEmail = null;
        if (order.getUser() != null) {
            User u = order.getUser();
            custName = u.getFullName();
            custPhone = u.getPhoneNumber();
            custEmail = u.getEmail();
            userSummary = com.sportecommerce.dto.response.OrderDetailResponse.UserSummary.builder()
                    .id(u.getId())
                    .fullName(custName)
                    .phoneNumber(custPhone)
                    .email(custEmail)
                    .build();
        }

        String recipientName = null;
        String recipientPhone = null;
        String recipientAddress = null;
        if (order.getShippingAddress() != null) {
            recipientName = order.getShippingAddress().getRecipientName();
            recipientPhone = order.getShippingAddress().getPhoneNumber();
            recipientAddress = order.getShippingAddress().fullAddress();
        } else if (order.getShippingAddressSnapshot() != null) {
            String snap = order.getShippingAddressSnapshot();
            String[] parts = snap.split(" - ");
            if (parts.length >= 1) recipientName = parts[0].trim();
            if (parts.length >= 2) recipientPhone = parts[1].trim();
            if (parts.length >= 3) recipientAddress = parts[2].trim();
        }

        List<com.sportecommerce.dto.response.OrderDetailResponse.OrderItemSummary> itemSummaries = null;
        List<OrderItem> orderItemsList = items != null ? items : order.getOrderItems();
        if (orderItemsList != null) {
            Set<Long> reviewedItemIds = preloadedReviewedItemIds;
            if (reviewedItemIds == null) {
                List<Long> itemIds = orderItemsList.stream()
                        .map(OrderItem::getId)
                        .filter(Objects::nonNull)
                        .collect(Collectors.toList());
                if (reviewRepository != null && !itemIds.isEmpty()) {
                    reviewedItemIds = new HashSet<>(reviewRepository.findReviewedOrderItemIds(itemIds));
                } else {
                    reviewedItemIds = Collections.emptySet();
                }
            }
            final Set<Long> finalReviewedIds = reviewedItemIds;
            itemSummaries = orderItemsList.stream().map(oi -> {
                String img = null;
                Long vId = null;
                Long pId = null;
                if (oi.getVariant() != null) {
                    vId = oi.getVariant().getId();
                    img = oi.getVariant().getImageUrl();
                    if (oi.getVariant().getProduct() != null) {
                        pId = oi.getVariant().getProduct().getId();
                    }
                }
                return com.sportecommerce.dto.response.OrderDetailResponse.OrderItemSummary.builder()
                        .id(oi.getId())
                        .productId(pId)
                        .variantId(vId)
                        .productName(oi.getProductNameSnapshot())
                        .productNameSnapshot(oi.getProductNameSnapshot())
                        .skuSnapshot(oi.getSkuSnapshot())
                        .variantSnapshot(oi.getVariantSnapshot())
                        .unitPrice(oi.getUnitPrice())
                        .price(oi.getUnitPrice())
                        .quantity(oi.getQuantity())
                        .subtotal(oi.getSubtotal())
                        .imageUrl(img)
                        .reviewed(oi.getId() != null && finalReviewedIds.contains(oi.getId()))
                        .build();
            }).collect(Collectors.toList());
        }

        return com.sportecommerce.dto.response.OrderDetailResponse.builder()
                .id(order.getId())
                .orderCode(order.getOrderCode())
                .status(order.getStatus())
                .subTotal(order.getSubTotal())
                .discountAmount(order.getDiscountAmount())
                .shippingFee(order.getShippingFee())
                .totalAmount(order.getTotalAmount())
                .recipientSnapshot(order.getShippingAddressSnapshot())
                .shippingAddressSnapshot(order.getShippingAddressSnapshot())
                .recipientName(recipientName)
                .recipientPhone(recipientPhone)
                .recipientAddress(recipientAddress)
                .note(order.getNote())
                .cancelReason(order.getCancelReason())
                .placedAt(order.getPlacedAt())
                .confirmedAt(order.getConfirmedAt())
                .receivedConfirmedAt(order.getReceivedConfirmedAt())
                .canceledAt(order.getCanceledAt())
                .createdAt(order.getCreatedAt())
                .updatedAt(order.getUpdatedAt())
                .paymentMethod(payMethod)
                .paymentStatus(payStatus)
                .paymentExpiresAt(paymentExpiresAt)
                .shippingProviderCode(providerCode)
                .shippingProviderName(providerName)
                .trackingNumber(trackingNum)
                .customerName(custName)
                .customerPhone(custPhone)
                .customerEmail(custEmail)
                .user(userSummary)
                .shipment(shipmentSummary)
                .payment(paymentSummary)
                .orderItems(itemSummaries)
                .statusHistory(historyEntries)
                .returnReason(returnReason)
                .returnRejectedReason(returnRejectedReason)
                .build();
    }

    public PaymentResponse mapToPaymentResponse(Payment payment, String paymentUrl, String message) {
        Order order = payment.getOrder();
        return PaymentResponse.builder()
                .paymentId(payment.getId())
                .orderId(order != null ? order.getId() : null)
                .orderCode(order != null ? order.getOrderCode() : null)
                .amount(payment.getAmount())
                .method(payment.getMethod())
                .status(payment.getStatus())
                .transactionCode(payment.getTransactionCode())
                .paidAt(payment.getPaidAt())
                .paymentUrl(paymentUrl)
                .message(message)
                .build();
    }

    public CouponResponse mapToCouponResponse(Coupon coupon) {
        return CouponResponse.builder()
                .id(coupon.getId())
                .code(coupon.getCode())
                .discountType(coupon.getDiscountType())
                .discountValue(coupon.getDiscountValue())
                .minOrderAmount(coupon.getMinOrderAmount())
                .maxDiscountAmount(coupon.getMaxDiscountAmount())
                .usageLimit(coupon.getUsageLimit())
                .usedCount(coupon.getUsedCount())
                .startDate(coupon.getStartDate())
                .endDate(coupon.getEndDate())
                .isActive(coupon.getIsActive())
                .build();
    }
    public CategoryResponse mapToCategoryResponse(Category c) {
        return CategoryResponse.builder()
                .id(c.getId())
                .parentId(c.getParent() != null ? c.getParent().getId() : null)
                .name(c.getName())
                .slug(c.getSlug())
                .description(c.getDescription())
                .imageUrl(c.getImageUrl())
                .isActive(c.getIsActive())
                .sortOrder(c.getSortOrder())
                .build();
    }

    public ProductSummaryResponse mapToProductSummaryResponse(Product p) {
        String primaryImageUrl = p.getProductImages().stream()
                .filter(img -> Boolean.TRUE.equals(img.getIsPrimary()))
                .map(ProductImage::getImageUrl)
                .findFirst()
                .orElseGet(() -> p.getProductImages().isEmpty()
                        ? null
                        : p.getProductImages().get(0).getImageUrl());

        int totalStock = p.getProductVariants() != null
                ? p.getProductVariants().stream()
                        .mapToInt(v -> v.getStock() != null ? v.getStock() : 0)
                        .sum()
                : 0;
        int variantCount = p.getProductVariants() != null ? p.getProductVariants().size() : 0;
        String primarySku = (p.getProductVariants() != null && !p.getProductVariants().isEmpty())
                ? p.getProductVariants().get(0).getSku()
                : null;

        List<ProductVariantResponse> variantSummaries = p.getProductVariants() != null
                ? p.getProductVariants().stream()
                        .map(v -> ProductVariantResponse.builder()
                                .id(v.getId())
                                .sku(v.getSku())
                                .size(v.getSize())
                                .color(v.getColor())
                                .price(v.getPrice())
                                .salePrice(v.getSalePrice())
                                .stock(v.getStock())
                                .isActive(v.getIsActive())
                                .imageUrl(v.getImageUrl())
                                .build())
                        .collect(Collectors.toList())
                : Collections.emptyList();

        return ProductSummaryResponse.builder()
                .id(p.getId())
                .name(p.getName())
                .slug(p.getSlug())
                .status(p.getStatus())
                .basePrice(p.getBasePrice())
                .salePrice(p.getSalePrice())
                .categoryId(p.getCategory() != null ? p.getCategory().getId() : null)
                .categoryName(p.getCategory() != null ? p.getCategory().getName() : null)
                .brandId(p.getBrand() != null ? p.getBrand().getId() : null)
                .brandName(p.getBrand() != null ? p.getBrand().getName() : null)
                .primaryImageUrl(primaryImageUrl)
                .avgRating(p.getAvgRating())
                .reviewCount(p.getReviewCount())
                .soldCount(p.getSoldCount() != null ? p.getSoldCount() : 0)
                .stock(totalStock)
                .isFeatured(p.getIsFeatured())
                .totalStock(totalStock)
                .variantCount(variantCount)
                .primarySku(primarySku)
                .variants(variantSummaries)
                .build();
    }

    public ProductResponse mapToProductResponse(Product p) {
        List<ProductVariantResponse> variantResponses = p.getProductVariants().stream()
                .map(v -> ProductVariantResponse.builder()
                        .id(v.getId())
                        .sku(v.getSku())
                        .size(v.getSize())
                        .color(v.getColor())
                        .price(v.getPrice())
                        .salePrice(v.getSalePrice())
                        .stock(v.getStock())
                        .isActive(v.getIsActive())
                        .imageUrl(v.getImageUrl())
                        .build())
                .collect(Collectors.toList());

        List<ProductImageResponse> imageResponses = p.getProductImages() == null
                ? Collections.emptyList()
                : p.getProductImages().stream()
                .map(i -> ProductImageResponse.builder()
                        .id(i.getId())
                        .imageUrl(i.getImageUrl())
                        .isPrimary(i.getIsPrimary())
                        .sortOrder(i.getSortOrder())
                        .build())
                .collect(Collectors.toList());

        return ProductResponse.builder()
                .id(p.getId())
                .categoryId(p.getCategory().getId())
                .categoryName(p.getCategory().getName())
                .brandId(p.getBrand() != null ? p.getBrand().getId() : null)
                .brandName(p.getBrand() != null ? p.getBrand().getName() : null)
                .name(p.getName())
                .slug(p.getSlug())
                .description(p.getDescription())
                .sportType(p.getSportType())
                .status(p.getStatus())
                .basePrice(p.getBasePrice())
                .salePrice(p.getSalePrice())
                .isFeatured(p.getIsFeatured())
                .avgRating(p.getAvgRating())
                .reviewCount(p.getReviewCount())
                .soldCount(p.getSoldCount())
                .variants(variantResponses)
                .images(imageResponses)
                .createdAt(p.getCreatedAt())
                .build();
    }

    public UserResponse mapToUserResponse(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .phoneNumber(user.getPhoneNumber())
                .fullName(user.getFullName())
                .avatarUrl(user.getAvatarUrl())
                .gender(user.getGender())
                .dateOfBirth(user.getDateOfBirth())
                .role(user.getRole())
                .status(user.getStatus())
                .mustChangePassword(user.getMustChangePassword())
                .emailVerifiedAt(user.getEmailVerifiedAt())
                .phoneVerifiedAt(user.getPhoneVerifiedAt())
                .lastLoginAt(user.getLastLoginAt())
                .createdAt(user.getCreatedAt())
                .build();
    }
}
