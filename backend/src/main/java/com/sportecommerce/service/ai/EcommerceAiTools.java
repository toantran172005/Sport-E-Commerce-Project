package com.sportecommerce.service.ai;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.CartItemRequest;
import com.sportecommerce.dto.request.CreatePaymentRequest;
import com.sportecommerce.dto.request.OrderItemRequest;
import com.sportecommerce.dto.request.PlaceOrderRequest;
import com.sportecommerce.dto.response.CartResponse;
import com.sportecommerce.dto.response.ChatProductDto;
import com.sportecommerce.dto.response.OrderDetailResponse;
import com.sportecommerce.dto.response.PaymentResponse;
import com.sportecommerce.dto.response.PlaceOrderResponse;
import com.sportecommerce.entity.Coupon;
import com.sportecommerce.entity.Product;
import com.sportecommerce.entity.ProductImage;
import com.sportecommerce.entity.ProductVariant;
import com.sportecommerce.entity.UserAddress;
import com.sportecommerce.enums.DiscountType;
import com.sportecommerce.enums.PaymentMethod;
import com.sportecommerce.enums.ProductStatus;
import com.sportecommerce.repository.CouponRepository;
import com.sportecommerce.repository.ProductRepository;
import com.sportecommerce.repository.ProductVariantRepository;
import com.sportecommerce.repository.UserAddressRepository;
import com.sportecommerce.security.UserPrincipal;
import com.sportecommerce.service.CartService;
import com.sportecommerce.service.OrderService;
import com.sportecommerce.service.PaymentService;
import com.sportecommerce.service.WishlistService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.ai.document.Document;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class EcommerceAiTools {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(EcommerceAiTools.class);
    private static final Locale VI_LOCALE = Locale.of("vi", "VN");

    private final VectorStore vectorStore;
    private final UserAddressRepository userAddressRepository;
    private final WishlistService wishlistService;
    private final CartService cartService;
    private final OrderService orderService;
    private final PaymentService paymentService;
    private final CouponRepository couponRepository;
    private final ProductRepository productRepository;
    private final ProductVariantRepository productVariantRepository;

    private final ThreadLocal<Set<String>> actions = ThreadLocal.withInitial(HashSet::new);
    private final ThreadLocal<String> paymentUrl = new ThreadLocal<>();
    private final ThreadLocal<List<ChatProductDto>> foundProducts = ThreadLocal.withInitial(ArrayList::new);

    private final ThreadLocal<String> currentConversationId = new ThreadLocal<>();
    private final Map<String, List<Long>> recentConversationProducts = new ConcurrentHashMap<>();

    public EcommerceAiTools(
            VectorStore vectorStore,
            UserAddressRepository userAddressRepository,
            WishlistService wishlistService,
            CartService cartService,
            OrderService orderService,
            PaymentService paymentService,
            CouponRepository couponRepository,
            ProductRepository productRepository,
            ProductVariantRepository productVariantRepository
    ) {
        this.vectorStore = vectorStore;
        this.userAddressRepository = userAddressRepository;
        this.wishlistService = wishlistService;
        this.cartService = cartService;
        this.orderService = orderService;
        this.paymentService = paymentService;
        this.couponRepository = couponRepository;
        this.productRepository = productRepository;
        this.productVariantRepository = productVariantRepository;
    }

    public void setCurrentConversationId(String conversationId) {
        this.currentConversationId.set(conversationId);
    }

    @Tool(description = "Tìm kiếm sản phẩm thể thao theo từ khóa, bộ môn, danh mục, giá cả hoặc mô tả")
    public String searchProducts(String query) {
        log.info("[AI TOOL] searchProducts query='{}'", query);
        String normalizedQuery = query == null ? "" : query.trim().toLowerCase();

        Map<Long, Product> matchedMap = new java.util.LinkedHashMap<>();

        /* 1. Ưu tiên tìm kiếm nhanh trực tiếp trong Database (<50ms, không N+1) */
        try {
            List<Product> directMatches = productRepository.searchActiveByKeyword(query.trim());
            for (Product p : directMatches) {
                matchedMap.put(p.getId(), p);
            }
        } catch (Exception e) {
            log.warn("[AI TOOL] Direct DB search failed: {}", e.getMessage());
        }

        /* 2. Nếu tìm cụm từ chính xác chưa ra hoặc ít hơn 3, quét theo từ khóa thể thao chính */
        if (matchedMap.size() < 3) {
            try {
                String[] words = normalizedQuery.split("\\s+");
                for (String word : words) {
                    if (word.length() >= 3 && !isStopWord(word)) {
                        List<Product> matches = productRepository.searchActiveByKeyword(word);
                        for (Product p : matches) {
                            matchedMap.putIfAbsent(p.getId(), p);
                            if (matchedMap.size() >= 8) break;
                        }
                    }
                    if (matchedMap.size() >= 8) break;
                }
            } catch (Exception e) {
                log.warn("[AI TOOL] Token DB search failed: {}", e.getMessage());
            }
        }

        /* 3. Chỉ khi DB search không tìm thấy gì (câu hỏi ngữ nghĩa trừu tượng), mới gọi Vector Store */
        if (matchedMap.isEmpty()) {
            try {
                List<Document> documents = vectorStore.similaritySearch(
                        SearchRequest.builder()
                                .query(query)
                                .topK(5)
                                .similarityThreshold(0.2)
                                .build()
                );
                if (documents != null && !documents.isEmpty()) {
                    List<Long> docIds = new ArrayList<>();
                    for (Document doc : documents) {
                        Object pIdObj = doc.getMetadata().get("productId");
                        if (pIdObj != null) {
                            try {
                                docIds.add(Long.valueOf(String.valueOf(pIdObj)));
                            } catch (Exception ignored) {
                            }
                        }
                    }
                    if (!docIds.isEmpty()) {
                        List<Product> fromDb = productRepository.findByIdInAndDeletedAtIsNull(docIds);
                        for (Product p : fromDb) {
                            if (p.getStatus() == ProductStatus.ACTIVE) {
                                matchedMap.put(p.getId(), p);
                            }
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("[AI TOOL] Vector search failed: {}", e.getMessage());
            }
        }

        /* 4. Fallback nếu vẫn rỗng */
        List<Product> products = new ArrayList<>(matchedMap.values());
        if (products.isEmpty()) {
            products.addAll(productRepository.findByStatusAndDeletedAtIsNull(ProductStatus.ACTIVE));
        }

        /* 5. Phân loại và lọc thông minh chống nhầm lẫn */
        boolean asksForRacket = normalizedQuery.contains("vợt") || normalizedQuery.contains("racket");
        boolean asksForShoe = normalizedQuery.contains("giày") || normalizedQuery.contains("shoe") || normalizedQuery.contains("sneaker");
        boolean asksForRunning = normalizedQuery.contains("chạy bộ") || normalizedQuery.contains("chạy") || normalizedQuery.contains("running") || normalizedQuery.contains("marathon");
        boolean asksForLowestPrice = normalizedQuery.contains("thấp nhất") || normalizedQuery.contains("giá rẻ") || normalizedQuery.contains("rẻ nhất") || normalizedQuery.contains("dưới");

        List<Product> filtered = new ArrayList<>();
        for (Product p : products) {
            String pName = p.getName() == null ? "" : p.getName().toLowerCase();
            String cName = p.getCategory() != null && p.getCategory().getName() != null ? p.getCategory().getName().toLowerCase() : "";
            String sType = p.getSportType() == null ? "" : p.getSportType().toLowerCase();

            if (asksForRacket && !asksForShoe) {
                if (!pName.contains("vợt") && !cName.contains("vợt")) {
                    continue;
                }
            }
            if (asksForShoe && !asksForRacket) {
                if (!pName.contains("giày") && !cName.contains("giày")) {
                    continue;
                }
            }
            if (asksForRunning) {
                boolean isRun = pName.contains("chạy") || cName.contains("chạy") || sType.contains("chạy")
                        || pName.contains("run") || cName.contains("run") || sType.contains("run") || sType.contains("marathon");
                if (!isRun) {
                    continue;
                }
            }
            filtered.add(p);
        }

        if (filtered.isEmpty() && !products.isEmpty()) {
            filtered = products;
        }

        if (asksForLowestPrice) {
            filtered.sort(Comparator.comparingDouble(this::calculateMinPrice));
        }

        if (filtered.isEmpty()) {
            return "Không tìm thấy sản phẩm phù hợp với yêu cầu của khách hàng.";
        }

        List<Product> topProducts = filtered.stream().limit(4).toList();
        List<Long> savedIds = new ArrayList<>();
        StringBuilder result = new StringBuilder("Danh sách sản phẩm phù hợp:\n");

        NumberFormat currencyFormat = NumberFormat.getCurrencyInstance(VI_LOCALE);

        for (Product p : topProducts) {
            savedIds.add(p.getId());

            String imgUrl = null;
            if (p.getProductImages() != null && !p.getProductImages().isEmpty()) {
                imgUrl = p.getProductImages().stream()
                        .filter(img -> Boolean.TRUE.equals(img.getIsPrimary()))
                        .map(ProductImage::getImageUrl)
                        .findFirst()
                        .orElse(p.getProductImages().get(0).getImageUrl());
            }

            ProductVariant defVar = null;
            if (p.getProductVariants() != null && !p.getProductVariants().isEmpty()) {
                defVar = p.getProductVariants().stream()
                        .filter(v -> !Boolean.FALSE.equals(v.getIsActive()))
                        .findFirst()
                        .orElse(p.getProductVariants().get(0));
            }

            ChatProductDto dto = ChatProductDto.builder()
                    .id(p.getId())
                    .name(p.getName())
                    .slug(p.getSlug())
                    .imageUrl(imgUrl)
                    .basePrice(p.getBasePrice())
                    .salePrice(p.getSalePrice())
                    .avgRating(p.getAvgRating())
                    .reviewCount(p.getReviewCount())
                    .brandName(p.getBrand() != null ? p.getBrand().getName() : "")
                    .categoryName(p.getCategory() != null ? p.getCategory().getName() : "")
                    .defaultVariantId(defVar != null ? defVar.getId() : null)
                    .defaultVariantSize(defVar != null ? defVar.getSize() : null)
                    .defaultVariantColor(defVar != null ? defVar.getColor() : null)
                    .build();

            foundProducts.get().add(dto);

            double minPrice = calculateMinPrice(p);
            result.append("- Sản phẩm: **").append(p.getName()).append("** (ID: ").append(p.getId()).append(")\n")
                    .append("  Danh mục: ").append(p.getCategory() != null ? p.getCategory().getName() : "").append("\n")
                    .append("  Bộ môn: ").append(p.getSportType() != null ? p.getSportType() : "").append("\n")
                    .append("  Giá từ: ").append(currencyFormat.format(minPrice)).append("\n")
                    .append("  Các biến thể sẵn có:\n");

            if (p.getProductVariants() != null) {
                for (ProductVariant v : p.getProductVariants()) {
                    if (Boolean.FALSE.equals(v.getIsActive())) continue;
                    Double vPrice = v.getSalePrice() != null ? v.getSalePrice() : v.getPrice();
                    String formattedPrice = vPrice != null ? currencyFormat.format(vPrice) : currencyFormat.format(minPrice);
                    result.append("    * Variant ID: ").append(v.getId())
                            .append(" - Màu: ").append(v.getColor() != null ? v.getColor() : "Tiêu chuẩn")
                            .append(", Size: ").append(v.getSize() != null ? v.getSize() : "Tiêu chuẩn")
                            .append(", Giá: ").append(formattedPrice)
                            .append(", Tồn kho: ").append(v.getStock() != null ? v.getStock() : 0)
                            .append("\n");
                }
            }
        }

        String convId = currentConversationId.get();
        if (convId != null) {
            recentConversationProducts.put(convId, savedIds);
        }

        result.append("\nLƯU Ý: Khi khách muốn mua hoặc thêm vào giỏ, hãy gọi trực tiếp addToCart với Variant ID tương ứng hoặc tên sản phẩm và màu/size.");
        return result.toString();
    }

    private boolean isStopWord(String word) {
        if (word == null || word.length() < 2) return true;
        return "cho".equals(word) || "cua".equals(word) || "cac".equals(word)
                || "nhung".equals(word) || "hay".equals(word) || "hoac".equals(word)
                || "nao".equals(word) || "gi".equals(word) || "co".equals(word)
                || "duoc".equals(word) || "khong".equals(word) || "nhat".equals(word)
                || "tot".equals(word) || "voi".equals(word) || "muon".equals(word)
                || "can".equals(word) || "tim".equals(word) || "xem".equals(word);
    }

    @Tool(description = "Lấy danh sách địa chỉ giao hàng của khách hàng đang đăng nhập")
    public String getMyAddresses() {
        Long userId = currentUserId();
        if (userId == null) {
            return "Vui lòng đăng nhập để xem danh sách địa chỉ giao hàng.";
        }
        List<UserAddress> addresses = userAddressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(userId);
        if (addresses == null || addresses.isEmpty()) {
            return "Bạn chưa có địa chỉ giao hàng nào.";
        }
        StringBuilder result = new StringBuilder("Danh sách địa chỉ giao hàng:\n");
        for (UserAddress address : addresses) {
            String fullAddr = address.getAddressLine()
                    + (address.getWard() != null ? ", " + address.getWard() : "")
                    + (address.getDistrict() != null ? ", " + address.getDistrict() : "")
                    + (address.getCity() != null ? ", " + address.getCity() : "");
            result.append("- ID: ").append(address.getId())
                    .append(", Người nhận: ").append(address.getRecipientName())
                    .append(", SĐT: ").append(address.getPhoneNumber())
                    .append(", Địa chỉ: ").append(fullAddr)
                    .append(Boolean.TRUE.equals(address.getIsDefault()) ? " (Mặc định)" : "")
                    .append("\n");
        }
        return result.toString();
    }

    @Tool(description = "Tra cứu danh sách đơn hàng gần đây của khách hàng đang đăng nhập kèm trạng thái giao hàng, tổng tiền, mã đơn")
    public String getMyOrders() {
        Long userId = currentUserId();
        if (userId == null) {
            return "Vui lòng đăng nhập để kiểm tra đơn hàng.";
        }
        try {
            ApiResponse<List<OrderDetailResponse>> res = orderService.getMyOrders(userId);
            if (res == null || res.getData() == null || res.getData().isEmpty()) {
                return "Bạn hiện chưa có đơn hàng nào tại Delta Sport.";
            }
            List<OrderDetailResponse> orders = res.getData();
            StringBuilder sb = new StringBuilder("Danh sách đơn hàng của bạn:\n");
            NumberFormat nf = NumberFormat.getCurrencyInstance(VI_LOCALE);
            int count = 0;
            for (OrderDetailResponse o : orders) {
                if (count++ >= 5) break;
                sb.append("- Đơn hàng **#").append(o.getOrderCode()).append("**:")
                        .append("\n  * Trạng thái: ").append(o.getStatus())
                        .append("\n  * Tổng tiền: ").append(o.getTotalAmount() != null ? nf.format(o.getTotalAmount()) : "0 đ")
                        .append("\n  * Thanh toán: ").append(o.getPaymentMethod()).append(" (").append(o.getPaymentStatus()).append(")");
                if (o.getOrderItems() != null && !o.getOrderItems().isEmpty()) {
                    sb.append("\n  * Sản phẩm: ");
                    for (var it : o.getOrderItems()) {
                        sb.append(it.getProductName()).append(" (x").append(it.getQuantity()).append("); ");
                    }
                }
                sb.append("\n");
            }
            return sb.toString();
        } catch (Exception e) {
            log.error("[AI TOOL] getMyOrders failed: {}", e.getMessage(), e);
            return "Không thể tra cứu đơn hàng: " + e.getMessage();
        }
    }

    @Tool(description = "Lấy danh sách các mã giảm giá, voucher khuyến mãi đang có hiệu lực của Delta Sport")
    public String getAvailableCoupons() {
        try {
            List<Coupon> coupons = couponRepository.findByIsActiveTrue();
            if (coupons == null || coupons.isEmpty()) {
                return "Hiện tại hệ thống chưa có mã giảm giá công khai nào.";
            }
            StringBuilder sb = new StringBuilder("Các mã giảm giá đang áp dụng tại Delta Sport:\n");
            NumberFormat nf = NumberFormat.getCurrencyInstance(VI_LOCALE);
            for (Coupon c : coupons) {
                String valStr = c.getDiscountType() == DiscountType.PERCENTAGE
                        ? (c.getDiscountValue() + "%")
                        : nf.format(c.getDiscountValue());
                sb.append("- Mã: **").append(c.getCode()).append("**")
                        .append(" - Giảm: ").append(valStr);
                if (c.getMinOrderAmount() != null && c.getMinOrderAmount() > 0) {
                    sb.append(" (Đơn tối thiểu: ").append(nf.format(c.getMinOrderAmount())).append(")");
                }
                if (c.getMaxDiscountAmount() != null && c.getMaxDiscountAmount() > 0) {
                    sb.append(" (Giảm tối đa: ").append(nf.format(c.getMaxDiscountAmount())).append(")");
                }
                sb.append("\n");
            }
            return sb.toString();
        } catch (Exception e) {
            log.error("[AI TOOL] getAvailableCoupons failed: {}", e.getMessage(), e);
            return "Không thể lấy danh sách mã giảm giá: " + e.getMessage();
        }
    }

    @Tool(description = "Xem thông tin chi tiết đầy đủ của một sản phẩm: mô tả, chất liệu, tính năng, bảng biến thể (màu, size, giá, tồn kho) theo productId hoặc productName")
    public String getProductDetails(Long productId, String productName) {
        Product p = resolveProduct(productId, productName);
        if (p == null) {
            return "Không tìm thấy thông tin sản phẩm yêu cầu.";
        }
        NumberFormat nf = NumberFormat.getCurrencyInstance(VI_LOCALE);
        StringBuilder sb = new StringBuilder();
        sb.append("Chi tiết sản phẩm **").append(p.getName()).append("** (ID: ").append(p.getId()).append("):\n")
                .append("- Thương hiệu: ").append(p.getBrand() != null ? p.getBrand().getName() : "Delta Sport").append("\n")
                .append("- Danh mục: ").append(p.getCategory() != null ? p.getCategory().getName() : "").append("\n")
                .append("- Bộ môn: ").append(p.getSportType() != null ? p.getSportType() : "").append("\n")
                .append("- Giá cơ sở: ").append(p.getBasePrice() != null ? nf.format(p.getBasePrice()) : "").append("\n");
        if (p.getDescription() != null && !p.getDescription().isBlank()) {
            sb.append("- Mô tả & Công nghệ: ").append(p.getDescription()).append("\n");
        }
        sb.append("- Các phiên bản (size / màu / kho / giá):\n");
        if (p.getProductVariants() != null) {
            for (ProductVariant v : p.getProductVariants()) {
                if (Boolean.FALSE.equals(v.getIsActive())) continue;
                Double price = v.getSalePrice() != null ? v.getSalePrice() : v.getPrice();
                sb.append("  * Variant ID: ").append(v.getId())
                        .append(" | Size: ").append(v.getSize() != null ? v.getSize() : "Tiêu chuẩn")
                        .append(" | Màu: ").append(v.getColor() != null ? v.getColor() : "Tiêu chuẩn")
                        .append(" | Giá: ").append(price != null ? nf.format(price) : "")
                        .append(" | Còn hàng: ").append(v.getStock() != null ? v.getStock() : 0)
                        .append("\n");
            }
        }
        return sb.toString();
    }

    @Tool(description = "Thêm sản phẩm vào danh sách yêu thích của khách hàng đang đăng nhập. Có thể truyền productId hoặc productName")
    public String addToWishlist(Long productId, String productName) {
        log.info("[AI TOOL] addToWishlist inputProductId={}, productName={}", productId, productName);
        Long userId = currentUserId();
        if (userId == null) {
            return "Vui lòng đăng nhập để thêm sản phẩm vào danh sách yêu thích.";
        }

        Product resolvedProduct = resolveProduct(productId, productName);
        if (resolvedProduct == null) {
            return "Chưa thể xác định được sản phẩm cần thêm vào danh sách yêu thích. Bạn vui lòng cho mình biết tên sản phẩm nhé!";
        }

        try {
            wishlistService.addToWishlist(userId, resolvedProduct.getId());
            markAction("WISHLIST_UPDATED");
            log.info("[AI TOOL] addToWishlist SUCCESS userId={}, productId={}", userId, resolvedProduct.getId());
            return "Đã thêm **" + resolvedProduct.getName() + "** vào danh sách yêu thích của bạn thành công.";
        } catch (Exception e) {
            log.error("[AI TOOL] addToWishlist FAILED userId={}, productId={}", userId, resolvedProduct.getId(), e);
            return "Không thể thêm vào danh sách yêu thích: " + e.getMessage();
        }
    }

    @Tool(description = "Thêm sản phẩm vào giỏ hàng của khách hàng đang đăng nhập. Có thể truyền variantId, số lượng, tên sản phẩm (productName) và thông tin màu/size (variantInfo)")
    public String addToCart(Long variantId, Integer quantity, String productName, String variantInfo) {
        log.info("[AI TOOL] addToCart inputVariantId={}, quantity={}, productName={}, variantInfo={}",
                variantId, quantity, productName, variantInfo);
        Long userId = currentUserId();
        if (userId == null) {
            return "Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.";
        }

        int qty = (quantity == null || quantity <= 0) ? 1 : quantity;

        ProductVariant resolvedVariant = resolveVariant(variantId, productName, variantInfo);
        if (resolvedVariant == null) {
            return "Chưa thể xác định biến thể sản phẩm phù hợp. Bạn vui lòng cho mình biết tên sản phẩm và size hoặc màu cụ thể nhé!";
        }

        try {
            CartItemRequest request = CartItemRequest.builder()
                    .variantId(resolvedVariant.getId())
                    .quantity(qty)
                    .build();
            CartResponse response = cartService.addToCart(userId, request);
            markAction("CART_UPDATED");
            log.info("[AI TOOL] addToCart SUCCESS userId={}, variantId={}", userId, resolvedVariant.getId());

            String pName = resolvedVariant.getProduct() != null ? resolvedVariant.getProduct().getName() : "";
            String varDetail = (resolvedVariant.getSize() != null ? resolvedVariant.getSize() : "")
                    + (resolvedVariant.getColor() != null ? " (" + resolvedVariant.getColor() + ")" : "");
            return "Đã thêm " + qty + " sản phẩm **" + pName + "** " + varDetail.trim() + " vào giỏ hàng thành công. Hiện giỏ hàng có " + response.getTotalItems() + " món.";
        } catch (Exception e) {
            log.error("[AI TOOL] addToCart FAILED userId={}, variantId={}", userId, resolvedVariant.getId(), e);
            return "Không thể thêm vào giỏ hàng: " + e.getMessage();
        }
    }

    @Tool(description = "Đặt hàng cho khách hàng đang đăng nhập sau khi khách đã xác nhận đồng ý")
    public String placeOrder(
            Long variantId,
            int quantity,
            Long shippingAddressId,
            String paymentMethod,
            String shippingProviderCode,
            String couponCode,
            String note
    ) {
        Long userId = currentUserId();
        if (userId == null) {
            return "Vui lòng đăng nhập để đặt hàng.";
        }
        if (variantId == null || quantity <= 0) {
            return "Thông tin sản phẩm hoặc số lượng không hợp lệ.";
        }

        ProductVariant variant = productVariantRepository.findById(variantId).orElse(null);
        if (variant == null) {
            var variants = productVariantRepository.findByProduct_Id(variantId);
            if (!variants.isEmpty()) {
                variant = variants.get(0);
            } else {
                return "Không tìm thấy biến thể sản phẩm cần đặt hàng.";
            }
        }

        if (shippingAddressId == null) {
            List<UserAddress> addresses = userAddressRepository.findByUserIdOrderByIsDefaultDescCreatedAtDesc(userId);
            if (addresses == null || addresses.isEmpty()) {
                return "Bạn chưa có địa chỉ giao hàng. Vui lòng thêm địa chỉ trước khi đặt hàng.";
            }
            shippingAddressId = addresses.get(0).getId();
        }

        PaymentMethod method;
        boolean isVnPay = false;
        String normalizedMethod = paymentMethod == null ? "COD" : paymentMethod.trim().toUpperCase();
        if (normalizedMethod.contains("VNPAY") || normalizedMethod.contains("BANK") || normalizedMethod.contains("CHUYEN_KHOAN")) {
            method = PaymentMethod.BANK_TRANSFER;
            isVnPay = true;
        } else {
            method = PaymentMethod.COD;
        }

        Long couponId = null;
        if (couponCode != null && !couponCode.isBlank()) {
            Coupon coupon = couponRepository.findByCodeAndIsActiveTrue(couponCode.trim()).orElse(null);
            if (coupon == null) {
                return "Mã giảm giá không hợp lệ hoặc đã hết hiệu lực.";
            }
            couponId = coupon.getId();
        }

        OrderItemRequest item = OrderItemRequest.builder()
                .variantId(variantId)
                .quantity(quantity)
                .build();

        PlaceOrderRequest request = PlaceOrderRequest.builder()
                .shippingAddressId(shippingAddressId)
                .items(item)
                .couponId(couponId)
                .paymentMethod(method)
                .shippingProviderCode(shippingProviderCode)
                .note(note)
                .build();

        ApiResponse<PlaceOrderResponse> orderResponse = orderService.placeOrder(userId, request);
        if (orderResponse == null || orderResponse.getData() == null) {
            return "Đặt hàng thất bại. Vui lòng thử lại.";
        }

        PlaceOrderResponse placedOrder = orderResponse.getData();
        markAction("ORDER_PLACED");

        if (isVnPay) {
            HttpServletRequest httpRequest = currentHttpRequest();
            if (httpRequest == null) {
                return "Đã tạo đơn hàng #" + placedOrder.getOrderCode() + " nhưng không thể khởi tạo thanh toán VNPAY trong ngữ cảnh hiện tại.";
            }
            CreatePaymentRequest paymentRequest = CreatePaymentRequest.builder()
                    .orderId(placedOrder.getOrderId())
                    .method(PaymentMethod.BANK_TRANSFER)
                    .build();
            PaymentResponse paymentResponse = paymentService.createPayment(paymentRequest, httpRequest);
            if (paymentResponse != null && paymentResponse.getPaymentUrl() != null) {
                paymentUrl.set(paymentResponse.getPaymentUrl());
                return "Đã tạo đơn hàng #" + placedOrder.getOrderCode() + " thành công! Vui lòng nhấn nút thanh toán VNPay bên dưới để hoàn tất.";
            }
        }

        return "Đã đặt hàng #" + placedOrder.getOrderCode() + " thành công! Phương thức thanh toán: " + method + ".";
    }

    public void reset() {
        actions.get().clear();
        paymentUrl.remove();
        foundProducts.get().clear();
        currentConversationId.remove();
    }

    public List<ChatProductDto> getFoundProducts() {
        return new ArrayList<>(foundProducts.get());
    }

    public List<String> getActionsPerformed() {
        return new ArrayList<>(actions.get());
    }

    public String getPaymentUrl() {
        return paymentUrl.get();
    }

    private void markAction(String action) {
        actions.get().add(action);
    }

    private Long currentUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof UserPrincipal principal) {
            return principal.getId();
        }
        return null;
    }

    private HttpServletRequest currentHttpRequest() {
        RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
        if (attributes instanceof ServletRequestAttributes servletRequestAttributes) {
            return servletRequestAttributes.getRequest();
        }
        return null;
    }

    private double calculateMinPrice(Product product) {
        List<ProductVariant> variants = product.getProductVariants();
        if (variants == null || variants.isEmpty()) {
            return product.getBasePrice() != null ? product.getBasePrice() : 0.0;
        }
        return variants.stream()
                .map(v -> v.getSalePrice() != null ? v.getSalePrice() : v.getPrice())
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .min()
                .orElse(product.getBasePrice() != null ? product.getBasePrice() : 0.0);
    }

    private Product resolveProduct(Long productId, String productName) {
        if (productId != null && productId > 0) {
            Product p = productRepository.findByIdAndDeletedAtIsNull(productId).orElse(null);
            if (p != null) return p;

            ProductVariant v = productVariantRepository.findById(productId).orElse(null);
            if (v != null && v.getProduct() != null) return v.getProduct();
        }

        if (productName != null && !productName.isBlank()) {
            List<Product> matches = productRepository.searchActiveByKeyword(productName.trim());
            if (!matches.isEmpty()) return matches.get(0);
        }

        String convId = currentConversationId.get();
        if (convId != null) {
            List<Long> recentIds = recentConversationProducts.get(convId);
            if (recentIds != null && !recentIds.isEmpty()) {
                for (Long rId : recentIds) {
                    Product p = productRepository.findByIdAndDeletedAtIsNull(rId).orElse(null);
                    if (p != null) return p;
                }
            }
        }
        return null;
    }

    private ProductVariant resolveVariant(Long variantId, String productName, String variantInfo) {
        if (variantId != null && variantId > 0) {
            ProductVariant v = productVariantRepository.findById(variantId).orElse(null);
            if (v != null) return v;

            Product p = productRepository.findByIdAndDeletedAtIsNull(variantId).orElse(null);
            if (p != null) {
                return pickBestVariant(p, variantInfo);
            }
        }

        Product targetProduct = null;
        if (productName != null && !productName.isBlank()) {
            List<Product> matches = productRepository.searchActiveByKeyword(productName.trim());
            if (!matches.isEmpty()) {
                targetProduct = matches.get(0);
            }
        }

        if (targetProduct == null) {
            String convId = currentConversationId.get();
            if (convId != null) {
                List<Long> recentIds = recentConversationProducts.get(convId);
                if (recentIds != null && !recentIds.isEmpty()) {
                    for (Long rId : recentIds) {
                        Product p = productRepository.findByIdAndDeletedAtIsNull(rId).orElse(null);
                        if (p != null) {
                            if (variantInfo != null && !variantInfo.isBlank()) {
                                ProductVariant matched = pickBestVariant(p, variantInfo);
                                if (matched != null) return matched;
                            }
                            if (targetProduct == null) {
                                targetProduct = p;
                            }
                        }
                    }
                }
            }
        }

        if (targetProduct != null) {
            return pickBestVariant(targetProduct, variantInfo);
        }

        return null;
    }

    private ProductVariant pickBestVariant(Product product, String variantInfo) {
        List<ProductVariant> variants = product.getProductVariants();
        if (variants == null || variants.isEmpty()) {
            variants = productVariantRepository.findByProduct_Id(product.getId());
        }
        if (variants.isEmpty()) return null;

        if (variantInfo != null && !variantInfo.isBlank()) {
            String normalized = variantInfo.toLowerCase();
            String[] tokens = normalized.split("[,\\s/\\-]+");

            ProductVariant bestMatch = null;
            int maxScore = 0;

            for (ProductVariant v : variants) {
                if (Boolean.FALSE.equals(v.getIsActive())) continue;
                String color = v.getColor() == null ? "" : v.getColor().toLowerCase();
                String size = v.getSize() == null ? "" : v.getSize().toLowerCase();
                String sku = v.getSku() == null ? "" : v.getSku().toLowerCase();

                int score = 0;
                for (String token : tokens) {
                    if (token.isBlank()) continue;
                    if (color.contains(token) || size.contains(token) || sku.contains(token)) {
                        score++;
                    }
                }
                if (score > maxScore) {
                    maxScore = score;
                    bestMatch = v;
                }
            }

            if (bestMatch != null && maxScore > 0) {
                return bestMatch;
            }
        }

        return variants.stream()
                .filter(v -> !Boolean.FALSE.equals(v.getIsActive()))
                .findFirst()
                .orElse(variants.get(0));
    }
}
