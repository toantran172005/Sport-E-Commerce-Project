import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Plus, Star, Trash2, ShieldCheck } from 'lucide-react';
import { useUI } from '@/context';
import { paymentMethodService } from '../../../services/paymentMethodService';
import { t } from '../../../i18n/index.js';

const inputClass =
  'h-9 w-full px-3 rounded-md bg-page border border-line text-[13px] text-ink focus:outline-none focus:border-accent';

export default function PaymentMethodsPage() {
  const { showToast, showConfirmModal } = useUI();
  const [methods, setMethods] = useState([]);
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ bankCode: '', label: '', last4: '', makeDefault: false });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, opts] = await Promise.all([paymentMethodService.list(), paymentMethodService.getOptions()]);
      setMethods(list);
      setOptions(opts);
    } catch (err) {
      setError(err.message || t('Không thể tải tài khoản thanh toán'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.bankCode) {
      showToast(t('Vui lòng chọn phương thức/ngân hàng'), 'error');
      return;
    }
    if (form.last4 && !/^\d{4}$/.test(form.last4)) {
      showToast(t('4 số cuối phải gồm đúng 4 chữ số'), 'error');
      return;
    }
    setSaving(true);
    try {
      await paymentMethodService.create(form);
      showToast(t('Đã lưu tài khoản thanh toán'), 'success');
      setForm({ bankCode: '', label: '', last4: '', makeDefault: false });
      setAdding(false);
      await load();
    } catch (err) {
      showToast(err.message || t('Không thể lưu tài khoản thanh toán'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDefault = async (m) => {
    try {
      await paymentMethodService.setDefault(m.id);
      await load();
    } catch (err) {
      showToast(err.message || t('Không thể đặt mặc định'), 'error');
    }
  };

  const handleDelete = (m) => {
    showConfirmModal({
      title: t('Xóa tài khoản thanh toán'),
      message: t('Xóa "{0}"? Bạn vẫn có thể thêm lại sau.', [m.label || m.bankName]),
      confirmText: t('Xóa'),
      confirmVariant: 'danger',
      onConfirm: async () => {
        try {
          await paymentMethodService.remove(m.id);
          showToast(t('Đã xóa tài khoản thanh toán'), 'success');
          await load();
        } catch (err) {
          showToast(err.message || t('Không thể xóa'), 'error');
        }
      },
    });
  };

  return (
    <div className="bg-surface rounded-lg border border-line p-6 space-y-5 shadow-2xs">
      <div className="border-b border-line pb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-ink flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-accent" />
            <span>{t('Tài khoản thanh toán')}</span>
          </h2>
          <p className="text-[12.5px] text-ink-muted mt-1">
            {t('Lưu sẵn phương thức/ngân hàng VNPay ưa dùng để chọn nhanh khi thanh toán.')}
          </p>
        </div>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="px-3 h-9 rounded-md bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t('Thêm')}
          </button>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-md bg-accent-soft p-3 text-[12px] text-ink-muted">
        <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <p>
          {t('Chúng tôi')} <b>{t('không lưu số thẻ, mật khẩu hay mã xác thực (OTP)')}</b>{t('. Bạn chỉ lưu lựa chọn phương thức; việc nhập thông tin thẻ vẫn diễn ra an toàn trên cổng VNPay.')}
        </p>
      </div>

      {adding && (
        <form onSubmit={handleCreate} className="rounded-lg border border-line p-4 space-y-3">
          <div>
            <label className="block text-[12px] font-semibold text-ink-muted mb-1">{t('Phương thức / ngân hàng *')}</label>
            <select
              value={form.bankCode}
              onChange={(e) => setForm((f) => ({ ...f, bankCode: e.target.value }))}
              className={inputClass}
            >
              <option value="">{t('-- Chọn --')}</option>
              {options.map((o) => (
                <option key={o.bankCode} value={o.bankCode}>
                  {o.bankName}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">{t('Tên gợi nhớ')}</label>
              <input
                type="text"
                maxLength={100}
                value={form.label}
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                placeholder={t('VD: Thẻ lương, thẻ Visa cá nhân')}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-ink-muted mb-1">{t('4 số cuối thẻ (không bắt buộc)')}</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={form.last4}
                onChange={(e) => setForm((f) => ({ ...f, last4: e.target.value.replace(/\D/g, '') }))}
                placeholder="1234"
                className={inputClass}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-[12.5px] text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.makeDefault}
              onChange={(e) => setForm((f) => ({ ...f, makeDefault: e.target.checked }))}
            />
            {t('Đặt làm mặc định')}
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 h-9 rounded-md bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold transition cursor-pointer disabled:opacity-60"
            >
              {saving ? t('Đang lưu...') : t('Lưu')}
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="px-4 h-9 rounded-md border border-line text-ink-muted text-[12.5px] font-bold hover:text-ink transition cursor-pointer"
            >
              {t('Hủy')}
            </button>
          </div>
        </form>
      )}

      {error && <p className="text-[13px] text-danger">{error}</p>}
      {loading && <p className="text-[13px] text-ink-muted">{t('Đang tải...')}</p>}
      {!loading && methods.length === 0 && !adding && (
        <p className="py-6 text-center text-[13px] text-ink-muted">{t('Bạn chưa lưu tài khoản thanh toán nào.')}</p>
      )}

      <div className="space-y-3">
        {methods.map((m) => (
          <div key={m.id} className="rounded-lg border border-line p-3.5 flex flex-wrap items-center gap-3">
            <CreditCard className="w-5 h-5 text-accent shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-bold text-ink flex items-center gap-2">
                <span className="truncate">{m.label || m.bankName}</span>
                {m.isDefault && (
                  <span className="text-[10.5px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-accent-soft text-accent">
                    {t('Mặc định')}
                  </span>
                )}
              </p>
              <p className="text-[12px] text-ink-muted truncate">
                {m.bankName}
                {m.last4 ? ` · •••• ${m.last4}` : ''}
              </p>
            </div>
            {!m.isDefault && (
              <button
                type="button"
                onClick={() => handleDefault(m)}
                className="px-2.5 h-8 rounded-md border border-line text-[12px] font-bold text-ink-muted hover:text-accent hover:border-accent transition flex items-center gap-1 cursor-pointer"
              >
                <Star className="w-3.5 h-3.5" />
                {t('Đặt mặc định')}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleDelete(m)}
              className="w-8 h-8 rounded-md border border-line text-ink-muted hover:text-danger hover:border-danger transition flex items-center justify-center cursor-pointer"
              title={t('Xóa')}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
