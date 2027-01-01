import React, { useState, useRef, useEffect } from 'react';
import { FaMagnifyingGlass, FaChevronDown, FaXmark } from 'react-icons/fa6';
import { CATEGORIES } from '../data/eventMock';
import './EventsFilter.css';

export const TYPE_OPTIONS = [
  { id: 'evento', label: 'Eventos' },
  { id: 'artista', label: 'Artistas' },
  { id: 'estabelecimento', label: 'Espaços culturais' },
];
export const OPCOES_TIPO = TYPE_OPTIONS;

export const DATE_OPTIONS = [
  { id: 'qualquer', label: 'Qualquer data' },
  { id: 'hoje', label: 'Hoje' },
  { id: 'esta-semana', label: 'Esta semana' },
  { id: 'este-mes', label: 'Este mês' },
];
export const OPCOES_DATA = DATE_OPTIONS;

export const PRICE_OPTIONS = [
  { id: 'qualquer', label: 'Qualquer preço' },
  { id: 'gratuito', label: 'Gratuito' },
  { id: 'pago', label: 'Pago' },
];
export const OPCOES_PRECO = PRICE_OPTIONS;

export const RATING_OPTIONS = [
  { id: 'qualquer', label: 'Qualquer avaliação' },
  { id: '5', label: '5 estrelas' },
  { id: '4', label: '4+ estrelas' },
  { id: '3', label: '3+ estrelas' },
  { id: '2', label: '2+ estrelas' },
  { id: '1', label: '1+ estrela' },
  { id: 'com-avaliacao', label: 'Com avaliações' },
  { id: 'sem-avaliacao', label: 'Sem avaliações' },
];
export const OPCOES_AVALIACAO = RATING_OPTIONS;

export function getSortOptionsByType(type) {
  const common = [
    { id: 'padrao', label: 'Ordenação padrão' },
    { id: 'nome-asc', label: 'A–Z' },
    { id: 'nome-desc', label: 'Z–A' },
    { id: 'avaliacao-desc', label: 'Melhor avaliado → Pior avaliado' },
    { id: 'avaliacao-asc', label: 'Pior avaliado → Melhor avaliado' },
    { id: 'mais-avaliados', label: 'Mais avaliados' },
    { id: 'recentes', label: 'Mais recentes' },
  ];

  if (type === 'evento') {
    return [
      ...common.slice(0, 3),
      { id: 'data-asc', label: 'Data: mais próximos' },
      { id: 'data-desc', label: 'Data: mais distantes' },
      { id: 'preco-asc', label: 'Menor preço' },
      { id: 'preco-desc', label: 'Maior preço' },
      ...common.slice(3),
    ];
  }

  if (type === 'estabelecimento') {
    return [
      ...common.slice(0, 5),
      { id: 'capacidade-desc', label: 'Maior capacidade' },
      { id: 'capacidade-asc', label: 'Menor capacidade' },
      ...common.slice(5),
    ];
  }

  return common;
}

/**
 * Generic dropdown used by Category, Date, and Price filters.
 */
