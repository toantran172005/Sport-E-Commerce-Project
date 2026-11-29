package com.sportecommerce.entity;

import com.sportecommerce.enums.PaymentMethod;
import com.sportecommerce.enums.PaymentStatus;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "payments")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private PaymentMethod method;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    @Builder.Default
    private PaymentStatus status = PaymentStatus.PENDING;

    @Column(nullable = false)
    private Double amount;

    @Column(name = "transaction_code", length = 150)
    private String transactionCode;

    @Column(name = "paid_at")
    private Instant paidAt;

    /** Thời điểm nhân viên đã hoàn tiền thật cho khách (chỉ có ý nghĩa khi status = REFUND). */
    @Column(name = "refunded_at")
    private Instant refundedAt;

    @Column(name = "refund_note", length = 255)
    private String refundNote;

    /** Ngày giờ giao dịch gốc theo VNPay (vnp_PayDate, yyyyMMddHHmmss, giờ VN) - cần để gọi API hoàn tiền. */
    @Column(name = "vnp_pay_date", length = 14)
    private String vnpPayDate;

    /** Tài khoản ngân hàng nhận tiền hoàn do khách cung cấp (bắt buộc cho đơn COD, dự phòng cho đơn VNPay). */
    @Column(name = "refund_bank_code", length = 20)
    private String refundBankCode;

    @Column(name = "refund_bank_name", length = 100)
    private String refundBankName;

    @Column(name = "refund_account_number", length = 30)
    private String refundAccountNumber;

    @Column(name = "refund_account_holder", length = 150)
    private String refundAccountHolder;

    /** Mã giao dịch hoàn tiền (của VNPay hoặc mã chuyển khoản do nhân viên nhập). */
    @Column(name = "refund_transaction_code", length = 100)
    private String refundTransactionCode;

    /** Kênh đã hoàn: VNPAY_API | MANUAL. */
    @Column(name = "refund_channel", length = 20)
    private String refundChannel;

    /** Lý do lần gọi API hoàn tiền VNPay gần nhất thất bại (để nhân viên biết mà hoàn thủ công). */
    @Column(name = "refund_error", length = 255)
    private String refundError;

    /** Thời điểm bắt đầu gọi API hoàn tiền VNPay (dấu "đang hoàn": chặn gọi trùng / hoàn tay song song). */
    @Column(name = "refund_requested_at")
    private Instant refundRequestedAt;

    /** Mã yêu cầu gửi VNPay (vnp_RequestId); giữ nguyên khi kết quả chưa rõ để thử lại không tạo yêu cầu mới. */
    @Column(name = "refund_request_id", length = 64)
    private String refundRequestId;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false, nullable = false)
    private Instant createdAt;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "order_id", nullable = false, unique = true)
    private Order order;
}
