import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Star,
  CheckCircle2,
  XCircle,
  Clock,
  MessageSquare,
  Send,
  Package,
  Filter,
  ExternalLink,
  Pencil,
  RotateCcw,
  Check,
  Trash2,
  Loader2,
} from 'lucide-react';
import { useCatalog, useUI } from '@/context';
import AdminLayout from '../../layouts/AdminLayout';
import { reviewService } from '../../services/reviewService.js';
import { t, locale } from '../../i18n/index.js';

export default function AdminReviewsPage() {
  const {
    reviews: contextReviews = [],
    setReviews: setContextReviews,
    updateReviewStatus: contextUpdateReviewStatus,
    replyToReview: contextReplyToReview,
    removeReviewReply: contextRemoveReviewReply,
  } = useCatalog();
  const { openModal, showToast } = useUI();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [ratingFilter, setRatingFilter] = useState('ALL');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [editingReplyId, setEditingReplyId] = useState(null);
  const [busyAction, setBusyAction] = useState(null);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reviewService.getAllReviews();
      const list = Array.isArray(res) ? res : res?.content || res?.items || [];
      setReviews(list);
      setContextReviews?.(list);
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const counts = {
    ALL: reviews.length,
    PENDING: reviews.filter((r) => r.status === 'PENDING').length,
    APPROVED: reviews.filter((r) => r.status === 'APPROVED').length,
    REJECTED: reviews.filter((r) => r.status === 'REJECTED').length,
  };

  const filtered = reviews.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (ratingFilter !== 'ALL' && r.rating !== Number(ratingFilter)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const prodMatch = (r.productName || '').toLowerCase().includes(q);
      const custMatch = (r.customerName || r.userName || '').toLowerCase().includes(q);
      const commentMatch = (r.comment || '').toLowerCase().includes(q);
      return prodMatch || custMatch || commentMatch;
    }
    return true;
  });

  const handleUpdateStatus = async (id, status) => {
    if (busyAction?.id === id) return;
    setBusyAction({ id, type: status });
    try {
      await reviewService.updateReviewStatus(id, status);
      setReviews((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      );
      if (contextUpdateReviewStatus) {
        contextUpdateReviewStatus(id, status);
      }
    } catch (err) {
      showToast?.(err.message || t('Lỗi khi cập nhật trạng thái'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendReply = async (id) => {
    const text = replyDrafts[id];
    if (!text || !text.trim() || busyAction?.id === id) return;
    setBusyAction({ id, type: 'REPLY' });
    try {
      await reviewService.replyToReview(id, text.trim());
      setReviews((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                replyText: text.trim(),
                reply: { replyText: text.trim(), createdAt: new Date().toISOString() },
                status: 'APPROVED',
              }
            : r
        )
      );
      if (contextReplyToReview) {
        contextReplyToReview(id, text.trim());
      }
      setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
      setEditingReplyId(null);
    } catch (err) {
      showToast?.(err.message || t('Lỗi khi gửi phản hồi'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleStartEdit = (rev) => {
    const currentText = rev.replyText || rev.reply?.replyText || '';
    setReplyDrafts((prev) => ({ ...prev, [rev.id]: currentText }));
    setEditingReplyId(rev.id);
  };

  const handleCancelEdit = (id) => {
    setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
    setEditingReplyId(null);
  };

  const handleRetractReply = async (id) => {
    if (busyAction?.id === id) return;
    setBusyAction({ id, type: 'RETRACT' });
    try {
      await reviewService.removeReviewReply(id);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, replyText: null, reply: null, status: 'PENDING' }
            : r
        )
      );
      if (contextRemoveReviewReply) {
        contextRemoveReviewReply(id);
      }
      setEditingReplyId(null);
      setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
    } catch {
      setBusyAction(null);
      handleUpdateStatus(id, 'PENDING');
      return;
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteReview = async (id) => {
    if (busyAction?.id === id) return;
    if (!window.confirm(t('Bạn có chắc chắn muốn xóa vĩnh viễn đánh giá này?'))) return;
    setBusyAction({ id, type: 'DELETE' });
    try {
      await reviewService.deleteReview(id);
      setReviews((prev) => prev.filter((r) => r.id !== id));
      setContextReviews?.((prev) => prev.filter((r) => r.id !== id));
      showToast?.(t('Đã xóa đánh giá thành công'));
    } catch (err) {
      showToast?.(err.message || t('Lỗi khi xóa đánh giá'), 'error');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <AdminLayout
      searchPlaceholder={t('Tìm đánh giá theo tên sản phẩm, khách hàng, nội dung nhận xét...')}
      onSearchChange={setSearch}
    >
      <div className="space-y-6 text-ink">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[20px] font-extrabold text-ink flex items-center gap-2">
              <Star className="w-6 h-6 text-amber-500 fill-amber-500" />
              <span>{t('Quản Lý Đánh Giá & Phản Hồi Khách Hàng')}</span>
            </h1>
          </div>

          <button
            type="button"
            onClick={() => openModal('review_modal')}
            className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold shadow-xs flex items-center gap-2 transition cursor-pointer"
          >
            <Star className="w-4 h-4" />
            <span>{t('Thử Nghiệm Modal Đánh Giá')}</span>
          </button>
        </div>

        {/* Filter Bar with Status Badges */}
        <div className="bg-surface rounded-lg border border-line p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'ALL', label: t('Tất cả trạng thái'), count: counts.ALL },
              { id: 'PENDING', label: t('Chờ duyệt'), count: counts.PENDING },
              { id: 'APPROVED', label: t('Đã duyệt'), count: counts.APPROVED },
              { id: 'REJECTED', label: t('Đã ẩn'), count: counts.REJECTED },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-3 py-1.5 rounded-md text-[12px] font-bold transition cursor-pointer flex items-center gap-2 ${
                  statusFilter === st.id
                    ? 'bg-accent text-white shadow-xs'
                    : 'bg-surface-2 text-ink-muted hover:text-ink'
                }`}
              >
                <span>{st.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10.5px] font-extrabold ${
                    statusFilter === st.id
                      ? 'bg-white/20 text-white'
                      : st.id === 'PENDING' && st.count > 0
                        ? 'bg-amber-500 text-white'
                        : 'bg-page text-ink-muted'
                  }`}
                >
                  {st.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-ink-muted" />
            <span className="text-[12px] font-bold text-ink-muted">{t('Lọc theo số sao:')}</span>
            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              className="h-8 px-2.5 rounded-md bg-page border border-line text-[12px] font-bold text-ink focus:outline-none focus:border-accent"
            >
              <option value="ALL">{t('Tất cả')}</option>
              <option value="5">{t('5 Sao (Tuyệt vời)')}</option>
              <option value="4">{t('4 Sao (Hài lòng)')}</option>
              <option value="3">{t('3 Sao (Bình thường)')}</option>
              <option value="2">{t('2 Sao (Chưa hài lòng)')}</option>
              <option value="1">{t('1 Sao (Kém)')}</option>
            </select>
          </div>
        </div>

        {/* Reviews List */}
        <div className="space-y-4">
          {loading ? (
            <div className="bg-surface rounded-lg border border-line p-12 text-center text-ink-muted shadow-xs">
              <div className="inline-flex items-center gap-2">
                <div className="w-5 h-5 rounded-full border-2 border-accent border-t-transparent animate-spin" />
                <span>{t('Đang tải danh sách đánh giá...')}</span>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-surface rounded-lg border border-line p-10 text-center text-ink-muted shadow-xs">
              {t('Không có đánh giá nào khớp với bộ lọc hiện tại.')}
            </div>
          ) : (
            filtered.map((rev) => {
              const productImg = rev.productImage || rev.image;
              const customerName = rev.customerName || rev.userName || t('Khách hàng');
              const hasReply = Boolean(rev.replyText || rev.reply?.replyText);
              const isEditing = editingReplyId === rev.id;

              return (
                <div
                  key={rev.id}
                  className="bg-surface rounded-lg border border-line p-5 space-y-4 shadow-xs transition hover:border-accent/40"
                >
                  {/* Top Bar: Customer & Product & Status */}
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-line">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-md bg-surface-2 border border-line overflow-hidden shrink-0 flex items-center justify-center">
                        {productImg ? (
                          <img
                            src={productImg}
                            alt={rev.productName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-6 h-6 text-ink-subtle" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[14px] font-bold text-ink">
                            {rev.productName || t('Sản phẩm thể thao')}
                          </h3>
                          {rev.productId && (
                            <Link
                              to={`/products/${rev.productId}`}
                              className="text-[11.5px] font-bold text-accent hover:underline flex items-center gap-0.5"
                              title={t('Xem chi tiết sản phẩm')}
                            >
                              <span>{t('(Xem sản phẩm)')}</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          )}
                          {rev.orderCode && (
                            <span className="text-[11.5px] font-mono font-bold text-accent">
                              ({rev.orderCode})
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] text-ink-muted mt-0.5">
                          {t('Phân loại:')} <span className="font-semibold text-ink">{rev.variant || t('Tiêu chuẩn')}</span> {t('• Khách hàng:')}{' '}
                          <strong className="text-ink">{customerName}</strong>
                          {rev.customerEmail && ` (${rev.customerEmail})`} • {rev.createdAt?.slice(0, 10)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {rev.status === 'APPROVED' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{t('Đã duyệt')}</span>
                        </span>
                      )}
                      {rev.status === 'PENDING' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-[11px] font-bold flex items-center gap-1 animate-pulse">
                          <Clock className="w-3 h-3" />
                          <span>{t('Chờ duyệt')}</span>
                        </span>
                      )}
                      {rev.status === 'REJECTED' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[11px] font-bold flex items-center gap-1">
                          <XCircle className="w-3 h-3" />
                          <span>{t('Đã ẩn')}</span>
                        </span>
                      )}

                      {/* Quick Action Buttons */}
                      {rev.status !== 'APPROVED' && (
                        <button
                          type="button"
                          disabled={busyAction?.id === rev.id}
                          onClick={() => handleUpdateStatus(rev.id, 'APPROVED')}
                          className="px-3 py-1 rounded-md bg-accent hover:bg-accent-hover text-white text-[11.5px] font-bold transition cursor-pointer flex items-center gap-1 shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
                          title={t('Phê duyệt đánh giá ngay lập tức')}
                        >
                          {busyAction?.id === rev.id && busyAction?.type === 'APPROVED' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {busyAction?.id === rev.id && busyAction?.type === 'APPROVED'
                              ? t('Đang duyệt...')
                              : t('Duyệt')}
                          </span>
                        </button>
                      )}
                      {rev.status !== 'REJECTED' && (
                        <button
                          type="button"
                          disabled={busyAction?.id === rev.id}
                          onClick={() => handleUpdateStatus(rev.id, 'REJECTED')}
                          className="px-3 py-1 rounded-md bg-surface-2 hover:bg-danger-soft text-ink-muted hover:text-danger border border-line text-[11.5px] font-bold transition cursor-pointer flex items-center gap-1 disabled:opacity-60 disabled:cursor-not-allowed"
                          title={t('Ẩn đánh giá này khỏi cửa hàng')}
                        >
                          {busyAction?.id === rev.id && busyAction?.type === 'REJECTED' && (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          )}
                          <span>{t('Ẩn')}</span>
                        </button>
                      )}
                      {rev.status === 'REJECTED' && (
                        <button
                          type="button"
                          disabled={busyAction?.id === rev.id}
                          onClick={() => handleUpdateStatus(rev.id, 'PENDING')}
                          className="px-3 py-1 rounded-md bg-surface-2 hover:bg-surface-3 text-ink border border-line text-[11.5px] font-bold transition cursor-pointer flex items-center gap-1 disabled:opacity-60 disabled:cursor-not-allowed"
                          title={t('Chuyển về trạng thái chờ duyệt')}
                        >
                          {busyAction?.id === rev.id && busyAction?.type === 'PENDING' && (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          )}
                          <span>{t('Khôi phục')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyAction?.id === rev.id}
                        onClick={() => handleDeleteReview(rev.id)}
                        className="p-1 rounded-md bg-surface-2 hover:bg-danger-soft text-ink-muted hover:text-danger border border-line transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                        title={t('Xóa đánh giá này')}
                      >
                        {busyAction?.id === rev.id && busyAction?.type === 'DELETE' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Rating & Comment Content */}
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= rev.rating
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-line'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[12px] font-bold text-ink">
                        {rev.rating}{t('/5 Sao')}
                      </span>
                    </div>
                    <p className="text-[13px] text-ink leading-relaxed font-normal bg-page/40 p-3 rounded-md border border-line/60">
                      “{rev.comment}”
                    </p>

                    {rev.images && rev.images.length > 0 && (
                      <div className="flex items-center gap-2 mt-3">
                        {rev.images.map((img, i) => {
                          const isImg =
                            typeof img === 'string' &&
                            (img.startsWith('http') || img.startsWith('data:image'));
                          return (
                            <div
                              key={i}
                              className="w-16 h-16 rounded-md bg-surface-2 border border-line overflow-hidden flex items-center justify-center p-0.5"
                            >
                              {isImg ? (
                                <img
                                  src={img}
                                  alt={`Review ${i}`}
                                  className="w-full h-full object-cover rounded-sm"
                                />
                              ) : (
                                <Package className="w-5 h-5 text-ink-subtle" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Admin Reply Section (review_replies) */}
                  {hasReply && !isEditing ? (
                    <div className="p-3.5 rounded-md bg-accent-soft border border-accent/20 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11.5px] font-bold text-accent flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{t('Phản hồi từ Ban Quản Trị Cửa Hàng:')}</span>
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(rev)}
                            className="text-[11px] font-bold text-accent hover:underline flex items-center gap-1 cursor-pointer"
                            title={t('Sửa nội dung phản hồi')}
                          >
                            <Pencil className="w-3 h-3" />
                            <span>{t('Sửa')}</span>
                          </button>
                          <span className="text-ink-subtle text-[11px]">•</span>
                          <button
                            type="button"
                            disabled={busyAction?.id === rev.id}
                            onClick={() => handleRetractReply(rev.id)}
                            className="text-[11px] font-bold text-rose-500 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            title={t('Thu hồi phản hồi và chuyển đánh giá về trạng thái chờ duyệt')}
                          >
                            {busyAction?.id === rev.id && busyAction?.type === 'RETRACT' ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RotateCcw className="w-3 h-3" />
                            )}
                            <span>{t('Thu hồi')}</span>
                          </button>
                        </div>
                      </div>
                      <p className="text-[12.5px] text-ink leading-relaxed">
                        {rev.replyText || rev.reply?.replyText}
                      </p>
                      {rev.reply?.createdAt && (
                        <p className="text-[10.5px] text-ink-muted">
                          {t('Thời gian:')} {new Date(rev.reply.createdAt).toLocaleString(locale)}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={replyDrafts[rev.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSendReply(rev.id);
                            }
                          }}
                          placeholder={t('Nhập nội dung phản hồi của cửa hàng (nhấn Enter hoặc bấm nút để gửi và duyệt đánh giá)...')}
                          className="flex-1 h-9 px-3 rounded-md bg-page border border-line text-[12.5px] text-ink focus:border-accent focus:outline-none placeholder:text-ink-muted"
                        />
                        <button
                          type="button"
                          disabled={busyAction?.id === rev.id}
                          onClick={() => handleSendReply(rev.id)}
                          className="px-3.5 h-9 rounded-md bg-accent hover:bg-accent-hover text-white text-[12px] font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {busyAction?.id === rev.id && busyAction?.type === 'REPLY' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {busyAction?.id === rev.id && busyAction?.type === 'REPLY'
                              ? t('Đang gửi...')
                              : isEditing
                                ? t('Cập Nhật')
                                : t('Gửi Phản Hồi')}
                          </span>
                        </button>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => handleCancelEdit(rev.id)}
                            className="px-3 h-9 rounded-md bg-surface-2 hover:bg-surface-3 text-ink-muted hover:text-ink text-[12px] font-bold border border-line transition cursor-pointer shrink-0"
                          >
                            {t('Hủy')}
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-ink-muted italic">
                        {t('💡 Mẹo: Khi bạn gửi phản hồi, đánh giá sẽ tự động chuyển sang')}{' '}
                        <strong className="text-emerald-600 dark:text-emerald-400 not-italic">{t('Đã duyệt')}</strong> {t('và hiện cho mọi người xem.')}
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
