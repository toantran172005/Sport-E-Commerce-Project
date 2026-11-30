/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useMemo, useCallback } from 'react';
import { useUI } from './UIContext.jsx';
import { t } from '../i18n/index.js';

const CustomerContext = createContext(null);

export function CustomerProvider({ children }) {
  const { showToast } = useUI();
  const [customers, setCustomers] = useState([]);

  const toggleCustomerStatus = useCallback((customerId) => {
    setCustomers((prev) =>
      prev.map((c) => (c.id === customerId ? { ...c, status: c.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE' } : c))
    );
    showToast(t('Đã cập nhật trạng thái tài khoản'), 'success');
  }, [showToast]);

  const value = useMemo(
    () => ({
      customers,
      setCustomers,
      toggleCustomerStatus,
    }),
    [customers, toggleCustomerStatus]
  );

  return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

export function useCustomer() {
  const ctx = useContext(CustomerContext);
  if (!ctx) {
    throw new Error(t('useCustomer phải được sử dụng bên trong CustomerProvider'));
  }
  return ctx;
}
