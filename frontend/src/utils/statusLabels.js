
import { t } from '../i18n/index.js';

/**
 * Nhãn tiếng Việt dùng chung cho các trạng thái hiển thị với người dùng.
 * Không in mã tiếng Anh (PENDING, CANCELED, REFUND...) ra giao diện: luôn đi qua các hàm ở đây.
 */

const ORDER_STATUS_LABELS = {
  PENDING: t('Chờ xác nhận'),
  CONFIRMED: t('Đã xác nhận'),
  PROCESSING: t('Đang đóng gói'),
  SHIPPED: t('Đang giao hàng'),
  SHIPPING: t('Đang giao hàng'),
  DELIVERED: t('Đã giao hàng'),
  COMPLETED: t('Đã giao hàng'),
  RETURN_REQUESTED: t('Khách yêu cầu trả hàng'),
  RETURNED: t('Đã trả hàng'),
  CANCELED: t('Đã hủy'),
  CANCELLED: t('Đã hủy'),
};

export function orderStatusLabel(status) {
  return ORDER_STATUS_LABELS[String(status || '').toUpperCase()] || t('Đang cập nhật');
}

/**
 * Trạng thái thanh toán. "REFUND" trong hệ thống nghĩa là đơn đã thu tiền và cần trả lại:
 * chưa có thời điểm hoàn (refundedAt) thì là "Chờ hoàn tiền", có rồi mới là "Đã hoàn tiền".
 */
export function paymentStatusLabel(status, refundedAt = null) {
  switch (String(status || '').toUpperCase()) {
    case 'PAID':
      return t('Đã thanh toán');
    case 'REFUND':
      return refundedAt ? t('Đã hoàn tiền') : t('Chờ hoàn tiền');
    case 'CANCELLED':
    case 'CANCELED':
      return t('Đã hủy');
    case 'FAILED':
      return t('Thanh toán thất bại');
    case 'PENDING':
      return t('Chờ thanh toán');
    default:
      return t('Chờ thanh toán');
  }
}

export function paymentMethodLabel(method) {
  const m = String(method || '').toUpperCase();
  if (m === 'COD') return t('Thanh toán khi nhận hàng');
  if (m === 'VNPAY' || m === 'BANK_TRANSFER') return 'VNPay';
  return t('Chưa rõ');
}

const REVIEW_STATUS_LABELS = {
  PENDING: t('Chờ duyệt'),
  APPROVED: t('Đã duyệt'),
  REJECTED: t('Đã ẩn'),
};

export function reviewStatusLabel(status) {
  return REVIEW_STATUS_LABELS[String(status || '').toUpperCase()] || t('Chưa rõ');
}

const USER_STATUS_LABELS = {
  ACTIVE: t('Đang hoạt động'),
  LOCKED: t('Đã khóa'),
  PENDING: t('Chờ xác thực'),
};

export function userStatusLabel(status) {
  return USER_STATUS_LABELS[String(status || '').toUpperCase()] || t('Chưa rõ');
}

const STOCK_MOVEMENT_LABELS = {
  IMPORT: t('Nhập hàng'),
  SALE: t('Bán hàng'),
  ORDER_CANCEL: t('Hủy đơn (hàng về kho)'),
  ORDER_RETURN: t('Khách trả hàng'),
  ADJUSTMENT: t('Kiểm kê'),
};

export function stockMovementLabel(type) {
  return STOCK_MOVEMENT_LABELS[String(type || '').toUpperCase()] || t('Khác');
}
