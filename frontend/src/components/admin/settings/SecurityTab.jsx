import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Card, Field, SaveButton, inputClass } from './ui.jsx';
import useSaveSettings from './useSaveSettings.js';
import { t } from '../../../i18n/index.js';

export default function SecurityTab({ settings, onSaved }) {
  const { save, saving } = useSaveSettings(onSaved);
  const [maxFailures, setMaxFailures] = useState(String(settings.loginMaxFailures ?? 5));
  const [lockMinutes, setLockMinutes] = useState(String(settings.loginLockMinutes ?? 15));

  return (
    <Card
      icon={ShieldCheck}
      title={t('Khóa đăng nhập khi nhập sai mật khẩu')}
      description={t('Chống dò mật khẩu theo từng tài khoản (kể cả khi kẻ xấu đổi địa chỉ IP). Tài khoản tự mở lại khi hết thời gian khóa.')}
      footer={
        <SaveButton
          saving={saving}
          onClick={() =>
            save(
              { loginMaxFailures: Number(maxFailures), loginLockMinutes: Number(lockMinutes) },
              t('Đã lưu chính sách đăng nhập'),
            )
          }
        />
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label={t('Số lần nhập sai tối đa')} hint={t('Từ 3 đến 20 lần liên tiếp.')}>
          <input
            type="number"
            min="3"
            max="20"
            className={inputClass}
            value={maxFailures}
            onChange={(e) => setMaxFailures(e.target.value)}
          />
        </Field>
        <Field label={t('Thời gian khóa (phút)')} hint={t('Từ 1 đến 1440 phút (24 giờ).')}>
          <input
            type="number"
            min="1"
            max="1440"
            className={inputClass}
            value={lockMinutes}
            onChange={(e) => setLockMinutes(e.target.value)}
          />
        </Field>
      </div>
      <p className="text-[12px] text-ink-muted">
        {t('Người bị khóa vẫn đặt lại được mật khẩu bằng chức năng "Quên mật khẩu". Thay đổi áp dụng cho các lần đăng nhập sau.')}
      </p>
    </Card>
  );
}
