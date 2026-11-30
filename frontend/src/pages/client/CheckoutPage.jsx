import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  MapPin,
  Truck,
  ShieldCheck,
  ArrowRight,
  Plus,
  ArrowLeft,
} from 'lucide-react';
import { useAuth, useCart, useAddress, useOrder, useUI } from '@/context';
import { formatCurrency } from '../../utils/formatters.js';
import { formatFullAddress } from '../../utils/address.js';
import { calculateDiscount, isFreeShipSubtotal } from '../../utils/pricing.js';
import useStoreSettings from '../../hooks/useStoreSettings.js';
import { orderService } from '../../services/orderService.js';
import { paymentService } from '../../services/paymentService.js';
import { paymentMethodService } from '../../services/paymentMethodService.js';
import { useShippingQuotes } from '../../hooks/useShippingQuotes.js';
import LineNumberBadge from '../../components/common/LineNumberBadge.jsx';
import { VoucherDropdown } from '../../components/promotion';
import { PaymentMethodSelector } from '../../components/payment';
import { t } from '../../i18n/index.js';

export default function CheckoutPage() {
  useStoreSettings(); // đăng ký nhận cài đặt mới (ngưỡng miễn phí ship) để tính lại phí ship
  const { user } = useAuth();
  const { cart, selectedCartItems, removeFromCart, appliedCoupon, setAppliedCoupon } = useCart();
  const { selectedAddress } = useAddress();
  const { addOrder } = useOrder();
  const { openModal, showToast, showErrorModal } = useUI();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      showToast(t('Vui lòng đăng nhập để tiến hành đặt hàng'), 'warning');
      navigate('/login?redirect=/checkout', { replace: true });
    }
  }, [user, navigate, showToast]);

  const location = useLocation();
  const buyNowItem = location.state?.buyNowItem || null;
  const isBuyNow = Boolean(buyNowItem);

  const [frozenCheckoutItems] = useState(() => {
    if (buyNowItem) {
      return [{
        cartItemId: null,
        id: null,
        variantId: buyNowItem.variantId,
        productId: buyNowItem.productId,
        name: buyNowItem.name,
        imageUrl: buyNowItem.imageUrl,
        price: buyNowItem.price,
        quantity: buyNowItem.quantity,
        variant: buyNowItem.variant,
      }];
    }
    const initialList =
      selectedCartItems && selectedCartItems.length > 0 ? selectedCartItems : cart;
    return initialList ? [...initialList] : [];
  });

  const checkoutItems =
    frozenCheckoutItems && frozenCheckoutItems.length > 0
      ? frozenCheckoutItems
      : selectedCartItems && selectedCartItems.length > 0
      ? selectedCartItems
      : cart;

  const checkoutSubtotal = useMemo(
    () => checkoutItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [checkoutItems]
  );

  const [selectedProviderCode, setSelectedProviderCode] = useState('GHN');
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [savedMethods, setSavedMethods] = useState([]);
  const [selectedBankCode, setSelectedBankCode] = useState('NCB');

  // Nạp tài khoản thanh toán đã lưu; chọn sẵn tài khoản mặc định (lỗi mạng thì bỏ qua, vẫn dùng NCB)
  useEffect(() => {
    let cancelled = false;
    paymentMethodService
      .list()
      .then((list) => {
        if (cancelled) return;
        setSavedMethods(list);
        const def = list.find((m) => m.isDefault) || list[0];
        if (def) setSelectedBankCode(def.bankCode);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const [shippingNote, setShippingNote] = useState('Giao giờ hành chính');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Khóa chống đặt trùng: giữ nguyên khi thử lại cùng một lần thanh toán
  const idempotencyKeyRef = useRef(null);

  const { providers, quotes, loading: shippingLoading } = useShippingQuotes({
    addressId: selectedAddress?.id,
    city: selectedAddress?.city,
    subTotal: checkoutSubtotal,
  });

  const currentQuote = quotes[selectedProviderCode];
  const shippingFee =
    currentQuote?.shippingFee ?? (isFreeShipSubtotal(checkoutSubtotal) ? 0 : 30000);
  const estimatedDeliveryDate = currentQuote?.formattedDeliveryDate || '';
  const isFreeShip = shippingFee === 0;

  useEffect(() => {
    if (!isSubmitting && checkoutItems.length === 0) {
      navigate('/cart', { replace: true });
    }
  }, [checkoutItems.length, isSubmitting, navigate]);

  const discountAmount = calculateDiscount(appliedCoupon, checkoutSubtotal, shippingFee);
  const totalAmount = Math.max(0, checkoutSubtotal + shippingFee - discountAmount);

  const handlePlaceOrder = async () => {
    if (checkoutItems.length === 0) {
      showToast(t('Không có sản phẩm nào để đặt hàng!'), 'error');
      navigate('/cart');
      return;
    }

    if (!selectedAddress) {
      showToast(t('Vui lòng chọn hoặc thêm địa chỉ nhận hàng!'), 'error');
      openModal('address_modal');
      return;
    }

    setIsSubmitting(true);
    try {
      const validCartItemIds = checkoutItems
        .map((it) => it.id ?? it.cartItemId)
        .filter((id) => id != null && !isNaN(Number(id)) && Number(id) > 0 && Number(id) < 1000000000000)
        .map((id) => Number(id));
      const hasRealCartItemIds = validCartItemIds.length > 0 && validCartItemIds.length === checkoutItems.length;

      const fullAddressSnapshot = `${selectedAddress.recipientName || t('Khách hàng')} - ${selectedAddress.phoneNumber || '0901234567'} - ${formatFullAddress(selectedAddress)}`;

      const orderPayload = {
        userId: user?.id ? Number(user.id) : null,
        shippingAddressId: Number(selectedAddress.id),
        paymentMethod: paymentMethod === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : 'COD',
        note: shippingNote || '',
        shippingProviderCode: selectedProviderCode,
        couponId: appliedCoupon?.id ? Number(appliedCoupon.id) : null,
        subTotal: checkoutSubtotal,
        discountAmount,
        shippingFee,
        totalAmount,
        shippingAddressSnapshot: fullAddressSnapshot,
        orderItems: checkoutItems.map((item, idx) => ({
          id: Date.now() + idx,
          variantId: item.variantId,
          productNameSnapshot: item.name,
          skuSnapshot: item.sku || 'SKU-STANDARD',
          variantSnapshot: item.variant,
          unitPrice: item.price,
          quantity: item.quantity,
          subtotal: item.price * item.quantity,
          createdAt: new Date().toISOString(),
        })),
      };

      if (!isBuyNow && hasRealCartItemIds) {
        orderPayload.cartItemIds = validCartItemIds;
      } else {
        orderPayload.items = {
          variantId: Number(checkoutItems[0]?.variantId || 1),
          quantity: Number(checkoutItems[0]?.quantity || 1),
        };
      }

      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }
      const res = await orderService.placeOrder(orderPayload, idempotencyKeyRef.current);
      const newOrder = res?.data || res;
      const orderId = newOrder?.orderId || newOrder?.id;
      const orderCode = newOrder?.orderCode || newOrder?.code;

      const orderForContext = {
        id: orderId,
        orderCode: orderCode,
        code: orderCode,
        status: 'PENDING',
        total: newOrder?.totalAmount || totalAmount,
        totalAmount: newOrder?.totalAmount || totalAmount,
        subTotal: checkoutSubtotal,
        shippingFee,
        discountAmount,
        paymentMethod: paymentMethod === 'BANK_TRANSFER' ? 'VNPAY' : 'COD',
        shippingProviderCode: selectedProviderCode,
        shippingProvider: selectedProviderCode,
        shippingProviderShort: selectedProviderCode,
        shipment: {
          provider: {
            code: selectedProviderCode,
            name: selectedProviderCode === 'GHTK' ? t('Giao Hàng Tiết Kiệm') : t('Giao Hàng Nhanh'),
          },
          trackingNumber: null,
          status: 'PENDING',
        },
        shippingAddress: `${formatFullAddress(selectedAddress)}`,
        shippingAddressSnapshot: fullAddressSnapshot,
        address: `${formatFullAddress(selectedAddress)}`,
        receiverName: selectedAddress.recipientName || t('Khách hàng'),
        recipientName: selectedAddress.recipientName || t('Khách hàng'),
        customerName: selectedAddress.recipientName || user?.fullName || t('Khách hàng'),
        adminCustomerName: selectedAddress.recipientName || user?.fullName || t('Khách hàng'),
        userFullName: user?.fullName || selectedAddress.recipientName || t('Khách hàng'),
        receiverPhone: selectedAddress.phoneNumber || '0901234567',
        phoneNumber: selectedAddress.phoneNumber || '0901234567',
        items: checkoutItems.map((it) => ({
          id: it.variantId || it.productId,
          variantId: it.variantId,
          productId: it.productId,
          name: it.name,
          productName: it.name,
          variant: it.variant,
          price: it.price,
          quantity: it.quantity,
          image: it.imageUrl || it.image,
          imageUrl: it.imageUrl || it.image,
        })),
        createdAt: new Date().toISOString(),
      };

      if (typeof addOrder === 'function') {
        addOrder(orderForContext);
      }

      if (!isBuyNow) {
        checkoutItems.forEach((item) => {
          removeFromCart(item.productId, item.variantId);
        });
      }

      if (paymentMethod === 'BANK_TRANSFER') {
        const paymentRes = await paymentService.createPayment({
          orderId,
          method: 'BANK_TRANSFER',
          bankCode: selectedBankCode || 'NCB',
        });
        const paymentUrl = paymentRes?.paymentUrl || paymentRes?.data?.paymentUrl;
        if (!paymentUrl) {
          throw new Error(t('Không nhận được liên kết cổng thanh toán VNPay.'));
        }
        if (typeof setAppliedCoupon === 'function') {
          setAppliedCoupon(null);
        }
        window.location.assign(paymentUrl);
        return;
      } else {
        await paymentService.createPayment({
          orderId,
          method: 'COD',
        });
        showToast(t('Đặt hàng thành công!'), 'success');
        navigate(
          `/payment-result?orderId=${orderId}&orderCode=${orderCode}&method=COD`
        );
      }
    } catch (err) {
      console.error('Lỗi khi đặt hàng:', err);
      // Server đã trả lời lỗi (hết hàng, sai dữ liệu...) → lần bấm sau là một lần đặt mới, cần khóa mới.
      // Lỗi mạng/timeout (không có status) → giữ khóa để gửi lại không tạo đơn trùng.
      if (err?.status) idempotencyKeyRef.current = null;
      showErrorModal(err, { title: t('Đặt Hàng Không Thành Công') });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1360px] w-full mx-auto px-4 md:px-6 py-6 text-ink">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2 text-[13px] text-ink-muted">
          <Link to="/cart" className="hover:text-accent flex items-center gap-1 transition">
            <ArrowLeft className="w-4 h-4" />
            <span>{t('Quay lại giỏ hàng')}</span>
          </Link>
          <span>/</span>
          <span className="font-semibold text-ink">{t('Thanh toán')}</span>
        </div>

        <div className="flex items-center gap-2 text-[12px] font-semibold text-ink-muted bg-surface px-3 py-1 rounded-full border border-line">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>{t('Thanh toán an toàn & Bảo mật SSL')}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Address, Shipping, Payment */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Delivery Address */}
          <div className="bg-surface rounded-lg border border-line p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-line">
              <h2 className="text-[15px] font-bold text-accent flex items-center gap-2">
                <MapPin className="w-4 h-4 text-accent" />
                <span>{t('Địa Chỉ Nhận Hàng')}</span>
              </h2>
              <button
                type="button"
                onClick={() => openModal('address_modal')}
                className="text-[12.5px] font-bold text-accent hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('Thay đổi / Thêm mới')}</span>
              </button>
            </div>

            {selectedAddress ? (
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-[14px] font-bold text-ink">
                    {selectedAddress.recipientName || selectedAddress.name}
                  </span>
                  <span className="text-[13px] text-ink-muted">
                    ({selectedAddress.phoneNumber || selectedAddress.phone})
                  </span>
                  {selectedAddress.isDefault && (
                    <span className="px-2 py-0.5 rounded-md bg-accent-soft text-accent text-[10.5px] font-bold">
                      {t('Mặc định')}
                    </span>
                  )}
                </div>
                <p className="text-[12.5px] text-ink-muted">
                  {formatFullAddress(selectedAddress)}
                </p>
              </div>
            ) : (
              <div className="py-4 text-center">
                <p className="text-[13px] text-ink-muted mb-2">{t('Chưa có địa chỉ nhận hàng')}</p>
                <button
                  type="button"
                  onClick={() => openModal('address_modal')}
                  className="px-3.5 py-1.5 rounded-md bg-accent hover:bg-accent/90 text-white text-[12px] font-bold transition"
                >
                  {t('Thêm địa chỉ ngay')}
                </button>
              </div>
            )}
          </div>

          {/* 2. Shipping Provider */}
          <div className="bg-surface rounded-lg border border-line p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-bold text-ink flex items-center gap-2">
                <Truck className="w-4 h-4 text-accent" />
                <span>{t('Đơn Vị Vận Chuyển')}</span>
              </h2>
              {shippingLoading && (
                <span className="text-[11px] text-ink-subtle animate-pulse">
                  {t('Đang cập nhật biểu phí...')}
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              {providers.map((provider) => {
                const code = provider.code;
                const isSelected = selectedProviderCode === code;
                const quote = quotes[code];
                const providerFee =
                  quote?.shippingFee ?? (isFreeShipSubtotal(checkoutSubtotal) ? 0 : 30000);
                const providerDate = quote?.formattedDeliveryDate;

                return (
                  <div
                    key={provider.code || provider.id}
                    onClick={() => setSelectedProviderCode(code)}
                    className={`p-3.5 rounded-md border flex items-center justify-between cursor-pointer transition ${
                      isSelected
                        ? 'border-accent bg-accent-soft'
                        : 'border-line bg-surface hover:bg-surface-2'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 ${
                          isSelected ? 'border-accent bg-accent' : 'border-line bg-surface'
                        }`}
                      >
                        {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-surface" />}
                      </div>
                      <div>
                        <p className="text-[13px] font-bold text-ink flex items-center gap-2">
                          <span>{provider.name}</span>
                          <span className="text-[11px] font-mono px-1.5 py-0.2 rounded bg-surface-2 text-accent border border-line">
                            {code}
                          </span>
                        </p>
                        <p className="text-[11px] text-ink-muted mt-0.5">
                          {providerDate ? (
                            <>
                              {t('Dự kiến giao hàng:')} <strong className="text-accent">{providerDate}</strong>
                            </>
                          ) : (
                            t('Thời gian giao hàng: 2-3 ngày làm việc')
                          )}
                        </p>
                      </div>
                    </div>

                    <span className="text-[13px] font-bold text-ink">
                      {providerFee === 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">
                          {t('Miễn phí (Freeship)')}
                        </span>
                      ) : (
                        formatCurrency(providerFee)
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Note input */}
            <div className="mt-4 pt-3 border-t border-line">
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">
                {t('Ghi chú cho shipper:')}
              </label>
              <input
                type="text"
                value={shippingNote}
                onChange={(e) => setShippingNote(e.target.value)}
                placeholder={t('Ví dụ: Gọi trước khi giao 15 phút, giao giờ hành chính...')}
                className="w-full h-9 px-3 rounded-md bg-page border border-line text-[12.5px] text-ink focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          {/* 3. Payment Method */}
          <PaymentMethodSelector
            paymentMethod={paymentMethod}
            setPaymentMethod={setPaymentMethod}
            savedMethods={savedMethods}
            selectedBankCode={selectedBankCode}
            setSelectedBankCode={setSelectedBankCode}
          />
        </div>

        {/* Right Column: Order Summary (5 cols) */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-[84px]">
          <div className="bg-surface rounded-lg border border-line p-5 space-y-4 shadow-xs">
            <h2 className="text-[15px] font-bold text-ink pb-2 border-b border-line flex items-center justify-between">
              <span>{t('Đơn Hàng (')}{checkoutItems.length} {t('sản phẩm)')}</span>
              <Link to="/cart" className="text-[12px] font-normal text-accent hover:underline">
                {t('Sửa giỏ hàng')}
              </Link>
            </h2>

            {/* Items List with LineNumberBadge */}
            <div className="space-y-3 max-h-64 overflow-y-auto divide-y divide-line pr-1">
              {checkoutItems.map((item, idx) => (
                <div
                  key={`${item.productId}-${item.variantId || idx}`}
                  className="pt-2.5 first:pt-0 flex items-center justify-between gap-3 text-[12.5px]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LineNumberBadge n={idx + 1} />
                    <img
                      src={
                        item.imageUrl ||
                        item.image ||
                        'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=100'
                      }
                      alt={item.name}
                      className="w-11 h-11 rounded-md object-cover bg-page shrink-0 border border-line"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-ink truncate">{item.name}</p>
                      <p className="text-[11px] text-ink-muted truncate">
                        {item.variant} × {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-ink shrink-0">
                    {formatCurrency(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Voucher Dropdown integration */}
            <div className="pt-3 border-t border-line">
              <label className="block text-[12px] font-semibold text-ink-muted mb-1.5">
                {t('Mã giảm giá:')}
              </label>
              <VoucherDropdown orderSubtotal={checkoutSubtotal} direction="down" />
            </div>

            {/* Price Calculation breakdown */}
            <div className="pt-3 border-t border-line space-y-2 text-[12.5px]">
              <div className="flex justify-between text-ink-muted">
                <span>{t('Tạm tính hàng hóa:')}</span>
                <span className="font-bold text-ink">
                  {formatCurrency(checkoutSubtotal)}
                </span>
              </div>

              <div className="flex justify-between text-ink-muted">
                <span>{t('Phí vận chuyển (')}{selectedProviderCode}):</span>
                <span className="font-bold text-ink">
                  {isFreeShip ? (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {t('0 ₫ (Miễn phí)')}
                    </span>
                  ) : (
                    formatCurrency(shippingFee)
                  )}
                </span>
              </div>

              {estimatedDeliveryDate && (
                <div className="flex justify-between text-[11.5px] text-ink-subtle">
                  <span>{t('Dự kiến giao hàng:')}</span>
                  <span className="font-semibold text-accent">{estimatedDeliveryDate}</span>
                </div>
              )}

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                  <span>{t('Giảm giá từ mã:')}</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              )}

              <div className="flex justify-between items-baseline pt-2.5 border-t border-line">
                <span className="text-[14px] font-bold text-ink">{t('Tổng thanh toán:')}</span>
                <span className="text-2xl font-extrabold text-accent">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
            </div>

            {/* Place Order CTA Button */}
            <button
              type="button"
              disabled={isSubmitting || checkoutItems.length === 0}
              onClick={handlePlaceOrder}
              className="w-full h-11 rounded-md bg-accent hover:bg-accent/90 text-white text-[14px] font-bold shadow-xs flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
            >
              <span>{isSubmitting ? t('Đang xử lý...') : t('Xác Nhận Đặt Hàng')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center text-[11px] text-ink-muted flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t('Bảo mật thông tin giao dịch 100%')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
