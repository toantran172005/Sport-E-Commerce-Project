/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useMemo, useCallback, useEffect } from 'react';
import { usePersistentState } from '../hooks/usePersistentState.js';
import { useScopedKey } from '../hooks/useScopedKey.js';
import { useUI } from './UIContext.jsx';
import { useAuth } from './AuthContext.jsx';
import { wishlistService } from '../services/wishlistService.js';
import { t } from '../i18n/index.js';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { showToast } = useUI();
  const { user } = useAuth();
  const wishlistKey = useScopedKey('sport_wishlist');
  const [wishlistIds, setWishlistIds] = usePersistentState(wishlistKey, []);

  useEffect(() => {
    try {
      localStorage.removeItem('sport_wishlist');
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    wishlistService
      .getWishlistIds()
      .then((ids) => {
        if (active && Array.isArray(ids)) {
          setWishlistIds(ids);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, setWishlistIds]);

  const toggleWishlist = useCallback(
    async (productId) => {
      const numId = Number(productId);
      const exists = wishlistIds.includes(numId);
      const nextAdded = !exists;

      setWishlistIds((prev) =>
        nextAdded ? (prev.includes(numId) ? prev : [...prev, numId]) : prev.filter((id) => id !== numId)
      );
      showToast(nextAdded ? t('Đã thêm vào danh sách yêu thích') : t('Đã xóa khỏi danh sách yêu thích'));

      if (user) {
        try {
          await wishlistService.toggleWishlist(numId);
        } catch (err) {
          setWishlistIds((prev) =>
            exists ? (prev.includes(numId) ? prev : [...prev, numId]) : prev.filter((id) => id !== numId)
          );
          showToast(err.message || t('Không thể cập nhật danh sách yêu thích'), 'error');
        }
      }
    },
    [wishlistIds, setWishlistIds, showToast, user]
  );

  const isInWishlist = useCallback((productId) => wishlistIds.includes(Number(productId)), [wishlistIds]);

  const refreshWishlist = useCallback(async () => {
    if (!user) return;
    try {
      const ids = await wishlistService.getWishlistIds();
      if (Array.isArray(ids)) {
        setWishlistIds(ids);
      }
    } catch {
      /* ignore */
    }
  }, [user, setWishlistIds]);

  const value = useMemo(
    () => ({
      wishlistIds,
      setWishlistIds,
      toggleWishlist,
      isInWishlist,
      refreshWishlist,
    }),
    [wishlistIds, setWishlistIds, toggleWishlist, isInWishlist, refreshWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error(t('useWishlist phải được sử dụng bên trong WishlistProvider'));
  }
  return ctx;
}
