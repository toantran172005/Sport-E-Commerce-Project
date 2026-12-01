package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.ReviewReplyRequest;
import com.sportecommerce.dto.request.ReviewRequest;
import com.sportecommerce.dto.response.PageResponse;
import com.sportecommerce.dto.response.ReviewResponse;
import com.sportecommerce.enums.ReviewStatus;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.repository.ReviewRepository;
import com.sportecommerce.service.ReviewService;
import com.sportecommerce.exception.AppException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviewService;
    private final ReviewRepository reviewRepository;

    @GetMapping("/reviews/can-review")
    public ResponseEntity<ApiResponse<Map<String, Boolean>>> canReviewProduct(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @RequestParam Long productId) {
        boolean canReview = userPrincipal != null
                && productId != null
                && reviewRepository.hasUnreviewedDeliveredOrderItem(userPrincipal.getId(), productId);
        return ResponseEntity.ok(ApiResponse.success("OK", Map.of("canReview", canReview)));
    }

    @PostMapping("/reviews")
    public ResponseEntity<ApiResponse<ReviewResponse>> createReview(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody ReviewRequest request) {
        if (userPrincipal == null) {
            throw new AppException("Vui lòng đăng nhập để gửi đánh giá", HttpStatus.UNAUTHORIZED);
        }
        ReviewResponse response = reviewService.createReview(userPrincipal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Gửi đánh giá thành công", response));
    }

    @GetMapping({"/reviews/product/{productId}", "/products/{productId}/reviews"})
    public ResponseEntity<ApiResponse<Object>> getProductReviews(
            @PathVariable Long productId,
            @RequestParam(required = false) Integer rating,
            @RequestParam(required = false) Boolean hasImages,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @PageableDefault(sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        if (page == null && size == null && (rating != null || hasImages != null)) {
            List<ReviewResponse> list = reviewService.getProductReviewsList(productId, rating, hasImages);
            return ResponseEntity.ok(ApiResponse.success("Lấy danh sách đánh giá thành công", list));
        }

        PageResponse<ReviewResponse> response = reviewService.getProductReviews(productId, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách đánh giá thành công", response));
    }

    /** Công khai: chỉ trả đánh giá đã duyệt và luôn phân trang (tối đa 50/trang) để không lộ/ tải cả bảng. */
    @GetMapping("/reviews")
    public ResponseEntity<ApiResponse<PageResponse<ReviewResponse>>> getPublicReviews(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        Pageable safe = PageRequest.of(pageable.getPageNumber(), Math.min(pageable.getPageSize(), 50), pageable.getSort());
        PageResponse<ReviewResponse> response = reviewService.getAllReviews(ReviewStatus.APPROVED, safe);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách đánh giá thành công", response));
    }

    /** Quản trị (ADMIN/STAFF): mọi trạng thái; không truyền page/size thì trả toàn bộ danh sách như trước. */
    @GetMapping("/admin/reviews")
    public ResponseEntity<ApiResponse<Object>> getAllReviews(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size,
            @PageableDefault(sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        ReviewStatus reviewStatus = null;
        if (status != null && !status.equalsIgnoreCase("ALL") && !status.isBlank()) {
            try {
                reviewStatus = ReviewStatus.valueOf(status.toUpperCase());
            } catch (IllegalArgumentException ignored) {}
        }

        if (page == null && size == null) {
            List<ReviewResponse> list = reviewService.getAllReviewsList(reviewStatus);
            return ResponseEntity.ok(ApiResponse.success("Lấy toàn bộ đánh giá thành công", list));
        }

        PageResponse<ReviewResponse> response = reviewService.getAllReviews(reviewStatus, pageable);
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách đánh giá thành công", response));
    }

    @PutMapping({"/reviews/{id}/status", "/admin/reviews/{id}/status"})
    public ResponseEntity<ApiResponse<ReviewResponse>> updateReviewStatus(
            @PathVariable Long id,
            @RequestParam(required = false) String status,
            @RequestBody(required = false) java.util.Map<String, String> body) {

        String statusStr = status;
        if (statusStr == null && body != null && body.containsKey("status")) {
            statusStr = body.get("status");
        }
        if (statusStr == null) {
            statusStr = "APPROVED";
        }

        ReviewStatus reviewStatus = ReviewStatus.valueOf(statusStr.toUpperCase());
        ReviewResponse response = reviewService.updateReviewStatus(id, reviewStatus);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái đánh giá thành công", response));
    }

    @PostMapping({"/reviews/{id}/reply", "/admin/reviews/{id}/reply"})
    public ResponseEntity<ApiResponse<ReviewResponse>> replyToReview(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable Long id,
            @Valid @RequestBody ReviewReplyRequest request) {
        if (userPrincipal == null) {
            throw new AppException("Vui lòng đăng nhập quyền quản trị để phản hồi", HttpStatus.UNAUTHORIZED);
        }
        ReviewResponse response = reviewService.replyToReview(userPrincipal.getId(), id, request.getReplyText());
        return ResponseEntity.ok(ApiResponse.success("Phản hồi đánh giá thành công", response));
    }

    @DeleteMapping("/reviews/{id}/reply")
    public ResponseEntity<ApiResponse<Void>> removeReviewReply(@PathVariable Long id) {
        reviewService.removeReviewReply(id);
        return ResponseEntity.ok(ApiResponse.success("Thu hồi phản hồi thành công", null));
    }

    @DeleteMapping({"/reviews/{id}", "/admin/reviews/{id}"})
    public ResponseEntity<ApiResponse<Void>> deleteReview(@PathVariable Long id) {
        reviewService.deleteReview(id);
        return ResponseEntity.ok(ApiResponse.success("Xóa đánh giá thành công", null));
    }
}
