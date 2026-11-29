import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Star, Check } from 'lucide-react';
import { useCart } from '../../context/CartContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';
import { useRequireLogin } from '../../hooks/useRequireLogin.js';
import { formatCurrency } from '../../utils/formatters.js';

export default function ChatProductCard({ product }) {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const requireLogin = useRequireLogin();
  const [isAdding, setIsAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  if (!product) return null;

  const isWishlisted = isInWishlist(product.id);
  const currentPrice = product.salePrice || product.basePrice || 0;
  const originalPrice = product.salePrice && product.basePrice > product.salePrice ? product.basePrice : null;
  const discountPercent =
    originalPrice && originalPrice > currentPrice
      ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100)
      : null;

  const imageUrl =
    product.imageUrl ||
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600';

  const handleCardClick = () => {
    navigate(`/products/${product.id}`);
  };

  const handleQuickAdd = async (e) => {
    e.stopPropagation();
    if (isAdding) return;
    setIsAdding(true);
    try {
      const itemToAdd = {
        id: product.id,
        productId: product.id,
        name: product.name,
        basePrice: product.basePrice,
        salePrice: product.salePrice,
        imageUrl,
        selectedVariant: {
          id: product.defaultVariantId,
          size: product.defaultVariantSize,
          color: product.defaultVariantColor,
          price: currentPrice,
        },
      };
      await addToCart(itemToAdd, 1);
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1800);
    } catch {
      /* ignore */
    } finally {
      setIsAdding(false);
    }
  };

  const handleWishlistClick = (e) => {
    e.stopPropagation();
    if (!requireLogin('Vui lòng đăng nhập để lưu sản phẩm yêu thích')) return;
    toggleWishlist(product.id);
  };

  return (
    <article
      onClick={handleCardClick}
      className="group relative w-[170px] shrink-0 snap-start rounded-xl border border-line bg-surface hover:border-accent/60 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col cursor-pointer text-left"
    >
      <div className="relative aspect-4/3 w-full bg-surface-2 overflow-hidden">
        <img
          src={imageUrl}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />

        {product.brandName && (
          <span className="absolute top-1.5 left-1.5 text-[9.5px] font-semibold px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-xs text-white uppercase tracking-wider">
            {product.brandName}
          </span>
        )}

        {discountPercent && (
          <span className="absolute top-1.5 right-1.5 text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-rose-500 text-white shadow-xs">
            -{discountPercent}%
          </span>
        )}

        <button
          type="button"
          onClick={handleWishlistClick}
          aria-label={isWishlisted ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
          className={`absolute bottom-1.5 right-1.5 p-1.5 rounded-full backdrop-blur-md transition-colors cursor-pointer ${
            isWishlisted
              ? 'bg-rose-500 text-white'
              : 'bg-surface/80 text-ink hover:text-rose-500 hover:bg-surface'
          }`}
        >
          <Heart className={`w-3 h-3 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="p-2 flex-1 flex flex-col justify-between gap-1">
        <div>
          {product.avgRating > 0 && (
            <div className="flex items-center gap-1 text-[10.5px] text-amber-500 mb-0.5">
              <Star className="w-2.5 h-2.5 fill-amber-400 stroke-amber-400" />
              <span className="font-semibold text-ink">{product.avgRating.toFixed(1)}</span>
              {product.reviewCount > 0 && (
                <span className="text-ink-subtle text-[9.5px]">({product.reviewCount})</span>
              )}
            </div>
          )}

          <h4
            title={product.name}
            className="text-[12px] font-medium text-ink group-hover:text-accent line-clamp-2 leading-snug transition-colors"
          >
            {product.name}
          </h4>
        </div>

        <div className="pt-1 border-t border-line/50 flex items-center justify-between gap-1 mt-auto">
          <div className="flex flex-col">
            <span className="text-[12px] font-bold text-accent leading-tight">
              {formatCurrency(currentPrice)}
            </span>
            {originalPrice && (
              <span className="text-[9.5px] text-ink-subtle line-through leading-none">
                {formatCurrency(originalPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={isAdding}
            title={justAdded ? 'Đã thêm vào giỏ!' : 'Thêm nhanh vào giỏ'}
            className={`p-1.5 rounded-lg text-xs font-medium flex items-center justify-center transition-all cursor-pointer ${
              justAdded
                ? 'bg-emerald-600 text-white'
                : 'bg-accent/10 hover:bg-accent text-accent hover:text-accent-contrast'
            }`}
          >
            {justAdded ? (
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            ) : (
              <ShoppingBag className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
