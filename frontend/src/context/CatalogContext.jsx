/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useUI } from './UIContext.jsx';
import { couponService } from '../services/couponService.js';
import { productService } from '../services/productService.js';
import { categoryService } from '../services/categoryService.js';
import { brandService } from '../services/brandService.js';
import { reviewService } from '../services/reviewService.js';
import { useLiveRefresh } from '../hooks/useLiveRefresh.js';
import { useAuth } from './AuthContext.jsx';
import { t } from '../i18n/index.js';
const CatalogContext = createContext(null);

// Danh sách sản phẩm công khai (không phụ thuộc người dùng) được lưu tạm trong sessionStorage:
// mở lại trang/F5 hiển thị ngay, rồi làm mới ngầm từ server (stale-while-revalidate).
const PRODUCTS_CACHE_KEY = 'sport_catalog_products_v1';
const PRODUCTS_CACHE_MAX_AGE_MS = 10 * 60 * 1000;

function readProductsCache() {
  try {
    const raw = sessionStorage.getItem(PRODUCTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items) || Date.now() - parsed.savedAt > PRODUCTS_CACHE_MAX_AGE_MS) return null;
    return parsed.items;
  } catch {
    return null;
  }
}

function writeProductsCache(items) {
  try {
    sessionStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), items }));
  } catch {
    /* hết dung lượng hoặc bị chặn: bỏ qua, chỉ mất lợi ích cache */
  }
}

