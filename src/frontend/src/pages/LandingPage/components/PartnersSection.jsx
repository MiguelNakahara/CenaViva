import React, { useEffect, useState } from 'react';
import { getPartners } from '../services/landingService';
import './PartnersSection.css';

export default function PartnersSection() {
  const [partners, setPartners] = useState([]);

  useEffect(() => {
    getPartners().then(setPartners).catch(console.error);
  }, []);

  if (!partners.length) return null;

  return (
    <section className="landing-section bg-light partners-section">
      <div className="landing-container">
        <div className="section-header text-center">
          <h2>Parceiros e Apoiadores</h2>
          <p>Quem apoia, incentiva e viabiliza a cultura e os artistas locais.</p>
        </div>

        <div className="partners-grid">
          {partners.map((partner) => (
            <div key={partner.id} className="partner-logo-item fade-in-up">
              <img src={partner.logo} alt={partner.nome} title={partner.nome} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}