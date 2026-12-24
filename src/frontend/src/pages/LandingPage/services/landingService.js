import api from '../../../services/api';
import { partnersMock } from '../data/landingMocks';
import { toStorageUrl } from './eventService';

function getArtistAvatar(artist) {
  const artistImages = Array.isArray(artist?.images) ? artist.images : [];
  const userImages = Array.isArray(artist?.user?.images) ? artist.user.images : [];
  const avatar =
    userImages.find((img) => img?.type === 'avatar') ??
    artistImages.find((img) => img?.type === 'avatar') ??
    artistImages[0] ??
    userImages[0] ??
    null;
  return avatar ? toStorageUrl(avatar) : '';
}

export const getFeaturedArtists = async () => {
  try {
    const response = await api.get('/artists');
    const list = response.data?.data ?? [];
    if (!Array.isArray(list)) return [];

    return list.map((artist) => {
      const categories = (Array.isArray(artist.categories) ? artist.categories : [])
        .map((c) => (typeof c === 'string' ? c : c?.name))
        .filter(Boolean)
        .slice(0, 2)
        .join(' / ');

      return {
        id: artist.user_id ?? artist.id,
        nome: String(artist.artistic_name ?? artist.name ?? 'Artista').trim(),
        categoria: categories || 'Artista',
        imagem: getArtistAvatar(artist),
      };
    });
  } catch (error) {
    console.error('Erro ao carregar artistas em destaque:', error);
    return [];
  }
};

export const getFeaturedVenues = async () => {
  try {
    const response = await api.get('/establishments');
    const list =
      response.data?.data ??
      response.data?.establishments ??
      response.data?.establishment ??
      [];
    if (!Array.isArray(list)) return [];

    return list.map((venue) => {
      const rawAddr = Array.isArray(venue.address) ? venue.address[0] : venue.address;
      const addr = rawAddr && typeof rawAddr === 'object' ? rawAddr : {};
      const streetLine = [addr.street, addr.pivot?.number ?? addr.number].filter(Boolean).join(', ');
      const cityLine = [addr.neighborhood, addr.city].filter(Boolean).join(' · ');
      const firstImg = Array.isArray(venue.images) ? venue.images[0] : null;

      return {
        id: venue.id,
        nome: String(venue.name ?? '').trim() || 'Espaço cultural',
        endereco: [streetLine, cityLine].filter(Boolean).join(' — ') || 'Endereço não informado',
        capacidade: Number(venue.capacity ?? 0),
        imagem: firstImg ? toStorageUrl(firstImg) : '',
      };
    });
  } catch (error) {
    console.error('Erro ao carregar espaços em destaque:', error);
    return [];
  }
};

export const getCulturalNews = async (signal) => {
  try {
    const response = await api.get('/news', { signal });
    const list = response.data?.data;
    if (!Array.isArray(list)) return [];

    return list
      .filter((item) => item && (item.title || item.titulo))
      .map((item, index) => ({
        id: item.url || item.link || `news-${index}`,
        titulo: String(item.title ?? item.titulo ?? '').trim(),
        fonte: String(item.source ?? item.fonte ?? 'Portal de Notícias').trim(),
        link: String(item.url ?? item.link ?? '#').trim(),
        data: String(item.published_at ?? item.data ?? '').trim(),
      }));
  } catch (error) {
    if (
      error?.code === 'ERR_CANCELED' ||
      error?.name === 'CanceledError' ||
      error?.name === 'AbortError'
    ) {
      return [];
    }
    console.error('Erro ao carregar notícias:', error);
    return [];
  }
};

export const getMapPins = async () => {
  try {
    const [venuesRes, eventsRes] = await Promise.allSettled([
      api.get('/establishments'),
      api.get('/events'),
    ]);

    const pins = [];

    if (venuesRes.status === 'fulfilled') {
      const venues =
        venuesRes.value.data?.data ??
        venuesRes.value.data?.establishments ??
        venuesRes.value.data?.establishment ??
        [];

      for (const venue of Array.isArray(venues) ? venues : []) {
        const rawAddr = Array.isArray(venue.address) ? venue.address[0] : venue.address;
        const addr = rawAddr && typeof rawAddr === 'object' ? rawAddr : {};
        const lat = Number(addr.pivot?.lat ?? addr.lat);
        const lng = Number(addr.pivot?.lng ?? addr.lng);
        if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
          pins.push({
            id: `venue-${venue.id}`,
            tipo: 'Espaço',
            nome: String(venue.name ?? '').trim(),
            local: [addr.neighborhood, addr.city].filter(Boolean).join(' · ') || 'Agudos',
            lat,
            lng,
          });
        }
      }
    }

    if (eventsRes.status === 'fulfilled') {
      const events = eventsRes.value.data?.data ?? eventsRes.value.data?.events ?? [];

      for (const event of Array.isArray(events) ? events : []) {
        const est = event.establishment ?? {};
        const rawAddr = Array.isArray(est.address) ? est.address[0] : est.address;
        const addr = rawAddr && typeof rawAddr === 'object' ? rawAddr : {};
        const lat = Number(addr.pivot?.lat ?? addr.lat);
        const lng = Number(addr.pivot?.lng ?? addr.lng);
        if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
          pins.push({
            id: `event-${event.id}`,
            tipo: 'Evento',
            nome: String(event.name ?? '').trim(),
            local: String(est.name ?? addr.neighborhood ?? '').trim() || 'Agudos',
            lat,
            lng,
          });
        }
      }
    }

    return pins;
  } catch (error) {
    console.error('Erro ao carregar pins do mapa:', error);
    return [];
  }
};

export const getPartners = async () => {
  return partnersMock;
};
