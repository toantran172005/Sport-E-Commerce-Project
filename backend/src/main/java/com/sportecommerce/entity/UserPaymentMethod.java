package com.sportecommerce.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/**
 * "Tài khoản thanh toán ưa thích" của khách: chỉ lưu LỰA CHỌN thanh toán VNPay (mã ngân hàng/phương thức,
 * nhãn gợi nhớ, 4 số cuối tự nguyện). KHÔNG lưu số thẻ, mật khẩu hay OTP.
 * Khi mua, mã vnp_BankCode này được gửi sang VNPay để mở sẵn đúng phương thức/ngân hàng.
 */
@Entity
@Table(name = "user_payment_methods")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserPaymentMethod {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** QR | DOMESTIC | INTERNATIONAL */
    @Column(name = "method_type", nullable = false, length = 30)
    private String methodType;

    /** Mã vnp_BankCode gửi sang VNPay (VD NCB, VNPAYQR, VNBANK, INTCARD). */
    @Column(name = "bank_code", nullable = false, length = 30)
    private String bankCode;

    @Column(name = "bank_name", nullable = false, length = 100)
    private String bankName;

    @Column(name = "label", length = 100)
    private String label;

    /** 4 số cuối thẻ/tài khoản để khách nhận ra (không bắt buộc); rỗng nếu không có. */
    @Column(name = "last4", nullable = false, length = 4)
    @Builder.Default
    private String last4 = "";

    @Column(name = "is_default", nullable = false)
    @Builder.Default
    private Boolean isDefault = false;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false, nullable = false)
    private Instant createdAt;
}
