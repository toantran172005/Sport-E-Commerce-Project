import { useEffect, useRef } from 'react';

/**
 * <table> tự chuyển thành danh sách thẻ trên điện thoại (xem lớp .rtable trong index.css).
 * Dùng thay <table> với cùng cú pháp; nhãn mỗi ô được lấy từ tiêu đề cột (thead th).
 */
export default function ResponsiveTable({ className = '', children, ...rest }) {
  const ref = useRef(null);

  // Chạy sau mỗi lần render để ô của dòng mới cũng có nhãn
  useEffect(() => {
    const table = ref.current;
    if (!table) return;
    const heads = Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent.trim());
    table.querySelectorAll('tbody > tr').forEach((tr) => {
      let col = 0;
      Array.from(tr.children).forEach((cell) => {
        const span = cell.colSpan || 1;
        cell.setAttribute('data-label', span === 1 ? heads[col] || '' : '');
        col += span;
      });
    });
  });

  return (
    <table ref={ref} className={`rtable ${className}`} {...rest}>
      {children}
    </table>
  );
}
