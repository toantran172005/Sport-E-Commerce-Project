-- Migration 2026-11-29b: dấu "đang hoàn tiền" để chặn hoàn đôi (gọi VNPay trùng / hoàn tay song song)
-- Chạy trên Neon (DBeaver) TRƯỚC khi khởi động backend (ddl-auto=validate). Idempotent.
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_requested_at TIMESTAMPTZ;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS refund_request_id   VARCHAR(64);
