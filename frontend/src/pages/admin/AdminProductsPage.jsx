import { useState, useEffect, useCallback } from "react";
import {
  Package,
  Layers,
  AlertTriangle,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  FileQuestion,
  PackagePlus,
  History,
} from "lucide-react";
import { useCatalog, useUI } from '@/context';
import useStoreSettings from '../../hooks/useStoreSettings.js';
import AdminLayout from "../../layouts/AdminLayout";
import { formatCurrency } from "../../utils/formatters";
import { Pagination } from "../../components/common";
import { productService } from "../../services/productService.js";
import StockModal from "../../components/admin/StockModal.jsx";
import { Link } from "react-router-dom";

export default function AdminProductsPage() {
  const { lowStockThreshold } = useStoreSettings();
  const {
    products,
    categoriesList,
    brandsList,
    setProductStatus,
    toggleProductStatus,
    deleteProductById,
    deleteCategory,
    deleteBrand,
  } = useCatalog();
  const {
    openModal,
    showConfirmModal,
    showToast,
  } = useUI();

  const [activeTab, setActiveTab] = useState("products");
  const [stockProduct, setStockProduct] = useState(null); // sản phẩm đang nhập hàng / kiểm kê
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [brandFilter, setBrandFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const ITEMS_PER_PAGE = 10;
  const [currentPage, setCurrentPage] = useState(0);
  const [adminProducts, setAdminProducts] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [serverTotalPages, setServerTotalPages] = useState(1);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [catalogStats, setCatalogStats] = useState({
    totalProducts: 0,
    totalVariants: 0,
    lowStockCount: 0,
  });

  const refreshCatalogStats = useCallback(async () => {
    const stats = await productService.getCatalogStats();
    setCatalogStats(stats);
  }, []);

  useEffect(() => {
    refreshCatalogStats();
  }, [refreshCatalogStats]);

  const fetchAdminProducts = useCallback(async () => {
    setIsLoadingProducts(true);
    try {
      // "Tồn kho thấp": lọc ở máy chủ, lấy sản phẩm có ít nhất một phân loại dưới ngưỡng (giống số liệu ở trang Tổng quan)
      const isLowStock = statusFilter === "LOW_STOCK";
      const res = await productService.getProducts({
        page: currentPage,
        size: ITEMS_PER_PAGE,
        lowStock: isLowStock || undefined,
        q: search.trim() || undefined,
        categoryId: categoryFilter !== "ALL" ? categoryFilter : undefined,
        brandId: brandFilter !== "ALL" ? brandFilter : undefined,
        status: (statusFilter !== "ALL" && !isLowStock) ? statusFilter : undefined,
      });

      const allItems = res.items || res.content || [];
      setAdminProducts(allItems);
      setTotalProducts(res.totalElements || 0);
      setServerTotalPages(Math.max(1, res.totalPages || 1));
    } catch (err) {
      console.warn("Lỗi tải sản phẩm quản trị:", err);
    } finally {
      setIsLoadingProducts(false);
    }
  }, [currentPage, search, categoryFilter, brandFilter, statusFilter]);

  useEffect(() => {
    fetchAdminProducts();
  }, [fetchAdminProducts]);

  useEffect(() => {
    setCurrentPage(0);
  }, [search, categoryFilter, brandFilter, statusFilter]);

  const totalPages = serverTotalPages;
  const safePage = Math.min(currentPage, Math.max(0, totalPages - 1));
  const paginatedProducts = adminProducts;

  const totalVariants = products.reduce(
    (sum, p) => sum + (p.variants?.length || 1),
    0,
  );
  const lowStockCount = products.filter((p) => {
    const rawStock =
      p.stock !== undefined
        ? p.stock
        : p.variants?.reduce((s, v) => s + (v.stock || 0), 0);
    if (rawStock === undefined) {
      return p.status === "OUT_OF_STOCK";
    }
    return rawStock < lowStockThreshold;
  }).length;

  const handleDeleteCategory = (cat) => {
    showConfirmModal({
      title: "Xóa danh mục sản phẩm",
      message: `Bạn có chắc chắn muốn xóa danh mục "${cat.name}"? Thao tác này không thể hoàn tác.`,
      confirmText: "Xóa vĩnh viễn",
      confirmVariant: "danger",
      onConfirm: () => {
        deleteCategory(cat.id);
        showToast(`Đã xóa danh mục "${cat.name}" thành công`);
      },
    });
  };

  const handleDeleteBrand = (b) => {
    showConfirmModal({
      title: "Xóa thương hiệu",
      message: `Bạn có chắc chắn muốn xóa thương hiệu "${b.name}"? Thao tác này không thể hoàn tác.`,
      confirmText: "Xóa vĩnh viễn",
      confirmVariant: "danger",
      onConfirm: () => {
        deleteBrand(b.id);
        showToast(`Đã xóa thương hiệu "${b.name}" thành công`);
      },
    });
  };

  const handleDeleteProduct = (product) => {
    showConfirmModal({
      title: "Xóa sản phẩm",
      message: `Bạn có chắc chắn muốn xóa sản phẩm "${product.name}"? Thao tác này không thể hoàn tác.`,
      confirmText: "Xóa vĩnh viễn",
      confirmVariant: "danger",
      onConfirm: async () => {
        await deleteProductById(product.id);
        showToast(`Đã xóa sản phẩm "${product.name}" thành công`);
        fetchAdminProducts();
        refreshCatalogStats();
      },
    });
  };

  const getStatusBadge = (product) => {
    const currentStatus =
      product.status || (product.isActive ? "ACTIVE" : "DRAFT");

    switch (currentStatus) {
      case "DRAFT":
        return (
          <button
            type="button"
            onClick={async () => {
              await setProductStatus(product.id, "ACTIVE");
              fetchAdminProducts();
            }}
            title="Nhấp để chuyển sang Đang bán"
            className="px-2.5 py-1 rounded text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center gap-1 cursor-pointer transition hover:bg-amber-500/20"
          >
            <FileQuestion className="w-3.5 h-3.5" />
            <span>Mới tạo</span>
          </button>
        );
      case "ACTIVE":
        return (
          <button
            type="button"
            onClick={async () => {
              await setProductStatus(product.id, "DRAFT");
              fetchAdminProducts();
              refreshCatalogStats();
            }}
            title="Nhấp để chuyển về Mới tạo"
            className="px-2.5 py-1 rounded text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-1 cursor-pointer transition hover:bg-emerald-500/20"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Hoạt động</span>
          </button>
        );
      case "OUT_OF_STOCK":
        return (
          <button
            type="button"
            onClick={async () => {
              await toggleProductStatus(product.id);
              refreshCatalogStats();
            }}
            title="Nhấp để đổi trạng thái"
            className="px-2.5 py-1 rounded text-[11px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center gap-1 cursor-pointer transition hover:bg-rose-500/20"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Hết hàng</span>
          </button>
        );
      case "DISCONTINUED":
      default:
        return (
          <button
            type="button"
            onClick={async () => {
              await setProductStatus(product.id, "ACTIVE");
              fetchAdminProducts();
              refreshCatalogStats();
            }}
            title="Nhấp để kích hoạt lại sản phẩm"
            className="px-2.5 py-1 rounded text-[11px] font-bold bg-surface-2 text-ink-muted border border-line flex items-center gap-1 cursor-pointer transition hover:bg-surface"
          >
            <span>Ngừng bán</span>
          </button>
        );
    }
  };

  const handleEditProduct = (product) => {
    openModal("admin_product_modal", { product });
  };

  return (
    <AdminLayout
      searchPlaceholder="Tìm tên sản phẩm, mã hàng, thương hiệu..."
      onSearchChange={setSearch}
    >
      <div className="space-y-6 text-ink">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[20px] font-extrabold text-ink flex items-center gap-2">
              <Package className="w-6 h-6 text-accent" />
              <span>Quản Lý Sản Phẩm, Phân Loại &amp; Danh Mục</span>
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/admin/inventory"
              className="px-4 py-2 rounded-lg bg-surface border border-line hover:bg-surface-2 text-ink text-[12.5px] font-bold flex items-center gap-2 transition cursor-pointer"
            >
              <History className="w-4 h-4" />
              <span>Lịch Sử Kho</span>
            </Link>
            <button
              type="button"
              onClick={() => openModal("admin_product_modal")}
              className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold shadow-xs flex items-center gap-2 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm Sản Phẩm Mới</span>
            </button>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-surface rounded-lg border border-line p-4 flex items-center justify-between shadow-xs">
            <div>
              <p className="text-[11px] font-extrabold uppercase text-ink-muted">
                TỔNG SẢN PHẨM
              </p>
              <p className="text-[20px] font-extrabold text-ink mt-1">
                {catalogStats.totalProducts || totalProducts} sản phẩm
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-accent-soft text-accent flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-surface rounded-lg border border-line p-4 flex items-center justify-between shadow-xs">
            <div>
              <p className="text-[11px] font-extrabold uppercase text-ink-muted">
                PHÂN LOẠI
              </p>
              <p className="text-[20px] font-extrabold text-accent mt-1">
                {catalogStats.totalVariants || totalVariants} mã hàng
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-surface rounded-lg border border-line p-4 flex items-center justify-between shadow-xs">
            <div>
              <p className="text-[11px] font-extrabold uppercase text-ink-muted">
                CẢNH BÁO TỒN KHO THẤP
              </p>
              <p className="text-[20px] font-extrabold text-danger mt-1">
                {catalogStats.lowStockCount !== undefined ? catalogStats.lowStockCount : lowStockCount} sản phẩm
              </p>
              <p className="text-[11px] text-ink-muted mt-0.5">
                {catalogStats.lowStockVariants ?? 0} phân loại có tồn kho dưới {lowStockThreshold}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-danger-soft text-danger flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-surface rounded-lg border border-line p-4 flex items-center justify-between shadow-xs">
            <div>
              <p className="text-[11px] font-extrabold uppercase text-ink-muted">
                DANH MỤC &amp; THƯƠNG HIỆU
              </p>
              <p className="text-[20px] font-extrabold text-ink mt-1">
                {categoriesList.length} DM • {brandsList.length} Brand
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-purple-500/10 text-purple-500 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-line gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("products")}
            className={`pb-3 px-4 text-[13px] font-bold border-b-2 transition cursor-pointer ${
              activeTab === "products"
                ? "border-accent text-accent"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            Danh Sách Sản Phẩm &amp; Phân Loại ({categoryFilter === 'ALL' && brandFilter === 'ALL' && statusFilter === 'ALL' && !search.trim() ? (catalogStats.totalProducts || totalProducts) : totalProducts})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("categories")}
            className={`pb-3 px-4 text-[13px] font-bold border-b-2 transition cursor-pointer ${
              activeTab === "categories"
                ? "border-accent text-accent"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            Quản Lý Danh Mục ({categoriesList.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("brands")}
            className={`pb-3 px-4 text-[13px] font-bold border-b-2 transition cursor-pointer ${
              activeTab === "brands"
                ? "border-accent text-accent"
                : "border-transparent text-ink-muted hover:text-ink"
            }`}
          >
            Quản Lý Thương Hiệu ({brandsList.length})
          </button>
        </div>

        {/* TAB 1: PRODUCTS LIST */}
        {activeTab === "products" && (
          <div className="bg-surface rounded-lg border border-line overflow-hidden shadow-xs">
            {/* Filter controls */}
            <div className="p-4 border-b border-line flex flex-wrap items-center justify-between gap-3 bg-surface-2/40">
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-9 pl-3 pr-8 rounded-md bg-page border border-line text-[12.5px] font-bold text-ink focus:outline-none focus:border-accent cursor-pointer"
                >
                  <option value="ALL">Danh mục: Tất cả</option>
                  {categoriesList.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={brandFilter}
                  onChange={(e) => setBrandFilter(e.target.value)}
                  className="h-9 pl-3 pr-8 rounded-md bg-page border border-line text-[12.5px] font-bold text-ink focus:outline-none focus:border-accent cursor-pointer"
                >
                  <option value="ALL">Thương hiệu: Tất cả</option>
                  {brandsList.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 pl-3 pr-8 rounded-md bg-page border border-line text-[12.5px] font-bold text-ink focus:outline-none focus:border-accent cursor-pointer"
                >
                  <option value="ALL">Trạng thái: Tất cả</option>
                  <option value="LOW_STOCK">⚠️ Có phân loại sắp hết (&lt; {lowStockThreshold})</option>
                  <option value="DRAFT">Mới tạo</option>
                  <option value="ACTIVE">Đang hoạt động</option>
                  <option value="OUT_OF_STOCK">Hết hàng</option>
                  <option value="DISCONTINUED">Ngừng bán</option>
                </select>
              </div>

              <span className="text-[12.5px] text-ink-muted flex items-center gap-1.5">
                <span>Hiển thị</span>
                <strong className="font-extrabold text-ink px-0.5">{totalProducts}</strong>
                <span>sản phẩm</span>
              </span>
            </div>

            {/* Products Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-surface-2 text-[11px] font-extrabold uppercase text-ink-muted border-b border-line">
                    <th className="py-3 px-3">SẢN PHẨM</th>
                    <th className="py-3 px-3">DANH MỤC / BRAND</th>
                    <th className="py-3 px-3">PHÂN LOẠI &amp; MÃ HÀNG</th>
                    <th className="py-3 px-3">GIÁ BÁN</th>
                    <th className="py-3 px-3">TỒN KHO (TỔNG)</th>
                    <th className="py-3 px-3">ĐÃ BÁN / ĐÁNH GIÁ</th>
                    <th className="py-3 px-3">TRẠNG THÁI</th>
                    <th className="py-3 px-3 text-right">THAO TÁC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {isLoadingProducts ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-ink-muted">
                        <div className="inline-flex items-center gap-2">
                          <div className="w-5 h-5 rounded-full border-2 border-accent border-t-transparent animate-spin" />
                          <span>Đang tải danh sách sản phẩm...</span>
                        </div>
                      </td>
                    </tr>
                  ) : paginatedProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-ink-muted">
                        Không tìm thấy sản phẩm nào phù hợp.
                      </td>
                    </tr>
                  ) : paginatedProducts.map((product) => {
                    const primaryImg =
                      product.primaryImageUrl ||
                      product.images?.[0]?.imageUrl ||
                      product.images?.[0]?.url ||
                      product.image;
                    const rawStock =
                      product.totalStock !== undefined
                        ? product.totalStock
                        : product.stock !== undefined
                        ? product.stock
                        : product.variants?.reduce(
                            (s, v) => s + (v.stock || 0),
                            0,
                          );
                    const isKnownStock = rawStock !== undefined;
                    const stock = isKnownStock ? rawStock : 0;
                    // Sắp hết hàng tính theo từng phân loại (cùng cách đếm với trang Tổng quan):
                    // chỉ cần một phân loại dưới ngưỡng (Cài đặt) là cảnh báo, dù tổng tồn kho của sản phẩm còn nhiều
                    const lowVariants = (product.variants || []).filter((v) => Number(v.stock) < lowStockThreshold);
                    const isLowStock =
                      lowVariants.length > 0 ||
                      (!(product.variants || []).length &&
                        (isKnownStock ? stock < lowStockThreshold : product.status === "OUT_OF_STOCK"));

                    return (
                      <tr
                        key={product.id}
                        className={`transition ${
                          isLowStock
                            ? "bg-red-50/80 dark:bg-red-950/25 hover:bg-red-100/70 dark:hover:bg-red-950/35 border-l-4 border-l-danger"
                            : "hover:bg-surface-2/60"
                        }`}
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-md bg-surface-2 border border-line overflow-hidden shrink-0 flex items-center justify-center">
                              {primaryImg ? (
                                <img
                                  src={primaryImg}
                                  alt={product.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Package className="w-6 h-6 text-ink-subtle" />
                              )}
                            </div>
                            <div className="min-w-0 max-w-[220px]">
                              <p className="font-bold text-ink line-clamp-1">
                                {product.name}
                              </p>
                              <p className="text-[11px] text-ink-subtle mt-0.5">
                                Slug: /{product.slug}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded bg-accent-soft text-accent text-[11px] font-bold">
                            {product.brand?.name ||
                              product.brand ||
                              "Delta Sport"}
                          </span>
                          <p className="text-[12px] text-ink-muted mt-1">
                            {product.category?.name ||
                              product.category ||
                              "Thể thao"}
                          </p>
                        </td>

                        <td className="py-3 px-3">
                          <p className="font-bold text-ink">
                            {product.primarySku || product.sku || product.variants?.[0]?.sku || "SKU-STD"}
                          </p>
                          <p className="text-[11.5px] text-ink-muted">
                            {product.variantCount ?? product.variants?.length ?? 1} phân loại
                          </p>
                        </td>

                        <td className="py-3 px-3">
                          {product.salePrice && product.salePrice < product.basePrice ? (
                            <>
                              <p className="font-bold text-accent">
                                {formatCurrency(product.salePrice)}
                              </p>
                              <p className="text-[11px] text-ink-subtle line-through">
                                {formatCurrency(product.basePrice)}
                              </p>
                            </>
                          ) : (
                            <p className="font-bold text-accent">
                              {formatCurrency(product.basePrice)}
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          {isKnownStock ? (
                            <>
                              <span
                                className={`font-bold ${
                                  isLowStock ? "text-danger" : "text-ink"
                                }`}
                              >
                                {stock} chiếc
                              </span>
                              {(product.variants || []).length > 1 && (
                                <span className="block text-[10px] text-ink-subtle">
                                  tổng {product.variants.length} phân loại
                                </span>
                              )}
                              {isLowStock && (
                                <span className="block text-[10px] text-danger font-bold">
                                  {lowVariants.length > 0
                                    ? `${lowVariants.length}/${product.variants.length} phân loại sắp hết`
                                    : stock === 0
                                      ? "Hết hàng!"
                                      : "Sắp hết!"}
                                </span>
                              )}
                              {lowVariants.slice(0, 3).map((v) => (
                                <span key={v.id} className="block text-[10.5px] text-danger">
                                  {[v.size, v.color].filter(Boolean).join(" · ") || v.sku}: còn {Number(v.stock) || 0}
                                </span>
                              ))}
                              {lowVariants.length > 3 && (
                                <span className="block text-[10.5px] text-danger">
                                  và {lowVariants.length - 3} phân loại khác
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <span
                                className={`font-bold ${
                                  product.status === "OUT_OF_STOCK"
                                    ? "text-danger"
                                    : "text-ink"
                                }`}
                              >
                                {product.status === "OUT_OF_STOCK"
                                  ? "0 chiếc"
                                  : "Còn hàng"}
                              </span>
                              {product.status === "OUT_OF_STOCK" ? (
                                <span className="block text-[10px] text-danger font-bold">
                                  Hết hàng!
                                </span>
                              ) : (
                                <span className="block text-[10px] text-ink-subtle">
                                  Nhiều phân loại
                                </span>
                              )}
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          <p className="font-semibold text-ink">
                            Đã bán: <strong>{product.soldCount || 0}</strong>
                          </p>
                          <p className="text-[11.5px] text-amber-500 font-bold">
                            ★ {product.avgRating?.toFixed(1) || "5.0"}
                          </p>
                        </td>

                        <td className="py-3 px-3">{getStatusBadge(product)}</td>

                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setStockProduct(product)}
                              className="p-1.5 rounded-md hover:bg-surface-2 text-ink-muted hover:text-emerald-600 transition cursor-pointer"
                              title="Nhập hàng / kiểm kê"
                            >
                              <PackagePlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditProduct(product)}
                              className="p-1.5 rounded-md hover:bg-surface-2 text-ink-muted hover:text-accent transition cursor-pointer"
                              title="Chỉnh sửa sản phẩm"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(product)}
                              className="p-1.5 rounded-md hover:bg-danger-soft text-ink-muted hover:text-danger transition cursor-pointer"
                              title="Xóa sản phẩm"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Thanh phân trang & Tóm tắt số lượng */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-line text-[12.5px] text-ink-muted">
              <div className="flex items-center flex-wrap gap-1.5 text-[12.5px] text-ink-muted">
                <span>Hiển thị</span>
                <strong className="font-bold text-ink">
                  {totalProducts === 0
                    ? 0
                    : safePage * ITEMS_PER_PAGE + 1}
                </strong>
                <span>-</span>
                <strong className="font-bold text-ink">
                  {Math.min(
                    (safePage + 1) * ITEMS_PER_PAGE,
                    totalProducts,
                  )}
                </strong>
                <span>trên tổng số</span>
                <strong className="font-bold text-ink">{totalProducts}</strong>
                <span>sản phẩm</span>
              </div>
              <Pagination
                page={safePage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          </div>
        )}

        {/* TAB 2: CATEGORIES (Matching Image 1 & Image 6) */}
        {activeTab === "categories" && (
          <div className="bg-surface rounded-lg border border-line p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <p className="text-[13px] text-ink-muted">Danh sách danh mục</p>
              <button
                type="button"
                onClick={() => openModal("admin_category_modal")}
                className="px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm Danh Mục</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-surface-2 text-[11px] font-extrabold uppercase text-ink-muted border-b border-line">
                    <th className="py-3 px-3">Mã</th>
                    <th className="py-3 px-3">TÊN DANH MỤC</th>
                    <th className="py-3 px-3">SLUG URL</th>
                    <th className="py-3 px-3">DANH MỤC CHA</th>
                    <th className="py-3 px-3">SỐ SẢN PHẨM</th>
                    <th className="py-3 px-3">TRẠNG THÁI</th>
                    <th className="py-3 px-3 text-right">HÀNH ĐỘNG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {categoriesList.map((cat) => {
                    const parentCat = categoriesList.find(
                      (c) => c.id === cat.parentId,
                    );
                    const prodCount = products.filter((p) => {
                      const pCatId = p.categoryId || p.category?.id;
                      const pCatName = p.categoryName || p.category?.name || p.category;
                      return (pCatId && String(pCatId) === String(cat.id)) || pCatName === cat.name;
                    }).length;

                    return (
                      <tr
                        key={cat.id}
                        className="hover:bg-surface-2/60 transition"
                      >
                        <td className="py-3 px-3 font-bold text-ink-muted">
                          #{cat.id}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-md bg-surface-2 border border-line overflow-hidden shrink-0 flex items-center justify-center">
                              {cat.imageUrl ? (
                                <img
                                  src={cat.imageUrl}
                                  alt={cat.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="font-bold text-accent text-[12px]">
                                  {(cat.name?.[0] || "C").toUpperCase()}
                                </span>
                              )}
                            </div>
                            <span className="font-bold text-ink">
                              {cat.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-ink-muted">{cat.slug}</td>
                        <td className="py-3 px-3 text-ink-muted">
                          {parentCat ? parentCat.name : "— Danh mục gốc"}
                        </td>
                        <td className="py-3 px-3 font-bold text-accent">
                          {prodCount} SP
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            Hiển thị
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                openModal("admin_category_modal", {
                                  category: cat,
                                })
                              }
                              className="p-1.5 rounded-md hover:bg-surface-2 text-ink-muted hover:text-accent transition cursor-pointer"
                              title="Chỉnh sửa danh mục"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat)}
                              className="p-1.5 rounded-md hover:bg-danger-soft text-ink-muted hover:text-danger transition cursor-pointer"
                              title="Xóa danh mục"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: BRANDS (Matching Image 2 & Image 5) */}
        {activeTab === "brands" && (
          <div className="bg-surface rounded-lg border border-line p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <p className="text-[13px] text-ink-muted">
                Danh sách thương hiệu
              </p>
              <button
                type="button"
                onClick={() => openModal("admin_brand_modal")}
                className="px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm Thương Hiệu</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {brandsList.map((b) => {
                const prodCount = products.filter((p) => {
                  const pBrandId = p.brandId || p.brand?.id;
                  const pBrandName = p.brandName || p.brand?.name || p.brand;
                  return (pBrandId && String(pBrandId) === String(b.id)) || pBrandName === b.name;
                }).length;

                return (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl border border-line bg-surface flex items-center justify-between hover:border-accent/40 transition shadow-2xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-surface-2 border border-line overflow-hidden shrink-0 flex items-center justify-center p-1">
                        {b.logoUrl ? (
                          <img
                            src={b.logoUrl}
                            alt={b.name}
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                              const fallback = e.currentTarget.nextElementSibling;
                              if (fallback) fallback.style.display = 'flex';
                            }}
                          />
                        ) : null}
                        <span 
                          style={{ display: b.logoUrl ? 'none' : 'flex' }}
                          className="w-full h-full items-center justify-center text-lg font-bold text-accent"
                        >
                          {(b.name?.[0] || "B").toUpperCase()}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-[15px] font-bold text-ink">
                            {b.name}
                          </h3>
                          <span className="px-2 py-0.2 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10.5px] font-bold">
                            Active
                          </span>
                        </div>
                        <p
                          className="text-[12px] text-ink-muted mt-0.5 line-clamp-1 max-w-[200px]"
                          title={b.description || "Chưa có mô tả"}
                        >
                          {b.description || "Chưa có mô tả"} • /{b.slug}
                        </p>
                        <p className="text-[12px] font-bold text-accent mt-0.5">
                          {prodCount} sản phẩm
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          openModal("admin_brand_modal", { brand: b })
                        }
                        className="p-1.5 rounded-md hover:bg-surface-2 text-ink-muted hover:text-accent transition cursor-pointer border border-line"
                        title="Chỉnh sửa thương hiệu"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBrand(b)}
                        className="p-1.5 rounded-md hover:bg-danger-soft text-ink-muted hover:text-danger transition cursor-pointer border border-line"
                        title="Xóa thương hiệu"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {stockProduct && (
        <StockModal
          product={stockProduct}
          onClose={() => setStockProduct(null)}
          onDone={(message) => {
            setStockProduct(null);
            showToast(message, "success");
            fetchAdminProducts();
            refreshCatalogStats();
          }}
        />
      )}
    </AdminLayout>
  );
}
