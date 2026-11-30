import { Save } from 'lucide-react';
import { t } from '../../../i18n/index.js';

export const inputClass =
  'w-full h-10 px-3 rounded-md border border-line bg-page text-[13px] text-ink focus:border-accent focus:outline-none disabled:opacity-60';

export function Card({ icon, title, description, children, footer }) {
  const Icon = icon;
  return (
    <div className="bg-surface rounded-lg border border-line shadow-xs">
      <div className="px-6 pt-5 pb-3 border-b border-line">
        <h2 className="text-[16px] font-bold text-ink flex items-center gap-2">
          {Icon && <Icon className="w-5 h-5 text-accent" />}
          <span>{title}</span>
        </h2>
        {description && <p className="text-[12px] text-ink-muted mt-0.5">{description}</p>}
      </div>
      <div className="p-6 space-y-4">{children}</div>
      {footer && <div className="px-6 py-3 border-t border-line flex justify-end">{footer}</div>}
    </div>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return (
    <div className={className}>
      <label className="block text-[12px] font-bold text-ink mb-1">{label}</label>
      {children}
      {hint && <p className="text-[11.5px] text-ink-muted mt-1">{hint}</p>}
    </div>
  );
}

/** Công tắc bật/tắt gọn. */
export function Switch({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        checked ? 'bg-accent' : 'bg-line'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export function SaveButton({ saving, disabled, onClick, children = t('Lưu thay đổi') }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={saving || disabled}
      className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-[12.5px] font-bold shadow-xs flex items-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <Save className="w-4 h-4" />
      <span>{saving ? t('Đang lưu...') : children}</span>
    </button>
  );
}
