package com.sportecommerce.service;

import com.sportecommerce.dto.request.AdjustStockRequest;
import com.sportecommerce.dto.request.ImportStockRequest;
import com.sportecommerce.dto.response.PageResponse;
import com.sportecommerce.dto.response.StockMovementResponse;
import com.sportecommerce.enums.StockMovementType;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface InventoryService {

    /** Nhập hàng: cộng thêm tồn kho (an toàn khi có đơn đang đặt cùng lúc) và ghi sổ kho. */
    List<StockMovementResponse> importStock(Long actorId, ImportStockRequest request);

    /** Kiểm kê: đặt lại tồn kho theo số thực tế, ghi sổ kho kèm lý do. */
    List<StockMovementResponse> adjustStock(Long actorId, AdjustStockRequest request);

    PageResponse<StockMovementResponse> getMovements(StockMovementType type, String keyword, Pageable pageable);

    /** Ghi sổ kho cho các dòng hàng của đơn vừa đặt (trừ kho). */
    void logOrderPlaced(Long orderId);

    /** Ghi sổ kho khi đơn bị hủy / trả hàng (hàng quay lại kho). */
    void logOrderRestocked(Long orderId, StockMovementType type);
}
