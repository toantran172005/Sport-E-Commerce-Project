/**
 * Nhãn tiếng Việt dùng chung cho các trạng thái hiển thị với người dùng.
 * Không in mã tiếng Anh (PENDING, CANCELED, REFUND...) ra giao diện: luôn đi qua các hàm ở đây.
 */

const ORDER_STATUS_LABELS = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  PROCESSING: 'Đang đóng gói',
  SHIPPED: 'Đang giao hàng',
  SHIPPING: 'Đang giao hàng',
  DELIVERED: 'Đã giao hàng',
  COMPLETED: 'Đã giao hàng',
  RETURN_REQUESTED: 'Khách yêu cầu trả hàng',
  RETURNED: 'Đã trả hàng',
  CANCELED: 'Đã hủy',
  CANCELLED: 'Đã hủy',
};

export function orderStatusLabel(status) {
  return ORDER_STATUS_LABELS[String(status || '').toUpperCase()] || 'Đang cập nhật';
}

/**
 * Trạng thái thanh toán. "REFUND" trong hệ thống nghĩa là đơn đã thu tiền và cần trả lại:
 * chưa có thời điểm hoàn (refundedAt) thì là "Chờ hoàn tiền", có rồi mới là "Đã hoàn tiền".
 */
export function paymentStatusLabel(status, refundedAt = null) {
  switch (String(status || '').toUpperCase()) {
    case 'PAID':
      return 'Đã thanh toán';
    case 'REFUND':
      return refundedAt ? 'Đã hoàn tiền' : 'Chờ hoàn tiền';
    case 'CANCELLED':
    case 'CANCELED':
      return 'Đã hủy';
    case 'FAILED':
      return 'Thanh toán thất bại';
    case 'PENDING':
      return 'Chờ thanh toán';
    default:
      return 'Chờ thanh toán';
  }
}

export function paymentMethodLabel(method) {
  const m = String(method || '').toUpperCase();
  if (m === 'COD') return 'Thanh toán khi nhận hàng';
  if (m === 'VNPAY' || m === 'BANK_TRANSFER') return 'VNPay';
  return 'Chưa rõ';
}

const REVIEW_STATUS_LABELS = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã ẩn',
};

export function reviewStatusLabel(status) {
  return REVIEW_STATUS_LABELS[String(status || '').toUpperCase()] || 'Chưa rõ';
}

const USER_STATUS_LABELS = {
  ACTIVE: 'Đang hoạt động',
  LOCKED: 'Đã khóa',
  PENDING: 'Chờ xác thực',
};

export function userStatusLabel(status) {
  return USER_STATUS_LABELS[String(status || '').toUpperCase()] || 'Chưa rõ';
}

const STOCK_MOVEMENT_LABELS = {
  IMPORT: 'Nhập hàng',
  SALE: 'Bán hàng',
  ORDER_CANCEL: 'Hủy đơn (hàng về kho)',
  ORDER_RETURN: 'Khách trả hàng',
  ADJUSTMENT: 'Kiểm kê',
};

export function stockMovementLabel(type) {
  return STOCK_MOVEMENT_LABELS[String(type || '').toUpperCase()] || 'Khác';
}
