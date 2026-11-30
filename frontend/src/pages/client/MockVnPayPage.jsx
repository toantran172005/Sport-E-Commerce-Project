import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FlaskConical, CheckCircle2, XCircle } from 'lucide-react';
import { paymentService } from '../../services/paymentService.js';
import { formatCurrency } from '../../utils/formatters.js';
import { t } from '../../i18n/index.js';

/**
 * Cổng thanh toán GIẢ LẬP — chỉ xuất hiện khi backend bật PAYMENT_MOCK_ENABLED (dev/test).
 * Không có thẻ nào ở đây: bấm nút là backend tạo kết quả có chữ ký như VNPay, rồi đi qua đúng luồng xác thực thật.
 */
export default function MockVnPayPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const orderId = params.get('orderId');
  const orderCode = params.get('orderCode');
  const amount = Number(params.get('amount') || 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const finish = async (success) => {
    if (busy || !orderId) return;
    setBusy(true);
    setError('');
    try {
      const res = await paymentService.completeMockPayment(orderId, success);
      const query = res?.query;
      if (!query) throw new Error(t('Không nhận được kết quả giả lập'));
      navigate(`/payment-result?${query}`, { replace: true });
    } catch (err) {
      setError(err?.message || t('Không thể hoàn tất giao dịch giả lập (cổng giả lập có thể đang tắt)'));
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-12 bg-surface rounded-lg border border-line p-6 space-y-5 shadow-2xs">
      <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
        <FlaskConical className="w-5 h-5" />
        <h1 className="text-[16px] font-extrabold">{t('Cổng thanh toán giả lập')}</h1>
      </div>
      <p className="text-[12.5px] text-ink-muted">
        {t('Môi trường thử nghiệm: không có tiền thật và không nhập thông tin thẻ. Kết quả đi qua đúng luồng xác thực chữ ký và cập nhật đơn hàng như VNPay.')}
      </p>
      <div className="rounded-md bg-page border border-line p-4 space-y-1 text-[13px]">
        <p>
          {t('Đơn hàng:')} <span className="font-mono font-bold text-accent">{orderCode || orderId}</span>
        </p>
        <p>
          {t('Số tiền:')} <span className="font-extrabold text-ink">{formatCurrency(amount)}</span>
        </p>
      </div>
      {error && <p className="text-[12.5px] text-danger">{error}</p>}
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={() => finish(true)}
          disabled={busy || !orderId}
          className="flex-1 h-10 rounded-md bg-accent hover:bg-accent-hover text-white text-[13px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
        >
          <CheckCircle2 className="w-4 h-4" />
          {t('Thanh toán thành công')}
        </button>
        <button
          type="button"
          onClick={() => finish(false)}
          disabled={busy || !orderId}
          className="flex-1 h-10 rounded-md border border-line text-ink-muted hover:text-danger hover:border-danger text-[13px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
        >
          <XCircle className="w-4 h-4" />
          {t('Hủy / thất bại')}
        </button>
      </div>
    </div>
  );
}
