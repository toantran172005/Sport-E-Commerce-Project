import { Link, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { INFO_PAGES } from './infoContent.js';
import NotFoundPage from '../common/NotFoundPage.jsx';
import { t } from '../../i18n/index.js';

/** Trang thông tin tĩnh dùng chung cho các liên kết ở chân trang; nội dung lấy từ infoContent.js theo `slug`. */
export default function InfoPage({ slug: slugProp }) {
  const params = useParams();
  const page = INFO_PAGES[slugProp || params.slug];
  if (!page) return <NotFoundPage />;

  return (
    <div className="max-w-3xl w-full mx-auto px-4 md:px-6 py-8 space-y-6 text-ink">
      <nav className="flex items-center gap-1.5 text-[12px] text-ink-muted">
        <Link to="/" className="hover:text-accent">{t('Trang chủ')}</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-ink font-semibold">{page.title}</span>
      </nav>

      <header className="space-y-2">
        <h1 className="text-2xl font-extrabold text-ink">{page.title}</h1>
        <p className="text-[14px] text-ink-muted leading-relaxed">{page.intro}</p>
      </header>

      <div className="space-y-5">
        {page.sections.map((section) => (
          <section key={section.heading} className="bg-surface border border-line rounded-lg p-5 space-y-3 shadow-xs">
            <h2 className="text-[15px] font-bold text-ink">{section.heading}</h2>
            {section.paragraphs?.map((text) => (
              <p key={text} className="text-[13.5px] text-ink-muted leading-relaxed">{text}</p>
            ))}
            {section.bullets && (
              <ul className="list-disc pl-5 space-y-1.5 text-[13.5px] text-ink-muted leading-relaxed">
                {section.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
            {section.links?.map((l) => (
              <Link key={l.to} to={l.to} className="inline-block text-[13px] font-bold text-accent hover:underline">
                {l.label} →
              </Link>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
