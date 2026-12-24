import { useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { FaImage, FaMapMarkerAlt, FaSearch, FaStar, FaTimes } from 'react-icons/fa';
import 'leaflet/dist/leaflet.css';
import './CulturalMap.css';

import L from 'leaflet';

const createPinIcon = (variant) =>
  L.divIcon({
    className: 'custom-map-pin-wrapper',
    html: `<span class="custom-map-pin custom-map-pin--${variant}" aria-hidden="true"></span>`,
    iconSize: [28, 36],
    iconAnchor: [14, 34],
    popupAnchor: [0, -32],
  });

const eventPinIcon = createPinIcon('event');
const venuePinIcon = createPinIcon('venue');

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatRating(avg) {
  return Number(avg).toFixed(1).replace('.', ',');
}

function MapPopupCard({ pin }) {
  const [imageError, setImageError] = useState(false);
  const isEvent = pin.tipo === 'Evento';
  const hasImage = Boolean(pin.imagem) && !imageError;
  const hasRating = Number(pin.ratingCount) > 0 && pin.ratingAvg != null;
  const description = String(pin.descricao ?? '').trim();

  return (
    <div className="map-popup-content">
      <div className="map-popup-cover">
        {hasImage ? (
          <img
            src={pin.imagem}
            alt={pin.nome}
            loading="lazy"
            decoding="async"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="map-popup-cover-placeholder" aria-hidden="true">
            <FaImage />
            <span>Sem imagem</span>
          </div>
        )}
        <span className={`popup-badge map-popup-badge ${isEvent ? 'badge-event' : 'badge-venue'}`}>
          {isEvent ? 'Evento' : 'Espaço cultural'}
        </span>
      </div>

      <div className="map-popup-body">
        <h3>{pin.nome}</h3>

        <div
          className={`map-popup-rating ${hasRating ? '' : 'is-empty'}`}
          aria-label={
            hasRating
              ? `Avaliação média ${formatRating(pin.ratingAvg)} de 5 (${pin.ratingCount})`
              : 'Sem avaliações'
          }
        >
          {hasRating ? (
            <>
              <FaStar className="map-popup-rating__star" aria-hidden="true" />
              <strong>{formatRating(pin.ratingAvg)}</strong>
              <span>({pin.ratingCount})</span>
            </>
          ) : (
            <span>Sem avaliações</span>
          )}
        </div>

        {description && <p className="map-popup-description">{description}</p>}

        {pin.local && (
          <p className="map-popup-location">
            <FaMapMarkerAlt aria-hidden="true" />
            <span>{pin.local}</span>
          </p>
        )}
      </div>
    </div>
  );
}

export default function CulturalMap({ pins = [] }) {
  const defaultCenter = [-22.469, -48.988];
  const [selectedType, setSelectedType] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const counts = useMemo(() => {
    let eventos = 0;
    let espacos = 0;

    for (const pin of pins) {
      if (pin.tipo === 'Evento') eventos += 1;
      else espacos += 1;
    }

    return { all: pins.length, Evento: eventos, Espaço: espacos };
  }, [pins]);

  const filteredPins = useMemo(() => {
    const query = normalizeText(searchTerm);

    return pins.filter((pin) => {
      if (selectedType !== 'all' && pin.tipo !== selectedType) {
        return false;
      }

      if (!query) return true;

      const name = normalizeText(pin.nome);
      const local = normalizeText(pin.local);
      return name.includes(query) || local.includes(query);
    });
  }, [pins, selectedType, searchTerm]);

  const hasFilters = selectedType !== 'all' || searchTerm.trim() !== '';

  return (
    <section className="landing-section bg-light">
      <div className="landing-container">
        <div className="section-header">
          <h2>Mapa Cultural Interativo</h2>
          <p>Navegue pelo mapa e encontre manifestações artísticas e espaços próximos de si.</p>
        </div>

        <div className="map-filters" role="region" aria-label="Filtros do mapa cultural">
          <div className="map-type-filters" role="group" aria-label="Filtrar por tipo de pin">
            <button
              type="button"
              className={`map-filter-btn ${selectedType === 'all' ? 'is-active' : ''}`}
              onClick={() => setSelectedType('all')}
              aria-pressed={selectedType === 'all'}
            >
              Todos
              <span className="map-filter-count">{counts.all}</span>
            </button>

            <button
              type="button"
              className={`map-filter-btn ${selectedType === 'Evento' ? 'is-active' : ''}`}
              onClick={() => setSelectedType('Evento')}
              aria-pressed={selectedType === 'Evento'}
            >
              <span className="map-filter-dot map-filter-dot--event" aria-hidden="true" />
              Eventos
              <span className="map-filter-count">{counts.Evento}</span>
            </button>

            <button
              type="button"
              className={`map-filter-btn ${selectedType === 'Espaço' ? 'is-active' : ''}`}
              onClick={() => setSelectedType('Espaço')}
              aria-pressed={selectedType === 'Espaço'}
            >
              <span className="map-filter-dot map-filter-dot--venue" aria-hidden="true" />
              Espaços culturais
              <span className="map-filter-count">{counts.Espaço}</span>
            </button>
          </div>

          <div className="map-search-box">
            <FaSearch className="map-search-icon" aria-hidden="true" />
            <input
              type="text"
              className="map-search-input"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar evento ou espaço pelo nome..."
              aria-label="Buscar ponto no mapa pelo nome"
            />
            {searchTerm && (
              <button
                type="button"
                className="map-search-clear"
                onClick={() => setSearchTerm('')}
                aria-label="Limpar busca do mapa"
              >
                <FaTimes />
              </button>
            )}
          </div>
        </div>

        <div className="map-results-meta">
          <span>
            {filteredPins.length === 1
              ? '1 ponto exibido no mapa'
              : `${filteredPins.length} pontos exibidos no mapa`}
          </span>
          {hasFilters && (
            <button
              type="button"
              className="map-clear-all"
              onClick={() => {
                setSelectedType('all');
                setSearchTerm('');
              }}
            >
              Limpar filtros
            </button>
          )}
        </div>

        <div className="map-container-wrapper fade-in-up">
          <MapContainer
            center={defaultCenter}
            zoom={13}
            scrollWheelZoom={true}
            className="leaflet-map-element"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {filteredPins.map((pin) => {
              const isEvent = pin.tipo === 'Evento';
              return (
                <Marker
                  key={pin.id}
                  position={[pin.lat, pin.lng]}
                  icon={isEvent ? eventPinIcon : venuePinIcon}
                  zIndexOffset={isEvent ? 100 : 0}
                >
                  <Popup className="map-popup-card" maxWidth={270} minWidth={230}>
                    <MapPopupCard pin={pin} />
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>

          {filteredPins.length === 0 && (
            <div className="map-empty-overlay" role="status">
              <p>Nenhum ponto encontrado para os filtros aplicados.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}