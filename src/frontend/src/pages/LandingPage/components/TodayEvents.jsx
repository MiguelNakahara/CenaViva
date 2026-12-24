import React from 'react';
import { FaLocationCrosshairs } from 'react-icons/fa6';
import EventCard from './EventCard';
import EventCardSkeleton from './EventCardSkeleton';
import Carousel from '../../../components/Carousel';

/**
 * Eventos de hoje — recebe os dados direto do endpoint agregado /api/landing.
 */
export default function TodayEvents({
  events = [],
  loading = false,
  onSelectEvent,
  onSelecionarEvento,
}) {
  const handleSelect = onSelectEvent || onSelecionarEvento;

  if (!loading && events.length === 0) return null;

  return (
    <section className="today-events-section">
      <div className="today-events-container">
        <div className="today-events-header">
          <div>
            <span className="today-events-eyebrow">
              <FaLocationCrosshairs /> Perto de você
            </span>
            <h2>Eventos de hoje na sua região</h2>
          </div>
        </div>

        <Carousel ariaLabel="Eventos de hoje na sua região">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div className="carousel-item" key={i}>
                  <EventCardSkeleton />
                </div>
              ))
            : events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  featured
                  onClick={handleSelect}
                  className="carousel-item"
                />
              ))}
        </Carousel>
      </div>
    </section>
  );
}

export const EventosDeHoje = TodayEvents;
