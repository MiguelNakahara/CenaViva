import { Link } from 'react-router-dom';
import { FaStar } from 'react-icons/fa';
import Carousel from '../../../components/Carousel';

function formatRating(avg) {
  return Number(avg).toFixed(1).replace('.', ',');
}

export default function FeaturedVenues({ venues = [] }) {
  if (!venues.length) return null;

  return (
    <section className="landing-section bg-white">
      <div className="landing-container">
        <div className="section-header">
          <h2>Espaços Culturais em Destaque</h2>
          <p>Locais, palcos e estabelecimentos prontos para receber eventos e o público.</p>
        </div>

        <div className="catalog-results">
          <Carousel ariaLabel="Espaços culturais em destaque">
            {venues.map((venue) => {
              const hasRating = Number(venue.ratingCount) > 0 && venue.ratingAvg != null;
              return (
                <Link
                  key={venue.id}
                  to={`/venues/${venue.id}`}
                  className="carousel-item venue-card catalog-entity-card"
                >
                  <div className="venue-image-wrapper">
                    {venue.imagem ? (
                      <img
                        src={venue.imagem}
                        alt={venue.nome}
                        className="venue-image"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className="catalog-venue-placeholder">Sem foto</span>
                    )}
                  </div>
                  <div className="venue-info">
                    <h3>{venue.nome}</h3>
                    {venue.descricao && (
                      <p className="card-bio-snippet">{venue.descricao}</p>
                    )}
                    <p className="venue-address">{venue.endereco}</p>
                    <div className="venue-meta-row">
                      <div
                        className={`catalog-rating ${hasRating ? '' : 'catalog-rating--empty'}`}
                        aria-label={
                          hasRating
                            ? `Avaliação média ${formatRating(venue.ratingAvg)} de 5 (${venue.ratingCount})`
                            : 'Sem avaliações'
                        }
                      >
                        {hasRating ? (
                          <>
                            <FaStar className="catalog-rating__star" aria-hidden="true" />
                            <strong className="catalog-rating__value">{formatRating(venue.ratingAvg)}</strong>
                            <span className="catalog-rating__count">({venue.ratingCount})</span>
                          </>
                        ) : (
                          'Sem avaliações'
                        )}
                      </div>
                      {venue.capacidade > 0 && (
                        <p className="venue-capacity">Capacidade: {venue.capacidade}</p>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </Carousel>
        </div>
      </div>
    </section>
  );
}
