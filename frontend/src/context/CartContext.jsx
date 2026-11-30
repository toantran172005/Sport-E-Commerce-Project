/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { usePersistentState } from '../hooks/usePersistentState.js';
import { useScopedKey } from '../hooks/useScopedKey.js';
import { useUI } from './UIContext.jsx';
import { useAuth } from './AuthContext.jsx';
import { cartService } from '../services/cartService.js';
import { orderService } from '../services/orderService.js';
import { t } from '../i18n/index.js';

const CartContext = createContext(null);

export const DEFAULT_CART_ITEMS = () => [];

function mapServerCartItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map((it) => ({
    ...it,
    id: it.cartItemId || it.id,
    cartItemId: it.cartItemId || it.id,
    name: it.productName || it.name || '',
    imageUrl: it.imageUrl || it.image,
    stock: it.stock ?? 20,
  }));
}

export function CartProvider({ children }) {
  const { showToast } = useUI();
  const { user } = useAuth();

  const cartKey = useScopedKey('sport_cart');
  const selectedCartKey = useScopedKey('sport_selected_cart');

  const [cart, setCart] = usePersistentState(cartKey, []);
  const [selectedCartItemKeys, setSelectedCartItemKeys] = usePersistentState(selectedCartKey, []);
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  const debounceTimersRef = useRef({});
  const latestCartRef = useRef(cart);
  useEffect(() => {
    latestCartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    const timers = debounceTimersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem('sport_cart');
      localStorage.removeItem('sport_selected_cart');
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const loadAndSync = async () => {
      try {
        let guestItems = [];
        try {
          guestItems = JSON.parse(localStorage.getItem('sport_cart:guest') || '[]');
        } catch {
          guestItems = [];
        }

        let res;
        if (Array.isArray(guestItems) && guestItems.length > 0) {
          const validItems = guestItems.filter((i) => i.variantId);
          if (validItems.length > 0) {
            res = await cartService.syncCart(validItems);
          } else {
            res = await cartService.getCart();
          }
          try {
            localStorage.removeItem('sport_cart:guest');
            localStorage.removeItem('sport_selected_cart:guest');
          } catch {
      /* ignore */
    }
        } else {
          res = await cartService.getCart();
        }

        if (active && res && Array.isArray(res.items)) {
          setCart(mapServerCartItems(res.items));
        }
      } catch {
      /* ignore */
    }
    };

    loadAndSync();
    return () => {
      active = false;
    };
  }, [user, setCart]);

  const getCartItemKey = useCallback((item) => `${item.productId}_${item.variantId || 'def'}`, []);

  const toggleSelectCartItem = useCallback(
    (key) => {
      setSelectedCartItemKeys((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
    },
    [setSelectedCartItemKeys]
  );

  const selectAllCartItems = useCallback(() => {
    setSelectedCartItemKeys(cart.map(getCartItemKey));
  }, [cart, getCartItemKey, setSelectedCartItemKeys]);

  const deselectAllCartItems = useCallback(() => {
    setSelectedCartItemKeys([]);
  }, [setSelectedCartItemKeys]);

  const removeSelectedCartItems = useCallback(async () => {
    const toRemove = cart.filter((item) => selectedCartItemKeys.includes(getCartItemKey(item)));
    setCart((prev) => prev.filter((item) => !selectedCartItemKeys.includes(getCartItemKey(item))));
    setSelectedCartItemKeys([]);

    if (user && toRemove.length > 0) {
      try {
        for (const item of toRemove) {
          if (item.variantId) {
            await cartService.removeItem(item.variantId);
          }
        }
      } catch {
      /* ignore */
    }
    }
  }, [cart, getCartItemKey, selectedCartItemKeys, setCart, setSelectedCartItemKeys, user]);

  const resetTestCart = useCallback(async () => {
    setCart([]);
    setSelectedCartItemKeys([]);
    if (user) {
      try {
        await cartService.clearCart();
      } catch {
      /* ignore */
    }
    }
    showToast(t('Đã làm trống giỏ hàng'));
  }, [setCart, setSelectedCartItemKeys, showToast, user]);

  const reorderOrder = useCallback(
    async (orderId) => {
      const res = await orderService.reorder(orderId);
      if (res?.cart && Array.isArray(res.cart.items)) {
        setCart(mapServerCartItems(res.cart.items));
      }
      const keys = (res?.addedItems || []).map((a) => `${a.productId}_${a.variantId}`);
      if (keys.length > 0) {
        setSelectedCartItemKeys((prev) => Array.from(new Set([...prev, ...keys])));
      }
      return res;
    },
    [setCart, setSelectedCartItemKeys]
  );

  const addToCart = useCallback(
    async (product, quantity = 1, customVariant = null) => {
      const selectedVariant = customVariant || product.selectedVariant || product.variants?.[0] || {};
      const variantId = selectedVariant.id || product.variantId || 1;
      const stock = selectedVariant.stock ?? product.stock ?? 20;

      const existing = cart.find((item) => item.productId === product.id && item.variantId === variantId);
      const currentQty = existing ? existing.quantity : 0;
      if (stock <= 0 || currentQty + quantity > stock) {
        showToast(t('Số lượng yêu cầu vượt quá tồn kho (tối đa: {0})', [stock]), 'error');
        return;
      }

      if (user && variantId) {
        const prevCart = cart;
        const price = selectedVariant.salePrice || selectedVariant.price || product.salePrice || product.basePrice || 0;
        const originalPrice = selectedVariant.price || product.basePrice || price;
        const variantLabel = selectedVariant.size
          ? `${selectedVariant.size}${selectedVariant.color ? ` • ${selectedVariant.color}` : ''}`
          : t('Tiêu chuẩn');

        setCart((prev) => {
          const found = prev.find((item) => item.productId === product.id && item.variantId === variantId);
          if (found) {
            return prev.map((item) =>
              item.productId === product.id && item.variantId === variantId
                ? { ...item, quantity: item.quantity + quantity }
                : item
            );
          }
          return [
            ...prev,
            {
              id: Date.now(),
              productId: product.id,
              variantId,
              name: product.name,
              variant: variantLabel,
              price,
              originalPrice,
              quantity,
              imageUrl: selectedVariant.imageUrl || product.images?.[0]?.imageUrl,
              stock,
            },
          ];
        });

        setSelectedCartItemKeys((prev) => {
          const itemKey = `${product.id}_${variantId}`;
          return prev.includes(itemKey) ? prev : [...prev, itemKey];
        });
        showToast(t('Đã thêm "{0}" vào giỏ hàng', [product.name]));

        try {
          const res = await cartService.addToCart({
            variantId,
            productId: product.id,
            quantity,
          });
          if (res && Array.isArray(res.items)) {
            setCart(mapServerCartItems(res.items));
          }
          return;
        } catch (err) {
          setCart(prevCart);
          showToast(err.message || t('Không thể thêm vào giỏ hàng'), 'error');
          return;
        }
      }

      const price = selectedVariant.salePrice || selectedVariant.price || product.salePrice || product.basePrice;
      const originalPrice = selectedVariant.price || product.basePrice;
      const variantLabel = selectedVariant.size
        ? `${selectedVariant.size}${selectedVariant.color ? ` • ${selectedVariant.color}` : ''}`
        : t('Tiêu chuẩn');

      setCart((prev) => {
        const found = prev.find((item) => item.productId === product.id && item.variantId === variantId);
        if (found) {
          return prev.map((item) =>
            item.productId === product.id && item.variantId === variantId
              ? { ...item, quantity: item.quantity + quantity }
              : item
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            variantId,
            name: product.name,
            variant: variantLabel,
            price,
            originalPrice,
            quantity,
            imageUrl: selectedVariant.imageUrl || product.images?.[0]?.imageUrl,
            stock,
          },
        ];
      });

      setSelectedCartItemKeys((prev) => {
        const itemKey = `${product.id}_${variantId}`;
        return prev.includes(itemKey) ? prev : [...prev, itemKey];
      });
      showToast(t('Đã thêm "{0}" vào giỏ hàng', [product.name]));
    },
    [cart, setCart, setSelectedCartItemKeys, showToast, user]
  );

  const updateCartQuantity = useCallback(
    (productId, delta, variantId = null) => {
      let targetVariantId = variantId;
      let finalQty = 1;

      setCart((prev) => {
        const target = prev.find((item) =>
          variantId !== null && variantId !== undefined
            ? item.productId === productId && item.variantId === variantId
            : item.productId === productId
        );
        if (!target) return prev;

        targetVariantId = target.variantId || variantId;
        const stock = target.stock ?? 999;
        const nextQty = target.quantity + delta;

        if (delta > 0 && nextQty > stock) {
          showToast(t('Số lượng yêu cầu vượt quá tồn kho (tối đa: {0})', [stock]), 'warning');
          finalQty = target.quantity;
          return prev;
        }

        if (nextQty < 1) {
          finalQty = 1;
          return prev;
        }

        finalQty = nextQty;
        return prev.map((item) => {
          const isMatch =
            variantId !== null && variantId !== undefined
              ? item.productId === productId && item.variantId === variantId
              : item.productId === productId;
          if (!isMatch) return item;
          return { ...item, quantity: finalQty };
        });
      });

      if (user && targetVariantId) {
        if (debounceTimersRef.current[targetVariantId]) {
          clearTimeout(debounceTimersRef.current[targetVariantId]);
        }

        debounceTimersRef.current[targetVariantId] = setTimeout(async () => {
          try {
            const currentItem = latestCartRef.current.find(
              (it) => it.variantId === targetVariantId || it.productId === productId
            );
            const qtyToSend = currentItem ? currentItem.quantity : finalQty;
            await cartService.updateQuantity(targetVariantId, qtyToSend);
          } catch (err) {
            console.warn('Lỗi đồng bộ số lượng giỏ hàng:', err?.message);
          } finally {
            delete debounceTimersRef.current[targetVariantId];
          }
        }, 350);
      }
    },
    [setCart, showToast, user]
  );

  const removeFromCart = useCallback(
    async (productId, variantId = null) => {
      const prevCart = cart;
      setCart((prev) =>
        prev.filter((item) => {
          if (variantId) return !(item.productId === productId && item.variantId === variantId);
          return item.productId !== productId;
        })
      );

      if (user && variantId) {
        try {
          const res = await cartService.removeItem(variantId);
          if (res && Array.isArray(res.items)) {
            setCart(mapServerCartItems(res.items));
          }
          return;
        } catch (err) {
          setCart(prevCart);
          showToast(err.message || t('Không thể xóa sản phẩm'), 'error');
          return;
        }
      }
    },
    [cart, setCart, showToast, user]
  );

  const clearCart = useCallback(async () => {
    setCart([]);
    if (user) {
      try {
        await cartService.clearCart();
      } catch {
      /* ignore */
    }
    }
  }, [setCart, user]);

  const cartItemCount = cart.length;
  const cartTotalUnits = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const selectedCartItems = useMemo(
    () => cart.filter((item) => selectedCartItemKeys.includes(getCartItemKey(item))),
    [cart, selectedCartItemKeys, getCartItemKey]
  );
  const selectedCartSubtotal = useMemo(
    () => selectedCartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [selectedCartItems]
  );
  const selectedCartTotalUnits = useMemo(
    () => selectedCartItems.reduce((sum, item) => sum + item.quantity, 0),
    [selectedCartItems]
  );

  const refreshCart = useCallback(async () => {
    if (!user) return;
    try {
      const res = await cartService.getCart();
      if (res && Array.isArray(res.items)) {
        const nextCart = mapServerCartItems(res.items);
        setCart(nextCart);
        const validKeys = new Set(nextCart.map(getCartItemKey));
        setSelectedCartItemKeys((prev) => prev.filter((k) => validKeys.has(k)));
      }
    } catch {
      /* ignore */
    }
  }, [user, setCart, getCartItemKey, setSelectedCartItemKeys]);

  const value = useMemo(
    () => ({
      cart,
      setCart,
      cartItemCount,
      cartTotalUnits,
      cartSubtotal,
      selectedCartItemKeys,
      setSelectedCartItemKeys,
      selectedCartItems,
      selectedCartSubtotal,
      selectedCartTotalUnits,
      getCartItemKey,
      toggleSelectCartItem,
      selectAllCartItems,
      deselectAllCartItems,
      removeSelectedCartItems,
      resetTestCart,
      addToCart,
      reorderOrder,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      appliedCoupon,
      setAppliedCoupon,
      refreshCart,
      loadCart: refreshCart,
    }),
    [
      cart,
      setCart,
      cartItemCount,
      cartTotalUnits,
      cartSubtotal,
      selectedCartItemKeys,
      setSelectedCartItemKeys,
      selectedCartItems,
      selectedCartSubtotal,
      selectedCartTotalUnits,
      getCartItemKey,
      toggleSelectCartItem,
      selectAllCartItems,
      deselectAllCartItems,
      removeSelectedCartItems,
      resetTestCart,
      addToCart,
      reorderOrder,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      appliedCoupon,
      setAppliedCoupon,
      refreshCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error(t('useCart phải được sử dụng bên trong CartProvider'));
  }
  return ctx;
}
