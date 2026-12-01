import { Link } from "react-router-dom";
import {
  User,
  Package,
  MapPin,
  Heart,
  Store,
  LogOut,
  Sun,
  Moon,
} from "lucide-react";
import { useAuth, useOrder, useWishlist, useUI, useTheme } from '@/context';
import { useLogout } from "../../hooks/useLogout.js";
import Avatar from "../common/Avatar.jsx";
import LanguageSwitcher from "../common/LanguageSwitcher.jsx";
import { getDefaultAdminPath, ROLE_LABELS_VI } from "../../utils/permissions.js";
import { t } from '../../i18n/index.js';

export default function UserDropdown() {
  const { user } = useAuth();
  const { orders } = useOrder();
  const { wishlistIds } = useWishlist();
  const { isUserMenuOpen, setIsUserMenuOpen } = useUI();
  const { isDarkMode, toggleDarkMode } = useTheme();
  const logout = useLogout();

  if (!isUserMenuOpen) return null;

  const handleLogout = () => {
    setIsUserMenuOpen(false);
    logout();
  };

  const displayName = user?.fullName || user?.name || t('Khách hàng');
  const displayEmail = user?.email || "khach@deltasport.vn";
  const isAdmin = user?.role === "ADMIN" || user?.role === "STAFF";

  return (
    <>
      <div
        className="fixed inset-0 z-40"
        onClick={() => setIsUserMenuOpen(false)}
      />

      <div className="absolute right-0 top-[calc(100%+8px)] w-70 bg-surface rounded-lg shadow-xl border border-line z-50 overflow-hidden animate-in fade-in duration-150 text-ink">
        {/* User profile header */}
        <div className="p-4 border-b border-line flex items-center gap-3">
          <Avatar user={user} name={displayName} size={40} />
          <div className="min-w-0">
            <h4 className="text-[14px] font-bold text-ink truncate">
              {displayName}
            </h4>
            <p className="text-[11.5px] text-ink-muted truncate">
              {displayEmail}
            </p>
            {isAdmin && (
              <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-accent-soft text-accent text-[10.5px] font-bold">
                {ROLE_LABELS_VI[user?.role] || t('Quản trị viên')}
              </span>
            )}
          </div>
        </div>

        {/* Menu links */}
        <div className="p-2 space-y-1">
          <Link
            to="/account/profile"
            onClick={() => setIsUserMenuOpen(false)}
            className="flex items-center justify-between px-3 py-2 rounded-md text-[13px] font-semibold text-ink hover:bg-accent-soft hover:text-accent transition"
          >
            <span className="flex items-center gap-2.5">
              <User className="w-4 h-4 text-ink-muted" />
              <span>{t('Hồ sơ cá nhân')}</span>
            </span>
          </Link>

          {!isAdmin && (<>
          <Link
            to="/account/orders"
            onClick={() => setIsUserMenuOpen(false)}
            className="flex items-center justify-between px-3 py-2 rounded-md text-[13px] font-semibold text-ink hover:bg-accent-soft hover:text-accent transition"
          >
            <span className="flex items-center gap-2.5">
              <Package className="w-4 h-4 text-ink-muted" />
              <span>{t('Đơn hàng của tôi')}</span>
            </span>
            <span className="bg-accent text-white text-[10.5px] font-bold px-2 py-0.5 rounded-full">
              {orders.length}
            </span>
          </Link>

          <Link
            to="/account/addresses"
            onClick={() => setIsUserMenuOpen(false)}
            className="flex items-center justify-between px-3 py-2 rounded-md text-[13px] font-semibold text-ink hover:bg-accent-soft hover:text-accent transition"
          >
            <span className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-ink-muted" />
              <span>{t('Sổ địa chỉ nhận hàng')}</span>
            </span>
          </Link>

          <Link
            to="/wishlist"
            onClick={() => setIsUserMenuOpen(false)}
            className="flex items-center justify-between px-3 py-2 rounded-md text-[13px] font-semibold text-ink hover:bg-accent-soft hover:text-accent transition"
          >
            <span className="flex items-center gap-2.5">
              <Heart className="w-4 h-4 text-ink-muted" />
              <span>{t('Danh sách yêu thích')}</span>
            </span>
            <span className="text-[11px] font-bold text-ink-muted">
              {wishlistIds.length}
            </span>
          </Link>
          </>)}

          {/* Lối vào trang quản trị (ADMIN và STAFF) */}
          {isAdmin && (
            <Link
              to={getDefaultAdminPath(user?.role)}
              onClick={() => setIsUserMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 rounded-md text-[13px] font-semibold text-accent bg-accent-soft hover:bg-accent-soft/80 transition"
            >
              <span className="flex items-center gap-2.5">
                <Store className="w-4 h-4" />
                <span>{t('Trang quản trị')}</span>
              </span>
              <span className="text-[10.5px] font-bold">{ROLE_LABELS_VI[user?.role] || ""}</span>
            </Link>
          )}
        </div>

        {/* Theme toggle & Logout */}
        <div className="p-2 border-t border-line space-y-1">
          <button
            type="button"
            onClick={toggleDarkMode}
            className="w-full flex items-center justify-between px-3 py-2 rounded-md text-[12.5px] font-semibold text-ink-muted hover:bg-surface-2 transition cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              {isDarkMode ? (
                <Sun className="w-4 h-4 text-warning" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
              <span>{isDarkMode ? t('Chế độ Sáng') : t('Chế độ Tối')}</span>
            </span>
          </button>

          <LanguageSwitcher className="w-full flex items-center justify-between px-3 py-2 rounded-md text-[12.5px] font-semibold text-ink-muted hover:bg-surface-2 transition cursor-pointer" />

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-[12.5px] font-semibold text-danger hover:bg-danger-soft transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('Đăng xuất')}</span>
          </button>
        </div>
      </div>
    </>
  );
}
