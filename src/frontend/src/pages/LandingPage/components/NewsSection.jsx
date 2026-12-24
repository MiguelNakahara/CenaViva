import { useEffect, useState } from 'react';
import { getCulturalNews } from '../services/landingService';
import { toSafeUrl } from '../../../utils/safeUrl';
import './NewsSection.css';

function formatPublishedDate(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  // O backend já envia no formato dd/mm/yyyy
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return text;

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return text;
  return parsed.toLocaleDateString('pt-BR');
}

export default function NewsSection() {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadNews() {
      setLoading(true);
      const items = await getCulturalNews(controller.signal);
      if (!controller.signal.aborted) {
        setNews(items);
        setLoading(false);
      }
    }

    loadNews();

    return () => {
      controller.abort();
    };
  }, []);

  if (!loading && !news.length) return null;

  return (
    <section className="landing-section bg-white">
      <div className="landing-container">
        <div className="section-header">
          <h2>Notícias Culturais</h2>
          <p>Mantenha-se informado sobre editais, acontecimentos e novidades do circuito.</p>
        </div>

        <div className="news-grid">
          {loading
            ? [0, 1, 2].map((index) => (
                <div key={index} className="news-card news-card--skeleton" aria-hidden="true">
                  <div className="news-skeleton-line news-skeleton-line--short" />
                  <div className="news-skeleton-line" />
                  <div className="news-skeleton-line news-skeleton-line--medium" />
                  <div className="news-skeleton-line news-skeleton-line--short news-skeleton-line--bottom" />
                </div>
              ))
            : news.map((item) => {
                const formattedDate = formatPublishedDate(item.data);
                const meta = [formattedDate, item.fonte].filter(Boolean).join(' • ');
                const safeHref = toSafeUrl(item.link);
                if (!safeHref) return null;

                return (
                  <a
                    key={item.id}
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="news-card fade-in-up"
                  >
                    {meta && <span className="news-meta">{meta}</span>}
                    <h3>{item.titulo}</h3>
                    <span className="news-readmore">Ler notícia completa &rarr;</span>
                  </a>
                );
              })}
        </div>
      </div>
    </section>
  );
}