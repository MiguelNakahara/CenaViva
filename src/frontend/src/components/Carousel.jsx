import React, { useRef, useState, useEffect, useCallback } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa6';
import './Carousel.css';

/**
 * Generic horizontal carousel component with swipe/drag support.
 * Recebe os itens já prontos via `children` (cada filho direto se torna um "slide").
 * Navegação: setas (com estado desabilitado nas pontas) + arraste por
 * mouse ou touch, com snap suave para o item mais próximo ao soltar.
 */
export default function Carousel({ children, ariaLabel }) {
  const trackRef = useRef(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const initialScrollRef = useRef(0);
  const hasMovedRef = useRef(false);

  const updateArrows = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const tolerance = 4;
    setCanGoBack(track.scrollLeft > tolerance);
    setCanGoForward(track.scrollLeft + track.clientWidth < track.scrollWidth - tolerance);
  }, []);

  useEffect(() => {
    updateArrows();
    const track = trackRef.current;
    if (!track) return;

    track.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows);

    return () => {
      track.removeEventListener('scroll', updateArrows);
      window.removeEventListener('resize', updateArrows);
    };
  }, [updateArrows, children]);

  const getScrollDistance = () => {
    const track = trackRef.current;
    if (!track) return 0;
    return track.clientWidth * 0.85;
  };

  const scrollPrev = () => {
    trackRef.current?.scrollBy({ left: -getScrollDistance(), behavior: 'smooth' });
  };

  const scrollNext = () => {
    trackRef.current?.scrollBy({ left: getScrollDistance(), behavior: 'smooth' });
  };

  // --- Mouse & Touch Dragging ---
  const startDragging = (clientX) => {
    const track = trackRef.current;
    if (!track) return;
    isDraggingRef.current = true;
    hasMovedRef.current = false;
    startXRef.current = clientX;
    initialScrollRef.current = track.scrollLeft;
    track.classList.add('dragging');
  };

  const onDragging = (clientX) => {
    if (!isDraggingRef.current || !trackRef.current) return;
    const delta = clientX - startXRef.current;
    if (Math.abs(delta) > 4) hasMovedRef.current = true;
    trackRef.current.scrollLeft = initialScrollRef.current - delta;
  };

  const stopDragging = () => {
    isDraggingRef.current = false;
    trackRef.current?.classList.remove('dragging');
  };

  const handleMouseDown = (e) => {
    startDragging(e.clientX);
  };

  const handleMouseMove = (e) => {
    if (!isDraggingRef.current) return;
    onDragging(e.clientX);
  };

  const handleMouseUpOrLeave = () => {
    stopDragging();
  };

  const handleClickCapture = (e) => {
    if (hasMovedRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleTouchStart = (e) => {
    startDragging(e.touches[0].clientX);
  };

  const handleTouchMove = (e) => {
    onDragging(e.touches[0].clientX);
  };

  return (
    <div className="carousel" role="group" aria-label={ariaLabel}>
      <button
        type="button"
        className="carousel-arrow carousel-arrow-left"
        onClick={scrollPrev}
        disabled={!canGoBack}
        aria-label="Ver itens anteriores"
      >
        <FaChevronLeft />
      </button>

      <div
        className="carousel-track"
        ref={trackRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={stopDragging}
        onClickCapture={handleClickCapture}
      >
        {children}
      </div>

      <button
        type="button"
        className="carousel-arrow carousel-arrow-right"
        onClick={scrollNext}
        disabled={!canGoForward}
        aria-label="Ver mais itens"
      >
        <FaChevronRight />
      </button>
    </div>
  );
}

export const Carrossel = Carousel;