import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../../services/api";
import "./Establishments.css";

// Rota da página de detalhes/edição. Ajuste para o caminho real do seu roteador.
const getDetailPath = (id) => `/venues/${id}`;

/* ==========================================================================
   Ícones (SVG inline, sem dependência externa)
   ========================================================================== */

const ICON_PATHS = {
  pin: (
    <>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  users: (
    <>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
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
  x: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </>
  ),
  external: (
    <>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </>
  ),
  home: (
    <>
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </>
  ),
  ban: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
    </>
  ),
  "chevron-left": <polyline points="15 18 9 12 15 6" />,
  "chevron-right": <polyline points="9 18 15 12 9 6" />,
};

function Icon({ name, size = 18 }) {
  return (
    <svg
      className="est-icon"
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
      {ICON_PATHS[name]}
    </svg>
  );
}

/* ==========================================================================
   Normalização dos dados da API
   Concentra aqui toda a "desconfiança" sobre o formato que o Laravel devolve.
   Se o JSON real for diferente, é só ajustar esta seção.
   ========================================================================== */

const numberFormatter = new Intl.NumberFormat("pt-BR");
const dateFormatter = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" });

const asArray = (value) => (Array.isArray(value) ? value : value ? [value] : []);

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : "");

const normalizeText = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// Item de lista pode vir como string ("Wi-Fi") ou objeto ({ name: "Wi-Fi" }).
const textOf = (item) => {
  if (typeof item === "string") return item;
  return String(item?.name ?? item?.title ?? item?.label ?? "");
};

const uniqueTexts = (value) => [
  ...new Set(asArray(value).map(textOf).map((text) => text.trim()).filter(Boolean)),
];

// Origem da API (ex.: http://localhost:8000) para completar caminhos relativos.
const ASSET_ORIGIN = (() => {
  try {
    return new URL(api.defaults.baseURL).origin;
  } catch {
    return "";
  }
})();

function toImageSrc(image) {
  const raw = typeof image === "string" ? image : (image?.url ?? image?.image_url ?? image?.path);
  if (!raw) return null;
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  const cleanPath = String(raw).replace(/^\/+/, "");
  const storagePath = cleanPath.startsWith("storage/") ? cleanPath : `storage/${cleanPath}`;
  return `${ASSET_ORIGIN}/${storagePath}`;
}

