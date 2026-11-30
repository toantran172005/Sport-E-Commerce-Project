-- Khách bấm "Đã nhận hàng" thì đơn không còn được trả hàng.
-- PHẢI chạy trước khi khởi động backend (ddl-auto=validate báo lỗi nếu thiếu cột).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS received_confirmed_at TIMESTAMPTZ;
