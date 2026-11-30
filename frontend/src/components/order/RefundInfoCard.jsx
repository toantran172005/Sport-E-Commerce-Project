import { useState } from 'react';
import { Banknote, CheckCircle2, Pencil } from 'lucide-react';
import { orderService } from '../../services/orderService.js';
import { formatCurrency, formatDateTime } from '../../utils/formatters.js';
import RefundAccountForm from '../common/RefundAccountForm.jsx';
import { t } from '../../i18n/index.js';

/**
 * Thông tin hoàn tiền trong chi tiết đơn: trạng thái hoàn tiền + tài khoản ngân hàng nhận tiền.
 * - Đơn đã thanh toán bị hủy hoặc được chấp nhận trả hàng: cho biết đang chờ hoàn tiền hoặc đã hoàn.
 * - Đơn COD đã giao: khách có thể lưu sẵn tài khoản nhận hoàn phòng khi trả hàng.
 * onSaved(orderMoi) được gọi sau khi lưu tài khoản.
 */
export default function RefundInfoCard({ order, onSaved }) {
  const pay = order.payment || {};
  const method = pay.method || order.paymentMethod;
  const status = pay.status || order.paymentStatus;
  const isCod = method === 'COD';
  const refunded = Boolean(pay.refundedAt);
  const waitingRefund = status === 'REFUND' && !refunded;
  const codDelivered = isCod && status === 'PAID' && ['DELIVERED', 'RETURN_REQUESTED'].includes(order.status);

  const [editing, setEditing] = useState(false);

  if (!refunded && !waitingRefund && !codDelivered) return null;

  const hasAccount = Boolean(pay.refundAccountNumber);
  const needAccount = !refunded; // Hoàn tiền thủ công qua ngân hàng cho mọi đơn đã thanh toán nên cần tài khoản
  const amount = pay.amount ?? order.totalAmount;

  const handleSave = async (account) => {
    const updated = await orderService.saveRefundAccount(order.id, account);
    onSaved?.(updated);
    setEditing(false);
  };

  return (
    <div className="mx-6 mb-2 rounded-lg border border-line bg-surface-2/50 p-4 space-y-3">
      <div className="flex items-center gap-2">
        {refunded ? (
          <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500" />
        ) : (
          <Banknote className="w-4.5 h-4.5 text-accent" />
        )}
        <h3 className="text-[13px] font-extrabold uppercase text-ink tracking-wider">{t('Hoàn tiền')}</h3>
      </div>

      {refunded && (
        <p className="text-[13px] text-ink">
          {t('Cửa hàng đã hoàn')} <b>{formatCurrency(amount)}</b> {t('lúc')} {formatDateTime(pay.refundedAt)}
          {pay.refundTransactionCode ? <> {t('(mã giao dịch')} <span className="font-mono">{pay.refundTransactionCode}</span>)</> : null}{t('. Tiền về tài khoản trong vài ngày làm việc tùy ngân hàng.')}
        </p>
      )}

      {waitingRefund && (
        <p className="text-[13px] text-ink">
          {isCod
            ? t('Yêu cầu trả hàng của bạn đã được chấp nhận. Cửa hàng sẽ chuyển khoản hoàn tiền vào tài khoản bạn cung cấp bên dưới.')
            : t('Cửa hàng sẽ hoàn tiền thủ công bằng chuyển khoản vào tài khoản ngân hàng bạn cung cấp bên dưới. Vui lòng nhập tài khoản để nhận hoàn tiền.')}
        </p>
      )}

      {codDelivered && (
        <p className="text-[13px] text-ink-muted">
          {t('Đơn thanh toán khi nhận hàng đã giao. Nếu bạn muốn trả hàng (trong 7 ngày kể từ khi nhận), bạn có thể lưu sẵn tài khoản ngân hàng để cửa hàng hoàn tiền nhanh hơn.')}
        </p>
      )}

      {!refunded && hasAccount && !editing && (
        <div className="flex items-start justify-between gap-3 rounded-md border border-line bg-surface p-3">
          <div className="text-[13px] space-y-0.5">
            <p className="font-bold text-ink">{pay.refundBankName}</p>
            <p className="font-mono text-ink">{pay.refundAccountNumber}</p>
            <p className="text-ink-muted">{pay.refundAccountHolder}</p>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex items-center gap-1 text-[12px] font-bold text-accent hover:underline cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            {t('Sửa')}
          </button>
        </div>
      )}

      {!refunded && !hasAccount && !editing && (
        <div className="space-y-2">
          {needAccount && waitingRefund && (
            <p className="text-[12.5px] font-semibold text-amber-600 dark:text-amber-400">
              {t('Bạn chưa cung cấp tài khoản nhận tiền hoàn.')}
            </p>
          )}
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="px-3 h-8 rounded-md border border-accent text-accent text-[12.5px] font-bold hover:bg-accent-soft transition cursor-pointer"
          >
            {t('Thêm tài khoản nhận hoàn tiền')}
          </button>
        </div>
      )}

      {!refunded && editing && (
        <RefundAccountForm
          compact
          initial={{
            bankCode: pay.refundBankCode,
            accountNumber: pay.refundAccountNumber,
            accountHolder: pay.refundAccountHolder,
          }}
          onSubmit={handleSave}
          onCancel={() => setEditing(false)}
        />
      )}
    </div>
  );
}
