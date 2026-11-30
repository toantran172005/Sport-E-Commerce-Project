import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { userService } from '../../services/userService.js';
import { t } from '../../i18n/index.js';

const RESEND_SECONDS = 60;

/**
 * Hộp thoại đổi email / số điện thoại gồm 2 bước:
 *  1) nhập giá trị mới → hệ thống gửi mã xác thực (OTP) về email
 *     (đổi email: gửi tới email MỚI; đổi số điện thoại: gửi tới email HIỆN TẠI)
 *  2) nhập mã OTP → lưu thay đổi.
 */
export default function ChangeContactModal({ type, currentEmail, onClose, onDone }) {
  const isEmail = type === 'email';
  const [step, setStep] = useState(1);
  const [value, setValue] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const normalized = isEmail ? value.trim().toLowerCase() : value.replace(/\s+/g, '');

  const validate = () => {
    if (isEmail) {
      if (!normalized) return t('Vui lòng nhập email mới');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return t('Email chưa đúng định dạng');
    } else {
      if (!normalized) return t('Vui lòng nhập số điện thoại mới');
      if (!/^[0-9]{9,15}$/.test(normalized)) return t('Số điện thoại chỉ gồm chữ số (9 đến 15 số)');
    }
    return '';
  };

  const sendCode = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (isEmail) await userService.requestChangeEmail(normalized);
      else await userService.requestChangePhone(normalized);
      setStep(2);
      setOtp('');
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(err.message || t('Chưa gửi được mã xác thực, vui lòng thử lại'));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e) => {
    e.preventDefault();
    if (!/^[0-9]{4,8}$/.test(otp.trim())) {
      setError(t('Mã xác thực (OTP) gồm các chữ số, bạn kiểm tra lại trong email nhé'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const updated = isEmail
        ? await userService.confirmChangeEmail({ newEmail: normalized, otp: otp.trim() })
        : await userService.confirmChangePhone({ newPhoneNumber: normalized, otp: otp.trim() });
      onDone(updated, isEmail ? t('Đã đổi email thành công') : t('Đã đổi số điện thoại thành công'));
    } catch (err) {
      setError(err.message || t('Chưa đổi được, vui lòng thử lại'));
    } finally {
      setBusy(false);
    }
  };

  const title = isEmail ? t('Đổi email') : t('Đổi số điện thoại');
  const sentTo = isEmail ? normalized : currentEmail;
  const inputCls =
    'w-full h-10 px-3.5 rounded-md bg-page border border-line text-[13px] text-ink focus:outline-none focus:border-accent';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-surface rounded-xl w-full max-w-md shadow-2xl border border-line text-ink">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <h3 className="text-[15px] font-bold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Đóng')}
            className="w-8 h-8 rounded-md bg-surface-2 hover:bg-surface-3 text-ink-muted flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 1 ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCode();
            }}
            className="p-5 space-y-3.5"
          >
            <div>
              <label className="block text-[12.5px] font-bold mb-1.5">
                {isEmail ? t('Email mới') : t('Số điện thoại mới')}
              </label>
              <input
                type={isEmail ? 'email' : 'tel'}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                autoFocus
                placeholder={isEmail ? 'vidu@email.com' : '0901234567'}
                className={inputCls}
              />
            </div>
            <p className="text-[12px] text-ink-muted leading-relaxed">
              {isEmail
                ? t('Chúng tôi sẽ gửi mã xác thực (OTP) tới email mới để bạn xác nhận đây đúng là email của mình.')
                : t('Chúng tôi sẽ gửi mã xác thực (OTP) tới email hiện tại của bạn ({0}) để xác nhận bạn là chủ tài khoản.', [currentEmail || t('email đăng ký')])}
            </p>
            {error && <p className="text-[12.5px] text-danger font-medium">{error}</p>}
            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-surface border border-line hover:bg-surface-2 text-[12.5px] font-bold cursor-pointer"
              >
                {t('Hủy')}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold disabled:opacity-60 cursor-pointer"
              >
                {busy ? t('Đang gửi...') : t('Gửi mã xác thực')}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={confirm} className="p-5 space-y-3.5">
            <p className="text-[12.5px] text-ink-muted leading-relaxed">
              {t('Mã xác thực (OTP) đã được gửi tới')} <strong className="text-ink">{sentTo}</strong>{t('. Mã có hiệu lực trong 15 phút, bạn nhớ kiểm tra cả mục thư rác nếu chưa thấy.')}
            </p>
            <div>
              <label className="block text-[12.5px] font-bold mb-1.5">{t('Mã xác thực (OTP)')}</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                autoFocus
                className={`${inputCls} tracking-[6px] text-center font-bold`}
              />
            </div>
            <p className="text-[12px] text-ink-muted">
              {isEmail ? t('Email mới') : t('Số điện thoại mới')}: <strong className="text-ink">{normalized}</strong>
            </p>
            {error && <p className="text-[12.5px] text-danger font-medium">{error}</p>}
            <div className="flex items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                onClick={sendCode}
                disabled={busy || cooldown > 0}
                className="text-[12.5px] font-bold text-accent disabled:text-ink-subtle cursor-pointer disabled:cursor-not-allowed"
              >
                {cooldown > 0 ? t('Gửi lại mã sau {0}s', [cooldown]) : t('Gửi lại mã')}
              </button>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setError('');
                  }}
                  className="px-4 py-2 rounded-lg bg-surface border border-line hover:bg-surface-2 text-[12.5px] font-bold cursor-pointer"
                >
                  {t('Quay lại')}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold disabled:opacity-60 cursor-pointer"
                >
                  {busy ? t('Đang xác nhận...') : t('Xác nhận')}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
