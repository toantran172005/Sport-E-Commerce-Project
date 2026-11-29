package com.sportecommerce.service.impl;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.config.VNPayConfig;
import com.sportecommerce.dto.request.CreatePaymentRequest;
import com.sportecommerce.dto.request.RefundAccountRequest;
import com.sportecommerce.dto.response.PaymentResponse;
import com.sportecommerce.dto.response.RefundItemResponse;
import com.sportecommerce.entity.Order;
import com.sportecommerce.entity.Payment;
import com.sportecommerce.enums.OrderStatus;
import com.sportecommerce.enums.PaymentMethod;
import com.sportecommerce.enums.PaymentStatus;
import com.sportecommerce.event.RefundRequestedEvent;
import com.sportecommerce.exception.AppException;
import com.sportecommerce.exception.BadRequestException;
import com.sportecommerce.exception.ResourceNotFoundException;
import com.sportecommerce.repository.OrderRepository;
import com.sportecommerce.repository.PaymentRepository;
import com.sportecommerce.service.NotificationService;
import com.sportecommerce.service.NotificationStreamService;
import com.sportecommerce.service.OrderService;
import com.sportecommerce.service.PaymentService;
import com.sportecommerce.service.VnPayRefundClient;
import com.sportecommerce.util.MapperUtil;
import com.sportecommerce.util.VNPayUtil;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentServiceImpl implements PaymentService {

    private final PaymentRepository paymentRepository;
    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final NotificationService notificationService;
    private final VNPayConfig vnPayConfig;
    private final MapperUtil mapperUtil;
    private final NotificationStreamService streamService;
    private final VnPayRefundClient vnPayRefundClient;
    private final TransactionTemplate txTemplate;
    private final ApplicationEventPublisher eventPublisher;

    /** Quá khoảng này mà lần gọi VNPay chưa có kết quả (VD tiến trình chết giữa chừng) thì không coi là "đang hoàn" nữa. */
    private static final Duration REFUND_IN_FLIGHT_WINDOW = Duration.ofMinutes(3);

    /** Thời gian giữ đơn chờ thanh toán (phút), cùng cấu hình với job hủy đơn quá hạn. */
    @org.springframework.beans.factory.annotation.Value("${app.order.unpaid-expire-minutes:1440}")
    private long unpaidExpireMinutes = 1440;

    private static final DateTimeFormatter VNPAY_DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    /** Chạy tác vụ phụ (thông báo, SSE) SAU khi transaction hiện tại commit; lỗi của tác vụ không ảnh hưởng nghiệp vụ tiền. */
    private void afterCommit(Runnable task) {
        Runnable safe = () -> {
            try {
                task.run();
            } catch (Exception e) {
                log.warn("Tác vụ sau commit bị lỗi (bỏ qua): {}", e.toString());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    safe.run();
                }
            });
        } else {
            safe.run();
        }
    }

    /** Gửi thông báo cho đơn SAU commit: tách khỏi transaction ghi nhận thanh toán (lỗi thông báo không được làm mất giao dịch tiền). */
    private void notifyAfterCommit(Order order, java.util.function.Consumer<Order> action) {
        if (order.getUser() != null) {
            org.hibernate.Hibernate.initialize(order.getUser());
        }
        afterCommit(() -> action.accept(order));
    }

    private static boolean isRefundInProgress(Payment p) {
        return p.getRefundRequestedAt() != null
                && p.getRefundError() == null
                && p.getRefundedAt() == null
                && p.getRefundRequestedAt().isAfter(Instant.now().minus(REFUND_IN_FLIGHT_WINDOW));
    }

    /**
     * Được hoàn thủ công: đơn COD/không có mã VNPay, hoặc đơn VNPay mà API đã báo lỗi (tránh hoàn đôi).
     * Khi hoàn tự động qua VNPay đang TẮT thì mọi khoản đều hoàn thủ công.
     */
    private boolean isManualRefundAllowed(Payment p) {
        return !vnPayConfig.isRefundEnabled() || !isVnPayRefundable(p)
                || (p.getRefundError() != null && !isRefundInProgress(p));
    }

    @Override
    @Transactional
    public PaymentResponse createPayment(CreatePaymentRequest request, HttpServletRequest httpRequest) {
        // Khóa ghi dòng đơn: không để createPayment (mở 2 tab, bấm lại...) ghi đè PAID -> PENDING khi VNPay vừa báo thành công
        Order order = orderRepository.findByIdForUpdate(request.getOrderId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng này"));

        if (order.getStatus() == OrderStatus.CONFIRMED && order.getPayment() != null
                && order.getPayment().getStatus() == PaymentStatus.PAID) {
            throw new BadRequestException("Đơn hàng này đã được thanh toán thành công!");
        }

        if (order.getStatus() != OrderStatus.PENDING) {
            throw new BadRequestException("Đơn hàng không còn ở trạng thái chờ thanh toán!");
        }

        Payment existing = order.getPayment();
        if (existing != null && existing.getStatus() == PaymentStatus.PAID) {
            throw new BadRequestException("Đơn hàng này đã được thanh toán thành công!");
        }
        if (existing != null && existing.getMethod() != PaymentMethod.COD && request.getMethod() == PaymentMethod.COD) {
            // Chặn lách: đơn đã chọn thanh toán online thì không được đổi sang COD để nhân viên tiếp nhận khi chưa trả tiền
            throw new BadRequestException("Đơn hàng này đã chọn thanh toán trực tuyến nên không thể đổi sang thanh toán khi nhận hàng. Bạn hãy thanh toán hoặc hủy đơn.");
        }
        if (request.getMethod() != PaymentMethod.COD && order.getCreatedAt() != null
                && order.getCreatedAt().plus(java.time.Duration.ofMinutes(unpaidExpireMinutes)).isBefore(Instant.now())) {
            throw new BadRequestException("Đơn hàng đã quá hạn thanh toán, vui lòng đặt lại đơn mới!");
        }

        // 1. Thêm/cập nhật bản ghi payments với trạng thái PENDING
        Payment payment = paymentRepository.findByOrderId(order.getId())
                .orElseGet(() -> {
                    Payment newPayment = new Payment();
                    newPayment.setOrder(order);
                    return newPayment;
                });

        payment.setMethod(request.getMethod());
        payment.setAmount(order.getTotalAmount());
        payment.setStatus(PaymentStatus.PENDING);
        Payment savedPayment = paymentRepository.save(payment);

        if (request.getMethod() == PaymentMethod.COD) {
            notifyAfterCommit(order, notificationService::notifyOrderPlaced);

            return mapperUtil.mapToPaymentResponse(savedPayment, null,
                    "Đặt hàng thành công với hình thức thanh toán khi nhận hàng (COD).");
        }

        String paymentUrl = vnPayConfig.isMockEnabled()
                ? buildMockPaymentUrl(order)
                : buildVNPayPaymentUrl(order, request.getBankCode(), httpRequest);
        return mapperUtil.mapToPaymentResponse(savedPayment, paymentUrl,
                "Tạo thông tin thanh toán thành công, vui lòng chuyển hướng đến URL thanh toán.");
    }

    /**
     * Xác nhận thanh toán THỦ CÔNG (chỉ STAFF/ADMIN được gọi, kiểm tra ở controller).
     * Khách hàng KHÔNG được tự xác nhận: thanh toán online được ghi nhận tự động khi VNPay trả kết quả
     * có chữ ký hợp lệ (return URL hoặc IPN).
     */
    @Override
    @Transactional
    public PaymentResponse confirmQrPayment(Long orderId) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng này"));
        Payment payment = paymentRepository.findByOrderId(order.getId())
                .orElseGet(() -> {
                    Payment newPayment = new Payment();
                    newPayment.setOrder(order);
                    newPayment.setMethod(PaymentMethod.BANK_TRANSFER);
                    newPayment.setAmount(order.getTotalAmount());
                    return newPayment;
                });

        if (payment.getStatus() != PaymentStatus.PAID) {
            if (order.getStatus() != OrderStatus.PENDING) {
                throw new BadRequestException("Chỉ xác nhận thanh toán cho đơn đang chờ xử lý!");
            }
            payment.setStatus(PaymentStatus.PAID);
            if (payment.getTransactionCode() == null || payment.getTransactionCode().isEmpty()) {
                payment.setTransactionCode("MANUAL-" + System.currentTimeMillis());
            }
            payment.setPaidAt(Instant.now());
            payment = paymentRepository.save(payment);

            orderService.confirmOrder(order.getId());
            notifyAfterCommit(order, notificationService::notifyPaymentSuccess);
        }

        return mapperUtil.mapToPaymentResponse(payment, null, "Xác nhận thanh toán thành công");
    }

    /**
     * Kết quả xử lý 1 phản hồi VNPay. rspCode theo tài liệu IPN của VNPay:
     * 00 thành công | 01 không thấy đơn | 02 đã xác nhận trước đó | 04 sai số tiền | 97 sai chữ ký.
     */
    private record VnPayOutcome(String rspCode, String message, Order order, Payment payment, String responseCode) {
    }

    /**
     * Xử lý phản hồi VNPay (dùng chung cho return URL và IPN). Phải chạy trong transaction.
     * An toàn khi gọi lặp / gọi đồng thời nhờ khóa dòng đơn hàng + kiểm tra trạng thái.
     */
    private VnPayOutcome processVnPayResult(Map<String, String> params) {
        String responseCode = params.get("vnp_ResponseCode");

        // 1. Chữ ký bảo mật
        if (!VNPayUtil.verifySignature(params, vnPayConfig.getHashSecret())) {
            log.warn("Cảnh báo: phản hồi VNPay có chữ ký không hợp lệ! Bỏ qua yêu cầu.");
            return new VnPayOutcome("97", "Invalid signature", null, null, responseCode);
        }

        // 2. Tìm đơn (khóa ghi dòng đơn để 2 phản hồi đồng thời xếp hàng)
        String txnRef = params.get("vnp_TxnRef");
        Order order = txnRef == null ? null : orderRepository.findByOrderCodeForUpdate(txnRef).orElse(null);
        if (order == null) {
            return new VnPayOutcome("01", "Order not found", null, null, responseCode);
        }
        Payment payment = paymentRepository.findByOrderId(order.getId()).orElse(null);
        if (payment == null) {
            return new VnPayOutcome("01", "Payment not found", order, null, responseCode);
        }

        // 3. Số tiền VNPay báo phải khớp số tiền đơn hàng (VNPay nhân 100)
        long expectedAmount = Math.round(order.getTotalAmount() * 100);
        long receivedAmount;
        try {
            receivedAmount = Long.parseLong(params.get("vnp_Amount"));
        } catch (NumberFormatException ex) {
            receivedAmount = -1;
        }
        if (receivedAmount != expectedAmount) {
            log.warn("VNPay báo số tiền {} khác số tiền đơn {} (đơn {})", receivedAmount, expectedAmount, txnRef);
            return new VnPayOutcome("04", "Invalid amount", order, payment, responseCode);
        }

        // 4. Idempotency: đã ghi nhận thanh toán rồi thì bỏ qua
        if (payment.getStatus() == PaymentStatus.PAID || payment.getStatus() == PaymentStatus.REFUND) {
            log.info("Đơn hàng {} đã được ghi nhận thanh toán trước đó. Bỏ qua xử lý lặp.", txnRef);
            return new VnPayOutcome("02", "Order already confirmed", order, payment, responseCode);
        }

        String transactionStatus = params.get("vnp_TransactionStatus");
        boolean success = "00".equals(responseCode)
                && (transactionStatus == null || transactionStatus.isEmpty() || "00".equals(transactionStatus));

        if (success) {
            payment.setTransactionCode(params.get("vnp_TransactionNo"));
            payment.setVnpPayDate(params.get("vnp_PayDate"));
            payment.setPaidAt(Instant.now());

            if (order.getStatus() == OrderStatus.CANCELED) {
                // Tiền đã về nhưng đơn đã bị hủy (VD: quá hạn thanh toán) -> ghi nhận cần hoàn tiền,
                // KHÔNG hồi sinh đơn vì kho đã được trả lại.
                payment.setStatus(PaymentStatus.REFUND);
                paymentRepository.save(payment);
                log.warn("Đơn {} đã hủy nhưng VNPay báo thanh toán thành công -> chuyển sang chờ hoàn tiền", txnRef);
                // Sau commit: tự gọi API hoàn tiền VNPay như luồng hủy đơn bình thường
                eventPublisher.publishEvent(new RefundRequestedEvent(order.getId(),
                        order.getUser() != null ? order.getUser().getId() : null));
            } else {
                payment.setStatus(PaymentStatus.PAID);
                paymentRepository.save(payment);
                orderService.confirmOrder(order.getId());
                notifyAfterCommit(order, notificationService::notifyPaymentSuccess);
                log.info("Thanh toán thành công cho đơn hàng: {}", txnRef);
            }
            return new VnPayOutcome("00", "Confirm Success", order, payment, responseCode);
        }

        // Giao dịch thất bại: chỉ đổi PENDING -> FAILED (không ghi đè CANCELLED), thông báo một lần
        if (payment.getStatus() == PaymentStatus.PENDING) {
            payment.setStatus(PaymentStatus.FAILED);
            paymentRepository.save(payment);
            notifyAfterCommit(order, notificationService::notifyPaymentFailed);
        }
        log.warn("Thanh toán thất bại cho đơn hàng: {}, mã lỗi VNPay: {}", txnRef, responseCode);
        return new VnPayOutcome("00", "Transaction Failed", order, payment, responseCode);
    }

    /** Trang kết quả (return URL) gọi để xác thực chữ ký và đồng bộ trạng thái. */
    @Override
    @Transactional
    public ApiResponse<Object> handleWebhook(Map<String, String> params) {
        log.info("Nhận kết quả thanh toán VNPay cho đơn: {}", params.get("vnp_TxnRef"));
        VnPayOutcome outcome = processVnPayResult(params);

        switch (outcome.rspCode()) {
            case "97" -> throw new BadRequestException("Không xác minh được thông tin giao dịch từ VNPay");
            case "01" -> throw new ResourceNotFoundException("Không tìm thấy đơn hàng tương ứng với giao dịch này");
            case "04" -> throw new BadRequestException("Số tiền thanh toán không khớp với đơn hàng!");
            default -> { }
        }

        Order order = outcome.order();
        Payment payment = outcome.payment();
        if ("02".equals(outcome.rspCode())) {
            return ApiResponse.success("Đã ghi nhận", buildWebhookResult(order, payment, outcome.responseCode(), "Order already confirmed"));
        }
        if (payment.getStatus() == PaymentStatus.FAILED) {
            return ApiResponse.success("Giao dịch thanh toán không thành công",
                    buildWebhookResult(order, payment, outcome.responseCode(), "Transaction Failed"));
        }
        return ApiResponse.success("Thanh toán thành công",
                buildWebhookResult(order, payment, outcome.responseCode(), "Confirm Success"));
    }

    /** IPN của VNPay (server gọi server): luôn trả JSON {RspCode, Message}. */
    @Override
    @Transactional
    public Map<String, String> handleIpn(Map<String, String> params) {
        VnPayOutcome outcome = processVnPayResult(params);
        Map<String, String> result = new LinkedHashMap<>();
        result.put("RspCode", outcome.rspCode());
        result.put("Message", outcome.message());
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public List<RefundItemResponse> getRefunds(boolean refunded) {
        return paymentRepository.findRefunds(PaymentStatus.REFUND, refunded).stream()
                .map(this::toRefundItem)
                .toList();
    }

    @Override
    @Transactional
    public RefundItemResponse markRefunded(Long paymentId, String note, String transactionCode) {
        Payment payment = paymentRepository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản thanh toán này"));
        if (payment.getStatus() != PaymentStatus.REFUND) {
            throw new BadRequestException("Khoản thanh toán này không ở trạng thái chờ hoàn tiền!");
        }
        if (payment.getRefundedAt() != null) {
            throw new AppException("Khoản này đã được xác nhận hoàn tiền trước đó", HttpStatus.CONFLICT);
        }
        if (vnPayConfig.isRefundEnabled() && isVnPayRefundable(payment)) {
            if (isRefundInProgress(payment)) {
                throw new AppException("Hệ thống đang hoàn tiền qua VNPay cho khoản này, vui lòng đợi kết quả rồi thử lại", HttpStatus.CONFLICT);
            }
            if (payment.getRefundError() == null) {
                // Tránh hoàn đôi: đơn VNPay đi qua API; chỉ hoàn tay khi API đã báo lỗi
                throw new BadRequestException("Đơn thanh toán bằng VNPay được hoàn tiền trực tiếp qua VNPay. Chỉ hoàn thủ công khi VNPay báo lỗi — hãy bấm 'Hoàn qua VNPay' trước.");
            }
        }
        String cleanCode = transactionCode == null ? null : transactionCode.trim();
        // Hoàn bằng chuyển khoản tay (đơn COD, hoặc hoàn qua VNPay đang tắt): bắt buộc mã giao dịch làm bằng chứng đối soát
        if ((payment.getMethod() == PaymentMethod.COD || !vnPayConfig.isRefundEnabled())
                && (cleanCode == null || cleanCode.isEmpty())) {
            throw new BadRequestException("Vui lòng nhập mã giao dịch chuyển khoản hoàn tiền!");
        }
        payment.setRefundedAt(Instant.now());
        payment.setRefundChannel("MANUAL");
        payment.setRefundError(null);
        payment.setRefundTransactionCode(cleanCode == null || cleanCode.isEmpty() ? null : cleanCode);
        String cleanNote = note == null ? null : note.trim();
        payment.setRefundNote(cleanNote == null || cleanNote.isEmpty() ? null : cleanNote);
        Payment saved = paymentRepository.save(payment);
        notifyRefundDone(saved);
        return toRefundItem(saved);
    }

    // ------------------------------------------------------------------ hoàn tiền qua API VNPay

    /** Đơn thanh toán VNPay (có mã giao dịch VNPay dạng số), đang chờ hoàn tiền. */
    private static boolean isVnPayRefundable(Payment p) {
        String code = p.getTransactionCode();
        return p.getMethod() != PaymentMethod.COD
                && p.getStatus() == PaymentStatus.REFUND
                && p.getRefundedAt() == null
                && code != null && code.matches("\\d+");
    }

    @Override
    @Async
    public void autoRefundVnPayForOrder(Long orderId) {
        if (!vnPayConfig.isRefundEnabled()) {
            return; // Tính năng hoàn tự động đang hoàn thiện: nhân viên hoàn thủ công
        }
        try {
            Payment payment = paymentRepository.findByOrderId(orderId).orElse(null);
            if (payment == null || !isVnPayRefundable(payment)) {
                return;
            }
            runVnPayRefund(payment.getId(), "system", true);
        } catch (Exception e) {
            log.error("Lỗi khi tự động hoàn tiền VNPay cho đơn id={}", orderId, e);
        }
    }

    @Override
    public RefundItemResponse refundViaVnPay(Long paymentId, String actorEmail) {
        if (!vnPayConfig.isRefundEnabled()) {
            throw new BadRequestException("Tính năng hoàn tiền tự động qua VNPay đang được hoàn thiện. Vui lòng hoàn tiền thủ công qua tài khoản ngân hàng của khách.");
        }
        RefundItemResponse result = runVnPayRefund(paymentId, actorEmail, false);
        if (result == null) {
            throw new BadRequestException("Khoản này không thể hoàn qua VNPay (không phải đơn thanh toán VNPay đang chờ hoàn)!");
        }
        return result;
    }

    /**
     * Hoàn tiền qua API VNPay theo 3 bước để không bao giờ hoàn đôi và không giữ kết nối DB lúc chờ mạng:
     * 1) transaction ngắn: khóa dòng payment, ghi dấu "đang hoàn" (+ mã yêu cầu) rồi commit;
     * 2) gọi VNPay NGOÀI transaction;
     * 3) transaction ngắn: ghi kết quả. Kết quả "chưa rõ" (timeout...) giữ nguyên dấu + mã yêu cầu và KHÔNG tự thử lại.
     * Trả về null nếu khoản không đủ điều kiện hoàn qua VNPay (hoặc lần tự động bị bỏ qua).
     */
    private RefundItemResponse runVnPayRefund(Long paymentId, String actor, boolean auto) {
        record Claim(String txnRef, long amount, String transactionNo, String payDate, String requestId) {
        }
        Claim claim = txTemplate.execute(status -> {
            Payment p = paymentRepository.findByIdForUpdate(paymentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản thanh toán này"));
            if (!isVnPayRefundable(p)) {
                return null;
            }
            if (isRefundInProgress(p)) {
                if (auto) {
                    return null;
                }
                throw new AppException("Hệ thống đang hoàn tiền qua VNPay cho khoản này, vui lòng đợi kết quả", HttpStatus.CONFLICT);
            }
            if (auto && p.getRefundRequestedAt() != null) {
                // Đã có lần gọi trước đó (lỗi hoặc chưa rõ kết quả): không tự thử lại, nhân viên kiểm tra rồi quyết định
                return null;
            }
            String payDate = p.getVnpPayDate();
            if ((payDate == null || payDate.isBlank()) && p.getPaidAt() != null) {
                // Thanh toán cũ chưa lưu vnp_PayDate: ước lượng từ thời điểm ghi nhận (có thể lệch vài giây)
                payDate = p.getPaidAt().atZone(ZoneId.of("Asia/Ho_Chi_Minh")).format(VNPAY_DATE_FORMATTER);
            }
            if (payDate == null) {
                p.setRefundError("Thiếu thời gian giao dịch gốc để gọi VNPay");
                paymentRepository.save(p);
                return new Claim(p.getOrder().getOrderCode(), 0, null, null, null);
            }
            String requestId = p.getRefundRequestId() != null ? p.getRefundRequestId() : UUID.randomUUID().toString().replace("-", "");
            p.setRefundRequestId(requestId);
            p.setRefundRequestedAt(Instant.now());
            p.setRefundError(null);
            paymentRepository.save(p);
            return new Claim(p.getOrder().getOrderCode(), Math.round(p.getAmount()), p.getTransactionCode(), payDate, requestId);
        });
        if (claim == null) {
            return null;
        }
        if (claim.payDate() == null) {
            // Đã ghi lỗi "thiếu thời gian giao dịch gốc" ở bước 1, không gọi VNPay
            return txTemplate.execute(status -> toRefundItem(paymentRepository.findById(paymentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản thanh toán này"))));
        }

        VnPayRefundClient.Result result = vnPayRefundClient.refund(claim.txnRef(), claim.amount(), claim.transactionNo(),
                claim.payDate(), actor, claim.requestId());

        return txTemplate.execute(status -> {
            Payment p = paymentRepository.findByIdForUpdate(paymentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản thanh toán này"));
            if (p.getRefundedAt() != null) {
                return toRefundItem(p); // đã có người hoàn trong lúc chờ
            }
            if (result.success()) {
                p.setRefundedAt(Instant.now());
                p.setRefundChannel("VNPAY_API");
                p.setRefundError(null);
                p.setRefundRequestedAt(null);
                p.setRefundRequestId(null);
                p.setRefundTransactionCode(result.transactionNo());
                p.setRefundNote("Hoàn tự động qua VNPay" + (result.transactionNo() == null ? "" : " (GD " + result.transactionNo() + ")"));
                Payment saved = paymentRepository.save(p);
                notifyRefundDone(saved);
                log.info("Đã hoàn tiền qua VNPay cho đơn {}", claim.txnRef());
                return toRefundItem(saved);
            }
            String msg = result.message() == null ? "Không rõ lý do" : result.message();
            p.setRefundError(msg.length() > 255 ? msg.substring(0, 255) : msg);
            if (!result.uncertain()) {
                // VNPay từ chối hẳn: xóa dấu để lần sau là một yêu cầu mới
                p.setRefundRequestedAt(null);
                p.setRefundRequestId(null);
            }
            return toRefundItem(paymentRepository.save(p));
        });
    }

    /** Thông báo + làm mới giao diện SAU commit (nếu gửi trước, màn hình tải lại sẽ còn thấy dữ liệu cũ). */
    private void notifyRefundDone(Payment payment) {
        Order order = payment.getOrder();
        if (order == null || order.getUser() == null) {
            return;
        }
        final Long orderId = order.getId();
        final String orderCode = order.getOrderCode();
        final Long customerId = order.getUser().getId();
        final double amount = payment.getAmount() == null ? 0 : payment.getAmount();
        afterCommit(() -> {
            notificationService.notifyRefundCompleted(orderId, orderCode, customerId, amount);
            // Làm mới giao diện khách (trạng thái hoàn tiền trong chi tiết đơn) và danh sách chờ hoàn của nhân viên
            streamService.publishRefresh(customerId, "orders");
            streamService.publishRefreshToBackOffice("refunds");
        });
    }

    // ------------------------------------------------------------------ tài khoản nhận tiền hoàn

    private static void applyRefundAccount(Payment payment, RefundAccountRequest r) {
        payment.setRefundBankCode(r.getBankCode().trim());
        payment.setRefundBankName(r.getBankName().trim());
        payment.setRefundAccountNumber(r.getAccountNumber().trim());
        // Chủ tài khoản viết hoa theo mẫu ngân hàng
        payment.setRefundAccountHolder(r.getAccountHolder().trim().replaceAll("\\s+", " ").toUpperCase());
    }

    @Override
    @Transactional
    public RefundItemResponse saveRefundAccountByStaff(Long paymentId, RefundAccountRequest request) {
        Payment payment = paymentRepository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản thanh toán này"));
        if (payment.getRefundedAt() != null) {
            throw new AppException("Khoản này đã được hoàn tiền, không thể sửa tài khoản nhận", HttpStatus.CONFLICT);
        }
        applyRefundAccount(payment, request);
        return toRefundItem(paymentRepository.save(payment));
    }

    @Override
    @Transactional
    public void saveRefundAccountByCustomer(Long userId, Long orderId, RefundAccountRequest request) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng này"));
        if (order.getUser() == null || !order.getUser().getId().equals(userId)) {
            throw new AppException("Bạn không có quyền với đơn hàng này", HttpStatus.FORBIDDEN);
        }
        Payment payment = paymentRepository.findByOrderId(orderId)
                .orElseThrow(() -> new BadRequestException("Đơn hàng chưa có thông tin thanh toán"));
        Payment locked = paymentRepository.findByIdForUpdate(payment.getId()).orElse(payment);
        if (locked.getStatus() != PaymentStatus.PAID && locked.getStatus() != PaymentStatus.REFUND) {
            throw new BadRequestException("Đơn hàng chưa thanh toán nên chưa cần tài khoản nhận hoàn tiền");
        }
        if (locked.getRefundedAt() != null) {
            throw new AppException("Đơn hàng đã được hoàn tiền", HttpStatus.CONFLICT);
        }
        applyRefundAccount(locked, request);
        paymentRepository.save(locked);
    }

    private RefundItemResponse toRefundItem(Payment payment) {
        Order order = payment.getOrder();
        return RefundItemResponse.builder()
                .paymentId(payment.getId())
                .orderId(order.getId())
                .orderCode(order.getOrderCode())
                .orderStatus(order.getStatus())
                .customerName(order.getUser() != null ? order.getUser().getFullName() : null)
                .customerEmail(order.getUser() != null ? order.getUser().getEmail() : null)
                .customerPhone(order.getUser() != null ? order.getUser().getPhoneNumber() : null)
                .amount(payment.getAmount())
                .method(payment.getMethod())
                .transactionCode(payment.getTransactionCode())
                .paidAt(payment.getPaidAt())
                .refundedAt(payment.getRefundedAt())
                .refundNote(payment.getRefundNote())
                .refundBankCode(payment.getRefundBankCode())
                .refundBankName(payment.getRefundBankName())
                .refundAccountNumber(payment.getRefundAccountNumber())
                .refundAccountHolder(payment.getRefundAccountHolder())
                .refundTransactionCode(payment.getRefundTransactionCode())
                .refundChannel(payment.getRefundChannel())
                .refundError(payment.getRefundError())
                .vnpayRefundable(isVnPayRefundable(payment))
                .vnpayRefundEnabled(vnPayConfig.isRefundEnabled())
                .refundInProgress(isRefundInProgress(payment))
                .manualRefundAllowed(isManualRefundAllowed(payment))
                .build();
    }

    private Map<String, Object> buildWebhookResult(Order order, Payment payment, String responseCode, String message) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("RspCode", "00");
        result.put("Message", message);
        result.put("responseCode", responseCode);
        result.put("orderId", order.getId());
        result.put("orderCode", order.getOrderCode());
        result.put("paymentId", payment.getId());
        result.put("amount", payment.getAmount());
        result.put("status", payment.getStatus().name());
        result.put("transactionCode", payment.getTransactionCode());
        result.put("paidAt", payment.getPaidAt());
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentResponse getPaymentByOrderId(Long orderId) {
        Payment payment = paymentRepository.findByOrderId(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Đơn hàng này chưa có thông tin thanh toán"));
        return mapperUtil.mapToPaymentResponse(payment, null, "Lấy thông tin thanh toán thành công");
    }

    @Override
    @Transactional(readOnly = true)
    public PaymentResponse getPaymentById(Long paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khoản thanh toán này"));
        return mapperUtil.mapToPaymentResponse(payment, null, "Lấy thông tin thanh toán thành công");
    }

    /** URL trang cổng thanh toán giả lập của chính hệ thống (chỉ khi bật mock). */
    private String buildMockPaymentUrl(Order order) {
        return vnPayConfig.getMockPayUrl()
                + "?orderId=" + order.getId()
                + "&orderCode=" + java.net.URLEncoder.encode(order.getOrderCode(), java.nio.charset.StandardCharsets.UTF_8)
                + "&amount=" + Math.round(order.getTotalAmount());
    }

    @Override
    @Transactional(readOnly = true)
    public String buildMockGatewayResult(Long orderId, boolean success) {
        if (!vnPayConfig.isMockEnabled()) {
            throw new AppException("Chức năng thanh toán thử nghiệm đang tắt", HttpStatus.NOT_FOUND);
        }
        Order order = orderService.getOrderById(orderId);
        Payment payment = paymentRepository.findByOrderId(orderId)
                .orElseThrow(() -> new BadRequestException("Đơn hàng chưa có thông tin thanh toán"));
        if (payment.getMethod() == PaymentMethod.COD) {
            throw new BadRequestException("Đơn thanh toán khi nhận hàng không thanh toán qua mạng");
        }
        String now = ZonedDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh")).format(VNPAY_DATE_FORMATTER);
        // Mã giao dịch giả lập: tiền tố 99 + 10 chữ số (VNPay thật chỉ có ~8 chữ số) để nhận ra khi hoàn tiền
        String txnNo = "99" + String.format("%010d", java.util.concurrent.ThreadLocalRandom.current().nextLong(10_000_000_000L));

        Map<String, String> p = new HashMap<>();
        p.put("vnp_Amount", String.valueOf(Math.round(order.getTotalAmount() * 100)));
        p.put("vnp_BankCode", "NCB");
        p.put("vnp_BankTranNo", "MOCK" + txnNo);
        p.put("vnp_CardType", "ATM");
        p.put("vnp_OrderInfo", "Thanh toan don hang " + order.getOrderCode());
        p.put("vnp_PayDate", now);
        p.put("vnp_ResponseCode", success ? "00" : "24");
        p.put("vnp_TmnCode", vnPayConfig.getTmnCode());
        p.put("vnp_TransactionNo", txnNo);
        p.put("vnp_TransactionStatus", success ? "00" : "02");
        p.put("vnp_TxnRef", order.getOrderCode());
        return VNPayUtil.buildQueryUrl(p, vnPayConfig.getHashSecret());
    }

    private String buildVNPayPaymentUrl(Order order, String bankCode, HttpServletRequest httpRequest) {
        ZonedDateTime nowHanoi = ZonedDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        String createDate = nowHanoi.format(VNPAY_DATE_FORMATTER);
        String expireDate = nowHanoi.plusMinutes(15).format(VNPAY_DATE_FORMATTER);

        long amountInVnd = Math.round(order.getTotalAmount() * 100);

        Map<String, String> vnpParams = new HashMap<>();
        vnpParams.put("vnp_Version", vnPayConfig.getVersion());
        vnpParams.put("vnp_Command", vnPayConfig.getCommand());
        vnpParams.put("vnp_TmnCode", vnPayConfig.getTmnCode());
        vnpParams.put("vnp_Amount", String.valueOf(amountInVnd));
        vnpParams.put("vnp_CurrCode", vnPayConfig.getCurrCode());
        vnpParams.put("vnp_TxnRef", order.getOrderCode());
        vnpParams.put("vnp_OrderInfo", "Thanh toan don hang " + order.getOrderCode());
        vnpParams.put("vnp_OrderType", "other");
        vnpParams.put("vnp_Locale", "vn");
        vnpParams.put("vnp_ReturnUrl", vnPayConfig.getReturnUrl());
        vnpParams.put("vnp_IpAddr", VNPayUtil.getIpAddress(httpRequest));
        vnpParams.put("vnp_CreateDate", createDate);
        vnpParams.put("vnp_ExpireDate", expireDate);

        if (bankCode != null && !bankCode.trim().isEmpty()) {
            vnpParams.put("vnp_BankCode", bankCode.trim());
        }

        String queryUrl = VNPayUtil.buildQueryUrl(vnpParams, vnPayConfig.getHashSecret());
        return vnPayConfig.getPayUrl() + "?" + queryUrl;
    }

}
