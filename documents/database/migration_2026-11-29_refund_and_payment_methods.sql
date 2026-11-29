-- Migration 2026-11-29: hoàn tiền (VNPay API / COD chuyển khoản) + tài khoản thanh toán ưa thích
-- Chạy trên Neon (DBeaver) TRƯỚC khi khởi động backend (ddl-auto=validate). Idempotent: chạy lại nhiều lần vẫn an toàn.

-- 1) Hoàn tiền: thông tin giao dịch VNPay gốc + tài khoản nhận hoàn + kết quả hoàn
ALTER TABLE payments ADD COLUMN IF NOT EXISTS vnp_pay_date            VARCHAR(14);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_bank_code        VARCHAR(20);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_bank_name        VARCHAR(100);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_account_number   VARCHAR(30);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_account_holder   VARCHAR(150);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_transaction_code VARCHAR(100);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_channel          VARCHAR(20);   -- VNPAY_API | MANUAL
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_error            VARCHAR(255);

-- 2) Tài khoản thanh toán ưa thích (KHÔNG lưu số thẻ)
CREATE TABLE IF NOT EXISTS user_payment_methods (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    method_type  VARCHAR(30)  NOT NULL,
    bank_code    VARCHAR(30)  NOT NULL,
    bank_name    VARCHAR(100) NOT NULL,
    label        VARCHAR(100),
    last4        VARCHAR(4)   NOT NULL DEFAULT '',
    is_default   BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_user_payment_methods_user ON user_payment_methods(user_id);
