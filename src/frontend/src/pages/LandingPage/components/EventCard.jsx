import { useState } from 'react';
import { FaLocationDot, FaClock, FaImage, FaStar } from 'react-icons/fa6';
import { CATEGORIES } from '../data/eventMock';
import './EventCard.css';

function formatDate(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Data a confirmar';
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const isSameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  const timeString = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });

  if (isSameDay(date, today)) return `Hoje · ${timeString}`;
  if (isSameDay(date, tomorrow)) return `Amanhã · ${timeString}`;

  const formattedDate = date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    timeZone: 'America/Sao_Paulo',
  });
  return `${formattedDate} · ${timeString}`;
}

function formatPrice(price) {
  if (!price || price.tipo === 'gratuito' || price.type === 'free') return 'Gratuito';
  const val = Number(price.valor ?? price.value ?? 0);
  if (!val || Number.isNaN(val)) return 'Gratuito';
  return `R$ ${val.toFixed(2).replace('.', ',')}`;
}

function formatRating(avg) {
  return Number(avg).toFixed(1).replace('.', ',');
}

function getArtistInitials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : '';
  return (first + last).toUpperCase();
}

function ArtistAvatarCircle({ artist }) {
  const [failed, setFailed] = useState(false);
  const hasAvatar = Boolean(artist?.avatar) && !failed;

  return (
    <span className="event-card-artist-avatar" title={artist?.name || 'Artista'}>
      {hasAvatar ? (
        <img
          src={artist.avatar}
          alt={artist.name || 'Artista'}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        getArtistInitials(artist?.name)
      )}
    </span>
  );
}

function EventRatingStars({ ratingAvg, ratingCount }) {
  const count = Number(ratingCount ?? 0);
  const hasRating = count > 0 && ratingAvg != null && !Number.isNaN(Number(ratingAvg));
  const rounded = hasRating ? Math.round(Number(ratingAvg)) : 0;

  return (
    <div
      className={`event-card-rating ${hasRating ? '' : 'is-empty'}`}
      aria-label={
        hasRating
          ? `Avaliação média ${formatRating(ratingAvg)} de 5 (${count} ${count === 1 ? 'avaliação' : 'avaliações'})`
          : 'Sem avaliações'
      }
    >
      <div className="event-card-stars" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <FaStar
            key={star}
            className={`event-card-star ${star <= rounded ? 'is-filled' : ''}`}
          />
        ))}
      </div>
      {hasRating ? (
        <span className="event-card-rating-text">
          <strong>{formatRating(ratingAvg)}</strong> ({count})
        </span>
      ) : (
        <span className="event-card-rating-text">Sem avaliações</span>
      )}
    </div>
  );
}

/**
 * Event card component for catalog, featured events, and establishment carousels.
 */
export default function EventCard({
  event,
  evento, // compatibility
  featured = false,
  destaque = false, // compatibility
  onClick,
  className = '',
}) {
  const [imageError, setImageError] = useState(false);
  const currentEvent = event || evento;
  const isFeatured = featured || destaque;
  const category = CATEGORIES.find((cat) => cat.id === currentEvent?.categoria);
  const isFree =
    !currentEvent?.preco ||
    currentEvent?.preco?.tipo === 'gratuito' ||
    currentEvent?.preco?.type === 'free';
  const hasImage = Boolean(currentEvent?.imagem) && !imageError;
  const artists = Array.isArray(currentEvent?.artists) ? currentEvent.artists : [];
  const description = String(currentEvent?.descricao ?? currentEvent?.description ?? '').trim();
  const locationText = [
    currentEvent?.local?.nome,
    currentEvent?.local?.bairro,
  ]
    .filter(Boolean)
    .filter((value, idx, arr) => arr.indexOf(value) === idx)
    .join(' · ');
  const MAX_VISIBLE_ARTISTS = 5;
  const visibleArtists = artists.slice(0, MAX_VISIBLE_ARTISTS);
  const extraArtists = artists.length - MAX_VISIBLE_ARTISTS;

  if (!currentEvent) return null;

  return (
    <button
      type="button"
      className={`event-card ${className}`.trim()}
      onClick={() => onClick?.(currentEvent)}
    >
      <div className="event-card-image-wrapper">
        {hasImage ? (
          <img
            src={currentEvent.imagem}
            alt={currentEvent.titulo}
            loading="lazy"
            decoding="async"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="event-card-image-placeholder" aria-hidden="true">
            <FaImage />
            <span>Sem imagem</span>
          </div>
        )}
        {isFeatured && currentEvent.distanciaKm && (
          <span className="event-card-distance-badge">{currentEvent.distanciaKm.toFixed(1)} km de você</span>
        )}
      </div>

      <div className="event-card-content">
        {category && <span className="event-card-category">{category.label}</span>}
        <h3>{currentEvent.titulo}</h3>

        <EventRatingStars
          ratingAvg={currentEvent.ratingAvg}
          ratingCount={currentEvent.ratingCount}
        />

        {description && (
          <p className="event-card-description">{description}</p>
        )}

        <div className="event-card-meta">
          {locationText && (
            <span className="event-card-meta-item event-card-location">
              <FaLocationDot /> <span>{locationText}</span>
            </span>
          )}
          <span className="event-card-meta-item">
            <FaClock /> <span>{formatDate(currentEvent.dataHora)}</span>
          </span>
        </div>

        <p className={`event-card-price ${isFree ? 'is-free' : ''}`}>
          {formatPrice(currentEvent.preco)}
        </p>

        {artists.length > 0 && (
          <div className="event-card-artists" aria-label={`${artists.length} ${artists.length === 1 ? 'artista' : 'artistas'} no evento`}>
            {visibleArtists.map((artist) => (
              <ArtistAvatarCircle key={artist.id} artist={artist} />
            ))}
            {extraArtists > 0 && (
              <span className="event-card-artist-avatar event-card-artist-more" aria-label={`Mais ${extraArtists} artistas`}>
                +{extraArtists}
              </span>
            )}
          </div>
        )}

        <div className="event-card-footer">
          <span className="event-card-cta">Ver Mais</span>
        </div>
      </div>
    </button>
  );
}

export const CartaoEvento = EventCard;