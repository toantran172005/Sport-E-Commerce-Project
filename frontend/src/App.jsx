import { BrowserRouter } from 'react-router-dom';
import AddressModal from './components/address/AddressModal';
import {
  AdminCouponModal,
  AdminOrderModal,
  AdminProductModal,
  AdminCategoryModal,
  AdminBrandModal,
} from './components/admin';
import CancelOrderModal from './components/order/CancelOrderModal';
import ReviewModal from './components/review/ReviewModal';
import VerifyOtpModal from './components/auth/VerifyOtpModal';
import LoginRequiredModal from './components/auth/LoginRequiredModal';
import VnpayQrModal from './components/payment/VnpayQrModal';
import { ErrorModal, ErrorBoundary, Toast, AdminStaffModal, ConfirmModal } from './components/common';
import { AppProviders, useUI } from './context';
import AppRoutes from './routes/AppRoutes';
import MaintenanceGate from './components/common/MaintenanceGate';
import ScrollToTop from './components/common/ScrollToTop';

function GlobalOverlays() {
  const { toastMessage } = useUI();

  return (
    <>
      <VerifyOtpModal />
      <LoginRequiredModal />
      <AddressModal />
      <AdminCouponModal />
      <AdminOrderModal />
      <AdminProductModal />
      <AdminCategoryModal />
      <AdminBrandModal />
      <AdminStaffModal />
      <ConfirmModal />
      <CancelOrderModal />
      <ReviewModal />
      <VnpayQrModal />
      <ErrorModal />
      <Toast message={toastMessage} />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AppProviders>
        <ErrorBoundary>
          <MaintenanceGate>
            <AppRoutes />
          </MaintenanceGate>
          <GlobalOverlays />
        </ErrorBoundary>
      </AppProviders>
    </BrowserRouter>
  );
}
