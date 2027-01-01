import React from 'react';
import { Link } from 'react-router-dom';
import { FaMagnifyingGlass, FaTriangleExclamation } from 'react-icons/fa6';

const TYPE_LABEL_PLURAL = {
  evento: 'eventos',
  artista: 'artistas',
  estabelecimento: 'espaços culturais',
};

const EMPTY_COPY = {
  evento: {
    title: 'Nenhum evento encontrado',
    description:
      'Não há eventos para os filtros selecionados agora. Tente ajustar a busca, a data, a categoria ou a localização — ou ajude a movimentar a cena cadastrando seu espaço ou perfil artístico.',
  },
  artista: {
    title: 'Nenhum artista encontrado',
    description:
      'Não há artistas para os filtros selecionados agora. Tente ajustar a busca, a categoria ou a avaliação — ou crie seu perfil artístico para aparecer aqui.',
  },
  estabelecimento: {
    title: 'Nenhum espaço cultural encontrado',
    description:
      'Não há espaços culturais para os filtros selecionados agora. Tente ajustar a busca, a categoria ou a localização — ou cadastre seu espaço cultural.',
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
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px', marginTop: '8px' }}>
        <button type="button" className="btn btn-outline-orange" onClick={handleClear}>
          Limpar filtros
        </button>
        <Link to="/register" className="btn btn-primary">
          Cadastrar artista
        </Link>
        <Link to="/venues/register" className="btn btn-outline-orange">
          Cadastrar espaço
        </Link>
      </div>
    </div>
  );
}

export const CatalogoVazio = EmptyCatalog;

/**
 * Error state shown when fetch fails.
 */
export function ErrorCatalog({ type = 'evento', message, mensagem, onRetry, onTentarNovamente }) {
  const currentMessage = message || mensagem;
  const handleRetry = onRetry || onTentarNovamente;
  const label = TYPE_LABEL_PLURAL[type] || 'itens';

  return (
    <div className="catalog-state catalog-error">
      <FaTriangleExclamation className="catalog-state-icon" />
      <h3>Não foi possível carregar os {label}</h3>
      <p>{currentMessage}</p>
      <button type="button" className="btn btn-outline-orange" onClick={handleRetry}>
        Tentar novamente
      </button>
    </div>
  );
}

export const CatalogoErro = ErrorCatalog;