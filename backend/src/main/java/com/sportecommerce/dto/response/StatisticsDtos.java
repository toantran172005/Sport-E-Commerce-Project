package com.sportecommerce.dto.response;

import java.util.List;

/** Các DTO của API thống kê (chỉ ADMIN/STAFF). Tiền tệ là VND. */
public final class StatisticsDtos {

    private StatisticsDtos() {
    }

    /** Số liệu tổng quan cho các thẻ KPI ở trang tổng quan. */
    public record Overview(
            double revenueTotal,
            double revenueThisMonth,
            double revenuePrevMonth,
            /** % thay đổi doanh thu tháng này so với tháng trước; null khi tháng trước chưa có doanh thu. */
            Double revenueChangePercent,
            long deliveredOrdersThisMonth,
            long ordersThisMonth,
            long ordersPrevMonth,
            Double ordersChangePercent,
            long totalOrders,
            /** Đơn PENDING mà nhân viên có thể tiếp nhận (không tính đơn VNPay chưa thanh toán). */
            long pendingOrders,
            long totalCustomers,
            long newCustomersThisMonth,
            long totalProducts,
            long totalVariants,
            long lowStockProducts,
            long lowStockVariants,
            long outOfStockVariants,
            /** Điểm trung bình các đánh giá đã duyệt; null khi chưa có đánh giá nào. */
            Double avgRating,
            long approvedReviews,
            long positiveReviews,
            long negativeReviews,
            long pendingReviews) {
    }

    /** Một mốc thời gian của biểu đồ doanh thu. period: yyyy-MM-dd | yyyy-MM | yyyy. */
    public record RevenuePoint(String period, double revenue, long orders) {
    }

    public record RevenueSeries(String granularity, String from, String to, double totalRevenue,
                                long totalOrders, List<RevenuePoint> points) {
    }

    public record StatusCount(String status, long count) {
    }

    public record TopProduct(Long productId, String name, long quantity, double revenue) {
    }

    public record CategoryShare(Long categoryId, String name, double revenue, long quantity, double percent) {
    }

    /** Số liệu kho cho trang Sản phẩm. */
    public record CatalogStats(long totalProducts, long totalVariants, long lowStockProducts,
                               long lowStockVariants, long outOfStockVariants) {
    }
}
