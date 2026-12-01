import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  Heart,
  Bell,
  ShoppingCart,
  ChevronDown,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';
import { useNotification } from '../../context/NotificationContext.jsx';
import { useCatalog } from '../../context/CatalogContext.jsx';
import { useUI } from '../../context/UIContext.jsx';
import { formatCurrency } from '../../utils/formatters.js';
import CategoriesDropdown from './CategoriesDropdown.jsx';
import NotificationsDropdown from './NotificationsDropdown.jsx';
import UserDropdown from './UserDropdown.jsx';
import MobileMenu from './MobileMenu.jsx';
import BrandLogo from '../common/BrandLogo.jsx';
import Avatar from '../common/Avatar.jsx';
import { t } from '../../i18n/index.js';

export default function Header() {
  const { user } = useAuth();
  const { cart } = useCart();
  const { wishlistIds } = useWishlist();
  const { notifications } = useNotification();
  const { products } = useCatalog();
  const {
    isCategoriesOpen,
    setIsCategoriesOpen,
    isNotificationsOpen,
    setIsNotificationsOpen,
    isUserMenuOpen,
    setIsUserMenuOpen,
  } = useUI();

  const [searchTerm, setSearchTerm] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const isWishlistPage = location.pathname === '/wishlist';
  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;
  const searchContainerRef = useRef(null);
  const mobileSearchRef = useRef(null);

  const suggestions = searchTerm.trim()
    ? products
        .filter(
          (p) =>
            p.status === 'ACTIVE' &&
            (p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            p.sportType?.toLowerCase().includes(searchTerm.toLowerCase()))
        )
        .slice(0, 6)
    : [];

  useEffect(() => {
    const handleClickOutside = (e) => {
      const inDesktop = searchContainerRef.current?.contains(e.target);
      const inMobile = mobileSearchRef.current?.contains(e.target);
      if (!inDesktop && !inMobile) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      setIsSearchFocused(false);
      setIsMobileSearchOpen(false);
      navigate(`/products?q=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      navigate('/products');
    }
  };

  // Ô tìm kiếm + gợi ý dùng chung cho desktop (trong thanh header) và mobile (hàng riêng bên dưới)
  const renderSearch = (autoFocus = false) => (
    <>
      <form onSubmit={handleSearchSubmit}>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            autoFocus={autoFocus}
            value={searchTerm}
            onFocus={() => setIsSearchFocused(true)}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t('Tìm vợt cầu lông, giày chạy bộ, bóng đá...')}
            className="w-full h-10 md:h-9.5 pl-9 pr-8 rounded-md bg-page border border-line focus:border-accent focus:bg-surface focus:outline-none text-[13px] text-ink placeholder:text-ink-subtle transition [&::-webkit-search-cancel-button]:appearance-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label={t('Xóa từ khóa')}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-ink-subtle hover:text-ink"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </form>

      {/* Gợi ý: chỉ hiện khi đang focus VÀ đã gõ từ khóa */}
      {isSearchFocused && searchTerm.trim() && (
        <div className="absolute top-[calc(100%+6px)] left-0 right-0 bg-surface rounded-lg shadow-xl border border-line p-3 z-50 animate-in fade-in duration-100 max-h-[60dvh] overflow-y-auto">
          {suggestions.length > 0 ? (
            <div>
              <p className="text-[11px] font-bold text-ink-subtle uppercase tracking-wider mb-1.5">
                {t('Sản phẩm gợi ý')}
              </p>
              <div className="space-y-1">
                {suggestions.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      setIsSearchFocused(false);
                      setIsMobileSearchOpen(false);
                      navigate(`/products/${p.id}`);
                    }}
                    className="px-2.5 py-2 rounded-md hover:bg-surface-2 flex items-center justify-between gap-2 cursor-pointer transition"
                  >
                    <span className="text-[12.5px] font-medium text-ink line-clamp-1 min-w-0">
                      {p.name}
                    </span>
                    <span className="text-[11.5px] font-bold text-accent shrink-0">
                      {formatCurrency(p.salePrice || p.basePrice)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-2 text-center text-[12.5px] text-ink-muted">
              {t('Không tìm thấy sản phẩm phù hợp cho "')}{searchTerm}&quot;
            </div>
          )}
        </div>
      )}
    </>
  );

  const openMobileMenu = () => {
    setIsCategoriesOpen(false);
    setIsNotificationsOpen(false);
    setIsUserMenuOpen(false);
    setIsMobileSearchOpen(false);
    setIsMobileMenuOpen(true);
  };

  return (
    <header className="sticky top-0 z-30 bg-surface shadow-xs border-b border-line">
      {/* Main Header Bar */}
      <div className="relative">
        <div className="max-w-[1360px] mx-auto px-3 sm:px-4 md:px-6 h-[64px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Nút menu (điện thoại + máy tính bảng) */}
          <button
            type="button"
            onClick={openMobileMenu}
            aria-label={t('Mở menu')}
            className="lg:hidden w-10 h-10 -ml-1 rounded-md flex items-center justify-center text-ink hover:bg-surface-2 shrink-0 cursor-pointer"
          >
            <Menu className="w-5.5 h-5.5" />
          </button>

          {/* Brand Logo */}
          <div className="flex items-center gap-3 shrink-0 mr-auto md:mr-0">
            <Link to="/" className="flex items-center gap-3" aria-label={t('Delta Sport - Trang chủ')}>
              <BrandLogo className="h-8 sm:h-10 w-auto" />
              <p className="hidden xl:block border-l border-line pl-3 text-[11px] leading-tight text-ink-subtle font-medium">
                {t('Đồ thể thao cho')}
                <br />
                {t('người chơi thật')}
              </p>
            </Link>
          </div>

          {/* Category Trigger */}
          <button
            type="button"
            onClick={() => {
              setIsCategoriesOpen(!isCategoriesOpen);
              setIsNotificationsOpen(false);
              setIsUserMenuOpen(false);
            }}
            className={`hidden lg:flex px-3.5 py-2 rounded-md text-[13px] font-bold items-center gap-2 transition shrink-0 ${
              isCategoriesOpen
                ? 'bg-accent text-white shadow-xs'
                : 'bg-surface-2 hover:bg-line text-ink'
            }`}
          >
            <Menu className="w-4 h-4" />
            <span>{t('Danh mục')}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                isCategoriesOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {/* Thanh tìm kiếm (từ 768px trở lên; nhỏ hơn dùng icon + hàng tìm kiếm bên dưới) */}
          <div ref={searchContainerRef} className="hidden md:block flex-1 max-w-[480px] relative">
            {renderSearch()}
          </div>

          {/* Right Action Icons */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Nút tìm kiếm (chỉ điện thoại) */}
            <button
              type="button"
              onClick={() => setIsMobileSearchOpen((v) => !v)}
              aria-label={t('Tìm kiếm')}
              className={`md:hidden w-10 h-10 rounded-md flex items-center justify-center transition border cursor-pointer ${
                isMobileSearchOpen
                  ? 'bg-accent-soft border-accent text-accent'
                  : 'bg-surface border-line text-ink-muted hover:bg-surface-2'
              }`}
            >
              <Search className="w-4.5 h-4.5" />
            </button>

            {/* Wishlist & Notifications - ONLY for Logged-in Users */}
            {user && (
              <>
                {/* Wishlist Link (điện thoại: nằm trong menu) */}
                <Link
                  to="/wishlist"
                  title={t('Danh sách yêu thích')}
                  className={`hidden md:flex w-9 h-9 rounded-md items-center justify-center relative transition border ${
                    isWishlistPage
                      ? 'bg-accent-soft border-accent text-accent'
                      : 'bg-surface border-line text-ink-muted hover:bg-surface-2 hover:text-ink'
                  }`}
                >
                  <Heart className="w-4 h-4" />
                  {wishlistIds?.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-accent text-white text-[10px] font-bold flex items-center justify-center leading-none">
                      {wishlistIds.length > 99 ? '99+' : wishlistIds.length}
                    </span>
                  )}
                </Link>

                {/* Notifications Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotificationsOpen(!isNotificationsOpen);
                      setIsCategoriesOpen(false);
                      setIsUserMenuOpen(false);
                    }}
                    title={t('Thông báo')}
                    className={`w-10 h-10 md:w-9 md:h-9 rounded-md flex items-center justify-center relative transition border cursor-pointer ${
                      isNotificationsOpen
                        ? 'bg-accent-soft border-accent text-accent'
                        : 'bg-surface border-line text-ink-muted hover:bg-surface-2 hover:text-ink'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-danger text-white text-[10px] font-bold flex items-center justify-center">
                        {unreadNotifCount}
                      </span>
                    )}
                  </button>
                  <NotificationsDropdown />
                </div>
              </>
            )}

            {/* Cart Icon - Accessible to both Guests and Logged-in Users */}
            <Link
              to="/cart"
              title={t('Giỏ hàng')}
              className="w-10 h-10 md:w-9 md:h-9 rounded-md bg-surface border border-line hover:bg-surface-2 text-ink-muted hover:text-ink flex items-center justify-center relative transition shadow-xs"
            >
              <ShoppingCart className="w-4 h-4" />
              {cart?.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-accent text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {cart.length > 99 ? '99+' : cart.length}
                </span>
              )}
            </Link>

            {/* User Profile Menu or Guest Login */}
            {user ? (
              <div className="relative ml-1 hidden md:block">
                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(!isUserMenuOpen);
                    setIsCategoriesOpen(false);
                    setIsNotificationsOpen(false);
                  }}
                  className="h-9 px-2 rounded-md bg-accent-soft hover:bg-surface-2 border border-line flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Avatar user={user} size={24} />
                  <span className="text-[12px] font-bold text-ink hidden sm:inline max-w-[100px] truncate">
                    {user.fullName?.split(' ').pop() || user.name || t('Tài khoản')}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-ink-muted" />
                </button>
                <UserDropdown />
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-1.5 ml-1">
                <Link
                  to="/login"
                  className="h-9 px-3 rounded-md bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold flex items-center justify-center transition shadow-xs"
                >
                  {t('Đăng nhập')}
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Hàng tìm kiếm trên điện thoại */}
        {isMobileSearchOpen && (
          <div ref={mobileSearchRef} className="md:hidden px-3 sm:px-4 pb-3 relative">
            <div className="relative">{renderSearch(true)}</div>
          </div>
        )}

        {/* Categories Dropdown Container */}
        <CategoriesDropdown />
      </div>

      <MobileMenu open={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />
    </header>
  );
}
