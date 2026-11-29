package com.sportecommerce.entity;

import com.sportecommerce.enums.StockMovementType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/** Một dòng trong sổ kho: mỗi lần tồn kho của một phân loại thay đổi. */
@Entity
@Table(name = "stock_movements")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@ToString(exclude = {"variant", "createdBy"})
@EqualsAndHashCode(of = "id")
public class StockMovement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", updatable = false, nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "variant_id", nullable = false)
    private ProductVariant variant;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 20)
    private StockMovementType type;

    /** Dương = nhập thêm, âm = giảm. */
    @Column(name = "quantity_change", nullable = false)
    private Integer quantityChange;

    /** Tồn kho của phân loại ngay sau lần thay đổi này. */
    @Column(name = "stock_after")
    private Integer stockAfter;

    @Column(name = "note", length = 255)
    private String note;

    /** Đơn hàng liên quan (bán / hủy / trả hàng). */
    @Column(name = "order_id")
    private Long orderId;

    /** Nhân viên thực hiện (null với biến động do hệ thống tự ghi). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
