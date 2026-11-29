package com.sportecommerce.service.impl;

import com.sportecommerce.dto.response.StatisticsDtos;
import com.sportecommerce.exception.BadRequestException;
import com.sportecommerce.service.StatisticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Thống kê tính trực tiếp bằng SQL trên DB (không tính ở trình duyệt).
 * Doanh thu = tổng tiền (total_amount) của đơn ĐÃ GIAO (DELIVERED); đơn hủy/hoàn trả không tính.
 * Mốc thời gian của doanh thu là lúc giao hàng (shipments.delivered_at, nếu thiếu thì updated_at của đơn),
 * quy về múi giờ Việt Nam.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StatisticsServiceImpl implements StatisticsService {

    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    /** Thời điểm giao hàng quy về giờ VN (kiểu timestamp không múi giờ). */
    private static final String DELIVERED_AT =
            "(COALESCE(s.delivered_at, o.updated_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')";
    private static final String DELIVERED_FROM =
            " FROM orders o LEFT JOIN shipments s ON s.order_id = o.id WHERE o.status = 'DELIVERED' ";

    private final NamedParameterJdbcTemplate jdbc;
    private final com.sportecommerce.service.SiteSettingService siteSettingService;

    // ---------------------------------------------------------------- tổng quan

    @Override
    public StatisticsDtos.Overview getOverview() {
        LocalDate today = LocalDate.now(VN);
        LocalDateTime thisMonthStart = today.withDayOfMonth(1).atStartOfDay();
        LocalDateTime nextMonthStart = thisMonthStart.plusMonths(1);
        LocalDateTime prevMonthStart = thisMonthStart.minusMonths(1);

        MapSqlParameterSource p = new MapSqlParameterSource()
                .addValue("thisStart", ts(thisMonthStart))
                .addValue("nextStart", ts(nextMonthStart))
                .addValue("prevStart", ts(prevMonthStart));

        double revenueTotal = queryDouble("SELECT COALESCE(SUM(o.total_amount), 0)" + DELIVERED_FROM, p);
        double revenueThis = queryDouble("SELECT COALESCE(SUM(o.total_amount), 0)" + DELIVERED_FROM
                + " AND " + DELIVERED_AT + " >= :thisStart AND " + DELIVERED_AT + " < :nextStart", p);
        double revenuePrev = queryDouble("SELECT COALESCE(SUM(o.total_amount), 0)" + DELIVERED_FROM
                + " AND " + DELIVERED_AT + " >= :prevStart AND " + DELIVERED_AT + " < :thisStart", p);
        long deliveredThis = queryLong("SELECT COUNT(*)" + DELIVERED_FROM
                + " AND " + DELIVERED_AT + " >= :thisStart AND " + DELIVERED_AT + " < :nextStart", p);

        String placedAt = "(COALESCE(o.placed_at, o.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')";
        long ordersThis = queryLong("SELECT COUNT(*) FROM orders o WHERE " + placedAt
                + " >= :thisStart AND " + placedAt + " < :nextStart", p);
        long ordersPrev = queryLong("SELECT COUNT(*) FROM orders o WHERE " + placedAt
                + " >= :prevStart AND " + placedAt + " < :thisStart", p);
        long totalOrders = queryLong("SELECT COUNT(*) FROM orders", p);

        // Đơn PENDING nhân viên có thể tiếp nhận: loại đơn thanh toán online chưa trả tiền
        long pending = queryLong("SELECT COUNT(*) FROM orders o LEFT JOIN payments pay ON pay.order_id = o.id "
                + "WHERE o.status = 'PENDING' AND NOT (pay.method IS NOT NULL AND pay.method <> 'COD' "
                + "AND COALESCE(pay.status, '') <> 'PAID')", p);

        long customers = queryLong("SELECT COUNT(*) FROM users WHERE role = 'CUSTOMER'", p);
        long newCustomers = queryLong("SELECT COUNT(*) FROM users WHERE role = 'CUSTOMER' "
                + "AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') >= :thisStart "
                + "AND (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') < :nextStart", p);

        StatisticsDtos.CatalogStats catalog = getCatalogStats();

        Map<String, Object> rv = jdbc.queryForMap("SELECT AVG(rating)::float8 AS avg_rating, COUNT(*) AS cnt, "
                        + "COUNT(*) FILTER (WHERE rating >= 4) AS positive, "
                        + "COUNT(*) FILTER (WHERE rating < 4) AS negative "
                        + "FROM reviews WHERE status = 'APPROVED'", p);
        long pendingReviews = queryLong("SELECT COUNT(*) FROM reviews WHERE status = 'PENDING'", p);

        Double avg = rv.get("avg_rating") == null ? null : round1(((Number) rv.get("avg_rating")).doubleValue());

        return new StatisticsDtos.Overview(
                revenueTotal, revenueThis, revenuePrev, percentChange(revenueThis, revenuePrev),
                deliveredThis, ordersThis, ordersPrev, percentChange(ordersThis, ordersPrev),
                totalOrders, pending, customers, newCustomers,
                catalog.totalProducts(), catalog.totalVariants(), catalog.lowStockProducts(),
                catalog.lowStockVariants(), catalog.outOfStockVariants(),
                avg, ((Number) rv.get("cnt")).longValue(), ((Number) rv.get("positive")).longValue(),
                ((Number) rv.get("negative")).longValue(), pendingReviews);
    }

    @Override
    public StatisticsDtos.CatalogStats getCatalogStats() {
        MapSqlParameterSource p = new MapSqlParameterSource().addValue("low", siteSettingService.getLowStockThreshold());
        long products = queryLong("SELECT COUNT(*) FROM products WHERE deleted_at IS NULL", p);
        long variants = queryLong("SELECT COUNT(*) FROM product_variants v JOIN products pr ON pr.id = v.product_id "
                + "WHERE pr.deleted_at IS NULL", p);
        // Sản phẩm có ÍT NHẤT MỘT phân loại dưới ngưỡng (cùng cách tính với bộ lọc "Tồn kho thấp" ở trang Sản phẩm)
        long lowProducts = queryLong("SELECT COUNT(DISTINCT pr.id) FROM products pr "
                + "JOIN product_variants v ON v.product_id = pr.id "
                + "WHERE pr.deleted_at IS NULL AND v.stock < :low", p);
        long lowVariants = queryLong("SELECT COUNT(*) FROM product_variants v JOIN products pr ON pr.id = v.product_id "
                + "WHERE pr.deleted_at IS NULL AND v.stock < :low", p);
        long outVariants = queryLong("SELECT COUNT(*) FROM product_variants v JOIN products pr ON pr.id = v.product_id "
                + "WHERE pr.deleted_at IS NULL AND v.stock <= 0", p);
        return new StatisticsDtos.CatalogStats(products, variants, lowProducts, lowVariants, outVariants);
    }

    // ---------------------------------------------------------------- doanh thu theo thời gian

    @Override
    public StatisticsDtos.RevenueSeries getRevenue(String granularityRaw, LocalDate from, LocalDate to) {
        String granularity = granularityRaw == null ? "DAY" : granularityRaw.trim().toUpperCase();
        LocalDate today = LocalDate.now(VN);
        if (to == null) to = today;
        if (from == null) {
            from = switch (granularity) {
                case "MONTH" -> to.withDayOfMonth(1).minusMonths(11);
                case "YEAR" -> to.withDayOfYear(1).minusYears(4);
                default -> to.minusDays(29);
            };
        }
        if (from.isAfter(to)) {
            throw new BadRequestException("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc");
        }

        String trunc;
        DateTimeFormatter fmt;
        LocalDate start;
        int maxBuckets;
        switch (granularity) {
            case "DAY" -> {
                trunc = "day";
                fmt = DateTimeFormatter.ISO_LOCAL_DATE;
                start = from;
                maxBuckets = 366;
            }
            case "MONTH" -> {
                trunc = "month";
                fmt = DateTimeFormatter.ofPattern("yyyy-MM");
                start = from.withDayOfMonth(1);
                maxBuckets = 60;
            }
            case "YEAR" -> {
                trunc = "year";
                fmt = DateTimeFormatter.ofPattern("yyyy");
                start = from.withDayOfYear(1);
                maxBuckets = 20;
            }
            default -> throw new BadRequestException("Kiểu thống kê chỉ nhận: theo ngày, theo tháng hoặc theo năm");
        }

        // Dựng đủ các mốc (kể cả mốc không có đơn → 0)
        List<LocalDate> buckets = new ArrayList<>();
        for (LocalDate d = start; !d.isAfter(to); d = next(d, granularity)) {
            buckets.add(d);
            if (buckets.size() > maxBuckets) {
                throw new BadRequestException("Khoảng thời gian quá dài so với kiểu thống kê đã chọn (tối đa " + maxBuckets + " mốc), vui lòng chọn khoảng ngắn hơn");
            }
        }

        MapSqlParameterSource p = new MapSqlParameterSource()
                .addValue("from", ts(start.atStartOfDay()))
                .addValue("to", ts(to.plusDays(1).atStartOfDay()));
        String sql = "SELECT date_trunc('" + trunc + "', " + DELIVERED_AT + ") AS bucket, "
                + "SUM(o.total_amount) AS revenue, COUNT(*) AS orders" + DELIVERED_FROM
                + " AND " + DELIVERED_AT + " >= :from AND " + DELIVERED_AT + " < :to GROUP BY 1";

        Map<String, double[]> byKey = new HashMap<>();
        jdbc.query(sql, p, rs -> {
            LocalDate d = rs.getTimestamp("bucket").toLocalDateTime().toLocalDate();
            byKey.put(d.format(fmt), new double[]{rs.getDouble("revenue"), rs.getLong("orders")});
        });

        List<StatisticsDtos.RevenuePoint> points = new ArrayList<>();
        double totalRevenue = 0;
        long totalOrders = 0;
        for (LocalDate b : buckets) {
            String key = b.format(fmt);
            double[] v = byKey.getOrDefault(key, new double[]{0, 0});
            points.add(new StatisticsDtos.RevenuePoint(key, v[0], (long) v[1]));
            totalRevenue += v[0];
            totalOrders += (long) v[1];
        }
        return new StatisticsDtos.RevenueSeries(granularity, from.toString(), to.toString(),
                totalRevenue, totalOrders, points);
    }

    // ---------------------------------------------------------------- phân bố, top, cơ cấu

    @Override
    public List<StatisticsDtos.StatusCount> getOrderStatusBreakdown(LocalDate from, LocalDate to) {
        MapSqlParameterSource p = new MapSqlParameterSource();
        String placedAt = "(COALESCE(o.placed_at, o.created_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')";
        StringBuilder sql = new StringBuilder("SELECT o.status AS status, COUNT(*) AS cnt FROM orders o WHERE 1=1");
        appendRange(sql, p, placedAt, from, to);
        sql.append(" GROUP BY o.status ORDER BY cnt DESC");
        return jdbc.query(sql.toString(), p,
                (rs, i) -> new StatisticsDtos.StatusCount(rs.getString("status"), rs.getLong("cnt")));
    }

    @Override
    public List<StatisticsDtos.TopProduct> getTopProducts(LocalDate from, LocalDate to, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 20));
        MapSqlParameterSource p = new MapSqlParameterSource().addValue("limit", safeLimit);
        StringBuilder sql = new StringBuilder("SELECT pr.id AS id, pr.name AS name, SUM(oi.quantity) AS qty, "
                + "SUM(oi.subtotal) AS revenue FROM order_items oi "
                + "JOIN orders o ON o.id = oi.order_id LEFT JOIN shipments s ON s.order_id = o.id "
                + "JOIN product_variants v ON v.id = oi.variant_id JOIN products pr ON pr.id = v.product_id "
                + "WHERE o.status = 'DELIVERED'");
        appendRange(sql, p, DELIVERED_AT, from, to);
        sql.append(" GROUP BY pr.id, pr.name ORDER BY qty DESC, revenue DESC LIMIT :limit");
        return jdbc.query(sql.toString(), p, (rs, i) -> new StatisticsDtos.TopProduct(
                rs.getLong("id"), rs.getString("name"), rs.getLong("qty"), rs.getDouble("revenue")));
    }

    @Override
    public List<StatisticsDtos.CategoryShare> getCategoryShare(LocalDate from, LocalDate to) {
        MapSqlParameterSource p = new MapSqlParameterSource();
        StringBuilder sql = new StringBuilder("SELECT c.id AS id, c.name AS name, SUM(oi.subtotal) AS revenue, "
                + "SUM(oi.quantity) AS qty FROM order_items oi "
                + "JOIN orders o ON o.id = oi.order_id LEFT JOIN shipments s ON s.order_id = o.id "
                + "JOIN product_variants v ON v.id = oi.variant_id JOIN products pr ON pr.id = v.product_id "
                + "JOIN categories c ON c.id = pr.category_id WHERE o.status = 'DELIVERED'");
        appendRange(sql, p, DELIVERED_AT, from, to);
        sql.append(" GROUP BY c.id, c.name ORDER BY revenue DESC");

        List<Object[]> rows = jdbc.query(sql.toString(), p, (rs, i) -> new Object[]{
                rs.getLong("id"), rs.getString("name"), rs.getDouble("revenue"), rs.getLong("qty")});
        double total = rows.stream().mapToDouble(r -> (Double) r[2]).sum();
        List<StatisticsDtos.CategoryShare> result = new ArrayList<>();
        for (Object[] r : rows) {
            double revenue = (Double) r[2];
            result.add(new StatisticsDtos.CategoryShare((Long) r[0], (String) r[1], revenue, (Long) r[3],
                    total > 0 ? round1(revenue * 100.0 / total) : 0.0));
        }
        return result;
    }

    // ---------------------------------------------------------------- tiện ích

    private static void appendRange(StringBuilder sql, MapSqlParameterSource p, String expr, LocalDate from, LocalDate to) {
        if (from != null) {
            sql.append(" AND ").append(expr).append(" >= :rangeFrom");
            p.addValue("rangeFrom", ts(from.atStartOfDay()));
        }
        if (to != null) {
            sql.append(" AND ").append(expr).append(" < :rangeTo");
            p.addValue("rangeTo", ts(to.plusDays(1).atStartOfDay()));
        }
    }

    private static LocalDate next(LocalDate d, String granularity) {
        return switch (granularity) {
            case "MONTH" -> d.plusMonths(1);
            case "YEAR" -> d.plusYears(1);
            default -> d.plusDays(1);
        };
    }

    private static Timestamp ts(LocalDateTime t) {
        return Timestamp.valueOf(t);
    }

    private static Double percentChange(double current, double previous) {
        if (previous <= 0) return null;
        return round1((current - previous) * 100.0 / previous);
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private double queryDouble(String sql, MapSqlParameterSource p) {
        Double v = jdbc.queryForObject(sql, p, Double.class);
        return v == null ? 0 : v;
    }

    private long queryLong(String sql, MapSqlParameterSource p) {
        Long v = jdbc.queryForObject(sql, p, Long.class);
        return v == null ? 0 : v;
    }
}
