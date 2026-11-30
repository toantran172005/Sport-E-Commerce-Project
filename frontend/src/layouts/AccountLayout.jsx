import { NavLink, Outlet } from 'react-router-dom';
import {
  User,
  MapPin,
  Lock,
  Package,
  Heart,
  ChevronRight,
  MonitorSmartphone,
  CreditCard,
} from 'lucide-react';
import { useAuth } from '@/context';
import Avatar from '../components/common/Avatar.jsx';
import { t } from '../i18n/index.js';

const NAV_ITEMS = [
  { to: '/account/profile', label: t('Hồ sơ cá nhân'), icon: User },
  { to: '/account/orders', label: t('Đơn mua / Lịch sử'), icon: Package },
  { to: '/account/addresses', label: t('Sổ địa chỉ'), icon: MapPin },
  { to: '/account/payment-methods', label: t('Tài khoản thanh toán'), icon: CreditCard },
  { to: '/account/password', label: t('Đổi mật khẩu'), icon: Lock },
  { to: '/account/devices', label: t('Thiết bị đăng nhập'), icon: MonitorSmartphone },
  { to: '/wishlist', label: t('Sản phẩm yêu thích'), icon: Heart },
];

export default function AccountLayout() {
  const { user } = useAuth();

  return (
    <div className="max-w-[1360px] mx-auto px-4 md:px-6 py-6 md:py-8">
      {/* Mobile Horizontal Tabs */}
      <div className="md:hidden mb-5 overflow-x-auto pb-1 scrollbar-none flex items-center gap-1.5 border-b border-line">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3 py-2 rounded-t-md text-[12.5px] font-bold shrink-0 flex items-center gap-1.5 transition border-b-2 ${
                  isActive
                    ? 'border-accent text-accent bg-accent-soft'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar */}
        <aside className="hidden md:block md:col-span-3 bg-surface rounded-lg border border-line p-4 space-y-4 shadow-2xs">
          {/* User Brief Info */}
          <div className="flex items-center gap-3 pb-3 border-b border-line">
            <Avatar user={user} size={48} />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-extrabold text-ink truncate">
                {user?.fullName || user?.name || t('Khách hàng')}
              </p>
              <p className="text-[11.5px] text-ink-subtle truncate">
                {user?.email || 'user@deltasport.vn'}
              </p>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `px-3 py-2.5 rounded-md text-[13px] font-bold flex items-center justify-between transition ${
                      isActive
                        ? 'bg-accent text-white shadow-2xs'
                        : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
                    }`
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                </NavLink>
              );
            })}
          </nav>
        </aside>

        {/* Right Content Area */}
        <div className="col-span-1 md:col-span-9 min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
