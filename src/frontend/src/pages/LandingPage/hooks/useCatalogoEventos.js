import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchEvents } from '../services/eventService';

const INITIAL_FILTERS = {
  search: '',
  busca: '', // compatibility
  type: 'evento',
  tipo: 'evento', // compatibility
  category: 'todas',
  categoria: 'todas', // compatibility
  neighborhood: '',
  bairro: '', // compatibility
  date: 'qualquer',
  data: 'qualquer', // compatibility
  price: 'qualquer',
  preco: 'qualquer', // compatibility
  rating: 'qualquer',
  avaliacao: 'qualquer', // compatibility
  sort: 'padrao',
  ordem: 'padrao', // compatibility
};

const PER_PAGE = 6;

function isAbortError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Gerencia filtros, paginação e requisições server-side (com AbortController) do catálogo.
 * Quando `initialCatalog` é fornecido pelo endpoint agregado /api/landing, evita request extra no mount.
 */
export function useEventsCatalog(initialCatalog = null, initialLoading = false) {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const hasUserFilteredRef = useRef(false);
  const abortRef = useRef(null);
  const filtersRef = useRef(INITIAL_FILTERS);
  const pageRef = useRef(1);

  // Hidrata com a 1ª página vinda de GET /api/landing sem fazer nova requisição
  useEffect(() => {
    if (!initialCatalog || hasUserFilteredRef.current) return;
    const nextPage = initialCatalog.page ?? 1;
    setEvents(initialCatalog.items ?? []);
    setTotal(initialCatalog.total ?? 0);
    setHasMore(Boolean(initialCatalog.hasMore));
    setPage(nextPage);
    pageRef.current = nextPage;
    setLoading(false);
    setError(null);
  }, [initialCatalog]);

  useEffect(() => {
    if (initialLoading && !hasUserFilteredRef.current) {
      setLoading(true);
    }
  }, [initialLoading]);

  const executeSearch = useCallback(async (currentFilters, currentPage, accumulate) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (accumulate) setLoadingMore(true);
    else setLoading(true);
    setError(null);

    try {
      const result = await fetchEvents(
        {
          ...currentFilters,
          page: currentPage,
          perPage: PER_PAGE,
        },
        controller.signal,
      );

      if (controller.signal.aborted) return;

      const list = result.events || [];
      setEvents((prev) => (accumulate ? [...prev, ...list] : list));
      setTotal(result.total);
      setHasMore(Boolean(result.hasMore));
    } catch (err) {
      if (isAbortError(err)) return;
      console.error('Falha ao buscar catálogo:', err);
      setError('Não foi possível carregar os itens agora. Tente novamente em instantes.');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const updateFilters = useCallback(
    (newFilters) => {
      hasUserFilteredRef.current = true;
      const next = { ...filtersRef.current, ...newFilters };
      const nextType = next.type || next.tipo || 'evento';
      const nextSort = next.sort || next.ordem || 'padrao';
      if (nextType !== 'evento') {
        next.date = 'qualquer';
        next.data = 'qualquer';
        next.price = 'qualquer';
        next.preco = 'qualquer';
        if (['data-asc', 'data-desc', 'preco-asc', 'preco-desc'].includes(nextSort)) {
          next.sort = 'padrao';
          next.ordem = 'padrao';
        }
      }
      if (nextType !== 'estabelecimento') {
        if (['capacidade-desc', 'capacidade-asc'].includes(nextSort)) {
          next.sort = 'padrao';
          next.ordem = 'padrao';
        }
      }
      filtersRef.current = next;
      pageRef.current = 1;
      setFilters(next);
      setPage(1);
      executeSearch(next, 1, false);
    },
    [executeSearch],
  );

  const clearFilters = useCallback(() => {
    hasUserFilteredRef.current = true;
    const prev = filtersRef.current;
    const next = {
      ...INITIAL_FILTERS,
      type: prev.type || 'evento',
      tipo: prev.tipo || 'evento',
    };
    filtersRef.current = next;
    pageRef.current = 1;
    setFilters(next);
    setPage(1);
    executeSearch(next, 1, false);
  }, [executeSearch]);

  const loadMore = useCallback(() => {
    hasUserFilteredRef.current = true;
    const nextPage = pageRef.current + 1;
    pageRef.current = nextPage;
    setPage(nextPage);
    executeSearch(filtersRef.current, nextPage, true);
  }, [executeSearch]);

  const retry = useCallback(() => {
    executeSearch(filtersRef.current, pageRef.current, false);
  }, [executeSearch]);

  return {
    filters,
    updateFilters,
    clearFilters,
    events,
    total,
    hasMore,
    loading,
    loadingMore,
    error,
    loadMore,
    retry,

    // Aliases de compatibilidade
    filtros: filters,
    atualizarFiltros: updateFilters,
    limparFiltros: clearFilters,
    eventos: events,
    temMais: hasMore,
    carregando: loading,
    carregandoMais: loadingMore,
    erro: error,
    carregarMais: loadMore,
    tentarNovamente: retry,
  };
}

export const useCatalogoEventos = useEventsCatalog;
