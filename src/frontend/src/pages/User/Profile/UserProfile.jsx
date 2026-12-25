import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../../services/api";
import Carousel from "../../../components/Carousel";
import { toSafeUrl } from "../../../utils/safeUrl";
import "./Profile.css";
import "./UserProfile.css";

const TYPE_LABELS = {
  artist: "Artista",
  venue: "Proprietário de espaço",
  customer: "Cliente",
  admin: "Administrador",
};

const ICONS = {
  edit: (
    <>
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </>
  ),
  phone: (
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  ),
  message: (
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </>
  ),
  pin: (
    <>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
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
      className="prf-icon"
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

function getStorageUrl(image) {
  const path = typeof image === "string" ? image : (image?.url ?? image?.path ?? image?.image_url);
  if (!path) return "";
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const cleanPath = String(path).replace(/^\/+/, "");
  const storagePath = cleanPath.startsWith("storage/") ? cleanPath : `storage/${cleanPath}`;
  return `${API_ORIGIN}/${storagePath}`;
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

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatPhone(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return phone ? String(phone) : "";
}

function getTargetLink(review) {
  const targetId = review?.reviewable_id;
  if (!targetId) return "";
  if (review?.target_type === "establishment") return `/venues/${targetId}`;
  if (review?.target_type === "artist") return `/portfolios/${targetId}`;
  if (review?.target_type === "event" && review?.target_establishment_id) {
    return `/venues/${review.target_establishment_id}/events/${targetId}`;
  }
  return "";
}

function formatUserProfile(responseData) {
  const raw = responseData?.data ?? responseData?.user ?? responseData;
  if (!raw || typeof raw !== "object") return null;

  const userType = String(raw.user_type ?? "").toLowerCase().trim();
  const typeLabel = TYPE_LABELS[userType] || raw.user_type || "Usuário";

  const whatsappRaw = raw.whatsapp ?? "";
  const whatsappDigits = String(whatsappRaw).replace(/\D/g, "");
  const whatsappUrl =
    whatsappDigits.length >= 10
      ? `https://wa.me/${whatsappDigits.startsWith("55") ? whatsappDigits : `55${whatsappDigits}`}`
      : "";

  const phoneRaw = raw.commercial_phone ?? raw.business_phone ?? raw.comercial_phone ?? "";
  const phoneDigits = String(phoneRaw).replace(/\D/g, "");
  const phoneUrl = phoneDigits ? `tel:${phoneDigits}` : "";

  const websiteRaw = String(raw.website ?? "").trim();
  const websiteUrl = toSafeUrl(websiteRaw);

  const establishments = (Array.isArray(raw.establishments) ? raw.establishments : []).map((est) => {
    const rawAddress = Array.isArray(est.address) ? est.address[0] : est.address;
    const place =
      rawAddress && typeof rawAddress === "object"
        ? [rawAddress.neighborhood, rawAddress.city].filter(Boolean).join(" · ")
        : "";
    const firstImg = Array.isArray(est.images) ? est.images[0] : null;
    const categories = (Array.isArray(est.categories) ? est.categories : [])
      .map((cat) => (typeof cat === "string" ? cat : cat?.name))
      .filter(Boolean)
      .slice(0, 2)
      .join(" · ");

    return {
      id: est.id,
      name: String(est.name ?? "").trim() || "Estabelecimento",
      place,
      categories,
      coverUrl: firstImg ? getStorageUrl(firstImg) : "",
    };
  });

  const topReviews = (Array.isArray(raw.top_reviews) ? raw.top_reviews : []).map((rev) => ({
    id: rev.id,
    rating: Math.min(5, Math.max(0, Number(rev.rating ?? 0))),
    comment: String(rev.comment ?? "").trim(),
    dateText: formatDate(rev.created_at),
    dateRaw: rev.created_at ?? "",
    targetName: String(rev.target_name ?? "").trim(),
    targetLink: getTargetLink(rev),
    images: (Array.isArray(rev.images) ? rev.images : [])
      .map((img) => getStorageUrl(img))
      .filter(Boolean),
  }));

  return {
    id: raw.id,
    name: String(raw.name ?? "").trim() || "Usuário",
    userType,
    typeLabel,
    photoUrl: getStorageUrl(raw.profile_image),
    createdAtText: formatDate(raw.created_at),
    createdAtRaw: raw.created_at ?? "",
    whatsapp: formatPhone(whatsappRaw),
    whatsappUrl,
    phone: formatPhone(phoneRaw),
    phoneUrl,
    website: websiteRaw,
    websiteUrl,
    establishments,
    topReviews,
  };
}

function Avatar({ src, name }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        className="prf-avatar"
        src={src}
        alt={`Foto de perfil de ${name}`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div className="prf-avatar prf-avatar--initials" aria-hidden="true">
      {getInitials(name)}
    </div>
  );
}

function Stars({ value }) {
  const percent = (Math.min(5, Math.max(0, value)) / 5) * 100;

  return (
    <span className="uprf-stars" role="img" aria-label={`Nota ${value} de 5`}>
      <span className="uprf-stars__empty" aria-hidden="true">
        ★★★★★
      </span>
      <span className="uprf-stars__full" style={{ width: `${percent}%` }} aria-hidden="true">
        ★★★★★
      </span>
    </span>
  );
}

function EstablishmentSlide({ est }) {
  const [failed, setFailed] = useState(false);
  const hasCover = Boolean(est.coverUrl) && !failed;

  return (
    <Link to={`/venues/${est.id}`} className="uprf-est-card">
      <div className="uprf-est-cover">
        {hasCover ? (
          <img
            src={est.coverUrl}
            alt={est.name}
            loading="lazy"
            onError={() => setFailed(true)}
          />
        ) : (
          <div className="uprf-est-placeholder" aria-hidden="true">
            <Icon name="image" size={24} />
          </div>
        )}
      </div>
      <div className="uprf-est-body">
        {est.categories && <span className="uprf-est-cat">{est.categories}</span>}
        <h3>{est.name}</h3>
        {est.place && (
          <p className="uprf-est-place">
            <Icon name="pin" size={13} />
            {est.place}
          </p>
        )}
      </div>
    </Link>
  );
}

const ERROR_MESSAGES = {
  notfound: {
    title: "Usuário não encontrado",
    text: "Este perfil não existe ou não está disponível.",
  },
  network: {
    title: "Não foi possível carregar o perfil",
    text: "Verifique sua conexão e tente novamente.",
  },
};

export default function UserProfile() {
  const { id } = useParams();
  const loggedUserId = getLoggedUserId();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorType, setErrorType] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUser() {
      setLoading(true);
      setErrorType("");

      try {
        const response = await api.get(`/users/${id}`, {
          signal: controller.signal,
        });

        const data = formatUserProfile(response.data);
        if (data) {
          setProfile(data);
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
        console.error("Falha ao carregar o perfil do usuário:", error);
        setErrorType(error?.response?.status === 404 ? "notfound" : "network");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadUser();

    return () => {
      controller.abort();
    };
  }, [id, attempt]);

  const isOwnProfile =
    Boolean(profile) && loggedUserId !== null && String(loggedUserId) === String(profile.id);
  const hasContacts = Boolean(profile?.whatsapp || profile?.phone || profile?.website);

  let content = null;

  if (loading) {
    content = (
      <div className="prf-layout" role="status">
        <span className="prf-sr-only">Carregando perfil…</span>
        <div className="prf-main" aria-hidden="true">
          <div className="prf-skeleton prf-skeleton--panel" />
          <div className="prf-skeleton prf-skeleton--panel" />
        </div>
        <div className="prf-skeleton prf-skeleton--side" aria-hidden="true" />
      </div>
    );
  } else if (errorType) {
    const msg = ERROR_MESSAGES[errorType] || ERROR_MESSAGES.network;
    content = (
      <div className="prf-message" role="alert">
        <div className="prf-message__icon">
          <Icon name="alert" size={28} />
        </div>
        <h2>{msg.title}</h2>
        <p>{msg.text}</p>
        <div className="prf-message__actions">
          {errorType === "network" && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setAttempt((prev) => prev + 1)}
            >
              Tentar novamente
            </button>
          )}
          <Link to="/" className="btn-app btn-app--secondary">
            Ir para o início
          </Link>
        </div>
      </div>
    );
  } else if (profile) {
    content = (
      <div className="prf-layout">
        {/* ---------- Coluna principal ---------- */}
        <div className="prf-main">
          {/* Dados públicos */}
          <section className="prf-panel" aria-labelledby="uprf-info-title">
            <h2 id="uprf-info-title">Informações do usuário</h2>
            <dl className="prf-fields">
              <div className="prf-field">
                <dt>Nome completo</dt>
                <dd>{profile.name}</dd>
              </div>
              <div className="prf-field">
                <dt>Tipo de conta</dt>
                <dd>{profile.typeLabel}</dd>
              </div>
              <div className="prf-field">
                <dt>Conta criada em</dt>
                <dd>
                  {profile.createdAtText ? (
                    <time dateTime={profile.createdAtRaw}>{profile.createdAtText}</time>
                  ) : (
                    <span className="prf-muted">Não informado</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {/* Estabelecimentos (carrossel, se houver) */}
          {profile.establishments.length > 0 && (
            <section className="prf-panel uprf-carousel-panel" aria-labelledby="uprf-est-title">
              <div className="prf-panel__head">
                <h2 id="uprf-est-title">Estabelecimentos</h2>
                <span className="prf-muted">
                  {profile.establishments.length}{" "}
                  {profile.establishments.length === 1 ? "local" : "locais"}
                </span>
              </div>

              <Carousel ariaLabel="Estabelecimentos do usuário">
                {profile.establishments.map((est) => (
                  <EstablishmentSlide key={est.id} est={est} />
                ))}
              </Carousel>
            </section>
          )}

          {/* Principais avaliações (melhores avaliadas) */}
          <section className="prf-panel" aria-labelledby="uprf-reviews-title">
            <div className="prf-panel__head">
              <h2 id="uprf-reviews-title">Principais avaliações</h2>
              {profile.topReviews.length > 0 && (
                <span className="prf-muted">
                  {profile.topReviews.length}{" "}
                  {profile.topReviews.length === 1 ? "avaliação" : "avaliações"}
                </span>
              )}
            </div>

            {profile.topReviews.length === 0 ? (
              <p className="prf-muted">Este usuário ainda não publicou avaliações.</p>
            ) : (
              <ul className="uprf-reviews">
                {profile.topReviews.map((review) => (
                  <li key={review.id} className="uprf-review">
                    <div className="uprf-review__head">
                      <Stars value={review.rating} />
                      {review.dateText && (
                        <time className="prf-muted uprf-review__date" dateTime={review.dateRaw}>
                          {review.dateText}
                        </time>
                      )}
                    </div>

                    {review.targetName && (
                      <p className="uprf-review__target">
                        Avaliou:{" "}
                        {review.targetLink ? (
                          <Link to={review.targetLink} className="prf-link">
                            {review.targetName}
                          </Link>
                        ) : (
                          <strong>{review.targetName}</strong>
                        )}
                      </p>
                    )}

                    {review.comment && <p className="uprf-review__comment">{review.comment}</p>}

                    {review.images.length > 0 && (
                      <div className="uprf-review__photos">
                        {review.images.map((src, idx) => (
                          <a
                            key={`${src}-${idx}`}
                            href={src}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="uprf-review__photo"
                            aria-label={`Abrir foto ${idx + 1} da avaliação`}
                          >
                            <img src={src} alt={`Foto ${idx + 1} da avaliação`} loading="lazy" />
                          </a>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* ---------- Coluna lateral ---------- */}
        <aside className="uprf-aside">
          <section className="prf-panel" aria-labelledby="uprf-account-title">
            <h2 id="uprf-account-title">Sobre a conta</h2>
            <dl className="prf-fields prf-fields--single">
              <div className="prf-field">
                <dt>Tipo de conta</dt>
                <dd>{profile.typeLabel}</dd>
              </div>
              <div className="prf-field">
                <dt>Conta criada em</dt>
                <dd>
                  {profile.createdAtText ? (
                    <time dateTime={profile.createdAtRaw}>{profile.createdAtText}</time>
                  ) : (
                    <span className="prf-muted">Não informado</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {hasContacts && (
            <section className="prf-panel" aria-labelledby="uprf-contacts-title">
              <h2 id="uprf-contacts-title">Contatos</h2>
              <ul className="uprf-contacts">
                {profile.whatsapp && (
                  <li>
                    <a
                      href={profile.whatsappUrl || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="uprf-contact-item"
                    >
                      <Icon name="message" size={16} />
                      <div>
                        <span className="uprf-contact-label">WhatsApp</span>
                        <span className="uprf-contact-value">{profile.whatsapp}</span>
                      </div>
                    </a>
                  </li>
                )}

                {profile.phone && (
                  <li>
                    <a href={profile.phoneUrl || undefined} className="uprf-contact-item">
                      <Icon name="phone" size={16} />
                      <div>
                        <span className="uprf-contact-label">Telefone comercial</span>
                        <span className="uprf-contact-value">{profile.phone}</span>
                      </div>
                    </a>
                  </li>
                )}

                {profile.website && (
                  <li>
                    <a
                      href={profile.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="uprf-contact-item"
                    >
                      <Icon name="globe" size={16} />
                      <div>
                        <span className="uprf-contact-label">Website</span>
                        <span className="uprf-contact-value">{profile.website}</span>
                      </div>
                    </a>
                  </li>
                )}
              </ul>
            </section>
          )}
        </aside>
      </div>
    );
  }

  return (
    <div className="prf-page">
      <header className="prf-hero">
        <div className="prf-container">
          <div className="prf-hero__inner">
            {profile && !loading && !errorType && (
              <Avatar key={profile.photoUrl} src={profile.photoUrl} name={profile.name} />
            )}

            <div className="prf-hero__info">
              <h1>{profile && !loading && !errorType ? profile.name : "Perfil do usuário"}</h1>
              {profile && !loading && !errorType && (
                <span className="prf-type">{profile.typeLabel}</span>
              )}
            </div>

            {isOwnProfile && (
              <Link to="/profile/edit" className="btn btn-primary prf-edit-button">
                <Icon name="edit" size={16} />
                Editar perfil
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="prf-content" aria-busy={loading}>
        <div className="prf-container">{content}</div>
      </div>
    </div>
  );
}
