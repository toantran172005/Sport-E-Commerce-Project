import { useCallback, useState } from 'react';
import { useUI } from '@/context';
import settingsService from '../../../services/settingsService.js';
import { setStoreSettingsCache } from '../../../hooks/useStoreSettings.js';
import { t } from '../../../i18n/index.js';

/** Gửi một phần cài đặt lên máy chủ, báo kết quả bằng thông báo nhỏ và cập nhật giao diện ngay. */
export default function useSaveSettings(onSaved) {
  const { showToast } = useUI();
  const [saving, setSaving] = useState(false);

  const save = useCallback(
    async (payload, successMessage = t('Đã lưu cài đặt')) => {
      setSaving(true);
      try {
        const saved = await settingsService.update(payload);
        setStoreSettingsCache(saved);
        onSaved?.(saved);
        showToast(successMessage, 'success');
        return true;
      } catch (err) {
        showToast(err?.message || t('Chưa lưu được cài đặt, vui lòng thử lại'), 'error');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [onSaved, showToast],
  );

  return { save, saving };
}
