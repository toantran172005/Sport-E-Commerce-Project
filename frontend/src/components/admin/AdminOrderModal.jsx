import { useState, useEffect } from 'react';
import {
  X,
  Package,
  Truck,
  MapPin,
  Clock,
  FileText,
  User,
  Phone,
} from 'lucide-react';
import { useUI, useOrder } from '@/context';
import { formatCurrency } from '../../utils/formatters';
import { formatFullAddress } from '../../utils/address';
import LineNumberBadge from '../common/LineNumberBadge';
import { isAwaitingPayment } from '../../utils/orderPayment';
import { orderStatusLabel, paymentStatusLabel, paymentMethodLabel } from '../../utils/statusLabels';
import { t, locale } from '../../i18n/index.js';

const ALLOWED_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELED'],
  CONFIRMED: ['PROCESSING', 'CANCELED'],
  PROCESSING: ['SHIPPED', 'CANCELED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: ['RETURNED'],
  // Khách đã yêu cầu trả hàng: chấp nhận (đã trả hàng) hoặc từ chối (đơn quay về đã giao hàng, bắt buộc ghi lý do)
  RETURN_REQUESTED: ['RETURNED', 'DELIVERED'],
  CANCELED: [],
  CANCELLED: [],
  RETURNED: [],
};

const ALL_STATUS_MAP = Object.fromEntries(
  ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'RETURN_REQUESTED', 'RETURNED', 'CANCELED', 'CANCELLED']
    .map((k) => [k, orderStatusLabel(k)])
);

