import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { Card, inputClass } from './ui.jsx';
import { Pagination } from '../../common';
import settingsService from '../../../services/settingsService.js';
import { formatDateTime } from '../../../utils/formatters.js';
import ResponsiveTable from '../../common/ResponsiveTable.jsx';
import { t } from '../../../i18n/index.js';

const PAGE_SIZE = 15;

export default function AuditLogTab() {
  const [keyword, setKeyword] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState({ content: [], totalPages: 1, totalElements: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    setError('');
    try {
      const res = await settingsService.getAuditLogs({ keyword: query, page, size: PAGE_SIZE });
      if (mine !== seq.current) return;
      setData({
        content: res?.content || [],
        totalPages: Math.max(1, res?.totalPages || 1),
        totalElements: res?.totalElements || 0,
      });
    } catch (err) {
      if (mine === seq.current) setError(err?.message || t('Không tải được nhật ký thao tác'));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [query, page]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = (e) => {
    e.preventDefault();
    setPage(0);
    setQuery(keyword);
  };

  return (
    <Card
      icon={ScrollText}
      title={t('Nhật ký thao tác quản trị')}
      description={t('Ghi lại ai đã thêm, sửa, xóa dữ liệu hoặc đổi cài đặt (không lưu nội dung đã nhập, nên không lộ mật khẩu hay dữ liệu cá nhân).')}
    >
      <form onSubmit={submit} className="relative max-w-md">
        <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          className={`${inputClass} pl-9`}
          placeholder={t('Tìm theo email, thao tác hoặc đường dẫn...')}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
      </form>

      {error && <p className="text-[13px] text-danger">{error}</p>}

      <div className="overflow-x-auto">
        <ResponsiveTable className="w-full text-[12.5px]">
          <thead>
            <tr className="text-left text-ink-muted border-b border-line">
              <th className="py-2 pr-3 font-bold">{t('Thời gian')}</th>
              <th className="py-2 pr-3 font-bold">{t('Người thực hiện')}</th>
              <th className="py-2 pr-3 font-bold">{t('Thao tác')}</th>
              <th className="py-2 pr-3 font-bold">IP</th>
            </tr>
          </thead>
          <tbody className={loading ? 'opacity-60' : ''}>
            {data.content.map((row) => (
              <tr key={row.id} className="border-b border-line-subtle align-top">
                <td className="py-2 pr-3 whitespace-nowrap text-ink-muted">{formatDateTime(row.createdAt) || '—'}</td>
                <td className="py-2 pr-3">
                  <p className="font-bold text-ink">{row.actorEmail || '—'}</p>
                  <p className="text-[11px] text-ink-muted">{row.actorRole === 'ADMIN' ? t('Quản trị viên') : t('Nhân viên')}</p>
                </td>
                <td className="py-2 pr-3">
                  <p className="text-ink">{row.action}</p>
                  <p className="text-[11px] text-ink-subtle font-mono break-all">
                    {row.method} {row.path}
                  </p>
                </td>
                <td className="py-2 pr-3 whitespace-nowrap font-mono text-ink-muted">{row.ipAddress || '—'}</td>
              </tr>
            ))}
            {!loading && !error && data.content.length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-ink-muted">
                  {t('Chưa có thao tác nào được ghi lại.')}
                </td>
              </tr>
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-[12px] text-ink-muted">{t('Tổng')} {data.totalElements} {t('thao tác')}</p>
        <Pagination page={page} totalPages={data.totalPages} onPageChange={setPage} />
      </div>
    </Card>
  );
}
