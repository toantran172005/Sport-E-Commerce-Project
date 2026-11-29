import axiosClient from "../api/axiosClient.js";

const extractList = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.data)) return response.data.data;
  if (Array.isArray(response?.content)) return response.content;
  return [];
};

export const orderService = {
  async placeOrder(orderData, idempotencyKey) {
    const payload = {
      userId: orderData.userId ? Number(orderData.userId) : null,
      shippingAddressId: Number(orderData.shippingAddressId),
      paymentMethod: orderData.paymentMethod || "COD",
      note: orderData.note || "",
      shippingProviderCode:
        orderData.shippingProviderCode ||
        (orderData.shippingProviderId === 2 ? "GHTK" : "GHN"),
      couponId: orderData.couponId ? Number(orderData.couponId) : null,
    };

    if (orderData.items && (!orderData.cartItemIds || orderData.cartItemIds.length === 0)) {
      payload.items = {
        variantId: Number(orderData.items.variantId),
        quantity: Number(orderData.items.quantity || 1),
      };
    } else if (
      orderData.cartItemIds &&
      Array.isArray(orderData.cartItemIds) &&
      orderData.cartItemIds.length > 0
    ) {
      payload.cartItemIds = orderData.cartItemIds.map(Number);
    } else if (orderData.items) {
      payload.items = {
        variantId: Number(orderData.items.variantId),
        quantity: Number(orderData.items.quantity || 1),
      };
    } else if (orderData.orderItems && orderData.orderItems.length > 0) {
      const first = orderData.orderItems[0];
      payload.items = {
        variantId: Number(first.variantId || first.id || 1),
        quantity: Number(first.quantity || 1),
      };
    }

    // Idempotency-Key: gửi lại cùng khóa (bấm 2 lần / mạng chậm) chỉ tạo 1 đơn
    const response = await axiosClient.post("/orders/place-order", payload, {
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
    });
    return response.data || response;
  },

  async updateOrderStatus(arg1, arg2, arg3, arg4) {
    let orderId, newStatus, note, cancelledReason;

    if (typeof arg1 === "object" && arg1 !== null) {
      orderId = arg1.orderId || arg1.id;
      newStatus = arg1.newStatus || arg1.status;
      note = arg1.note;
      cancelledReason = arg1.cancelledReason;
    } else {
      orderId = arg1;
      newStatus = arg2;
      note = arg3;
      cancelledReason = arg4;
    }

    const payload = {
      orderId: Number(orderId),
      newStatus: String(newStatus),
      note: note || "",
      cancelledReason: cancelledReason || "",
    };

    const response = await axiosClient.patch(
      "/orders/update-order-status",
      payload,
    );
    return response.data || response;
  },

  async cancelOrder(orderId, reason = "Khách hàng yêu cầu hủy đơn") {
    try {
      const response = await axiosClient.post(`/orders/${orderId}/cancel`, {
        reason,
      });
      return response.data || response;
    } catch {
      return this.updateOrderStatus({
        orderId,
        newStatus: "CANCELED",
        cancelledReason: reason,
      });
    }
  },

  async getOrderById(id) {
    const response = await axiosClient.get(`/orders/${id}`);
    return response.data || response;
  },

  async getAllOrders() {
    const response = await axiosClient.get("/orders");
    return extractList(response);
  },

  /** Khách lưu tài khoản ngân hàng nhận tiền hoàn cho đơn của mình (PUT /orders/{id}/refund-account). */
  async saveRefundAccount(orderId, account) {
    const response = await axiosClient.put(`/orders/${orderId}/refund-account`, account);
    return response.data || response;
  },

  /**
   * "Mua lại": server thêm các món của đơn cũ vào giỏ trong 1 transaction.
   * POST /api/orders/{id}/reorder → { addedItems, skippedItems:[{productName, reason}], cart }
   */
  async reorder(orderId) {
    const response = await axiosClient.post(`/orders/${orderId}/reorder`);
    return response?.data ?? response;
  },

  /**
   * Khách yêu cầu trả hàng cho đơn đã giao (trong 7 ngày, bắt buộc có lý do).
   * POST /api/orders/{id}/return-request { reason }
   */
  async requestReturn(orderId, reason) {
    const response = await axiosClient.post(`/orders/${orderId}/return-request`, { reason });
    return response?.data ?? response;
  },

  /**
   * Khách xác nhận đã nhận hàng (đơn đã giao). Sau khi xác nhận, đơn không còn được trả hàng.
   * POST /api/orders/{id}/confirm-received
   */
  async confirmReceived(orderId) {
    const response = await axiosClient.post(`/orders/${orderId}/confirm-received`);
    return response?.data ?? response;
  },

  async getMyOrders() {
    const response = await axiosClient.get("/orders/my-orders");
    return extractList(response);
  },
};

export default orderService;