function toSocialLink(item) {
  const rawUrl = typeof item === "string" ? item : (item?.url ?? item?.link);
  if (!rawUrl) return null;

  // Descarta esquemas que não sejam http(s) (ex.: "javascript:") e completa
  // links sem protocolo (ex.: "instagram.com/perfil").
  if (/^[a-z][a-z0-9+.-]*:/i.test(rawUrl) && !/^https?:/i.test(rawUrl)) return null;
  const href = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${String(rawUrl).replace(/^\/+/, "")}`;

  let label = typeof item === "object" ? (item.platform ?? item.name ?? item.type) : null;
  if (!label) {
    try {
      label = new URL(href).hostname.replace(/^www\./, "");
    } catch {
      label = String(rawUrl);
    }
  }
  return { label: capitalize(String(label)), href };
}

function formatAddress(raw) {
  const address = Array.isArray(raw) ? raw[0] : raw;
  if (!address) return null;
  if (typeof address === "string") return address;

  const street = [address.street, address.number].filter(Boolean).join(", ");
  const cityState = [address.city, address.state].filter(Boolean).join(" - ");
  return [street, address.neighborhood, cityState].filter(Boolean).join(", ") || null;
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? dateFormatter.format(date) : null;
}

/* Status do cadastro (fluxo de análise documental feito pelo administrador) */

const STATUS_ALIASES = {
  approved: ["approved", "aprovado", "active", "ativo", "verified", "verificado"],
  pending: ["pending", "pendente", "em_analise", "under_review", "in_review", "awaiting_approval"],
  rejected: ["rejected", "reprovado", "recusado", "nao_aprovado", "denied"],
  inactive: ["inactive", "inativo", "disabled", "desativado", "deactivated"],
};

const STATUS_META = {
  approved: { label: "Publicado", filterLabel: "Publicados", icon: "check", note: null },
  pending: {
    label: "Publicado",
    filterLabel: "Publicados",
    icon: "check",
    note: "Este estabelecimento já está visível na plataforma.",
  },
  rejected: {
    label: "Não aprovado",
    filterLabel: "Não aprovados",
    icon: "x",
    note: "Este cadastro não foi aprovado na análise de documentos.",
  },
  inactive: {
    label: "Desativado",
    filterLabel: "Desativados",
    icon: "ban",
    note: "Este estabelecimento está desativado na plataforma.",
  },
  other: { label: "Sem status", filterLabel: "Outros", icon: null, note: null },
};

function resolveStatus(rawStatus) {
  const key = normalizeText(rawStatus).replace(/[\s-]+/g, "_");
  const match = Object.entries(STATUS_ALIASES).find(([, aliases]) => aliases.includes(key));
  return match ? match[0] : "other";
}

function normalizeEstablishment(raw, index) {
  const status = String(raw.status ?? "").trim();
  const tone = resolveStatus(status);
  const name = String(raw.name ?? "").trim() || "Estabelecimento sem nome";
  const capacity = Number(raw.capacity);
  const address = formatAddress(raw.address);
  const categories = uniqueTexts(raw.categories);

  return {
    id: raw.id ?? `item-${index}`,
    to: raw.id != null ? getDetailPath(raw.id) : null,
    name,
    tone,
    statusLabel: tone === "other" ? capitalize(status) || STATUS_META.other.label : STATUS_META[tone].label,
    capacityLabel:
      capacity > 0 ? `${numberFormatter.format(capacity)} ${capacity === 1 ? "pessoa" : "pessoas"}` : null,
    address,
    categories,
    images: [...new Set(asArray(raw.images).map(toImageSrc).filter(Boolean))],
    infrastructures: uniqueTexts(raw.infrastructures),
    socialMedias: asArray(raw.social_medias).map(toSocialLink).filter(Boolean),
    updatedAt: raw.updated_at ?? null,
    searchText: normalizeText([name, address, ...categories].join(" ")),
  };
}

/* ==========================================================================
   Busca de dados
   ========================================================================== */

function getStoredUserId() {
  try {
    return JSON.parse(localStorage.getItem("user"))?.id ?? null;
  } catch {
    return null;
  }
}

// Aceita tanto `[...]` quanto `{ data: [...] }` (padrão de Resource/paginação do Laravel).
const extractList = (payload) =>
  Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];

const isAborted = (error) =>
  error?.code === "ERR_CANCELED" || error?.name === "CanceledError" || error?.name === "AbortError";

function useEstablishments() {
  const [userId] = useState(getStoredUserId);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: "loading", establishments: [], error: null });

  useEffect(() => {
    if (!userId) return undefined;

    // Cancela a requisição se o componente desmontar (ou se o efeito rodar de novo).
    const controller = new AbortController();

    api
      .get(`/my-establishments/${userId}`, { signal: controller.signal })
      .then(({ data }) => {
        setState({
          status: "success",
          establishments: extractList(data).filter(Boolean).map(normalizeEstablishment),
          error: null,
        });
      })
      .catch((error) => {
        if (isAborted(error)) return;
        console.error("Falha ao carregar estabelecimentos:", error);
        setState({
          status: "error",
          establishments: [],
          error: error?.response?.status === 401 ? "session" : "network",
        });
      });

    return () => controller.abort();
  }, [userId, attempt]);

  const reload = useCallback(() => {
    setState((prev) => ({ ...prev, status: "loading", error: null }));
    setAttempt((n) => n + 1);
  }, []);

  if (!userId) return { status: "error", establishments: [], error: "session", reload };
  return { ...state, reload };
}

/* ==========================================================================
   Componentes de apresentação
   ========================================================================== */

function StatusBadge({ tone, label }) {
  const { icon } = STATUS_META[tone];
  return (
    <span className="est-badge" data-tone={tone}>
      <span className="est-sr-only">Status: </span>
      {icon && <Icon name={icon} size={14} />}
      {label}
    </span>
  );
}

function Gallery({ images, name }) {
  const [index, setIndex] = useState(0);
  const [broken, setBroken] = useState([]);

  const usable = images.filter((src) => !broken.includes(src));

  if (usable.length === 0) {
    return (
      <div className="est-gallery est-gallery--empty">
        <Icon name="image" size={28} />
        <span>Sem fotos</span>
      </div>
    );
  }

  const current = Math.min(index, usable.length - 1);
  const go = (step) => setIndex((current + step + usable.length) % usable.length);

  return (
    <div
      className="est-gallery"
      role="group"
      aria-roledescription="carrossel"
      aria-label={`Fotos de ${name}`}
    >
      <img
        key={usable[current]}
        src={usable[current]}
        alt={`${name}, foto ${current + 1} de ${usable.length}`}
        loading="lazy"
        decoding="async"
        onError={() => setBroken((list) => [...list, usable[current]])}
      />

      {usable.length > 1 && (
        <>
          <button
            type="button"
            className="est-gallery__nav est-gallery__nav--prev"
            onClick={() => go(-1)}
            aria-label="Foto anterior"
          >
            <Icon name="chevron-left" />
          </button>
          <button
            type="button"
            className="est-gallery__nav est-gallery__nav--next"
            onClick={() => go(1)}
            aria-label="Próxima foto"
          >
            <Icon name="chevron-right" />
          </button>
          <span className="est-gallery__count" aria-live="polite">
            <span aria-hidden="true">
              {current + 1}/{usable.length}
            </span>
            <span className="est-sr-only">
              Foto {current + 1} de {usable.length}
            </span>
          </span>
        </>
      )}
    </div>
  );
}

const CATEGORY_LIMIT = 5;
const INFRA_LIMIT = 5;

function EstablishmentCard({ data }) {
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showAllInfra, setShowAllInfra] = useState(false);

  const { id, name, tone, statusLabel, capacityLabel, address, categories } = data;
  const { images, infrastructures, socialMedias, updatedAt, to } = data;

  const titleId = `est-${id}-title`;
  const infraId = `est-${id}-infra`;
  const hiddenCategories = categories.length - CATEGORY_LIMIT;
  const categoriesToShow = showAllCategories ? categories : categories.slice(0, CATEGORY_LIMIT);
  const hiddenInfra = infrastructures.length - INFRA_LIMIT;
  const infraToShow = showAllInfra ? infrastructures : infrastructures.slice(0, INFRA_LIMIT);
  const note = STATUS_META[tone].note;
  const updatedLabel = formatDate(updatedAt);

  return (
    <article
      className={`est-card${to ? " est-card--linked" : ""}`}
      data-tone={tone}
      aria-labelledby={titleId}
    >
      <Gallery images={images} name={name} />

      <div className="est-card__body">
        <header className="est-card__head">
          <h2 id={titleId} className="est-card__name">
            {/* Único link do card. O CSS estende a área clicável para o card inteiro. */}
            {to ? (
              <Link to={to} className="est-card__link">
                {name}
              </Link>
            ) : (
              name
            )}
          </h2>
          <StatusBadge tone={tone} label={statusLabel} />
        </header>

        {categories.length > 0 && (
          <ul className="est-tags" aria-label="Categorias">
            {categoriesToShow.map((category) => (
              <li key={category} className="est-tag">
                {category}
              </li>
            ))}
            {hiddenCategories > 0 && (
              <li>
                <button
                  type="button"
                  className="est-chip est-chip--button"
                  aria-expanded={showAllCategories}
                  aria-label={
                    showAllCategories
                      ? "Mostrar menos categorias"
                      : `Mostrar mais ${hiddenCategories} categorias`
                  }
                  onClick={() => setShowAllCategories((open) => !open)}
                >
                  {showAllCategories ? "Mostrar menos" : `Mostrar mais (+${hiddenCategories})`}
                </button>
              </li>
            )}
          </ul>
        )}

        <dl className="est-facts">
          <div className="est-fact">
            <dt>
              <Icon name="pin" />
              <span className="est-sr-only">Endereço</span>
            </dt>
            <dd className={address ? undefined : "est-muted"}>{address ?? "Endereço não informado"}</dd>
          </div>
          <div className="est-fact">
            <dt>
              <Icon name="users" />
              <span className="est-sr-only">Capacidade</span>
            </dt>
            <dd className={capacityLabel ? undefined : "est-muted"}>
              {capacityLabel ?? "Capacidade não informada"}
            </dd>
          </div>
        </dl>

        {infrastructures.length > 0 && (
          <section aria-labelledby={infraId}>
            <h3 id={infraId} className="est-block-title">
              Infraestrutura
            </h3>
            <ul className="est-chips">
              {infraToShow.map((item) => (
                <li key={item} className="est-chip">
                  {item}
                </li>
              ))}
              {hiddenInfra > 0 && (
                <li>
                  <button
                    type="button"
                    className="est-chip est-chip--button"
                    aria-expanded={showAllInfra}
                    aria-label={
                      showAllInfra
                        ? "Mostrar menos itens de infraestrutura"
                        : `Mostrar mais ${hiddenInfra} itens de infraestrutura`
                    }
                    onClick={() => setShowAllInfra((open) => !open)}
                  >
                    {showAllInfra ? "Mostrar menos" : `Mostrar mais (+${hiddenInfra})`}
                  </button>
                </li>
              )}
            </ul>
          </section>
        )}

        {socialMedias.length > 0 && (
          <ul className="est-social" aria-label="Redes sociais">
            {socialMedias.map(({ label, href }) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} (abre em nova aba)`}>
                  {label}
                  <Icon name="external" size={14} />
                </a>
              </li>
            ))}
          </ul>
        )}

        {(note || updatedLabel || to) && (
          <footer className="est-card__foot">
            <div className="est-card__meta">
              {note && <p className="est-note">{note}</p>}
              {updatedLabel && (
                <p className="est-updated">
                  Atualizado em <time dateTime={updatedAt}>{updatedLabel}</time>
                </p>
              )}
            </div>
            {to && (
              <span className="est-card__cta" aria-hidden="true">
                Ver detalhes
                <Icon name="chevron-right" size={16} />
              </span>
            )}
          </footer>
        )}
      </div>
    </article>
  );
}

