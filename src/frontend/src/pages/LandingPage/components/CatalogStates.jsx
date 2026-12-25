import React from 'react';
import { FaMagnifyingGlass, FaTriangleExclamation } from 'react-icons/fa6';

const EMPTY_COPY = {
  evento: {
    title: 'Nenhum evento encontrado',
    description:
      'Não há eventos para os filtros selecionados agora. Tente ajustar a data, a categoria ou a localização.',
  },
  artista: {
    title: 'Nenhum artista encontrado',
    description:
      'Não há artistas para os filtros selecionados agora. Tente ajustar a busca, a categoria ou a avaliação.',
  },
  estabelecimento: {
    title: 'Nenhum espaço cultural encontrado',
    description:
      'Não há espaços culturais para os filtros selecionados agora. Tente ajustar a busca, a categoria ou a localização.',
  },
};

/**
 * Empty state shown when applied filters return no results.
 */
export function EmptyCatalog({ type = 'evento', onClearFilters, onLimparFiltros }) {
  const handleClear = onClearFilters || onLimparFiltros;
  const copy = EMPTY_COPY[type] || EMPTY_COPY.evento;

  return (
    <div className="catalog-state catalog-empty">
      <FaMagnifyingGlass className="catalog-state-icon" />
      <h3>{copy.title}</h3>
      <p>{copy.description}</p>
      <button type="button" className="btn btn-outline-orange" onClick={handleClear}>
        Limpar filtros
      </button>
    </div>
  );
}

export const CatalogoVazio = EmptyCatalog;

/**
 * Error state shown when fetch fails.
 */
export function ErrorCatalog({ message, mensagem, onRetry, onTentarNovamente }) {
  const currentMessage = message || mensagem;
  const handleRetry = onRetry || onTentarNovamente;

  return (
    <div className="catalog-state catalog-error">
      <FaTriangleExclamation className="catalog-state-icon" />
      <h3>Não foi possível carregar os eventos</h3>
      <p>{currentMessage}</p>
      <button type="button" className="btn btn-outline-orange" onClick={handleRetry}>
        Tentar novamente
      </button>
    </div>
  );
}

export const CatalogoErro = ErrorCatalog;