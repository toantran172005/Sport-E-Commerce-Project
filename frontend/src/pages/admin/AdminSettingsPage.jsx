import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Settings,
  Moon,
  Sun,
  Palette,
  Store,
  Megaphone,
  UserRound,
  KeyRound,
  MonitorSmartphone,
  ShieldCheck,
  Activity,
  ScrollText,
} from 'lucide-react';
import { useAuth, useTheme, useUI } from '@/context';
import AdminLayout from '../../layouts/AdminLayout';
import settingsService from '../../services/settingsService.js';
import { Card, Switch } from '../../components/admin/settings/ui.jsx';
import StoreTab from '../../components/admin/settings/StoreTab.jsx';
import MaintenanceTab from '../../components/admin/settings/MaintenanceTab.jsx';
import SecurityTab from '../../components/admin/settings/SecurityTab.jsx';
import SystemStatusTab from '../../components/admin/settings/SystemStatusTab.jsx';
import AuditLogTab from '../../components/admin/settings/AuditLogTab.jsx';
import { t } from '../../i18n/index.js';

// Các trang tài khoản dùng chung với khu vực khách hàng, tải khi mở tab
const ProfilePage = lazy(() => import('../client/account/ProfilePage'));
const ChangePasswordPage = lazy(() => import('../client/account/ChangePasswordPage'));
const DevicesPage = lazy(() => import('../client/account/DevicesPage'));

const TABS = [
  { id: 'appearance', label: t('Giao diện'), icon: Palette, group: 'Chung' },
  { id: 'store', label: t('Cửa hàng & bán hàng'), icon: Store, group: 'Chung', adminOnly: true },
  { id: 'maintenance', label: t('Bảo trì & thông báo'), icon: Megaphone, group: 'Chung', adminOnly: true },
  { id: 'profile', label: t('Hồ sơ của tôi'), icon: UserRound, group: t('Tài khoản') },
  { id: 'password', label: t('Đổi mật khẩu'), icon: KeyRound, group: t('Tài khoản') },
  { id: 'devices', label: t('Thiết bị đăng nhập'), icon: MonitorSmartphone, group: t('Tài khoản') },
  { id: 'security', label: t('Khóa đăng nhập'), icon: ShieldCheck, group: t('Hệ thống'), adminOnly: true },
  { id: 'status', label: t('Trạng thái kết nối'), icon: Activity, group: t('Hệ thống'), adminOnly: true },
  { id: 'audit', label: t('Nhật ký thao tác'), icon: ScrollText, group: t('Hệ thống'), adminOnly: true },
];

function AppearanceTab() {
  const { isDarkMode, toggleDarkMode } = useTheme();
  return (
    <Card
      icon={isDarkMode ? Moon : Sun}
      title={t('Giao diện')}
      description={t('Chuyển giữa giao diện Sáng và Tối, áp dụng cho toàn bộ hệ thống trên trình duyệt này')}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={`w-9 h-9 rounded-md flex items-center justify-center ${
              isDarkMode ? 'bg-accent/20 text-accent' : 'bg-amber-500/20 text-amber-500'
            }`}
          >
            {isDarkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </span>
          <span className="text-[13px] font-bold text-ink">{isDarkMode ? t('Giao diện Tối') : t('Giao diện Sáng')}</span>
        </div>
        <Switch checked={isDarkMode} onChange={toggleDarkMode} label={t('Giao diện tối')} />
      </div>
    </Card>
  );
}

export default function AdminSettingsPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useUI();
  const [params, setParams] = useSearchParams();

  const visibleTabs = TABS.filter((t) => isAdmin || !t.adminOnly);
  const requested = params.get('tab');
  const active = visibleTabs.find((t) => t.id === requested) || visibleTabs[0];

  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let alive = true;
    settingsService
      .getAdminSettings()
      .then((data) => alive && setSettings(data))
      .catch(() => {
        if (alive) {
          setLoadError(true);
          showToast(t('Không tải được cài đặt cửa hàng, vui lòng thử lại'), 'error');
        }
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const selectTab = useCallback((id) => setParams({ tab: id }, { replace: true }), [setParams]);

  const groups = [...new Set(visibleTabs.map((t) => t.group))];

  const needsSettings = ['store', 'maintenance', 'security'].includes(active.id);

  let content;
  if (needsSettings && !settings) {
    content = (
      <p className="text-[13px] text-ink-muted">
        {loadError ? t('Không tải được cài đặt. Hãy tải lại trang.') : t('Đang tải cài đặt...')}
      </p>
    );
  } else {
    switch (active.id) {
      case 'appearance':
        content = <AppearanceTab />;
        break;
      case 'store':
        content = <StoreTab settings={settings} onSaved={setSettings} />;
        break;
      case 'maintenance':
        content = <MaintenanceTab settings={settings} onSaved={setSettings} />;
        break;
      case 'security':
        content = <SecurityTab settings={settings} onSaved={setSettings} />;
        break;
      case 'status':
        content = <SystemStatusTab />;
        break;
      case 'audit':
        content = <AuditLogTab />;
        break;
      case 'profile':
        content = <ProfilePage />;
        break;
      case 'password':
        content = <ChangePasswordPage />;
        break;
      case 'devices':
        content = <DevicesPage />;
        break;
      default:
        content = null;
    }
  }

  return (
    <AdminLayout searchPlaceholder={t('Tìm kiếm cấu hình hệ thống...')}>
      <div className="space-y-6 text-ink">
        <h1 className="text-[20px] font-extrabold text-ink flex items-center gap-2">
          <Settings className="w-6 h-6 text-accent" />
          <span>{t('Cài Đặt')}</span>
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
          <nav className="bg-surface rounded-lg border border-line p-3 shadow-xs space-y-3 lg:sticky lg:top-24">
            {groups.map((group) => (
              <div key={group}>
                <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-ink-subtle">{group}</p>
                <ul className="space-y-0.5">
                  {visibleTabs
                    .filter((t) => t.group === group)
                    .map((t) => {
                      const Icon = t.icon;
                      const on = t.id === active.id;
                      return (
                        <li key={t.id}>
                          <button
                            type="button"
                            onClick={() => selectTab(t.id)}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-bold text-left transition cursor-pointer ${
                              on ? 'bg-accent-soft text-accent' : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{t.label}</span>
                          </button>
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}
          </nav>

          <div className="min-w-0">
            <Suspense fallback={<p className="text-[13px] text-ink-muted">{t('Đang tải...')}</p>}>{content}</Suspense>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
