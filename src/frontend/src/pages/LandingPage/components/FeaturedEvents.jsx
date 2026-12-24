import React, { useEffect, useState } from 'react';
import Carousel from '../../../components/Carousel';
import EventCard from './EventCard';
import EventCardSkeleton from './EventCardSkeleton';
import { useNavigate } from 'react-router-dom';

export default function FeaturedEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    setTimeout(() => {
      setEvents([
        { id: 1, titulo: "Festival de Jazz", data: "Hoje, 20h", local: "Teatro Municipal", imagem: "/assets/evento1.jpg" },
        { id: 2, titulo: "Exposição de Arte Moderna", data: "Hoje, 19h", local: "Galeria Lapa", imagem: "/assets/evento2.jpg" },
      ]);
      setLoading(false);
    }, 600);
  }, []);

  const handleOpenEvent = (event) => {
    navigate(`/eventos/${event.id}`);
  };

  return (
    <section className="landing-section">
      <div className="landing-container today-events-container">
        <div className="section-header">
          <span className="today-events-eyebrow">Acontecendo hoje</span>
          <h2>Eventos em destaque perto de você</h2>
        </div>

        <div className="catalog-results">
          {loading ? (
            <Carousel ariaLabel="Carregando destaques">
              {Array.from({ length: 4 }).map((_, i) => (
                <div className="carousel-item" key={i}>
                  <EventCardSkeleton />
                </div>
              ))}
            </Carousel>
          ) : (
            <Carousel ariaLabel="Eventos em destaque">
              {events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onClick={handleOpenEvent}
                  className="carousel-item"
                />
              ))}
            </Carousel>
          )}
        </div>
      </div>
    </section>
  );
}