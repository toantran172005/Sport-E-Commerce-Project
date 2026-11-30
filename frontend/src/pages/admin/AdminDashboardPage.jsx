import { useState, useMemo, useEffect, useCallback } from 'react';
import useStoreSettings from '../../hooks/useStoreSettings.js';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  ShoppingBag,
  Layers,
  Star,
  TrendingUp,
  TrendingDown,
  Clock,
  ArrowRight,
  AlertCircle,
  Download,
  RefreshCw,
} from 'lucide-react';
import { useOrder, useUI } from '@/context';
import AdminLayout from '../../layouts/AdminLayout.jsx';
import { RevenueBarChart, DonutChart } from '../../components/admin/StatsCharts.jsx';
import { formatCurrency, formatCompactMoney, formatDateTime } from '../../utils/formatters.js';
import { statisticsService } from '../../services/statisticsService.js';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { orderStatusLabel } from '../../utils/statusLabels.js';
import {
  toISODate,
  toMonthValue,
  addDays,
  addMonths,
  lastDayOfMonth,
  presetRange,
} from '../../utils/dateRange.js';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import { t } from '../../i18n/index.js';

const GRANULARITIES = [
  { key: 'DAY', label: t('Ngày') },
  { key: 'MONTH', label: t('Tháng') },
  { key: 'YEAR', label: t('Năm') },
];

const REVENUE_PRESETS = {
  DAY: [
    { label: t('7 ngày'), n: 7 },
    { label: t('30 ngày'), n: 30 },
    { label: t('90 ngày'), n: 90 },
  ],
  MONTH: [
    { label: t('6 tháng'), n: 6 },
    { label: t('12 tháng'), n: 12 },
    { label: t('24 tháng'), n: 24 },
  ],
  YEAR: [
    { label: t('3 năm'), n: 3 },
    { label: t('5 năm'), n: 5 },
    { label: t('10 năm'), n: 10 },
  ],
};

const RANGE_PRESETS = [
  { key: '7D', label: t('7 ngày') },
  { key: '30D', label: t('30 ngày') },
  { key: 'MONTH', label: t('Tháng này') },
  { key: 'YEAR', label: t('Năm nay') },
  { key: 'ALL', label: t('Tất cả') },
];

const STATUS_META = {
  PENDING: { label: t('Chờ xác nhận'), color: '#f59e0b' },
  CONFIRMED: { label: t('Đã xác nhận'), color: '#3b82f6' },
  PROCESSING: { label: t('Đang đóng gói'), color: '#6366f1' },
  SHIPPED: { label: t('Đang giao hàng'), color: '#06b6d4' },
  DELIVERED: { label: t('Đã giao hàng'), color: '#10b981' },
  CANCELED: { label: t('Đã hủy'), color: '#f43f5e' },
  RETURN_REQUESTED: { label: t('Khách yêu cầu trả hàng'), color: '#f97316' },
  RETURNED: { label: t('Đã trả hàng'), color: '#a855f7' },
};

const CATEGORY_COLORS = ['bg-accent', 'bg-emerald-500', 'bg-amber-500', 'bg-indigo-500', 'bg-purple-500', 'bg-rose-500', 'bg-cyan-500'];

/** Khoảng mặc định của biểu đồ doanh thu theo chế độ xem */
function defaultRevenueRange(granularity, n) {
  const today = new Date();
  if (granularity === 'MONTH') {
    return { from: toMonthValue(addMonths(today, -(n - 1))), to: toMonthValue(today) };
  }
  if (granularity === 'YEAR') {
    return { from: String(today.getFullYear() - (n - 1)), to: String(today.getFullYear()) };
  }
  return { from: toISODate(addDays(today, -(n - 1))), to: toISODate(today) };
}

/** Đổi giá trị ô nhập (ngày / tháng / năm) thành khoảng yyyy-MM-dd gửi lên server */
function toApiRange(granularity, range) {
  if (granularity === 'MONTH') {
    return { from: `${range.from}-01`, to: lastDayOfMonth(range.to) };
  }
  if (granularity === 'YEAR') {
    return { from: `${range.from}-01-01`, to: `${range.to}-12-31` };
  }
  return { from: range.from, to: range.to };
}

