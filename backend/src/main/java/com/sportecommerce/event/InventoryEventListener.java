package com.sportecommerce.event;

import com.sportecommerce.enums.OrderStatus;
import com.sportecommerce.enums.StockMovementType;
import com.sportecommerce.service.InventoryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Ghi sổ kho cho các biến động do đơn hàng gây ra (bán, hủy, trả hàng).
 * Chạy sau khi đơn đã commit và nằm trong transaction riêng: lỗi ghi sổ chỉ được log,
 * tuyệt đối không làm hỏng việc đặt / hủy đơn.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class InventoryEventListener {

    private final InventoryService inventoryService;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderPlaced(OrderPlacedEvent event) {
        try {
            inventoryService.logOrderPlaced(event.orderId());
        } catch (Exception e) {
            log.error("Không ghi được sổ kho cho đơn vừa đặt, orderId={}", event.orderId(), e);
        }
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderStatusChanged(OrderStatusChangedEvent event) {
        StockMovementType type = null;
        if (event.newStatus() == OrderStatus.CANCELED) {
            type = StockMovementType.ORDER_CANCEL;
        } else if (event.newStatus() == OrderStatus.RETURNED) {
            type = StockMovementType.ORDER_RETURN;
        }
        if (type == null) {
            return;
        }
        try {
            inventoryService.logOrderRestocked(event.orderId(), type);
        } catch (Exception e) {
            log.error("Không ghi được sổ kho khi đơn đổi trạng thái, orderId={}", event.orderId(), e);
        }
    }
}
