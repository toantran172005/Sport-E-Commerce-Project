/**
 * Cờ "đang chủ động đăng xuất".
 * Khi người dùng bấm Đăng xuất ngay trên trang cần đăng nhập (đơn hàng, tài khoản, trang quản trị...), user
 * trở thành null trước khi trình duyệt kịp chuyển sang /login. Các cổng bảo vệ trang (CustomerRoute, RoleRoute)
 * dựa vào cờ này để chuyển thẳng sang /login thay vì hỏi "Yêu cầu đăng nhập" như với khách vãng lai.
 * Cờ tự xóa khi vào trang đăng nhập (hoặc sau vài giây phòng khi không tới được trang đó).
 */
let loggingOut = false;
let timer = null;

export function markLoggingOut() {
  loggingOut = true;
  clearTimeout(timer);
  timer = setTimeout(() => {
    loggingOut = false;
  }, 5000);
}

export function clearLoggingOut() {
  loggingOut = false;
  clearTimeout(timer);
}

export function isLoggingOut() {
  return loggingOut;
}
