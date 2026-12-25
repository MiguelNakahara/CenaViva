import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../../services/api";
import { useModal } from "../../../feedback/context/ModalContext";
import { useToast } from "../../../feedback/context/ToastContext";
import Carousel from "../../../components/Carousel";
import ReviewForm, { ReviewList } from "../../../components/Review/ReviewForm";
import "./EstablishmentDetails.css";
import "./EventDetails.css";

const LIST_PATH = "/venues";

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
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </>
  ),
  check: (
    <>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </>
  ),
  pin: (
    <>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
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

function getApiOrigin() {
  try {
    return new URL(api.defaults.baseURL).origin;
  } catch {
    return "";
  }
}

const API_ORIGIN = getApiOrigin();

function getPhotoUrl(image) {
  const path = typeof image === "string" ? image : (image?.url ?? image?.path ?? image?.image_url);
  if (!path) return "";
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const cleanPath = String(path).replace(/^\/+/, "");
  const storagePath = cleanPath.startsWith("storage/") ? cleanPath : `storage/${cleanPath}`;
  return `${API_ORIGIN}/${storagePath}`;
}

function getArtistAvatarUrl(artist) {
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

function getInitials(name) {
  const words = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

function getLoggedUserId() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null")?.id ?? null;
  } catch {
    return null;
  }
}

function normalizeIsoTimestamp(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return text.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
}

function formatDateTime(raw) {
  const normalized = normalizeIsoTimestamp(raw);
  if (!normalized) return "";
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "";
  const datePart = date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
  const timePart = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
  return `${datePart} às ${timePart}`;
}

function formatPrice(value) {
  const num = Number(value ?? 0);
  if (!num || num <= 0 || Number.isNaN(num)) return "Entrada gratuita";
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatAddress(rawAddress) {
  const address = Array.isArray(rawAddress) ? rawAddress[0] : rawAddress;
  if (!address || typeof address !== "object") {
    return { lines: [], mapUrl: "" };
  }

  const number = address.number ?? address.pivot?.number;
  const rawComplement = String(address.complement ?? address.pivot?.complement ?? "").trim();
  const isCepRange = /^(de\s+\d+|at[eé]\s+\d+|lado\s+(par|[ií]mpar)|-\s*at[eé]|-\s*de\s+\d+)/i.test(rawComplement);
  const complement = isCepRange ? "" : rawComplement;
  const streetLine = [address.street, number, complement].filter(Boolean).join(", ");
  const neighborhood = address.neighborhood;
  const cityState = [address.city, address.abbreviation_state || address.state]
    .filter(Boolean)
    .join(" - ");

  const rawPostal = address.postal_code ?? address.zip_code;
  let zipCode = "";
  if (rawPostal !== undefined && rawPostal !== null && String(rawPostal).trim() !== "") {
    const digits = String(rawPostal).replace(/\D/g, "");
    const padded = digits.length > 0 && digits.length <= 8 ? digits.padStart(8, "0") : digits;
    zipCode = padded.length === 8 ? `CEP ${padded.slice(0, 5)}-${padded.slice(5)}` : `CEP ${rawPostal}`;
  }

  const lines = [streetLine, neighborhood, cityState, zipCode].filter(Boolean);
  const rawLat = address.lat ?? address.pivot?.lat;
  const rawLng = address.lng ?? address.pivot?.lng;
  const hasCoords =
    rawLat != null &&
    rawLng != null &&
    String(rawLat).trim() !== "" &&
    String(rawLng).trim() !== "" &&
    !Number.isNaN(Number(rawLat)) &&
    !Number.isNaN(Number(rawLng));

  const query = hasCoords
    ? `${String(rawLat).trim()},${String(rawLng).trim()}`
    : [streetLine, neighborhood, cityState].filter(Boolean).join(", ");
  const mapUrl = query
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
    : "";

  return { lines, mapUrl };
}

function getEventStatus(startRaw, endRaw) {
  const now = Date.now();
  const start = new Date(normalizeIsoTimestamp(startRaw)).getTime();
  const end = new Date(normalizeIsoTimestamp(endRaw)).getTime();

  if (!Number.isNaN(end) && end < now) {
    return {
      tone: "inactive",
      label: "Encerrado",
      icon: "clock",
      text: "Este evento já aconteceu.",
    };
  }
  if (!Number.isNaN(start) && !Number.isNaN(end) && start <= now && end >= now) {
    return {
      tone: "approved",
      label: "Em andamento",
      icon: "check",
      text: "Este evento está acontecendo agora.",
    };
  }
  return {
    tone: "approved",
    label: "Programado",
    icon: "calendar",
    text: "Evento confirmado e aberto na programação do espaço.",
  };
}

function formatEvent(responseData) {
  const raw = responseData?.data;
  if (!raw || typeof raw !== "object") return null;

  const establishment = raw.establishment && typeof raw.establishment === "object" ? raw.establishment : {};
  const address = formatAddress(establishment.address);
  const photos = (Array.isArray(raw.images) ? raw.images : [])
    .map((img) => getPhotoUrl(img))
    .filter(Boolean);

  const artists = (Array.isArray(raw.artists) ? raw.artists : [])
    .map((artist) => {
      const id = artist?.user_id ?? artist?.id;
      if (id === undefined || id === null) return null;
      const categories = (Array.isArray(artist?.categories) ? artist.categories : [])
        .map((cat) => (typeof cat === "string" ? cat : cat?.name))
        .filter(Boolean)
        .slice(0, 2)
        .join(" / ");
      return {
        id,
        name: String(artist?.artistic_name ?? artist?.name ?? "Artista").trim(),
        category: categories,
        avatar: getArtistAvatarUrl(artist),
      };
    })
    .filter(Boolean);

  const status = getEventStatus(raw.start_time, raw.end_time);

  return {
    id: raw.id,
    name: String(raw.name ?? "").trim() || "Evento sem nome",
    description: String(raw.description ?? "").trim(),
    valueLabel: formatPrice(raw.value),
    isFree: !Number(raw.value ?? 0) || Number(raw.value ?? 0) <= 0,
    startLabel: formatDateTime(raw.start_time),
    endLabel: formatDateTime(raw.end_time),
    startRaw: normalizeIsoTimestamp(raw.start_time),
    endRaw: normalizeIsoTimestamp(raw.end_time),
    photos,
    artists,
    status,
    establishmentId: raw.establishment_id ?? establishment.id ?? null,
    establishmentName: String(establishment.name ?? "").trim() || "Estabelecimento",
    establishmentOwnerId: establishment.user_id ?? null,
    addressLines: address.lines,
    mapUrl: address.mapUrl,
    reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
  };
}

function PhotoGallery({ photos, name }) {
  const [current, setCurrent] = useState(0);
  const [brokenPhotos, setBrokenPhotos] = useState([]);

  const validPhotos = photos.filter((photo) => !brokenPhotos.includes(photo));

  if (validPhotos.length === 0) {
    return (
      <div className="det-gallery det-gallery--empty">
        <Icon name="image" size={32} />
        <span>Este evento ainda não possui imagens cadastradas</span>
      </div>
    );
  }

  const index = Math.min(current, validPhotos.length - 1);
  const lastIndex = validPhotos.length - 1;

  return (
    <div>
      <div className="det-gallery">
        <img
          key={validPhotos[index]}
          src={validPhotos[index]}
          alt={`${name}, imagem ${index + 1} de ${validPhotos.length}`}
          onError={() => setBrokenPhotos((prev) => [...prev, validPhotos[index]])}
        />

        {validPhotos.length > 1 && (
          <>
            <button
              type="button"
              className="det-gallery__arrow det-gallery__arrow--previous"
              onClick={() => setCurrent(index === 0 ? lastIndex : index - 1)}
              aria-label="Imagem anterior"
            >
              <Icon name="chevron-left" size={20} />
            </button>
            <button
              type="button"
              className="det-gallery__arrow det-gallery__arrow--next"
              onClick={() => setCurrent(index === lastIndex ? 0 : index + 1)}
              aria-label="Próxima imagem"
            >
              <Icon name="chevron-right" size={20} />
            </button>
            <span className="det-gallery__count" aria-live="polite">
              <span aria-hidden="true">
                {index + 1}/{validPhotos.length}
              </span>
              <span className="det-sr-only">
                Imagem {index + 1} de {validPhotos.length}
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
              aria-label={`Ver imagem ${photoIndex + 1}`}
              aria-current={photoIndex === index ? "true" : undefined}
            >
              <img
                src={photo}
                alt=""
                loading="lazy"
                onError={() => setBrokenPhotos((prev) => [...prev, photo])}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ArtistCardSlide({ artist }) {
  const [failed, setFailed] = useState(false);
  const hasAvatar = Boolean(artist.avatar) && !failed;

  return (
    <Link
      to={`/portfolios/${artist.id}`}
      className="evd-artist-card"
      aria-label={`Ver portfólio de ${artist.name}`}
    >
      <div className="evd-artist-avatar">
        {hasAvatar ? (
          <img
            src={artist.avatar}
            alt={artist.name}
            loading="lazy"
            onError={() => setFailed(true)}
          />
        ) : (
          <span className="evd-artist-initials" aria-hidden="true">
            {getInitials(artist.name)}
          </span>
        )}
      </div>
      <h3>{artist.name}</h3>
      {artist.category && <span className="evd-artist-category">{artist.category}</span>}
    </Link>
  );
}

const ERROR_MESSAGES = {
  notfound: {
    title: "Evento não encontrado",
    text: "Ele pode ter sido removido ou o endereço informado está incorreto.",
  },
  network: {
    title: "Não foi possível carregar o evento",
    text: "Verifique sua conexão ou tente novamente em instantes.",
  },
};

export default function EventDetails() {
  const { establishmentId, eventId } = useParams();
  const navigate = useNavigate();
  const modal = useModal();
  const toast = useToast();
  const [eventData, setEventData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorType, setErrorType] = useState("");
  const [attempt, setAttempt] = useState(0);

  const userId = getLoggedUserId();

  useEffect(() => {
    const controller = new AbortController();

    async function loadEvent() {
      setLoading(true);
      setErrorType("");

      try {
        const response = await api.get(`/events/${eventId}`, {
          signal: controller.signal,
        });

        const formatted = formatEvent(response.data);
        if (formatted) {
          setEventData(formatted);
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
        console.error("Falha ao carregar evento:", error);
        setErrorType(error?.response?.status === 404 ? "notfound" : "network");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadEvent();

    return () => {
      controller.abort();
    };
  }, [eventId, attempt]);

  const resolvedEstId = eventData?.establishmentId ?? establishmentId;
  const backPath = resolvedEstId ? `/venues/${resolvedEstId}` : LIST_PATH;
  const canEdit =
    Boolean(eventData) &&
    userId !== null &&
    eventData.establishmentOwnerId !== null &&
    String(userId) === String(eventData.establishmentOwnerId);

  let content = null;

  if (loading) {
    content = (
      <div role="status">
        <span className="det-sr-only">Carregando informações do evento…</span>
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
  } else if (errorType) {
    const msg = ERROR_MESSAGES[errorType] || ERROR_MESSAGES.network;
    content = (
      <div className="det-message" role="alert">
        <div className="det-message__icon">
          <Icon name="alert" size={28} />
        </div>
        <h2>{msg.title}</h2>
        <p>{msg.text}</p>
        <div className="det-message__actions">
          {errorType === "network" && (
            <button type="button" className="btn btn-primary" onClick={() => setAttempt((prev) => prev + 1)}>
              Tentar novamente
            </button>
          )}
          <Link to={backPath} className="btn-app btn-app--secondary">
            Voltar ao estabelecimento
          </Link>
        </div>
      </div>
    );
  } else if (eventData) {
    content = (
      <div className="det-layout" data-tone={eventData.status.tone}>
        {/* ---------- Coluna principal ---------- */}
        <div className="det-main">
          <PhotoGallery photos={eventData.photos} name={eventData.name} />

          {/* Sobre o evento */}
          {eventData.description && (
            <section className="det-panel" aria-labelledby="evd-desc-title">
              <h2 id="evd-desc-title">Sobre o evento</h2>
              <p className="det-description">{eventData.description}</p>
            </section>
          )}

          {/* Informações do evento */}
          <section className="det-panel" aria-labelledby="evd-info-title">
            <h2 id="evd-info-title">Informações do evento</h2>

            <dl className="det-info">
              <div>
                <dt>Início</dt>
                <dd>
                  {eventData.startLabel ? (
                    <time dateTime={eventData.startRaw}>{eventData.startLabel}</time>
                  ) : (
                    <span className="det-muted">A confirmar</span>
                  )}
                </dd>
              </div>

              <div>
                <dt>Término</dt>
                <dd>
                  {eventData.endLabel ? (
                    <time dateTime={eventData.endRaw}>{eventData.endLabel}</time>
                  ) : (
                    <span className="det-muted">A confirmar</span>
                  )}
                </dd>
              </div>

              <div>
                <dt>Entrada</dt>
                <dd>
                  <span className={`evd-price-pill${eventData.isFree ? " evd-price-pill--free" : ""}`}>
                    {eventData.valueLabel}
                  </span>
                </dd>
              </div>

              <div>
                <dt>Local</dt>
                <dd>
                  <Link to={backPath} className="evd-est-link">
                    <Icon name="pin" size={15} />
                    {eventData.establishmentName}
                  </Link>
                  {eventData.addressLines.map((line, idx) => (
                    <span key={idx} className="det-address-line">
                      {line}
                    </span>
                  ))}
                  {eventData.mapUrl && (
                    <a
                      className="det-link"
                      href={eventData.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Ver no mapa
                      <Icon name="external" size={14} />
                    </a>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {/* Artistas participantes */}
          <section className="det-panel evd-artists-panel" aria-labelledby="evd-artists-title">
            <div className="det-events-panel__head">
              <div>
                <h2 id="evd-artists-title">Artistas participantes</h2>
                <p className="det-events-panel__desc">
                  Clique em um artista para acessar o portfólio completo.
                </p>
              </div>
              <span className="det-events-count">
                {eventData.artists.length} {eventData.artists.length === 1 ? "artista" : "artistas"}
              </span>
            </div>

            {eventData.artists.length === 0 ? (
              <p className="det-muted det-events-empty">
                Nenhum artista vinculado a este evento até o momento.
              </p>
            ) : (
              <Carousel ariaLabel="Artistas participantes">
                {eventData.artists.map((artist) => (
                  <ArtistCardSlide key={artist.id} artist={artist} />
                ))}
              </Carousel>
            )}
          </section>

          {/* Avaliações */}
          <section className="det-panel" aria-labelledby="evd-review-title">
            <h2 id="evd-review-title">Avaliações</h2>
            <ReviewList
              reviews={eventData.reviews}
              variant="light"
              onDeleteReview={(deletedId) => {
                setEventData((prev) =>
                  prev
                    ? { ...prev, reviews: (prev.reviews ?? []).filter((r) => r.id !== deletedId) }
                    : prev,
                );
              }}
            />
            {canEdit ? (
              <p className="det-muted">
                Você é o responsável por este evento e não pode avaliá-lo.
              </p>
            ) : (
              <ReviewForm
                variant="light"
                targetType="event"
                targetId={eventData.id}
                title="Avalie este evento"
                subtitle="Deixe sua nota, conte como foi sua experiência e anexe fotos do evento."
                placeholder="O que você achou da programação, organização e estrutura do evento?"
                buttonLabel="Enviar avaliação"
                alreadyReviewed={
                  userId !== null &&
                  Array.isArray(eventData.reviews) &&
                  eventData.reviews.some(
                    (r) => String(r?.reviewer_id ?? r?.user?.id ?? "") === String(userId),
                  )
                }
                onSuccess={(created) => {
                  if (!created) return;
                  setEventData((prev) =>
                    prev ? { ...prev, reviews: [created, ...(prev.reviews ?? [])] } : prev,
                  );
                }}
              />
            )}
          </section>
        </div>

        {/* ---------- Coluna lateral ---------- */}
        <aside className="det-aside">
          <section className="det-panel det-panel--status" aria-labelledby="evd-status-title">
            <h2 id="evd-status-title">Situação do evento</h2>
            <p>{eventData.status.text}</p>

            <p className="det-updated">
              <strong>Valor:</strong> {eventData.valueLabel}
            </p>
            <p className="det-updated">
              <strong>Artistas confirmados:</strong> {eventData.artists.length}
            </p>

            <div className="evd-aside-actions">
              <Link to={backPath} className="btn-app btn-app--secondary">
                Ver estabelecimento
              </Link>
              {canEdit && (
                <>
                  <Link
                    to={`/venues/${resolvedEstId}/events/edit/${eventData.id}`}
                    className="btn btn-primary"
                  >
                    Editar evento
                  </Link>
                  <button
                    type="button"
                    className="det-event-delete-btn"
                    onClick={async () => {
                      const confirmed = await modal.confirm({
                        type: "warning",
                        title: "Excluir evento?",
                        message: `Deseja mesmo excluir o evento "${eventData.name}"? Esta ação não pode ser desfeita.`,
                        confirmLabel: "Excluir evento",
                        cancelLabel: "Cancelar",
                      });
                      if (!confirmed) return;
                      try {
                        await api.delete(`/events/${eventData.id}`);
                        toast.success({
                          title: "Evento excluído",
                          message: "O evento foi removido com sucesso.",
                        });
                        navigate(backPath, { replace: true });
                      } catch (err) {
                        console.error("Erro ao excluir evento:", err);
                        toast.error({
                          title: "Erro ao excluir evento",
                          message:
                            err?.response?.data?.message || "Não foi possível excluir o evento agora.",
                        });
                      }
                    }}
                  >
                    Excluir evento
                  </button>
                </>
              )}
            </div>
          </section>
        </aside>
      </div>
    );
  }

  return (
    <div className="det-page evd-page">
      <header className="det-hero">
        <div className="det-container">
          <Link to={backPath} className="det-back">
            <Icon name="arrow-left" size={16} />
            {eventData ? `Voltar para ${eventData.establishmentName}` : "Voltar ao estabelecimento"}
          </Link>

          <div className="det-hero__title">
            <h1>{eventData && !loading && !errorType ? eventData.name : "Detalhes do evento"}</h1>
            {eventData && !loading && !errorType && (
              <span className="det-badge" data-tone={eventData.status.tone}>
                <Icon name={eventData.status.icon} size={14} />
                {eventData.status.label}
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="det-content" aria-busy={loading}>
        <div className="det-container">{content}</div>
      </div>
    </div>
  );
}
