package com.sportecommerce.service;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.CreatePaymentRequest;
import com.sportecommerce.dto.request.RefundAccountRequest;
import com.sportecommerce.dto.response.PaymentResponse;
import com.sportecommerce.dto.response.RefundItemResponse;
import jakarta.servlet.http.HttpServletRequest;

import java.util.List;
import java.util.Map;

public interface PaymentService {

    PaymentResponse createPayment(CreatePaymentRequest request, HttpServletRequest httpRequest);

    PaymentResponse confirmQrPayment(Long orderId);

    ApiResponse<Object> handleWebhook(Map<String, String> params);

    /**
     * IPN (server-to-server) của VNPay: trả về đúng định dạng {"RspCode","Message"} theo tài liệu VNPay.
     */
    Map<String, String> handleIpn(Map<String, String> params);

    /** Danh sách khoản cần hoàn tiền: refunded=false là đang chờ hoàn, true là đã hoàn. */
    List<RefundItemResponse> getRefunds(boolean refunded);

    /** Nhân viên xác nhận đã hoàn tiền thật cho khách (hoàn thủ công); transactionCode là mã chuyển khoản. */
    RefundItemResponse markRefunded(Long paymentId, String note, String transactionCode);

    /**
     * Tự động hoàn tiền qua API VNPay cho đơn thanh toán VNPay vừa hủy/hoàn trả. Chạy nền, không ném lỗi:
     * thất bại thì khoản vẫn nằm trong danh sách chờ hoàn để nhân viên hoàn thủ công.
     */
    void autoRefundVnPayForOrder(Long orderId);

    /** Nhân viên bấm hoàn lại qua API VNPay (khi lần tự động thất bại). */
    RefundItemResponse refundViaVnPay(Long paymentId, String actorEmail);

    /** Nhân viên nhập/sửa tài khoản nhận hoàn (khi khách cung cấp qua điện thoại). */
    RefundItemResponse saveRefundAccountByStaff(Long paymentId, RefundAccountRequest request);

    /** Khách lưu tài khoản nhận tiền hoàn cho đơn của chính mình. */
    void saveRefundAccountByCustomer(Long userId, Long orderId, RefundAccountRequest request);

    /**
     * Chỉ dùng khi bật cổng giả lập (dev/test): dựng chuỗi query kết quả thanh toán GIỐNG HỆT VNPay trả về
     * (đã ký bằng hash secret) để trang kết quả đi qua đúng luồng xác thực chữ ký + cập nhật đơn.
     */
    String buildMockGatewayResult(Long orderId, boolean success);

    PaymentResponse getPaymentByOrderId(Long orderId);

    PaymentResponse getPaymentById(Long paymentId);
}
