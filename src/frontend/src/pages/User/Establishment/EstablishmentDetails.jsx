import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../../services/api";
import { useModal } from "../../../feedback/context/ModalContext";
import { useToast } from "../../../feedback/context/ToastContext";
import Carousel from "../../../components/Carousel";
import EventCard from "../../LandingPage/components/EventCard";
import ReviewForm, { ReviewList } from "../../../components/Review/ReviewForm";
import { toSafeUrl } from "../../../utils/safeUrl";
import "./EstablishmentDetails.css";

/* ==========================================================================
   PÁGINA DE DETALHES DO ESTABELECIMENTO

   Rota da página: /local/:id   (o :id é o id do estabelecimento)

   Organização do arquivo:
   1. Configurações       -> rotas e endpoints
   2. Ícones              -> SVG inline sem dependências
   3. Status              -> mapeamento de status e textos explicativos
   4. Funções auxiliares  -> sanitização e formatação dos dados da API
   5. Componentes visuais -> badges, galeria, contatos, mensagens, skeletons
   6. Página              -> orquestração de busca e renderização
   ========================================================================== */


/* ==========================================================================
   1. CONFIGURAÇÕES
   ========================================================================== */

const LIST_PATH = "/venues";

function getEstablishmentUrl(id) {
  return `/establishments/${id}`;
}

function getActiveEventsUrl(id) {
  return `/events/actives/${id}`;
}

function getInactiveEventsUrl(id) {
  return `/events/inactives/${id}`;
}


/* ==========================================================================
   2. ÍCONES
   ========================================================================== */

const ICONS = {
  "arrow-left": (
    <>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </>
  ),
  "chevron-left": <polyline points="15 18 9 12 15 6" />,
  "chevron-right": <polyline points="9 18 15 12 9 6" />,
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </>
  ),
  check: (
    <>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </>
  ),
  x: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </>
  ),
  ban: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
    </>
  ),
  external: (
    <>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </>
  ),
  phone: (
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  ),
  "message-circle": (
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </>
  ),
  "file-text": (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </>
  ),
  user: (
    <>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
};

