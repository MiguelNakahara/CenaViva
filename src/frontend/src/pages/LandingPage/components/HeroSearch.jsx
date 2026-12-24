import React, { useState } from 'react';
import { FaSearch } from 'react-icons/fa';
import { FaArrowDown } from 'react-icons/fa6';
import { useSiteSettings } from '../../../context/SiteSettingsContext';
import './HeroSearch.css';

export default function HeroSearch({ onSearch, onExplore, onExplorar }) {
  const handleExplore = onExplore || onExplorar;
  const [searchTerm, setSearchTerm] = useState('');
  const { settings, resolveImage } = useSiteSettings();

  const heroImageUrl = resolveImage(settings.hero_image) || '/assets/images/fundo-cultura.png';
  const heroTitle = settings.hero_title;
  const heroSubtitle = settings.hero_subtitle;
  const words = String(heroTitle || '').trim().split(/\s+/);
  const highlightCount = Math.min(2, Math.max(1, words.length > 3 ? 2 : 1));
  const titleStart = words.slice(0, Math.max(0, words.length - highlightCount)).join(' ');
  const titleEnd = words.slice(Math.max(0, words.length - highlightCount)).join(' ');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      onSearch(searchTerm);
    } else {
      handleExplore?.();
    }
  };

  return (
    <section className="hero-section">
      <img src={heroImageUrl} alt="" className="hero-bg" />
      <div className="hero-overlay"></div>
      <div className="hero-content fade-in-up">
        <h1>
          {titleStart}{' '}
          <span className="text-highlight">{titleEnd}</span>
        </h1>
        <p>{heroSubtitle}</p>

        <form className="hero-search-box" onSubmit={handleSubmit}>
          <div className="search-input-wrapper">
            <FaSearch className="search-icon" />
            <input
              type="text"
              placeholder="O que procura hoje? (Ex: Festival, Teatro, Lapa...)"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Buscar
          </button>
        </form>

        <button type="button" className="btn btn-outline-orange hero-cta" onClick={handleExplore}>
          Explorar catálogo <FaArrowDown />
        </button>
      </div>
    </section>
  );
}
