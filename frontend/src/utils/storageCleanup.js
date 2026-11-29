import { getCookie, setCookie } from './cookie.js';

export const DEPRECATED_KEYS = Object.freeze([
  'sport_orders',
  'sport_cart_mock',
  'mock_orders',
  'mock_cart',
  'orders_cache',
  'cart_cache',
  'sport_cart',
  'sport_selected_cart',
  'sport_wishlist',
  'sport_user_addresses',
  'sport_staff',
  'isLogin',
  'theme',
]);

export function purgeDeprecatedStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const legacyToken = window.localStorage.getItem('token');
    if (legacyToken) {
      if (!getCookie('token')) {
        setCookie('token', legacyToken, 1);
      }
      window.localStorage.removeItem('token');
    }

    const legacyRefreshToken = window.localStorage.getItem('refreshToken');
    if (legacyRefreshToken) {
      if (!getCookie('refreshToken')) {
        setCookie('refreshToken', legacyRefreshToken, 7);
      }
      window.localStorage.removeItem('refreshToken');
    }

    DEPRECATED_KEYS.forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        /* ignore */
      }
    });
  } catch (e) {
    console.warn('[storage] purge failed:', e);
  }
}

export function cleanMultiUserStorage(currentUserId = null) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    purgeDeprecatedStorage();

    let targetUserId = currentUserId;
    if (!targetUserId) {
      try {
        const rawUser = window.localStorage.getItem('sport_user');
        if (rawUser) {
          const parsed = JSON.parse(rawUser);
          if (parsed?.id) targetUserId = parsed.id;
        }
      } catch {
        /* ignore */
      }
    }

    const allowedSuffix = targetUserId ? String(targetUserId) : null;
    const prefixPatterns = ['sport_cart:', 'sport_selected_cart:', 'sport_wishlist:'];
    const keysToRemove = [];

    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;

      for (const prefix of prefixPatterns) {
        if (key.startsWith(prefix)) {
          const suffix = key.slice(prefix.length);
          if (allowedSuffix) {
            if (suffix !== allowedSuffix && suffix !== 'guest') {
              keysToRemove.push(key);
            }
          } else {
            if (suffix !== 'guest') {
              keysToRemove.push(key);
            }
          }
          break;
        }
      }
    }

    keysToRemove.forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        /* ignore */
      }
    });
  } catch (err) {
    console.warn('[storage] cleanMultiUserStorage error:', err);
  }
}
