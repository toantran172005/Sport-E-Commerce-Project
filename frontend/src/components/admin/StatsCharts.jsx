import { formatCurrency, formatCompactMoney } from '../../utils/formatters.js';
import { t } from '../../i18n/index.js';

/** Giá trị trục Y "đẹp" (1, 2, 5 × 10^n) lớn hơn hoặc bằng max */
function niceMax(max) {
  if (max <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(max)));
  const f = max / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * exp;
}

function labelFor(period, granularity) {
  if (granularity === 'YEAR') return period;
  if (granularity === 'MONTH') {
    const [y, m] = period.split('-');
    return `${m}/${y}`;
  }
  const [, m, d] = period.split('-');
  return `${d}/${m}`;
}

/** Biểu đồ cột doanh thu (SVG thuần). points: [{ period, revenue, orders }] */
export function RevenueBarChart({ points, granularity }) {
  const W = 760;
  const H = 220;
  const left = 56;
  const right = 12;
  const top = 18;
  const bottom = 34;
  const innerW = W - left - right;
  const innerH = H - top - bottom;

  const max = niceMax(Math.max(0, ...points.map((p) => p.revenue)));
  const slot = points.length ? innerW / points.length : innerW;
  const barW = Math.max(3, Math.min(40, slot * 0.62));
  const labelEvery = Math.max(1, Math.ceil(points.length / 12));
  const showValues = points.length <= 12;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-full" role="img" aria-label={t('Biểu đồ doanh thu')}>
      {ticks.map((t) => {
        const y = top + innerH * (1 - t);
        return (
          <g key={t}>
            <line x1={left} y1={y} x2={W - right} y2={y} stroke="currentColor" className="text-line" strokeWidth="1" opacity={t === 0 ? 1 : 0.5} />
            <text x={left - 6} y={y + 3} fontSize="10" textAnchor="end" className="fill-ink-subtle">
              {formatCompactMoney(max * t)}
            </text>
          </g>
        );
      })}

      {points.map((p, i) => {
        const h = max > 0 ? (p.revenue / max) * innerH : 0;
        const x = left + slot * i + (slot - barW) / 2;
        const y = top + innerH - h;
        return (
          <g key={p.period} className="group">
            <title>{t('{0}: {1} ({2} đơn)', [labelFor(p.period, granularity), formatCurrency(p.revenue), p.orders])}</title>
            <rect x={x} y={y} width={barW} height={Math.max(h, p.revenue > 0 ? 1.5 : 0)} rx="3" fill="currentColor" className="text-accent hover:opacity-80 transition" />
            {showValues && p.revenue > 0 && (
              <text x={x + barW / 2} y={y - 5} fontSize="10" fontWeight="bold" textAnchor="middle" className="fill-accent">
                {formatCompactMoney(p.revenue)}
              </text>
            )}
            {i % labelEvery === 0 && (
              <text x={x + barW / 2} y={H - 12} fontSize="10.5" textAnchor="middle" className="fill-ink-subtle">
                {labelFor(p.period, granularity)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Biểu đồ vòng (donut) thuần SVG. slices: [{ key, label, value, color }] — color là mã màu CSS. */
export function DonutChart({ slices, centerLabel }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <svg viewBox="0 0 120 120" className="w-32 h-32 shrink-0" role="img" aria-label={t('Biểu đồ trạng thái đơn hàng')}>
      <circle cx="60" cy="60" r={R} fill="none" stroke="currentColor" className="text-surface-2" strokeWidth="16" />
      {total > 0 &&
        slices
          .filter((s) => s.value > 0)
          .map((s) => {
            const len = (s.value / total) * C;
            const el = (
              <circle
                key={s.key}
                cx="60"
                cy="60"
                r={R}
                fill="none"
                stroke={s.color}
                strokeWidth="16"
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 60 60)"
              >
                <title>{`${s.label}: ${s.value}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
      <text x="60" y="58" textAnchor="middle" fontSize="18" fontWeight="800" className="fill-ink">{total}</text>
      <text x="60" y="73" textAnchor="middle" fontSize="8.5" className="fill-ink-subtle">{centerLabel}</text>
    </svg>
  );
}
