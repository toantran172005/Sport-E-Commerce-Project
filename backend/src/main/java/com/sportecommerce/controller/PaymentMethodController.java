package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.PaymentMethodRequest;
import com.sportecommerce.dto.response.PaymentMethodResponse;
import com.sportecommerce.exception.AppException;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.service.PaymentMethodService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Tài khoản thanh toán ưa thích của khách đang đăng nhập (/api/users/** yêu cầu đăng nhập). */
@RestController
@RequestMapping("/api/users/me/payment-methods")
@RequiredArgsConstructor
public class PaymentMethodController {

    private final PaymentMethodService paymentMethodService;

    private static Long requireUserId(UserPrincipal principal) {
        if (principal == null) {
            throw new AppException("Vui lòng đăng nhập!");
        }
        return principal.getId();
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<PaymentMethodResponse>>> list(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(paymentMethodService.list(requireUserId(principal))));
    }

    @GetMapping("/options")
    public ResponseEntity<ApiResponse<List<PaymentMethodResponse.Option>>> options() {
        return ResponseEntity.ok(ApiResponse.success(paymentMethodService.getOptions()));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<PaymentMethodResponse>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PaymentMethodRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã lưu tài khoản thanh toán",
                paymentMethodService.create(requireUserId(principal), request)));
    }

    @PatchMapping("/{id}/default")
    public ResponseEntity<ApiResponse<PaymentMethodResponse>> setDefault(
            @AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        return ResponseEntity.ok(ApiResponse.success("Đã đặt làm mặc định",
                paymentMethodService.setDefault(requireUserId(principal), id)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        paymentMethodService.delete(requireUserId(principal), id);
        return ResponseEntity.ok(ApiResponse.success("Đã xóa tài khoản thanh toán", null));
    }
}
