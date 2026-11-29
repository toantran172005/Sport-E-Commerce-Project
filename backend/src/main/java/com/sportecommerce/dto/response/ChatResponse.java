package com.sportecommerce.dto.response;

import java.util.List;

public record ChatResponse(
        String reply,
        String conversationId,
        List<String> actionsPerformed,
        String paymentUrl,
        List<ChatProductDto> suggestedProducts
) {
    public ChatResponse(String reply, String conversationId, List<String> actionsPerformed, String paymentUrl) {
        this(reply, conversationId, actionsPerformed, paymentUrl, List.of());
    }
}
