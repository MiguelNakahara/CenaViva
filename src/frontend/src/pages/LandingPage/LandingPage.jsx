import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { FaStar } from 'react-icons/fa';
import './LandingPage.css';
import { useLocation, useNavigate } from 'react-router-dom';
import EventsFilter from './components/EventsFilter';
import EventCard from './components/EventCard';
import EventCardSkeleton from './components/EventCardSkeleton';
import TodayEvents from './components/TodayEvents';
import Carousel from '../../components/Carousel';
import { EmptyCatalog, ErrorCatalog } from './components/CatalogStates';
import { useEventsCatalog } from './hooks/useCatalogoEventos';
import { fetchLandingData } from './services/eventService';

import HeroSearch from './components/HeroSearch';
import FeaturedArtists from './components/FeaturedArtists';
import FeaturedVenues from './components/FeaturedVenues';
import NewsSection from './components/NewsSection';
import PartnersSection from './components/PartnersSection';

// Lazy loading do mapa (Leaflet) para não bloquear o carregamento inicial
const CulturalMap = lazy(() => import('./components/CulturalMap'));

export default function LandingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const catalogRef = useRef(null);

  useEffect(() => {
    document.title = 'CenaViva';
  }, []);

  const [landingLoading, setLandingLoading] = useState(true);
  const [landingData, setLandingData] = useState({
    todayEvents: [],
    catalog: null,
    featuredArtists: [],
    featuredVenues: [],
    mapPins: [],
    categories: [],
  });

  // Carrega TODO o conteúdo inicial em 1 única requisição (GET /api/landing)
  useEffect(() => {
    const controller = new AbortController();

    async function loadLanding() {
      setLandingLoading(true);
      try {
        const data = await fetchLandingData(controller.signal);
        if (!controller.signal.aborted) {
          setLandingData(data);
        }
      } catch (err) {
        if (
          err?.code === 'ERR_CANCELED' ||
          err?.name === 'CanceledError' ||
          err?.name === 'AbortError'
        ) {
          return;
        }
        console.error('Falha ao carregar dados da LandingPage:', err);
        if (!controller.signal.aborted) {
          setLandingData((prev) => ({
            ...prev,
            catalog: { items: [], total: 0, hasMore: false, page: 1 },
          }));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLandingLoading(false);
        }
      }
    }

    loadLanding();

    return () => {
      controller.abort();
    };
  }, []);

  const {
    filters,
    updateFilters,
    clearFilters,
    events,
    total,
    hasMore,
    loading,
    loadingMore,
    error,
    searchNotice,
    loadMore,
    retry,
  } = useEventsCatalog(landingData.catalog, landingLoading);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const requestedType = params.get('type') || params.get('tipo');
    if (requestedType && ['evento', 'artista', 'estabelecimento'].includes(requestedType)) {
      updateFilters({ type: requestedType, tipo: requestedType });
      if (location.hash === '#catalogo') {
        setTimeout(() => {
          catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    }
  }, [location.search, location.hash, updateFilters]);

  const scrollToCatalog = () => {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleQuickSearch = (term) => {
    updateFilters({ search: term, busca: term });
    scrollToCatalog();
  };

  const handleOpenItem = (item) => {
    if (!item) return;
    if (item.tipo === 'artista') {
      navigate(`/portfolios/${item.id}`);
      return;
    }
    if (item.tipo === 'estabelecimento') {
      navigate(`/venues/${item.id}`);
      return;
    }
    if (item.establishmentId) {
      navigate(`/venues/${item.establishmentId}/events/${item.id}`);
    } else {
      navigate(`/venues/${item.id}`);
    }
  };

  return (
    <div className="landing-page">
      {/* 1 & 2: Hero Banner + Quick Search */}
      <HeroSearch onSearch={handleQuickSearch} onExplore={scrollToCatalog} />

      {/* 3: Eventos de Hoje */}
      <TodayEvents
        events={landingData.todayEvents}
        loading={landingLoading}
        onSelectEvent={handleOpenItem}
      />

      {/* Catálogo filtrável e paginado no backend */}
      <section id="catalogo" className="catalog-section" ref={catalogRef}>
        <div className="catalog-container">
          <div className="catalog-header">
            <h2>Catálogo cultural</h2>
            <p>Filtre por tipo, categoria, localização, data ou preço para encontrar exatamente o que procura.</p>
          </div>

          <EventsFilter
            filters={filters}
            categories={landingData.categories}
            onUpdateFilters={updateFilters}
            onClearFilters={clearFilters}
            totalResults={loading ? undefined : total}
          />

          {searchNotice && !loading && !error && (
            <p
              role="status"
              style={{
                margin: '0 0 16px',
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: '#fff7ed',
                border: '1px solid #fed7aa',
                color: '#9a3412',
                fontSize: '14px',
                fontWeight: 600,
              }}
            >
              {searchNotice}
            </p>
          )}

          <div className="catalog-results">
            {error && (
              <ErrorCatalog
                type={filters.type || filters.tipo || 'evento'}
                message={error}
                onRetry={retry}
              />
            )}

            {!error && loading && (
              <Carousel ariaLabel="Carregando catálogo cultural">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div className="carousel-item" key={i}>
                    <EventCardSkeleton />
                  </div>
                ))}
              </Carousel>
            )}

            {!error && !loading && events.length === 0 && (
              <EmptyCatalog
                type={filters.type || filters.tipo || 'evento'}
                onClearFilters={clearFilters}
              />
            )}

            {!error && !loading && events.length > 0 && (
              <>
                <Carousel ariaLabel="Catálogo cultural">
                  {events.map((item) => {
                    if (item.tipo === 'artista') {
                      const hasRating = Number(item.ratingCount) > 0 && item.ratingAvg != null;
                      const formattedRating = hasRating
                        ? Number(item.ratingAvg).toFixed(1).replace('.', ',')
                        : null;
                      return (
                        <button
                          key={item.itemKey ?? `artista-${item.id}`}
                          type="button"
                          className="artist-card carousel-item catalog-entity-card"
                          onClick={() => handleOpenItem(item)}
                        >
                          <div className="artist-avatar-wrapper">
                            {item.imagem ? (
                              <img
                                src={item.imagem}
                                alt={item.titulo}
                                className="artist-image"
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <span className="catalog-initials">
                                {item.titulo.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <h3>{item.titulo}</h3>
                          <span>{item.categoriaLabel}</span>
                          {item.descricao && (
                            <p className="card-bio-snippet card-bio-snippet--centered">{item.descricao}</p>
                          )}
                          <div
                            className={`catalog-rating catalog-rating--centered ${hasRating ? '' : 'catalog-rating--empty'}`}
                            aria-label={
                              hasRating
                                ? `Avaliação média ${formattedRating} de 5 (${item.ratingCount})`
                                : 'Sem avaliações'
                            }
                          >
                            {hasRating ? (
                              <>
                                <FaStar className="catalog-rating__star" aria-hidden="true" />
                                <strong className="catalog-rating__value">{formattedRating}</strong>
                                <span className="catalog-rating__count">({item.ratingCount})</span>
                              </>
                            ) : (
                              'Sem avaliações'
                            )}
                          </div>
                        </button>
                      );
                    }

                    if (item.tipo === 'estabelecimento') {
                      const hasRating = Number(item.ratingCount) > 0 && item.ratingAvg != null;
                      const formattedRating = hasRating
                        ? Number(item.ratingAvg).toFixed(1).replace('.', ',')
                        : null;
                      return (
                        <button
                          key={item.itemKey ?? `estabelecimento-${item.id}`}
                          type="button"
                          className="venue-card carousel-item catalog-entity-card"
                          onClick={() => handleOpenItem(item)}
                        >
                          <div className="venue-image-wrapper">
                            {item.imagem ? (
                              <img
                                src={item.imagem}
                                alt={item.titulo}
                                className="venue-image"
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <span className="catalog-venue-placeholder">
                                {item.categoriaLabel}
                              </span>
                            )}
                          </div>
                          <div className="venue-info">
                            <span className="event-card-category">Espaço cultural</span>
                            <h3>{item.titulo}</h3>
                            {item.descricao && (
                              <p className="card-bio-snippet">{item.descricao}</p>
                            )}
                            <p className="venue-address">
                              {[item.local?.bairro, item.local?.cidade].filter(Boolean).join(' · ') ||
                                'Local cadastrado'}
                            </p>
                            <div className="venue-meta-row">
                              <div
                                className={`catalog-rating ${hasRating ? '' : 'catalog-rating--empty'}`}
                                aria-label={
                                  hasRating
                                    ? `Avaliação média ${formattedRating} de 5 (${item.ratingCount})`
                                    : 'Sem avaliações'
                                }
                              >
                                {hasRating ? (
                                  <>
                                    <FaStar className="catalog-rating__star" aria-hidden="true" />
                                    <strong className="catalog-rating__value">{formattedRating}</strong>
                                    <span className="catalog-rating__count">({item.ratingCount})</span>
                                  </>
                                ) : (
                                  'Sem avaliações'
                                )}
                              </div>
                              {item.capacidade > 0 && (
                                <p className="venue-capacity">Capacidade: {item.capacidade}</p>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    }

                    return (
                      <EventCard
                        key={item.itemKey ?? `evento-${item.id}`}
                        event={item}
                        onClick={handleOpenItem}
                        className="carousel-item"
                      />
                    );
                  })}
                </Carousel>

                {hasMore && (
                  <div className="catalog-load-more">
                    <button
                      type="button"
                      className="btn btn-outline-orange"
                      onClick={loadMore}
                      disabled={loadingMore}
                    >
                      {loadingMore ? 'Carregando...' : 'Carregar mais'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* 4: Artistas em Destaque */}
      <FeaturedArtists artists={landingData.featuredArtists} />

      {/* 5: Espaços Culturais em Destaque */}
      <FeaturedVenues venues={landingData.featuredVenues} />

      {/* 6: Mapa Cultural (carregado sob demanda) */}
      <Suspense fallback={null}>
        <CulturalMap pins={landingData.mapPins} />
      </Suspense>

      {/* 7: Notícias */}
      <NewsSection />

      {/* 8: Parceiros */}
      <PartnersSection />
    </div>
  );
}
