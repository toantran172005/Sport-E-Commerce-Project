package com.sportecommerce.service.impl;

import com.sportecommerce.cache.ProductCacheEvictor;
import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.CartItemRequest;
import com.sportecommerce.dto.request.OrderItemRequest;
import com.sportecommerce.dto.request.PlaceOrderRequest;
import com.sportecommerce.dto.request.UpdateOrderStatusRequest;
import com.sportecommerce.dto.response.CartResponse;
import com.sportecommerce.dto.response.PlaceOrderResponse;
import com.sportecommerce.dto.response.ReorderResponse;
import com.sportecommerce.entity.*;
import com.sportecommerce.enums.*;
import com.sportecommerce.event.OrderPlacedEvent;
import com.sportecommerce.event.OrderStatusChangedEvent;
import com.sportecommerce.exception.AppException;
import com.sportecommerce.exception.BadRequestException;
import com.sportecommerce.exception.ResourceNotFoundException;
import com.sportecommerce.repository.*;
import com.sportecommerce.service.CartService;
import com.sportecommerce.service.CouponService;
import com.sportecommerce.service.OrderService;
import com.sportecommerce.service.ShipmentService;
import com.sportecommerce.util.MapperUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderServiceImpl implements OrderService {

    /** Số ngày (kể từ lúc giao) khách được yêu cầu trả hàng. */
    private static final long RETURN_WINDOW_DAYS = 7;

    private final OrderRepository orderRepository;
    private final UserRepository userRepository;
    private final CartItemRepository cartItemRepository;
    private final ProductVariantRepository variantRepository;
    private final UserAddressRepository userAddressRepository;
    private final CouponRepository couponRepository;
    private final CouponUsageRepository couponUsageRepository;
    private final MapperUtil mapperUtil;
    private final ShipmentService shipmentService;
    private final ApplicationEventPublisher eventPublisher;
    private final ShippingIntegrationService shippingIntegrationService;
    private final CouponService couponService;
    private final ProductRepository productRepository;
    private final OrderItemRepository orderItemRepository;
    private final CartService cartService;
    private final ProductCacheEvictor productCacheEvictor;

    @Override
    @Transactional
    public ApiResponse<PlaceOrderResponse> placeOrder(Long userId, PlaceOrderRequest request) {
        User user = userRepository.findUserById(userId)
                .orElseThrow(() -> new AppException("Không xác định được tài khoản đặt hàng, vui lòng đăng nhập lại"));

        UserAddress address = userAddressRepository.findById(request.getShippingAddressId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy địa chỉ giao hàng!"));

        if (!address.getUser().getId().equals(userId)) {
            throw new BadRequestException("Địa chỉ giao hàng không hợp lệ!");
        }

        Order order = new Order();
        order.setUser(user);
        order.setStatus(OrderStatus.PENDING);
        order.setOrderCode("ORD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        order.setNote(request.getNote());

        order.setShippingAddress(address);
        String snapshot = address
                .getRecipientName() + " - "
                + address.getPhoneNumber() + " - "
                + address.fullAddress();
        order.setShippingAddressSnapshot(snapshot);

        List<OrderItem> orderItems = new ArrayList<>();
        double subTotal = 0.0;

        if (request.getCartItemIds() != null && !request.getCartItemIds().isEmpty()) {
            List<CartItem> cartItems = cartItemRepository
                    .findAllById(request.getCartItemIds());

            if (cartItems.isEmpty()) {
                throw new BadRequestException("Không tìm thấy sản phẩm hợp lệ trong giỏ hàng!");
            }
            if (cartItems.size() != request.getCartItemIds().size()) {
                throw new BadRequestException("Một số sản phẩm trong giỏ hàng không còn được bán!");
            }

            for (CartItem cartItem : cartItems) {

                if (!cartItem.getCart().getUser().getId().equals(userId)) {
                    throw new BadRequestException("Có sản phẩm trong giỏ hàng không hợp lệ, vui lòng kiểm tra lại giỏ hàng!");
                }

                ProductVariant variant = variantRepository
                        .findByIdWithLock(cartItem.getVariant().getId())
                        .orElseThrow(() -> new ResourceNotFoundException("Phân loại sản phẩm này không còn tồn tại!"));

                String prodName = variant.getProduct() != null ? variant.getProduct().getName() : variant.getSku();
                if (variant.getStock() < cartItem.getQuantity()) {
                    throw new BadRequestException("Sản phẩm '" + prodName + "' không đủ số lượng trong kho (chỉ còn " + variant.getStock() + " sản phẩm)!");
                }

                if (!Boolean.TRUE.equals(variant.getIsActive())) {
                    throw new BadRequestException("Sản phẩm '" + prodName + "' đã ngưng hoạt động!");
                }

                Product product = variant.getProduct();
                if (product == null || product.getDeletedAt() != null || product.getStatus() != ProductStatus.ACTIVE) {
                    throw new BadRequestException("Sản phẩm " + (product != null ? product.getName() : variant.getSku()) + " hiện không mở bán!");
                }

                double actualPrice = variant.getPrice();
                if (variant.getSalePrice() != null && variant.getSalePrice() > 0) {
                    actualPrice = variant.getSalePrice();
                }

                // Trừ kho nguyên tử (UPDATE ... WHERE stock >= qty): tránh bán lố khi nhiều người mua cùng lúc
                if (variantRepository.decreaseStockIfEnough(variant.getId(), cartItem.getQuantity()) == 0) {
                    throw new BadRequestException("Sản phẩm '" + prodName + "' vừa hết hàng hoặc không đủ số lượng, vui lòng thử lại!");
                }

                OrderItem orderItem = new OrderItem();
                orderItem.setOrder(order);
                orderItem.setVariant(variant);
                orderItem.setQuantity(cartItem.getQuantity());
                orderItem.setUnitPrice(actualPrice);
                orderItem.setProductNameSnapshot(variant.getProduct().getName());
                orderItem.setSkuSnapshot(variant.getSku());
                orderItem.setVariantSnapshot(variant.getColor() + " - " + variant.getSize());
                orderItem.setSubtotal(orderItem.getUnitPrice() * orderItem.getQuantity());

                orderItems.add(orderItem);
                subTotal += actualPrice * cartItem.getQuantity();
            }

            cartItemRepository.deleteAll(cartItems);
        } else if (request.getItems() != null) {
            OrderItemRequest itemRequest = request.getItems();

            ProductVariant variant = variantRepository
                    .findByIdWithLock(itemRequest.getVariantId())
                    .orElseThrow(() -> new ResourceNotFoundException("Phân loại sản phẩm này không còn tồn tại!"));

            String prodName = variant.getProduct() != null ? variant.getProduct().getName() : variant.getSku();
            if (variant.getStock() < itemRequest.getQuantity()) {
                throw new BadRequestException("Sản phẩm '" + prodName + "' không đủ số lượng trong kho (chỉ còn " + variant.getStock() + " sản phẩm)!");
            }

            if (!Boolean.TRUE.equals(variant.getIsActive())) {
                throw new BadRequestException("Sản phẩm '" + prodName + "' đã ngưng hoạt động!");
            }

            Product product = variant.getProduct();
            if (product == null || product.getDeletedAt() != null || product.getStatus() != ProductStatus.ACTIVE) {
                throw new BadRequestException("Sản phẩm " + (product != null ? product.getName() : variant.getSku()) + " hiện không mở bán!");
            }

            double actualPrice = variant.getPrice();
            if (variant.getSalePrice() != null && variant.getSalePrice() > 0) {
                actualPrice = variant.getSalePrice();
            }

            // Trừ kho nguyên tử (UPDATE ... WHERE stock >= qty): tránh bán lố khi nhiều người mua cùng lúc
            if (variantRepository.decreaseStockIfEnough(variant.getId(), itemRequest.getQuantity()) == 0) {
                throw new BadRequestException("Sản phẩm '" + prodName + "' vừa hết hàng hoặc không đủ số lượng, vui lòng thử lại!");
            }

            OrderItem orderItem = new OrderItem();
            orderItem.setOrder(order);
            orderItem.setVariant(variant);
            orderItem.setQuantity(itemRequest.getQuantity());
            orderItem.setUnitPrice(actualPrice);
            orderItem.setProductNameSnapshot(variant.getProduct().getName());
            orderItem.setSkuSnapshot(variant.getSku());
            orderItem.setVariantSnapshot(variant.getColor() + " - " + variant.getSize());
            orderItem.setSubtotal(orderItem.getUnitPrice() * orderItem.getQuantity());

            orderItems.add(orderItem);
            subTotal += actualPrice * itemRequest.getQuantity();
        } else {
            throw new BadRequestException("Đơn hàng không có sản phẩm nào để thanh toán!");
        }

        Payment payment = new Payment();
        payment.setMethod(request.getPaymentMethod());
        payment.setOrder(order);

        order.setPayment(payment);

        OrderStatusHistory orderStatusHistory = new OrderStatusHistory();
        orderStatusHistory.setNote(request.getNote());
        orderStatusHistory.setStatus(OrderStatus.PENDING);
        orderStatusHistory.setOrder(order);
        orderStatusHistory.setChangedBy(user);

        order.getOrderStatusHistories().add(orderStatusHistory);

        Shipment shipment = shipmentService
                .createShipmentForOrder(order, address, subTotal, request.getShippingProviderCode());

        order.setShipment(shipment);

        double discountAmount = 0.0;
        Coupon coupon = null;

        if (request.getCouponId() != null) {
            Coupon foundCoupon = couponRepository.findById(request.getCouponId())
                    .orElseThrow(() -> new BadRequestException("Mã giảm giá không tồn tại!"));

            coupon = couponService.getValidCoupon(foundCoupon.getCode(), subTotal, userId);

            if (coupon.getDiscountType() == DiscountType.FREE_SHIPPING) {
                discountAmount = shipment.getShippingFee();
            } else {
                discountAmount = couponService.calculateDiscount(coupon, subTotal);
            }

            order.setCoupon(coupon);
        }

        Double total = Math.max(0.0, subTotal - discountAmount + shipment.getShippingFee());

        order.setOrderItems(orderItems);
        order.setShippingFee(shipment.getShippingFee());
        order.setSubTotal(subTotal);
        order.setDiscountAmount(discountAmount);
        order.setTotalAmount(total);

        payment.setAmount(total);

        Order completedOrder = orderRepository.save(order);

        if (coupon != null) {
            couponService.recordUsage(coupon.getCode(), userId, completedOrder.getId(), discountAmount);
        }

        eventPublisher.publishEvent(new OrderPlacedEvent(completedOrder.getId(), completedOrder.getOrderCode(), userId));

        // Tồn kho vừa đổi: xóa cache sản phẩm để trang sản phẩm/admin thấy số mới ngay
        productCacheEvictor.evictAfterCommit();

        return ApiResponse.success("Đặt hàng thành công", mapperUtil.mapOrderToPlaceOrderResponse(completedOrder));
    }

    @Override
    @Transactional
    public void confirmOrder(Long orderId) {
        Order order = getOrderById(orderId);
        // Chỉ xác nhận đơn đang chờ. Tránh "hồi sinh" đơn đã hủy khi webhook thanh toán về muộn.
        if (order.getStatus() != OrderStatus.PENDING) {
            return;
        }
        order.setStatus(OrderStatus.CONFIRMED);
        order.setConfirmedAt(Instant.now());

        OrderStatusHistory history = OrderStatusHistory.builder()
                .order(order)
                .status(OrderStatus.CONFIRMED)
                .note("Xác nhận đơn hàng qua hệ thống thanh toán")
                .changedBy(order.getUser())
                .build();

        order.getOrderStatusHistories().add(history);
        orderRepository.save(order);
    }

    @Override
    @Transactional(readOnly = true)
    public Order getOrderById(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng này"));
        if (order.getOrderItems() != null && !order.getOrderItems().isEmpty()) {
            orderItemRepository.findByOrderInWithVariant(java.util.Collections.singletonList(order));
        }
        return order;
    }
    @Transactional
    public ApiResponse<?> updateOrderStatus(Long userId, UpdateOrderStatusRequest request) {

        Long orderId = request.getOrderId();
        OrderStatus newStatus = request.getNewStatus();
        String note = request.getNote();
        String cancelledReason = request.getCancelledReason();

        User user = userRepository.findUserById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản nhân viên"));

        // Khóa ghi dòng đơn hàng: hai thao tác đồng thời (khách hủy + nhân viên xử lý) phải xếp hàng,
        // thao tác sau sẽ thấy trạng thái mới nên không hoàn kho / hoàn mã 2 lần.
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng này"));

        OrderStatus currentStatus = order.getStatus();

        if (currentStatus.equals(newStatus)) {
            return ApiResponse.success("Đơn hàng hiện đã ở trạng thái " + newStatus,
                    mapperUtil.mapOrderToOrderDetailResponse(order));
        }

        if (user.getRole().equals(UserRole.CUSTOMER)) {
            boolean own = order.getUser().getId().equals(userId);
            boolean canCancel = newStatus.equals(OrderStatus.CANCELED)
                    && (currentStatus.equals(OrderStatus.PENDING) || currentStatus.equals(OrderStatus.CONFIRMED));
            boolean canRequestReturn = newStatus.equals(OrderStatus.RETURN_REQUESTED)
                    && currentStatus.equals(OrderStatus.DELIVERED);
            if (!own || !(canCancel || canRequestReturn)) {
                throw new BadRequestException("Bạn chỉ có thể hủy đơn của mình khi đơn đang chờ xác nhận hoặc đã xác nhận, "
                        + "hoặc yêu cầu trả hàng khi đơn đã giao.");
            }
        }

        if (currentStatus.equals(OrderStatus.PENDING) && newStatus.equals(OrderStatus.CONFIRMED)) {
            // Đơn thanh toán online chỉ được tiếp nhận SAU KHI khách đã thanh toán (VNPay ghi nhận PAID) trong hạn chờ.
            // Đơn COD thì nhân viên tiếp nhận ngay.
            Payment payment = order.getPayment();
            if (payment == null) {
                throw new BadRequestException("Đơn hàng chưa có thông tin thanh toán, chưa thể tiếp nhận!");
            }
            if (!payment.getMethod().equals(PaymentMethod.COD) && !payment.getStatus().equals(PaymentStatus.PAID)) {
                throw new BadRequestException(
                        "Đơn hàng đang chờ khách thanh toán qua VNPay, chưa thể tiếp nhận hay đi đơn cho tới khi khách thanh toán!");
            }

            order.setStatus(OrderStatus.CONFIRMED);
            order.setConfirmedAt(Instant.now());

            OrderStatusHistory orderStatusHistory = OrderStatusHistory.builder()
                    .status(OrderStatus.CONFIRMED)
                    .changedBy(user)
                    .order(order)
                    .note(note)
                    .build();

            order.getOrderStatusHistories().add(orderStatusHistory);
            orderRepository.save(order);

        } else if (currentStatus.equals(OrderStatus.CONFIRMED) && newStatus.equals(OrderStatus.PROCESSING)) {
            String trackingNumber = null;
            try {
                trackingNumber = shippingIntegrationService.createShippingOrder(order);
            } catch (Exception e) {
                log.warn("Không thể tạo đơn hàng tự động qua hãng vận chuyển ({}) cho đơn {}: {}. Tiếp tục chuyển trạng thái đóng gói đơn hàng.",
                        order.getShipment() != null && order.getShipment().getProvider() != null ? order.getShipment().getProvider().getCode() : "UNKNOWN",
                        order.getOrderCode(), e.getMessage());
                String provCode = order.getShipment() != null && order.getShipment().getProvider() != null 
                        ? order.getShipment().getProvider().getCode().toUpperCase() : "SHIP";
                trackingNumber = "PENDING_" + provCode + "_" + order.getOrderCode();
            }

            Shipment shipment = order.getShipment();
            if (shipment != null) {
                shipment.setTrackingNumber(trackingNumber);
            }

            order.setStatus(OrderStatus.PROCESSING);

            OrderStatusHistory orderStatusHistory = OrderStatusHistory.builder()
                    .status(OrderStatus.PROCESSING)
                    .changedBy(user)
                    .order(order)
                    .note(note)
                    .build();

            order.getOrderStatusHistories().add(orderStatusHistory);
            orderRepository.save(order);

        } else if (currentStatus.equals(OrderStatus.PROCESSING) && newStatus.equals(OrderStatus.SHIPPED)) {
            Shipment shipment = order.getShipment();

            shipment.setStatus(ShipmentStatus.IN_TRANSIT);
            shipment.setShippedAt(Instant.now());
            order.setStatus(OrderStatus.SHIPPED);

            OrderStatusHistory orderStatusHistory = OrderStatusHistory.builder()
                    .status(OrderStatus.SHIPPED)
                    .changedBy(user)
                    .order(order)
                    .note(note)
                    .build();

            order.getOrderStatusHistories().add(orderStatusHistory);
            orderRepository.save(order);

        } else if (currentStatus.equals(OrderStatus.SHIPPED) && newStatus.equals(OrderStatus.DELIVERED)) {
            Shipment shipment = order.getShipment();

            shipment.setStatus(ShipmentStatus.DELIVERED);
            shipment.setDeliveredAt(Instant.now());

            Payment payment = order.getPayment();

            if (payment.getMethod().equals(PaymentMethod.COD)) {
                payment.setStatus(PaymentStatus.PAID);
                payment.setPaidAt(Instant.now());
            }

            if (order.getOrderItems() != null) {
                for (OrderItem item : order.getOrderItems()) {
                    if (item.getVariant() != null && item.getVariant().getProduct() != null) {
                        productRepository.increaseSoldCount(item.getVariant().getProduct().getId(), item.getQuantity());
                    }
                }
            }

            order.setStatus(OrderStatus.DELIVERED);

            OrderStatusHistory orderStatusHistory = OrderStatusHistory.builder()
                    .status(OrderStatus.DELIVERED)
                    .changedBy(user)
                    .order(order)
                    .note(note)
                    .build();

            order.getOrderStatusHistories().add(orderStatusHistory);
            orderRepository.save(order);

        } else if ((currentStatus.equals(OrderStatus.PENDING) ||
                currentStatus.equals(OrderStatus.CONFIRMED) ||
                currentStatus.equals(OrderStatus.PROCESSING)) &&
                newStatus.equals(OrderStatus.CANCELED)) {
            applyCancellation(order, user, cancelledReason, note);

        } else if (currentStatus.equals(OrderStatus.DELIVERED)
                && newStatus.equals(OrderStatus.RETURN_REQUESTED)) {
            // Khách yêu cầu trả hàng: trong 7 ngày kể từ lúc giao, mỗi đơn chỉ được yêu cầu 1 lần, bắt buộc có lý do
            if (order.getReceivedConfirmedAt() != null) {
                throw new BadRequestException("Bạn đã xác nhận đã nhận hàng nên đơn này không thể trả hàng!");
            }
            Shipment shipment = order.getShipment();
            Instant deliveredAt = shipment != null ? shipment.getDeliveredAt() : null;
            if (deliveredAt != null && Instant.now().isAfter(deliveredAt.plus(RETURN_WINDOW_DAYS, ChronoUnit.DAYS))) {
                throw new BadRequestException("Đơn hàng đã quá " + RETURN_WINDOW_DAYS + " ngày kể từ khi giao nên không thể yêu cầu trả hàng!");
            }
            if (note == null || note.isBlank()) {
                throw new BadRequestException("Vui lòng nhập lý do trả hàng!");
            }
            boolean requestedBefore = order.getOrderStatusHistories() != null && order.getOrderStatusHistories().stream()
                    .anyMatch(h -> OrderStatus.RETURN_REQUESTED.equals(h.getStatus()));
            if (requestedBefore) {
                throw new BadRequestException("Đơn hàng này đã được gửi yêu cầu trả hàng trước đó. Vui lòng liên hệ cửa hàng!");
            }

            order.setStatus(OrderStatus.RETURN_REQUESTED);
            order.getOrderStatusHistories().add(OrderStatusHistory.builder()
                    .status(OrderStatus.RETURN_REQUESTED)
                    .changedBy(user)
                    .order(order)
                    .note(note.trim())
                    .build());
            orderRepository.save(order);

        } else if (currentStatus.equals(OrderStatus.RETURN_REQUESTED)
                && newStatus.equals(OrderStatus.DELIVERED)) {
            // Nhân viên từ chối yêu cầu trả hàng: đơn quay lại "đã giao", bắt buộc ghi lý do để khách xem
            if (note == null || note.isBlank()) {
                throw new BadRequestException("Vui lòng nhập lý do từ chối trả hàng!");
            }
            order.setStatus(OrderStatus.DELIVERED);
            order.getOrderStatusHistories().add(OrderStatusHistory.builder()
                    .status(OrderStatus.DELIVERED)
                    .changedBy(user)
                    .order(order)
                    .note(note.trim())
                    .build());
            orderRepository.save(order);

        } else if ((currentStatus.equals(OrderStatus.DELIVERED) || currentStatus.equals(OrderStatus.RETURN_REQUESTED))
                && newStatus.equals(OrderStatus.RETURNED)) {
            if (currentStatus.equals(OrderStatus.DELIVERED) && order.getReceivedConfirmedAt() != null) {
                throw new BadRequestException("Khách đã xác nhận đã nhận hàng nên đơn này không thể trả hàng!");
            }
            Shipment shipment = order.getShipment();
            Instant deliveredAt = shipment.getDeliveredAt();

            // Đã có yêu cầu của khách (gửi trong hạn) thì nhân viên duyệt lúc nào cũng được; trả trực tiếp từ DELIVERED vẫn giới hạn 7 ngày
            if (currentStatus.equals(OrderStatus.DELIVERED) && deliveredAt != null &&
                    Instant.now().isAfter(deliveredAt.plus(RETURN_WINDOW_DAYS, ChronoUnit.DAYS))) {
                throw new BadRequestException("Đơn hàng đã quá " + RETURN_WINDOW_DAYS + " ngày kể từ khi giao nên không thể xác nhận trả hàng!");
            }

            List<OrderItem> orderItems = order.getOrderItems();

            for (OrderItem orderItem : orderItems) {
                ProductVariant variant = orderItem.getVariant();
                variantRepository.increaseStock(variant.getId(), orderItem.getQuantity());

                if (variant.getProduct() != null) {
                    productRepository.decreaseSoldCount(variant.getProduct().getId(), orderItem.getQuantity());
                }
            }

            Payment payment = order.getPayment();
            if (payment.getStatus().equals(PaymentStatus.PAID)) {
                payment.setStatus(PaymentStatus.REFUND);
            }

            OrderStatusHistory orderStatusHistory = OrderStatusHistory.builder()
                    .status(OrderStatus.RETURNED)
                    .changedBy(user)
                    .order(order)
                    .note(note)
                    .build();

            order.setStatus(OrderStatus.RETURNED);
            order.getOrderStatusHistories().add(orderStatusHistory);

            orderRepository.save(order);

        } else {
            throw new BadRequestException("Không thể chuyển đơn hàng từ \"" + statusText(currentStatus) + "\" sang \"" + statusText(newStatus) + "\"");
        }

        // Hủy / hoàn trả / giao thành công làm đổi tồn kho hoặc số đã bán
        productCacheEvictor.evictAfterCommit();

        eventPublisher.publishEvent(new OrderStatusChangedEvent(
                order.getId(), order.getOrderCode(), order.getUser().getId(), currentStatus, newStatus));

        return ApiResponse.success("Cập nhật trạng thái thành công!",
                mapperUtil.mapOrderToOrderDetailResponse(order));
    }


    /**
     * Hủy đơn: trả kho, trả lượt mã giảm giá, cập nhật thanh toán/vận chuyển, ghi lịch sử.
     * Dùng chung cho hủy thủ công và job tự hủy đơn quá hạn thanh toán.
     * Phải gọi trong transaction, khi đã khóa dòng đơn (findByIdForUpdate).
     */
    private void applyCancellation(Order order, User actor, String cancelledReason, String note) {
        List<OrderItem> orderItems = order.getOrderItems();
        if (orderItems != null) {
            for (OrderItem orderItem : orderItems) {
                ProductVariant variant = orderItem.getVariant();
                if (variant != null) {
                    variantRepository.increaseStock(variant.getId(), orderItem.getQuantity());
                }
            }
        }

        Coupon coupon = order.getCoupon();
        if (coupon != null) {
            couponRepository.decreaseUsedCount(coupon.getId());
            couponUsageRepository.deleteByOrder_Id(order.getId());
        }

        Payment payment = order.getPayment();
        if (payment != null) {
            if (PaymentStatus.PAID.equals(payment.getStatus())) {
                // Đã thu tiền -> cần hoàn tiền (hiện trong danh sách "chờ hoàn tiền" của nhân viên)
                payment.setStatus(PaymentStatus.REFUND);
            } else {
                payment.setStatus(PaymentStatus.CANCELLED);
            }
        }

        Shipment shipment = order.getShipment();
        if (shipment != null) {
            // Đơn đã tạo vận đơn bên hãng (PROCESSING) thì phải hủy cả bên hãng (best-effort, không làm hỏng giao dịch)
            if (order.getStatus() == OrderStatus.PROCESSING) {
                shippingIntegrationService.cancelShippingOrder(shipment);
            }
            shipment.setStatus(ShipmentStatus.CANCELLED);
        }

        order.setStatus(OrderStatus.CANCELED);
        order.setCanceledAt(Instant.now());
        order.setCancelReason(cancelledReason != null && !cancelledReason.isBlank() ? cancelledReason : note);

        OrderStatusHistory orderStatusHistory = OrderStatusHistory.builder()
                .status(OrderStatus.CANCELED)
                .changedBy(actor)
                .order(order)
                .note(cancelledReason)
                .build();

        order.getOrderStatusHistories().add(orderStatusHistory);
        orderRepository.save(order);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Long> findExpiredUnpaidOrderIds(Instant cutoff, int limit) {
        return orderRepository.findExpiredUnpaidOrders(
                        OrderStatus.PENDING,
                        PaymentMethod.COD,
                        List.of(PaymentStatus.PENDING, PaymentStatus.FAILED),
                        cutoff,
                        PageRequest.of(0, Math.max(1, limit)))
                .stream()
                .map(Order::getId)
                .toList();
    }

    @Override
    @Transactional
    public boolean expireOrderIfUnpaid(Long orderId, Instant cutoff) {
        Order order = orderRepository.findByIdForUpdate(orderId).orElse(null);
        if (order == null || order.getStatus() != OrderStatus.PENDING) {
            return false;
        }
        Payment payment = order.getPayment();
        // Đơn chưa có bản ghi thanh toán (khách bỏ giữa chừng) cũng bị hủy khi quá hạn để trả lại kho
        if (payment != null && (payment.getMethod() == PaymentMethod.COD
                || (payment.getStatus() != PaymentStatus.PENDING && payment.getStatus() != PaymentStatus.FAILED))) {
            return false;
        }
        if (order.getCreatedAt() != null && !order.getCreatedAt().isBefore(cutoff)) {
            return false;
        }

        String reason = "Tự động hủy do quá hạn thanh toán";
        applyCancellation(order, order.getUser(), reason, reason);
        productCacheEvictor.evictAfterCommit();
        eventPublisher.publishEvent(new OrderStatusChangedEvent(
                order.getId(), order.getOrderCode(), order.getUser().getId(),
                OrderStatus.PENDING, OrderStatus.CANCELED));
        return true;
    }

    @Override
    @Transactional
    public ApiResponse<?> confirmReceived(Long userId, Long orderId) {
        // Khóa dòng đơn: tránh khách vừa bấm "Đã nhận hàng" vừa gửi yêu cầu trả hàng ở hai tab
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng này"));
        if (order.getUser() == null || !order.getUser().getId().equals(userId)) {
            throw new ResourceNotFoundException("Không tìm thấy đơn hàng này");
        }
        if (order.getReceivedConfirmedAt() != null) {
            return ApiResponse.success("Bạn đã xác nhận đã nhận hàng trước đó", mapperUtil.mapOrderToOrderDetailResponse(order));
        }
        if (!OrderStatus.DELIVERED.equals(order.getStatus())) {
            throw new BadRequestException("Chỉ xác nhận đã nhận hàng khi đơn đã được giao thành công!");
        }
        order.setReceivedConfirmedAt(Instant.now());
        orderRepository.save(order);
        return ApiResponse.success("Đã xác nhận nhận hàng. Đơn này sẽ không còn áp dụng trả hàng.",
                mapperUtil.mapOrderToOrderDetailResponse(order));
    }

    @Override
    @Transactional
    public ApiResponse<?> requestReturn(Long userId, Long orderId, String reason) {
        UpdateOrderStatusRequest request = UpdateOrderStatusRequest.builder()
                .orderId(orderId)
                .newStatus(OrderStatus.RETURN_REQUESTED)
                .note(reason)
                .build();
        return updateOrderStatus(userId, request);
    }

    @Override
    @Transactional
    public ApiResponse<?> cancelOrder(Long userId, Long orderId, String reason) {
        UpdateOrderStatusRequest request = UpdateOrderStatusRequest.builder()
                .orderId(orderId)
                .newStatus(OrderStatus.CANCELED)
                .cancelledReason(reason)
                .note(reason)
                .build();
        return updateOrderStatus(userId, request);
    }

    @Override
    @Transactional
    public ReorderResponse reorder(Long userId, Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn hàng này"));
        if (order.getUser() == null || !order.getUser().getId().equals(userId)) {
            throw new AppException("Bạn không có quyền với đơn hàng này", HttpStatus.FORBIDDEN);
        }
        List<OrderItem> items = order.getOrderItems();
        if (items == null || items.isEmpty()) {
            throw new BadRequestException("Đơn hàng không có sản phẩm nào để mua lại!");
        }

        // Số lượng đang có sẵn trong giỏ, để không vượt tồn kho khi cộng dồn
        Map<Long, Integer> inCart = new HashMap<>();
        CartResponse current = cartService.getCart(userId);
        if (current != null && current.getItems() != null) {
            current.getItems().forEach(ci -> inCart.merge(ci.getVariantId(), ci.getQuantity() == null ? 0 : ci.getQuantity(), Integer::sum));
        }

        List<ReorderResponse.Added> added = new ArrayList<>();
        List<ReorderResponse.Skipped> skipped = new ArrayList<>();

        for (OrderItem oi : items) {
            String name = oi.getProductNameSnapshot() != null ? oi.getProductNameSnapshot() : oi.getSkuSnapshot();
            ProductVariant variant = oi.getVariant();
            Product product = variant != null ? variant.getProduct() : null;
            if (variant == null || product == null) {
                skipped.add(new ReorderResponse.Skipped(name, "Sản phẩm không còn tồn tại"));
                continue;
            }
            if (!Boolean.TRUE.equals(variant.getIsActive()) || product.getDeletedAt() != null
                    || product.getStatus() != ProductStatus.ACTIVE) {
                skipped.add(new ReorderResponse.Skipped(name, "Sản phẩm đã ngừng bán"));
                continue;
            }
            int stock = variant.getStock() == null ? 0 : variant.getStock();
            if (stock <= 0) {
                skipped.add(new ReorderResponse.Skipped(name, "Tạm hết hàng"));
                continue;
            }
            int available = stock - inCart.getOrDefault(variant.getId(), 0);
            if (available <= 0) {
                skipped.add(new ReorderResponse.Skipped(name, "Trong giỏ đã có tối đa số lượng còn hàng"));
                continue;
            }
            int wanted = oi.getQuantity() == null || oi.getQuantity() < 1 ? 1 : oi.getQuantity();
            int qty = Math.min(wanted, available);

            // qty đã được giới hạn theo tồn kho nên addToCart không ném lỗi (tránh đánh dấu rollback-only cả transaction)
            cartService.addToCart(userId, CartItemRequest.builder()
                    .productId(product.getId())
                    .variantId(variant.getId())
                    .quantity(qty)
                    .build());
            inCart.merge(variant.getId(), qty, Integer::sum);
            added.add(new ReorderResponse.Added(product.getId(), variant.getId(), name, qty,
                    qty < wanted ? "Chỉ còn " + stock + " sản phẩm, đã thêm " + qty : null));
        }

        return new ReorderResponse(added, skipped, cartService.getCart(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public ApiResponse<List<com.sportecommerce.dto.response.OrderDetailResponse>> getAllOrders() {
        List<Order> orders = orderRepository.findAllWithDetails();
        java.util.Map<Long, List<OrderItem>> itemsByOrderId = new java.util.HashMap<>();
        if (!orders.isEmpty()) {
            List<OrderItem> allItems = orderItemRepository.findByOrderInWithVariant(orders);
            itemsByOrderId = allItems.stream()
                    .filter(oi -> oi.getOrder() != null && oi.getOrder().getId() != null)
                    .collect(java.util.stream.Collectors.groupingBy(oi -> oi.getOrder().getId()));
        }
        final java.util.Map<Long, List<OrderItem>> finalItemsMap = itemsByOrderId;
        List<com.sportecommerce.dto.response.OrderDetailResponse> payload = orders.stream()
                .map(o -> mapperUtil.mapOrderToOrderDetailResponse(o, finalItemsMap.getOrDefault(o.getId(), java.util.Collections.emptyList())))
                .collect(java.util.stream.Collectors.toList());
        return ApiResponse.success("Lấy danh sách đơn hàng thành công", payload);
    }

    @Override
    @Transactional(readOnly = true)
    public ApiResponse<List<com.sportecommerce.dto.response.OrderDetailResponse>> getMyOrders(Long userId) {
        if (userId == null) {
            throw new BadRequestException("Không xác định được tài khoản, vui lòng đăng nhập lại");
        }
        List<Order> orders = orderRepository.findMyOrdersWithDetails(userId);
        java.util.Map<Long, List<OrderItem>> itemsByOrderId = new java.util.HashMap<>();
        if (!orders.isEmpty()) {
            List<OrderItem> allItems = orderItemRepository.findByOrderInWithVariant(orders);
            itemsByOrderId = allItems.stream()
                    .filter(oi -> oi.getOrder() != null && oi.getOrder().getId() != null)
                    .collect(java.util.stream.Collectors.groupingBy(oi -> oi.getOrder().getId()));
        }
        final java.util.Map<Long, List<OrderItem>> finalItemsMap = itemsByOrderId;
        List<com.sportecommerce.dto.response.OrderDetailResponse> payload = orders.stream()
                .map(o -> mapperUtil.mapOrderToOrderDetailResponse(o, finalItemsMap.getOrDefault(o.getId(), java.util.Collections.emptyList())))
                .collect(java.util.stream.Collectors.toList());
        return ApiResponse.success("Lấy danh sách đơn hàng thành công", payload);
    }

    /** Tên trạng thái đơn bằng tiếng Việt để đưa vào thông báo lỗi (không in mã tiếng Anh ra cho người dùng). */
    private static String statusText(OrderStatus status) {
        if (status == null) return "không xác định";
        return switch (status) {
            case PENDING -> "Chờ xác nhận";
            case CONFIRMED -> "Đã xác nhận";
            case PROCESSING -> "Đang đóng gói";
            case SHIPPED -> "Đang giao hàng";
            case DELIVERED -> "Đã giao hàng";
            case RETURN_REQUESTED -> "Khách yêu cầu trả hàng";
            case RETURNED -> "Đã trả hàng";
            case CANCELED -> "Đã hủy";
        };
    }
}
