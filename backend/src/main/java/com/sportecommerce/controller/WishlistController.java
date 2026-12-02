package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.response.WishlistResponse;
import com.sportecommerce.exception.AppException;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.service.WishlistService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/wishlist")
@RequiredArgsConstructor
public class WishlistController {

    private final WishlistService wishlistService;

    private Long requireUserId(UserPrincipal userPrincipal) {
        if (userPrincipal == null) {
            throw new AppException("Vui lòng đăng nhập để sử dụng danh sách yêu thích", HttpStatus.UNAUTHORIZED);
        }
        return userPrincipal.getId();
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<WishlistResponse>>> getWishlist(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        List<WishlistResponse> response = wishlistService.getWishlist(requireUserId(userPrincipal));
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách yêu thích thành công", response));
    }

    @GetMapping("/ids")
    public ResponseEntity<ApiResponse<List<Long>>> getWishlistProductIds(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        List<Long> response = wishlistService.getWishlistProductIds(requireUserId(userPrincipal));
        return ResponseEntity.ok(ApiResponse.success("Lấy danh sách sản phẩm yêu thích thành công", response));
    }

    @PostMapping("/{productId}")
    public ResponseEntity<ApiResponse<Map<String, Boolean>>> toggleWishlist(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable Long productId) {
        boolean added = wishlistService.toggleWishlist(requireUserId(userPrincipal), productId);
        String msg = added ? "Đã thêm vào danh sách yêu thích" : "Đã xóa khỏi danh sách yêu thích";
        return ResponseEntity.ok(ApiResponse.success(msg, Map.of("added", added)));
    }

    @PostMapping("/toggle/{productId}")
    public ResponseEntity<ApiResponse<Map<String, Boolean>>> toggleWishlistAlias(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable Long productId) {
        return toggleWishlist(userPrincipal, productId);
    }

    @DeleteMapping("/{productId}")
    public ResponseEntity<ApiResponse<Void>> removeFromWishlist(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable Long productId) {
        wishlistService.removeFromWishlist(requireUserId(userPrincipal), productId);
        return ResponseEntity.ok(ApiResponse.success("Đã xóa khỏi danh sách yêu thích", null));
    }

    @GetMapping("/check/{productId}")
    public ResponseEntity<ApiResponse<Map<String, Boolean>>> checkWishlist(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable Long productId) {
        boolean inWishlist = wishlistService.isInWishlist(requireUserId(userPrincipal), productId);
        return ResponseEntity.ok(ApiResponse.success("Kiểm tra yêu thích thành công", Map.of("inWishlist", inWishlist)));
    }
}
