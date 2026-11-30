
import { t } from '../i18n/index.js';

/**
 * Soạn thông báo sau khi "Mua lại": số món đã thêm và các món bị bỏ qua (kèm lý do).
 * Trả về { type, message } để hiển thị bằng toast.
 */
export function describeReorderResult(res) {
  const added = res?.addedItems || [];
  const skipped = res?.skippedItems || [];
  if (added.length === 0) {
    const reasons = skipped.map((s) => `${s.productName}: ${s.reason}`).join('; ');
    return { type: 'error', message: reasons ? t('Không thể mua lại: {0}', [reasons]) : t('Không có sản phẩm nào để mua lại') };
  }
  const partial = added.filter((a) => a.note).map((a) => `${a.productName} (${a.note})`);
  const skippedText = skipped.map((s) => `${s.productName}: ${s.reason}`);
  const extra = [...partial, ...skippedText];
  if (extra.length === 0) {
    return { type: 'success', message: t('Đã thêm {0} sản phẩm vào giỏ hàng', [added.length]) };
  }
  return { type: 'warning', message: t('Đã thêm {0} sản phẩm. Lưu ý: {1}', [added.length, extra.join('; ')]) };
}
