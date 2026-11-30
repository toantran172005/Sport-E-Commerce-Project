import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, History, RefreshCw } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import { Pagination } from '../../components/common';
import { inventoryService } from '../../services/inventoryService.js';
import { formatDateTime } from '../../utils/formatters';
import { stockMovementLabel } from '../../utils/statusLabels.js';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import { t } from '../../i18n/index.js';

const PAGE_SIZE = 20;

const TYPE_FILTERS = [
  { key: '', label: t('Tất cả') },
  { key: 'IMPORT', label: t('Nhập hàng') },
  { key: 'ADJUSTMENT', label: t('Kiểm kê') },
  { key: 'SALE', label: t('Bán hàng') },
  { key: 'ORDER_CANCEL', label: t('Hủy đơn') },
  { key: 'ORDER_RETURN', label: t('Trả hàng') },
];

export default function AdminInventoryPage() {
  const [type, setType] = useState('');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ type: '', keyword: '', page: 0, content: [], totalElements: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    setError('');
    try {
      const res = await inventoryService.getMovements({ type, keyword, page, size: PAGE_SIZE });
      if (mine === seq.current) {
        setData({
          type,
          keyword,
          page,
          content: res?.content || [],
          totalElements: res?.totalElements || 0,
          totalPages: Math.max(1, res?.totalPages || 1),
        });
      }
    } catch (err) {
      if (mine === seq.current) setError(err.message || t('Không thể tải lịch sử kho'));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [type, keyword, page]);

  // Gõ từ khóa: chờ một chút rồi mới tải để không gọi máy chủ sau mỗi phím
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  // Chỉ hiện dữ liệu khớp với bộ lọc hiện tại (không hiện nhầm kết quả của bộ lọc cũ)
  const fresh = data.type === type && data.keyword === keyword && data.page === page;
  const rows = fresh ? data.content : [];

  return (
    <AdminLayout searchPlaceholder={t('Lịch sử kho')}>
      <div className="space-y-5 text-ink">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[20px] font-extrabold flex items-center gap-2">
              <History className="w-6 h-6 text-accent" />
              <span>{t('Lịch Sử Kho')}</span>
            </h1>
            <p className="text-[13px] text-ink-muted mt-0.5">
              {t('Mọi lần tồn kho thay đổi: nhập hàng, kiểm kê, bán hàng, hủy đơn và khách trả hàng.')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/products"
              className="px-3 py-2 rounded-md border border-line text-[12.5px] font-bold text-ink-muted hover:text-accent hover:border-accent transition flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('Về trang sản phẩm')}
            </Link>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="px-3 py-2 rounded-md border border-line text-[12.5px] font-bold text-ink-muted hover:text-accent hover:border-accent transition flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t('Tải lại')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f.key || 'ALL'}
                type="button"
                onClick={() => {
                  setType(f.key);
                  setPage(0);
                }}
                className={`px-3 py-1.5 rounded-md text-[12px] font-bold cursor-pointer transition ${
                  type === f.key ? 'bg-accent text-white' : 'bg-surface border border-line text-ink-muted hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(0);
            }}
            placeholder={t('Tìm theo tên sản phẩm hoặc mã hàng...')}
            className="h-9 w-72 max-w-full px-3 rounded-md bg-page border border-line text-[12.5px] focus:outline-none focus:border-accent"
          />
        </div>

        {error && <p className="text-[13px] text-danger">{error}</p>}

        <div className="bg-surface rounded-lg border border-line overflow-x-auto shadow-2xs">
          <ResponsiveTable className="w-full text-[12.5px]">
            <thead className="bg-surface-2/60 text-ink-muted text-[11px] font-extrabold uppercase">
              <tr>
                <th className="text-left py-3 px-3">{t('Thời gian')}</th>
                <th className="text-left py-3 px-3">{t('Sản phẩm / Phân loại')}</th>
                <th className="text-left py-3 px-3">{t('Loại')}</th>
                <th className="text-right py-3 px-3">{t('Thay đổi')}</th>
                <th className="text-right py-3 px-3">{t('Tồn sau')}</th>
                <th className="text-left py-3 px-3">{t('Ghi chú')}</th>
                <th className="text-left py-3 px-3">{t('Người thực hiện')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 px-3 whitespace-nowrap text-ink-muted">{formatDateTime(m.createdAt) || '—'}</td>
                  <td className="py-2.5 px-3">
                    <p className="font-bold line-clamp-1">{m.productName || '—'}</p>
                    <p className="text-[11px] text-ink-subtle">
                      {m.variantLabel ? `${m.variantLabel} · ` : ''}
                      <span className="font-mono">{m.sku}</span>
                    </p>
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">{stockMovementLabel(m.type)}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-extrabold ${
                      m.quantityChange > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-danger'
                    }`}
                  >
                    {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold">{m.stockAfter ?? '—'}</td>
                  <td className="py-2.5 px-3 text-ink-muted">{m.note || '—'}</td>
                  <td className="py-2.5 px-3 text-ink-muted whitespace-nowrap">{m.createdByName || t('Hệ thống')}</td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-ink-muted">
                    {t('Chưa có biến động kho nào phù hợp.')}
                  </td>
                </tr>
              )}
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-ink-muted">
                    {t('Đang tải...')}
                  </td>
                </tr>
              )}
            </tbody>
          </ResponsiveTable>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-ink-muted">
          <span>
            {fresh ? data.totalElements : 0} {t('dòng · mỗi trang')} {PAGE_SIZE} {t('dòng')}
          </span>
          <Pagination page={page} totalPages={fresh ? data.totalPages : 1} onPageChange={setPage} />
        </div>
      </div>
    </AdminLayout>
  );
}
