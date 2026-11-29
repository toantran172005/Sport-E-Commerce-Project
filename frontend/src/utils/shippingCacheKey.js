/**
 * Shipping Cache Key builders and TTL constants.
 */

import { isFreeShipSubtotal } from './pricing.js';

export const SHIPPING_CACHE_TTL_MS = 10 * 60_000;
export const FALLBACK_SHIPPING_TTL_MS = 30_000;
export const PROVIDERS_CACHE_TTL_MS = 60 * 60_000;

/**
 * Chuẩn hóa tên thành phố / tỉnh để tạo cache key ổn định
 */
export function normalizeCity(city) {
  return (city || '').trim().toLowerCase();
}

/**
 * Phân nhóm giá trị giỏ hàng để tránh tràn cache key. Phí ship chỉ phụ thuộc việc có được
 * miễn phí ship hay không (ngưỡng lấy từ Cài đặt), nên chỉ cần 3 nhóm:
 * - subTotal <= 0: '0'
 * - chưa đủ ngưỡng: 'paid'
 * - đủ ngưỡng miễn phí ship: 'free'
 */
export function getSubtotalBucket(subTotal) {
  const num = typeof subTotal === 'number' && !Number.isNaN(subTotal) ? subTotal : 0;
  if (num <= 0) return '0';
  return isFreeShipSubtotal(num) ? 'free' : 'paid';
}

/**
 * Tạo cache key cho báo giá vận chuyển
 * Định dạng: ${providerCode}|${addressId ?? ''}|${normalizeCity(city)}|${getSubtotalBucket(subTotal)}
 */
export function buildShippingCacheKey({ providerCode = 'GHN', addressId, city, subTotal = 0 } = {}) {
  const code = (providerCode || 'GHN').trim().toUpperCase();
  const addr = addressId !== undefined && addressId !== null ? String(addressId) : '';
  const normCity = normalizeCity(city);
  const bucket = getSubtotalBucket(subTotal);
  return `${code}|${addr}|${normCity}|${bucket}`;
}
