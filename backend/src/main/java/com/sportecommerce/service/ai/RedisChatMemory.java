package com.sportecommerce.service.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@Component
public class RedisChatMemory implements ChatMemory {

    private static final String KEY_PREFIX = "chat:memory:";
    private static final Duration TTL = Duration.ofHours(24);
    private static final int MAX_MESSAGES = 20;

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public RedisChatMemory(StringRedisTemplate redisTemplate, ObjectMapper objectMapper) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    @Override
    public void add(String conversationId, List<Message> messages) {
        List<StoredMessage> storedMessages = load(conversationId);
        for (Message message : messages) {
            StoredMessage storedMessage = toStoredMessage(message);
            if (storedMessage != null) {
                storedMessages.add(storedMessage);
            }
        }
        if (storedMessages.size() > MAX_MESSAGES) {
            storedMessages = new ArrayList<>(storedMessages.subList(storedMessages.size() - MAX_MESSAGES, storedMessages.size()));
        }
        save(conversationId, storedMessages);
    }

    @Override
    public List<Message> get(String conversationId, int lastN) {
        List<StoredMessage> storedMessages = load(conversationId);
        int safeLastN = Math.max(0, lastN);
        int fromIndex = Math.max(0, storedMessages.size() - safeLastN);
        List<Message> result = new ArrayList<>();
        for (int index = fromIndex; index < storedMessages.size(); index++) {
            Message message = toMessage(storedMessages.get(index));
            if (message != null) {
                result.add(message);
            }
        }
        return result;
    }

    @Override
    public void clear(String conversationId) {
        redisTemplate.delete(key(conversationId));
    }

    private List<StoredMessage> load(String conversationId) {
        String json = redisTemplate.opsForValue().get(key(conversationId));
        if (json == null || json.isBlank()) {
            return new ArrayList<>();
        }
        try {
            StoredMessage[] messages = objectMapper.readValue(json, StoredMessage[].class);
            return new ArrayList<>(Arrays.asList(messages));
        } catch (Exception exception) {
            return new ArrayList<>();
        }
    }

    private void save(String conversationId, List<StoredMessage> messages) {
        try {
            String json = objectMapper.writeValueAsString(messages);
            redisTemplate.opsForValue().set(key(conversationId), json, TTL);
        } catch (Exception exception) {
            throw new IllegalStateException("Cannot save chat memory", exception);
        }
    }

    private StoredMessage toStoredMessage(Message message) {
        if (message == null) {
            return null;
        }
        String role = switch (message.getMessageType()) {
            case USER -> "user";
            case ASSISTANT -> "assistant";
            case SYSTEM -> "system";
            default -> null;
        };
        if (role == null) {
            return null;
        }
        return new StoredMessage(role, message.getText());
    }

    private Message toMessage(StoredMessage storedMessage) {
        if (storedMessage == null || storedMessage.role() == null) {
            return null;
        }
        String content = storedMessage.content() == null ? "" : storedMessage.content();
        return switch (storedMessage.role()) {
            case "user" -> new UserMessage(content);
            case "assistant" -> new AssistantMessage(content);
            case "system" -> new SystemMessage(content);
            default -> null;
        };
    }

    private String key(String conversationId) {
        return KEY_PREFIX + conversationId;
    }

    public record StoredMessage(String role, String content) {
    }
}
