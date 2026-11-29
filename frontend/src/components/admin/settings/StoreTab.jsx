import { useState } from 'react';
import { Store, ShoppingBag } from 'lucide-react';
import { Card, Field, SaveButton, inputClass } from './ui.jsx';
import useSaveSettings from './useSaveSettings.js';
import { formatCurrency } from '../../../utils/formatters.js';

export default function StoreTab({ settings, onSaved }) {
  const { save, saving } = useSaveSettings(onSaved);
  const [storeName, setStoreName] = useState(settings.storeName || '');
  const [hotline, setHotline] = useState(settings.hotline || '');
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail || '');
  const [freeShip, setFreeShip] = useState(String(settings.freeShipThreshold ?? 0));
  const [lowStock, setLowStock] = useState(String(settings.lowStockThreshold ?? 10));

  const freeShipNum = Number(freeShip);

  return (
    <div className="space-y-6">
      <Card
        icon={Store}
        title="Thông tin cửa hàng"
        description="Tên, hotline và email CSKH hiển thị ở chân trang (Footer) của cửa hàng"
        footer={
          <SaveButton
            saving={saving}
            onClick={() => save({ storeName, hotline, supportEmail }, 'Đã lưu thông tin cửa hàng')}
          />
        }
      >
        <Field label="Tên thương hiệu cửa hàng">
          <input className={inputClass} value={storeName} maxLength={150} onChange={(e) => setStoreName(e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Hotline hỗ trợ">
            <input className={inputClass} value={hotline} maxLength={20} onChange={(e) => setHotline(e.target.value)} />
          </Field>
          <Field label="Email nhận liên hệ">
            <input
              type="email"
              className={inputClass}
              value={supportEmail}
              maxLength={150}
              onChange={(e) => setSupportEmail(e.target.value)}
            />
          </Field>
        </div>
      </Card>

      <Card
        icon={ShoppingBag}
        title="Bán hàng & kho"
        description="Áp dụng ngay cho giỏ hàng, thanh toán, trang quản lý sản phẩm và trang Tổng quan"
        footer={
          <SaveButton
            saving={saving}
            onClick={() =>
              save(
                { freeShipThreshold: freeShipNum, lowStockThreshold: Number(lowStock) },
                'Đã lưu cài đặt bán hàng',
              )
            }
          />
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field
            label="Miễn phí ship khi tiền hàng từ (₫)"
            hint={
              freeShipNum > 0
                ? `Đơn từ ${formatCurrency(freeShipNum)} (chưa gồm phí ship) được miễn phí ship. Nhập 0 để tắt.`
                : 'Đang tắt: khách luôn trả phí ship (trừ khi dùng mã miễn phí ship).'
            }
          >
            <input
              type="number"
              min="0"
              step="10000"
              className={inputClass}
              value={freeShip}
              onChange={(e) => setFreeShip(e.target.value)}
            />
          </Field>
          <Field
            label="Cảnh báo sắp hết hàng khi tồn kho dưới"
            hint="Phân loại có tồn kho dưới số này được tính là sắp hết hàng ở Tổng quan và bộ lọc sản phẩm."
          >
            <input
              type="number"
              min="1"
              max="1000"
              className={inputClass}
              value={lowStock}
              onChange={(e) => setLowStock(e.target.value)}
            />
          </Field>
        </div>
      </Card>
    </div>
  );
}
