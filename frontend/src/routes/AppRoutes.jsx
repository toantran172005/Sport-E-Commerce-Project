import { lazy, Suspense, useEffect, useRef } from 'react';
import { Route, Routes, Navigate, useParams, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useUI } from '../context';
import { useRequireLogin } from '../hooks/useRequireLogin.js';
import { isLoggingOut } from '../utils/logoutFlag.js';
import { ADMIN_PERMISSIONS, ROLES, getDefaultAdminPath } from '../utils/permissions';
import { t } from '../i18n/index.js';

const ClientLayout = lazy(() => import('../layouts/ClientLayout'));
const AccountLayout = lazy(() => import('../layouts/AccountLayout'));

const HomePage = lazy(() => import('../pages/client/HomePage'));
const CatalogPage = lazy(() => import('../pages/client/CatalogPage'));
const ProductDetailPage = lazy(() => import('../pages/client/ProductDetailPage'));
const CartPage = lazy(() => import('../pages/client/CartPage'));
const CheckoutPage = lazy(() => import('../pages/client/CheckoutPage'));
const PaymentResultPage = lazy(() => import('../pages/client/PaymentResultPage'));
const MockVnPayPage = lazy(() => import('../pages/client/MockVnPayPage'));
const WishlistPage = lazy(() => import('../pages/client/WishlistPage'));

const ProfilePage = lazy(() => import('../pages/client/account/ProfilePage'));
const AddressesPage = lazy(() => import('../pages/client/account/AddressesPage'));
const ChangePasswordPage = lazy(() => import('../pages/client/account/ChangePasswordPage'));
const DevicesPage = lazy(() => import('../pages/client/account/DevicesPage'));
const PaymentMethodsPage = lazy(() => import('../pages/client/account/PaymentMethodsPage'));
const OrderListPage = lazy(() => import('../pages/client/OrderListPage'));
const OrderDetailPage = lazy(() => import('../pages/client/OrderDetailPage'));

const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const VerifyOtpPage = lazy(() => import('../pages/auth/VerifyOtpPage'));
const ForceChangePasswordPage = lazy(() => import('../pages/auth/ForceChangePasswordPage'));

const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'));
const AdminProductsPage = lazy(() => import('../pages/admin/AdminProductsPage'));
const AdminInventoryPage = lazy(() => import('../pages/admin/AdminInventoryPage'));
const AdminOrdersPage = lazy(() => import('../pages/admin/AdminOrdersPage'));
const AdminCouponsPage = lazy(() => import('../pages/admin/AdminCouponsPage'));
const AdminRefundsPage = lazy(() => import('../pages/admin/AdminRefundsPage'));
const AdminReviewsPage = lazy(() => import('../pages/admin/AdminReviewsPage'));
const AdminStaffPage = lazy(() => import('../pages/admin/AdminStaffPage'));
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage'));

const NotFoundPage = lazy(() => import('../pages/common/NotFoundPage'));
const InfoPage = lazy(() => import('../pages/info/InfoPage'));

function RouteLoadingFallback() {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-page">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-accent border-t-transparent animate-spin" />
        <span className="text-[12.5px] font-bold text-ink-muted">{t('Đang tải dữ liệu...')}</span>
      </div>
    </div>
  );
}

function LegacyOrderDetailRedirect() {
  const { id } = useParams();
  return <Navigate to={`/account/orders/${id}`} replace />;
}

function PasswordChangeGate({ children }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (user?.mustChangePassword && pathname !== '/force-change-password') {
    return <Navigate to="/force-change-password" replace />;
  }
  return children;
}

function ForbiddenRedirect({ to, message }) {
  const { showToast } = useUI();
  const hasShownToastRef = useRef(false);

  useEffect(() => {
    if (message && !hasShownToastRef.current) {
      hasShownToastRef.current = true;
      showToast(message, 'error');
    }
  }, [message, showToast]);
  return <Navigate to={to} replace />;
}

function AdminDashboardEntry() {
  const { user } = useAuth();

  if (user?.role === ROLES.STAFF) {
    return <Navigate to="/admin/products" replace />;
  }

  return (
    <RoleRoute permission={ADMIN_PERMISSIONS.DASHBOARD}>
      <AdminDashboardPage />
    </RoleRoute>
  );
}

