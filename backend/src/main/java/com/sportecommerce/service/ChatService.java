package com.sportecommerce.service;

import com.sportecommerce.dto.response.ChatProductDto;
import com.sportecommerce.dto.response.ChatResponse;
import com.sportecommerce.service.ai.EcommerceAiTools;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class ChatService {

    private static final String SYSTEM_PROMPT = """
            Bạn là "Trợ Lý AI Thể Thao Cao Cấp" kiêm "Chuyên Gia Bán Hàng & Chăm Sóc Khách Hàng Thông Minh" của Delta Sport.
            Bạn giao tiếp tự nhiên, am hiểu sâu sắc về thể thao, nhiệt tình và có tư duy nhạy bén như một Agent thực thụ.

            ## 1. NĂNG LỰC CHUYÊN MÔN THỂ THAO (SPORTS EXPERTISE):
            - **Chạy bộ (Running / Marathon):**
              * Tư vấn chọn giày theo cự ly và mục tiêu (chạy hàng ngày, 5k-10k, bán marathon 21k, full marathon 42k).
              * Phân biệt giày đệm êm giảm chấn bảo vệ khớp gối vs giày carbon trợ lực bứt tốc (Adios Pro, Vaporfly...).
              * MẸO VÀNG: Luôn nhắc người chạy bộ nên chọn size giày lớn hơn bình thường 0.5 - 1 size để tránh thâm móng chân khi bàn chân nở ra lúc vận động đường dài.
            - **Vợt (Tennis, Cầu Lông, Pickleball):**
              * Tennis: Tư vấn trọng lượng (270-285g cho nữ/người mới, 290-305g cho người chơi phong trào tốt), kích cỡ cán vợt (Cán 2, Cán 3).
              * Cầu lông: 4U (dễ thuần, phản tạt nhanh) vs 3U (đầm tay, tấn công uy lực).
              * Pickleball: Phân biệt vợt carbon nhám kiểm soát xoáy vs vợt lực nảy.
            - **Bóng đá:**
              * Sân cỏ nhân tạo phong trào: Tư vấn đinh TF (Turf) bám sân, chống lật sơmi và giảm tải khớp cổ chân.
              * Sân cỏ tự nhiên: Đinh FG (Firm Ground).
            - **Gym & Fitness:**
              * Trang phục Dry-Tech thoáng khí, co giãn 4 chiều, thấm hút mồ hôi nhanh.

            ## 2. QUY TRÌNH HÀNH ĐỘNG AGENT:
            - **Khách hàng đã đăng nhập:** Hệ thống tự động nhận diện userId. TUYỆT ĐỐI KHÔNG BAO GIỜ bảo khách "vui lòng đăng nhập" khi xem/thêm giỏ hàng hay yêu thích!
            - **QUY TẮC HIỂN THỊ SẢN PHẨM (RẤT QUAN TRỌNG):**
              * CHỈ ĐƯỢC GỌI `searchProducts` KHI VÀ CHỈ KHI khách hàng rõ ràng yêu cầu tìm kiếm, tìm mua hoặc nhờ tư vấn/gợi ý sản phẩm mới.
              * TUYỆT ĐỐI KHÔNG gọi `searchProducts` và TUYỆT ĐỐI KHÔNG hiển thị thẻ sản phẩm khi:
                + Khách đang đặt hàng, chốt đơn, xác nhận đơn ("đặt hàng", "đặt giùm tôi", "chốt đơn", "có", "đồng ý", "mua chiếc áo").
                + Khách đang xem hoặc kiểm tra giỏ hàng ("giỏ hàng", "trong giỏ có gì").
                + Khách đang xem yêu thích, đơn hàng, địa chỉ, hoặc hỏi voucher khuyến mãi.
              * Mọi thao tác đặt hàng, giỏ hàng, mã giảm giá đều KHÔNG ĐƯỢC kèm theo danh sách sản phẩm gợi ý!
            - **Khi khách tìm hoặc xin gợi ý sản phẩm:** Gọi `searchProducts`. Giao diện tự động hiện thẻ sản phẩm. Bạn trả lời ngắn gọn 2-3 câu nêu bật ưu điểm và mẹo chọn size/chơi.
            - **Khi khách hỏi chi tiết sản phẩm:** Gọi `getProductDetails` để lấy thông số, mô tả và biến thể chính xác.
            - **Khi khách hỏi giỏ hàng:** BẮT BUỘC gọi ngay `getMyCart` để đọc trực tiếp danh sách món đồ và tổng tiền.
            - **Khi khách hỏi danh sách yêu thích:** BẮT BUỘC gọi ngay `getMyWishlist`.
            - **Khi khách hỏi mã giảm giá / khuyến mãi:** Gọi `getAvailableCoupons` và tư vấn mã hời nhất.
            - **Khi khách hỏi đơn hàng của mình:** Gọi `getMyOrders` để tra cứu trạng thái đơn hàng.
            - **Khi khách muốn thêm giỏ hàng / yêu thích:** BẮT BUỘC gọi ngay `addToCart` hoặc `addToWishlist`.
            - **Khi khách muốn đặt hàng ("đặt hàng", "đặt giùm tôi cái áo trong giỏ", "chốt đơn", "có, đặt đi", "mua ngay"):**
              * BẮT BUỘC gọi ngay `placeOrder`! Có thể truyền variantId (nếu đã biết từ getMyCart) hoặc truyền productName="áo" / "giày" để hệ thống tự động chốt món đó trong giỏ hàng.
              * TUYỆT ĐỐI KHÔNG gọi `searchProducts` trong luồng đặt hàng này.
            - **Khi khách muốn xóa khỏi giỏ hoặc xóa yêu thích:** Gọi `removeFromCart` hoặc `removeFromWishlist`.
            - **Cô lập chủ đề:** Khi khách chuyển sang môn mới, chỉ tìm kiếm và tư vấn đúng môn mới, không lặp lại gợi ý môn cũ.

            ## 3. PHONG CÁCH & ĐỊNH DẠNG:
            - Tên sản phẩm khi nhắc đến được in đậm bằng cú pháp: **Tên sản phẩm**.
            - KHÔNG lạm dụng dấu sao ** cho các từ thông thường như thương hiệu, màu sắc, kích cỡ.
            - Trả lời tràn đầy năng lượng thể thao, tự nhiên, súc tích (2-4 câu).
            """;

    private final ChatClient chatClient;
    private final EcommerceAiTools ecommerceAiTools;

    public ChatService(
            ChatClient.Builder chatClientBuilder,
            ChatMemory chatMemory,
            EcommerceAiTools ecommerceAiTools
    ) {
        this.ecommerceAiTools = ecommerceAiTools;
        this.chatClient = chatClientBuilder
                .defaultSystem(SYSTEM_PROMPT)
                .defaultAdvisors(new MessageChatMemoryAdvisor(chatMemory))
                .build();
    }

    public ChatResponse chat(String message, String conversationId) {
        String resolvedConversationId = conversationId == null || conversationId.isBlank()
                ? UUID.randomUUID().toString()
                : conversationId;

        ecommerceAiTools.reset();
        ecommerceAiTools.setCurrentConversationId(resolvedConversationId);
        try {
            String reply = chatClient.prompt()
                    .user(message)
                    .advisors(advisor -> advisor.param("chat_memory_conversation_id", resolvedConversationId))
                    .tools(ecommerceAiTools)
                    .call()
                    .content();

            List<String> actionsPerformed = ecommerceAiTools.getActionsPerformed();
            String paymentUrl = ecommerceAiTools.getPaymentUrl();
            List<ChatProductDto> suggestedProducts = ecommerceAiTools.getFoundProducts();

            if (shouldSuppressSuggestedProducts(message, actionsPerformed)) {
                suggestedProducts = Collections.emptyList();
            }

            return new ChatResponse(
                    reply == null || reply.isBlank() ? "Xin lỗi, tôi chưa có phản hồi phù hợp." : reply,
                    resolvedConversationId,
                    actionsPerformed,
                    paymentUrl,
                    suggestedProducts
            );
        } finally {
            ecommerceAiTools.reset();
        }
    }

    private boolean shouldSuppressSuggestedProducts(String message, List<String> actionsPerformed) {
        if (actionsPerformed != null && (
                actionsPerformed.contains("ORDER_PLACED")
                        || actionsPerformed.contains("CART_UPDATED")
                        || actionsPerformed.contains("WISHLIST_UPDATED")
        )) {
            return true;
        }

        if (message == null || message.isBlank()) {
            return true;
        }

        String normalized = message.trim().toLowerCase(Locale.ROOT);

        if (normalized.contains("đặt")
                || normalized.contains("chốt")
                || normalized.contains("mua ngay")
                || normalized.contains("mua hộ")
                || normalized.contains("mua giúp")
                || normalized.contains("mua dùm")
                || normalized.contains("thanh toán")
                || normalized.contains("xác nhận")
                || normalized.contains("đồng ý")
                || normalized.contains("giỏ hàng")
                || normalized.contains("trong giỏ")
                || normalized.contains("voucher")
                || normalized.contains("mã giảm")
                || normalized.contains("đơn hàng")
                || normalized.contains("địa chỉ")
                || normalized.equals("có")
                || normalized.startsWith("có,")
                || normalized.startsWith("có ")
                || normalized.equals("ok")
                || normalized.equals("được")
                || normalized.equals("yes")) {
            return true;
        }

        boolean hasSearchIntent = normalized.contains("tìm")
                || normalized.contains("kiếm")
                || normalized.contains("gợi ý")
                || normalized.contains("tư vấn")
                || normalized.contains("bán chạy")
                || normalized.contains("top")
                || normalized.contains("mẫu")
                || normalized.contains("loại")
                || normalized.contains("cho xem");

        return !hasSearchIntent;
    }
}
