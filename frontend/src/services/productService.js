import axiosClient from '../api/axiosClient.js';

export function normalizeProductItem(p) {
  if (!p) return p;

  const primaryImage =
    p.primaryImageUrl ||
    p.images?.find((img) => img.isPrimary)?.imageUrl ||
    p.images?.[0]?.imageUrl ||
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600';

  const categoryId = p.categoryId || p.category?.id || null;
  const brandId = p.brandId || p.brand?.id || null;

  return {
    ...p,
    categoryId,
    brandId,
    primaryImageUrl: primaryImage,
    images:
      Array.isArray(p.images) && p.images.length > 0
        ? p.images.map((img) => (typeof img === 'string' ? { imageUrl: img } : img))
        : [{ imageUrl: primaryImage, isPrimary: true }],
    brand: p.brand || {
      id: brandId,
      name: p.brandName || 'Delta Sport',
    },
    category: p.category || {
      id: categoryId,
      name: p.categoryName || 'Đồ thể thao',
    },
  };
}

export const normalizeProduct = normalizeProductItem;

const productDetailCache = new Map();
const inFlightRequests = new Map();
const DETAIL_CACHE_TTL = 5 * 60 * 1000;

export const productService = {
  peekProductById(id) {
    if (!id) return null;
    const numId = Number(id);
    const cached = productDetailCache.get(numId);
    if (cached && Date.now() - cached.timestamp < DETAIL_CACHE_TTL) {
      return cached.data;
    }
    return null;
  },

  invalidateProductDetail(id) {
    if (id) {
      const numId = Number(id);
      productDetailCache.delete(numId);
      inFlightRequests.delete(numId);
    }
  },

  clearProductDetailCache() {
    productDetailCache.clear();
    inFlightRequests.clear();
  },

  async getProducts(params = {}) {
    const {
      page = 0,
      size,
      limit,
      categoryId,
      brandId,
      tagId,
      sportType,
      status,
      sort,
      q,
      minPrice,
      maxPrice,
      rating,
    } = params;

    const queryParams = {
      page: Number(page) || 0,
      size: Number(size || limit || 12),
    };

    if (q && q.trim()) queryParams.keyword = q.trim();
    if (categoryId) queryParams.categoryId = Number(categoryId);
    if (brandId) queryParams.brandId = Number(brandId);
    if (tagId) queryParams.tagId = Number(tagId);
    if (sportType) queryParams.sportType = sportType;

    if (minPrice !== undefined && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      queryParams.minPrice = Number(minPrice);
    }
    if (maxPrice !== undefined && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      queryParams.maxPrice = Number(maxPrice);
    }
    if (rating !== undefined && rating !== '' && !Number.isNaN(Number(rating))) {
      queryParams.rating = Number(rating);
    }

    if (status && status !== 'ALL') {
      queryParams.status = status;
    }

    switch (sort) {
      case 'price_asc':
        queryParams.sort = 'basePrice,asc';
        break;
      case 'price_desc':
        queryParams.sort = 'basePrice,desc';
        break;
      case 'newest':
        queryParams.sort = 'createdAt,desc';
        break;
      case 'best_seller':
        queryParams.sort = 'soldCount,desc';
        break;
      case 'rating':
        queryParams.sort = 'avgRating,desc';
        break;
      case 'popular':
      default:
        queryParams.sort = 'createdAt,desc';
        break;
    }

    const res = await axiosClient.get('/products', { params: queryParams });

    const rawList = res.content || [];
    const normalizedItems = rawList.map(normalizeProductItem);

    return {
      ...res,
      content: normalizedItems,
      items: normalizedItems,
      page: res.page ?? queryParams.page,
      number: res.page ?? queryParams.page,
      size: res.size ?? queryParams.size,
      limit: res.size ?? queryParams.size,
      totalElements: res.totalElements ?? normalizedItems.length,
      total: res.totalElements ?? normalizedItems.length,
      totalPages: res.totalPages ?? 1,
      last: res.last ?? true,
      first: (res.page ?? 0) === 0,
      empty: normalizedItems.length === 0,
    };
  },

  async getProductById(id) {
    if (!id) throw new Error('ID sản phẩm không hợp lệ');
    const numId = Number(id);

    const cached = productDetailCache.get(numId);
    if (cached && Date.now() - cached.timestamp < DETAIL_CACHE_TTL) {
      return cached.data;
    }

    if (inFlightRequests.has(numId)) {
      return inFlightRequests.get(numId);
    }

    const requestPromise = axiosClient
      .get(`/products/${numId}`)
      .then((data) => {
        const normalized = normalizeProductItem(data);
        productDetailCache.set(numId, {
          data: normalized,
          timestamp: Date.now(),
        });
        return normalized;
      })
      .finally(() => {
        inFlightRequests.delete(numId);
      });

    inFlightRequests.set(numId, requestPromise);
    return requestPromise;
  },

  async getFeaturedProducts(limit = 4) {
    const res = await this.getProducts({
      limit,
      status: 'ACTIVE',
      sort: 'newest',
    });
    return res.items || [];
  },

  async getBestSellerProducts(limit = 8) {
    const res = await this.getProducts({
      limit,
      status: 'ACTIVE',
      sort: 'best_seller',
    });
    return res.items || [];
  },

  async createProduct(data) {
    const payload = {
      ...data,
      categoryId: Number(data.categoryId),
      brandId: data.brandId ? Number(data.brandId) : null,
      basePrice: Number(data.basePrice),
      salePrice: data.salePrice ? Number(data.salePrice) : null,
      variants: (data.variants || []).map((v) => ({
        ...v,
        price: Number(v.price) || Number(data.basePrice),
        salePrice: v.salePrice ? Number(v.salePrice) : null,
        stock: Number(v.stock) || 0,
        weightGram: Number(v.weightGram || v.weight || 100),
      })),
    };
    return axiosClient.post('/products', payload);
  },

  async updateProduct(id, data) {
    if (id) {
      productDetailCache.delete(Number(id));
      inFlightRequests.delete(Number(id));
    }

    const payload = {
      ...data,
      categoryId: Number(data.categoryId),
      brandId: data.brandId ? Number(data.brandId) : null,
      basePrice: Number(data.basePrice),
      salePrice: data.salePrice ? Number(data.salePrice) : null,
      variants: (data.variants || []).map((v) => ({
        ...v,
        id: v.id || null,
        price: Number(v.price) || Number(data.basePrice),
        salePrice: v.salePrice ? Number(v.salePrice) : null,
        stock: Number(v.stock) || 0,
        weightGram: Number(v.weightGram || v.weight || 100),
      })),
    };
    const res = await axiosClient.put(`/products/${id}`, payload);

    if (id) {
      productDetailCache.delete(Number(id));
    }
    return res;
  },

  async updateProductStatus(id, status) {
    if (id) {
      productDetailCache.delete(Number(id));
      inFlightRequests.delete(Number(id));
    }

    return axiosClient.patch(`/products/${id}/status`, null, {
      params: { status },
    });
  },

  async deleteProduct(id) {
    if (id) {
      productDetailCache.delete(Number(id));
      inFlightRequests.delete(Number(id));
    }

    return axiosClient.delete(`/products/${id}`);
  },

  async uploadProductImage(file) {
    const formData = new FormData();
    formData.append('file', file);
    return axiosClient.post('/products/upload-image', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },

  async getCatalogStats() {
    try {
      const res = await this.getProducts({ page: 0, size: 500 });
      const items = res.items || res.content || [];
      const totalProducts = res.totalElements ?? items.length;
      let totalVariants = 0;
      let lowStockCount = 0;

      items.forEach((p) => {
        totalVariants += p.variantCount ?? p.variants?.length ?? 1;
        const rawStock =
          p.totalStock !== undefined
            ? p.totalStock
            : p.stock !== undefined
            ? p.stock
            : p.variants?.reduce((s, v) => s + (v.stock || 0), 0);
        if (rawStock !== undefined ? rawStock < 10 : p.status === 'OUT_OF_STOCK') {
          lowStockCount += 1;
        }
      });

      return { totalProducts, totalVariants, lowStockCount };
    } catch (err) {
      console.warn('Lỗi getCatalogStats:', err);
      return { totalProducts: 0, totalVariants: 0, lowStockCount: 0 };
    }
  },
};

export default productService;