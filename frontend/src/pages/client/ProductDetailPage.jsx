import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  Heart,
  ShoppingCart,
  ShieldCheck,
  RefreshCw,
  Star,
  Check,
  Truck,
  Sparkles,
  MessageSquare,
} from 'lucide-react';
import { ProductCard, ProductGallery, ProductVariants } from '../../components/product';
import { ReviewList } from '../../components/review';
import { Skeleton } from '../../components/common';
import { productService } from '../../services/productService.js';
import { reviewService } from '../../services/reviewService.js';
import { useCatalog, useCart, useWishlist, useUI, useAuth } from '@/context';
import { formatCurrency } from '../../utils/formatters.js';
import { useRequireLogin } from '../../hooks/useRequireLogin.js';
import { t } from '../../i18n/index.js';

export default function ProductDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { products } = useCatalog();
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { showToast, openModal } = useUI();
  const { user } = useAuth();
  const requireLogin = useRequireLogin();
  const navigate = useNavigate();

  const initialProduct = useMemo(() => {
    const cachedDetail = productService.peekProductById?.(id);
    if (cachedDetail) return cachedDetail;

    if (location.state?.product && String(location.state.product.id) === String(id)) {
      return location.state.product;
    }
    return products?.find((p) => String(p.id) === String(id)) || null;
  }, [location.state, products, id]);

  const [product, setProduct] = useState(initialProduct);
  const [loading, setLoading] = useState(!initialProduct);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const [selectedVariantId, setSelectedVariantId] = useState(
    initialProduct?.variants?.[0]?.id || null
  );
  const [quantity, setQuantity] = useState(1);

  const [reviews, setReviews] = useState([]);
  const [reviewFilterRating, setReviewFilterRating] = useState('ALL');
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [canWriteReview, setCanWriteReview] = useState(false);

  const [relatedProducts, setRelatedProducts] = useState([]);

  useEffect(() => {
    const targetProductId = product?.id || id;
    if (!user || !targetProductId) {
      setCanWriteReview(false);
      return;
    }
    let active = true;
    const checkEligibility = () => {
      reviewService
        .canReviewProduct(targetProductId)
        .then((eligible) => {
          if (active) setCanWriteReview(Boolean(eligible));
        })
        .catch(() => {
          if (active) setCanWriteReview(false);
        });
    };
    checkEligibility();
    window.addEventListener('review:created', checkEligibility);
    return () => {
      active = false;
      window.removeEventListener('review:created', checkEligibility);
    };
  }, [user, product?.id, id]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [id]);

  useEffect(() => {
    if (initialProduct) {
      setProduct(initialProduct);
      setLoading(false);
      if (initialProduct.variants && initialProduct.variants.length > 0) {
        setSelectedVariantId(initialProduct.variants[0].id);
      }
    } else {
      setLoading(true);
    }
  }, [id, initialProduct]);

  useEffect(() => {
    let isMounted = true;

    const targetCatId = initialProduct?.categoryId || initialProduct?.category?.id;
    if (products && products.length > 0 && targetCatId) {
      const rel = products
        .filter(
          (p) =>
            (p.categoryId === targetCatId || p.category?.id === targetCatId) &&
            String(p.id) !== String(id)
        )
        .slice(0, 4);
      if (rel.length > 0) {
        setRelatedProducts(rel);
      }
    }

    productService
      .getProductById(id)
      .then((data) => {
        if (!isMounted) return;
        setProduct((prev) => ({ ...(prev || {}), ...data }));
        if (data.variants && data.variants.length > 0) {
          setSelectedVariantId((prevId) =>
            data.variants.some((v) => v.id === prevId) ? prevId : data.variants[0].id
          );
        }
        setLoading(false);

        if (data.categoryId && (!products || products.length === 0)) {
          productService
            .getProducts({
              categoryId: data.categoryId,
              limit: 4,
            })
            .then((res) => {
              if (isMounted) {
                setRelatedProducts(res.items.filter((p) => p.id !== data.id));
              }
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (!isMounted) return;
        setLoading(false);
        showToast(err.response?.data?.message || t('Không thể tải chi tiết sản phẩm'), 'error');
      });

    setReviewsLoading(true);
    reviewService
      .getReviewsByProduct(id)
      .then((res) => {
        if (!isMounted) return;
        const list = Array.isArray(res) ? res : res.items || res.content || [];
        setReviews(list);
        setReviewsLoading(false);
      })
      .catch(() => {
        if (isMounted) setReviewsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id, initialProduct, products, showToast]);

  const currentVariant = useMemo(() => {
    if (!product || !product.variants) return null;
    return (
      product.variants.find((v) => v.id === selectedVariantId) ||
      product.variants[0] ||
      null
    );
  }, [product, selectedVariantId]);

  const currentPrice = currentVariant
    ? currentVariant.salePrice || currentVariant.price || product?.salePrice || product?.basePrice
    : product?.salePrice || product?.basePrice;

  const originalPrice = currentVariant
    ? currentVariant.salePrice
      ? currentVariant.price
      : product?.salePrice
        ? product?.basePrice
        : null
    : product?.salePrice
      ? product?.basePrice
      : null;

  const savedAmount =
    originalPrice && originalPrice > currentPrice ? originalPrice - currentPrice : 0;

  const maxStock = currentVariant ? currentVariant.stock ?? 20 : 20;
  const isOutOfStock = maxStock <= 0;

  const isWishlisted = product ? isInWishlist(product.id) : false;

  const syncSourceRef = useRef(null);

  const images = useMemo(() => {
    const list = [];
    const seen = new Set();
    const addImg = (url) => {
      if (!url) return;
      const clean = String(url).trim();
      const key = clean.split('?')[0];
      if (!seen.has(key)) {
        seen.add(key);
        list.push(clean);
      }
    };

    if (product?.primaryImageUrl) {
      addImg(product.primaryImageUrl);
    }
    if (product?.images && product.images.length > 0) {
      product.images.forEach((img) => addImg(img.imageUrl || img));
    }
    if (product?.variants && product.variants.length > 0) {
      product.variants.forEach((v) => addImg(v.imageUrl));
    }

    if (list.length === 0) {
      return ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600'];
    }
    return list;
  }, [product]);

  useEffect(() => {
    if (!product || !selectedVariantId) return;
    if (syncSourceRef.current === 'image') {
      syncSourceRef.current = null;
      return;
    }
    const variant = product.variants?.find((v) => v.id === selectedVariantId);
    if (!variant?.imageUrl) return;

    const vKey = variant.imageUrl.split('?')[0];
    const matchIdx = images.findIndex((img) => (typeof img === 'string' ? img : img.imageUrl || '').split('?')[0] === vKey);
    if (matchIdx !== -1 && matchIdx !== activeImageIdx) {
      syncSourceRef.current = 'variant';
      setActiveImageIdx(matchIdx);
    }
  }, [selectedVariantId, product, images, activeImageIdx]);

  const handleImageSelect = (idx, url) => {
    setActiveImageIdx(idx);
    if (!url || !product?.variants) return;
    const cleanUrl = url.split('?')[0];
    const matched = product.variants.find((v) => v.imageUrl && v.imageUrl.split('?')[0] === cleanUrl);
    if (matched && matched.id !== selectedVariantId) {
      syncSourceRef.current = 'image';
      setSelectedVariantId(matched.id);
    }
  };

  const handleAddToCart = () => {
    if (!product) return;
    addToCart(
      {
        ...product,
        selectedVariant: currentVariant,
        variantId: currentVariant?.id,
        price: currentPrice,
        originalPrice,
      },
      quantity
    );
  };

  const handleBuyNow = () => {
    if (!product) return;
    if (!requireLogin(t('Vui lòng đăng nhập để tiến hành đặt hàng'))) return;
    navigate('/checkout', {
      state: {
        buyNowItem: {
          product,
          productId: product.id,
          variantId: currentVariant?.id,
          name: product.name,
          variant: `${currentVariant?.size || t('Tiêu chuẩn')} - ${currentVariant?.color || t('Mặc định')}`,
          price: currentPrice,
          originalPrice,
          quantity,
          imageUrl: currentVariant?.imageUrl || product.imageUrl || (product.images && product.images[0]?.imageUrl) || '',
        },
      },
    });
  };

  if (loading) {
    return (
      <div className="max-w-[1360px] w-full mx-auto px-4 md:px-6 py-8 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <Skeleton className="aspect-square w-full rounded-lg" />
          </div>
          <div className="lg:col-span-7 space-y-4">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-48" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-[1360px] w-full mx-auto px-4 md:px-6 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-ink">{t('Không tìm thấy sản phẩm')}</h2>
        <p className="text-ink-muted text-sm">{t('Sản phẩm này có thể đã ngừng kinh doanh hoặc đường dẫn không đúng.')}</p>
        <Link
          to="/products"
          className="inline-block px-5 py-2.5 rounded-md bg-accent text-white font-bold text-sm shadow-xs hover:bg-accent-hover transition"
        >
          {t('Khám phá sản phẩm khác')}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] w-full mx-auto px-4 md:px-6 py-6 space-y-10">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-2 text-[12.5px] text-ink-muted">
        <Link to="/" className="hover:text-accent">{t('Trang chủ')}</Link>
        <span>/</span>
        <Link to="/products" className="hover:text-accent">{t('Sản phẩm')}</Link>
        <span>/</span>
        <Link to={`/products?category=${product.categoryId || ''}`} className="hover:text-accent">
          {product.category?.name || t('Thể thao')}
        </Link>
        <span>/</span>
        <span className="font-bold text-accent">{product.name}</span>
      </div>

      {/* Product Details Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Gallery (5 cols) */}
        <div className="lg:col-span-5">
          <ProductGallery
            images={images}
            activeImageIdx={activeImageIdx}
            setActiveImageIdx={setActiveImageIdx}
            onImageSelect={handleImageSelect}
            productName={product.name}
            originalPrice={originalPrice}
            savedAmount={savedAmount}
          />
        </div>

        {/* Right Product Buy Box & Specs (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Brand, Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-md bg-accent-soft dark:bg-accent/20 text-accent text-[11px] font-bold uppercase tracking-wider">
              {product.brand?.name || t('Chính hãng')}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/30 text-success text-[11px] font-bold uppercase tracking-wider flex items-center gap-1">
              <Check className="w-3 h-3 stroke-[3]" />
              <span>{t('Bảo hành chính hãng 12 tháng')}</span>
            </span>
          </div>

          {/* Product Title & Rating */}
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-ink leading-snug">
              {product.name}
            </h1>
            <div className="flex items-center gap-2 text-[12.5px] mt-2 text-ink-muted">
              <div className="flex items-center text-warning">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < Math.round(product.avgRating ?? 0)
                        ? 'fill-warning'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                ))}
              </div>
              <span className="font-bold text-ink">
                {(product.avgRating ?? 0).toFixed(1)}
              </span>
              <span>·</span>
              <span>{reviews.length || product.reviewCount || 0} {t('đánh giá')}</span>
              <span>·</span>
              <span className="text-success font-semibold">
                {t('Đã bán')} {product.soldCount ?? 0}
              </span>
            </div>
          </div>

          {/* Price Box */}
          <div className="p-4 rounded-lg bg-surface border border-line flex items-baseline gap-3">
            <span className="text-2xl md:text-3xl font-black text-accent">
              {formatCurrency(currentPrice)}
            </span>
            {originalPrice && originalPrice > currentPrice && (
              <>
                <span className="text-sm md:text-base text-ink-subtle line-through">
                  {formatCurrency(originalPrice)}
                </span>
                <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-danger-soft text-danger">
                  -
                  {Math.round(
                    ((originalPrice - currentPrice) / originalPrice) * 100
                  )}
                  %
                </span>
              </>
            )}
          </div>

          {/* Variants Selector */}
          <ProductVariants
            variants={product.variants}
            selectedVariantId={selectedVariantId}
            setSelectedVariantId={setSelectedVariantId}
            maxStock={maxStock}
          />

          {/* Quantity & Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {/* Quantity Input */}
            <div className="h-11 px-2 rounded-md bg-surface border border-line flex items-center gap-3">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-7 h-7 rounded text-base font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                -
              </button>
              <span className="w-8 text-center text-[14px] font-bold">
                {quantity}
              </span>
              <button
                type="button"
                disabled={quantity >= maxStock || isOutOfStock}
                onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                className="w-7 h-7 rounded text-base font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                +
              </button>
            </div>

            {/* Add to Cart Button */}
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAddToCart}
              className="flex-1 min-w-[160px] h-11 rounded-md border border-accent bg-surface hover:bg-accent-soft text-accent text-[13.5px] font-bold flex items-center justify-center gap-2 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{t('Thêm Vào Giỏ')}</span>
            </button>

            {/* Buy Now Button */}
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleBuyNow}
              className="flex-1 min-w-[160px] h-11 rounded-md bg-accent hover:bg-accent-hover text-white text-[13.5px] font-bold shadow-xs flex items-center justify-center gap-2 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4" />
              <span>{t('Mua Ngay')}</span>
            </button>

            {/* Wishlist Button */}
            <button
              type="button"
              onClick={() => {
                if (requireLogin(t('Vui lòng đăng nhập để lưu sản phẩm yêu thích'))) toggleWishlist(product.id);
              }}
              className={`group/heart w-11 h-11 rounded-md border flex items-center justify-center transition-all duration-200 shrink-0 hover:scale-105 active:scale-95 cursor-pointer ${
                isWishlisted
                  ? 'border-danger/30 bg-danger-soft text-danger'
                  : 'border-line bg-surface text-ink-muted hover:border-danger hover:text-danger'
              }`}
              title={isWishlisted ? t('Xóa khỏi yêu thích') : t('Thêm vào yêu thích')}
            >
              <Heart
                className={`w-4 h-4 transition-all duration-200 group-hover/heart:scale-125 ${isWishlisted ? 'fill-danger text-danger scale-105' : ''}`}
              />
            </button>
          </div>

          {/* Commitments & Shipping Perquisites */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-line text-[12px] text-ink-muted">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-accent shrink-0" />
              <span>{t('Giao nhanh toàn quốc 2-3 ngày')}</span>
            </div>
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-accent shrink-0" />
              <span>{t('Đổi trả miễn phí trong 7 ngày')}</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
              <span>{t('Cam kết 100% chính hãng')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Description & Technical Specifications */}
      <div className="bg-surface rounded-lg border border-line p-6 space-y-4 shadow-2xs">
        <h2 className="text-[17px] font-extrabold text-ink pb-3 border-b border-line">
          {t('Thông Tin Chi Tiết Sản Phẩm')}
        </h2>
        <div className="prose dark:prose-invert max-w-none text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-300">
          <p>{product.description || t('Chưa có mô tả chi tiết cho sản phẩm này.')}</p>
        </div>

        {/* ProductAttributes Table */}
        {product.attributes && Object.keys(product.attributes).length > 0 && (
          <div className="pt-4 border-t border-line">
            <h3 className="text-[14px] font-bold text-ink mb-3">
              {t('Thông số kỹ thuật')}
            </h3>
            <div className="max-w-xl border border-line rounded-md overflow-hidden text-[12.5px]">
              {Object.entries(product.attributes).map(([k, val], idx) => (
                <div
                  key={k}
                  className={`flex py-2 px-3 ${
                    idx % 2 === 0 ? 'bg-surface' : 'bg-surface-2'
                  }`}
                >
                  <span className="w-1/3 font-bold text-ink-muted">{k}</span>
                  <span className="w-2/3 text-ink">{val}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Customer Reviews Section */}
      <section className="bg-surface rounded-lg border border-line p-6 shadow-2xs">
        <div className="flex items-center gap-2 mb-4">
          <MessageSquare className="w-5 h-5 text-accent" />
          <h2 className="text-[18px] font-bold text-ink">{t('Đánh Giá Từ Khách Hàng')}</h2>
        </div>
        <ReviewList
          reviews={reviews}
          reviewsLoading={reviewsLoading}
          reviewFilterRating={reviewFilterRating}
          setReviewFilterRating={setReviewFilterRating}
          onOpenWriteReview={
            canWriteReview
              ? () => {
                  if (!requireLogin(t('Vui lòng đăng nhập để viết đánh giá'))) return;
                  openModal('review_modal', {
                    productId: product.id,
                    productName: product.name,
                  });
                }
              : undefined
          }
        />
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-[18px] font-extrabold text-ink">
            {t('Sản Phẩm Cùng Danh Mục')}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
