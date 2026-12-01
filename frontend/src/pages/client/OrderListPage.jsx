import { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  RotateCcw,
  Eye,
} from 'lucide-react';
import EmptyState from '../../components/common/EmptyState.jsx';
import { useOrder, useCart, useUI } from '@/context';
import { formatCurrency } from '../../utils/formatters.js';
import { paymentService } from '../../services/paymentService.js';
import { isAwaitingPayment } from '../../utils/orderPayment.js';
import { describeReorderResult } from '../../utils/reorder.js';
import { t } from '../../i18n/index.js';

const STATUS_TABS = [
  { key: 'ALL', label: t('Tất cả') },
  { key: 'PENDING', label: t('Chờ xác nhận') },
  { key: 'CONFIRMED', label: t('Đã xác nhận') },
  { key: 'PROCESSING', label: t('Đang đóng gói') },
  { key: 'SHIPPED', label: t('Đang giao hàng') },
  { key: 'DELIVERED', label: t('Đã giao hàng') },
  { key: 'RETURN', label: t('Trả hàng') },
  { key: 'CANCELED', label: t('Đã hủy') },
];

function matchesTab(order, tabKey) {
  const status = String(order?.status || '').toUpperCase();
  switch (tabKey) {
    case 'ALL':
      return true;
    case 'CANCELED':
      return status === 'CANCELED' || status === 'CANCELLED';
    case 'SHIPPED':
      return status === 'SHIPPED' || status === 'SHIPPING';
    case 'DELIVERED':
      return status === 'DELIVERED' || status === 'COMPLETED';
    case 'RETURN':
      return status === 'RETURN_REQUESTED' || status === 'RETURNED';
    default:
      return status === tabKey;
  }
}

