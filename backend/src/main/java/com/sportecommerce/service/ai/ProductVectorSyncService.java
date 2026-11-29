package com.sportecommerce.service.ai;

import com.sportecommerce.entity.Product;
import com.sportecommerce.entity.ProductVariant;
import com.sportecommerce.enums.ProductStatus;
import com.sportecommerce.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ProductVectorSyncService {

    private static final Logger log = LoggerFactory.getLogger(ProductVectorSyncService.class);

    private final ProductRepository productRepository;
    private final VectorStore vectorStore;
    private final JdbcTemplate vectorJdbcTemplate;

    public ProductVectorSyncService(
            ProductRepository productRepository,
            VectorStore vectorStore,
            @Qualifier("vectorJdbcTemplate") JdbcTemplate vectorJdbcTemplate
    ) {
        this.productRepository = productRepository;
        this.vectorStore = vectorStore;
        this.vectorJdbcTemplate = vectorJdbcTemplate;
    }

    public int syncAllProducts() {
        List<Product> products = productRepository.findByStatusAndDeletedAtIsNull(ProductStatus.ACTIVE);
        List<Document> documents = new ArrayList<>();
        for (Product product : products) {
            documents.add(toDocument(product));
        }
        if (!documents.isEmpty()) {
            vectorStore.accept(documents);
        }
        log.info("Đã đồng bộ {} sản phẩm vào vector store", documents.size());
        return documents.size();
    }

    public void syncProduct(Long productId) {
        Product product = productRepository.findByIdAndDeletedAtIsNull(productId).orElse(null);
        if (product == null || product.getStatus() != ProductStatus.ACTIVE) {
            deleteProductVector(productId);
            return;
        }
        vectorStore.accept(List.of(toDocument(product)));
    }

    public void deleteProductVector(Long productId) {
        vectorStore.delete(List.of(toDocId(productId)));
    }

    private String toDocId(Long productId) {
        if (productId == null) {
            return UUID.randomUUID().toString();
        }
        return UUID.nameUUIDFromBytes(("product-" + productId).getBytes(StandardCharsets.UTF_8)).toString();
    }

    @EventListener(ApplicationReadyEvent.class)
    public void syncOnStartup() {
        try {
            int activeCount = productRepository.findByStatusAndDeletedAtIsNull(ProductStatus.ACTIVE).size();
            Integer count = vectorJdbcTemplate.queryForObject("SELECT COUNT(*) FROM vector_store", Integer.class);
            if (count == null || count < activeCount) {
                syncAllProducts();
            }
        } catch (Exception exception) {
            log.warn("Vector store chưa có dữ liệu hoặc bảng chưa sẵn sàng: {}", exception.getMessage());
            try {
                syncAllProducts();
            } catch (Exception syncException) {
                log.error("Không thể đồng bộ sản phẩm vào vector store khi khởi động: {}", syncException.getMessage());
            }
        }
    }

    private Document toDocument(Product product) {
        List<ProductVariant> variants = product.getProductVariants() == null ? List.of() : product.getProductVariants();
        double minPrice = variants.stream()
                .map(variant -> {
                    Double price = variant.getSalePrice() != null ? variant.getSalePrice() : variant.getPrice();
                    return price != null ? price : product.getBasePrice();
                })
                .filter(Objects::nonNull)
                .mapToDouble(Double::doubleValue)
                .min()
                .orElse(product.getBasePrice() != null ? product.getBasePrice() : 0.0);

        String categoryName = product.getCategory() != null ? product.getCategory().getName() : "";
        String brandName = product.getBrand() != null ? product.getBrand().getName() : "";

        StringBuilder content = new StringBuilder();
        content.append("Product ID: ").append(product.getId()).append("\n");
        content.append("Tên sản phẩm: ").append(safe(product.getName())).append("\n");
        content.append("Danh mục: ").append(safe(categoryName)).append("\n");
        content.append("Thương hiệu: ").append(safe(brandName)).append("\n");
        content.append("Loại thể thao: ").append(safe(product.getSportType())).append("\n");
        content.append("Mô tả: ").append(safe(product.getDescription())).append("\n");
        content.append("Các biến thể còn hàng:\n");
        for (ProductVariant variant : variants) {
            content.append("- Variant ID: ").append(variant.getId())
                    .append(", Màu: ").append(safe(variant.getColor()))
                    .append(", Size: ").append(safe(variant.getSize()))
                    .append(", Giá bán: ").append(safe(variant.getSalePrice() != null ? variant.getSalePrice() : variant.getPrice()))
                    .append(", Tồn kho: ").append(safe(variant.getStock()))
                    .append(", SKU: ").append(safe(variant.getSku()))
                    .append("\n");
        }

        Map<String, Object> metadata = new HashMap<>();
        metadata.put("productId", product.getId());
        metadata.put("productName", safe(product.getName()));
        metadata.put("category", safe(categoryName));
        metadata.put("sportType", safe(product.getSportType()));
        metadata.put("minPrice", minPrice);

        return new Document(toDocId(product.getId()), content.toString(), metadata);
    }

    private String safe(Object value) {
        return value == null ? "" : String.valueOf(value);
    }
}
