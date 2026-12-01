import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Package, Truck, MapPin, Copy, ArrowLeft } from "lucide-react";
import { useOrder, useCart, useUI } from '@/context';
import { orderService } from "../../services/orderService.js";
import { formatCurrency, formatDateTime } from "../../utils/formatters.js";
import { OrderStatusBadge, OrderTrackingTimeline, RefundInfoCard } from "../../components/order";
import LineNumberBadge from "../../components/common/LineNumberBadge.jsx";
import { paymentService } from "../../services/paymentService.js";
import { isAwaitingPayment } from "../../utils/orderPayment.js";
import { formatFullAddress } from "../../utils/address.js";
import { describeReorderResult } from "../../utils/reorder.js";
import { t } from '../../i18n/index.js';

export default function OrderDetailPage() {
  const { id } = useParams();
  const { orders } = useOrder();
  const { reorderOrder } = useCart();
  const { openModal, showToast, showErrorModal, showConfirmModal } = useUI();
  const navigate = useNavigate();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPaying, setIsPaying] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnReason, setReturnReason] = useState("");
  const [isReturning, setIsReturning] = useState(false);
  const [isConfirmingReceived, setIsConfirmingReceived] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const normalizeItems = (rawItems) => {
    if (!Array.isArray(rawItems)) return [];
    return rawItems.map((it, idx) => ({
      id: it.id || it.variantId || idx,
      variantId: it.variantId ?? null,
      productId: it.productId ?? null,
      name: it.productNameSnapshot || it.productName || it.name || t('Sản phẩm thể thao'),
      productName: it.productNameSnapshot || it.productName || it.name || t('Sản phẩm thể thao'),
      variant: it.variantSnapshot || it.variant || it.variantName || t('Tiêu chuẩn'),
      price: it.unitPrice || it.price || 0,
      quantity: it.quantity || 1,
      image: it.imageUrl || it.image || it.productImage || null,
      reviewed: Boolean(it.reviewed),
    }));
  };

  useEffect(() => {
    const onReviewCreated = (e) => {
      const { orderItemId, productId } = e?.detail || {};
      setOrder((prev) => {
        if (!prev || !Array.isArray(prev.items)) return prev;
        let updatedOne = false;
        const nextItems = prev.items.map((it) => {
          if (orderItemId && String(it.id) === String(orderItemId)) {
            updatedOne = true;
            return { ...it, reviewed: true };
          }
          if (!orderItemId && !updatedOne && !it.reviewed && String(it.productId) === String(productId)) {
            updatedOne = true;
            return { ...it, reviewed: true };
          }
          return it;
        });
        return { ...prev, items: nextItems };
      });
    };
    window.addEventListener('review:created', onReviewCreated);
    return () => window.removeEventListener('review:created', onReviewCreated);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const localOrder = (orders || []).find(
      (o) => String(o.id) === String(id) || o.orderCode === id || o.code === id
    );

    orderService
      .getOrderById(id)
      .then((res) => {
        if (!isMounted) return;
        const backendData = res?.data || res;

        let parsedReceiver = {};
        if (backendData?.recipientSnapshot) {
          const parts = backendData.recipientSnapshot.split(" - ");
          if (parts.length >= 3) {
            parsedReceiver = {
              receiverName: parts[0]?.trim(),
              receiverPhone: parts[1]?.trim(),
              shippingAddress: parts.slice(2).join(" - ").trim(),
            };
          } else {
            parsedReceiver = {
              shippingAddress: backendData.recipientSnapshot,
            };
          }
        }

        const rawItems =
          (localOrder?.items && localOrder.items.length > 0)
            ? localOrder.items
            : (localOrder?.orderItems || backendData?.orderItems || backendData?.items || []);

        const merged = {
          ...localOrder,
          ...backendData,
          id: backendData?.id || localOrder?.id || id,
          code:
            backendData?.orderCode ||
            backendData?.code ||
            localOrder?.code ||
            localOrder?.orderCode ||
            `#ORD-${id}`,
          orderCode:
            backendData?.orderCode ||
            localOrder?.orderCode ||
            localOrder?.code ||
            `#ORD-${id}`,
          status: backendData?.status || localOrder?.status || "CONFIRMED",
          subtotal:
            backendData?.subTotal ??
            localOrder?.subTotal ??
            localOrder?.subtotal ??
            0,
          subTotal:
            backendData?.subTotal ??
            localOrder?.subTotal ??
            localOrder?.subtotal ??
            0,
          shippingFee:
            backendData?.shippingFee ??
            localOrder?.shippingFee ??
            30000,
          discountAmount:
            backendData?.discountAmount ??
            localOrder?.discountAmount ??
            0,
          total:
            backendData?.totalAmount ??
            backendData?.total ??
            localOrder?.totalAmount ??
            localOrder?.total ??
            0,
          totalAmount:
            backendData?.totalAmount ??
            localOrder?.totalAmount ??
            localOrder?.total ??
            0,
          receivedConfirmedAt: backendData?.receivedConfirmedAt ?? localOrder?.receivedConfirmedAt ?? null,
          createdAtRaw: backendData?.placedAt || backendData?.createdAt || null,
          createdAt: backendData?.placedAt
            ? formatDateTime(backendData.placedAt)
            : localOrder?.createdAt
            ? (localOrder.createdAt.includes('T') ? formatDateTime(localOrder.createdAt) : localOrder.createdAt)
            : formatDateTime(new Date().toISOString()),
          receiverName:
            parsedReceiver.receiverName ||
            localOrder?.receiverName ||
            localOrder?.userAddress?.receiverName ||
            t('Khách hàng'),
          receiverPhone:
            parsedReceiver.receiverPhone ||
            localOrder?.receiverPhone ||
            localOrder?.userAddress?.phone ||
            "0901234567",
          shippingAddress:
            parsedReceiver.shippingAddress ||
            localOrder?.shippingAddress ||
            localOrder?.address ||
            (localOrder?.userAddress
              ? formatFullAddress(localOrder.userAddress)
              : t('Địa chỉ giao hàng')),
          items: normalizeItems(rawItems),
        };

        setOrder(merged);
        setLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        if (localOrder) {
          const rawItems = localOrder.items || localOrder.orderItems || [];
          setOrder({
            ...localOrder,
            code: localOrder.code || localOrder.orderCode || `#ORD-${id}`,
            items: normalizeItems(rawItems),
          });
          setLoading(false);
        } else {
          setLoading(false);
          showErrorModal(err, { title: t('Không Thể Tải Chi Tiết Đơn Hàng') });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [id, orders, showErrorModal]);

  useEffect(() => {
    if (order && orders) {
      const liveOrder = orders.find(
        (o) => String(o.id) === String(id) || o.orderCode === id || o.code === id
      );
      if (liveOrder && liveOrder.status && liveOrder.status !== order.status) {
        setOrder((prev) => ({ ...prev, status: liveOrder.status }));
      }
    }
  }, [orders, id, order]);

  const trackingCode = order?.shippingCode || order?.trackingNumber || order?.shipment?.trackingNumber || "";
  const hasRealTracking = Boolean(trackingCode) && !String(trackingCode).startsWith("PENDING_");

  const handleCopy = (text, label) => {
    navigator.clipboard?.writeText(text);
    showToast(t('Đã sao chép {0}: {1}', [label, text]), 'success');
  };

  const handleContinuePayment = async () => {
    if (isPaying) return;
    setIsPaying(true);
    try {
      const url = await paymentService.getVnpayPaymentUrl(order.id);
      window.location.assign(url);
    } catch (err) {
      showErrorModal(err, { title: t('Không Thể Chuyển Tới VNPay') });
      setIsPaying(false);
    }
  };

  const canReorder = ["DELIVERED", "COMPLETED", "CANCELED", "CANCELLED"].includes(String(order?.status || "").toUpperCase());

  const handleReorder = async () => {
    if (!canReorder || isReordering || !order?.id) return;
    setIsReordering(true);
    try {
      const res = await reorderOrder(order.id);
      const { type, message } = describeReorderResult(res);
      showToast(message, type);
      if ((res?.addedItems || []).length > 0) {
        navigate("/cart");
      }
    } catch (err) {
      showToast(err?.message || t('Không thể mua lại đơn hàng này'), "error");
    } finally {
      setIsReordering(false);
    }
  };

  const RETURN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
  const deliveredAtMs = order?.shipment?.deliveredAt ? new Date(order.shipment.deliveredAt).getTime() : null;
  const requestedReturnBefore =
    Array.isArray(order?.statusHistory) && order.statusHistory.some((h) => h.status === "RETURN_REQUESTED");
  const isDelivered = String(order?.status || "").toUpperCase() === "DELIVERED";
  const receivedConfirmed = Boolean(order?.receivedConfirmedAt);
  const canConfirmReceived = isDelivered && !receivedConfirmed;
  const canRequestReturn =
    isDelivered &&
    !requestedReturnBefore &&
    (deliveredAtMs === null || nowMs - deliveredAtMs <= RETURN_WINDOW_MS);

  const handleConfirmReceived = () => {
    if (isConfirmingReceived || !order?.id) return;
    showConfirmModal({
      title: t('Xác nhận đã nhận hàng'),
      message:
        t('Xác nhận bạn đã nhận được đầy đủ kiện hàng này? Bạn vẫn có thể yêu cầu trả hàng trong vòng 7 ngày kể từ khi giao nếu phát sinh vấn đề.'),
      confirmText: t('Đã nhận hàng'),
      onConfirm: async () => {
        setIsConfirmingReceived(true);
        try {
          const updated = await orderService.confirmReceived(order.id);
          setOrder((prev) => ({
            ...prev,
            receivedConfirmedAt: updated?.receivedConfirmedAt || new Date().toISOString(),
          }));
          showToast(t('Đã xác nhận nhận hàng. Cảm ơn bạn đã mua sắm!'), "success");
        } catch (err) {
          showErrorModal(err, { title: t('Không Thể Xác Nhận Nhận Hàng') });
        } finally {
          setIsConfirmingReceived(false);
        }
      },
    });
  };

  const handleSubmitReturn = async () => {
    const reason = returnReason.trim();
    if (!reason) {
      showToast(t('Vui lòng nhập lý do trả hàng'), "error");
      return;
    }
    if (isReturning || !order?.id) return;
    setIsReturning(true);
    try {
      await orderService.requestReturn(order.id, reason);
      setOrder((prev) => ({
        ...prev,
        status: "RETURN_REQUESTED",
        returnReason: reason,
        returnRejectedReason: null,
        statusHistory: [...(prev.statusHistory || []), { status: "RETURN_REQUESTED", createdAt: new Date().toISOString() }],
      }));
      setReturnOpen(false);
      setReturnReason("");
      showToast(t('Đã gửi yêu cầu trả hàng. Cửa hàng sẽ xem xét và thông báo cho bạn.'), "success");
    } catch (err) {
      showErrorModal(err, { title: t('Không Thể Gửi Yêu Cầu Trả Hàng') });
    } finally {
      setIsReturning(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-surface rounded-lg border border-line p-12 text-center shadow-2xs">
        <div className="w-8 h-8 rounded-full border-2 border-accent border-t-transparent animate-spin mx-auto mb-3" />
        <p className="text-[13px] text-ink-muted">
          {t('Đang tải thông tin đơn hàng #')}{id}...
        </p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="bg-surface rounded-lg border border-line p-12 text-center space-y-4 shadow-2xs">
        <h3 className="text-[16px] font-bold text-ink">
          {t('Không tìm thấy đơn hàng #')}{id}
        </h3>
        <p className="text-[13px] text-ink-muted">
          {t('Đơn hàng này không tồn tại hoặc bạn không có quyền truy cập.')}
        </p>
        <Link
          to="/account/orders"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-accent text-white text-[13px] font-bold shadow-xs hover:bg-accent-hover transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('Quay lại danh sách đơn hàng')}</span>
        </Link>
      </div>
    );
  }

  const awaitingPayment = isAwaitingPayment(order);

  return (
    <div className="space-y-5">
      {/* Top Navigation */}
      <div className="flex items-center justify-between pb-1">
        <Link
          to="/account/orders"
          className="inline-flex items-center gap-1.5 text-[13px] font-bold text-ink-muted hover:text-accent transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('Quay lại danh sách đơn hàng')}</span>
        </Link>

      </div>

      {/* Main Order Card */}
      <div className="bg-surface rounded-lg border border-line overflow-hidden shadow-2xs">
        {/* Header */}
        <div className="p-6 border-b border-line flex flex-wrap items-center justify-between gap-4 bg-page/40">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-[18px] font-extrabold text-ink font-mono">
                {order.code || order.orderCode}
              </h2>
              <OrderStatusBadge status={order.status} awaitingPayment={awaitingPayment} />
            </div>
            <p className="text-[12px] text-ink-subtle mt-1">
              {t('Thời gian đặt hàng:')} {order.createdAt}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {(order.status === "PENDING" || order.status === "CONFIRMED") && (
              <button
                type="button"
                onClick={() =>
                  openModal("cancel_order_modal", {
                    orderId: order.id,
                    orderCode: order.code || order.orderCode,
                  })
                }
                className="px-3.5 py-2 rounded-md border border-line text-danger hover:bg-danger-soft text-[12.5px] font-bold transition"
              >
                {t('Hủy đơn hàng')}
              </button>
            )}

            {canRequestReturn && (
              <button
                type="button"
                onClick={() => setReturnOpen(true)}
                className="px-3.5 py-2 rounded-md border border-line text-ink hover:bg-surface-2 text-[12.5px] font-bold transition cursor-pointer"
              >
                {t('Yêu cầu trả hàng')}
              </button>
            )}

            {canConfirmReceived && (
              <button
                type="button"
                onClick={handleConfirmReceived}
                disabled={isConfirmingReceived}
                className="px-3.5 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-60 text-white text-[12.5px] font-bold shadow-xs transition cursor-pointer"
              >
                {isConfirmingReceived ? t('Đang xác nhận...') : t('Đã nhận hàng')}
              </button>
            )}

            {awaitingPayment ? (
              <button
                type="button"
                onClick={handleContinuePayment}
                disabled={isPaying}
                className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-60 text-white text-[12.5px] font-bold shadow-xs transition cursor-pointer"
              >
                {isPaying ? t('Đang chuyển tới VNPay...') : t('Tiếp tục thanh toán')}
              </button>
            ) : canReorder ? (
              <button
                type="button"
                onClick={handleReorder}
                disabled={isReordering}
                className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-60 text-white text-[12.5px] font-bold shadow-xs transition cursor-pointer"
              >
                {isReordering ? t('Đang thêm...') : t('Mua lại đơn này')}
              </button>
            ) : null}
          </div>
        </div>

        {awaitingPayment && (
          <div className="px-6 py-3 border-b border-line bg-amber-500/10 text-[12.5px] text-amber-700 dark:text-amber-300 leading-relaxed">
            {t('Đơn hàng đang chờ bạn thanh toán qua VNPay.')}{" "}
            {order.paymentExpiresAt && (
              <>
                {t('Vui lòng thanh toán trước')} <strong>{formatDateTime(order.paymentExpiresAt)}</strong>{t(', quá hạn đơn sẽ tự động bị hủy.')}{" "}
              </>
            )}
            {t('Cửa hàng chỉ xử lý và giao hàng sau khi nhận được thanh toán.')}
          </div>
        )}

        {String(order.status).toUpperCase() === "RETURN_REQUESTED" && (
          <div className="px-6 py-3 border-b border-line bg-orange-500/10 text-[12.5px] text-orange-700 dark:text-orange-300 leading-relaxed">
            {t('Yêu cầu trả hàng của bạn đang chờ cửa hàng xem xét.')}
            {order.returnReason && (
              <>
                {" "}{t('Lý do bạn đã gửi:')} <strong>{order.returnReason}</strong>
              </>
            )}
          </div>
        )}

        {isDelivered && receivedConfirmed && (
          <div className="px-6 py-3 border-b border-line bg-emerald-500/10 text-[12.5px] text-emerald-700 dark:text-emerald-300 leading-relaxed">
            {t('Bạn đã xác nhận đã nhận hàng lúc')} {formatDateTime(order.receivedConfirmedAt)}{t('. Đơn hàng này không còn áp dụng trả hàng.')}
          </div>
        )}

        {order.returnRejectedReason && String(order.status).toUpperCase() === "DELIVERED" && (
          <div className="px-6 py-3 border-b border-line bg-rose-500/10 text-[12.5px] text-rose-700 dark:text-rose-300 leading-relaxed">
            {t('Yêu cầu trả hàng chưa được chấp nhận. Lý do từ cửa hàng:')} <strong>{order.returnRejectedReason}</strong>{t('. Nếu cần hỗ trợ thêm, vui lòng liên hệ cửa hàng.')}
          </div>
        )}

        {/* 2 Info Columns: Receiver & Shipment */}
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-line border-b border-line">
          {/* Receiver Info */}
          <div className="p-6 space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase text-ink-subtle tracking-wider">
              <MapPin className="w-3.5 h-3.5 text-accent" />
              <span>{t('ĐỊA CHỈ NHẬN HÀNG')}</span>
            </div>
            <p className="text-[14px] font-bold text-ink">
              {order.receiverName || t('Khách hàng')}{" "}
              ·{" "}
              <span className="text-ink-muted font-medium">
                {order.receiverPhone || "0912 345 678"}
              </span>
            </p>
            <p className="text-[12.5px] text-ink-muted leading-relaxed">
              {order.shippingAddress || t('Địa chỉ nhận hàng')}
            </p>
          </div>

          {/* Shipment & Payment */}
          <div className="p-6 space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase text-ink-subtle tracking-wider">
              <Truck className="w-3.5 h-3.5 text-accent" />
              <span>{t('THÔNG TIN VẬN CHUYỂN & THANH TOÁN')}</span>
            </div>
            <p className="text-[13px] font-bold text-ink flex items-center gap-2">
              <span>{t('Đơn vị:')} {order.shippingProviderName || order.shippingProviderCode || order.shippingProvider || t('Chưa chọn')}</span>
              {hasRealTracking ? (
                <>
                  <span className="px-1.5 py-0.2 rounded bg-surface-2 text-ink-muted text-[11px] font-mono border border-line">
                    {trackingCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(trackingCode, t('mã vận đơn'))}
                    className="text-accent hover:opacity-75 transition cursor-pointer"
                    title={t('Sao chép mã vận đơn')}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <span className="text-[11.5px] font-medium text-ink-muted">{t('Chưa có mã vận đơn')}</span>
              )}
            </p>
            <p className="text-[12.5px] text-ink-muted">
              {t('Phương thức:')}{" "}
              <strong className="text-ink">
                {order.paymentMethod === "COD"
                  ? t('Thanh toán khi nhận hàng')
                  : t('Thanh toán chuyển khoản / VNPay')}
              </strong>
            </p>
            <div className="pt-1">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                  order.paymentStatus === "PAID" || order.payment?.refundedAt
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                }`}
              >
                {order.paymentStatus === "PAID"
                  ? t('Đã thanh toán')
                  : order.paymentStatus === "REFUND"
                  ? (order.payment?.refundedAt ? t('Đã hoàn tiền') : t('Chờ hoàn tiền'))
                  : order.paymentStatus === "CANCELLED"
                  ? t('Đã hủy')
                  : order.paymentStatus === "FAILED"
                  ? t('Thanh toán thất bại')
                  : t('Chờ thanh toán')}
              </span>
            </div>
          </div>
        </div>

        {/* Hoàn tiền: trạng thái + tài khoản nhận tiền hoàn */}
        <RefundInfoCard
          order={order}
          onSaved={(updated) => setOrder((prev) => ({ ...prev, payment: updated?.payment ?? prev.payment }))}
        />

        {/* Lộ trình đơn hàng (kiểu sàn thương mại) */}
        <OrderTrackingTimeline order={order} onCopy={handleCopy} />

        {/* Order Items Table */}
        <div className="p-6 space-y-4">
          <h3 className="text-[13px] font-extrabold uppercase text-ink tracking-wider">
            {t('SẢN PHẨM TRONG ĐƠN (')}{order.items?.length || 0})
          </h3>

          <div className="space-y-3 divide-y divide-line">
            {order.items?.map((item, idx) => (
              <div
                key={item.id || idx}
                className="pt-3 first:pt-0 flex items-start justify-between gap-4"
              >
                <div className="flex items-center gap-3.5">
                  <LineNumberBadge n={idx + 1} />
                  <div className="w-16 h-16 rounded-md bg-surface-2 border border-line overflow-hidden shrink-0 flex items-center justify-center">
                    {item.image || item.productImage || item.imageUrl ? (
                      <img
                        src={item.image || item.productImage || item.imageUrl}
                        alt={item.name || item.productName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package className="w-6 h-6 text-ink-subtle" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-[13.5px] font-bold text-ink line-clamp-1">
                      {item.name || item.productName || t('Sản phẩm thể thao')}
                    </h4>
                    <p className="text-[12px] text-ink-muted mt-0.5">
                      {t('Phân loại:')}{" "}
                      {item.variant || item.variantName || t('Tiêu chuẩn')} {t('· Số lượng: x')}{item.quantity || 1}
                    </p>
                    <p className="text-[12.5px] font-bold text-accent sm:hidden mt-1">
                      {formatCurrency(item.price || 0)}
                    </p>
                  </div>
                </div>

                <div className="text-right hidden sm:flex sm:flex-col sm:items-end gap-1.5 shrink-0">
                  <div>
                    <p className="text-[14px] font-extrabold text-ink">
                      {formatCurrency((item.price || 0) * (item.quantity || 1))}
                    </p>
                    <p className="text-[11.5px] text-ink-subtle">
                      {formatCurrency(item.price || 0)} {t('/ món')}
                    </p>
                  </div>
                  {(isDelivered || String(order?.status || '').toUpperCase() === 'COMPLETED') && !item.reviewed && item.productId && (
                    <button
                      type="button"
                      onClick={() =>
                        openModal('review_modal', {
                          productId: item.productId,
                          productName: item.name || item.productName,
                          orderItemId: item.id,
                          orderId: order.id,
                        })
                      }
                      className="px-2.5 py-1 rounded-md border border-line text-amber-600 hover:bg-amber-50 text-[11.5px] font-bold transition cursor-pointer"
                    >
                      {t('Đánh giá')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Totals Summary */}
          <div className="mt-6 pt-4 border-t border-line space-y-2 text-[13px]">
            <div className="flex justify-between text-ink-muted">
              <span>{t('Tạm tính tiền hàng:')}</span>
              <span className="font-bold text-ink">
                {formatCurrency(
                  order.subtotal ||
                    order.subTotal ||
                    (order.total || 0) - 30000,
                )}
              </span>
            </div>

            <div className="flex justify-between text-ink-muted">
              <span>{t('Phí giao hàng:')}</span>
              <span className="font-bold text-ink">
                {formatCurrency(order.shippingFee ?? 30000)}
              </span>
            </div>

            {order.discountAmount > 0 && (
              <div className="flex justify-between text-success font-bold">
                <span>{t('Mã giảm giá:')}</span>
                <span>-{formatCurrency(order.discountAmount)}</span>
              </div>
            )}

            <div className="flex justify-between items-baseline pt-3 border-t border-line">
              <span className="text-[14px] font-extrabold text-ink">
                {t('Tổng số tiền thanh toán:')}
              </span>
              <span className="text-[20px] font-black text-accent">
                {formatCurrency(order.total || order.totalAmount || 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {returnOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => !isReturning && setReturnOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('Yêu cầu trả hàng')}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface rounded-lg border border-line shadow-2xl w-full max-w-md p-5 space-y-3 text-ink"
          >
            <h3 className="text-[15px] font-extrabold">{t('Yêu cầu trả hàng')}</h3>
            <p className="text-[12.5px] text-ink-muted leading-relaxed">
              {t('Bạn có thể trả hàng trong 7 ngày kể từ khi nhận. Cửa hàng sẽ xem xét và thông báo kết quả cho bạn.')}
              {order.payment?.method === "COD" && t(' Đơn thanh toán khi nhận hàng (COD) sẽ được hoàn tiền bằng chuyển khoản, bạn nhớ cung cấp tài khoản ngân hàng ở mục Hoàn tiền.')}
            </p>
            <label className="block text-[12px] font-bold text-ink-muted">{t('Lý do trả hàng *')}</label>
            <textarea
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              maxLength={500}
              rows={4}
              placeholder={t('Ví dụ: Sản phẩm bị lỗi, không đúng mô tả, sai kích cỡ...')}
              className="w-full px-3 py-2 rounded-md bg-page border border-line text-[13px] text-ink focus:outline-none focus:border-accent"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isReturning}
                onClick={() => setReturnOpen(false)}
                className="px-4 py-2 rounded-md border border-line text-[12.5px] font-bold text-ink-muted hover:bg-surface-2 transition cursor-pointer"
              >
                {t('Đóng')}
              </button>
              <button
                type="button"
                disabled={isReturning || !returnReason.trim()}
                onClick={handleSubmitReturn}
                className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-[12.5px] font-bold shadow-xs transition cursor-pointer"
              >
                {isReturning ? t('Đang gửi...') : t('Gửi yêu cầu')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