export default function OrderListPage() {
  const { orders, fetchOrders } = useOrder();
  const { reorderOrder } = useCart();
  const { openModal, showToast, showErrorModal } = useUI();
  const [activeTab, setActiveTab] = useState('ALL');
  const [payingOrderId, setPayingOrderId] = useState(null);
  const payingLockRef = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchOrders?.();
  }, [fetchOrders]);

  useEffect(() => {
    const onReviewCreated = () => {
      fetchOrders?.(true, true);
    };
    window.addEventListener('review:created', onReviewCreated);
    return () => window.removeEventListener('review:created', onReviewCreated);
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => matchesTab(o, activeTab));
  }, [orders, activeTab]);

  const renderStatusBadge = (status, awaitingPayment = false) => {
    switch (status) {
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-warning-soft text-warning text-[11px] font-bold">
            <Clock className="w-3.5 h-3.5" />
            <span>{awaitingPayment ? t('Chờ thanh toán') : t('Chờ xác nhận')}</span>
          </span>
        );
      case 'CONFIRMED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-accent-soft text-accent text-[11px] font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t('Đã xác nhận')}</span>
          </span>
        );
      case 'PROCESSING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-purple-50 text-purple-700 text-[11px] font-bold">
            <Package className="w-3.5 h-3.5" />
            <span>{t('Đang đóng gói')}</span>
          </span>
        );
      case 'SHIPPED':
      case 'SHIPPING':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 text-[11px] font-bold">
            <Truck className="w-3.5 h-3.5" />
            <span>{t('Đang giao hàng')}</span>
          </span>
        );
      case 'DELIVERED':
      case 'COMPLETED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-success-soft text-success text-[11px] font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{t('Đã giao hàng')}</span>
          </span>
        );
      case 'CANCELED':
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-danger-soft text-danger text-[11px] font-bold">
            <XCircle className="w-3.5 h-3.5" />
            <span>{t('Đã hủy')}</span>
          </span>
        );
      case 'RETURN_REQUESTED':
      case 'RETURNED':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 text-[11px] font-bold">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{status === 'RETURNED' ? t('Đã trả hàng') : t('Đã gửi yêu cầu trả hàng')}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-2 text-ink-muted text-[11px] font-bold">
            <span>{t('Đang cập nhật')}</span>
          </span>
        );
    }
  };

  const handleContinuePayment = async (order) => {
    if (payingLockRef.current) return;
    payingLockRef.current = true;
    setPayingOrderId(order.id);
    try {
      const url = await paymentService.getVnpayPaymentUrl(order.id);
      window.location.assign(url);
    } catch (err) {
      showErrorModal(err, { title: t('Không Thể Chuyển Tới VNPay') });
      payingLockRef.current = false;
      setPayingOrderId(null);
    }
  };

  const canReorder = (order) =>
    ['DELIVERED', 'COMPLETED', 'CANCELED', 'CANCELLED'].includes(String(order?.status || '').toUpperCase());

  const [reorderingId, setReorderingId] = useState(null);

  const handleReorder = async (order) => {
    if (!canReorder(order) || reorderingId !== null) return;
    setReorderingId(order.id);
    try {
      const res = await reorderOrder(order.id);
      const { type, message } = describeReorderResult(res);
      showToast(message, type);
      if ((res?.addedItems || []).length > 0) {
        navigate('/cart');
      }
    } catch (err) {
      showToast(err?.message || t('Không thể mua lại đơn hàng này'), 'error');
    } finally {
      setReorderingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Heading */}
      <div className="flex items-center justify-between pb-1">
        <div>
          <h2 className="text-[17px] font-bold text-ink">{t('Đơn Hàng Của Tôi')}</h2>
          <p className="text-[12.5px] text-ink-muted">
            {t('Theo dõi trạng thái và lịch sử tất cả các đơn mua của bạn')}
          </p>
        </div>
        <span className="text-[12.5px] font-bold text-ink-subtle">
          {orders.length} {t('đơn hàng')}
        </span>
      </div>

      {/* Tabs Filter Bar */}
      <div className="bg-surface rounded-lg border border-line p-1.5 flex items-center gap-1 overflow-x-auto scrollbar-none shadow-2xs">
        {STATUS_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const count = orders.filter((o) => matchesTab(o, tab.key)).length;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 rounded-md text-[12.5px] font-bold shrink-0 flex items-center gap-1.5 transition ${
                isActive
                  ? 'bg-accent text-white shadow-2xs'
                  : 'text-ink-muted hover:text-ink hover:bg-surface-2'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10.5px] px-1.5 py-0.2 rounded-full ${
                  isActive ? 'bg-white/25 text-white' : 'bg-surface-2 text-ink-muted'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Orders List */}
      {filteredOrders.length > 0 ? (
        <div className="space-y-3.5">
          {filteredOrders.map((order) => {
            const rawItems = order.items || order.orderItems || [];
            const firstItem = rawItems[0] || {};
            const totalItemsCount = rawItems.reduce((sum, it) => sum + (it.quantity || 1), 0) || 1;

            return (
              <div
                key={order.id}
                className="bg-surface rounded-lg border border-line overflow-hidden shadow-2xs transition hover:border-accent/40"
              >
                {/* Order Card Header */}
                <div className="px-5 py-3 border-b border-line flex flex-wrap items-center justify-between gap-3 bg-page/50">
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-extrabold text-[13.5px] text-accent">
                      {order.code || order.orderCode || `#ORD-${order.id}`}
                    </span>
                    <span className="text-[12px] text-ink-subtle">
                      {order.createdAt}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {renderStatusBadge(order.status, isAwaitingPayment(order))}
                  </div>
                </div>

                {/* Order Item Preview */}
                <div className="p-5">
                  <div className="flex items-start gap-3.5">
                    <div className="w-16 h-16 rounded-md bg-surface-2 border border-line overflow-hidden shrink-0 flex items-center justify-center">
                      {firstItem.image || firstItem.productImage || firstItem.imageUrl ? (
                        <img
                          src={firstItem.image || firstItem.productImage || firstItem.imageUrl}
                          alt={firstItem.name || firstItem.productName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package className="w-6 h-6 text-ink-subtle" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="text-[14px] font-bold text-ink line-clamp-1">
                        {firstItem.name || firstItem.productName || firstItem.productNameSnapshot || t('Sản phẩm thể thao')}
                      </h4>
                      <p className="text-[12px] text-ink-muted mt-0.5">
                        {t('Phân loại:')} {firstItem.variant || firstItem.variantName || firstItem.variantSnapshot || t('Tiêu chuẩn')} {t('· Số lượng: x')}{firstItem.quantity || 1}
                      </p>
                      {rawItems.length > 1 && (
                        <p className="text-[11.5px] text-ink-subtle mt-1">
                          {t('và')} {rawItems.length - 1} {t('sản phẩm khác trong kiện hàng...')}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[14px] font-extrabold text-accent">
                        {formatCurrency(firstItem.price || firstItem.unitPrice || 0)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Order Card Footer */}
                <div className="px-5 py-3 border-t border-line bg-page/30 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-[12.5px] text-ink-muted">
                    <span>{t('Tổng số lượng:')} </span>
                    <strong className="text-ink">{totalItemsCount} {t('món')}</strong>
                    <span className="mx-2">·</span>
                    <span>{t('Thành tiền:')} </span>
                    <strong className="text-[15px] text-accent font-extrabold">
                      {formatCurrency(order.total || order.totalAmount || 0)}
                    </strong>
                  </div>

                  <div className="flex items-center gap-2">
                    {(order.status === 'PENDING' || order.status === 'CONFIRMED') && (
                      <button
                        type="button"
                        onClick={() => openModal('cancel_order_modal', { orderId: order.id, orderCode: order.orderCode || order.code })}
                        className="px-3 py-1.5 rounded-md border border-line text-danger hover:bg-danger-soft text-[12px] font-bold transition"
                      >
                        {t('Hủy đơn')}
                      </button>
                    )}

                    {(() => {
                      const unreviewedItem = rawItems.find((it) => !it.reviewed);
                      if ((order.status === 'DELIVERED' || order.status === 'COMPLETED') && unreviewedItem) {
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              openModal('review_modal', {
                                productId: unreviewedItem.productId,
                                productName:
                                  unreviewedItem.name ||
                                  unreviewedItem.productName ||
                                  unreviewedItem.productNameSnapshot,
                                orderItemId: unreviewedItem.id,
                                orderId: order.id,
                              })
                            }
                            className="px-3 py-1.5 rounded-md border border-line text-amber-600 hover:bg-amber-50 text-[12px] font-bold transition cursor-pointer"
                          >
                            {t('Đánh giá')}
                          </button>
                        );
                      }
                      return null;
                    })()}

                    {isAwaitingPayment(order) ? (
                      <button
                        type="button"
                        onClick={() => handleContinuePayment(order)}
                        disabled={payingOrderId !== null}
                        className="px-3 py-1.5 rounded-md bg-surface border border-accent text-accent text-[12px] font-bold hover:bg-accent-soft transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {payingOrderId === order.id ? t('Đang chuyển tới VNPay...') : t('Tiếp tục thanh toán')}
                      </button>
                    ) : canReorder(order) ? (
                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        disabled={reorderingId !== null}
                        className="px-3 py-1.5 rounded-md bg-surface border border-line text-ink text-[12px] font-bold hover:bg-surface-2 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {reorderingId === order.id ? t('Đang thêm...') : t('Mua lại')}
                      </button>
                    ) : null}

                    <Link
                      to={`/account/orders/${order.id}`}
                      className="px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent-hover text-white text-[12px] font-bold flex items-center gap-1 shadow-2xs transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('Xem chi tiết')}</span>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-surface rounded-lg border border-line p-8 shadow-2xs">
          <EmptyState
            title={t('Không có đơn hàng nào')}
            description={t('Bạn chưa có đơn hàng nào ở trạng thái này.')}
            actionText={t('Khám phá sản phẩm ngay')}
            actionLink="/products"
          />
        </div>
      )}
    </div>
  );
}
