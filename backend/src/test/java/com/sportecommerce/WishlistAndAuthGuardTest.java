package com.sportecommerce;

import com.sportecommerce.controller.CartController;
import com.sportecommerce.controller.WishlistController;
import com.sportecommerce.entity.Product;
import com.sportecommerce.entity.Wishlist;
import com.sportecommerce.exception.AppException;
import com.sportecommerce.repository.ProductRepository;
import com.sportecommerce.repository.ProductVariantRepository;
import com.sportecommerce.repository.UserRepository;
import com.sportecommerce.repository.WishlistRepository;
import com.sportecommerce.service.CartService;
import com.sportecommerce.service.WishlistService;
import com.sportecommerce.service.impl.WishlistServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WishlistAndAuthGuardTest {

    @Mock
    private WishlistRepository wishlistRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private ProductVariantRepository productVariantRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private CartService cartService;
    @Mock
    private WishlistService wishlistService;

    @InjectMocks
    private WishlistServiceImpl wishlistServiceImpl;

    @Test
    void getWishlistProductIds_excludesSoftDeletedAndDuplicateProducts() {
        Product active1 = Product.builder().id(101L).name("Giày chạy bộ").deletedAt(null).build();
        Product deleted = Product.builder().id(102L).name("Sản phẩm đã xóa").deletedAt(Instant.now()).build();
        Product activeDup = Product.builder().id(101L).name("Giày chạy bộ").deletedAt(null).build();

        Wishlist w1 = Wishlist.builder().id(1L).product(active1).build();
        Wishlist w2 = Wishlist.builder().id(2L).product(deleted).build();
        Wishlist w3 = Wishlist.builder().id(3L).product(activeDup).build();

        when(wishlistRepository.findByUserId(10L)).thenReturn(List.of(w1, w2, w3));

        List<Long> ids = wishlistServiceImpl.getWishlistProductIds(10L);
        assertEquals(List.of(101L), ids);
    }

    @Test
    void cartAndWishlistControllers_rejectUnauthenticatedRequestsWith401() {
        CartController cartController = new CartController(cartService);
        WishlistController wishlistController = new WishlistController(wishlistService);

        AppException cartEx = assertThrows(AppException.class, () -> cartController.getCart(null));
        assertEquals(HttpStatus.UNAUTHORIZED, cartEx.getStatus());

        AppException wishlistEx = assertThrows(AppException.class, () -> wishlistController.getWishlist(null));
        assertEquals(HttpStatus.UNAUTHORIZED, wishlistEx.getStatus());
    }
}
