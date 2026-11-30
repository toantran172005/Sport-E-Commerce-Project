import { Link } from 'react-router-dom';
import { CreditCard, Banknote } from 'lucide-react';
import { t } from '../../i18n/index.js';

export default function PaymentMethodSelector({
  paymentMethod = 'BANK_TRANSFER',
  setPaymentMethod,
  savedMethods = [],
  selectedBankCode = '',
  setSelectedBankCode,
}) {
  return (
    <div className="bg-surface rounded-lg border border-line p-5 shadow-2xs space-y-4">
      <h2 className="text-[14.5px] font-bold text-ink flex items-center gap-2">
        <CreditCard className="w-4 h-4 text-accent" />
        <span>{t('Phương Thức Thanh Toán')}</span>
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* VNPay QR */}
        <div
          onClick={() => setPaymentMethod && setPaymentMethod('BANK_TRANSFER')}
          className={`p-3.5 rounded-md border flex items-center gap-3 cursor-pointer transition ${
            paymentMethod === 'BANK_TRANSFER'
              ? 'border-accent bg-accent-soft'
              : 'border-line bg-surface hover:bg-surface-2'
          }`}
        >
          <div
            className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 ${
              paymentMethod === 'BANK_TRANSFER'
                ? 'border-accent bg-accent'
                : 'border-line bg-surface'
            }`}
          >
            {paymentMethod === 'BANK_TRANSFER' && (
              <div className="w-1.5 h-1.5 rounded-full bg-surface" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-accent" />
              <p className="text-[13px] font-bold text-ink">{t('Thanh Toán VNPay (NCB)')}</p>
            </div>
            <p className="text-[11px] text-ink-muted mt-0.5">
              {t('Chuyển thẳng sang cổng thanh toán thẻ ngân hàng VNPay')}
            </p>
          </div>
        </div>

        {/* COD */}
        <div
          onClick={() => setPaymentMethod && setPaymentMethod('COD')}
          className={`p-3.5 rounded-md border flex items-center gap-3 cursor-pointer transition ${
            paymentMethod === 'COD'
              ? 'border-accent bg-accent-soft'
              : 'border-line bg-surface hover:bg-surface-2'
          }`}
        >
          <div
            className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 ${
              paymentMethod === 'COD'
                ? 'border-accent bg-accent'
                : 'border-line bg-surface'
            }`}
          >
            {paymentMethod === 'COD' && (
              <div className="w-1.5 h-1.5 rounded-full bg-surface" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <p className="text-[13px] font-bold text-ink">{t('Thanh Toán Khi Nhận Hàng')}</p>
            </div>
            <p className="text-[11px] text-ink-muted mt-0.5">
              {t('Kiểm tra hàng rồi thanh toán tiền mặt')}
            </p>
          </div>
        </div>
      </div>

      {paymentMethod === 'BANK_TRANSFER' && (
        <div className="rounded-md border border-line p-3 space-y-2">
          <p className="text-[12px] font-bold text-ink-muted">{t('Tài khoản thanh toán đã lưu')}</p>
          {savedMethods.length === 0 ? (
            <p className="text-[12px] text-ink-muted">
              {t('Chưa có tài khoản nào.')}{' '}
              <Link to="/account/payment-methods" className="text-accent font-semibold hover:underline">
                {t('Lưu tài khoản ưa thích')}
              </Link>{' '}
              {t('để chọn nhanh lần sau.')}
            </p>
          ) : (
            <div className="space-y-1.5">
              {savedMethods.map((m) => (
                <label
                  key={m.id}
                  className={`flex items-center gap-2.5 p-2 rounded-md border cursor-pointer text-[12.5px] transition ${
                    selectedBankCode === m.bankCode ? 'border-accent bg-accent-soft' : 'border-line hover:bg-surface-2'
                  }`}
                >
                  <input
                    type="radio"
                    name="saved-payment-method"
                    checked={selectedBankCode === m.bankCode}
                    onChange={() => setSelectedBankCode && setSelectedBankCode(m.bankCode)}
                  />
                  <span className="font-bold text-ink">{m.label || m.bankName}</span>
                  <span className="text-ink-muted truncate">
                    {m.bankName}
                    {m.last4 ? ` · •••• ${m.last4}` : ''}
                  </span>
                  {m.isDefault && <span className="ml-auto text-[10.5px] font-extrabold text-accent uppercase">{t('Mặc định')}</span>}
                </label>
              ))}
              <label
                className={`flex items-center gap-2.5 p-2 rounded-md border cursor-pointer text-[12.5px] transition ${
                  selectedBankCode === 'NCB' ? 'border-accent bg-accent-soft' : 'border-line hover:bg-surface-2'
                }`}
              >
                <input
                  type="radio"
                  name="saved-payment-method"
                  checked={selectedBankCode === 'NCB'}
                  onChange={() => setSelectedBankCode && setSelectedBankCode('NCB')}
                />
                <span className="text-ink">{t('Dùng ngân hàng NCB (mặc định)')}</span>
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
