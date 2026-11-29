/**
 * Utility functions for pricing and discounts
 * Uses nullish coalescing (??) instead of logical OR (||) to prevent 0 from being falsely overwritten.
 */

/** Ngưỡng mặc định khi chưa tải được Cài đặt từ máy chủ (khớp giá trị mặc định ở backend). */
export const DEFAULT_FREE_SHIPPING_THRESHOLD = 1000000;

let freeShipThreshold = DEFAULT_FREE_SHIPPING_THRESHOLD;

/** Ngưỡng miễn phí ship hiện hành (đồng). 0 = không miễn phí ship theo ngưỡng. */
export function getFreeShipThreshold() {
  return freeShipThreshold;
}

/** Được gọi khi tải Cài đặt cửa hàng; giá trị không hợp lệ thì giữ giá trị cũ. */
export function setFreeShipThreshold(value) {
  const n = Number(value);
  if (Number.isFinite(n) && n >= 0) freeShipThreshold = n;
}

/** Tiền hàng này có được miễn phí ship không. */
export function isFreeShipSubtotal(subTotal) {
  const n = Number(subTotal);
  return freeShipThreshold > 0 && Number.isFinite(n) && n >= freeShipThreshold;
}

/**
 * Calculates discount amount based on coupon rules
 * @param {Object|null} coupon - Applied coupon object
 * @param {number} subtotal - Subtotal of selected items
 * @param {number} shippingFee - Applicable shipping fee
 * @returns {number} discount amount in VND
 */
export function calculateDiscount(coupon, subtotal = 0, shippingFee = 0) {
  if (!coupon || subtotal <= 0) return 0;

  const minAmount = coupon.minOrderAmount ?? 0;
  if (subtotal < minAmount) return 0;

  if (coupon.discountType === 'PERCENTAGE') {
    const pct = coupon.discountValue ?? coupon.discount ?? 0;
    const rawDiscount = Math.round((subtotal * pct) / 100);
    const maxDiscount =
      coupon.maxDiscountAmount !== undefined &&
      coupon.maxDiscountAmount !== null &&
      coupon.maxDiscountAmount > 0
        ? coupon.maxDiscountAmount
        : rawDiscount;
    return Math.round(Math.min(rawDiscount, maxDiscount));
  }

  if (coupon.discountType === 'FREE_SHIPPING') {
    return shippingFee;
  }

  const fixed = coupon.discountValue ?? coupon.discount ?? 0;
  return Math.round(Math.min(subtotal, fixed));
}

/**
 * Calculates full cart totals
 * @param {Array} items - List of cart items
 * @param {Object|null} coupon - Applied coupon
 * @param {number} defaultShippingFee - Default shipping fee
 * @returns {Object} totals breakdown
 */
export function calculateCartTotals(items = [], coupon = null, defaultShippingFee = 30000) {
  const subtotal = items.reduce((sum, item) => sum + (item.price * (item.quantity ?? 1)), 0);
  const totalUnits = items.reduce((sum, item) => sum + (item.quantity ?? 1), 0);
  const isFreeShip = isFreeShipSubtotal(subtotal);
  const shippingFee = isFreeShip ? 0 : defaultShippingFee;
  const discountAmount = calculateDiscount(coupon, subtotal, shippingFee);
  const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);

  return {
    subtotal,
    totalUnits,
    isFreeShip,
    shippingFee,
    discountAmount,
    totalAmount,
  };
}
