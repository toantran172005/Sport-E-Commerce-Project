package com.sportecommerce.repository;

import com.sportecommerce.entity.StockMovement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface StockMovementRepository extends JpaRepository<StockMovement, Long>, JpaSpecificationExecutor<StockMovement> {

    /**
     * Ghi sổ kho cho mọi dòng hàng của một đơn bằng MỘT câu lệnh (không phát sinh truy vấn theo từng dòng).
     * sign = -1 khi bán (trừ kho), +1 khi hủy / trả hàng (hoàn kho). Tồn sau = tồn hiện tại của phân loại.
     */
    @Modifying
    @Query(value = "INSERT INTO stock_movements (variant_id, type, quantity_change, stock_after, note, order_id, created_at) "
            + "SELECT oi.variant_id, CAST(:type AS VARCHAR), oi.quantity * :sign, v.stock, CAST(:note AS VARCHAR), oi.order_id, NOW() "
            + "FROM order_items oi JOIN product_variants v ON v.id = oi.variant_id "
            + "WHERE oi.order_id = :orderId", nativeQuery = true)
    int logOrderMovements(@Param("orderId") Long orderId, @Param("type") String type,
                          @Param("sign") int sign, @Param("note") String note);
}
