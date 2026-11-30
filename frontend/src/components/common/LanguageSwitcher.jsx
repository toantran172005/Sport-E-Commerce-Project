import { isEnglish, toggleLang } from '../../i18n/index.js';

/** Cờ Việt Nam (SVG - Windows không hiển thị được emoji cờ) */
export function FlagVN({ className = 'w-5 h-[14px]' }) {
  return (
    <svg viewBox="0 0 30 20" className={`${className} rounded-[2px] shrink-0 shadow-2xs`} aria-hidden="true">
      <rect width="30" height="20" fill="#da251d" />
      <polygon
        fill="#ffff00"
        points="15,4 16.76,8.92 21.99,9.06 17.85,12.26 19.35,17.28 15,14.3 10.65,17.28 12.15,12.26 8.01,9.06 13.24,8.92"
      />
    </svg>
  );
}

/** Cờ Anh (Union Jack) */
export function FlagGB({ className = 'w-5 h-[14px]' }) {
  return (
    <svg viewBox="0 0 60 30" className={`${className} rounded-[2px] shrink-0 shadow-2xs`} aria-hidden="true">
      <clipPath id="gb-clip">
        <rect width="60" height="30" />
      </clipPath>
      <g clipPath="url(#gb-clip)">
        <rect width="60" height="30" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#c8102e" strokeWidth="2.4" />
        <path d="M30,0 V30 M0,15 H60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 V30 M0,15 H60" stroke="#c8102e" strokeWidth="6" />
      </g>
    </svg>
  );
}

/**
 * Nút đổi ngôn ngữ Việt / Anh (một nút bấm để chuyển).
 * Hiện cờ + tên ngôn ngữ đang dùng, bên phải là cờ + mã của ngôn ngữ sẽ chuyển sang.
 * `className` là class của nút để khớp với kiểu từng menu.
 */
export default function LanguageSwitcher({ className = '', onToggle }) {
  const handle = () => {
    if (onToggle) onToggle();
    toggleLang();
  };

  return (
    <button
      type="button"
      onClick={handle}
      className={className}
      aria-label={isEnglish ? 'Switch language to Vietnamese' : 'Chuyển ngôn ngữ sang tiếng Anh'}
      title={isEnglish ? 'Tiếng Việt' : 'English'}
    >
      <span className="flex items-center gap-2.5">
        {isEnglish ? <FlagGB /> : <FlagVN />}
        <span>{isEnglish ? 'English' : 'Tiếng Việt'}</span>
      </span>
      <span className="flex items-center gap-1.5 text-[11px] font-bold text-ink-subtle">
        {isEnglish ? <FlagVN className="w-4 h-[11px]" /> : <FlagGB className="w-4 h-[11px]" />}
        {isEnglish ? 'VI' : 'EN'}
      </span>
    </button>
  );
}
