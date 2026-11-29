package com.sportecommerce.repository.spec;

import com.sportecommerce.entity.Product;
import com.sportecommerce.enums.ProductStatus;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public class ProductSpecification {
    public ProductSpecification() {
    }

    /** Ngưỡng mặc định khi không truyền vào (giá trị thật nằm trong Cài đặt: inventory.low_stock_threshold). */
    public static final int LOW_STOCK_THRESHOLD = 10;

    public static Specification<Product> filterBy(ProductStatus status, Long categoryId, Long brandId, Long tagId, String keyword, Double minPrice, Double maxPrice, Double rating){
        return filterBy(status, categoryId, brandId, tagId, keyword, minPrice, maxPrice, rating, null);
    }

    /**
     * @param lowStock true: chỉ lấy sản phẩm có ÍT NHẤT MỘT phân loại tồn kho dưới ngưỡng
     *                 (cùng cách đếm với thẻ "phân loại sắp hết hàng" ở trang Tổng quan).
     */
    public static Specification<Product> filterBy(ProductStatus status, Long categoryId, Long brandId, Long tagId, String keyword, Double minPrice, Double maxPrice, Double rating, Boolean lowStock){
        return filterBy(status, categoryId, brandId, tagId, keyword, minPrice, maxPrice, rating, lowStock, LOW_STOCK_THRESHOLD);
    }

    /** @param lowStockThreshold phân loại có tồn kho dưới mức này là "sắp hết hàng" (lấy từ Cài đặt) */
    public static Specification<Product> filterBy(ProductStatus status, Long categoryId, Long brandId, Long tagId, String keyword, Double minPrice, Double maxPrice, Double rating, Boolean lowStock, int lowStockThreshold){
        return (root, query, cb) -> {
            assert query != null;
            if(query.getResultType() != Long.class){
                root.fetch("category", JoinType.LEFT);
                root.fetch("brand", JoinType.LEFT);
            }

            List<Predicate> predicates = new ArrayList<>();

            predicates.add(cb.isNull(root.get("deletedAt")));

            if(status != null){
                predicates.add(cb.equal(root.get("status"), status));
            }

            if(categoryId != null){
                Predicate directCategory = cb.equal(root.get("category").get("id"), categoryId);
                Predicate parentCategory = cb.equal(root.get("category").get("parent").get("id"), categoryId);
                predicates.add(cb.or(directCategory, parentCategory));
            }

            if(brandId != null){
                predicates.add(cb.equal(root.get("brand").get("id"), brandId));
            }

            if (tagId != null) {
                Join<Object, Object> productTags = root.join("productTags", JoinType.INNER);
                predicates.add(cb.equal(productTags.get("tag").get("id"), tagId));
            }

            if(keyword != null && !keyword.isBlank()){
                predicates.add(cb.like(cb.lower(root.get("name")), "%" + keyword.toLowerCase() + "%"));
            }

            Expression<Double> effectivePrice = cb.coalesce(root.get("salePrice"), root.get("basePrice"));
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(effectivePrice, minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(effectivePrice, maxPrice));
            }

            if (rating != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("avgRating"), rating));
            }

            if (Boolean.TRUE.equals(lowStock)) {
                var sub = query.subquery(Long.class);
                var variant = sub.from(com.sportecommerce.entity.ProductVariant.class);
                sub.select(variant.get("id"))
                        .where(cb.equal(variant.get("product"), root),
                                cb.lessThan(variant.get("stock"), lowStockThreshold));
                predicates.add(cb.exists(sub));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

}