function ChangeBadge({ percent, noDataText }) {
  if (percent === null || percent === undefined) {
    return <span className="text-ink-subtle">{noDataText}</span>;
  }
  const up = percent >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`flex items-center gap-1 ${up ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
      <Icon className="w-3.5 h-3.5" />
      <span>
        {up ? '+' : ''}
        {String(percent).replace('.', ',')}{t('% so với tháng trước')}
      </span>
    </span>
  );
}

export default function AdminDashboardPage() {
  const { lowStockThreshold } = useStoreSettings();
  const { orders } = useOrder();
  const { openModal, showToast } = useUI();
  const [searchQuery, setSearchQuery] = useState('');

  // --- số liệu tổng quan (KPI)
  const [overview, setOverview] = useState(null);
  const [overviewError, setOverviewError] = useState(false);

  // --- biểu đồ doanh thu
  const [granularity, setGranularity] = useState('DAY');
  const [revRange, setRevRange] = useState(() => defaultRevenueRange('DAY', 30));
  const [series, setSeries] = useState(null);
  const [revenueError, setRevenueError] = useState('');

  // --- biểu đồ cơ cấu
  const [rangeKey, setRangeKey] = useState('30D');
  const [statusData, setStatusData] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [categoryShare, setCategoryShare] = useState([]);

  const loadOverview = useCallback(async () => {
    try {
      setOverview(await statisticsService.getOverview());
      setOverviewError(false);
    } catch {
      setOverviewError(true);
    }
  }, []);

  const loadRevenue = useCallback(async () => {
    if (!revRange.from || !revRange.to) return;
    const api = toApiRange(granularity, revRange);
    if (api.from > api.to) {
      setRevenueError(t('Điểm bắt đầu phải trước hoặc bằng điểm kết thúc'));
      return;
    }
    try {
      setSeries(await statisticsService.getRevenue({ granularity, ...api }));
      setRevenueError('');
    } catch (err) {
      setRevenueError(err?.message || t('Không tải được doanh thu'));
    }
  }, [granularity, revRange]);

  const loadBreakdowns = useCallback(async () => {
    const { from, to } = presetRange(rangeKey);
    const [st, top, cat] = await Promise.all([
      statisticsService.getOrderStatus({ from, to }).catch(() => []),
      statisticsService.getTopProducts({ from, to, limit: 5 }).catch(() => []),
      statisticsService.getCategoryShare({ from, to }).catch(() => []),
    ]);
    setStatusData(st);
    setTopProducts(top);
    setCategoryShare(cat);
  }, [rangeKey]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);
  useEffect(() => {
    loadRevenue();
  }, [loadRevenue]);
  useEffect(() => {
    loadBreakdowns();
  }, [loadBreakdowns]);

  // Có đơn mới / đổi trạng thái: làm mới số liệu (không cần tải lại trang)
  useLiveRefresh(
    'orders',
    () => {
      loadOverview();
      loadRevenue();
      loadBreakdowns();
    },
    2000
  );

  const changeGranularity = (g) => {
    setGranularity(g);
    setRevRange(defaultRevenueRange(g, REVENUE_PRESETS[g][1].n));
  };

  const handleExportReport = () => {
    if (!series?.points?.length) {
      showToast(t('Chưa có dữ liệu doanh thu để xuất'), 'error');
      return;
    }
    const header = t('Kỳ,Doanh thu (VND),Số đơn đã giao');
    const rows = series.points.map((p) => `${p.period},${Math.round(p.revenue)},${p.orders}`);
    const csv = `\uFEFF${[header, ...rows].join('\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `doanh-thu-${granularity.toLowerCase()}-${series.from}_${series.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('Đã xuất báo cáo doanh thu (CSV)'), 'success');
  };

  const filteredOrders = useMemo(() => {
    let list = [...orders];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (o) =>
          o.orderCode.toLowerCase().includes(q) ||
          o.shippingAddressSnapshot?.toLowerCase().includes(q)
      );
    }
    return list.slice(0, 5);
  }, [orders, searchQuery]);

  const ov = overview;
  const statusSlices = statusData.map((s) => ({
    key: s.status,
    label: STATUS_META[s.status]?.label || s.status,
    value: s.count,
    color: STATUS_META[s.status]?.color || '#94a3b8',
  }));
  const statusTotal = statusSlices.reduce((sum, x) => sum + x.value, 0);
  const cancelReturn = statusSlices
    .filter((x) => ['CANCELED', 'RETURNED', 'RETURN_REQUESTED'].includes(x.key))
    .reduce((sum, x) => sum + x.value, 0);
  const topMax = Math.max(1, ...topProducts.map((tp) => tp.quantity));

  const inputClass =
    'h-8 px-2 rounded-md border border-line bg-surface-2 text-[12px] text-ink focus:outline-none focus:border-accent';

  return (
    <AdminLayout
      searchPlaceholder={t('Tìm kiếm mã đơn, sản phẩm...')}
      onSearchChange={setSearchQuery}
    >
      <div className="space-y-6 text-ink">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-ink">{t('Bảng Điều Khiển Tổng Quan')}</h1>
            <p className="text-[12.5px] text-ink-muted">
              {t('Số liệu thật từ cơ sở dữ liệu · doanh thu tính trên các đơn đã giao thành công')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                loadOverview();
                loadRevenue();
                loadBreakdowns();
              }}
              className="px-3 py-2 rounded-lg border border-line bg-surface-2 text-ink-muted hover:text-accent text-[12.5px] font-bold flex items-center gap-2 transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t('Làm mới')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportReport}
              className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold shadow-xs flex items-center gap-2 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t('Xuất Báo Cáo (CSV)')}</span>
            </button>
          </div>
        </div>

        {overviewError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[12.5px] font-semibold px-4 py-3">
            {t('Không tải được số liệu tổng quan từ máy chủ. Bấm "Làm mới" để thử lại.')}
          </div>
        )}

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <Link to="/admin/orders" className="bg-surface rounded-lg border border-line p-4.5 hover:border-accent shadow-xs transition">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-ink-muted">{t('Doanh Thu Tháng Này')}</span>
              <div className="w-8 h-8 rounded-md bg-accent-soft text-accent flex items-center justify-center">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-ink mt-2">{ov ? formatCurrency(ov.revenueThisMonth) : '—'}</p>
            <p className="text-[11.5px] font-bold mt-1">
              {ov ? <ChangeBadge percent={ov.revenueChangePercent} noDataText={t('Tháng trước chưa có doanh thu')} /> : null}
            </p>
            <p className="text-[11px] text-ink-subtle mt-1">
              {t('Tổng cộng từ trước tới nay:')} {ov ? formatCurrency(ov.revenueTotal) : '—'}
            </p>
          </Link>

          <Link to="/admin/orders" className="bg-surface rounded-lg border border-line p-4.5 hover:border-accent shadow-xs transition">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-ink-muted">{t('Đơn Hàng')}</span>
              <div className="w-8 h-8 rounded-md bg-blue-500/10 text-blue-500 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-accent mt-2">{ov ? ov.totalOrders : '—'} {t('đơn')}</p>
            <p className="text-[11.5px] font-bold text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>{ov ? ov.pendingOrders : 0} {t('đơn chờ duyệt')}</span>
            </p>
            <p className="text-[11px] text-ink-subtle mt-1">
              {t('Tháng này:')} {ov ? ov.ordersThisMonth : 0} {t('đơn mới')}
              {ov && ov.ordersChangePercent !== null && ov.ordersChangePercent !== undefined
                ? t(' ({0}{1}% so với tháng trước)', [ov.ordersChangePercent >= 0 ? '+' : '', String(ov.ordersChangePercent).replace('.', ',')])
                : ''}
            </p>
          </Link>

          <Link to="/admin/products" className="bg-surface rounded-lg border border-line p-4.5 hover:border-accent shadow-xs transition">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-ink-muted">{t('Sản Phẩm')}</span>
              <div className="w-8 h-8 rounded-md bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-ink mt-2">{ov ? ov.totalProducts : '—'} {t('sản phẩm')}</p>
            <p className="text-[11.5px] font-bold text-rose-500 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{ov ? ov.lowStockVariants : 0} {t('phân loại sắp hết hàng (dưới')} {lowStockThreshold})</span>
            </p>
            <p className="text-[11px] text-ink-subtle mt-1">
              {ov ? ov.outOfStockVariants : 0} {t('phân loại hết hàng ·')} {ov ? ov.totalVariants : 0} {t('mã hàng')}
            </p>
          </Link>

          <Link to="/admin/reviews" className="bg-surface rounded-lg border border-line p-4.5 hover:border-accent shadow-xs transition">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-bold uppercase tracking-wider text-ink-muted">{t('Đánh Giá Khách Hàng')}</span>
              <div className="w-8 h-8 rounded-md bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <Star className="w-4 h-4 fill-amber-500" />
              </div>
            </div>
            <p className="text-2xl font-extrabold text-amber-500 mt-2">
              {ov && ov.avgRating !== null && ov.avgRating !== undefined ? `${ov.avgRating.toFixed(1)} / 5.0` : t('Chưa có')}
            </p>
            <div className="mt-2 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-emerald-600 dark:text-emerald-400">
                  {t('Tích cực (4-5★):')} {ov ? ov.positiveReviews : 0}
                </span>
                <span className="text-rose-500">{t('Tiêu cực (1-3★):')} {ov ? ov.negativeReviews : 0}</span>
              </div>
              <div className="w-full h-1.5 bg-surface-2 rounded-full overflow-hidden flex">
                <div
                  className="bg-emerald-500 h-full transition-all duration-300"
                  style={{ width: `${ov && ov.approvedReviews ? (ov.positiveReviews * 100) / ov.approvedReviews : 0}%` }}
                />
                <div
                  className="bg-rose-500 h-full transition-all duration-300"
                  style={{ width: `${ov && ov.approvedReviews ? (ov.negativeReviews * 100) / ov.approvedReviews : 0}%` }}
                />
              </div>
              <p className="text-[11px] text-ink-subtle">
                {ov ? ov.approvedReviews : 0} {t('đánh giá đã duyệt ·')} {ov ? ov.pendingReviews : 0} {t('chờ duyệt')}
              </p>
            </div>
          </Link>
        </div>

        {/* Biểu đồ doanh thu có bộ lọc ngày / tháng / năm */}
        <div className="bg-surface rounded-lg border border-line p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-[14px] font-bold text-ink">{t('Biểu Đồ Doanh Thu')}</h3>
              <p className="text-[11.5px] text-ink-subtle">
                {series
                  ? t('Tổng {0} · {1} đơn đã giao trong khoảng đã chọn', [formatCurrency(series.totalRevenue), series.totalOrders])
                  : t('Đang tải...')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-md border border-line overflow-hidden">
                {GRANULARITIES.map((g) => (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => changeGranularity(g.key)}
                    className={`px-3 h-8 text-[12px] font-bold cursor-pointer transition ${
                      granularity === g.key ? 'bg-accent text-white' : 'bg-surface-2 text-ink-muted hover:text-accent'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {granularity === 'DAY' && (
                  <>
                    <input type="date" value={revRange.from} max={revRange.to} onChange={(e) => setRevRange((r) => ({ ...r, from: e.target.value }))} className={inputClass} />
                    <span className="text-ink-subtle text-[12px]">→</span>
                    <input type="date" value={revRange.to} min={revRange.from} onChange={(e) => setRevRange((r) => ({ ...r, to: e.target.value }))} className={inputClass} />
                  </>
                )}
                {granularity === 'MONTH' && (
                  <>
                    <input type="month" value={revRange.from} max={revRange.to} onChange={(e) => setRevRange((r) => ({ ...r, from: e.target.value }))} className={inputClass} />
                    <span className="text-ink-subtle text-[12px]">→</span>
                    <input type="month" value={revRange.to} min={revRange.from} onChange={(e) => setRevRange((r) => ({ ...r, to: e.target.value }))} className={inputClass} />
                  </>
                )}
                {granularity === 'YEAR' && (
                  <>
                    <input type="number" min="2000" max="2100" value={revRange.from} onChange={(e) => setRevRange((r) => ({ ...r, from: e.target.value }))} className={`${inputClass} w-20`} />
                    <span className="text-ink-subtle text-[12px]">→</span>
                    <input type="number" min="2000" max="2100" value={revRange.to} onChange={(e) => setRevRange((r) => ({ ...r, to: e.target.value }))} className={`${inputClass} w-20`} />
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {REVENUE_PRESETS[granularity].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setRevRange(defaultRevenueRange(granularity, p.n))}
                className="px-2.5 h-7 rounded-full border border-line bg-surface-2 text-[11.5px] font-semibold text-ink-muted hover:text-accent hover:border-accent transition cursor-pointer"
              >
                {p.label}
              </button>
            ))}
            <span className="text-[11px] text-ink-subtle ml-1">{t('Đơn vị trục: VNĐ (tr = triệu, k = nghìn)')}</span>
          </div>

          {revenueError ? (
            <p className="text-[12.5px] font-semibold text-rose-500 py-10 text-center">{revenueError}</p>
          ) : (
            <div className="h-56 w-full">
              {series && series.points.length > 0 ? (
                <RevenueBarChart points={series.points} granularity={series.granularity} />
              ) : (
                <p className="text-[12.5px] text-ink-subtle py-16 text-center">{t('Không có dữ liệu trong khoảng này')}</p>
              )}
            </div>
          )}
        </div>

        {/* Bộ lọc dùng chung cho 3 biểu đồ cơ cấu */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-bold text-ink-muted">{t('Khoảng thống kê:')}</span>
          {RANGE_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setRangeKey(p.key)}
              className={`px-3 h-7 rounded-full text-[11.5px] font-bold cursor-pointer transition border ${
                rangeKey === p.key
                  ? 'bg-accent text-white border-accent'
                  : 'bg-surface-2 text-ink-muted border-line hover:text-accent hover:border-accent'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Trạng thái đơn hàng */}
          <div className="bg-surface rounded-lg border border-line p-5 space-y-4 shadow-xs">
            <div>
              <h3 className="text-[14px] font-bold text-ink">{t('Trạng Thái Đơn Hàng')}</h3>
              <p className="text-[11.5px] text-ink-subtle">
                {t('Tỷ lệ hủy / trả hàng:')} {statusTotal ? Math.round((cancelReturn * 1000) / statusTotal) / 10 : 0}%
              </p>
            </div>
            {statusTotal === 0 ? (
              <p className="text-[12.5px] text-ink-subtle py-8 text-center">{t('Chưa có đơn hàng trong khoảng này')}</p>
            ) : (
              <div className="flex items-center gap-4">
                <DonutChart slices={statusSlices} centerLabel={t('đơn')} />
                <ul className="space-y-1.5 text-[12px] min-w-0">
                  {statusSlices.map((s) => (
                    <li key={s.key} className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: s.color }} />
                      <span className="text-ink truncate">{s.label}</span>
                      <span className="font-bold text-ink ml-auto pl-2">{s.value}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Top 5 sản phẩm bán chạy */}
          <div className="bg-surface rounded-lg border border-line p-5 space-y-4 shadow-xs">
            <div>
              <h3 className="text-[14px] font-bold text-ink">{t('Top 5 Sản Phẩm Bán Chạy')}</h3>
              <p className="text-[11.5px] text-ink-subtle">{t('Theo số lượng trong các đơn đã giao')}</p>
            </div>
            {topProducts.length === 0 ? (
              <p className="text-[12.5px] text-ink-subtle py-8 text-center">{t('Chưa có đơn đã giao trong khoảng này')}</p>
            ) : (
              <div className="space-y-3">
                {topProducts.map((tp, idx) => (
                  <div key={tp.productId} className="space-y-1">
                    <div className="flex justify-between gap-2 text-[12px] font-medium">
                      <span className="text-ink truncate" title={tp.name}>
                        {idx + 1}. {tp.name}
                      </span>
                      <span className="font-bold text-ink shrink-0">{tp.quantity} {t('sp')}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-2 overflow-hidden border border-line">
                      <div className="h-full bg-accent rounded-full" style={{ width: `${(tp.quantity * 100) / topMax}%` }} />
                    </div>
                    <p className="text-[10.5px] text-ink-subtle">{formatCompactMoney(tp.revenue)} {t('doanh thu')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cơ cấu theo danh mục */}
          <div className="bg-surface rounded-lg border border-line p-5 space-y-4 shadow-xs">
            <div>
              <h3 className="text-[14px] font-bold text-ink">{t('Cơ Cấu Doanh Thu Theo Danh Mục')}</h3>
              <p className="text-[11.5px] text-ink-subtle">{t('Tỷ trọng giá trị hàng đã giao')}</p>
            </div>
            {categoryShare.length === 0 ? (
              <p className="text-[12.5px] text-ink-subtle py-8 text-center">{t('Chưa có đơn đã giao trong khoảng này')}</p>
            ) : (
              <div className="space-y-3 pt-1">
                {categoryShare.slice(0, 7).map((item, idx) => (
                  <div key={item.categoryId} className="space-y-1">
                    <div className="flex justify-between gap-2 text-[12px] font-medium">
                      <span className="text-ink truncate" title={item.name}>{item.name}</span>
                      <span className="font-bold text-ink shrink-0">{String(item.percent).replace('.', ',')}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-2 overflow-hidden border border-line">
                      <div
                        className={`h-full ${CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} rounded-full`}
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Orders Section */}
        <div className="bg-surface rounded-lg border border-line p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-2 border-b border-line">
            <div>
              <h2 className="text-[15px] font-bold text-ink">
                {t('Đơn Hàng Gần Đây')}
              </h2>
              <p className="text-[12px] text-ink-subtle">
                {t('Các đơn hàng cần xử lý xác nhận và bàn giao bưu tá')}
              </p>
            </div>

            <Link
              to="/admin/orders"
              className="text-[12.5px] font-bold text-accent hover:underline flex items-center gap-1"
            >
              <span>{t('Xem tất cả đơn hàng')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <ResponsiveTable className="w-full text-left text-[12.5px]">
              <thead className="bg-surface-2 text-ink-muted uppercase text-[10.5px] font-bold">
                <tr>
                  <th className="px-4 py-2.5">{t('Mã đơn')}</th>
                  <th className="px-4 py-2.5">{t('Thời gian')}</th>
                  <th className="px-4 py-2.5">{t('Địa chỉ giao hàng')}</th>
                  <th className="px-4 py-2.5">{t('Tổng tiền')}</th>
                  <th className="px-4 py-2.5">{t('Trạng thái')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Thao tác')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-surface-2/60 transition">
                    <td className="px-4 py-3 font-mono font-bold text-accent">
                      {o.orderCode}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {formatDateTime(o.placedAt || o.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-ink max-w-[240px] truncate">
                      {o.shippingAddressSnapshot}
                    </td>
                    <td className="px-4 py-3 font-bold text-ink">
                      {formatCurrency(o.totalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10.5px] font-bold ${
                        o.status === 'PENDING' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20' :
                        o.status === 'DELIVERED' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' :
                        o.status === 'CANCELED' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20' :
                        'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                      }`}>
                        {orderStatusLabel(o.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openModal('admin_order_modal', { order: o })}
                        className="px-2.5 py-1 rounded bg-accent-soft text-accent font-bold hover:bg-accent hover:text-white text-[11.5px] transition cursor-pointer"
                      >
                        {t('Cập nhật')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </ResponsiveTable>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
