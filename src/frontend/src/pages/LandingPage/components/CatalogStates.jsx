import React from 'react';
import { FaMagnifyingGlass, FaTriangleExclamation } from 'react-icons/fa6';

/**
 * Empty state shown when applied filters return no events.
 */
export function EmptyCatalog({ onClearFilters, onLimparFiltros }) {
  const handleClear = onClearFilters || onLimparFiltros;

  return (
    <div className="catalog-state catalog-empty">
      <FaMagnifyingGlass className="catalog-state-icon" />
      <h3>Nenhum evento encontrado</h3>
      <p>Não há eventos para os filtros selecionados agora. Tente ajustar a data, a categoria ou a localização.</p>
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