package com.sportecommerce.enums;

/** Loại biến động tồn kho ghi trong sổ kho. */
public enum StockMovementType {
    /** Nhân viên nhập hàng (cộng thêm). */
    IMPORT,
    /** Bán hàng (khách đặt đơn, trừ kho). */
    SALE,
    /** Hủy đơn, hàng quay lại kho. */
    ORDER_CANCEL,
    /** Khách trả hàng, hàng quay lại kho. */
    ORDER_RETURN,
    /** Kiểm kê: nhân viên đặt lại số lượng thực tế. */
    ADJUSTMENT
}
