import { Link } from 'react-router-dom';
import { FaStar } from 'react-icons/fa';
import Carousel from '../../../components/Carousel';

function formatRating(avg) {
  return Number(avg).toFixed(1).replace('.', ',');
}

export default function FeaturedArtists({ artists = [] }) {
  if (!artists.length) return null;

  return (
    <section className="landing-section bg-light">
      <div className="landing-container">
        <div className="section-header">
          <h2>Artistas em Destaque</h2>
          <p>Conheça os criadores e coletivos que movimentam a cena cultural local.</p>
        </div>

        <div className="catalog-results">
          <Carousel ariaLabel="Artistas em destaque">
            {artists.map((artist) => {
              const hasRating = Number(artist.ratingCount) > 0 && artist.ratingAvg != null;
              return (
                <Link
                  key={artist.id}
                  to={`/portfolios/${artist.id}`}
                  className="carousel-item artist-card catalog-entity-card"
                >
                  <div className="artist-avatar-wrapper">
                    {artist.imagem ? (
                      <img
                        src={artist.imagem}
                        alt={artist.nome}
                        className="artist-image"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className="catalog-initials">{artist.nome.slice(0, 2).toUpperCase()}</span>
                    )}
                  </div>
                  <h3>{artist.nome}</h3>
                  <span>{artist.categoria}</span>
                  {artist.descricao && (
                    <p className="card-bio-snippet card-bio-snippet--centered">{artist.descricao}</p>
                  )}
                  <div
                    className={`catalog-rating catalog-rating--centered ${hasRating ? '' : 'catalog-rating--empty'}`}
                    aria-label={
                      hasRating
                        ? `Avaliação média ${formatRating(artist.ratingAvg)} de 5 (${artist.ratingCount})`
                        : 'Sem avaliações'
                    }
                  >
                    {hasRating ? (
                      <>
                        <FaStar className="catalog-rating__star" aria-hidden="true" />
                        <strong className="catalog-rating__value">{formatRating(artist.ratingAvg)}</strong>
                        <span className="catalog-rating__count">({artist.ratingCount})</span>
                      </>
                    ) : (
                      'Sem avaliações'
                    )}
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
