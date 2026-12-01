import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { ProductCard } from "../../components/product";
import { EmptyState } from "../../components/common";
import { useWishlist } from "../../context/WishlistContext.jsx";
import { wishlistService } from "../../services/wishlistService.js";
import { t } from '../../i18n/index.js';

export default function WishlistPage() {
  const { wishlistIds } = useWishlist();
  const [apiWishlistProducts, setApiWishlistProducts] = useState([]);
  const [loading, setLoading] = useState(false);

  const wishlistIdsKey = wishlistIds.join(',');

  useEffect(() => {
    let active = true;
    setLoading(true);
    wishlistService
      .getWishlist()
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res)) {
          const seen = new Set();
          const mapped = [];
          for (const item of res) {
            const id = Number(item.productId || item.id);
            if (!Number.isFinite(id) || seen.has(id)) continue;
            seen.add(id);
            mapped.push({
              id,
              name: item.productName || item.name,
              slug: item.productSlug || item.slug,
              basePrice: item.basePrice || item.price,
              salePrice: item.salePrice,
              images: item.imageUrl ? [{ imageUrl: item.imageUrl, isPrimary: true }] : [],
              avgRating: item.avgRating ?? 0,
              reviewCount: item.reviewCount || 0,
              variants: item.defaultVariantId
                ? [
                    {
                      id: item.defaultVariantId,
                      size: item.defaultVariantSize,
                      color: item.defaultVariantColor,
                      price: item.defaultVariantPrice,
                      salePrice: item.defaultVariantSalePrice,
                      stock: item.defaultVariantStock,
                      imageUrl: item.imageUrl,
                    },
                  ]
                : [],
            });
          }
          setApiWishlistProducts(mapped);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [wishlistIdsKey]);

  const wishlistIdSet = new Set(wishlistIds);
  const displayProducts = apiWishlistProducts.filter((p) => wishlistIdSet.has(Number(p.id)));
  return (
    <div className="max-w-340 w-full mx-auto px-4 md:px-6 py-6 space-y-6 text-ink">
      {/* Breadcrumb */}
      <div className="text-[12.5px] text-ink-muted flex items-center gap-1.5">
        <Link to="/" className="hover:text-accent transition">
          {t('Trang chủ')}
        </Link>
        <span>/</span>
        <span className="font-bold text-accent">{t('Danh sách yêu thích')}</span>
      </div>

      {/* Title */}
      <div className="flex items-center gap-3 pb-3 border-b border-line">
        <div className="w-10 h-10 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-500 flex items-center justify-center border border-rose-200 dark:border-rose-900/40">
          <Heart className="w-5 h-5 fill-rose-500" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-ink">{t('Sản Phẩm Yêu Thích')}</h1>
          <p className="text-[12px] text-ink-muted">
            {t('Đã lưu')} {displayProducts.length} {t('sản phẩm vào danh sách quan tâm')}
          </p>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="bg-surface rounded-xl border border-line p-12 text-center text-ink-muted shadow-xs">
          <div className="inline-flex items-center gap-2">
            <div className="w-5 h-5 rounded-full border-2 border-accent border-t-transparent animate-spin" />
            <span>{t('Đang tải danh sách sản phẩm yêu thích...')}</span>
          </div>
        </div>
      ) : displayProducts.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {displayProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="bg-surface rounded-lg border border-line p-8 shadow-xs">
          <EmptyState
            title={t('Danh sách yêu thích đang trống')}
            description={t('Hãy bấm vào biểu tượng trái tim trên các sản phẩm thể thao bạn yêu thích để lưu lại và theo dõi nhé!')}
            actionText={t('Khám phá sản phẩm ngay')}
            actionLink="/products"
            icon={Heart}
          />
        </div>
      )}
    </div>
  );
}
