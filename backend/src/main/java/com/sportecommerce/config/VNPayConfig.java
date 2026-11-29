package com.sportecommerce.config;

import jakarta.annotation.PostConstruct;
import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

@Slf4j
@Configuration
@Getter
public class VNPayConfig {

    @Value("${vnpay.tmn-code}")
    private String tmnCode;

    @Value("${vnpay.hash-secret}")
    private String hashSecret;

    @Value("${vnpay.pay-url:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}")
    private String payUrl;

    @Value("${vnpay.return-url:http://localhost:5173/payment-result}")
    private String returnUrl;

    /** API hoàn tiền (merchant web API) của VNPay. */
    @Value("${vnpay.refund-url:https://sandbox.vnpayment.vn/merchant_webapi/api/transaction}")
    private String refundUrl;

    /** Cổng thanh toán giả lập (chỉ dev/test). */
    @Value("${app.payment.mock-enabled:false}")
    private boolean mockEnabled;

    /**
     * Hoàn tiền tự động qua API VNPay. Mặc định TẮT (tính năng đang hoàn thiện, sandbox VNPay chưa mở quyền refund):
     * toàn bộ hoàn tiền do nhân viên chuyển khoản thủ công vào tài khoản ngân hàng của khách.
     */
    @Value("${app.payment.vnpay-refund-enabled:false}")
    private boolean refundEnabled;

    @Value("${vnpay.mock-pay-url:http://localhost:5173/mock-vnpay}")
    private String mockPayUrl;

    private final String version = "2.1.0";
    private final String command = "pay";
    private final String currCode = "VND";

    @PostConstruct
    void guardMockMode() {
        if (!mockEnabled) {
            return;
        }
        // Chặn bật nhầm ở production: mock chỉ được phép khi đang trỏ cổng sandbox của VNPay
        if (payUrl == null || !payUrl.contains("sandbox")) {
            throw new IllegalStateException(
                    "app.payment.mock-enabled=true chỉ được dùng với cổng VNPay sandbox (vnpay.pay-url phải chứa 'sandbox').");
        }
        log.warn("=== CỔNG THANH TOÁN GIẢ LẬP ĐANG BẬT (chỉ dùng khi dev/test). Tắt bằng PAYMENT_MOCK_ENABLED=false ===");
    }
}
