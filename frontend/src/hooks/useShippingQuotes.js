import { useState, useEffect, useCallback, useMemo } from 'react';
import { shippingService, DEFAULT_SHIPPING_PROVIDERS } from '../services/shippingService.js';
import { calculateShippingFee, calculateEstimatedDeliveryDate } from '../utils/shippingQuote.js';
import useStoreSettings from './useStoreSettings.js';

/**
 * Hook tính toán báo giá vận chuyển trực tiếp 0ms, không phụ thuộc API mạng.
 * @param {Object} params - { addressId, city, subTotal }
 * @returns {{ providers: Array, quotes: Object, isLoading: boolean, error: Error|null, refresh: Function }}
 */
export function useShippingQuotes({ city, subTotal } = {}) {
  const { freeShipThreshold } = useStoreSettings();
  const [providers, setProviders] = useState(DEFAULT_SHIPPING_PROVIDERS);

  useEffect(() => {
    let isMounted = true;
    shippingService.getShippingProviders().then((res) => {
      if (isMounted && Array.isArray(res) && res.length > 0) {
        setProviders(res);
      }
    }).catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const quotes = useMemo(() => {
    const quotesMap = {};
    for (const p of providers) {
      const code = (p.code || 'GHN').toUpperCase();
      const fee = calculateShippingFee(code, city, subTotal);
      const est = calculateEstimatedDeliveryDate(code, city);
      quotesMap[code] = {
        providerCode: code,
        shippingFee: fee,
        estimatedDeliveryDate: est.estimatedDeliveryDate,
        formattedDeliveryDate: est.formattedDeliveryDate,
        source: 'client',
      };
    }
    return quotesMap;
    // freeShipThreshold: đổi ngưỡng miễn phí ship trong Cài đặt thì báo giá phải tính lại
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providers, city, subTotal, freeShipThreshold]);

  const refresh = useCallback(() => {
    shippingService.invalidateShippingCache();
  }, []);

  return {
    providers,
    quotes,
    isLoading: false,
    error: null,
    refresh,
  };
}

export default useShippingQuotes;
