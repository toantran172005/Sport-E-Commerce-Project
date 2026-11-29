package com.sportecommerce.repository.spec;

import com.sportecommerce.entity.StockMovement;
import com.sportecommerce.enums.StockMovementType;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public class StockMovementSpecification {

    private StockMovementSpecification() {
    }

    /** Lọc theo loại biến động và từ khóa (tên sản phẩm hoặc mã hàng). */
    public static Specification<StockMovement> filterBy(StockMovementType type, String keyword) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (type != null) {
                predicates.add(cb.equal(root.get("type"), type));
            }
            if (keyword != null && !keyword.isBlank()) {
                Join<Object, Object> variant = root.join("variant");
                Join<Object, Object> product = variant.join("product");
                String like = "%" + keyword.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(product.get("name")), like),
                        cb.like(cb.lower(variant.get("sku")), like)));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
