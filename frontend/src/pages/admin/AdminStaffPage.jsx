import { useCallback, useEffect, useState } from 'react';
import { UserCog, Plus, Search, X, RefreshCw, Copy, CheckCircle2, KeyRound, Lock, LockOpen } from 'lucide-react';
import AdminLayout from '../../layouts/AdminLayout';
import Pagination from '../../components/common/Pagination';
import { useUI } from '../../context/UIContext.jsx';
import { userService } from '../../services/userService';
import { formatDate } from '../../utils/formatters';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import { t } from '../../i18n/index.js';

const PAGE_SIZE = 10;
const EMPTY_FORM = { fullName: '', email: '', phoneNumber: '' };

const STATUS_LABEL = {
  ACTIVE: { text: t('Đang hoạt động'), cls: 'bg-emerald-500/15 text-emerald-600' },
  LOCKED: { text: t('Đã khóa'), cls: 'bg-danger/15 text-danger' },
  PENDING: { text: t('Chờ xác thực'), cls: 'bg-amber-500/15 text-amber-600' },
};

function CreateStaffModal({ onClose, onCreated }) {
  const { showToast } = useUI();
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await userService.createStaff({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber.trim(),
      });
      setResult(res);
      onCreated();
    } catch (err) {
      showToast(err.message || t('Không thể tạo tài khoản nhân viên'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentials = async () => {
    const text = t('Email: {0}\nMật khẩu tạm: {1}', [result.user.email, result.temporaryPassword]);
    try {
      await navigator.clipboard.writeText(text);
      showToast(t('Đã sao chép thông tin đăng nhập'), 'success');
    } catch {
      showToast(t('Không thể sao chép, vui lòng chép thủ công'), 'error');
    }
  };

  const inputCls =
    'w-full h-10 px-3.5 rounded-md bg-page border border-line text-[13px] text-ink focus:outline-none focus:border-accent';

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface rounded-lg border border-line shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <h2 className="text-[15px] font-bold text-ink flex items-center gap-2">
            <UserCog className="w-4.5 h-4.5 text-accent" />
            <span>{result ? t('Đã tạo tài khoản nhân viên') : t('Tạo tài khoản nhân viên')}</span>
          </h2>
          <button type="button" onClick={onClose} className="text-ink-subtle hover:text-ink cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {result ? (
          <div className="p-5 space-y-4">
            <div className="flex items-start gap-2 text-emerald-600 text-[13px] font-semibold">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{t('Tài khoản STAFF cho')} {result.user.fullName} {t('đã được tạo.')}</span>
            </div>
            <div className="rounded-md bg-page border border-line p-3.5 space-y-1.5 text-[13px]">
              <div>
                <span className="text-ink-muted">{t('Email đăng nhập:')} </span>
                <b className="text-ink">{result.user.email}</b>
              </div>
              <div className="flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-accent" />
                <span className="text-ink-muted">{t('Mật khẩu mặc định:')} </span>
                <b className="text-ink font-mono">{result.temporaryPassword}</b>
              </div>
            </div>
            <p className="text-[12px] text-ink-muted">
              {t('Hãy gửi thông tin này cho nhân viên. Ở lần đăng nhập đầu tiên, nhân viên bắt buộc phải đổi mật khẩu. Mật khẩu mặc định sẽ không hiển thị lại sau khi đóng cửa sổ này.')}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={copyCredentials}
                className="px-4 py-2 rounded-md border border-line text-[13px] font-bold text-ink hover:bg-surface-2 flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t('Sao chép')}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover text-white text-[13px] font-bold cursor-pointer"
              >
                {t('Hoàn tất')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div>
              <label className="block text-[12.5px] font-bold text-ink mb-1.5">
                {t('Họ và tên')} <span className="text-danger">*</span>
              </label>
              <input required maxLength={150} value={form.fullName} onChange={setField('fullName')} className={inputCls} placeholder={t('Nguyễn Văn A')} />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-ink mb-1.5">
                Email <span className="text-danger">*</span>
              </label>
              <input required type="email" value={form.email} onChange={setField('email')} className={inputCls} placeholder="nhanvien@deltasport.vn" />
            </div>
            <div>
              <label className="block text-[12.5px] font-bold text-ink mb-1.5">{t('Số điện thoại')}</label>
              <input value={form.phoneNumber} onChange={setField('phoneNumber')} className={inputCls} placeholder={t('0901234567 (không bắt buộc)')} />
            </div>
            <p className="text-[12px] text-ink-muted">
              {t('Tài khoản được tạo với vai trò')} <b>STAFF</b> {t('và mật khẩu mặc định của hệ thống. Nhân viên sẽ phải đổi mật khẩu ở lần đăng nhập đầu tiên.')}
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-md border border-line text-[13px] font-bold text-ink hover:bg-surface-2 cursor-pointer"
              >
                {t('Hủy')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-md bg-accent hover:bg-accent-hover text-white text-[13px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {submitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{submitting ? t('Đang tạo...') : t('Tạo tài khoản')}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function AdminStaffPage() {
  const { showToast, showConfirmModal } = useUI();
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ content: [], totalPages: 1, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword);
      setPage(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [keyword]);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const res = await userService.getStaff({ keyword: debouncedKeyword, page, size: PAGE_SIZE });
      setData(res);
    } catch (err) {
      showToast(err.message || t('Không thể tải danh sách nhân viên'), 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedKeyword, page, showToast]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  /* Khóa / mở khóa tài khoản nhân viên (có hộp thoại xác nhận) */
  const handleToggleLock = (u) => {
    const willLock = u.status !== 'LOCKED';
    showConfirmModal({
      title: willLock ? t('Khóa tài khoản nhân viên') : t('Mở khóa tài khoản nhân viên'),
      message: willLock
        ? t('Khóa tài khoản của "{0}" ({1})? Nhân viên sẽ bị đăng xuất khỏi mọi thiết bị và không thể đăng nhập cho đến khi được mở khóa.', [u.fullName, u.email])
        : t('Mở khóa tài khoản của "{0}" ({1})? Nhân viên sẽ đăng nhập lại được bình thường.', [u.fullName, u.email]),
      confirmText: willLock ? t('Khóa tài khoản') : t('Mở khóa'),
      confirmVariant: willLock ? 'danger' : 'primary',
      onConfirm: async () => {
        setBusyId(u.id);
        try {
          const updated = willLock ? await userService.lockStaff(u.id) : await userService.unlockStaff(u.id);
          setData((prev) => ({
            ...prev,
            content: prev.content.map((row) => (row.id === u.id ? { ...row, ...updated } : row)),
          }));
          showToast(willLock ? t('Đã khóa tài khoản nhân viên') : t('Đã mở khóa tài khoản nhân viên'), 'success');
        } catch (err) {
          showToast(err.message || t('Không thể cập nhật trạng thái tài khoản'), 'error');
          loadStaff();
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  return (
    <AdminLayout searchPlaceholder={t('Tìm nhân viên theo tên, email, SĐT...')} onSearchChange={setKeyword}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-extrabold text-ink flex items-center gap-2">
              <UserCog className="w-5 h-5 text-accent" />
              <span>{t('Tài Khoản Nhân Viên')}</span>
            </h1>
            <p className="text-[12.5px] text-ink-muted mt-0.5">
              {data.totalElements} {t('nhân viên · Tài khoản mới dùng mật khẩu mặc định và phải đổi ở lần đăng nhập đầu')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2.5 rounded-md bg-accent hover:bg-accent-hover text-white text-[13px] font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('Tạo Nhân Viên')}</span>
          </button>
        </div>

        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t('Tìm theo tên, email, số điện thoại...')}
            className="w-full h-10 pl-9 pr-3 rounded-md bg-surface border border-line text-[13px] text-ink focus:outline-none focus:border-accent"
          />
        </div>

        <div className="bg-surface rounded-lg border border-line overflow-hidden">
          <ResponsiveTable className="w-full text-left text-[13px]">
            <thead className="bg-surface-2 text-ink-muted text-[12px] uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3 font-bold">{t('Họ tên')}</th>
                <th className="px-4 py-3 font-bold">Email</th>
                <th className="px-4 py-3 font-bold">{t('SĐT')}</th>
                <th className="px-4 py-3 font-bold">{t('Trạng thái')}</th>
                <th className="px-4 py-3 font-bold">{t('Ngày tạo')}</th>
                <th className="px-4 py-3 font-bold text-right">{t('Thao tác')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-ink-muted">
                    <div className="inline-flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full border-2 border-accent border-t-transparent animate-spin" />
                      <span>{t('Đang tải danh sách nhân viên...')}</span>
                    </div>
                  </td>
                </tr>
              ) : data.content.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-muted">
                    {t('Chưa có nhân viên nào. Nhấn "Tạo Nhân Viên" để thêm tài khoản mới.')}
                  </td>
                </tr>
              ) : (
                data.content.map((u) => {
                  const st = STATUS_LABEL[u.status] || { text: u.status, cls: 'bg-surface-2 text-ink-muted' };
                  return (
                    <tr key={u.id} className="hover:bg-surface-2/50">
                      <td className="px-4 py-3 font-semibold text-ink">{u.fullName}</td>
                      <td className="px-4 py-3 text-ink-muted">{u.email}</td>
                      <td className="px-4 py-3 text-ink-muted">{u.phoneNumber || '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${st.cls}`}>{st.text}</span>
                          {u.mustChangePassword && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-600">
                              {t('Chờ đổi mật khẩu')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{u.createdAt ? formatDate(u.createdAt) : '—'}</td>
                      <td className="px-4 py-3 text-right">
                        {u.status === 'LOCKED' ? (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleToggleLock(u)}
                            className="px-3 py-1.5 rounded-md border border-line text-[12px] font-bold text-emerald-600 hover:bg-emerald-500/10 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <LockOpen className="w-3.5 h-3.5" />
                            <span>{t('Mở khóa')}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === u.id || u.status !== 'ACTIVE'}
                            onClick={() => handleToggleLock(u)}
                            className="px-3 py-1.5 rounded-md border border-line text-[12px] font-bold text-danger hover:bg-danger/10 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>{t('Khóa')}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </ResponsiveTable>
        </div>

        {data.totalPages > 1 && (
          <Pagination page={page} totalPages={data.totalPages} onPageChange={setPage} />
        )}
      </div>

      {showCreate && (
        <CreateStaffModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setPage(0);
            loadStaff();
          }}
        />
      )}
    </AdminLayout>
  );
}
