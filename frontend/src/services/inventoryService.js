import axiosClient from '../api/axiosClient.js';

export const inventoryService = {
  /** POST /api/admin/inventory/import — nhập thêm hàng: items = [{ variantId, quantity }] */
  async importStock({ items, note }) {
    return axiosClient.post('/admin/inventory/import', { items, note: note || undefined });
  },

  /** POST /api/admin/inventory/adjust — kiểm kê: items = [{ variantId, newStock }], reason bắt buộc */
  async adjustStock({ items, reason }) {
    return axiosClient.post('/admin/inventory/adjust', { items, reason });
  },

  /** GET /api/admin/inventory/movements — sổ kho (có phân trang) */
  async getMovements({ type, keyword, page = 0, size = 20 } = {}) {
    const params = { page, size };
    if (type) params.type = type;
    if (keyword && keyword.trim()) params.keyword = keyword.trim();
    return axiosClient.get('/admin/inventory/movements', { params });
  },
};

export default inventoryService;
