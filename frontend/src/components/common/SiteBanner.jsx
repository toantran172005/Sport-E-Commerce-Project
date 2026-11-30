import { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Wrench } from 'lucide-react';
import useStoreSettings from '../../hooks/useStoreSettings.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { t } from '../../i18n/index.js';

const BANNER_STYLES = {
  INFO: 'bg-accent text-white',
  SUCCESS: 'bg-emerald-600 text-white',
  WARNING: 'bg-amber-500 text-white',
};

const DISMISS_KEY = 'site_banner_dismissed';

function readDismissed() {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) || '';
  } catch {
    return '';
  }
}

/** Dải thông báo trên đầu trang (admin bật trong Cài đặt) + nhắc admin khi đang bật bảo trì. */
export default function SiteBanner() {
  const settings = useStoreSettings();
  const { isBackOffice } = useAuth();
  const [dismissed, setDismissed] = useState(readDismissed);

  const showMaintenanceNotice = settings.maintenanceEnabled && isBackOffice;
  const text = (settings.bannerText || '').trim();
  const showBanner = settings.bannerEnabled && text && dismissed !== text;

  if (!showMaintenanceNotice && !showBanner) return null;

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, text);
    } catch {
      /* bỏ qua: chỉ là tiện ích ẩn thông báo */
    }
    setDismissed(text);
  };

  return (
    <div>
      {showMaintenanceNotice && (
        <div className="bg-amber-500 text-white text-[12.5px] font-bold px-4 py-2 flex items-center justify-center gap-2 text-center">
          <Wrench className="w-4 h-4 shrink-0" />
          <span>{t('Chế độ bảo trì đang BẬT: khách hàng không vào được cửa hàng, chỉ quản trị và nhân viên dùng được.')}</span>
          <Link to="/admin/settings?tab=maintenance" className="underline underline-offset-2">
            {t('Tắt bảo trì')}
          </Link>
        </div>
      )}
      {showBanner && (
        <div
          className={`${BANNER_STYLES[settings.bannerType] || BANNER_STYLES.INFO} text-[12.5px] font-bold px-4 py-2 flex items-center justify-center gap-3 text-center`}
        >
          <span>{text}</span>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t('Ẩn thông báo')}
            className="shrink-0 opacity-80 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