function RoleRoute({ permission, children }) {
  const { user, can } = useAuth();
  const location = useLocation();

  if (!user) {
    // Vừa bấm Đăng xuất: về /login sạch, không gắn redirect (đăng nhập lại sẽ không bị đẩy vào trang quản trị cũ)
    if (isLoggingOut()) return <Navigate to="/login" replace />;
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (user.role !== ROLES.ADMIN && user.role !== ROLES.STAFF) {
    return (
      <ForbiddenRedirect
        to="/"
        message={t('Tài khoản khách hàng không có quyền truy cập trang quản trị!')}
      />
    );
  }

  if (permission && !can(permission)) {
    return (
      <ForbiddenRedirect
        to={getDefaultAdminPath(user.role)}
        message={t('Bạn không có quyền truy cập chức năng này')}
      />
    );
  }

  return children;
}

/**
 * Khách vãng lai vào trang cần đăng nhập: hỏi có muốn đăng nhập không.
 * Đồng ý → sang /login (đăng nhập xong quay lại đúng trang này). Không đồng ý → quay lại trang trước đó
 * (hoặc về trang chủ nếu mở thẳng bằng đường dẫn), không ép chuyển sang trang đăng nhập.
 */
function LoginGate({ message }) {
  const requireLogin = useRequireLogin();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  useEffect(() => {
    requireLogin(message, {
      onCancel: () => {
        if (window.history.state?.idx > 0) navigate(-1);
        else navigate('/', { replace: true });
      },
    });
  }, [pathname, search, message, navigate, requireLogin]);

  return null;
}

function CustomerRoute({ children, redirect = '/login?redirect=/account/profile' }) {
  const { user } = useAuth();
  if (!user) {
    // Vừa bấm Đăng xuất ngay trên trang này: không hỏi "Yêu cầu đăng nhập", chuyển thẳng sang /login
    if (isLoggingOut()) return <Navigate to="/login" replace />;
    let message = t('Vui lòng đăng nhập để xem trang này');
    if (redirect.includes('checkout')) message = t('Vui lòng đăng nhập để tiến hành đặt hàng');
    else if (redirect.includes('wishlist')) message = t('Vui lòng đăng nhập để xem danh sách yêu thích');
    return <LoginGate message={message} />;
  }
  return children;
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <PasswordChangeGate>
      <Routes>
        {/* Client Storefront Layout Wrapper */}
        <Route element={<ClientLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/home-advance" element={<Navigate to="/" replace />} />
          <Route path="/products" element={<CatalogPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route
            path="/checkout"
            element={
              <CustomerRoute redirect="/login?redirect=/checkout">
                <CheckoutPage />
              </CustomerRoute>
            }
          />
          <Route path="/payment-result" element={<PaymentResultPage />} />
          <Route path="/mock-vnpay" element={<CustomerRoute redirect="/login?redirect=/account/orders"><MockVnPayPage /></CustomerRoute>} />

          {/* Trang thông tin ở chân trang */}
          <Route path="/about" element={<InfoPage slug="about" />} />
          <Route path="/stores" element={<InfoPage slug="stores" />} />
          <Route path="/careers" element={<InfoPage slug="careers" />} />
          <Route path="/privacy" element={<InfoPage slug="privacy" />} />
          <Route path="/policy/returns" element={<InfoPage slug="returns" />} />
          <Route path="/guide/vouchers" element={<InfoPage slug="vouchers" />} />
          <Route path="/guide/payment" element={<InfoPage slug="payment" />} />
          <Route
            path="/wishlist"
            element={
              <CustomerRoute redirect="/login?redirect=/wishlist">
                <WishlistPage />
              </CustomerRoute>
            }
          />

          {/* Account Sub-system (Protected for Logged-in Customer/Admin) */}
          <Route
            path="/account"
            element={
              <CustomerRoute>
                <AccountLayout />
              </CustomerRoute>
            }
          >
            <Route index element={<Navigate to="/account/profile" replace />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="addresses" element={<AddressesPage />} />
            <Route path="vouchers" element={<Navigate to="/account/profile" replace />} />
            <Route path="password" element={<ChangePasswordPage />} />
            <Route path="payment-methods" element={<PaymentMethodsPage />} />
            <Route path="devices" element={<DevicesPage />} />
            <Route path="orders" element={<OrderListPage />} />
            <Route path="orders/:id" element={<OrderDetailPage />} />
          </Route>

          {/* Legacy Order URL Redirects */}
          <Route path="/orders" element={<Navigate to="/account/orders" replace />} />
          <Route path="/orders/:id" element={<LegacyOrderDetailRedirect />} />

          {/* 404 Not Found Fallback within Client Shell */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Auth Routes (Standalone) */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/verify-otp" element={<VerifyOtpPage />} />
        <Route path="/force-change-password" element={<ForceChangePasswordPage />} />

        {/* Admin CMS Routes (Strictly Protected with Granular Role Permissions) */}
        <Route path="/admin" element={<AdminDashboardEntry />} />
        <Route
          path="/admin/products"
          element={
            <RoleRoute permission={ADMIN_PERMISSIONS.PRODUCTS}>
              <AdminProductsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/inventory"
          element={
            <RoleRoute permission={ADMIN_PERMISSIONS.PRODUCTS}>
              <AdminInventoryPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/orders"
          element={
            <RoleRoute permission={ADMIN_PERMISSIONS.ORDERS}>
              <AdminOrdersPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/refunds"
          element={
            <RoleRoute permission={ADMIN_PERMISSIONS.ORDERS}>
              <AdminRefundsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/coupons"
          element={
            <RoleRoute permission={ADMIN_PERMISSIONS.COUPONS}>
              <AdminCouponsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/reviews"
          element={
            <RoleRoute permission={ADMIN_PERMISSIONS.REVIEWS}>
              <AdminReviewsPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/staff"
          element={
            <RoleRoute permission={ADMIN_PERMISSIONS.STAFF}>
              <AdminStaffPage />
            </RoleRoute>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <RoleRoute permission={ADMIN_PERMISSIONS.SETTINGS}>
              <AdminSettingsPage />
            </RoleRoute>
          }
        />
      </Routes>
      </PasswordChangeGate>
    </Suspense>
  );
}
