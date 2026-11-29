import { useState } from 'react';
import { Wrench, Megaphone } from 'lucide-react';
import { useUI } from '@/context';
import { Card, Field, SaveButton, Switch, inputClass } from './ui.jsx';
import useSaveSettings from './useSaveSettings.js';

const BANNER_TYPES = [
  { id: 'INFO', label: 'Thông tin (xanh)', preview: 'bg-accent text-white' },
  { id: 'SUCCESS', label: 'Tin vui (xanh lá)', preview: 'bg-emerald-600 text-white' },
  { id: 'WARNING', label: 'Lưu ý (cam)', preview: 'bg-amber-500 text-white' },
];

export default function MaintenanceTab({ settings, onSaved }) {
  const { showConfirmModal } = useUI();
  const { save, saving } = useSaveSettings(onSaved);

  const [maintenanceMessage, setMaintenanceMessage] = useState(settings.maintenanceMessage || '');
  const [bannerEnabled, setBannerEnabled] = useState(Boolean(settings.bannerEnabled));
  const [bannerText, setBannerText] = useState(settings.bannerText || '');
  const [bannerType, setBannerType] = useState(settings.bannerType || 'INFO');

  const maintenanceOn = Boolean(settings.maintenanceEnabled);

  // Bật/tắt bảo trì có hiệu lực ngay nên lưu luôn khi bấm công tắc (có hỏi lại khi bật)
  const toggleMaintenance = (next) => {
    const apply = () =>
      save(
        { maintenanceEnabled: next, maintenanceMessage },
        next ? 'Đã bật chế độ bảo trì' : 'Đã tắt chế độ bảo trì',
      );
    if (!next) {
      apply();
      return;
    }
    showConfirmModal({
      title: 'Bật chế độ bảo trì',
      message:
        'Khách hàng sẽ không vào được cửa hàng cho đến khi bạn tắt bảo trì. Quản trị viên và nhân viên vẫn dùng bình thường. Tiếp tục?',
      confirmText: 'Bật bảo trì',
      confirmVariant: 'danger',
      onConfirm: apply,
    });
  };

  const style = BANNER_TYPES.find((t) => t.id === bannerType) || BANNER_TYPES[0];

  return (
    <div className="space-y-6">
      <Card
        icon={Wrench}
        title="Chế độ bảo trì"
        description="Khi bật, khách chỉ thấy trang bảo trì. Quản trị viên và nhân viên vẫn vào được. Thanh toán VNPay đang xử lý vẫn được ghi nhận."
        footer={
          <SaveButton
            saving={saving}
            onClick={() => save({ maintenanceMessage }, 'Đã lưu nội dung bảo trì')}
          >
            Lưu nội dung
          </SaveButton>
        }
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[13px] font-bold text-ink">
              {maintenanceOn ? 'Đang BẬT bảo trì' : 'Đang tắt bảo trì'}
            </p>
            <p className="text-[12px] text-ink-muted">Bấm công tắc để áp dụng ngay.</p>
          </div>
          <Switch checked={maintenanceOn} onChange={toggleMaintenance} disabled={saving} label="Chế độ bảo trì" />
        </div>
        <Field label="Nội dung hiển thị cho khách" hint="Tối đa 300 ký tự.">
          <textarea
            rows={3}
            maxLength={300}
            className={`${inputClass} h-auto py-2 resize-y`}
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
          />
        </Field>
      </Card>

      <Card
        icon={Megaphone}
        title="Thông báo trên đầu trang"
        description="Dải thông báo hiện trên mọi trang (khuyến mãi, lịch nghỉ lễ, thay đổi giao hàng...). Khách có thể bấm X để ẩn trong phiên đang xem."
        footer={
          <SaveButton
            saving={saving}
            onClick={() => save({ bannerEnabled, bannerText, bannerType }, 'Đã lưu thông báo')}
          />
        }
      >
        <div className="flex items-center justify-between gap-4">
          <p className="text-[13px] font-bold text-ink">Hiển thị thông báo</p>
          <Switch checked={bannerEnabled} onChange={setBannerEnabled} label="Hiển thị thông báo" />
        </div>
        <Field label="Nội dung (tối đa 200 ký tự)">
          <input
            className={inputClass}
            maxLength={200}
            value={bannerText}
            placeholder="Ví dụ: Miễn phí ship toàn quốc cho đơn từ 500.000đ đến hết 30/11"
            onChange={(e) => setBannerText(e.target.value)}
          />
        </Field>
        <Field label="Kiểu hiển thị">
          <select className={inputClass} value={bannerType} onChange={(e) => setBannerType(e.target.value)}>
            {BANNER_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
        <div>
          <p className="text-[11.5px] text-ink-muted mb-1">Xem trước:</p>
          <div className={`${style.preview} rounded-md text-[12.5px] font-bold px-4 py-2 text-center`}>
            {bannerText.trim() || 'Nội dung thông báo sẽ hiện ở đây'}
          </div>
        </div>
      </Card>
    </div>
  );
}
