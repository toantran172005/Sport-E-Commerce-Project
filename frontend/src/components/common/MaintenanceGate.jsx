import { Link, useLocation } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import useStoreSettings from '../../hooks/useStoreSettings.js';
import { useAuth } from '../../context/AuthContext.jsx';
import SiteBanner from './SiteBanner.jsx';
import { t } from '../../i18n/index.js';

function MaintenancePage({ message, hotline }) {
  return (
    <div className="min-h-dvh bg-page text-ink flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface border border-line rounded-xl p-8 text-center shadow-xs space-y-4">
        <div className="w-14 h-14 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center mx-auto">
          <Wrench className="w-7 h-7" />
        </div>
        <h1 className="text-[20px] font-extrabold">{t('Cửa hàng đang bảo trì')}</h1>
        <p className="text-[14px] text-ink-muted leading-relaxed">{message}</p>
        {hotline && <p className="text-[13px] text-ink-muted">{t('Cần hỗ trợ gấp? Gọi hotline')} <strong className="text-accent">{hotline}</strong></p>}
        <Link to="/login" className="inline-block text-[12.5px] text-ink-subtle hover:text-accent underline underline-offset-2">
          {t('Đăng nhập quản trị')}
        </Link>
      </div>
    </div>
  );
}

/**
 * Khi admin bật bảo trì: khách chỉ thấy trang bảo trì. Trang đăng nhập và /admin vẫn mở
 * (quyền truy cập /admin do RoleRoute kiểm tra), nên admin/nhân viên vẫn vào được để tắt bảo trì.
 */
export default function MaintenanceGate({ children }) {
  const settings = useStoreSettings();
  const { isBackOffice } = useAuth();
  const { pathname } = useLocation();

  const blocked =
    settings.maintenanceEnabled && !isBackOffice && pathname !== '/login' && !pathname.startsWith('/admin');

  if (blocked) {
    return (
      <MaintenancePage
        message={settings.maintenanceMessage || t('Cửa hàng đang bảo trì, vui lòng quay lại sau ít phút.')}
        hotline={settings.hotline}
      />
    );
  }

  return (
    <>
      <SiteBanner />
      {children}
    </>
  );
}
