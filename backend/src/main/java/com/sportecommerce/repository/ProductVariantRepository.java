package com.sportecommerce.repository;

import com.sportecommerce.entity.ProductVariant;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProductVariantRepository extends JpaRepository<ProductVariant, Long> {
    boolean existsBySku(String sku);
    boolean existsBySkuAndIdNot(String sku, Long id);
    List<ProductVariant> findBySku(String sku);
    List<ProductVariant> findByProduct_Id(Long productId);
    List<ProductVariant> findByProduct_IdAndIsActiveTrue(Long productId);
    List<ProductVariant> findBySkuIn(java.util.Collection<String> skus);

    /**
     * Trừ kho nguyên tử: chỉ trừ khi còn đủ hàng. Trả về số dòng được cập nhật (0 = hết hàng).
     * Tránh race "kiểm tra rồi trừ" làm tồn kho âm khi nhiều người mua cùng lúc.
     */
    @Modifying(flushAutomatically = true)
    @Query("UPDATE ProductVariant v SET v.stock = v.stock - :qty WHERE v.id = :id AND v.stock >= :qty")
    int decreaseStockIfEnough(@Param("id") Long id, @Param("qty") int qty);

    /** Cộng kho nguyên tử (hủy đơn / hoàn trả). */
    @Modifying(flushAutomatically = true)
    @Query("UPDATE ProductVariant v SET v.stock = v.stock + :qty WHERE v.id = :id")
    int increaseStock(@Param("id") Long id, @Param("qty") int qty);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT pv FROM ProductVariant pv WHERE pv.id = :id")
    Optional<ProductVariant> findByIdWithLock(@Param("id") Long id);
}
