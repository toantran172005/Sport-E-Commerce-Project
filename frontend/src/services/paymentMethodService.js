import axiosClient from '../api/axiosClient.js';

/**
 * "Tài khoản thanh toán ưa thích" (VNPay): chỉ lưu lựa chọn phương thức/ngân hàng + 4 số cuối để nhận biết.
 * Không lưu số thẻ/OTP; khi thanh toán, mã ngân hàng được gửi sang VNPay để mở sẵn đúng phương thức.
 */
export const paymentMethodService = {
  /** GET /api/users/me/payment-methods */
  async list() {
    const list = await axiosClient.get('/users/me/payment-methods');
    return Array.isArray(list) ? list : [];
  },

  /** GET /api/users/me/payment-methods/options → danh mục phương thức/ngân hàng được hỗ trợ */
  async getOptions() {
    const list = await axiosClient.get('/users/me/payment-methods/options');
    return Array.isArray(list) ? list : [];
  },

  /** POST /api/users/me/payment-methods */
  async create({ bankCode, label, last4, makeDefault }) {
    return axiosClient.post('/users/me/payment-methods', {
      bankCode,
      label: label || undefined,
      last4: last4 || '',
      makeDefault: Boolean(makeDefault),
    });
  },

  /** PATCH /api/users/me/payment-methods/{id}/default */
  async setDefault(id) {
    return axiosClient.patch(`/users/me/payment-methods/${id}/default`);
  },

  /** DELETE /api/users/me/payment-methods/{id} */
  async remove(id) {
    return axiosClient.delete(`/users/me/payment-methods/${id}`);
  },
};
