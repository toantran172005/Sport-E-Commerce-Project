import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, LogOut, Moon, Settings, Store, Sun, User } from 'lucide-react';
import { useAuth, useTheme } from '@/context';
import { useLogout } from '../../hooks/useLogout.js';
import Avatar from '../common/Avatar.jsx';
import LanguageSwitcher from '../common/LanguageSwitcher.jsx';
import { ROLE_LABELS_VI, ADMIN_PERMISSIONS } from '../../utils/permissions.js';
import { t } from '../../i18n/index.js';

/** Card thông tin ở thanh trên của trang quản trị: bấm để mở menu (hồ sơ, xem cửa hàng, giao diện, đăng xuất). */
export default function AdminUserMenu() {
  const { user, can } = useAuth();
  const { isDarkMode, toggleDarkMode } = useTheme();
  const logout = useLogout();
  const [open, setOpen] = useState(false);

  const displayName = user?.fullName || user?.name || t('Quản trị viên');
  const roleLabel = (user?.role && ROLE_LABELS_VI[user.role]) || t('Quản trị viên');
  const canSettings = !can || can(ADMIN_PERMISSIONS.SETTINGS);

  const handleLogout = () => {
    setOpen(false);
    logout();
  };

  const itemClass =
    'w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-semibold text-ink hover:bg-accent-soft hover:text-accent transition cursor-pointer';

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-10 flex items-center gap-2 p-1.5 pr-3 rounded-lg bg-surface-2 hover:bg-surface-2/80 border border-line cursor-pointer transition"
      >
        <Avatar user={user} name={displayName} size={28} />
        <div className="text-left hidden md:block">
          <p className="text-[12px] font-bold text-ink leading-tight line-clamp-1">{displayName}</p>
          <p className="text-[10px] text-accent font-semibold leading-tight">{roleLabel}</p>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-ink-muted transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="absolute right-0 top-[calc(100%+8px)] w-64 bg-surface rounded-lg shadow-xl border border-line z-50 overflow-hidden text-ink"
          >
            <div className="p-4 border-b border-line flex items-center gap-3">
              <Avatar user={user} name={displayName} size={40} />
              <div className="min-w-0">
                <h4 className="text-[14px] font-bold text-ink truncate">{displayName}</h4>
                <p className="text-[11.5px] text-ink-muted truncate">{user?.email}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-accent-soft text-accent text-[10.5px] font-bold">
                  {roleLabel}
                </span>
              </div>
            </div>

            <div className="p-2 space-y-1">
              <Link to="/account/profile" onClick={() => setOpen(false)} className={itemClass}>
                <User className="w-4 h-4 text-ink-muted" />
                <span>{t('Hồ sơ cá nhân')}</span>
              </Link>
              {canSettings && (
                <Link to="/admin/settings" onClick={() => setOpen(false)} className={itemClass}>
                  <Settings className="w-4 h-4 text-ink-muted" />
                  <span>{t('Cài đặt cửa hàng')}</span>
                </Link>
              )}
              <Link to="/" onClick={() => setOpen(false)} className={itemClass}>
                <Store className="w-4 h-4 text-ink-muted" />
                <span>{t('Xem trang cửa hàng')}</span>
              </Link>
            </div>

            <div className="p-2 border-t border-line space-y-1">
              <button type="button" onClick={toggleDarkMode} className={`${itemClass} text-ink-muted`}>
                {isDarkMode ? <Sun className="w-4 h-4 text-warning" /> : <Moon className="w-4 h-4" />}
                <span>{isDarkMode ? t('Chế độ Sáng') : t('Chế độ Tối')}</span>
              </button>
              <LanguageSwitcher className={`${itemClass} justify-between text-ink-muted`} />
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-semibold text-danger hover:bg-danger-soft transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('Đăng xuất')}</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
