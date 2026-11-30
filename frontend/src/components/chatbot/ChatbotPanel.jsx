import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Send, Sparkles, CreditCard, RotateCcw } from 'lucide-react';
import BrandLogo from '../common/BrandLogo.jsx';
import ChatProductCard from './ChatProductCard.jsx';
import { useChatbot } from '../../context/ChatbotContext';
import { t, locale } from '../../i18n/index.js';

const QUICK_QUESTIONS = [
  t('Tra cứu đơn hàng'),
  t('Phí vận chuyển ra sao?'),
  t('Chính sách đổi trả'),
];

function renderFormattedText(text) {
  if (!text) return null;
  const lines = text.split('\n');
  return lines.map((line, lIdx) => {
    let cleanLine = line;
    let isBullet = false;
    if (/^[-*]\s+/.test(line)) {
      isBullet = true;
      cleanLine = line.replace(/^[-*]\s+/, '');
    }
    const parts = cleanLine.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span
        key={lIdx}
        className={`block min-h-[1.25em] ${isBullet ? 'pl-3 relative before:content-["•"] before:absolute before:left-0.5 before:text-accent font-normal' : ''}`}
      >
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
            return (
              <strong key={pIdx} className="font-semibold text-accent">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return part;
        })}
      </span>
    );
  });
}