export function FilterDropdown({
  label,
  options,
  opcoes, // compatibility
  selectedValue,
  valorSelecionado, // compatibility
  onChange,
  active,
  ativo, // compatibility
}) {
  const currentOptions = options || opcoes || [];
  const currentSelectedValue = selectedValue ?? valorSelecionado;
  const isFilterActive = active ?? ativo;

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentOption = currentOptions.find((opt) => opt.id === currentSelectedValue);

  return (
    <div className="filter-dropdown" ref={containerRef}>
      <button
        type="button"
        className={`filter-dropdown-trigger ${isFilterActive ? 'active' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
      >
        <span>{isFilterActive ? currentOption?.label : label}</span>
        <FaChevronDown className={`filter-dropdown-chevron ${isOpen ? 'open' : ''}`} />
      </button>

      <div className={`filter-dropdown-menu ${isOpen ? 'visible' : ''}`}>
        {currentOptions.map((opt) => (
          <button
            type="button"
            key={opt.id}
            className={`filter-dropdown-item ${opt.id === currentSelectedValue ? 'selected' : ''}`}
            onClick={() => {
              onChange(opt.id);
              setIsOpen(false);
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
export const FiltroDropdown = FilterDropdown;

/**
 * Search bar + filters for the event catalog.
 */
export default function EventsFilter({
  filters,
  filtros, // compatibility
  categories,
  onUpdateFilters,
  onAtualizarFiltros, // compatibility
  onClearFilters,
  onLimparFiltros, // compatibility
  totalResults,
  totalResultados, // compatibility
}) {
  const currentFilters = filters || filtros || {};
  const handleUpdate = onUpdateFilters || onAtualizarFiltros;
  const handleClear = onClearFilters || onLimparFiltros;
  const resultsCount = totalResults ?? totalResultados;

  const searchVal = currentFilters.search ?? currentFilters.busca ?? '';
  const [localSearch, setLocalSearch] = useState(searchVal);
  const categoryOptions =
    Array.isArray(categories) && categories.length > 0 ? categories : CATEGORIES;

  useEffect(() => {
    setLocalSearch(searchVal);
  }, [searchVal]);

  // Debounce simple: propagates free text search after user pauses typing
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (localSearch !== searchVal) {
        handleUpdate?.({ search: localSearch, busca: localSearch });
      }
    }, 400);
    return () => clearTimeout(timeout);
  }, [localSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const typeVal = currentFilters.type ?? currentFilters.tipo ?? 'evento';
  const isEventType = typeVal === 'evento';
  const categoryVal = currentFilters.category ?? currentFilters.categoria;
  const neighborhoodVal = currentFilters.neighborhood ?? currentFilters.bairro ?? '';
  const dateVal = currentFilters.date ?? currentFilters.data;
  const priceVal = currentFilters.price ?? currentFilters.preco;
  const ratingVal = currentFilters.rating ?? currentFilters.avaliacao ?? 'qualquer';
  const sortVal = currentFilters.sort ?? currentFilters.ordem ?? 'padrao';
  const sortOptions = getSortOptionsByType(typeVal);

  const activeFiltersCount = [
    searchVal.trim() !== '',
    typeVal !== 'evento',
    categoryVal && categoryVal !== 'todas',
    neighborhoodVal.trim() !== '',
    isEventType && dateVal && dateVal !== 'qualquer',
    isEventType && priceVal && priceVal !== 'qualquer',
    ratingVal && ratingVal !== 'qualquer',
    sortVal && sortVal !== 'padrao',
  ].filter(Boolean).length;

  return (
    <div className="events-filter">
      <div className="filter-search-row">
        <div className="filter-search-input">
          <FaMagnifyingGlass className="filter-search-icon" />
          <input
            type="text"
            placeholder="Buscar evento, local ou artista..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
          />
          {localSearch && (
            <button
              type="button"
              className="filter-search-clear"
              aria-label="Limpar busca"
              onClick={() => setLocalSearch('')}
            >
              <FaXmark />
            </button>
          )}
        </div>

        <div className="filter-location-input">
          <input
            type="text"
            placeholder="Bairro ou cidade"
            value={neighborhoodVal}
            onChange={(e) => handleUpdate?.({ neighborhood: e.target.value, bairro: e.target.value })}
          />
        </div>
      </div>

      <div className="filter-chips-row">
        <FilterDropdown
          label="Tipo"
          options={TYPE_OPTIONS}
          selectedValue={typeVal}
          onChange={(val) =>
            handleUpdate?.({
              type: val,
              tipo: val,
              ...(val !== 'evento'
                ? { date: 'qualquer', data: 'qualquer', price: 'qualquer', preco: 'qualquer' }
                : {}),
            })
          }
          active
        />

        <FilterDropdown
          label="Categoria"
          options={[{ id: 'todas', label: 'Todas as categorias' }, ...categoryOptions]}
          selectedValue={categoryVal}
          onChange={(val) => handleUpdate?.({ category: val, categoria: val })}
          active={categoryVal !== 'todas'}
        />

        {isEventType && (
          <>
            <FilterDropdown
              label="Data"
              options={DATE_OPTIONS}
              selectedValue={dateVal}
              onChange={(val) => handleUpdate?.({ date: val, data: val })}
              active={dateVal !== 'qualquer'}
            />

            <FilterDropdown
              label="Preço"
              options={PRICE_OPTIONS}
              selectedValue={priceVal}
              onChange={(val) => handleUpdate?.({ price: val, preco: val })}
              active={priceVal !== 'qualquer'}
            />
          </>
        )}

        <FilterDropdown
          label="Avaliações"
          options={RATING_OPTIONS}
          selectedValue={ratingVal}
          onChange={(val) => handleUpdate?.({ rating: val, avaliacao: val })}
          active={ratingVal !== 'qualquer'}
        />

        <FilterDropdown
          label="Ordenar por"
          options={sortOptions}
          selectedValue={sortVal}
          onChange={(val) => handleUpdate?.({ sort: val, ordem: val })}
          active={sortVal !== 'padrao'}
        />

        {activeFiltersCount > 0 && (
          <button
            type="button"
            className="filter-clear-all"
            onClick={() => {
              setLocalSearch('');
              handleClear?.();
            }}
          >
            <FaXmark /> Limpar filtros
          </button>
        )}

        {typeof resultsCount === 'number' && (
          <span className="filter-total-results">
            {resultsCount} {resultsCount === 1 ? 'resultado encontrado' : 'resultados encontrados'}
          </span>
        )}
      </div>
    </div>
  );
}

export const FiltroEventos = EventsFilter;