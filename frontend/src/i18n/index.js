import { en } from './en/index.js';

/**
 * Đa ngôn ngữ nhẹ (Việt / Anh), không cần thư viện ngoài.
 * - Chuỗi tiếng Việt gốc chính là "khóa": t('Đăng nhập') -> 'Login' khi chọn tiếng Anh.
 * - Chuỗi có biến dùng {0}, {1}...: t('Đã thêm {0} sản phẩm', [n]).
 * - Chưa có bản dịch thì tự hiện tiếng Việt gốc (không bao giờ hiện trống).
 * - Đổi ngôn ngữ sẽ lưu lại và tải lại trang, nên mọi nơi (cả hằng số cấp module) đều cập nhật đúng.
 */
export const LANG_KEY = 'delta_lang';
export const SUPPORTED_LANGS = ['vi', 'en'];

export function getLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (SUPPORTED_LANGS.includes(saved)) return saved;
  } catch {
    // trình duyệt chặn localStorage -> dùng mặc định
  }
  return 'vi';
}

const currentLang = getLang();

export const lang = currentLang;
export const isEnglish = currentLang === 'en';
/** Mã locale dùng cho Intl / toLocaleString */
export const locale = isEnglish ? 'en-GB' : 'vi-VN';

if (typeof document !== 'undefined') {
  document.documentElement.lang = currentLang;
}

export function t(text, args) {
  if (typeof text !== 'string' || text === '') return text;
  let out = isEnglish && Object.prototype.hasOwnProperty.call(en, text) ? en[text] : text;
  if (args && args.length) {
    out = out.replace(/\{(\d+)\}/g, (m, i) => (args[i] !== undefined && args[i] !== null ? String(args[i]) : m));
  }
  return out;
}

export function setLang(next) {
  if (!SUPPORTED_LANGS.includes(next) || next === currentLang) return;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    // bỏ qua
  }
  window.location.reload();
}

export function toggleLang() {
  setLang(isEnglish ? 'vi' : 'en');
}

if (typeof document !== 'undefined' && isEnglish) {
  document.title = t('Delta Sport — Đồ thể thao cho người chơi thật');
}
