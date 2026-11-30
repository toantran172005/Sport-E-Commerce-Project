import { useState, useMemo, useEffect } from 'react';
import {
  Ticket,
  Plus,
  Calendar,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Clock,
  Edit2,
  Trash2,
} from 'lucide-react';
import { useCatalog, useUI } from '@/context';
import AdminLayout from '../../layouts/AdminLayout';
import { Pagination } from '../../components/common';
import { formatCurrency, formatDate } from '../../utils/formatters';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import { t, locale } from '../../i18n/index.js';

const PAGE_SIZE = 10;

export default function AdminCouponsPage() {
  const { coupons = [], toggleCouponActive, deleteCoupon, catalogLoading } = useCatalog();
  const { openModal, showConfirmModal, showToast } = useUI();
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(0);

  const handleDeleteCoupon = (c) => {
    showConfirmModal({
      title: t('Xóa mã khuyến mãi'),
      message: t('Bạn có chắc chắn muốn xóa mã khuyến mãi "{0}"? Thao tác này không thể hoàn tác.', [c.code]),
      confirmText: t('Xóa vĩnh viễn'),
      confirmVariant: 'danger',
      onConfirm: async () => {
        try {
          await deleteCoupon(c.id || c.code);
        } catch (err) {
          showToast(err.message || t('Không thể xóa mã khuyến mãi'), 'error');
        }
      },
    });
  };

  const handleToggleCoupon = async (c) => {
    // Voucher đã hết hạn thì không được đổi trạng thái (tạm dừng / kích hoạt)
    const end = c.endDate ? new Date(c.endDate) : null;
    if (end && !isNaN(end.getTime()) && new Date() > end) {
      showToast(t('Mã khuyến mãi đã hết hạn, không thể thay đổi trạng thái'), 'error');
      return;
    }
    try {
      await toggleCouponActive(c.id || c.code);
    } catch (err) {
      showToast(err.message || t('Không thể cập nhật trạng thái mã khuyến mãi'), 'error');
    }
  };

  const filtered = useMemo(() => {
    return coupons.filter((c) => {
      if (filterType !== 'ALL' && c.discountType !== filterType) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const codeMatch = (c.code || '').toLowerCase().includes(q);
        const descMatch = (c.description || c.desc || '').toLowerCase().includes(q);
        return codeMatch || descMatch;
      }
      return true;
    });
  }, [coupons, filterType, search]);

  useEffect(() => {
    setCurrentPage(0);
  }, [search, filterType]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  const safePage = Math.min(currentPage, totalPages - 1);
  const paginatedCoupons = useMemo(() => {
    const start = safePage * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const totalUsed = useMemo(() => {
    return coupons.reduce((sum, c) => sum + (c.usedCount || 0), 0);
  }, [coupons]);

  const { activeCampaignsCount, upcomingCampaignsCount, expiredCampaignsCount } = useMemo(() => {
    const now = new Date();
    let active = 0;
    let upcoming = 0;
    let expired = 0;

    coupons.forEach((c) => {
      const isStatusActive = c.isActive !== false;
      const start = c.startDate ? new Date(c.startDate) : null;
      const end = c.endDate ? new Date(c.endDate) : null;

      if (!isStatusActive || (end && !isNaN(end.getTime()) && now > end)) {
        expired++;
      } else if (start && !isNaN(start.getTime()) && now < start) {
        upcoming++;
      } else {
        active++;
      }
    });

    return {
      activeCampaignsCount: active,
      upcomingCampaignsCount: upcoming,
      expiredCampaignsCount: expired,
    };
  }, [coupons]);

  return (
    <AdminLayout
      searchPlaceholder={t('Tìm kiếm mã khuyến mãi (SPORT50K, FREESHIP, YONEX20...)')}
      onSearchChange={setSearch}
    >
      <div className="space-y-6 text-ink">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[20px] font-extrabold text-ink flex items-center gap-2">
              <Ticket className="w-6 h-6 text-accent" />
              <span>{t('Quản Lý Mã Giảm Giá')}</span>
            </h1>
          </div>

          <button
            type="button"
            onClick={() => openModal('admin_coupon_modal')}
            className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold shadow-xs flex items-center gap-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('Tạo Mã Giảm Giá Mới')}</span>
          </button>
        </div>

        {/* Summary Strip (Active / Upcoming / Expired / Total Usages) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-surface rounded-xl border border-line p-4 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] font-extrabold uppercase text-ink-muted">
                {t('ĐANG DIỄN RA')}
              </p>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                {activeCampaignsCount} <span className="text-xs font-normal text-ink-muted">{t('mã')}</span>
              </p>
              <p className="text-[11px] text-ink-subtle mt-0.5">
                {t('Đủ điều kiện áp dụng')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-surface rounded-xl border border-line p-4 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] font-extrabold uppercase text-ink-muted">
                {t('SẮP DIỄN RA')}
              </p>
              <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
                {upcomingCampaignsCount} <span className="text-xs font-normal text-ink-muted">{t('mã')}</span>
              </p>
              <p className="text-[11px] text-ink-subtle mt-0.5">
                {t('Chưa đến ngày hiệu lực')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-surface rounded-xl border border-line p-4 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] font-extrabold uppercase text-ink-muted">
                {t('HẾT HẠN / TẠM DỪNG')}
              </p>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
                {expiredCampaignsCount} <span className="text-xs font-normal text-ink-muted">{t('mã')}</span>
              </p>
              <p className="text-[11px] text-ink-subtle mt-0.5">
                {t('Quá hạn hoặc đã ngắt')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-rose-500/10 text-rose-600 flex items-center justify-center">
              <XCircle className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-surface rounded-xl border border-line p-4 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] font-extrabold uppercase text-ink-muted">
                {t('TỔNG LƯỢT ĐÃ DÙNG')}
              </p>
              <p className="text-2xl font-black text-accent mt-1">
                {totalUsed.toLocaleString(locale)} <span className="text-xs font-normal text-ink-muted">{t('lượt')}</span>
              </p>
              <p className="text-[11px] text-ink-subtle mt-0.5">
                {t('Kích cầu chuyển đổi')}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Coupons List Table */}
        <div className="bg-surface rounded-xl border border-line p-6 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'ALL', label: t('Tất cả loại mã') },
                { id: 'FIXED_AMOUNT', label: t('Giảm cố định (₫)') },
                { id: 'PERCENTAGE', label: t('Giảm theo %') },
                { id: 'FREE_SHIPPING', label: t('Miễn phí ship') },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilterType(t.id)}
                  className={`px-3 py-1.5 rounded-md text-[12px] font-bold transition cursor-pointer ${
                    filterType === t.id
                      ? 'bg-accent text-white shadow-xs'
                      : 'bg-surface-2 text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <span className="text-[12.5px] text-ink-muted">
              {t('Tổng cộng')} <strong className="text-ink">{filtered.length}</strong> {t('mã khuyến mãi')}
            </span>
          </div>

          <div className="overflow-x-auto">
            <ResponsiveTable className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-surface-2 text-[11px] font-extrabold uppercase text-ink-muted border-b border-line">
                  <th className="py-3 px-3">{t('MÃ GIẢM GIÁ')}</th>
                  <th className="py-3 px-3">{t('LOẠI GIẢM')}</th>
                  <th className="py-3 px-3">{t('MỨC GIẢM')}</th>
                  <th className="py-3 px-3">{t('ĐƠN TỐI THIỂU')}</th>
                  <th className="py-3 px-3">{t('THỜI GIAN ÁP DỤNG')}</th>
                  <th className="py-3 px-3">{t('LƯỢT DÙNG')}</th>
                  <th className="py-3 px-3">{t('TRẠNG THÁI')}</th>
                  <th className="py-3 px-3 text-right">{t('THAO TÁC')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {catalogLoading && coupons.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-ink-muted">
                      <div className="inline-flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full border-2 border-accent border-t-transparent animate-spin" />
                        <span>{t('Đang tải danh sách mã khuyến mãi...')}</span>
                      </div>
                    </td>
                  </tr>
                ) : paginatedCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-ink-muted">
                      {t('Không tìm thấy mã khuyến mãi nào phù hợp.')}
                    </td>
                  </tr>
                ) : (
                  paginatedCoupons.map((coupon) => {
                  const isActive = coupon.isActive !== false;
                  const couponEnd = coupon.endDate ? new Date(coupon.endDate) : null;
                  const isExpired =
                    !!couponEnd && !isNaN(couponEnd.getTime()) && new Date() > couponEnd;
                  const discountDisplay =
                    coupon.discountType === 'PERCENTAGE'
                      ? `${coupon.discountValue || coupon.discount || 0}%`
                      : coupon.discountType === 'FREE_SHIPPING'
                      ? 'FreeShip'
                      : formatCurrency(coupon.discountValue || coupon.discount || 0);

                  return (
                    <tr
                      key={coupon.id || coupon.code}
                      className="hover:bg-surface-2/60 transition"
                    >
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded bg-accent-soft text-accent font-mono font-bold text-[12.5px] border border-accent/20">
                            {coupon.code}
                          </span>
                        </div>
                        <p className="text-[11px] text-ink-muted mt-1 max-w-[220px] line-clamp-1">
                          {coupon.description || coupon.desc}
                        </p>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="text-[12px] font-bold text-ink">
                          {coupon.discountType || 'FIXED_AMOUNT'}
                        </span>
                      </td>

                      <td className="py-3.5 px-3">
                        <span className="font-bold text-accent">
                          {discountDisplay}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 font-bold text-ink">
                        {formatCurrency(coupon.minOrderAmount || coupon.minOrder || 0)}
                      </td>

                      <td className="py-3.5 px-3 text-[11.5px] text-ink-muted">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                            <Calendar className="w-3 h-3 shrink-0" />
                            <span>{t('Từ:')} {formatDate(coupon.startDate) || '01/01/2026'}</span>
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-rose-600 dark:text-rose-400">
                            <Calendar className="w-3 h-3 shrink-0" />
                            <span>{t('Đến:')} {formatDate(coupon.endDate) || '31/12/2026'}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-bold text-ink">
                        {coupon.usedCount || 0}
                        {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ''} {t('lượt')}
                      </td>

                      <td className="py-3.5 px-3">
                        <button
                          type="button"
                          onClick={() => handleToggleCoupon(coupon)}
                          disabled={isExpired}
                          title={isExpired ? t('Mã đã hết hạn, không thể thay đổi trạng thái') : undefined}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1 transition ${
                            isExpired
                              ? 'bg-danger-soft text-danger border border-danger/20 cursor-not-allowed'
                              : isActive
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 cursor-pointer'
                                : 'bg-surface-2 text-ink-muted border border-line cursor-pointer'
                          }`}
                        >
                          {isExpired ? (
                            <>
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{t('Hết hạn')}</span>
                            </>
                          ) : isActive ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{t('Hoạt động')}</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{t('Đã tạm dừng')}</span>
                            </>
                          )}
                        </button>
                      </td>

                      <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              openModal('admin_coupon_modal', { coupon })
                            }
                            className="p-1.5 rounded-md hover:bg-surface-2 text-ink-muted hover:text-accent transition cursor-pointer border border-line"
                            title={t('Chỉnh sửa mã khuyến mãi')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCoupon(coupon)}
                            className="p-1.5 rounded-md hover:bg-danger-soft text-ink-muted hover:text-danger transition cursor-pointer border border-line"
                            title={t('Xóa mã khuyến mãi')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </ResponsiveTable>
          </div>

          {/* Thanh phân trang & Tóm tắt số lượng */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line text-[12.5px] text-ink-muted">
            <div>
              {t('Hiển thị')}{' '}
              <strong>
                {filtered.length === 0 ? 0 : safePage * PAGE_SIZE + 1}
              </strong>{' '}
              -{' '}
              <strong>
                {Math.min((safePage + 1) * PAGE_SIZE, filtered.length)}
              </strong>{' '}
              {t('trên tổng số')} <strong>{filtered.length}</strong> {t('mã khuyến mãi')}
            </div>
            <Pagination
              page={safePage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
