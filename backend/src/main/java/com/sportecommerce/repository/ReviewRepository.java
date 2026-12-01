package com.sportecommerce.repository;

import com.sportecommerce.entity.Review;
import com.sportecommerce.enums.ReviewStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ReviewRepository extends JpaRepository<Review, Long> {
    @EntityGraph(attributePaths = {"product", "user", "reviewReply", "reviewReply.admin"})
    Page<Review> findByProductId(Long productId, Pageable pageable);

    @EntityGraph(attributePaths = {"product", "user", "reviewReply", "reviewReply.admin"})
    Page<Review> findByProductIdAndStatus(Long productId, ReviewStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"product", "user", "reviewReply", "reviewReply.admin"})
    List<Review> findByProductIdAndStatus(Long productId, ReviewStatus status);

    @EntityGraph(attributePaths = {"product", "user", "reviewReply", "reviewReply.admin"})
    Page<Review> findByStatus(ReviewStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"product", "user", "reviewReply", "reviewReply.admin"})
    List<Review> findByStatus(ReviewStatus status);

    @EntityGraph(attributePaths = {"product", "user", "reviewReply", "reviewReply.admin"})
    @Override
    List<Review> findAll();

    @EntityGraph(attributePaths = {"product", "user", "reviewReply", "reviewReply.admin"})
    @Override
    Page<Review> findAll(Pageable pageable);

    boolean existsByOrderItemId(Long orderItemId);

    @Query("SELECT r.orderItem.id FROM Review r WHERE r.orderItem.id IN :orderItemIds")
    List<Long> findReviewedOrderItemIds(@Param("orderItemIds") List<Long> orderItemIds);

    @Query("SELECT COUNT(oi) > 0 FROM OrderItem oi " +
           "WHERE oi.order.user.id = :userId " +
           "AND oi.variant.product.id = :productId " +
           "AND oi.order.status = com.sportecommerce.enums.OrderStatus.DELIVERED " +
           "AND NOT EXISTS (SELECT 1 FROM Review r WHERE r.orderItem.id = oi.id)")
    boolean hasUnreviewedDeliveredOrderItem(@Param("userId") Long userId, @Param("productId") Long productId);

    @Query("SELECT AVG(r.rating) FROM Review r WHERE r.product.id = :productId AND r.status = :status")
    Double calculateAverageRating(@Param("productId") Long productId, @Param("status") ReviewStatus status);

    @Query("SELECT COUNT(r) FROM Review r WHERE r.product.id = :productId AND r.status = :status")
    Integer countReviews(@Param("productId") Long productId, @Param("status") ReviewStatus status);
}
