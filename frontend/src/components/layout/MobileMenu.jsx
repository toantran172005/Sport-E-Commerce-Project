import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  X,
  Layers,
  ChevronRight,
  ChevronDown,
  Home,
  ShoppingBag,
  Heart,
  Package,
  MapPin,
  User,
  Store,
  LogOut,
  Sun,
  Moon,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { useAuth, useOrder, useWishlist, useTheme, useCatalog } from '@/context';
import { useLogout } from '../../hooks/useLogout.js';
import { getDefaultAdminPath, ROLE_LABELS_VI } from '../../utils/permissions.js';
import BrandLogo from '../common/BrandLogo.jsx';
import Avatar from '../common/Avatar.jsx';
import LanguageSwitcher from '../common/LanguageSwitcher.jsx';
import { t } from '../../i18n/index.js';

/**
 * Menu trượt từ trái cho điện thoại / máy tính bảng (dưới 1024px).
 * Chứa: danh mục, yêu thích, đơn hàng, tài khoản, chế độ sáng/tối, đăng nhập/đăng xuất.
 */
export default function MobileMenu({ open, onClose }) {
  const { user } = useAuth();
  const { orders } = useOrder();
  const { wishlistIds } = useWishlist();
  const { categoriesList } = useCatalog();
  const { isDarkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();
  const logout = useLogout();

  // Danh mục thu gọn sẵn cho menu gọn; khách bấm vào mới xổ ra (mỗi lần mở menu lại thu gọn)
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  useEffect(() => {
    if (open) setCategoriesExpanded(false);
  }, [open]);

  // Khóa cuộn trang nền + đóng bằng phím Esc khi menu mở
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isBackOffice = user?.role === 'ADMIN' || user?.role === 'STAFF';
  const displayName = user?.fullName || user?.name || t('Khách hàng');

  const go = (to) => {
    onClose();
    navigate(to);
  };

  const handleLogout = () => {
    onClose();
    logout();
  };

  const itemClass =
    'w-full flex items-center justify-between gap-3 px-3 min-h-11 rounded-md text-[14px] font-semibold text-ink hover:bg-accent-soft active:bg-accent-soft transition cursor-pointer text-left';

  return (
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />

      <aside className="absolute left-0 top-0 h-dvh w-[86vw] max-w-[340px] bg-surface text-ink shadow-2xl flex flex-col animate-in slide-in-from-left duration-200">
        <div className="h-16 px-4 border-b border-line flex items-center justify-between shrink-0">
          <Link to="/" onClick={onClose} aria-label={t('Delta Sport - Trang chủ')}>
            <BrandLogo className="h-8 w-auto" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Đóng menu')}
            className="w-10 h-10 rounded-md flex items-center justify-center text-ink-muted hover:bg-surface-2 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-4">
          {user ? (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-surface-2/60 border border-line">
              <Avatar user={user} name={displayName} size={44} />
              <div className="min-w-0">
                <p className="text-[14px] font-bold truncate">{displayName}</p>
                <p className="text-[12px] text-ink-muted truncate">{user.email}</p>
                {isBackOffice && (
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-accent-soft text-accent text-[10.5px] font-bold">
                    {ROLE_LABELS_VI[user.role] || t('Quản trị viên')}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => go('/login')}
                className="h-11 rounded-md bg-accent hover:bg-accent-hover text-white text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {t('Đăng nhập')}
              </button>
              <button
                type="button"
                onClick={() => go('/register')}
                className="h-11 rounded-md border border-accent text-accent text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {t('Đăng ký')}
              </button>
            </div>
          )}

          <nav className="space-y-0.5">
            <button type="button" onClick={() => go('/')} className={itemClass}>
              <span className="flex items-center gap-3">
                <Home className="w-4.5 h-4.5 text-ink-muted" />
                {t('Trang chủ')}
              </span>
            </button>
            <button type="button" onClick={() => go('/products')} className={itemClass}>
              <span className="flex items-center gap-3">
                <ShoppingBag className="w-4.5 h-4.5 text-ink-muted" />
                {t('Tất cả sản phẩm')}
              </span>
            </button>
            {user && !isBackOffice && (
              <>
                <button type="button" onClick={() => go('/wishlist')} className={itemClass}>
                  <span className="flex items-center gap-3">
                    <Heart className="w-4.5 h-4.5 text-ink-muted" />
                    {t('Danh sách yêu thích')}
                  </span>
                  <span className="text-[12px] font-bold text-ink-muted">{wishlistIds.length}</span>
                </button>
                <button type="button" onClick={() => go('/account/orders')} className={itemClass}>
                  <span className="flex items-center gap-3">
                    <Package className="w-4.5 h-4.5 text-ink-muted" />
                    {t('Đơn hàng của tôi')}
                  </span>
                  <span className="bg-accent text-white text-[10.5px] font-bold px-2 py-0.5 rounded-full">
                    {orders.length}
                  </span>
                </button>
                <button type="button" onClick={() => go('/account/addresses')} className={itemClass}>
                  <span className="flex items-center gap-3">
                    <MapPin className="w-4.5 h-4.5 text-ink-muted" />
                    {t('Sổ địa chỉ nhận hàng')}
                  </span>
                </button>
              </>
            )}
            {user && (
              <button type="button" onClick={() => go('/account/profile')} className={itemClass}>
                <span className="flex items-center gap-3">
                  <User className="w-4.5 h-4.5 text-ink-muted" />
                  {t('Hồ sơ cá nhân')}
                </span>
              </button>
            )}
            {isBackOffice && (
              <button
                type="button"
                onClick={() => go(getDefaultAdminPath(user.role))}
                className={`${itemClass} text-accent bg-accent-soft`}
              >
                <span className="flex items-center gap-3">
                  <Store className="w-4.5 h-4.5" />
                  {t('Trang quản trị')}
                </span>
              </button>
            )}
          </nav>

          {categoriesList.length > 0 && (
            <div className="rounded-lg border border-line overflow-hidden">
              <button
                type="button"
                onClick={() => setCategoriesExpanded((v) => !v)}
                aria-expanded={categoriesExpanded}
                aria-controls="mobile-menu-categories"
                className={`${itemClass} rounded-none ${categoriesExpanded ? 'bg-accent-soft text-accent' : ''}`}
              >
                <span className="flex items-center gap-3">
                  <Layers className="w-4.5 h-4.5 text-accent" />
                  {t('Danh mục sản phẩm')}
                  <span className="text-[11px] font-bold text-ink-subtle">({categoriesList.length})</span>
                </span>
                <ChevronDown
                  className={`w-4.5 h-4.5 shrink-0 transition-transform duration-200 ${
                    categoriesExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {categoriesExpanded && (
                <div
                  id="mobile-menu-categories"
                  className="border-t border-line bg-surface-2/40 p-1.5 space-y-0.5 max-h-[45dvh] overflow-y-auto animate-in fade-in slide-in-from-top-1 duration-150"
                >
                  <button type="button" onClick={() => go('/products')} className={`${itemClass} text-accent`}>
                    <span>{t('Xem tất cả sản phẩm')}</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                  {categoriesList.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => go(`/products?categoryId=${cat.id}`)}
                      className={itemClass}
                    >
                      <span className="truncate">{cat.name}</span>
                      <ChevronRight className="w-4 h-4 text-ink-subtle shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-3 border-t border-line space-y-0.5 shrink-0 pb-safe">
          <button type="button" onClick={toggleDarkMode} className={`${itemClass} text-ink-muted`}>
            <span className="flex items-center gap-3">
              {isDarkMode ? <Sun className="w-4.5 h-4.5 text-warning" /> : <Moon className="w-4.5 h-4.5" />}
              {isDarkMode ? t('Chế độ Sáng') : t('Chế độ Tối')}
            </span>
          </button>
          <LanguageSwitcher className={`${itemClass} text-ink-muted`} />
          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className={`${itemClass} text-danger hover:bg-danger-soft`}
            >
              <span className="flex items-center gap-3">
                <LogOut className="w-4.5 h-4.5" />
                {t('Đăng xuất')}
              </span>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
