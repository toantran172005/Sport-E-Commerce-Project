-- Cài đặt cửa hàng + nhật ký thao tác quản trị.
-- PHẢI chạy trước khi khởi động backend (ddl-auto=validate sẽ báo lỗi nếu thiếu bảng).
-- Chạy được nhiều lần (IF NOT EXISTS / ON CONFLICT DO NOTHING).

CREATE TABLE IF NOT EXISTS site_settings (
    setting_key   VARCHAR(100) PRIMARY KEY,
    setting_value TEXT,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by    BIGINT
);

INSERT INTO site_settings (setting_key, setting_value) VALUES
    ('store.name',                  'Delta Sport — Đồ thể thao cho người chơi thật'),
    ('store.hotline',               '1900 6868'),
    ('store.support_email',         'cskh@deltasport.vn'),
    -- Miễn phí ship khi tiền hàng từ ngưỡng này (đồng). 0 = không miễn phí ship theo ngưỡng.
    ('shop.free_ship_threshold',    '1000000'),
    -- Phân loại có tồn kho dưới số này được tính là "sắp hết hàng"
    ('inventory.low_stock_threshold', '10'),
    ('maintenance.enabled',         'false'),
    ('maintenance.message',         'Cửa hàng đang bảo trì, vui lòng quay lại sau ít phút.'),
    ('banner.enabled',              'false'),
    ('banner.text',                 ''),
    ('banner.type',                 'INFO'),
    ('auth.login_max_failures',     '5'),
    ('auth.login_lock_minutes',     '15')
ON CONFLICT (setting_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id          BIGSERIAL PRIMARY KEY,
    actor_id    BIGINT,
    actor_email VARCHAR(150),
    actor_role  VARCHAR(20),
    action      VARCHAR(150) NOT NULL,
    method      VARCHAR(10)  NOT NULL,
    path        VARCHAR(255) NOT NULL,
    status      INTEGER      NOT NULL,
    ip_address  VARCHAR(64),
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor   ON admin_audit_logs(actor_id, created_at DESC);
