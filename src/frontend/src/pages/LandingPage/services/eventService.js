import api from '../../../services/api';

// ==========================================================================
// SERVICE LAYER — LANDING AGGREGATED ENDPOINT + SERVER-FILTERED CATALOG
// ==========================================================================

function getApiOrigin() {
  try {
    return new URL(api.defaults.baseURL).origin;
  } catch {
    return '';
  }
}

const API_ORIGIN = getApiOrigin();

export function toStorageUrl(image) {
  const path = typeof image === 'string' ? image : (image?.url ?? image?.path ?? image?.image_url);
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const cleanPath = String(path).replace(/^\/+/, '');
  const storagePath = cleanPath.startsWith('storage/') ? cleanPath : `storage/${cleanPath}`;
  return `${API_ORIGIN}/${storagePath}`;
}

export function normalizeIsoTimestamp(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  return text.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00');
}

export function normalizeCatalogItem(raw) {
  if (!raw || typeof raw !== 'object') return raw;

  const artists = Array.isArray(raw.artists)
    ? raw.artists.map((artist) => ({
        ...artist,
        avatar: artist?.avatar ? toStorageUrl(artist.avatar) : '',
      }))
    : undefined;

  return {
    ...raw,
    imagem: raw.imagem ? toStorageUrl(raw.imagem) : '',
    dataHora: raw.dataHora ? normalizeIsoTimestamp(raw.dataHora) : raw.dataHora,
    dataFim: raw.dataFim ? normalizeIsoTimestamp(raw.dataFim) : raw.dataFim,
    ...(artists ? { artists } : {}),
  };
}

/**
 * Busca TODOS os dados iniciais da LandingPage em uma única requisição HTTP.
 */
export async function fetchLandingData(signal) {
  const response = await api.get('/landing', { signal });
  const data = response.data ?? {};

  return {
    todayEvents: (Array.isArray(data.today_events) ? data.today_events : []).map(normalizeCatalogItem),
    catalog: {
      items: (Array.isArray(data.catalog?.items) ? data.catalog.items : []).map(normalizeCatalogItem),
      total: Number(data.catalog?.total ?? 0),
      hasMore: Boolean(data.catalog?.has_more),
      page: Number(data.catalog?.page ?? 1),
    },
    featuredArtists: (Array.isArray(data.featured_artists) ? data.featured_artists : []).map(normalizeCatalogItem),
    featuredVenues: (Array.isArray(data.featured_venues) ? data.featured_venues : []).map(normalizeCatalogItem),
    mapPins: (Array.isArray(data.map_pins) ? data.map_pins : []).map((pin) => ({
      ...pin,
      imagem: pin?.imagem ? toStorageUrl(pin.imagem) : '',
    })),
    categories: (Array.isArray(data.categories) ? data.categories : []).map((name) => ({
      id: name,
      label: name,
    })),
  };
}

/**
 * Busca itens filtrados e paginados diretamente no backend (GET /api/landing/catalog).
 */
export async function fetchEvents(filters = {}, signal) {
  const rawType = filters.type || filters.tipo || 'evento';
  const type = ['evento', 'artista', 'estabelecimento'].includes(rawType) ? rawType : 'evento';

  const params = {
    type,
    page: filters.pagina ?? filters.page ?? 1,
    per_page: filters.porPagina ?? filters.perPage ?? 6,
  };

  const search = String(filters.busca || filters.search || '').trim();
  if (search) params.search = search;

  const category = String(filters.categoria || filters.category || '').trim();
  if (category && category !== 'todas' && category !== 'all') params.category = category;

  const neighborhood = String(filters.bairro || filters.neighborhood || '').trim();
  if (neighborhood) params.neighborhood = neighborhood;

  if (type === 'evento') {
    const date = String(filters.data || filters.date || '').trim();
    if (date && date !== 'qualquer' && date !== 'any') params.date = date;

    const price = String(filters.preco || filters.price || '').trim();
    if (price && price !== 'qualquer' && price !== 'any') params.price = price;
  }

  const rating = String(filters.avaliacao || filters.rating || '').trim();
  if (rating && rating !== 'qualquer' && rating !== 'any') params.rating = rating;

  const sort = String(filters.ordem || filters.sort || '').trim();
  if (sort && sort !== 'padrao' && sort !== 'default') params.sort = sort;

  const response = await api.get('/landing/catalog', { params, signal });
  const data = response.data ?? {};
  const items = (Array.isArray(data.items) ? data.items : []).map(normalizeCatalogItem);

  return {
    events: items,
    eventos: items,
    total: Number(data.total ?? items.length),
    hasMore: Boolean(data.has_more),
    temMais: Boolean(data.has_more),
  };
}
export const buscarEventos = fetchEvents;

export async function fetchTodayEvents(limit = 8, signal) {
  const data = await fetchLandingData(signal);
  return data.todayEvents.slice(0, limit);
}
export const buscarEventosDeHoje = fetchTodayEvents;
