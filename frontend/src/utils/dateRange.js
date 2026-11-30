/** Tiện ích ngày/tháng cho bộ lọc thống kê (tính theo giờ máy người dùng). */

const pad = (n) => String(n).padStart(2, '0');

export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toMonthValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

export function addDays(d, n) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function addMonths(d, n) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

/** 'yyyy-MM' -> ngày cuối tháng 'yyyy-MM-dd' */
export function lastDayOfMonth(monthValue) {
  const [y, m] = monthValue.split('-').map(Number);
  return toISODate(new Date(y, m, 0));
}

/** Khoảng thời gian dùng chung cho các biểu đồ cơ cấu: trả về { from, to } (null = không giới hạn). */
export function presetRange(key) {
  const today = new Date();
  switch (key) {
    case '7D':
      return { from: toISODate(addDays(today, -6)), to: toISODate(today) };
    case '30D':
      return { from: toISODate(addDays(today, -29)), to: toISODate(today) };
    case 'MONTH':
      return { from: toISODate(new Date(today.getFullYear(), today.getMonth(), 1)), to: toISODate(today) };
    case 'YEAR':
      return { from: `${today.getFullYear()}-01-01`, to: toISODate(today) };
    default:
      return { from: undefined, to: undefined };
  }
}
