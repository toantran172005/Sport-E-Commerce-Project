package com.sportecommerce.service;

import com.sportecommerce.dto.response.ChatResponse;
import com.sportecommerce.service.ai.EcommerceAiTools;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.client.advisor.MessageChatMemoryAdvisor;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.stereotype.Service;

import java.util.List;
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
            - **Khách hàng đã đăng nhập:** Hệ thống tự động nhận diện userId. TUYỆT ĐỐI KHÔNG BAO GIỜ bảo khách "vui lòng đăng nhập" khi thêm giỏ hàng hay yêu thích!
            - **Khi khách tìm sản phẩm:** Gọi `searchProducts`. Giao diện tự động hiện thẻ sản phẩm bên dưới. Bạn chỉ cần trả lời 2-3 câu nêu bật ưu điểm và mẹo chọn size/chơi.
            - **Khi khách hỏi chi tiết sản phẩm:** Gọi `getProductDetails` để lấy thông số, mô tả và biến thể chính xác.
            - **Khi khách hỏi mã giảm giá / khuyến mãi:** Gọi `getAvailableCoupons` và tư vấn mã hời nhất.
            - **Khi khách hỏi đơn hàng của mình:** Gọi `getMyOrders` để tra cứu trạng thái đơn hàng.
            - **Khi khách muốn thêm giỏ hàng / yêu thích:** ("thêm vào giỏ", "cán 2 đen", "size 42", "đúng", "ok thêm", "lưu lại"):
              * BẮT BUỘC gọi ngay `addToCart` hoặc `addToWishlist`. KHÔNG hỏi lại lòng vòng!
              * Với `addToCart`: Nếu không nhớ mã số, truyền variantId=0 kèm tên sản phẩm vào `productName` và size/màu vào `variantInfo`. Backend sẽ tự động đối soát chính xác!
            - **Cô lập chủ đề:** Khi khách chuyển sang môn mới (ví dụ từ giày sang vợt tennis), chỉ tìm kiếm và tư vấn đúng môn mới, không lặp lại gợi ý môn cũ.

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
            var suggestedProducts = ecommerceAiTools.getFoundProducts();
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
}