function SkeletonList() {
  return (
    <div role="status">
      <span className="est-sr-only">Carregando seus estabelecimentos…</span>
      <ul className="est-list" aria-hidden="true">
        {[0, 1].map((key) => (
          <li key={key} className="est-card">
            <div className="est-skeleton est-skeleton--media" />
            <div className="est-card__body">
              <div className="est-skeleton est-skeleton--title" />
              <div className="est-skeleton est-skeleton--chips" />
              <div className="est-skeleton est-skeleton--line" />
              <div className="est-skeleton est-skeleton--line est-skeleton--short" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatePanel({ icon, title, text, kind, children }) {
  return (
    <div className="est-state" data-kind={kind} role={kind === "error" ? "alert" : undefined}>
      <div className="est-state__icon">
        <Icon name={icon} size={28} />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}

/* ==========================================================================
   Página
   ========================================================================== */

const FILTER_ORDER = ["approved", "pending", "rejected", "inactive", "other"];

export default function Establishments() {
  const { status, establishments, error, reload } = useEstablishments();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    document.title = "Meus estabelecimentos — CenaViva";
  }, []);

  const counts = useMemo(
    () =>
      establishments.reduce(
        (acc, item) => ({ ...acc, [item.tone]: (acc[item.tone] ?? 0) + 1 }),
        { all: establishments.length },
      ),
    [establishments],
  );

  const visible = useMemo(() => {
    const term = normalizeText(query);
    return establishments.filter(
      (item) => (filter === "all" || item.tone === filter) && (!term || item.searchText.includes(term)),
    );
  }, [establishments, query, filter]);

  const filters = [
    { key: "all", label: "Todos" },
    ...FILTER_ORDER.filter((key) => counts[key]).map((key) => ({
      key,
      label: STATUS_META[key].filterLabel,
    })),
  ];

  const clearFilters = () => {
    setQuery("");
    setFilter("all");
  };

  const showToolbar = status === "success" && establishments.length > 1;

  let content;
  if (status === "loading") {
    content = <SkeletonList />;
  } else if (status === "error") {
    content =
      error === "session" ? (
        <StatePanel
          kind="error"
          icon="alert"
          title="Sua sessão expirou"
          text="Entre novamente para ver seus estabelecimentos."
        />
      ) : (
        <StatePanel
          kind="error"
          icon="alert"
          title="Não foi possível carregar seus estabelecimentos"
          text="Verifique sua conexão e tente novamente."
        >
          <button type="button" className="btn btn-primary" onClick={reload}>
            Tentar novamente
          </button>
        </StatePanel>
      );
  } else if (establishments.length === 0) {
    content = (
      <StatePanel
        icon="home"
        title="Nenhum estabelecimento cadastrado"
        text="Quando você cadastrar um espaço, ele aparece aqui e já fica publicado na plataforma para o público encontrar."
      >
        <Link to="/venues/register" className="btn btn-primary">
          Cadastrar estabelecimento
        </Link>
      </StatePanel>
    );
  } else if (visible.length === 0) {
    content = (
      <StatePanel
        icon="search"
        title="Nenhum resultado"
        text="Nenhum estabelecimento corresponde à busca ou ao filtro selecionado."
      >
        <button type="button" className="btn-app btn-app--secondary" onClick={clearFilters}>
          Limpar filtros
        </button>
      </StatePanel>
    );
  } else {
    content = (
      <ul className="est-list">
        {visible.map((item) => (
          <li key={item.id}>
            <EstablishmentCard data={item} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="est-page">
      <header className="est-hero">
        <div className="est-container" style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div>
            <h1>Meus estabelecimentos</h1>
            <p>Veja como seus espaços aparecem na plataforma e gerencie cada cadastro.</p>
          </div>
          <Link to="/venues/register" className="btn btn-primary">
            Cadastrar estabelecimento
          </Link>
        </div>
      </header>

      <div className="est-content" aria-busy={status === "loading"}>
        <div className="est-container">
          {showToolbar && (
            <>
              <div className="est-toolbar">
                <div className="est-filters" role="group" aria-label="Filtrar por status">
                  {filters.map(({ key, label }) => (
                    <button
                      key={key}
                      type="button"
                      className="est-filter"
                      aria-pressed={filter === key}
                      onClick={() => setFilter(key)}
                    >
                      {label}
                      <span className="est-filter__count">{counts[key] ?? 0}</span>
                    </button>
                  ))}
                </div>

                <label className="est-search">
                  <Icon name="search" size={16} />
                  <span className="est-sr-only">Buscar estabelecimento</span>
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Buscar por nome, cidade ou categoria"
                  />
                </label>
              </div>

              <p className="est-results" aria-live="polite">
                Mostrando {visible.length} de {establishments.length}{" "}
                {establishments.length === 1 ? "estabelecimento" : "estabelecimentos"}
              </p>
            </>
          )}

          {content}
        </div>
      </div>
    </div>
  );
}