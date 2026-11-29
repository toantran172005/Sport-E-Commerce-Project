package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.MarkRefundedRequest;
import com.sportecommerce.dto.request.RefundAccountRequest;
import com.sportecommerce.security.UserPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import com.sportecommerce.dto.response.RefundItemResponse;
import com.sportecommerce.service.PaymentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Danh sách khoản "chờ hoàn tiền" cho nhân viên. Hệ thống đồ án không hoàn tiền thật qua cổng thanh toán,
 * nên nhân viên hoàn thủ công rồi bấm xác nhận. Đường dẫn /api/admin/** chỉ cho ADMIN/STAFF (SecurityConfig).
 */
@RestController
@RequestMapping("/api/admin/refunds")
@RequiredArgsConstructor
public class RefundController {

    private final PaymentService paymentService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<RefundItemResponse>>> getRefunds(
            @RequestParam(required = false, defaultValue = "false") boolean refunded) {
        return ResponseEntity.ok(ApiResponse.success(paymentService.getRefunds(refunded)));
    }

    @PatchMapping("/{paymentId}/refunded")
    public ResponseEntity<ApiResponse<RefundItemResponse>> markRefunded(
            @PathVariable Long paymentId,
            @Valid @RequestBody(required = false) MarkRefundedRequest request) {
        String note = request != null ? request.getNote() : null;
        String code = request != null ? request.getTransactionCode() : null;
        return ResponseEntity.ok(ApiResponse.success("Đã xác nhận hoàn tiền", paymentService.markRefunded(paymentId, note, code)));
    }

    /** Hoàn lại qua API VNPay (khi lần tự động thất bại). Kết quả lỗi nằm ở trường refundError. */
    @PostMapping("/{paymentId}/vnpay-refund")
    public ResponseEntity<ApiResponse<RefundItemResponse>> refundViaVnPay(
            @PathVariable Long paymentId,
            @AuthenticationPrincipal UserPrincipal principal) {
        String actor = principal != null ? principal.getUsername() : "staff";
        RefundItemResponse result = paymentService.refundViaVnPay(paymentId, actor);
        String message = result.getRefundedAt() != null
                ? "Đã hoàn tiền qua VNPay"
                : "VNPay chưa hoàn được: " + (result.getRefundError() == null ? "không rõ lý do" : result.getRefundError());
        return ResponseEntity.ok(ApiResponse.success(message, result));
    }

    /** Nhân viên nhập/sửa tài khoản nhận tiền hoàn (khi khách cung cấp qua điện thoại). */
    @PutMapping("/{paymentId}/account")
    public ResponseEntity<ApiResponse<RefundItemResponse>> saveAccount(
            @PathVariable Long paymentId,
            @Valid @RequestBody RefundAccountRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Đã lưu tài khoản nhận hoàn tiền", paymentService.saveRefundAccountByStaff(paymentId, request)));
    }
}
