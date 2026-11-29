package com.sportecommerce.service.impl;

import com.sportecommerce.cache.ProductCacheEvictor;
import com.sportecommerce.dto.request.AdjustStockRequest;
import com.sportecommerce.dto.request.ImportStockRequest;
import com.sportecommerce.dto.response.PageResponse;
import com.sportecommerce.dto.response.StockMovementResponse;
import com.sportecommerce.entity.Product;
import com.sportecommerce.entity.ProductVariant;
import com.sportecommerce.entity.StockMovement;
import com.sportecommerce.entity.User;
import com.sportecommerce.enums.StockMovementType;
import com.sportecommerce.exception.BadRequestException;
import com.sportecommerce.exception.ResourceNotFoundException;
import com.sportecommerce.repository.ProductVariantRepository;
import com.sportecommerce.repository.StockMovementRepository;
import com.sportecommerce.repository.UserRepository;
import com.sportecommerce.repository.spec.StockMovementSpecification;
import com.sportecommerce.service.InventoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InventoryServiceImpl implements InventoryService {

    private static final int MAX_STOCK = 10_000_000;

    private final ProductVariantRepository variantRepository;
    private final StockMovementRepository movementRepository;
    private final UserRepository userRepository;
    private final ProductCacheEvictor productCacheEvictor;

    @Override
    @Transactional
    public List<StockMovementResponse> importStock(Long actorId, ImportStockRequest request) {
        User actor = getActor(actorId);

        // Gộp các dòng trùng phân loại và sắp xếp theo id để khóa dòng luôn theo cùng một thứ tự (tránh khóa chéo)
        Map<Long, Integer> quantities = new TreeMap<>();
        for (ImportStockRequest.Item item : request.getItems()) {
            quantities.merge(item.getVariantId(), item.getQuantity(), Integer::sum);
        }

        String note = blankToNull(request.getNote());
        List<StockMovement> saved = new ArrayList<>();
        for (Map.Entry<Long, Integer> e : quantities.entrySet()) {
            ProductVariant variant = lockVariant(e.getKey());
            int current = variant.getStock() == null ? 0 : variant.getStock();
            long next = (long) current + e.getValue();
            if (next > MAX_STOCK) {
                throw new BadRequestException("Tồn kho sau khi nhập vượt quá giới hạn cho phép của phân loại " + label(variant));
            }
            variant.setStock((int) next);
            saved.add(movementRepository.save(StockMovement.builder()
                    .variant(variant)
                    .type(StockMovementType.IMPORT)
                    .quantityChange(e.getValue())
                    .stockAfter((int) next)
                    .note(note != null ? note : "Nhập hàng")
                    .createdBy(actor)
                    .build()));
        }
        productCacheEvictor.evictAfterCommit();
        return saved.stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Override
    @Transactional
    public List<StockMovementResponse> adjustStock(Long actorId, AdjustStockRequest request) {
        User actor = getActor(actorId);

        Map<Long, Integer> targets = new TreeMap<>();
        for (AdjustStockRequest.Item item : request.getItems()) {
            targets.put(item.getVariantId(), item.getNewStock());
        }

        String reason = request.getReason().trim();
        List<StockMovement> saved = new ArrayList<>();
        for (Map.Entry<Long, Integer> e : targets.entrySet()) {
            ProductVariant variant = lockVariant(e.getKey());
            int current = variant.getStock() == null ? 0 : variant.getStock();
            int delta = e.getValue() - current;
            if (delta == 0) {
                continue; // số thực tế trùng số trên hệ thống: không cần ghi
            }
            variant.setStock(e.getValue());
            saved.add(movementRepository.save(StockMovement.builder()
                    .variant(variant)
                    .type(StockMovementType.ADJUSTMENT)
                    .quantityChange(delta)
                    .stockAfter(e.getValue())
                    .note("Kiểm kê: " + reason)
                    .createdBy(actor)
                    .build()));
        }
        if (!saved.isEmpty()) {
            productCacheEvictor.evictAfterCommit();
        }
        return saved.stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<StockMovementResponse> getMovements(StockMovementType type, String keyword, Pageable pageable) {
        Page<StockMovement> page = movementRepository.findAll(StockMovementSpecification.filterBy(type, keyword), pageable);
        return PageResponse.<StockMovementResponse>builder()
                .content(page.getContent().stream().map(this::toResponse).collect(Collectors.toList()))
                .page(page.getNumber())
                .size(page.getSize())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .last(page.isLast())
                .build();
    }

    // REQUIRES_NEW: chạy sau khi đơn đã commit; lỗi ghi sổ không được làm hỏng đơn hàng
    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void logOrderPlaced(Long orderId) {
        movementRepository.logOrderMovements(orderId, StockMovementType.SALE.name(), -1, "Bán hàng");
    }

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void logOrderRestocked(Long orderId, StockMovementType type) {
        String note = type == StockMovementType.ORDER_RETURN ? "Khách trả hàng" : "Hủy đơn, hàng quay lại kho";
        movementRepository.logOrderMovements(orderId, type.name(), 1, note);
    }

    private ProductVariant lockVariant(Long variantId) {
        return variantRepository.findByIdWithLock(variantId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phân loại sản phẩm này"));
    }

    private User getActor(Long actorId) {
        return userRepository.findById(actorId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản nhân viên"));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static String label(ProductVariant v) {
        String size = v.getSize() == null ? "" : v.getSize().trim();
        String color = v.getColor() == null ? "" : v.getColor().trim();
        String text = (size + " " + color).trim();
        return text.isEmpty() ? v.getSku() : text;
    }

    private StockMovementResponse toResponse(StockMovement m) {
        ProductVariant v = m.getVariant();
        Product p = v.getProduct();
        String size = v.getSize() == null ? "" : v.getSize().trim();
        String color = v.getColor() == null ? "" : v.getColor().trim();
        String variantLabel = size.isEmpty() ? color : (color.isEmpty() ? size : size + " · " + color);
        return StockMovementResponse.builder()
                .id(m.getId())
                .variantId(v.getId())
                .productId(p != null ? p.getId() : null)
                .productName(p != null ? p.getName() : null)
                .sku(v.getSku())
                .variantLabel(variantLabel)
                .type(m.getType())
                .quantityChange(m.getQuantityChange())
                .stockAfter(m.getStockAfter())
                .note(m.getNote())
                .orderId(m.getOrderId())
                .createdByName(m.getCreatedBy() != null ? m.getCreatedBy().getFullName() : null)
                .createdAt(m.getCreatedAt())
                .build();
    }
}