function Icon({ name, size = 18 }) {
  return (
    <svg
      className="det-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}


/* ==========================================================================
   3. STATUS
   ========================================================================== */

const STATUS_INFO = {
  approved: {
    label: "Publicado",
    icon: "check",
    text: "Cadastro publicado e ativo na plataforma.",
  },
  pending: {
    label: "Publicado",
    icon: "check",
    text: "Cadastro publicado e visível na plataforma.",
  },
  rejected: {
    label: "Não aprovado",
    icon: "x",
    text: "Este cadastro não foi aprovado na análise de documentos.",
  },
  inactive: {
    label: "Desativado",
    icon: "ban",
    text: "Este estabelecimento está desativado ou suspenso na plataforma.",
  },
  other: {
    label: "Sem status",
    icon: null,
    text: "O status deste cadastro não foi informado.",
  },
};

const STATUS_BY_VALUE = {
  approved: "approved",
  aprovado: "approved",
  active: "approved",
  ativo: "approved",
  verified: "approved",
  verificado: "approved",

  pending: "pending",
  pendente: "pending",
  em_analise: "pending",
  em_análise: "pending",
  under_review: "pending",
  in_review: "pending",
  review: "pending",
  awaiting_approval: "pending",

  rejected: "rejected",
  reprovado: "rejected",
  recusado: "rejected",
  nao_aprovado: "rejected",
  não_aprovado: "rejected",
  denied: "rejected",

  inactive: "inactive",
  inativo: "inactive",
  disabled: "inactive",
  desativado: "inactive",
  deactivated: "inactive",
  suspended: "inactive",
};

function getStatusKey(status) {
  const value = String(status ?? "")
    .toLowerCase()
    .trim()
    .replaceAll(" ", "_");

  return STATUS_BY_VALUE[value] ?? "other";
}


/* ==========================================================================
   4. FUNÇÕES AUXILIARES DE FORMATAÇÃO
   ========================================================================== */

function getApiOrigin() {
  try {
    return new URL(api.defaults.baseURL).origin;
  } catch {
    return "";
  }
}

const API_ORIGIN = getApiOrigin();

function getNames(list) {
  if (!Array.isArray(list)) return [];

  const names = [];
  for (const item of list) {
    const name = typeof item === "string" ? item : (item?.name ?? item?.title ?? item?.label);
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

function getPhotoUrl(image) {
  const path = typeof image === "string" ? image : (image?.url ?? image?.path ?? image?.image_url);
  if (!path) return "";

  if (/^(https?:|data:|blob:)/i.test(path)) return path;

  const cleanPath = String(path).replace(/^\/+/, "");
  const storagePath = cleanPath.startsWith("storage/") ? cleanPath : `storage/${cleanPath}`;
  return `${API_ORIGIN}/${storagePath}`;
}

function getPhotos(images) {
  if (!Array.isArray(images)) return [];

  const photos = [];
  for (const image of images) {
    const url = getPhotoUrl(image);
    if (url && !photos.includes(url)) photos.push(url);
  }
  return photos;
}

function getSocialLinks(list) {
  if (!Array.isArray(list)) return [];

  const links = [];
  for (const item of list) {
    let rawAccess =
      typeof item === "string" ? item : (item?.url ?? item?.link ?? item?.pivot?.access ?? item?.access);
    if (!rawAccess) continue;

    let access = String(rawAccess).trim();
    if (!access) continue;

    if (access.includes(":") && !/^https?:/i.test(access)) continue;

    const platform = (typeof item === "object" ? (item.name ?? item.platform ?? item.type) : "") || "";
    const platformLower = platform.toLowerCase();

    let url = access;
    let label = platform;

    if (!/^https?:\/\//i.test(access)) {
      const handle = access.replace(/^@/, "");
      if (platformLower.includes("instagram")) {
        url = `https://instagram.com/${handle}`;
      } else if (platformLower.includes("facebook")) {
        url = `https://facebook.com/${handle}`;
      } else if (platformLower.includes("twitter") || platformLower.includes("x")) {
        url = `https://x.com/${handle}`;
      } else if (platformLower.includes("youtube")) {
        url = `https://youtube.com/${handle.startsWith("@") ? handle : `@${handle}`}`;
      } else if (platformLower.includes("linkedin")) {
        url = `https://linkedin.com/in/${handle}`;
      } else if (platformLower.includes("tiktok")) {
        url = `https://tiktok.com/@${handle}`;
      } else if (platformLower.includes("whats")) {
        const digits = handle.replace(/\D/g, "");
        url = `https://wa.me/${digits.startsWith("55") ? digits : `55${digits}`}`;
      } else {
        url = `https://${access}`;
      }
    }

    if (!label) {
      try {
        label = new URL(url).hostname.replace(/^www\./, "");
      } catch {
        label = access;
      }
    }

    label = label.charAt(0).toUpperCase() + label.slice(1);
    const safeUrl = toSafeUrl(url);
    if (safeUrl) links.push({ label, url: safeUrl });
  }
  return links;
}

function formatAddress(rawAddress) {
  const address = Array.isArray(rawAddress) ? rawAddress[0] : rawAddress;

  if (!address) return { lines: [], mapQuery: "", mapUrl: "", lat: null, lng: null };
  if (typeof address === "string") {
    return {
      lines: [address],
      mapQuery: address,
      mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
      lat: null,
      lng: null,
    };
  }

  const number = address.number ?? address.pivot?.number;
  const rawComplement = String(address.complement ?? address.pivot?.complement ?? "").trim();
  const isCepRange = /^(de\s+\d+|at[eé]\s+\d+|lado\s+(par|[ií]mpar)|-\s*at[eé]|-\s*de\s+\d+)/i.test(rawComplement);
  const complement = isCepRange ? "" : rawComplement;
  const streetWithNumber = [address.street, number, complement].filter(Boolean).join(", ");
  const neighborhood = address.neighborhood;
  const stateVal = address.abbreviation_state || address.state;
  const cityAndState = [address.city, stateVal].filter(Boolean).join(" - ");

  const rawPostal = address.postal_code ?? address.zip_code;
  let zipCode = "";
  if (rawPostal !== undefined && rawPostal !== null && String(rawPostal).trim() !== "") {
    const digits = String(rawPostal).replace(/\D/g, "");
    const padded = digits.length > 0 && digits.length <= 8 ? digits.padStart(8, "0") : digits;
    zipCode = padded.length === 8 ? `CEP ${padded.slice(0, 5)}-${padded.slice(5)}` : `CEP ${rawPostal}`;
  }

  const lines = [streetWithNumber, neighborhood, cityAndState, zipCode].filter(Boolean);
  const textQuery = [streetWithNumber, neighborhood, cityAndState].filter(Boolean).join(", ");

  const rawLat = address.lat ?? address.pivot?.lat;
  const rawLng = address.lng ?? address.pivot?.lng;
  const hasCoords =
    rawLat != null &&
    rawLng != null &&
    String(rawLat).trim() !== "" &&
    String(rawLng).trim() !== "" &&
    !Number.isNaN(Number(rawLat)) &&
    !Number.isNaN(Number(rawLng));

  const mapQuery = hasCoords ? `${String(rawLat).trim()},${String(rawLng).trim()}` : textQuery;
  const mapUrl = mapQuery ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}` : "";

  return {
    lines,
    mapQuery,
    mapUrl,
    lat: hasCoords ? Number(rawLat) : null,
    lng: hasCoords ? Number(rawLng) : null,
  };
}

function formatCapacity(capacity) {
  const number = Number(capacity);
  if (!number || number < 1) return "";
  return `${number.toLocaleString("pt-BR")} ${number === 1 ? "pessoa" : "pessoas"}`;
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
}

function formatPhone(phone) {
  if (!phone) return "";
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return String(phone);
}

function formatCnpj(cnpj) {
  if (!cnpj) return "";
  const digits = String(cnpj).replace(/\D/g, "");
  if (digits.length === 14) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
  }
  return String(cnpj);
}

function formatEstablishment(responseData) {
  let raw = responseData?.data;
  if (Array.isArray(raw)) raw = raw[0];
  if (!raw) return null;

  const statusKey = getStatusKey(raw.status);
  const rawStatus = String(raw.status ?? "").trim();
  const address = formatAddress(raw.address);
  const rawAddressObj = Array.isArray(raw.address) ? raw.address[0] : raw.address;
  const neighborhood =
    rawAddressObj && typeof rawAddressObj === "object"
      ? [rawAddressObj.neighborhood, rawAddressObj.city].filter(Boolean).join(" · ")
      : "";
  const info = raw.info;

  const whatsappRaw = info?.whatsapp || "";
  const whatsappDigits = String(whatsappRaw).replace(/\D/g, "");
  const whatsappUrl =
    whatsappDigits.length >= 10
      ? `https://wa.me/${whatsappDigits.startsWith("55") ? whatsappDigits : `55${whatsappDigits}`}`
      : "";

  const comercialPhoneRaw = info?.comercial_phone || info?.commercial_phone || "";
  const phoneDigits = String(comercialPhoneRaw).replace(/\D/g, "");
  const comercialPhoneUrl = phoneDigits ? `tel:${phoneDigits}` : "";

  const websiteRaw = info?.website || "";
  const websiteUrl = toSafeUrl(websiteRaw);

  return {
    id: raw.id,
    name: String(raw.name ?? "").trim() || "Estabelecimento sem nome",
    statusKey: statusKey,
    statusLabel: statusKey === "other" && rawStatus ? rawStatus : STATUS_INFO[statusKey].label,
    capacity: formatCapacity(raw.capacity),
    neighborhood,
    addressLines: address.lines,
    mapQuery: address.mapQuery,
    mapUrl: address.mapUrl,
    latitude: address.lat,
    longitude: address.lng,
    categories: getNames(raw.categories),
    infrastructures: getNames(raw.infrastructures),
    photos: getPhotos(raw.images),
    socialLinks: getSocialLinks(raw.social_medias),
    updatedAtText: formatDate(raw.updated_at),
    updatedAtRaw: raw.updated_at ?? "",
    description: String(info?.description || raw.description || "").trim(),
    whatsapp: formatPhone(whatsappRaw),
    whatsappUrl,
    comercialPhone: formatPhone(comercialPhoneRaw),
    comercialPhoneUrl,
    website: websiteRaw,
    websiteUrl,
    cnpj: formatCnpj(info?.cnpj),
    responsibleName: raw.user?.name || "",
    user_id: raw.user_id,
    reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
  };
}

function getErrorType(error) {
  const code = error?.response?.status;
  if (code === 404) return "notfound";
  if (code === 403) return "forbidden";
  if (code === 401) return "session";
  return "network";
}

const ERROR_MESSAGES = {
  notfound: {
    title: "Estabelecimento não encontrado",
    text: "Ele pode ter sido removido ou o endereço informado está incorreto.",
  },
  forbidden: {
    title: "Acesso restrito",
    text: "Você não possui autorização para visualizar os detalhes deste estabelecimento.",
  },
  session: {
    title: "Sua sessão expirou",
    text: "Por favor, entre novamente na plataforma para visualizar este estabelecimento.",
  },
  network: {
    title: "Não foi possível conectar ao servidor",
    text: "Verifique sua conexão ou tente novamente em instantes.",
  },
};


/* ==========================================================================
   5. COMPONENTES VISUAIS
   ========================================================================== */

function StatusBadge({ statusKey, label }) {
  const icon = STATUS_INFO[statusKey].icon;

  return (
    <span className="det-badge" data-tone={statusKey}>
      <span className="det-sr-only">Status: </span>
      {icon && <Icon name={icon} size={14} />}
      {label}
    </span>
  );
}

function PhotoGallery({ photos, name }) {
  const [current, setCurrent] = useState(0);
  const [brokenPhotos, setBrokenPhotos] = useState([]);

  const validPhotos = photos.filter((photo) => !brokenPhotos.includes(photo));

  function markAsBroken(photo) {
    setBrokenPhotos((prev) => [...prev, photo]);
  }

  if (validPhotos.length === 0) {
    return (
      <div className="det-gallery det-gallery--empty">
        <Icon name="image" size={32} />
        <span>Este estabelecimento ainda não possui fotos cadastradas</span>
      </div>
    );
  }

  const index = Math.min(current, validPhotos.length - 1);
  const lastIndex = validPhotos.length - 1;

  function showPrevious() {
    setCurrent(index === 0 ? lastIndex : index - 1);
  }

  function showNext() {
    setCurrent(index === lastIndex ? 0 : index + 1);
  }

  return (
    <div>
      <div className="det-gallery">
        <img
          key={validPhotos[index]}
          src={validPhotos[index]}
          alt={`${name}, foto ${index + 1} de ${validPhotos.length}`}
          onError={() => markAsBroken(validPhotos[index])}
        />

        {validPhotos.length > 1 && (
          <>
            <button
              type="button"
              className="det-gallery__arrow det-gallery__arrow--previous"
              onClick={showPrevious}
              aria-label="Foto anterior"
            >
              <Icon name="chevron-left" size={20} />
            </button>
            <button
              type="button"
              className="det-gallery__arrow det-gallery__arrow--next"
              onClick={showNext}
              aria-label="Próxima foto"
            >
              <Icon name="chevron-right" size={20} />
            </button>
            <span className="det-gallery__count" aria-live="polite">
              <span aria-hidden="true">
                {index + 1}/{validPhotos.length}
              </span>
              <span className="det-sr-only">
                Foto {index + 1} de {validPhotos.length}
              </span>
            </span>
          </>
        )}
      </div>

      {validPhotos.length > 1 && (
        <div className="det-thumbs">
          {validPhotos.map((photo, photoIndex) => (
            <button
              key={photo}
              type="button"
              className={photoIndex === index ? "det-thumb det-thumb--active" : "det-thumb"}
              onClick={() => setCurrent(photoIndex)}
              aria-label={`Ver foto ${photoIndex + 1}`}
              aria-current={photoIndex === index ? "true" : undefined}
            >
              <img src={photo} alt="" loading="lazy" onError={() => markAsBroken(photo)} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ErrorMessage({ errorType, onRetry }) {
  const message = ERROR_MESSAGES[errorType] || ERROR_MESSAGES.network;

  return (
    <div className="det-message" role="alert">
      <div className="det-message__icon">
        <Icon name="alert" size={28} />
      </div>
      <h2>{message.title}</h2>
      <p>{message.text}</p>

      <div className="det-message__actions">
        {errorType === "network" && (
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            Tentar novamente
          </button>
        )}
        <Link to={LIST_PATH} className="btn-app btn-app--secondary">
          Voltar para meus estabelecimentos
        </Link>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div role="status">
      <span className="det-sr-only">Carregando informações do estabelecimento…</span>

      <div className="det-layout" aria-hidden="true">
        <div className="det-main">
          <div className="det-skeleton det-skeleton--photo" />
          <div className="det-skeleton det-skeleton--panel" />
          <div className="det-skeleton det-skeleton--panel" />
        </div>
        <div className="det-skeleton det-skeleton--side" />
      </div>
    </div>
  );
}


/* ==========================================================================
   6. PÁGINA PRINCIPAL
   ========================================================================== */

function normalizeIsoTimestamp(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return text.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
}

function getArtistAvatarFromApi(artist) {
  const artistImages = Array.isArray(artist?.images) ? artist.images : [];
  const userImages = Array.isArray(artist?.user?.images) ? artist.user.images : [];
  const avatar =
    userImages.find((img) => img?.type === "avatar") ??
    artistImages.find((img) => img?.type === "avatar") ??
    artistImages[0] ??
    userImages[0] ??
    null;
  return avatar ? getPhotoUrl(avatar) : "";
}

function mapApiEventToCard(raw, fallbackLocation = "") {
  const numericValue = Number(raw?.value ?? 0);
  const isFree = !numericValue || numericValue <= 0;
  const firstImage = Array.isArray(raw?.images) ? raw.images[0] : null;
  const imageUrl = firstImage ? getPhotoUrl(firstImage) : "";
  const artists = Array.isArray(raw?.artists)
    ? raw.artists.map((artist) => ({
        id: artist?.user_id ?? artist?.id,
        name: String(artist?.artistic_name ?? artist?.name ?? "Artista").trim(),
        avatar: getArtistAvatarFromApi(artist),
      }))
    : [];

  return {
    id: raw.id,
    titulo: String(raw.name ?? "").trim() || "Evento sem nome",
    descricao: String(raw.description ?? "").trim(),
    imagem: imageUrl,
    dataHora: normalizeIsoTimestamp(raw.start_time),
    dataFim: normalizeIsoTimestamp(raw.end_time),
    preco: isFree
      ? { tipo: "gratuito", type: "free", valor: 0 }
      : { tipo: "pago", type: "paid", valor: numericValue },
    ratingAvg: raw.reviews_avg_rating != null ? Math.round(Number(raw.reviews_avg_rating) * 10) / 10 : null,
    ratingCount: Number(raw.reviews_count ?? 0),
    local: {
      bairro: fallbackLocation,
    },
    artists,
  };
}

function EventsCarouselSection({
  id,
  title,
  description,
  events,
  loading,
  error,
  emptyText,
  onSelectEvent,
  onDeleteEvent,
  establishmentId,
  canEdit = false,
  isPast = false,
}) {
  const headingId = `det-events-${id}-title`;

  return (
    <section className="det-panel det-events-panel" aria-labelledby={headingId}>
      <div className="det-events-panel__head">
        <div>
          <h2 id={headingId}>{title}</h2>
          {description && <p className="det-events-panel__desc">{description}</p>}
        </div>
        {!loading && !error && (
          <span className="det-events-count">
            {events.length} {events.length === 1 ? "evento" : "eventos"}
          </span>
        )}
      </div>

      {loading ? (
        <div className="det-events-skeleton" role="status">
          <span className="det-sr-only">Carregando eventos…</span>
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="event-card-skeleton det-events-skeleton__card" aria-hidden="true">
              <div className="skeleton-image" />
              <div className="skeleton-line" />
              <div className="skeleton-line short" />
            </div>
          ))}
        </div>
      ) : error ? (
        <p className="det-muted det-events-empty">Não foi possível carregar os eventos agora.</p>
      ) : events.length === 0 ? (
        <p className="det-muted det-events-empty">{emptyText}</p>
      ) : (
        <Carousel ariaLabel={title}>
          {events.map((eventItem) => (
            <div
              key={eventItem.id}
              className={`det-event-slide${isPast ? " det-event-card--past" : ""}`}
            >
              <EventCard
                event={eventItem}
                onClick={() => onSelectEvent?.(eventItem)}
              />
              {canEdit && (
                <div className="det-event-actions">
                  <Link
                    to={`/venues/${establishmentId}/events/edit/${eventItem.id}`}
                    className="btn-app btn-app--secondary det-event-edit-btn"
                  >
                    Editar evento
                  </Link>
                  <button
                    type="button"
                    className="det-event-delete-btn"
                    onClick={() => onDeleteEvent?.(eventItem, isPast)}
                  >
                    Excluir
                  </button>
                </div>
              )}
            </div>
          ))}
        </Carousel>
      )}
    </section>
  );
}

export default function EstablishmentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const modal = useModal();
  const toast = useToast();

  const [establishment, setEstablishment] = useState(null);
  const [deletingEstablishment, setDeletingEstablishment] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllInfra, setShowAllInfra] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorType, setErrorType] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [eventsState, setEventsState] = useState({
    active: [],
    inactive: [],
    loading: true,
    error: false,
  });

  async function handleDeleteEvent(eventItem, isPast) {
    if (!eventItem?.id) return;
    const confirmed = await modal.confirm({
      type: "warning",
      title: "Excluir evento?",
      message: `Deseja mesmo excluir o evento "${eventItem.titulo || eventItem.name || ""}"? Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir evento",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    try {
      await api.delete(`/events/${eventItem.id}`);
      setEventsState((prev) => ({
        ...prev,
        active: isPast ? prev.active : prev.active.filter((item) => item.id !== eventItem.id),
        inactive: isPast ? prev.inactive.filter((item) => item.id !== eventItem.id) : prev.inactive,
      }));
      toast.success({ title: "Evento excluído", message: "O evento foi removido com sucesso." });
    } catch (error) {
      console.error("Erro ao excluir evento:", error);
      toast.error({
        title: "Erro ao excluir evento",
        message: error?.response?.data?.message || "Não foi possível excluir o evento agora.",
      });
    }
  }

  async function handleDeleteEstablishment() {
    if (!establishment?.id || deletingEstablishment) return;
    const confirmed = await modal.confirm({
      type: "warning",
      title: "Excluir estabelecimento?",
      message: `Deseja mesmo excluir "${establishment.name}"? Todos os eventos e fotos vinculados também serão removidos. Esta ação não pode ser desfeita.`,
      confirmLabel: "Excluir estabelecimento",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    setDeletingEstablishment(true);
    try {
      await api.delete(`/establishments/${establishment.id}`);
      toast.success({
        title: "Estabelecimento excluído",
        message: "O estabelecimento foi removido com sucesso.",
      });
      navigate(LIST_PATH, { replace: true });
    } catch (error) {
      console.error("Erro ao excluir estabelecimento:", error);
      toast.error({
        title: "Erro ao excluir estabelecimento",
        message: error?.response?.data?.message || "Não foi possível excluir o estabelecimento agora.",
      });
    } finally {
      setDeletingEstablishment(false);
    }
  }

  let user_id = null;
  try {
    user_id = JSON.parse(localStorage.getItem("user") || "null")?.id ?? null;
  } catch {
    user_id = null;
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadEstablishment() {
      setLoading(true);
      setErrorType("");

      try {
        const response = await api.get(getEstablishmentUrl(id), {
          signal: controller.signal,
        });

        const data = formatEstablishment(response.data);

        if (data) {
          setEstablishment(data);
        } else {
          setErrorType("notfound");
        }
      } catch (error) {
        if (
          error?.code === "ERR_CANCELED" ||
          error?.name === "CanceledError" ||
          error?.name === "AbortError"
        ) {
          return;
        }
        console.error("Falha ao carregar o estabelecimento:", error);
        setErrorType(getErrorType(error));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadEstablishment();

    return () => {
      controller.abort();
    };
  }, [id, attempt]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadEvents() {
      setEventsState((prev) => ({ ...prev, loading: true, error: false }));

      try {
        const [activeRes, inactiveRes] = await Promise.all([
          api.get(getActiveEventsUrl(id), { signal: controller.signal }),
          api.get(getInactiveEventsUrl(id), { signal: controller.signal }),
        ]);

        const activeList = Array.isArray(activeRes.data?.data) ? activeRes.data.data : [];
        const inactiveList = Array.isArray(inactiveRes.data?.data) ? inactiveRes.data.data : [];

        setEventsState({
          active: activeList,
          inactive: inactiveList,
          loading: false,
          error: false,
        });
      } catch (error) {
        if (
          error?.code === "ERR_CANCELED" ||
          error?.name === "CanceledError" ||
          error?.name === "AbortError"
        ) {
          return;
        }
        console.error("Falha ao carregar eventos do estabelecimento:", error);
        setEventsState({ active: [], inactive: [], loading: false, error: true });
      }
    }

    loadEvents();

    return () => {
      controller.abort();
    };
  }, [id, attempt]);

  let content = null;

  if (loading) {
    content = <LoadingSkeleton />;
  } else if (errorType) {
    content = <ErrorMessage errorType={errorType} onRetry={() => setAttempt((prev) => prev + 1)} />;
  } else if (establishment) {
    const hasContacts =
      Boolean(establishment.whatsapp) ||
      Boolean(establishment.comercialPhone) ||
      Boolean(establishment.website);

    content = (
      <div className="det-layout" data-tone={establishment.statusKey}>
        {/* ---------- Coluna principal ---------- */}
        <div className="det-main">
          <PhotoGallery photos={establishment.photos} name={establishment.name} />

          {/* Sobre o espaço (se preenchido) */}
          {establishment.description && (
            <section className="det-panel" aria-labelledby="det-desc-title">
              <h2 id="det-desc-title">Sobre o espaço</h2>
              <p className="det-description">{establishment.description}</p>
            </section>
          )}

          {/* Informações do espaço */}
          <section className="det-panel" aria-labelledby="det-info-title">
            <h2 id="det-info-title">Informações do espaço</h2>

            <dl className="det-info">
              <div>
                <dt>Endereço</dt>
                <dd>
                  {establishment.addressLines.length === 0 && (
                    <span className="det-muted">Endereço não informado</span>
                  )}
                  {establishment.addressLines.map((line, lineIndex) => (
                    <span key={lineIndex} className="det-address-line">
                      {line}
                    </span>
                  ))}

                  {establishment.mapUrl && (
                    <a
                      className="det-link"
                      href={establishment.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Ver endereço no Google Maps (abre em nova aba)"
                    >
                      Ver no mapa
                      <Icon name="external" size={14} />
                    </a>
                  )}
                </dd>
              </div>

              <div>
                <dt>Capacidade estimada</dt>
                <dd>
                  {establishment.capacity || (
                    <span className="det-muted">Capacidade não informada</span>
                  )}
                </dd>
              </div>

              <div>
                <dt>Categorias artísticas e culturais</dt>
                <dd>
                  {establishment.categories.length === 0 && (
                    <span className="det-muted">Nenhuma categoria informada</span>
                  )}
                  <ul className="det-tags">
                    {(showAllCategories
                      ? establishment.categories
                      : establishment.categories.slice(0, 5)
                    ).map((category) => (
                      <li key={category} className="det-tag">
                        {category}
                      </li>
                    ))}
                    {establishment.categories.length > 5 && (
                      <li>
                        <button
                          type="button"
                          className="det-tag det-tag--toggle"
                          aria-expanded={showAllCategories}
                          onClick={() => setShowAllCategories((prev) => !prev)}
                        >
                          {showAllCategories
                            ? "Mostrar menos"
                            : `Mostrar mais (+${establishment.categories.length - 5})`}
                        </button>
                      </li>
                    )}
                  </ul>
                </dd>
              </div>
            </dl>
          </section>

          {/* Infraestrutura */}
          <section className="det-panel" aria-labelledby="det-infra-title">
            <h2 id="det-infra-title">Infraestrutura</h2>

            {establishment.infrastructures.length === 0 && (
              <p className="det-muted">Nenhum item de infraestrutura cadastrado.</p>
            )}
            <ul className="det-chips">
              {(showAllInfra
                ? establishment.infrastructures
                : establishment.infrastructures.slice(0, 5)
              ).map((item) => (
                <li key={item} className="det-chip">
                  {item}
                </li>
              ))}
              {establishment.infrastructures.length > 5 && (
                <li>
                  <button
                    type="button"
                    className="det-chip det-chip--toggle"
                    aria-expanded={showAllInfra}
                    onClick={() => setShowAllInfra((prev) => !prev)}
                  >
                    {showAllInfra
                      ? "Mostrar menos"
                      : `Mostrar mais (+${establishment.infrastructures.length - 5})`}
                  </button>
                </li>
              )}
            </ul>
          </section>

          {/* Canais de contato & Atendimento */}
          {hasContacts && (
            <section className="det-panel" aria-labelledby="det-contact-title">
              <h2 id="det-contact-title">Canais de contato & Atendimento</h2>

              <div className="det-contact-grid">
                {establishment.whatsapp && (
                  <a
                    href={establishment.whatsappUrl || undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="det-contact-card det-contact-card--interactive"
                    aria-label={`Conversar no WhatsApp com ${establishment.name}`}
                  >
                    <div className="det-contact-icon">
                      <Icon name="message-circle" size={18} />
                    </div>
                    <div className="det-contact-info">
                      <span className="det-contact-label">WhatsApp</span>
                      <span className="det-contact-value">{establishment.whatsapp}</span>
                    </div>
                  </a>
                )}

                {establishment.comercialPhone && (
                  <a
                    href={establishment.comercialPhoneUrl || undefined}
                    className="det-contact-card det-contact-card--interactive"
                    aria-label={`Ligar para ${establishment.comercialPhone}`}
                  >
                    <div className="det-contact-icon">
                      <Icon name="phone" size={18} />
                    </div>
                    <div className="det-contact-info">
                      <span className="det-contact-label">Telefone comercial</span>
                      <span className="det-contact-value">{establishment.comercialPhone}</span>
                    </div>
                  </a>
                )}

                {establishment.website && (
                  <a
                    href={establishment.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="det-contact-card det-contact-card--interactive"
                    aria-label={`Acessar website oficial de ${establishment.name}`}
                  >
                    <div className="det-contact-icon">
                      <Icon name="globe" size={18} />
                    </div>
                    <div className="det-contact-info">
                      <span className="det-contact-label">Website oficial</span>
                      <span className="det-contact-value">{establishment.website}</span>
                    </div>
                  </a>
                )}
              </div>
            </section>
          )}

          {/* Redes sociais */}
          <section className="det-panel" aria-labelledby="det-social-title">
            <h2 id="det-social-title">Redes sociais</h2>

            {establishment.socialLinks.length === 0 && (
              <p className="det-muted">Nenhuma rede social informada.</p>
            )}
            <ul className="det-social">
              {establishment.socialLinks.map((link) => (
                <li key={link.url}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${link.label} (abre em nova aba)`}
                  >
                    {link.label}
                    <Icon name="external" size={14} />
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {/* Próximos eventos */}
          <EventsCarouselSection
            id="active"
            title="Próximos eventos"
            description="Eventos em andamento e programados para este espaço."
            events={eventsState.active.map((item) =>
              mapApiEventToCard(item, establishment.neighborhood),
            )}
            loading={eventsState.loading}
            error={eventsState.error}
            emptyText="Nenhum evento ativo ou programado no momento."
            establishmentId={establishment.id}
            canEdit={user_id !== null && String(user_id) === String(establishment.user_id)}
            onSelectEvent={(eventItem) => navigate(`/venues/${establishment.id}/events/${eventItem.id}`)}
            onDeleteEvent={handleDeleteEvent}
          />

          {/* Eventos anteriores */}
          <EventsCarouselSection
            id="past"
            title="Eventos anteriores"
            description="Confira o histórico de eventos que já aconteceram por aqui."
            events={eventsState.inactive.map((item) =>
              mapApiEventToCard(item, establishment.neighborhood),
            )}
            loading={eventsState.loading}
            error={eventsState.error}
            emptyText="Nenhum evento anterior registrado para este local."
            establishmentId={establishment.id}
            canEdit={user_id !== null && String(user_id) === String(establishment.user_id)}
            onSelectEvent={(eventItem) => navigate(`/venues/${establishment.id}/events/${eventItem.id}`)}
            onDeleteEvent={handleDeleteEvent}
            isPast
          />

          {/* Avaliações */}
          <section className="det-panel" aria-labelledby="det-review-title">
            <h2 id="det-review-title">Avaliações</h2>
            <ReviewList
              reviews={establishment.reviews}
              variant="light"
              onDeleteReview={(deletedId) => {
                setEstablishment((prev) =>
                  prev
                    ? { ...prev, reviews: (prev.reviews ?? []).filter((r) => r.id !== deletedId) }
                    : prev,
                );
              }}
            />
            {user_id !== null && String(user_id) === String(establishment.user_id) ? (
              <p className="det-muted">
                Você é o responsável por este estabelecimento e não pode avaliá-lo.
              </p>
            ) : (
              <ReviewForm
                variant="light"
                targetType="establishment"
                targetId={establishment.id}
                title="Avalie este estabelecimento"
                subtitle="Deixe sua nota, comente sobre o atendimento e estrutura e anexe fotos do espaço."
                placeholder="Como foi sua visita a este espaço cultural?"
                buttonLabel="Enviar avaliação"
                alreadyReviewed={
                  user_id !== null &&
                  Array.isArray(establishment.reviews) &&
                  establishment.reviews.some(
                    (r) => String(r?.reviewer_id ?? r?.user?.id ?? "") === String(user_id),
                  )
                }
                onSuccess={(created) => {
                  if (!created) return;
                  setEstablishment((prev) =>
                    prev ? { ...prev, reviews: [created, ...(prev.reviews ?? [])] } : prev,
                  );
                }}
              />
            )}
          </section>
        </div>

        {/* ---------- Coluna lateral ---------- */}
        <aside className="det-aside">
          {user_id === establishment.user_id && (
            <section className="det-panel det-panel--event-cta" aria-labelledby="det-event-cta-title">
              <div className="det-event-cta__badge">
                <Icon name="calendar" size={16} />
                Programação do espaço
              </div>
              <h2 id="det-event-cta-title">Marcar um Evento</h2>
              <p>
                Divulgue shows, oficinas, exposições ou encontros culturais que vão acontecer neste local.
              </p>
              <Link
                to={`/venues/${establishment.id}/events/new`}
                className="btn btn-primary det-event-cta__btn"
              >
                <Icon name="calendar" size={16} />
                Marcar um Evento
              </Link>
            </section>
          )}

          <section className="det-panel det-panel--status" aria-labelledby="det-status-title">
            <h2 id="det-status-title">Situação do cadastro</h2>
            <p>{STATUS_INFO[establishment.statusKey].text}</p>

            {establishment.responsibleName && (
              <p className="det-updated">
                <strong>Responsável:</strong> {establishment.responsibleName}
              </p>
            )}

            {establishment.updatedAtText && (
              <p className="det-updated">
                Atualizado em <time dateTime={establishment.updatedAtRaw}>{establishment.updatedAtText}</time>
              </p>
            )}
            {user_id === establishment.user_id && (
              <div className="div-edit">
                <Link to={`/venues/edit/${establishment.id}`} className="btn btn-primary">
                  Editar meu Local
                </Link>
                <button
                  type="button"
                  className="det-event-delete-btn"
                  onClick={handleDeleteEstablishment}
                  disabled={deletingEstablishment}
                >
                  {deletingEstablishment ? "Excluindo…" : "Excluir estabelecimento"}
                </button>
              </div>
            )}
          </section>
        </aside>
      </div>
    );
  }

  const loadedEstablishment = !loading && !errorType ? establishment : null;

  useEffect(() => {
    document.title = loadedEstablishment ? `${loadedEstablishment.name} — CenaViva` : "Estabelecimento — CenaViva";
  }, [loadedEstablishment]);

  return (
    <div className="det-page">
      {/* Faixa superior escura */}
      <header className="det-hero">
        <div className="det-container">
          <Link to={LIST_PATH} className="det-back">
            <Icon name="arrow-left" size={16} />
            Voltar para meus estabelecimentos
          </Link>

          <div className="det-hero__title">
            <h1>{loadedEstablishment ? loadedEstablishment.name : "Detalhes do estabelecimento"}</h1>
            {loadedEstablishment && (
              <StatusBadge statusKey={loadedEstablishment.statusKey} label={loadedEstablishment.statusLabel} />
            )}
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <div className="det-content" aria-busy={loading}>
        <div className="det-container">{content}</div>
      </div>
    </div>
  );
}