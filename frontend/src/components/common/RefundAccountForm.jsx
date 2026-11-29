import { useState } from 'react';
import { BANKS, findBank, toAccountHolderName } from '../../utils/banks.js';

/**
 * Form nhập tài khoản ngân hàng nhận tiền hoàn.
 * onSubmit({ bankCode, bankName, accountNumber, accountHolder }) có thể là async và ném lỗi.
 */
export default function RefundAccountForm({ initial, submitLabel = 'Lưu tài khoản', onSubmit, onCancel, compact = false }) {
  const [bankCode, setBankCode] = useState(initial?.bankCode || '');
  const [accountNumber, setAccountNumber] = useState(initial?.accountNumber || '');
  const [accountHolder, setAccountHolder] = useState(initial?.accountHolder || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const inputClass =
    'h-9 w-full px-3 rounded-md bg-page border border-line text-[13px] text-ink focus:outline-none focus:border-accent';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const bank = findBank(bankCode);
    const number = accountNumber.trim();
    const holder = toAccountHolderName(accountHolder);
    if (!bank) return setError('Vui lòng chọn ngân hàng');
    if (!/^\d{6,20}$/.test(number)) return setError('Số tài khoản phải gồm 6-20 chữ số');
    if (holder.length < 2) return setError('Vui lòng nhập tên chủ tài khoản');
    setError('');
    setSaving(true);
    try {
      await onSubmit({ bankCode: bank.code, bankName: bank.name, accountNumber: number, accountHolder: holder });
    } catch (err) {
      setError(err?.message || 'Không thể lưu tài khoản');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={`space-y-3 ${compact ? '' : 'max-w-md'}`}>
      <div>
        <label className="block text-[12px] font-bold text-ink-muted mb-1">Ngân hàng</label>
        <select value={bankCode} onChange={(e) => setBankCode(e.target.value)} className={inputClass}>
          <option value="">Chọn ngân hàng</option>
          {BANKS.map((b) => (
            <option key={b.code} value={b.code}>
              {b.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[12px] font-bold text-ink-muted mb-1">Số tài khoản</label>
        <input
          type="text"
          inputMode="numeric"
          maxLength={20}
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
          placeholder="VD: 0123456789"
          className={inputClass}
        />
      </div>
      <div>
        <label className="block text-[12px] font-bold text-ink-muted mb-1">Tên chủ tài khoản</label>
        <input
          type="text"
          maxLength={100}
          value={accountHolder}
          onChange={(e) => setAccountHolder(e.target.value)}
          onBlur={() => setAccountHolder((v) => toAccountHolderName(v))}
          placeholder="NGUYEN VAN A (không dấu)"
          className={`${inputClass} uppercase`}
        />
      </div>
      {error && <p className="text-[12.5px] text-danger">{error}</p>}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={saving}
          className="px-4 h-9 rounded-md bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold transition cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Đang lưu...' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 h-9 rounded-md border border-line text-[12.5px] font-bold text-ink-muted hover:text-ink transition cursor-pointer"
          >
            Hủy
          </button>
        )}
      </div>
    </form>
  );
}
