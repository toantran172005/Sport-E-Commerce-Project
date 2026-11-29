package com.sportecommerce.service;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.response.NotificationResponse;
import com.sportecommerce.dto.response.PageResponse;
import com.sportecommerce.entity.Coupon;
import com.sportecommerce.entity.Order;
import com.sportecommerce.entity.Review;
import com.sportecommerce.enums.OrderStatus;

public interface NotificationService {

    void notifyPaymentSuccess(Order order);

    void notifyPaymentFailed(Order order);

    void notifyOrderPlaced(Order order);

    void notifyPromotionCreated(Coupon coupon, String description);

    void notifyStaffNewOrder(Long orderId, String orderCode);

    /** Báo cho nhân viên: khách vừa yêu cầu trả hàng, cần duyệt hoặc từ chối. */
    void notifyStaffReturnRequested(Long orderId, String orderCode);

    void notifyCustomerOrderStatusChanged(Long orderId, String orderCode, Long customerId,
                                           OrderStatus oldStatus, OrderStatus newStatus);

    // Tao thong bao REVIEW_REPLY cho khach hang khi ADMIN phan hoi (hoac sua phan hoi) danh gia cua ho
    void notifyReviewReply(Review review, boolean updated);

    /** Báo cho khách: cửa hàng đã hoàn tiền cho đơn. */
    void notifyRefundCompleted(Long orderId, String orderCode, Long customerId, double amount);

    // ===== Nhom 3: API cho man hinh thong bao cua user (NotificationController goi) =====

    ApiResponse<PageResponse<NotificationResponse>> getMyNotifications(Long userId, int page, int size);

    ApiResponse<Long> countUnread(Long userId);

    ApiResponse<Void> markAsRead(Long userId, Long notificationId);

    ApiResponse<Void> markAllAsRead(Long userId);
}
