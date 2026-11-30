-- Chỉ mục (index) cho các truy vấn hay dùng. PostgreSQL KHÔNG tự tạo index cho cột khóa ngoại.
-- Chạy được nhiều lần (IF NOT EXISTS). Không đổi dữ liệu, không ảnh hưởng ddl-auto=validate.

-- Đơn hàng: "đơn của tôi" (lọc theo user, mới nhất trước) và lọc theo trạng thái ở trang admin
CREATE INDEX IF NOT EXISTS idx_orders_user_created      ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status_created    ON orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order        ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_variant      ON order_items(variant_id);
CREATE INDEX IF NOT EXISTS idx_order_status_hist_order  ON order_status_histories(order_id, created_at);

-- Thanh toán / hoàn tiền: trang chờ hoàn tiền & đã hoàn tiền lọc theo status
CREATE INDEX IF NOT EXISTS idx_payments_status          ON payments(status);

-- Sản phẩm: lọc theo danh mục / thương hiệu / trạng thái, bỏ qua sản phẩm đã xóa mềm
CREATE INDEX IF NOT EXISTS idx_products_category_active ON products(category_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_products_brand_active    ON products(brand_id)    WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_products_status_created  ON products(status, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_variants_product         ON product_variants(product_id);
-- Lọc "sắp hết hàng" (stock < 10) ở dashboard và trang sản phẩm
CREATE INDEX IF NOT EXISTS idx_variants_low_stock       ON product_variants(stock) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_product_images_product   ON product_images(product_id);

-- Đánh giá, giỏ hàng, yêu thích
CREATE INDEX IF NOT EXISTS idx_reviews_product_created  ON reviews(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_user             ON reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_cart          ON cart_items(cart_id);
CREATE INDEX IF NOT EXISTS idx_wishlists_product        ON wishlists(product_id);

-- Thông báo: chuông thông báo và đếm chưa đọc theo user
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread  ON notifications(user_id) WHERE is_read = FALSE;

-- Đăng nhập / làm mới token
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user      ON refresh_tokens(user_id);

-- Mã giảm giá đã dùng
CREATE INDEX IF NOT EXISTS idx_coupon_usages_coupon_user ON coupon_usages(coupon_id, user_id);