export function CatalogProvider({ children }) {
  const { showToast } = useUI();
  const { isBackOffice } = useAuth();
  const [products, setProducts] = useState(() => readProductsCache() || []);
  const [categoriesList, setCategoriesList] = useState([]);
  const [brandsList, setBrandsList] = useState([]);
  // Bắt đầu ở trạng thái đang tải để lần render đầu hiện skeleton thay vì trang trống
  const [catalogLoading, setCatalogLoading] = useState(() => readProductsCache() === null);
  const [catalogError, setCatalogError] = useState('');
  const [reviews, setReviews] = useState([]);
  const [coupons, setCoupons] = useState([]);

  const hasProductsRef = useRef(false);
  useEffect(() => {
    hasProductsRef.current = products.length > 0;
  }, [products]);

  const refreshCoupons = useCallback(async () => {
    try {
      const list = await couponService.getCoupons();
      if (Array.isArray(list)) {
        setCoupons(list);
      }
    } catch (err) {
      console.warn('Không thể tải danh sách mã giảm giá từ server:', err.message);
    }
  }, []);

  // Danh sách đánh giá cho trang quản trị (đồng bộ số liệu dashboard / badge menu).
  // Chỉ tải cho ADMIN/STAFF: khách không cần và API này rất nặng (nhiều truy vấn tới DB).
  useEffect(() => {
    if (!isBackOffice) {
      setReviews([]);
      return undefined;
    }
    let active = true;
    reviewService
      .getAllReviews()
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : res?.content || res?.items || [];
        setReviews(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isBackOffice]);

  useEffect(() => {
    refreshCoupons();
  }, [refreshCoupons]);

  const refreshCatalogData = useCallback(async () => {
    try {
      // Đã có dữ liệu (từ bộ nhớ tạm hoặc lần tải trước) thì làm mới ngầm, không bật lại skeleton
      if (!hasProductsRef.current) setCatalogLoading(true);
      // Lỗi từng phần KHÔNG được biến thành danh sách rỗng (người dùng tưởng shop hết hàng): giữ dữ liệu cũ + báo lỗi
      const FAILED = Symbol('failed');
      const [cats, brs, prodsRes] = await Promise.all([
        categoryService.getAllFlatCategories().catch(() => FAILED),
        brandService.getBrands().catch(() => FAILED),
        productService.getProducts({ size: 1000 }).catch(() => FAILED),
      ]);

      if (cats !== FAILED) setCategoriesList(cats || []);
      if (brs !== FAILED) setBrandsList(brs || []);
      if (prodsRes !== FAILED) {
        const items = prodsRes.items || prodsRes.content || [];
        setProducts(items);
        writeProductsCache(items);
      }

      const failed = [cats, brs, prodsRes].some((r) => r === FAILED);
      setCatalogError(failed ? t('Không thể tải đầy đủ dữ liệu cửa hàng. Vui lòng thử lại.') : '');
    } catch (err) {
      console.error('Không thể tải dữ liệu Catalog từ backend:', err);
      setCatalogError(t('Không thể tải dữ liệu cửa hàng. Vui lòng thử lại.'));
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalogData();
  }, [refreshCatalogData]);

  // Tồn kho đổi khi có đơn đặt/hủy: tải lại danh sách sản phẩm im lặng, tối đa 1 lần / 30 giây để không gây tải dồn
  const lastProductsRefreshRef = useRef(0);
  const refreshProductsQuiet = useCallback(async () => {
    if (Date.now() - lastProductsRefreshRef.current < 30000) return;
    lastProductsRefreshRef.current = Date.now();
    try {
      const res = await productService.getProducts({ size: 1000 });
      const list = res?.items || res?.content;
      if (Array.isArray(list)) {
        setProducts(list);
        writeProductsCache(list);
      }
    } catch {
      /* giữ dữ liệu cũ */
    }
  }, []);
  useLiveRefresh('orders', refreshProductsQuiet, 1500);

  // Lưới an toàn: quay lại tab sau hơn 2 phút thì làm mới sản phẩm (tồn kho có thể đã đổi do người khác mua)
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt > 120000) {
        hiddenAt = 0;
        refreshProductsQuiet();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [refreshProductsQuiet]);

  const addCategory = useCallback(async (catData) => {
    try {
      const created = await categoryService.createCategory(catData);
      showToast(t('Đã thêm danh mục "{0}" thành công', [created.name || catData.name]), 'success');
      await refreshCatalogData();
      return created;
    } catch (err) {
      showToast(err.message || t('Không thể tạo danh mục'), 'error');
      throw err;
    }
  }, [showToast, refreshCatalogData]);

  const updateCategory = useCallback(async (id, catData) => {
    try {
      const updated = await categoryService.updateCategory(id, catData);
      showToast(t('Đã cập nhật thông tin danh mục'), 'success');
      await refreshCatalogData();
      return updated;
    } catch (err) {
      showToast(err.message || t('Không thể cập nhật danh mục'), 'error');
      throw err;
    }
  }, [showToast, refreshCatalogData]);

  const deleteCategory = useCallback(async (id) => {
    try {
      await categoryService.deleteCategory(id);
      setCategoriesList((prev) => prev.filter((c) => c.id !== id));
      showToast(t('Đã xóa danh mục thành công'), 'success');
    } catch (err) {
      showToast(err.message || t('Không thể xóa danh mục'), 'error');
      throw err;
    }
  }, [showToast]);

  const addBrand = useCallback(async (brandData) => {
    try {
      const created = await brandService.createBrand(brandData);
      showToast(t('Đã thêm thương hiệu "{0}" thành công', [created.name || brandData.name]), 'success');
      await refreshCatalogData();
      return created;
    } catch (err) {
      showToast(err.message || t('Không thể thêm thương hiệu'), 'error');
      throw err;
    }
  }, [showToast, refreshCatalogData]);

  const updateBrand = useCallback(async (id, brandData) => {
    try {
      const updated = await brandService.updateBrand(id, brandData);
      showToast(t('Đã cập nhật thông tin thương hiệu'), 'success');
      await refreshCatalogData();
      return updated;
    } catch (err) {
      showToast(err.message || t('Không thể cập nhật thương hiệu'), 'error');
      throw err;
    }
  }, [showToast, refreshCatalogData]);

  const deleteBrand = useCallback(async (id) => {
    try {
      await brandService.deleteBrand(id);
      setBrandsList((prev) => prev.filter((b) => b.id !== id));
      showToast(t('Đã xóa thương hiệu thành công'), 'success');
    } catch (err) {
      showToast(err.message || t('Không thể xóa thương hiệu'), 'error');
      throw err;
    }
  }, [showToast]);

  const addProduct = useCallback(async (productData) => {
    try {
      const created = await productService.createProduct(productData);
      showToast(t('Đã tạo sản phẩm "{0}" thành công', [created.name || productData.name]), 'success');
      await refreshCatalogData();
      return created;
    } catch (err) {
      showToast(err.message || t('Không thể tạo sản phẩm'), 'error');
      throw err;
    }
  }, [showToast, refreshCatalogData]);

  const updateProduct = useCallback(async (id, productData) => {
    try {
      const updated = await productService.updateProduct(id, productData);
      showToast(t('Đã cập nhật thông tin sản phẩm'), 'success');
      await refreshCatalogData();
      return updated;
    } catch (err) {
      showToast(err.message || t('Không thể cập nhật sản phẩm'), 'error');
      throw err;
    }
  }, [showToast, refreshCatalogData]);

  const updateProductQuick = useCallback(async (productId, newPrice, newStock) => {
    try {
      const prod = products.find((p) => p.id === productId);
      if (!prod) return;
      const updatedBase = Number(newPrice) || prod.basePrice;
      const updatedVariants = (prod.variants || []).map((v) => ({
        ...v,
        price: updatedBase,
        stock: Number.isNaN(Number(newStock)) ? v.stock : Number(newStock),
      }));

      await productService.updateProduct(productId, {
        ...prod,
        basePrice: updatedBase,
        variants: updatedVariants,
      });

      showToast(t('Đã cập nhật giá và tồn kho sản phẩm'), 'success');
      await refreshCatalogData();
    } catch (err) {
      showToast(err.message || t('Không thể cập nhật nhanh sản phẩm'), 'error');
    }
  }, [products, showToast, refreshCatalogData]);

  const setProductStatus = useCallback(async (productId, nextStatus) => {
    try {
      await productService.updateProductStatus(productId, nextStatus);
      const label =
        nextStatus === 'ACTIVE'
          ? t('Đang bán')
          : nextStatus === 'DRAFT'
          ? t('Bản nháp')
          : nextStatus === 'OUT_OF_STOCK'
          ? t('Hết hàng')
          : t('Ngừng kinh doanh');
      showToast(t('Đã chuyển trạng thái sang "{0}"', [label]), 'success');
      await refreshCatalogData();
    } catch (err) {
      showToast(err.message || t('Không thể cập nhật trạng thái'), 'error');
    }
  }, [showToast, refreshCatalogData]);

  const toggleProductStatus = useCallback(async (productId) => {
    const currentProd = products.find((p) => p.id === productId);
    if (!currentProd) return;
    const current = currentProd.status || (currentProd.isActive ? 'ACTIVE' : 'DRAFT');
    const nextStatus = current === 'ACTIVE' ? 'DRAFT' : 'ACTIVE';
    await setProductStatus(productId, nextStatus);
  }, [products, setProductStatus]);

  const deleteProductById = useCallback(async (productId) => {
    try {
      await productService.deleteProduct(productId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      showToast(t('Đã xóa sản phẩm thành công'), 'success');
    } catch (err) {
      showToast(err.message || t('Không thể xóa sản phẩm'), 'error');
    }
  }, [showToast]);

  const addCoupon = useCallback(async (couponData) => {
    const created = await couponService.createCoupon(couponData);
    setCoupons((prev) => [created, ...prev.filter((c) => c.id !== created.id && c.code !== created.code)]);
    showToast(t('Đã tạo mã giảm giá "{0}" thành công', [created.code]), 'success');
    return created;
  }, [showToast]);

  const updateCoupon = useCallback(async (idOrCode, couponData) => {
    const target = coupons.find((c) => c.id === idOrCode || c.code === idOrCode);
    const id = target?.id ?? idOrCode;
    const updated = await couponService.updateCoupon(id, couponData);
    setCoupons((prev) =>
      prev.map((c) => (c.id === id || c.code === idOrCode ? updated : c))
    );
    showToast(t('Đã cập nhật mã giảm giá "{0}"', [updated.code]), 'success');
    return updated;
  }, [coupons, showToast]);

  const deleteCoupon = useCallback(async (idOrCode) => {
    const target = coupons.find((c) => c.id === idOrCode || c.code === idOrCode);
    const id = target?.id ?? idOrCode;
    await couponService.deleteCoupon(id);
    setCoupons((prev) => prev.filter((c) => c.id !== id && c.code !== idOrCode));
    showToast(t('Đã xóa mã giảm giá thành công'), 'success');
  }, [coupons, showToast]);

  const toggleCouponActive = useCallback(async (codeOrId) => {
    const target = coupons.find((c) => c.id === codeOrId || c.code === codeOrId);
    const id = target?.id ?? codeOrId;
    const updated = await couponService.toggleCouponStatus(id);
    setCoupons((prev) =>
      prev.map((c) => (c.id === id || c.code === codeOrId ? updated : c))
    );
    showToast(t('Đã cập nhật trạng thái mã giảm giá'), 'success');
    return updated;
  }, [coupons, showToast]);

  const updateReviewStatus = useCallback((reviewId, newStatus) => {
    setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, status: newStatus } : r)));
    const msg =
      newStatus === 'APPROVED'
        ? t('Đã phê duyệt đánh giá thành công')
        : newStatus === 'REJECTED'
          ? t('Đã ẩn đánh giá khỏi cửa hàng')
          : t('Đã chuyển đánh giá về "Chờ duyệt"');
    showToast(msg, 'success');
  }, [showToast]);

  const replyToReview = useCallback((reviewId, replyText) => {
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              status: 'APPROVED',
              replyText,
              reply: {
                id: Date.now(),
                replyText,
                createdAt: new Date().toISOString(),
                adminName: 'Ban Quản Trị Cửa Hàng',
              },
            }
          : r
      )
    );
    showToast(t('Đã gửi phản hồi và phê duyệt đánh giá thành công!'), 'success');
  }, [showToast]);

  const removeReviewReply = useCallback((reviewId) => {
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? {
              ...r,
              reply: null,
              replyText: '',
              status: 'PENDING',
            }
          : r
      )
    );
    showToast(t('Đã thu hồi phản hồi và chuyển đánh giá về "Chờ duyệt"'), 'success');
  }, [showToast]);

  const value = useMemo(
    () => ({
      products,
      setProducts,
      categoriesList,
      setCategoriesList,
      brandsList,
      setBrandsList,
      catalogLoading,
      catalogError,
      refreshCatalogData,
      reviews,
      setReviews,
      coupons,
      setCoupons,
      refreshCoupons,
      addCategory,
      updateCategory,
      deleteCategory,
      addBrand,
      updateBrand,
      deleteBrand,
      addProduct,
      updateProduct,
      updateProductQuick,
      setProductStatus,
      toggleProductStatus,
      deleteProductById,
      addCoupon,
      updateCoupon,
      deleteCoupon,
      toggleCouponActive,
      updateReviewStatus,
      replyToReview,
      removeReviewReply,
    }),
    [
      products,
      categoriesList,
      brandsList,
      catalogLoading,
      catalogError,
      refreshCatalogData,
      reviews,
      coupons,
      refreshCoupons,
      addCategory,
      updateCategory,
      deleteCategory,
      addBrand,
      updateBrand,
      deleteBrand,
      addProduct,
      updateProduct,
      updateProductQuick,
      setProductStatus,
      toggleProductStatus,
      deleteProductById,
      addCoupon,
      updateCoupon,
      deleteCoupon,
      toggleCouponActive,
      updateReviewStatus,
      replyToReview,
      removeReviewReply,
    ]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error(t('useCatalog phải được sử dụng bên trong CatalogProvider'));
  }
  return ctx;
}