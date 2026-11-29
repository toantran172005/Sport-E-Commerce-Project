import axiosClient from '../api/axiosClient.js';

export const DEFAULT_STORE_SETTINGS = Object.freeze({
  storeName: 'Delta Sport',
  hotline: '1900 6868',
  supportEmail: 'cskh@deltasport.vn',
  freeShipThreshold: 1000000,
  lowStockThreshold: 10,
  maintenanceEnabled: false,
  maintenanceMessage: '',
  bannerEnabled: false,
  bannerText: '',
  bannerType: 'INFO',
});

export const settingsService = {
  /** GET /api/settings/store — công khai (footer, banner, bảo trì, ngưỡng freeship, ngưỡng tồn kho) */
  async getStore() {
    return axiosClient.get('/settings/store');
  },

  /** GET /api/admin/settings — chỉ ADMIN (gồm cả chính sách khóa đăng nhập) */
  async getAdminSettings() {
    return axiosClient.get('/admin/settings');
  },

  /** PUT /api/admin/settings — chỉ ADMIN; chỉ gửi các trường cần đổi */
  async update(payload) {
    return axiosClient.put('/admin/settings', payload);
  },

  /** GET /api/admin/system/status — chỉ ADMIN: [{ key, label, status, detail }] */
  async getSystemStatus() {
    return axiosClient.get('/admin/system/status');
  },

  /** GET /api/admin/audit-logs — chỉ ADMIN */
  async getAuditLogs({ keyword, page = 0, size = 20 } = {}) {
    const params = { page, size };
    if (keyword && keyword.trim()) params.keyword = keyword.trim();
    return axiosClient.get('/admin/audit-logs', { params });
  },
};

export default settingsService;
