import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { authService } from '../services/authService.js';
import { markLoggingOut } from '../utils/logoutFlag.js';
import { t } from '../i18n/index.js';

/**
 * Đăng xuất dùng chung cho mọi nơi (menu khách, menu admin, menu điện thoại, đổi mật khẩu bắt buộc).
 * Thu hồi phiên, xóa user, báo thành công và chuyển sang /login (không kèm redirect, không hiện hộp
 * thoại "Yêu cầu đăng nhập" dù đang đứng ở trang cần đăng nhập).
 */
export function useLogout() {
  const { setUser } = useAuth();
  const { showToast } = useUI();
  const navigate = useNavigate();

  return useCallback(
    ({ silent = false } = {}) => {
      markLoggingOut();
      authService.logout().catch(() => {});
      setUser(null);
      if (!silent) showToast(t('Đã đăng xuất thành công'), 'success');
      navigate('/login', { replace: true });
    },
    [setUser, showToast, navigate]
  );
}

export default useLogout;
