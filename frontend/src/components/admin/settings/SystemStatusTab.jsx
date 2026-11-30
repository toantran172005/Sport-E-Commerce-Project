import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw, CheckCircle2, AlertTriangle, XCircle, CircleHelp } from 'lucide-react';
import { Card } from './ui.jsx';
import settingsService from '../../../services/settingsService.js';
import { t } from '../../../i18n/index.js';

const BADGES = {
  OK: { label: t('Đang hoạt động'), cls: 'text-emerald-600 bg-emerald-500/10', Icon: CheckCircle2 },
  CONFIGURED: { label: t('Đã cấu hình'), cls: 'text-emerald-600 bg-emerald-500/10', Icon: CheckCircle2 },
  WARN: { label: t('Cần lưu ý'), cls: 'text-amber-600 bg-amber-500/10', Icon: AlertTriangle },
  MISSING: { label: t('Chưa cấu hình'), cls: 'text-amber-600 bg-amber-500/10', Icon: CircleHelp },
  ERROR: { label: t('Lỗi'), cls: 'text-danger bg-danger/10', Icon: XCircle },
};

export default function SystemStatusTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await settingsService.getSystemStatus();
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.message || t('Không tải được trạng thái hệ thống'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Card
      icon={Activity}
      title={t('Trạng thái kết nối')}
      description={t('Cơ sở dữ liệu và Redis được kiểm tra thật. Các dịch vụ bên ngoài chỉ kiểm tra đã cấu hình khóa chưa (không gọi ra ngoài, không hiện khóa bí mật).')}
      footer={
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="px-3 py-2 rounded-md border border-line text-[12.5px] font-bold text-ink-muted hover:text-accent hover:border-accent transition flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('Kiểm tra lại')}
        </button>
      }
    >
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <ul className="divide-y divide-line">
        {items.map((it) => {
          const badge = BADGES[it.status] || BADGES.WARN;
          const Icon = badge.Icon;
          return (
            <li key={it.key} className="py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-ink">{it.label}</p>
                <p className="text-[12px] text-ink-muted">{it.detail}</p>
              </div>
              <span className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-bold ${badge.cls}`}>
                <Icon className="w-3.5 h-3.5" />
                {badge.label}
              </span>
            </li>
          );
        })}
        {!loading && !error && items.length === 0 && (
          <li className="py-3 text-[13px] text-ink-muted">{t('Không có dữ liệu.')}</li>
        )}
      </ul>
    </Card>
  );
}
