package com.sportecommerce.service.impl;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import com.sportecommerce.dto.request.CreateProductRequest;
import com.sportecommerce.dto.request.ProductImageRequest;
import com.sportecommerce.dto.request.ProductVariantRequest;
import com.sportecommerce.dto.request.UpdateProductRequest;
import com.sportecommerce.dto.response.*;
import com.sportecommerce.entity.*;
import com.sportecommerce.enums.ProductStatus;
import com.sportecommerce.exception.AppException;
import com.sportecommerce.exception.ResourceNotFoundException;
import com.sportecommerce.repository.BrandRepository;
import com.sportecommerce.repository.CategoryRepository;
import com.sportecommerce.repository.ProductRepository;
import com.sportecommerce.repository.ProductVariantRepository;
import com.sportecommerce.repository.spec.ProductSpecification;
import com.sportecommerce.service.ProductService;
import com.sportecommerce.util.MapperUtil;
import com.sportecommerce.util.SlugUtil;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProductServiceImpl implements ProductService {
    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final BrandRepository brandRepository;
    private final ProductVariantRepository variantRepository;
    private final MapperUtil mapperUtil;
    private final com.sportecommerce.service.SiteSettingService siteSettingService;

    @Override
    @Transactional
    @CacheEvict(cacheNames = "products", allEntries = true)
    public ProductResponse createProduct(CreateProductRequest request) {
        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Không tìm thấy danh mục này"));

        Brand brand = null;
        if (request.getBrandId() != null) {
            brand = brandRepository.findById(request.getBrandId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Không tìm thấy thương hiệu này"));
        }

        String uniqueSlug = generateUniqueProductSlug(SlugUtil.toSlug(request.getName()));

        Product product = Product.builder()
                .category(category)
                .brand(brand)
                .name(request.getName())
                .slug(uniqueSlug)
                .description(request.getDescription())
                .sportType(request.getSportType())
                .basePrice(request.getBasePrice())
                .salePrice(request.getSalePrice())
                .status(ProductStatus.DRAFT)
                .build();

        List<String> incomingSkus = request.getVariants().stream()
                .map(ProductVariantRequest::getSku)
                .toList();
        List<ProductVariant> existingVariants = variantRepository.findBySkuIn(incomingSkus);
        if (!existingVariants.isEmpty()) {
            throw new AppException("Mã hàng '" + existingVariants.get(0).getSku() + "' đã tồn tại trong hệ thống");
        }
        
        for (ProductVariantRequest vReq : request.getVariants()) {
            ProductVariant variant = ProductVariant.builder()
                    .sku(vReq.getSku())
                    .size(vReq.getSize())
                    .color(vReq.getColor())
                    .price(vReq.getPrice())
                    .salePrice(vReq.getSalePrice())
                    .stock(vReq.getStock())
                    .weightGram(vReq.getWeightGram())
                    .imageUrl(vReq.getImageUrl())
                    .build();
            product.addVariant(variant);
        }

        if (request.getImages() != null) {
            for (ProductImageRequest iReq : request.getImages()) {
                ProductImage image = ProductImage.builder()
                        .imageUrl(iReq.getImageUrl())
                        .isPrimary(Boolean.TRUE.equals(iReq.getIsPrimary()))
                        .sortOrder(iReq.getSortOrder() != null ? iReq.getSortOrder() : 0)
                        .build();
                product.addImage(image);
            }
        }

        Product saved = productRepository.save(product);
        return mapperUtil.mapToProductResponse(saved);
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = "products", allEntries = true)
    public ProductResponse updateProduct(Long id, UpdateProductRequest request){
        Product product = productRepository.findByIdAndDeletedAtIsNull(id).
                orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm này"));

        Category category = categoryRepository.findById(request.getCategoryId()).
                orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy danh mục này"));

        Brand brand = null;
        if (request.getBrandId() != null) {
            brand = brandRepository.findById(request.getBrandId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Không tìm thấy thương hiệu này"));
        }

        if (!product.getName().equals(request.getName())) {
            product.setSlug(generateUniqueProductSlug(SlugUtil.toSlug(request.getName())));
        }

        product.setCategory(category);
        product.setBrand(brand);
        product.setName(request.getName());
        product.setDescription(request.getDescription());
        product.setSportType(request.getSportType());
        product.setBasePrice(request.getBasePrice());
        product.setSalePrice(request.getSalePrice());

        if (request.getStatus() != null) {
            product.setStatus(request.getStatus());
        }

        if (request.getImages() != null && !request.getImages().isEmpty()) {
            product.getProductImages().clear();
            for (ProductImageRequest iReq : request.getImages()) {
                ProductImage image = ProductImage.builder()
                        .imageUrl(iReq.getImageUrl())
                        .isPrimary(Boolean.TRUE.equals(iReq.getIsPrimary()))
                        .sortOrder(iReq.getSortOrder() != null ? iReq.getSortOrder() : 0)
                        .build();
                product.addImage(image);
            }
        }

        if (request.getVariants() != null && !request.getVariants().isEmpty()) {
            java.util.Set<Long> incomingIds = request.getVariants().stream()
                    .map(ProductVariantRequest::getId)
                    .filter(java.util.Objects::nonNull)
                    .collect(java.util.stream.Collectors.toSet());
            product.getProductVariants().removeIf(v -> v.getId() != null && !incomingIds.contains(v.getId()));
            for (ProductVariantRequest vReq : request.getVariants()) {
                if (vReq.getId() != null) {
                    product.getProductVariants().stream()
                            .filter(v -> v.getId().equals(vReq.getId()))
                            .findFirst()
                            .ifPresent(existingVariant -> {
                                if (!vReq.getSku().equals(existingVariant.getSku())
                                        && variantRepository.existsBySkuAndIdNot(vReq.getSku(), existingVariant.getId())) {
                                    throw new AppException("Mã hàng '" + vReq.getSku() + "' đã tồn tại trong hệ thống");
                                }
                                existingVariant.setSku(vReq.getSku());
                                existingVariant.setSize(vReq.getSize());
                                existingVariant.setColor(vReq.getColor());
                                existingVariant.setPrice(vReq.getPrice());
                                existingVariant.setSalePrice(vReq.getSalePrice());
                                existingVariant.setWeightGram(vReq.getWeightGram());
                                existingVariant.setImageUrl(vReq.getImageUrl());
                            });
                } else {
                    if (variantRepository.existsBySku(vReq.getSku())) {
                        throw new AppException("Mã hàng '" + vReq.getSku() + "' đã tồn tại trong hệ thống");
                    }
                    ProductVariant newVariant = ProductVariant.builder()
                            .sku(vReq.getSku())
                            .size(vReq.getSize())
                            .color(vReq.getColor())
                            .price(vReq.getPrice())
                            .salePrice(vReq.getSalePrice())
                            .stock(vReq.getStock())
                            .weightGram(vReq.getWeightGram())
                            .imageUrl(vReq.getImageUrl())
                            .build();
                    product.addVariant(newVariant);
                }
            }
        }

        return mapperUtil.mapToProductResponse(productRepository.save(product));
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = "products", allEntries = true)
    public void deleteProduct(Long id) {
        Product product = productRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm này"));

        product.setDeletedAt(Instant.now());
        productRepository.save(product);
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = "products", allEntries = true)
    public ProductResponse updateStatus(Long id, ProductStatus status) {
        Product product = productRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm này"));

        if (product.getStatus() == status) {
            throw new AppException("Sản phẩm đã ở trạng thái " + (status == ProductStatus.ACTIVE ? "đang bán" : "ngừng bán"));
        }

        product.setStatus(status);
        return mapperUtil.mapToProductResponse(productRepository.save(product));
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable(cacheNames = "products", key = "'list|' + #p0 + '|' + #p1 + '|' + #p2 + '|' + #p3 + '|' + #p4 + '|' + #p5 + '|' + #p6 + '|' + #p7 + '|' + #p8 + '|' + #p9", sync = true)
    public PageResponse<ProductSummaryResponse> getAll(
            ProductStatus status, Long categoryId, Long brandId, Long tagId, String keyword, Double minPrice, Double maxPrice, Double rating, Boolean lowStock, Pageable pageable) {

        ProductStatus effectiveStatus = status;

        Page<Product> page = productRepository.findAll(
                ProductSpecification.filterBy(effectiveStatus, categoryId, brandId, tagId, keyword, minPrice, maxPrice, rating, lowStock, siteSettingService.getLowStockThreshold()), pageable);

        List<ProductSummaryResponse> content = page.getContent().stream()
                .map(mapperUtil::mapToProductSummaryResponse)
                .collect(Collectors.toList());

        return PageResponse.<ProductSummaryResponse>builder()
                .content(content)
                .page(page.getNumber())
                .size(page.getSize())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .last(page.isLast())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable(cacheNames = "products", key = "'id|' + #p0", sync = true)
    public ProductResponse getById(Long id) {
        Product product = productRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm này"));
        return mapperUtil.mapToProductResponse(product);
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = "products", allEntries = true)
    public void softDelete(Long id) {
        Product product = productRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy sản phẩm này"));

        product.setDeletedAt(Instant.now());
        product.setStatus(ProductStatus.DISCONTINUED);
        productRepository.save(product);
    }

    private String generateUniqueProductSlug(String baseSlug) {
        String slug = baseSlug;
        int counter = 1;
        while (productRepository.existsBySlug(slug)) {
            slug = baseSlug + "-" + counter++;
        }
        return slug;
    }

}
