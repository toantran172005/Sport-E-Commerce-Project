/* eslint-disable react-refresh/only-export-components */
// import { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
// import { usePersistentState } from '../hooks/usePersistentState.js';
// import { t } from '../i18n/index.js';
import {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
} from 'react';
import axiosClient from '../api/axiosClient.js';
import { useAuth } from './AuthContext.jsx';
import { useCart } from './CartContext.jsx';
import { useWishlist } from './WishlistContext.jsx';

const ChatbotContext = createContext(null);

const createId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

export const DEFAULT_CHATBOT_MESSAGES = () => [
  {
    id: 1,
    sender: 'bot',
    text: 'Xin chào! Tôi là trợ lý AI Delta Sport. Tôi có thể tư vấn chọn giày, trang phục thể thao, tìm sản phẩm, kiểm tra đơn hàng hoặc hỗ trợ bạn đặt hàng trực tiếp. Bạn cần tìm gì hôm nay?',
    time: 'Vừa xong',
    paymentUrl: null,

  },
];

export function ChatbotProvider({ children, renderPanel = null }) {
  const { user } = useAuth();
  const { loadCart } = useCart();
  const { refreshWishlist } = useWishlist();

  const userId = user?.id || user?.userId || null;
  const storageSuffix = userId ? String(userId) : 'guest';

  const messagesKey = `sport_chatbot_messages_${storageSuffix}`;
  const conversationKey = `sport_chatbot_conversation_id_${storageSuffix}`;

  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [messages, setMessages] = useState(DEFAULT_CHATBOT_MESSAGES);
  const [conversationId, setConversationId] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [hydratedKey, setHydratedKey] = useState(null);

  /* Nạp lịch sử chat tương ứng theo tài khoản người dùng */
  useEffect(() => {
    const storedMessages = localStorage.getItem(messagesKey);
    let nextMessages = DEFAULT_CHATBOT_MESSAGES();

    if (storedMessages) {
      try {
        const parsed = JSON.parse(storedMessages);
        if (Array.isArray(parsed) && parsed.length > 0) {
          nextMessages = parsed;
        }
      } catch {
        nextMessages = DEFAULT_CHATBOT_MESSAGES();
      }
    }

    setMessages(nextMessages);
    setConversationId(localStorage.getItem(conversationKey) || null);
    setHydratedKey(messagesKey);
  }, [messagesKey, conversationKey]);

  /* Lưu trữ tin nhắn vào localStorage (giới hạn 50 tin gần nhất) */
  useEffect(() => {
    if (hydratedKey !== messagesKey) return;
    try {
      const trimmed = messages.slice(-50);
      localStorage.setItem(messagesKey, JSON.stringify(trimmed));
    } catch {
      /* ignore */
    }
  }, [messages, messagesKey, hydratedKey]);

  /* Lưu trữ mã phiên hội thoại */
  useEffect(() => {
    if (hydratedKey !== messagesKey) return;
    if (conversationId) {
      localStorage.setItem(conversationKey, conversationId);
    } else {
      localStorage.removeItem(conversationKey);
    }
  }, [conversationId, conversationKey, hydratedKey, messagesKey]);

  const open = useCallback(() => {
    setIsOpen(true);
    setUnreadCount(0);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggle = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) setUnreadCount(0);
      return next;
    });
  }, []);

  const clearMessages = useCallback(() => {
    const fresh = DEFAULT_CHATBOT_MESSAGES();
    setMessages(fresh);
    const newConvId = createId();
    setConversationId(newConvId);
    try {
      localStorage.setItem(messagesKey, JSON.stringify(fresh));
      localStorage.setItem(conversationKey, newConvId);
    } catch {
      /* ignore */
    }
  }, [messagesKey, conversationKey]);

  const sendMessage = useCallback(
    async (rawText) => {
      const text = rawText?.trim();
      if (!text || isTyping) return;

      const currentTime = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const userMsg = {
        id: createId(),
        sender: 'user',
        text,
        time: currentTime,
        paymentUrl: null,
      };

      setMessages((prev) => [...prev, userMsg]);
      setIsTyping(true);

      try {
        const res = await axiosClient.post(
          '/chat',
          {
            message: text,
            conversationId,
          },
          { timeout: 90000 }
        );

        const payload = res?.data || res || {};
        const replyText = payload.reply || 'Cảm ơn bạn đã nhắn tin. Tôi có thể hỗ trợ gì thêm cho bạn?';
        const nextConversationId = payload.conversationId || conversationId;
        const paymentUrl = payload.paymentUrl || null;
        const actions = Array.isArray(payload.actionsPerformed) ? payload.actionsPerformed : [];
        const suggestedProducts = Array.isArray(payload.suggestedProducts) ? payload.suggestedProducts : [];

        const botMsg = {
          id: createId(),
          sender: 'bot',
          text: replyText,
          time: new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          paymentUrl,
          products: suggestedProducts,
        };

        setMessages((prev) => [...prev, botMsg]);

        if (nextConversationId) {
          setConversationId(nextConversationId);
        }

        /* Đồng bộ giỏ hàng và danh sách yêu thích nếu có cờ hành động từ backend */
        if (actions.includes('CART_UPDATED') || actions.includes('ORDER_PLACED')) {
          if (typeof loadCart === 'function') {
            loadCart().catch(() => {});
          }
        }
        if (actions.includes('WISHLIST_UPDATED')) {
          if (typeof refreshWishlist === 'function') {
            refreshWishlist().catch(() => {});
          }
        }
      } catch (err) {
        const errorMsg = {
          id: createId(),
          sender: 'bot',
          text: err?.message || 'Hệ thống AI đang bận xử lý hoặc kết nối gián đoạn. Vui lòng thử lại sau ít phút!',
          time: new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          paymentUrl: null,
        };
        setMessages((prev) => [...prev, errorMsg]);
      } finally {
        setIsTyping(false);
      }
    },
    [conversationId, isTyping, loadCart, refreshWishlist]
  );

  const value = useMemo(
    () => ({
      isOpen,
      open,
      close,
      toggle,
      openChat: open,
      closeChat: close,
      toggleChat: toggle,
      unreadCount,
      setUnreadCount,
      messages,
      setMessages,
      sendMessage,
      clearMessages,
      isTyping,
      conversationId,
      renderPanel,
    }),
    [
      isOpen,
      open,
      close,
      toggle,
      unreadCount,
      messages,
      setMessages,
      sendMessage,
      clearMessages,
      isTyping,
      conversationId,
      renderPanel,
    ]
  );

  return <ChatbotContext.Provider value={value}>{children}</ChatbotContext.Provider>;
}

export function useChatbot() {
  const ctx = useContext(ChatbotContext);
  if (!ctx) {
    throw new Error(t('useChatbot phải được sử dụng bên trong ChatbotProvider'));
  }
  return ctx;
}
