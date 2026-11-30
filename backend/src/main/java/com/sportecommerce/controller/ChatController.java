package com.sportecommerce.controller;

import com.sportecommerce.common.ApiResponse;
import com.sportecommerce.dto.request.ChatRequest;
import com.sportecommerce.dto.response.ChatResponse;
import com.sportecommerce.service.ChatService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @PostMapping
    public ApiResponse<ChatResponse> chat(@RequestBody ChatRequest request) {
        if (request == null || request.message() == null || request.message().isBlank()) {
            return ApiResponse.error("Tin nhắn không được để trống", HttpStatus.BAD_REQUEST);
        }
        ChatResponse response = chatService.chat(request.message(), request.conversationId());
        return ApiResponse.success("OK", response);
    }
}
