import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Mọi lần chuyển trang đều bắt đầu ở ĐẦU trang, kể cả khi chỉ đổi tham số trên URL
 * (vd: /products?categoryId=1 -> /products?categoryId=2, tìm kiếm ?q=...) và khi bấm Back/Forward.
 * - Tắt tự khôi phục vị trí cuộn của trình duyệt (nếu không, Back sẽ nhảy về giữa trang cũ).
 * - Cuộn lại thêm một lần ở khung hình kế tiếp: trình duyệt điện thoại (iOS Safari...) đôi khi áp lại
 *   vị trí cũ sau khi trang mới vừa dựng xong.
 * - Có #anchor trong đường dẫn thì cuộn tới đúng phần tử đó.
 */
export default function ScrollToTop() {
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useLayoutEffect(() => {
    const toTop = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

    if (hash) {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (el) {
        el.scrollIntoView();
        return undefined;
      }
    }
    toTop();
    const raf = window.requestAnimationFrame(toTop);
    const timer = window.setTimeout(toTop, 120);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [pathname, search, hash]);

  return null;
}