export default function AdminOrderModal() {
  const {
    activeModal,
    modalPayload,
    closeModal,
    showToast,
    showErrorModal,
  } = useUI();
  const {
    orders,
    adminOrders,
    updateOrderStatus,
  } = useOrder();

  const [selectedStatus, setSelectedStatus] = useState('PENDING');
  const [adminNote, setAdminNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const orderId = modalPayload?.orderId || modalPayload?.order?.id;
  const currentOrdersList = adminOrders && adminOrders.length > 0 ? adminOrders : orders;
  const order = currentOrdersList.find((o) => String(o.id) === String(orderId) || String(o.code) === String(orderId) || String(o.orderCode) === String(orderId)) || modalPayload?.order;

  const currentStatus = (order?.status || 'PENDING').toUpperCase();
  // Đơn VNPay chưa thanh toán: nhân viên/admin chỉ được hủy, KHÔNG được tiếp nhận / đi đơn cho tới khi khách trả tiền
  const awaitingPayment = isAwaitingPayment(order);
  // Khách đã bấm "Đã nhận hàng" thì đơn không thể trả hàng nữa (server cũng chặn)
  const receivedConfirmed = currentStatus === 'DELIVERED' && Boolean(order?.receivedConfirmedAt);
  const allowedNextStatuses = (ALLOWED_TRANSITIONS[currentStatus] || []).filter(
    (st) => !(awaitingPayment && st === 'CONFIRMED') && !(receivedConfirmed && st === 'RETURNED')
  );
  const isTerminal = allowedNextStatuses.length === 0;

  useEffect(() => {
    if (order?.status) {
      setSelectedStatus(order.status.toUpperCase());
      setAdminNote('');
    }
  }, [order?.id, order?.status]);

  if (activeModal !== 'admin_order_modal') return null;

  if (!order) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div className="bg-surface rounded-lg p-6 max-w-md w-full text-center border border-line text-ink">
          <p className="text-[14px] text-ink-muted">{t('Không tìm thấy thông tin đơn hàng này.')}</p>
          <button
            type="button"
            onClick={closeModal}
            className="mt-4 px-4 py-2 bg-accent hover:bg-accent-hover text-white rounded-md text-[13px] font-bold cursor-pointer"
          >
            {t('Đóng')}
          </button>
        </div>
      </div>
    );
  }

  const handleUpdateStatus = async () => {
    if (isTerminal || selectedStatus.toUpperCase() === currentStatus) {
      closeModal();
      return;
    }

    // Từ chối trả hàng: khách sẽ đọc lý do này nên không được để trống / tự điền
    if (currentStatus === 'RETURN_REQUESTED' && selectedStatus.toUpperCase() === 'DELIVERED' && !adminNote.trim()) {
      showToast(t('Vui lòng nhập lý do từ chối trả hàng vào ô ghi chú (khách hàng sẽ thấy lý do này)'), 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateOrderStatus(
        order.id,
        selectedStatus,
        adminNote || t('Chuyển đơn sang "{0}"', [orderStatusLabel(selectedStatus)]),
        selectedStatus === 'CANCELED' ? (adminNote || t('Hủy bởi Quản trị viên')) : ''
      );
      showToast(t('Đơn {0} đã chuyển từ "{1}" sang "{2}"', [order.code || order.orderCode, orderStatusLabel(currentStatus), orderStatusLabel(selectedStatus)]), 'success');
      closeModal();
    } catch (err) {
      console.error('Lỗi cập nhật trạng thái đơn hàng:', err);
      showErrorModal(err, { title: t('Cập Nhật Trạng Thái Thất Bại') });
    } finally {
      setIsSubmitting(false);
    }
  };

  let snapshotName = '';
  let snapshotPhone = '';
  let snapshotAddress = '';
  const rawSnapshot = order?.shippingAddressSnapshot || order?.recipientSnapshot || '';
  if (typeof rawSnapshot === 'string') {
    if (rawSnapshot.includes(' - ')) {
      const parts = rawSnapshot.split(' - ');
      if (parts.length >= 3) {
        snapshotName = parts[0]?.trim();
        snapshotPhone = parts[1]?.trim();
        snapshotAddress = parts.slice(2).join(' - ').trim();
      } else if (parts.length === 2) {
        snapshotName = parts[0]?.trim();
        snapshotAddress = parts[1]?.trim();
      }
    } else if (rawSnapshot.includes(' • ')) {
      const parts = rawSnapshot.split(' • ');
      if (parts.length >= 3) {
        snapshotName = parts[0]?.trim();
        snapshotPhone = parts[1]?.trim();
        snapshotAddress = parts.slice(2).join(' • ').trim();
      } else if (parts.length === 2) {
        snapshotName = parts[0]?.trim();
        snapshotAddress = parts[1]?.trim();
      }
    }
  }

  const receiverName =
    order.recipientName ||
    order.receiverName ||
    snapshotName ||
    order.customerName ||
    order.user?.fullName ||
    order.adminCustomerName ||
    order.userFullName ||
    t('Khách hàng');

  const receiverPhone =
    order.recipientPhone ||
    snapshotPhone ||
    order.customerPhone ||
    order.receiverPhone ||
    order.phoneNumber ||
    order.user?.phoneNumber ||
    order.user?.phone ||
    order.userAddress?.phone ||
    order.adminCustomerSub ||
    '—';

  const receiverAddress =
    order.recipientAddress ||
    order.shippingAddress ||
    snapshotAddress ||
    rawSnapshot ||
    order.recipientSnapshot ||
    (order.userAddress?.streetAddress
      ? formatFullAddress(order.userAddress)
      : order.address) ||
    t('Địa chỉ nhận hàng');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-surface rounded-lg w-full max-w-[720px] shadow-2xl border border-line overflow-hidden my-8 text-ink">
        {/* Header */}
        <div className="px-6 py-4 border-b border-line flex items-center justify-between bg-surface-2/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-accent-soft text-accent flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-ink">
                {t('Chi Tiết & Điều Phối Đơn Hàng')} {order.code || order.orderCode}
              </h2>
              <p className="text-[12px] text-ink-muted">
                {t('Ngày đặt:')} {order.createdAt}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="w-8 h-8 rounded-md bg-surface border border-line hover:bg-danger-soft text-ink-muted hover:text-danger flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5 max-h-[75dvh] overflow-y-auto">
          {/* Customer & Shipping Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-surface-2/40 border border-line space-y-2">
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase text-ink-muted">
                <User className="w-3.5 h-3.5 text-accent" />
                <span>{t('THÔNG TIN NGƯỜI NHẬN')}</span>
              </div>
              <p className="text-[13.5px] font-bold text-ink flex items-center gap-2">
                <span>{receiverName}</span>
                <span className="text-[12px] font-normal text-ink-muted flex items-center gap-1">
                  <Phone className="w-3 h-3" />
                  {receiverPhone}
                </span>
              </p>
              <p className="text-[12px] text-ink-muted flex items-start gap-1.5 leading-relaxed">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-ink-subtle mt-0.5" />
                <span>{receiverAddress}</span>
              </p>
            </div>

            <div className="p-4 rounded-lg bg-surface-2/40 border border-line space-y-2">
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase text-ink-muted">
                <Truck className="w-3.5 h-3.5 text-accent" />
                <span>{t('THANH TOÁN & GIAO HÀNG')}</span>
              </div>
              <div className="text-[12.5px] text-ink flex items-center justify-between">
                <span>{t('Phương thức:')}</span>
                <strong className="text-accent">
                  {paymentMethodLabel(order.paymentMethod === 'BANK_TRANSFER' || order.paymentMethod === 'VNPAY' ? 'VNPAY' : 'COD')}
                </strong>
              </div>
              <div className="text-[12.5px] text-ink flex items-center justify-between">
                <span>{t('Thanh toán:')}</span>
                {(() => {
                  const payStatus = order.payment?.status || order.paymentStatus || 'PENDING';
                  if ((order.paymentMethod === 'COD' || (!order.paymentMethod && order.payment?.method === 'COD')) && (currentStatus === 'DELIVERED' || currentStatus === 'COMPLETED')) {
                    return (
                      <span className="px-2 py-0.5 rounded text-[10.5px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        ✓ {paymentStatusLabel('PAID')}
                      </span>
                    );
                  }
                  if (payStatus === 'REFUND') {
                    return (
                      <span className="px-2 py-0.5 rounded text-[10.5px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                        🔄 {paymentStatusLabel('REFUND', order.payment?.refundedAt)}
                      </span>
                    );
                  }
                  if (payStatus === 'PAID') {
                    return (
                      <span className="px-2 py-0.5 rounded text-[10.5px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        ✓ {paymentStatusLabel('PAID')}
                      </span>
                    );
                  }
                  if (payStatus === 'CANCELLED') {
                    return (
                      <span className="px-2 py-0.5 rounded text-[10.5px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                        ✕ {paymentStatusLabel('CANCELLED')}
                      </span>
                    );
                  }
                  return (
                    <span className="px-2 py-0.5 rounded text-[10.5px] font-bold bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border border-yellow-500/20">
                      {t('⏳ Chờ thanh toán')}
                    </span>
                  );
                })()}
              </div>
              <div className="text-[12.5px] text-ink flex items-center justify-between">
                <span>{t('Vận chuyển:')}</span>
                <span className="font-bold text-ink">
                  {(() => {
                    const rawCode = (
                      order.shippingProviderCode ||
                      order.shippingProvider ||
                      order.shippingProviderShort ||
                      order.shipment?.provider?.code ||
                      ''
                    ).toUpperCase();
                    const isGHTK = rawCode.includes('GHTK') ||
                      order.shipment?.provider?.name?.toLowerCase().includes('tiết kiệm') ||
                      (order.shipment?.trackingNumber?.startsWith('GHTK') ?? false);
                    const providerName = order.shipment?.provider?.name || (isGHTK ? t('Giao Hàng Tiết Kiệm (GHTK)') : t('Giao Hàng Nhanh (GHN)'));
                    const tracking = order.trackingCode || order.trackingNumber || order.shipment?.trackingNumber;
                    return `${providerName} — ${tracking ? tracking : t('Chưa có mã')}`;
                  })()}
                </span>
              </div>
            </div>
          </div>

          {/* Items list with LineNumberBadge */}
          <div>
            <p className="text-[12px] font-extrabold uppercase text-ink mb-2 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-accent" />
              <span>{t('SẢN PHẨM TRONG ĐƠN (')}{order.items?.length || order.orderItems?.length || 0}):</span>
            </p>
            <div className="space-y-2 border border-line rounded-lg divide-y divide-line overflow-hidden">
              {(order.items || order.orderItems || []).map((item, idx) => {
                const itemImg = item.image || item.productImage || item.imageUrl;
                const itemName = item.adminName || item.productName || item.name;
                const itemVariant = item.adminVariant || item.variantName || item.variant;
                return (
                  <div key={idx} className="p-3 bg-surface flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <LineNumberBadge n={idx + 1} />
                      <div className="w-11 h-11 rounded-md bg-surface-2 border border-line overflow-hidden shrink-0 flex items-center justify-center">
                        {itemImg ? (
                          <img src={itemImg} alt={itemName} className="w-full h-full object-cover" />
                        ) : (
                          <Package className="w-5 h-5 text-ink-subtle" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-[13px] font-bold text-ink line-clamp-1">
                          {itemName}
                        </h4>
                        <p className="text-[11.5px] text-ink-muted">
                          {t('Phân loại:')} {itemVariant || t('Tiêu chuẩn')} {t('• SL: x')}{item.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="text-[13px] font-bold text-ink shrink-0">
                      {formatCurrency(item.subtotal || item.price * item.quantity)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Order Totals */}
          {(() => {
            const orderItemsList = order.items || order.orderItems || [];
            const computedItemsSubtotal = orderItemsList.reduce(
              (sum, item) => sum + (item.subtotal || (item.unitPrice || item.price || 0) * (item.quantity || 1)),
              0
            );
            const displaySubtotal = order.subTotal || order.subtotal || computedItemsSubtotal;
            const displayShippingFee = order.shippingFee ?? 30000;
            const displayDiscount = order.discountAmount || 0;
            const displayTotal = order.totalAmount || order.total || Math.max(0, displaySubtotal + displayShippingFee - displayDiscount);

            return (
              <div className="bg-surface-2/40 p-3.5 rounded-lg border border-line space-y-1.5 text-[12.5px]">
                <div className="flex justify-between text-ink-muted">
                  <span>{t('Tạm tính hàng hoá:')}</span>
                  <span>{formatCurrency(displaySubtotal)}</span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>{t('Phí vận chuyển:')}</span>
                  <span>{formatCurrency(displayShippingFee)}</span>
                </div>
                {displayDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                    <span>{t('Giảm giá khuyến mãi:')}</span>
                    <span>-{formatCurrency(displayDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[14px] font-bold text-ink pt-2 border-t border-line">
                  <span>{t('Tổng thanh toán:')}</span>
                  <span className="text-accent">{formatCurrency(displayTotal)}</span>
                </div>
              </div>
            );
          })()}

          {/* Status Update Form */}
          <div className="p-4 rounded-lg border-2 border-accent/20 bg-accent-soft space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[12.5px] font-bold text-ink flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-accent" />
                <span>{t('Cập Nhật Tiến Độ Đơn Hàng')}</span>
              </p>
              <span className="text-[11.5px] font-mono text-ink-muted">
                {t('Hiện tại:')} <strong className="text-accent">{orderStatusLabel(currentStatus)}</strong>
              </span>
            </div>

            {awaitingPayment && (
              <div className="p-3 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[12px] leading-relaxed">
                {t('⏳ Đơn đang')} <strong>{t('chờ khách thanh toán VNPay')}</strong> {t('nên chưa thể tiếp nhận hay đi đơn. Hệ thống tự ghi nhận khi khách thanh toán')}
                {order.paymentExpiresAt ? t(' trước hạn ') + new Date(order.paymentExpiresAt).toLocaleString(locale) : ''}{t('; quá hạn đơn tự bị hủy.')}
              </div>
            )}

            {receivedConfirmed && (
              <div className="p-3 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[12px] leading-relaxed">
                {t('✅ Khách đã xác nhận đã nhận hàng lúc')} {new Date(order.receivedConfirmedAt).toLocaleString(locale)}{t('. Đơn này không thể trả hàng.')}
              </div>
            )}

            {currentStatus === 'RETURN_REQUESTED' && (
              <div className="p-3 rounded-md bg-orange-500/10 text-orange-700 dark:text-orange-300 border border-orange-500/20 text-[12px] leading-relaxed">
                {t('🔁 Khách yêu cầu trả hàng. Lý do của khách:')} <strong>{order.returnReason || t('(không có)')}</strong>{t('. Chọn')} <strong>{orderStatusLabel('RETURNED')}</strong> {t('để chấp nhận (hàng được cộng lại vào kho và đơn chuyển sang chờ hoàn tiền) hoặc')} <strong>{t('từ chối')}</strong> {t('kèm lý do ở ô ghi chú.')}
              </div>
            )}

            {isTerminal ? (
              <div className="p-3 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[12px] leading-relaxed">
                {t('ℹ️ Đơn hàng đã ở trạng thái kết thúc (')}<strong>{ALL_STATUS_MAP[currentStatus] || currentStatus}</strong>{t('). Theo quy trình nghiệp vụ hệ thống, không thể chuyển tiếp trạng thái nào khác.')}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11.5px] font-bold text-ink-muted mb-1">
                      {t('Trạng thái chuyển tiếp hợp lệ:')}
                    </label>
                    <select
                      value={selectedStatus}
                      onChange={(e) => setSelectedStatus(e.target.value)}
                      className="w-full h-10 px-3 rounded-md bg-page border border-line text-[13px] font-bold text-ink focus:outline-none focus:border-accent"
                    >
                      <option value={currentStatus}>
                        {ALL_STATUS_MAP[currentStatus] || currentStatus} {t('(Hiện tại)')}
                      </option>
                      {allowedNextStatuses.map((st) => (
                        <option key={st} value={st}>
                          ➜ {currentStatus === 'RETURN_REQUESTED' && st === 'DELIVERED'
                            ? t('Từ chối trả hàng (đơn quay về "Đã giao hàng")')
                            : (ALL_STATUS_MAP[st] || st)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11.5px] font-bold text-ink-muted mb-1">
                      {currentStatus === 'RETURN_REQUESTED' && selectedStatus === 'DELIVERED'
                        ? t('Lý do từ chối trả hàng (khách hàng sẽ thấy):')
                        : t('Ghi chú cho đơn (lưu vào lịch sử đơn):')}
                    </label>
                    <input
                      type="text"
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder={t('Ví dụ: Đã giao cho nhân viên vận chuyển GHN...')}
                      className="w-full h-10 px-3 rounded-md bg-page border border-line text-[13px] text-ink focus:outline-none focus:border-accent"
                    />
                  </div>
                </div>

                {(selectedStatus === 'CANCELED' || selectedStatus === 'RETURNED') && (
                  <p className="text-[11.5px] text-amber-600 dark:text-amber-400 font-semibold bg-amber-500/10 p-2.5 rounded-md border border-amber-500/20">
                    {t('⚠️ Lưu ý: Nếu khách đã thanh toán, khi chuyển đơn sang')} <strong>{orderStatusLabel(selectedStatus)}</strong> {t('đơn sẽ vào danh sách chờ hoàn tiền cho khách. Đơn VNPay được hoàn tiền tự động, đơn thanh toán khi nhận hàng thì nhân viên chuyển khoản cho khách.')}
                  </p>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 border-t border-line bg-surface-2/40 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={closeModal}
            className="px-4 py-2 rounded-md bg-surface border border-line hover:bg-surface-2 text-[12.5px] font-bold text-ink-muted transition cursor-pointer"
          >
            {t('Đóng')}
          </button>
          <button
            type="button"
            disabled={isTerminal || selectedStatus === currentStatus || isSubmitting}
            onClick={handleUpdateStatus}
            className="px-5 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-white text-[12.5px] font-bold shadow-xs transition cursor-pointer"
          >
            {isSubmitting ? t('Đang cập nhật...') : t('Lưu Thay Đổi')}
          </button>
        </div>
      </div>
    </div>
  );
}