export default function ChatbotPanel({ renderPanel, launcherPosition }) {
  const {
    isOpen,
    close,
    messages,
    sendMessage,
    isTyping,
    clearMessages,
  } = useChatbot();

  const [input, setInput] = useState('');
  // Điện thoại (< 640px): khung chat mở gần toàn màn hình thay vì neo cạnh nút nổi
  const [isPhone, setIsPhone] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);
  useEffect(() => {
    const onResize = () => setIsPhone(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const messagesContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = useCallback((smooth = true) => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
    } else if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: smooth ? 'smooth' : 'auto',
        block: 'end',
      });
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      const raf = requestAnimationFrame(() => {
        scrollToBottom(false);
      });
      const timer = setTimeout(() => {
        scrollToBottom(false);
      }, 60);
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      };
    }
  }, [isOpen, scrollToBottom]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        scrollToBottom(true);
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [messages, isTyping, isOpen, scrollToBottom]);

  useEffect(() => {
    if (isOpen && !isTyping) {
      const focusTimer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(focusTimer);
    }
  }, [isOpen, isTyping]);

  if (!isOpen) return null;

  const handleSend = (textToSend) => {
    const text = (typeof textToSend === 'string' ? textToSend : input).trim();
    if (!text) return;

    const currentTime = new Date().toLocaleTimeString(locale, {
      hour: '2-digit',
      minute: '2-digit',
    });

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        sender: 'user',
        text,
        time: currentTime,
      },
    ]);
    
    setInput('');
    sendMessage(text);
    setTimeout(() => {
      let replyText = t('Cảm ơn bạn đã liên hệ! Hệ thống tư vấn viên sẽ phản hồi bạn trong giây lát.');
      const lower = text.toLowerCase();
      if (lower.includes('đơn') || lower.includes('tra cứu') || lower.includes('order') || lower.includes('track')) {
        replyText = t('Bạn có thể vào mục "Tài khoản > Đơn hàng" hoặc gọi hotline 1900-1234 để kiểm tra hành trình đơn nhé!');
      } else if (lower.includes('phí') || lower.includes('vận chuyển') || lower.includes('ship') || lower.includes('fee') || lower.includes('delivery')) {
        replyText = t('Delta Sport miễn phí vận chuyển cho đơn từ 500k toàn quốc (áp dụng qua GHN và GHTK).');
      } else if (lower.includes('đổi') || lower.includes('trả') || lower.includes('return') || lower.includes('exchange') || lower.includes('refund')) {
        replyText = t('Chính sách hỗ trợ đổi trả miễn phí trong vòng 7 ngày kể từ khi nhận hàng cho sản phẩm còn nguyên tem mác.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'bot',
          text: replyText,
          time: new Date().toLocaleTimeString(locale, {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    }, 600);
  };

  /* Tính toán vị trí hiển thị bảng chat theo nút nổi kéo thả */
  let panelStyle = {};
  if (launcherPosition && !isPhone) {
    const panelWidth = Math.min(380, typeof window !== 'undefined' ? window.innerWidth - 32 : 360);
    const panelHeight = Math.min(540, typeof window !== 'undefined' ? window.innerHeight - 100 : 520);

    const showAbove = launcherPosition.top > window.innerHeight / 2;
    const top = showAbove
      ? Math.max(16, launcherPosition.top - panelHeight - 12)
      : Math.min(window.innerHeight - panelHeight - 16, launcherPosition.top + 70);

    const showLeftOfLauncher = launcherPosition.left > window.innerWidth / 2;
    const left = showLeftOfLauncher
      ? Math.max(16, launcherPosition.left + 58 - panelWidth)
      : Math.min(window.innerWidth - panelWidth - 16, launcherPosition.left);

    panelStyle = {
      left: `${left}px`,
      top: `${top}px`,
      bottom: 'auto',
      right: 'auto',
    };
  }

  return (
    <section
      id="chatbot-panel"
      aria-label={t('Cửa sổ trò chuyện trợ lý ảo')}
      style={panelStyle}
      className={`fixed z-50 sm:z-40 rounded-2xl shadow-2xl border border-line bg-surface flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200 ${
        isPhone
          ? 'inset-x-2 top-[72px] bottom-2'
          : `w-[360px] sm:w-[380px] max-w-[calc(100vw-32px)] h-[520px] max-h-[calc(100dvh-120px)] ${
              !launcherPosition ? 'bottom-24 right-6' : ''
            }`
      }`}
    >
      {/* Header */}
      <header className="px-4 py-3 bg-accent text-accent-contrast flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shrink-0">
            <BrandLogo variant="mark" className="w-5 h-5 object-contain" alt="Delta Sport" />
          </div>
          <div>
            <h3 className="text-sm font-bold leading-tight flex items-center gap-1.5 text-white">
              {t('Trợ lý Delta Sport')}
              <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
            </h3>
            <p className="text-[11px] text-white/80 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block"></span>
              {t('Sẵn sàng hỗ trợ')}
            </p>
          </div>
        </div>
//         <button
//           type="button"
//           onClick={close}
//           aria-label={t('Đóng cửa sổ chat')}
//           className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
//         >
//           <X className="w-5 h-5" />
//         </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={clearMessages}
            title="Bắt đầu cuộc trò chuyện mới"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="Đóng cửa sổ chat"
            className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Content */}
      {renderPanel ? (
        <div className="flex-1 overflow-auto">{renderPanel({ close })}</div>
      ) : chatbotUrl ? (
        <iframe
          src={chatbotUrl}
          title={t('Trợ lý ảo hỗ trợ')}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          className="w-full flex-1 border-none bg-surface"
        />
      ) : (
        <div className="flex-1 flex flex-col bg-surface-2 overflow-hidden">
          {/* Messages list */}
          <div
            ref={messagesContainerRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 scroll-smooth"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed transition-all ${
                    msg.sender === 'user'
                      ? 'max-w-[85%] bg-accent text-accent-contrast rounded-br-xs'
                      : Array.isArray(msg.products) && msg.products.length > 0
                        ? 'max-w-[96%] w-full bg-surface text-ink border border-line rounded-bl-xs shadow-xs'
                        : 'max-w-[85%] bg-surface text-ink border border-line rounded-bl-xs shadow-xs'
                  }`}
                >
                  <div className="leading-relaxed">{renderFormattedText(msg.text)}</div>

                  {/* Danh sách thẻ sản phẩm gợi ý tương tác */}
                  {Array.isArray(msg.products) && msg.products.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-line/60">
                      <div className="flex items-center justify-between mb-1.5 px-0.5">
                        <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-amber-500 fill-amber-400" />
                          Sản phẩm gợi ý ({msg.products.length})
                        </span>
                        <span className="text-[10px] text-ink-subtle">Kéo ngang xem thêm →</span>
                      </div>
                      <div className="flex gap-2 overflow-x-auto pb-1.5 pt-0.5 snap-x scrollbar-thin -mx-1 px-1">
                        {msg.products.map((p) => (
                          <ChatProductCard key={p.id} product={p} />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Nút thanh toán VNPay nếu đơn đặt online thành công */}
                  {msg.paymentUrl && (
                    <div className="mt-2.5 pt-2 border-t border-line/60">
                      <a
                        href={msg.paymentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[12px] shadow-xs transition"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Thanh toán VNPay ngay</span>
                      </a>
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-ink-subtle mt-1 px-1">{msg.time}</span>
              </div>
            ))}

            {/* Trạng thái đang trả lời */}
            {isTyping && (
              <div className="flex items-start">
                <div className="bg-surface text-ink-muted border border-line rounded-2xl rounded-bl-xs px-3.5 py-2 text-[12px] flex items-center gap-1.5 shadow-xs">
                  <div className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce" />
                  <div className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce [animation-delay:0.2s]" />
                  <div className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce [animation-delay:0.4s]" />
                  <span className="ml-1 text-[11px] font-medium">Trợ lý AI đang suy nghĩ...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} className="h-0 w-0 pointer-events-none" />
          </div>

          {/* Quick Questions (nếu mới bắt đầu hoặc ít hơn 3 tin) */}
          {messages.length <= 2 && !isTyping && (
            <div className="px-4 py-2 bg-surface/70 border-t border-line/50 flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleSend(q)}
                  className="text-[11.5px] px-2.5 py-1 rounded-full bg-surface border border-line text-ink-muted hover:text-accent hover:border-accent transition text-left cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input Footer */}
          <footer className="p-3 bg-surface border-t border-line">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Nhập tin nhắn tư vấn..."
                disabled={isTyping}
                className="flex-1 px-3.5 py-2 text-[13px] bg-surface-2 text-ink rounded-xl border border-line focus:outline-none focus:border-accent transition disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                aria-label="Gửi tin nhắn"
                className="p-2 rounded-xl bg-accent text-accent-contrast hover:bg-accent-hover disabled:opacity-40 disabled:hover:bg-accent transition shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            ))}
          </div>

          {/* Input box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-surface border-t border-line flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('Nhập tin nhắn...')}
              aria-label={t('Nội dung tin nhắn')}
              className="flex-1 px-3 py-2 rounded-lg bg-surface-2 border border-line text-xs text-ink placeholder:text-ink-subtle focus:outline-hidden focus:border-accent focus:bg-surface"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label={t('Gửi tin nhắn')}
              className="p-2 rounded-lg bg-accent text-accent-contrast disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110 transition-all shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
