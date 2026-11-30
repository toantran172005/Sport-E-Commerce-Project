import axiosClient from '../api/axiosClient.js';

/** Thống kê cho trang quản trị: số liệu tính trực tiếp trên DB (GET /api/admin/statistics/*, ADMIN/STAFF). */
export const statisticsService = {
  getOverview() {
    return axiosClient.get('/admin/statistics/overview');
  },

  getCatalogStats() {
    return axiosClient.get('/admin/statistics/catalog');
  },

  /** granularity: DAY | MONTH | YEAR; from/to dạng yyyy-MM-dd */
  getRevenue({ granularity = 'DAY', from, to } = {}) {
    return axiosClient.get('/admin/statistics/revenue', { params: { granularity, from, to } });
  },

  async getOrderStatus({ from, to } = {}) {
    const list = await axiosClient.get('/admin/statistics/order-status', { params: { from, to } });
    return Array.isArray(list) ? list : [];
  },

  async getTopProducts({ from, to, limit = 5 } = {}) {
    const list = await axiosClient.get('/admin/statistics/top-products', { params: { from, to, limit } });
    return Array.isArray(list) ? list : [];
  },

  async getCategoryShare({ from, to } = {}) {
    const list = await axiosClient.get('/admin/statistics/category-share', { params: { from, to } });
    return Array.isArray(list) ? list : [];
  },
};

export default statisticsService;
