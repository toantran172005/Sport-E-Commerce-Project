import { useState } from 'react';
import useStoreSettings from '../../hooks/useStoreSettings.js';
import { X } from 'lucide-react';
import { inventoryService } from '../../services/inventoryService.js';
import ResponsiveTable from '../common/ResponsiveTable.jsx';
import { t } from '../../i18n/index.js';

const variantLabel = (v) => [v.size, v.color].filter(Boolean).join(' · ') || v.sku;

/**
 * Nhập hàng / kiểm kê tồn kho cho các phân loại của một sản phẩm.
 *  - Nhập hàng: nhập số lượng CỘNG THÊM (an toàn khi khách đang đặt hàng cùng lúc).
 *  - Kiểm kê: nhập số lượng thực tế đếm được, bắt buộc ghi lý do.
 * Mọi thay đổi đều được ghi vào sổ kho.
 */
export default function StockModal({ product, initialMode = 'import', onClose, onDone }) {
  const { lowStockThreshold } = useStoreSettings();
  const variants = product?.variants || [];
  const [mode, setMode] = useState(initialMode);
  const [addQty, setAddQty] = useState({}); // variantId -> số nhập thêm
  const [actual, setActual] = useState({}); // variantId -> số thực tế
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const switchMode = (next) => {
    setMode(next);
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'import') {
        const items = variants
          .map((v) => ({ variantId: v.id, quantity: Number(addQty[v.id]) }))
          .filter((i) => Number.isInteger(i.quantity) && i.quantity > 0);
        if (items.length === 0) {
          setError(t('Vui lòng nhập số lượng cho ít nhất một phân loại'));
          return;
        }
        await inventoryService.importStock({ items, note: note.trim() });
        onDone(t('Đã nhập hàng vào kho'));
      } else {
        const items = variants
          .filter((v) => actual[v.id] !== undefined && actual[v.id] !== '' && Number(actual[v.id]) !== Number(v.stock))
          .map((v) => ({ variantId: v.id, newStock: Number(actual[v.id]) }));
        if (items.length === 0) {
          setError(t('Chưa có số lượng nào khác với số trên hệ thống'));
          return;
        }
        if (items.some((i) => !Number.isInteger(i.newStock) || i.newStock < 0)) {
          setError(t('Số lượng thực tế phải là số nguyên từ 0 trở lên'));
          return;
        }
        if (!reason.trim()) {
          setError(t('Vui lòng nhập lý do kiểm kê (ví dụ: kiểm đếm cuối tháng, hàng hư hỏng)'));
          return;
        }
        await inventoryService.adjustStock({ items, reason: reason.trim() });
        onDone(t('Đã cập nhật số lượng kiểm kê'));
      }
    } catch (err) {
      setError(err.message || t('Chưa thực hiện được, vui lòng thử lại'));
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-24 h-8 px-2 rounded-md bg-page border border-line text-[12.5px] text-ink text-right focus:outline-none focus:border-accent';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <form onSubmit={submit} className="bg-surface rounded-xl w-full max-w-2xl max-h-[90dvh] flex flex-col shadow-2xl border border-line text-ink">
        <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold">{t('Nhập hàng & kiểm kê')}</h3>
            <p className="text-[12px] text-ink-muted line-clamp-1">{product?.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Đóng')}
            className="w-8 h-8 rounded-md bg-surface-2 hover:bg-surface-3 text-ink-muted flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 flex gap-2 border-b border-line">
          {[
            { key: 'import', label: t('Nhập hàng (cộng thêm)') },
            { key: 'adjust', label: t('Kiểm kê (số thực tế)') },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => switchMode(t.key)}
              className={`px-3 py-2 text-[12.5px] font-bold border-b-2 -mb-px cursor-pointer ${
                mode === t.key ? 'border-accent text-accent' : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-3 overflow-y-auto">
          <p className="text-[12px] text-ink-muted leading-relaxed">
            {mode === 'import'
              ? t('Nhập số lượng hàng mới về cho từng phân loại. Hệ thống cộng thêm vào tồn kho hiện tại, phân loại nào không nhập sẽ giữ nguyên.')
              : t('Nhập số lượng thực tế bạn đếm được. Hệ thống sẽ đặt tồn kho đúng bằng số này và ghi lại lý do.')}
          </p>

          <div className="border border-line rounded-lg overflow-hidden">
            <ResponsiveTable className="w-full text-[12.5px]">
              <thead className="bg-surface-2 text-ink-muted text-[11px] font-extrabold uppercase">
                <tr>
                  <th className="text-left py-2 px-3">{t('Phân loại')}</th>
                  <th className="text-right py-2 px-3">{t('Đang có')}</th>
                  <th className="text-right py-2 px-3">{mode === 'import' ? t('Nhập thêm') : t('Số thực tế')}</th>
                  {mode === 'import' && <th className="text-right py-2 px-3">{t('Sau khi nhập')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {variants.map((v) => {
                  const add = Number(addQty[v.id]);
                  const valid = Number.isInteger(add) && add > 0;
                  return (
                    <tr key={v.id}>
                      <td className="py-2 px-3">
                        <p className="font-bold">{variantLabel(v)}</p>
                        <p className="text-[11px] text-ink-subtle font-mono">{v.sku}</p>
                      </td>
                      <td className={`py-2 px-3 text-right font-bold ${Number(v.stock) < lowStockThreshold ? 'text-danger' : ''}`}>
                        {v.stock ?? 0}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {mode === 'import' ? (
                          <input
                            type="number"
                            min={0}
                            value={addQty[v.id] ?? ''}
                            onChange={(e) => setAddQty((p) => ({ ...p, [v.id]: e.target.value }))}
                            placeholder="0"
                            className={inputCls}
                          />
                        ) : (
                          <input
                            type="number"
                            min={0}
                            value={actual[v.id] ?? ''}
                            onChange={(e) => setActual((p) => ({ ...p, [v.id]: e.target.value }))}
                            placeholder={String(v.stock ?? 0)}
                            className={inputCls}
                          />
                        )}
                      </td>
                      {mode === 'import' && (
                        <td className="py-2 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                          {valid ? (Number(v.stock) || 0) + add : '—'}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </ResponsiveTable>
          </div>

          {mode === 'import' ? (
            <div>
              <label className="block text-[12.5px] font-bold mb-1.5">{t('Ghi chú (không bắt buộc)')}</label>
              <input
                type="text"
                maxLength={255}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('Ví dụ: Nhập lô hàng từ nhà cung cấp ngày 29/11')}
                className="w-full h-10 px-3.5 rounded-md bg-page border border-line text-[13px] focus:outline-none focus:border-accent"
              />
            </div>
          ) : (
            <div>
              <label className="block text-[12.5px] font-bold mb-1.5">
                {t('Lý do kiểm kê')} <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                maxLength={255}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('Ví dụ: Kiểm đếm cuối tháng, hàng hư hỏng, thất lạc')}
                className="w-full h-10 px-3.5 rounded-md bg-page border border-line text-[13px] focus:outline-none focus:border-accent"
              />
            </div>
          )}

          {error && <p className="text-[12.5px] text-danger font-medium">{error}</p>}
        </div>

        <div className="px-5 py-3.5 border-t border-line flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-surface border border-line hover:bg-surface-2 text-[12.5px] font-bold cursor-pointer"
          >
            {t('Hủy')}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold disabled:opacity-60 cursor-pointer"
          >
            {busy ? t('Đang lưu...') : mode === 'import' ? t('Xác nhận nhập hàng') : t('Lưu kiểm kê')}
          </button>
        </div>
      </form>
    </div>
  );
}
