import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Banknote, CheckCircle2, Copy, Info, Pencil, RefreshCw, Zap } from 'lucide-react';
import { useUI } from '@/context';
import AdminLayout from '../../layouts/AdminLayout';
import RefundAccountForm from '../../components/common/RefundAccountForm.jsx';
import { refundService } from '../../services/refundService';
import { useLiveRefresh } from '../../hooks/useLiveRefresh.js';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { buildVietQrUrl } from '../../utils/banks.js';
import { orderStatusLabel } from '../../utils/statusLabels.js';
import { t } from '../../i18n/index.js';

const TABS = [
  { key: false, label: t('Chờ hoàn tiền') },
  { key: true, label: t('Đã hoàn tiền') },
];

const inputClass =
  'h-8 w-full px-2.5 rounded-md bg-page border border-line text-[12px] text-ink focus:outline-none focus:border-accent';

export default function AdminRefundsPage() {
  const { showToast, showConfirmModal } = useUI();
  const [refunded, setRefunded] = useState(false);
  // Kết quả luôn đi kèm tab (refunded) mà nó thuộc về: đổi tab thì danh sách của tab cũ không bị hiện nhầm
  const [data, setData] = useState({ refunded: false, items: [] });
  const items = data.refunded === refunded ? data.items : [];
  const setItems = useCallback(
    (updater) =>
      setData((prev) => ({
        ...prev,
        items: typeof updater === 'function' ? updater(prev.items) : updater,
      })),
    []
  );
  const requestSeq = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [forms, setForms] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError('');
    try {
      const list = await refundService.getRefunds(refunded);
      // Bỏ qua kết quả của lần tải cũ nếu bạn đã chuyển tab hoặc có lần tải mới hơn
      if (seq === requestSeq.current) setData({ refunded, items: list });
    } catch (err) {
      if (seq === requestSeq.current) setError(err.message || t('Không thể tải danh sách hoàn tiền'));
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [refunded]);

  useEffect(() => {
    load();
  }, [load]);

  // Có đơn hủy/hoàn trả mới cần hoàn tiền (hoặc hệ thống vừa hoàn xong): tự tải lại danh sách
  useLiveRefresh('refunds', load);

  const setForm = (id, patch) => setForms((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const replaceItem = (updated) =>
    setItems((prev) => prev.map((i) => (i.paymentId === updated.paymentId ? updated : i)));

  const copy = (text) => {
    navigator.clipboard?.writeText(text);
    showToast(t('Đã sao chép'), 'success');
  };

  const handleVnPayRefund = (item) => {
    showConfirmModal({
      title: t('Hoàn tiền qua VNPay'),
      message: t('Gọi VNPay hoàn {0} cho đơn {1}? Tiền được hoàn về đúng phương thức khách đã thanh toán và không thể hoàn tác.', [formatCurrency(item.amount), item.orderCode]),
      confirmText: t('Hoàn qua VNPay'),
      onConfirm: async () => {
        setBusyId(item.paymentId);
        try {
          const result = await refundService.refundViaVnPay(item.paymentId);
          if (result?.refundedAt) {
            setItems((prev) => prev.filter((i) => i.paymentId !== item.paymentId));
            showToast(t('VNPay đã hoàn tiền cho khách'), 'success');
          } else {
            replaceItem(result);
            showToast(t('VNPay chưa hoàn được: {0}', [result?.refundError || t('không rõ lý do')]), 'error');
          }
        } catch (err) {
          showToast(err.message || t('Không thể gọi VNPay'), 'error');
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const handleMarkRefunded = (item) => {
    const form = forms[item.paymentId] || {};
    const code = (form.transactionCode || '').trim();
    // Hoàn thủ công: bắt buộc mã giao dịch chuyển khoản làm bằng chứng đối soát (đơn COD, hoặc khi hoàn qua VNPay đang tắt)
    if ((item.method === 'COD' || item.vnpayRefundEnabled === false) && !code) {
      showToast(t('Vui lòng nhập mã giao dịch chuyển khoản trước khi xác nhận'), 'error');
      return;
    }
    showConfirmModal({
      title: t('Xác nhận đã hoàn tiền'),
      message: t('Xác nhận bạn đã hoàn {0} cho khách của đơn {1}? Thao tác này không thể hoàn tác.', [formatCurrency(item.amount), item.orderCode]),
      confirmText: t('Đã hoàn tiền'),
      onConfirm: async () => {
        setBusyId(item.paymentId);
        try {
          await refundService.markRefunded(item.paymentId, { note: form.note, transactionCode: code });
          setItems((prev) => prev.filter((i) => i.paymentId !== item.paymentId));
          showToast(t('Đã xác nhận hoàn tiền'), 'success');
        } catch (err) {
          showToast(err.message || t('Không thể xác nhận hoàn tiền'), 'error');
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const handleSaveAccount = async (item, account) => {
    const updated = await refundService.saveAccount(item.paymentId, account);
    replaceItem(updated);
    setEditingId(null);
    showToast(t('Đã lưu tài khoản nhận hoàn'), 'success');
  };

  return (
    <AdminLayout searchPlaceholder={t('Hoàn tiền cho khách hàng')}>
      <div className="space-y-6 text-ink">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[20px] font-extrabold text-ink flex items-center gap-2">
              <Banknote className="w-6 h-6 text-accent" />
              <span>{t('Hoàn Tiền Cho Khách')}</span>
            </h1>
            <p className="text-[13px] text-ink-muted mt-0.5">
              {t('Hiện tại toàn bộ khoản hoàn tiền được thực hiện thủ công: bạn chuyển khoản vào tài khoản ngân hàng khách đã cung cấp (quét mã VietQR bên dưới), sau đó bấm xác nhận đã hoàn tiền. Hoàn tiền tự động qua VNPay đang được hoàn thiện.')}
            </p>
          </div>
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

        <div className="flex items-center gap-2 border-b border-line">
          {TABS.map((tab) => (
            <button
              key={String(tab.key)}
              type="button"
              onClick={() => {
                setError('');
                setRefunded(tab.key);
              }}
              className={`px-4 py-2 text-[13px] font-bold border-b-2 -mb-px transition cursor-pointer ${
                refunded === tab.key ? 'border-accent text-accent' : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && <p className="text-[13px] text-danger">{error}</p>}

        {loading && items.length === 0 && <p className="py-10 text-center text-ink-muted">{t('Đang tải...')}</p>}
        {!loading && items.length === 0 && (
          <p className="py-10 text-center text-ink-muted">
            {refunded ? t('Chưa có khoản nào được hoàn tiền.') : t('Không có khoản nào đang chờ hoàn tiền.')}
          </p>
        )}

        <div className="space-y-4">
          {items.map((item) => {
            const form = forms[item.paymentId] || {};
            const hasAccount = Boolean(item.refundAccountNumber);
            const isCod = item.method === 'COD';
            const qrUrl = hasAccount
              ? buildVietQrUrl({
                  bankCode: item.refundBankCode,
                  accountNumber: item.refundAccountNumber,
                  accountHolder: item.refundAccountHolder,
                  amount: item.amount,
                  content: `Hoan tien don ${item.orderCode}`,
                })
              : null;
            const busy = busyId === item.paymentId;

            return (
              <div key={item.paymentId} className="bg-surface rounded-xl border border-line shadow-2xs p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono font-bold text-accent text-[14px]">{item.orderCode}</p>
                    <p className="text-[11.5px] text-ink-muted">{orderStatusLabel(item.orderStatus)}</p>
                  </div>
                  <div className="text-[12.5px]">
                    <p className="font-bold text-ink">{item.customerName || '—'}</p>
                    <p className="text-ink-muted">{item.customerEmail}</p>
                    {item.customerPhone && <p className="text-ink-muted">{item.customerPhone}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-[18px] font-extrabold text-ink">{formatCurrency(item.amount)}</p>
                    <p className="text-[11.5px] text-ink-muted">
                      {isCod ? t('Thanh toán khi nhận hàng') : 'VNPay'} · <span className="font-mono">{item.transactionCode || '—'}</span>
                    </p>
                    <p className="text-[11.5px] text-ink-muted">{t('Thu lúc')} {formatDateTime(item.paidAt) || '—'}</p>
                  </div>
                </div>

                {refunded ? (
                  <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-3 text-[12.5px] space-y-0.5">
                    <p className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      {t('Đã hoàn lúc')} {formatDateTime(item.refundedAt) || '—'} ·{' '}
                      {item.refundChannel === 'VNPAY_API'
                        ? t('tự động qua VNPay')
                        : t('chuyển khoản thủ công')}
                    </p>
                    {item.refundTransactionCode && (
                      <p className="text-ink-muted">
                        {t('Mã giao dịch hoàn:')} <span className="font-mono">{item.refundTransactionCode}</span>
                      </p>
                    )}
                    {item.refundNote && <p className="text-ink-muted">{t('Ghi chú:')} {item.refundNote}</p>}
                    {hasAccount && (
                      <p className="text-ink-muted">
                        {t('Tài khoản nhận:')} {item.refundBankName} · {item.refundAccountNumber} · {item.refundAccountHolder}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Tài khoản nhận hoàn + VietQR */}
                    <div className="rounded-lg border border-line p-3 space-y-2">
                      <p className="text-[12px] font-extrabold uppercase tracking-wider text-ink-muted">
                        {t('Tài khoản nhận hoàn')}
                      </p>
                      {editingId === item.paymentId ? (
                        <RefundAccountForm
                          compact
                          initial={{
                            bankCode: item.refundBankCode,
                            accountNumber: item.refundAccountNumber,
                            accountHolder: item.refundAccountHolder,
                          }}
                          onSubmit={(account) => handleSaveAccount(item, account)}
                          onCancel={() => setEditingId(null)}
                        />
                      ) : hasAccount ? (
                        <div className="flex items-start gap-3">
                          <img
                            src={qrUrl}
                            alt={t('Mã VietQR hoàn tiền')}
                            className="w-32 h-32 rounded-md border border-line bg-white object-contain shrink-0"
                          />
                          <div className="text-[12.5px] space-y-1 min-w-0">
                            <p className="font-bold text-ink">{item.refundBankName}</p>
                            <p className="font-mono text-ink flex items-center gap-1.5">
                              {item.refundAccountNumber}
                              <button type="button" onClick={() => copy(item.refundAccountNumber)} className="text-ink-muted hover:text-accent cursor-pointer" title={t('Sao chép')}>
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </p>
                            <p className="text-ink-muted">{item.refundAccountHolder}</p>
                            <p className="text-[11px] text-ink-subtle">{t('Quét mã bằng app ngân hàng: số tiền và nội dung đã điền sẵn.')}</p>
                            <button type="button" onClick={() => setEditingId(item.paymentId)} className="flex items-center gap-1 text-[12px] font-bold text-accent hover:underline cursor-pointer">
                              <Pencil className="w-3.5 h-3.5" />
                              {t('Sửa')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-[12.5px] text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4" />
                            {t('Khách chưa cung cấp tài khoản nhận tiền. Liên hệ khách qua số điện thoại bên trên hoặc nhập thay khách.')}
                          </p>
                          <button
                            type="button"
                            onClick={() => setEditingId(item.paymentId)}
                            className="px-3 h-8 rounded-md border border-accent text-accent text-[12px] font-bold hover:bg-accent-soft transition cursor-pointer"
                          >
                            {t('Nhập tài khoản thay khách')}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Hành động hoàn tiền */}
                    <div className="rounded-lg border border-line p-3 space-y-3">
                      <p className="text-[12px] font-extrabold uppercase tracking-wider text-ink-muted">{t('Hoàn tiền')}</p>

                      {item.vnpayRefundable && item.vnpayRefundEnabled === false && (
                        <div className="space-y-1.5">
                          <p className="text-[12px] text-ink-muted flex items-start gap-1.5">
                            <Info className="w-4 h-4 shrink-0 mt-px text-accent" />
                            <span>
                              {t('Hoàn tiền tự động qua VNPay là tính năng đang được hoàn thiện, chưa sử dụng được. Vui lòng hoàn thủ công qua tài khoản ngân hàng của khách.')}
                            </span>
                          </p>
                          <button
                            type="button"
                            disabled
                            title={t('Tính năng đang được hoàn thiện')}
                            className="px-3 h-8 rounded-md bg-surface-2 border border-line text-ink-subtle text-[12px] font-bold flex items-center gap-1.5 cursor-not-allowed"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            {t('Hoàn qua VNPay (đang hoàn thiện)')}
                          </button>
                        </div>
                      )}

                      {item.vnpayRefundable && item.vnpayRefundEnabled !== false && (
                        <div className="space-y-1.5">
                          {item.refundInProgress ? (
                            <p className="text-[12px] text-ink-muted">{t('Hệ thống đang gọi VNPay, vui lòng đợi kết quả.')}</p>
                          ) : item.refundError ? (
                            <p className="text-[12px] text-danger">{t('Lần gọi VNPay thất bại:')} {item.refundError}</p>
                          ) : (
                            <p className="text-[12px] text-ink-muted">{t('Hệ thống đang tự hoàn qua VNPay; nếu quá lâu hãy bấm hoàn lại.')}</p>
                          )}
                          <button
                            type="button"
                            onClick={() => handleVnPayRefund(item)}
                            disabled={busy || item.refundInProgress}
                            className="px-3 h-8 rounded-md bg-accent hover:bg-accent-hover text-white text-[12px] font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            {item.refundInProgress ? t('Đang hoàn qua VNPay...') : item.refundError ? t('Thử hoàn lại qua VNPay') : t('Hoàn qua VNPay')}
                          </button>
                        </div>
                      )}

                      {item.manualRefundAllowed ? (
                      <div className="space-y-1.5">
                          <p className="text-[12px] text-ink-muted">
                            {item.vnpayRefundable && item.vnpayRefundEnabled !== false ? t('Đã kiểm tra trên cổng VNPay và chuyển khoản tay:') : t('Sau khi chuyển khoản cho khách, nhập mã giao dịch:')}
                          </p>
                          <input
                            type="text"
                            maxLength={100}
                            value={form.transactionCode || ''}
                            onChange={(e) => setForm(item.paymentId, { transactionCode: e.target.value })}
                            placeholder={isCod || item.vnpayRefundEnabled === false ? t('Mã giao dịch chuyển khoản (bắt buộc)') : t('Mã giao dịch chuyển khoản')}
                            className={inputClass}
                          />
                          <input
                            type="text"
                            maxLength={255}
                            value={form.note || ''}
                            onChange={(e) => setForm(item.paymentId, { note: e.target.value })}
                            placeholder={t('Ghi chú (không bắt buộc)')}
                            className={inputClass}
                          />
                          <button
                            type="button"
                            onClick={() => handleMarkRefunded(item)}
                            disabled={busy}
                            className="px-3 h-8 rounded-md border border-accent text-accent hover:bg-accent-soft text-[12px] font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t('Đã hoàn tiền thủ công')}
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11.5px] text-ink-subtle">
                          {t('Chỉ được hoàn thủ công khi VNPay báo hoàn tự động không thành công, để tránh hoàn tiền hai lần.')}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AdminLayout>
  );
}
