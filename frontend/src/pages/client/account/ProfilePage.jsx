import { useState, useEffect } from 'react';
import { useAuth, useUI } from '@/context';
import { userService } from '../../../services/userService';
import AvatarUploader from '../../../components/account/AvatarUploader.jsx';
import ChangeContactModal from '../../../components/account/ChangeContactModal.jsx';
import { t } from '../../../i18n/index.js';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useUI();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [gender, setGender] = useState(user?.gender || 'MALE');
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth || '');
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState(null); // 'email' | 'phone' | null

  useEffect(() => {
    let cancelled = false;
    userService
      .getProfile()
      .then((profile) => {
        if (cancelled || !profile) return;
        setUser(profile);
        setFullName(profile.fullName || '');
        setGender(profile.gender || 'MALE');
        setDateOfBirth(profile.dateOfBirth || '');
      })
      .catch((err) => {
        if (!cancelled) showToast(err.message || t('Không tải được hồ sơ cá nhân'), 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [setUser, showToast]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast(t('Họ và tên không được để trống'), 'error');
      return;
    }

    setSaving(true);
    try {
      const updated = await userService.updateProfile({
        fullName: fullName.trim(),
        gender,
        dateOfBirth: dateOfBirth || undefined,
      });
      setUser(updated);
      showToast(t('Đã lưu thông tin hồ sơ cá nhân thành công!'), 'success');
    } catch (err) {
      showToast(err.message || t('Không thể lưu hồ sơ, vui lòng thử lại'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-surface rounded-lg border border-line p-6 space-y-6 shadow-2xs">
      <div className="border-b border-line pb-4">
        <h2 className="text-[17px] font-bold text-ink">{t('Hồ Sơ Của Tôi')}</h2>
        <p className="text-[12.5px] text-ink-muted">
          {t('Quản lý thông tin hồ sơ để bảo mật và tối ưu trải nghiệm mua sắm')}
        </p>
      </div>

      <div className="max-w-xl">
        <AvatarUploader />
      </div>

      <form onSubmit={handleSaveProfile} className="space-y-4 max-w-xl">
        <div>
          <label className="block text-[12.5px] font-bold text-ink mb-1.5">
            {t('Họ và tên')}
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full h-10 px-3.5 rounded-md bg-page border border-line text-[13px] text-ink focus:outline-none focus:border-accent"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12.5px] font-bold text-ink mb-1.5">
              Email
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                value={user?.email || ''}
                readOnly
                disabled
                className="flex-1 min-w-0 h-10 px-3.5 rounded-md bg-surface-2 border border-line text-[13px] text-ink-muted cursor-not-allowed"
              />
              <button
                type="button"
                onClick={() => setChanging('email')}
                className="px-3.5 h-10 rounded-md border border-line bg-surface hover:bg-surface-2 text-[12.5px] font-bold text-accent cursor-pointer shrink-0"
              >
                {t('Đổi')}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[12.5px] font-bold text-ink mb-1.5">
              {t('Số điện thoại')}
            </label>
            <div className="flex gap-2">
              <input
                type="tel"
                value={user?.phoneNumber || ''}
                readOnly
                disabled
                className="flex-1 min-w-0 h-10 px-3.5 rounded-md bg-surface-2 border border-line text-[13px] text-ink-muted cursor-not-allowed"
              />
              <button
                type="button"
                onClick={() => setChanging('phone')}
                className="px-3.5 h-10 rounded-md border border-line bg-surface hover:bg-surface-2 text-[12.5px] font-bold text-accent cursor-pointer shrink-0"
              >
                {t('Đổi')}
              </button>
            </div>
          </div>
        </div>
        <p className="text-[11.5px] text-ink-subtle -mt-2">
          {t('Khi đổi email hoặc số điện thoại, bạn cần nhập mã xác thực (OTP) gửi về email để xác nhận.')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12.5px] font-bold text-ink mb-1.5">
              {t('Giới tính')}
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full h-10 px-3.5 rounded-md bg-page border border-line text-[13px] text-ink focus:outline-none focus:border-accent"
            >
              <option value="MALE">{t('Nam (Male)')}</option>
              <option value="FEMALE">{t('Nữ (Female)')}</option>
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-bold text-ink mb-1.5">
              {t('Ngày sinh')}
            </label>
            <input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="w-full h-10 px-3.5 rounded-md bg-page border border-line text-[13px] text-ink focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-md bg-accent hover:bg-accent-hover text-white text-[13px] font-bold shadow-xs transition disabled:opacity-60"
          >
            {saving ? t('Đang lưu...') : t('Lưu Thay Đổi')}
          </button>
        </div>
      </form>

      {changing && (
        <ChangeContactModal
          type={changing}
          currentEmail={user?.email}
          onClose={() => setChanging(null)}
          onDone={(updated, message) => {
            setUser(updated);
            setChanging(null);
            showToast(message, 'success');
          }}
        />
      )}
    </div>
  );
}
