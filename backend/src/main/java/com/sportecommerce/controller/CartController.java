package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.CartItemRequest;
import com.sportecommerce.dto.request.SyncCartRequest;
import com.sportecommerce.dto.request.UpdateCartItemRequest;
import com.sportecommerce.dto.response.CartResponse;
import com.sportecommerce.exception.AppException;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.service.CartService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/cart")
@RequiredArgsConstructor
public class CartController {

    private final CartService cartService;

    private Long requireUserId(UserPrincipal userPrincipal) {
        if (userPrincipal == null) {
            throw new AppException("Vui lòng đăng nhập để sử dụng giỏ hàng", HttpStatus.UNAUTHORIZED);
        }
        return userPrincipal.getId();
    }

    @GetMapping
    public ResponseEntity<ApiResponse<CartResponse>> getCart(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        CartResponse response = cartService.getCart(requireUserId(userPrincipal));
        return ResponseEntity.ok(ApiResponse.success("Lấy giỏ hàng thành công", response));
    }

    @PostMapping("/items")
    public ResponseEntity<ApiResponse<CartResponse>> addToCart(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody CartItemRequest request) {
        CartResponse response = cartService.addToCart(requireUserId(userPrincipal), request);
        return ResponseEntity.ok(ApiResponse.success("Thêm vào giỏ hàng thành công", response));
    }

    @PutMapping("/items/{variantId}")
    public ResponseEntity<ApiResponse<CartResponse>> updateQuantity(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable Long variantId,
            @Valid @RequestBody UpdateCartItemRequest request) {
        CartResponse response = cartService.updateQuantity(requireUserId(userPrincipal), variantId, request.getQuantity());
        return ResponseEntity.ok(ApiResponse.success("Cập nhật số lượng thành công", response));
    }

    @DeleteMapping("/items/{variantId}")
    public ResponseEntity<ApiResponse<CartResponse>> removeItem(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable Long variantId) {
        CartResponse response = cartService.removeItem(requireUserId(userPrincipal), variantId);
        return ResponseEntity.ok(ApiResponse.success("Xóa sản phẩm khỏi giỏ hàng thành công", response));
    }

    @DeleteMapping("/items/id/{cartItemId}")
    public ResponseEntity<ApiResponse<CartResponse>> removeItemById(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable Long cartItemId) {
        CartResponse response = cartService.removeCartItemById(requireUserId(userPrincipal), cartItemId);
        return ResponseEntity.ok(ApiResponse.success("Xóa sản phẩm khỏi giỏ hàng thành công", response));
    }

    @DeleteMapping("/clear")
    public ResponseEntity<ApiResponse<Void>> clearCart(
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        cartService.clearCart(requireUserId(userPrincipal));
        return ResponseEntity.ok(ApiResponse.success("Đã làm trống giỏ hàng", null));
    }

    @PostMapping("/sync")
    public ResponseEntity<ApiResponse<CartResponse>> syncCart(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody SyncCartRequest request) {
        CartResponse response = cartService.syncCart(requireUserId(userPrincipal), request.getItems());
        return ResponseEntity.ok(ApiResponse.success("Đồng bộ giỏ hàng thành công", response));
    }
}
