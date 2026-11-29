-- Migration 2026-11-29c: sổ kho (nhập hàng, kiểm kê, bán, hủy/trả hàng)
-- Chạy trên Neon (DBeaver) TRƯỚC khi khởi động backend (ddl-auto=validate). Idempotent.
CREATE TABLE IF NOT EXISTS stock_movements (
    id              BIGSERIAL PRIMARY KEY,
    variant_id      BIGINT      NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    type            VARCHAR(20) NOT NULL,          -- IMPORT | SALE | ORDER_CANCEL | ORDER_RETURN | ADJUSTMENT
    quantity_change INTEGER     NOT NULL,          -- dương = nhập thêm, âm = giảm
    stock_after     INTEGER,
    note            VARCHAR(255),
    order_id        BIGINT,
    created_by      BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_stock_movements_variant ON stock_movements(variant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created ON stock_movements(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_order   ON stock_movements(order_id);
