import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../../services/api";
import { useToast } from "../../../feedback/context/ToastContext";
import DateTimePicker from "../../../components/DatePicker/DateTimePicker";
import "./EstablishmentDetails.css";
import "./EventRegister.css";

const MAX_NAME_LENGTH = 35;
const MAX_DESCRIPTION_LENGTH = 600;
const MAX_VALUE = 5000;
const MAX_PHOTOS = 5;
const MAX_IMAGE_MB = 2;
const MAX_ARTISTS = 10;
const ARTIST_SEARCH_DEBOUNCE_MS = 350;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function getApiOrigin() {
  try {
    return new URL(api.defaults.baseURL).origin;
  } catch {
    return "";
  }
}

const API_ORIGIN = getApiOrigin();

function getArtistAvatarUrl(artist) {
  const images = Array.isArray(artist?.images) ? artist.images : [];
  const first = images[0];
  const path = typeof first === "string" ? first : (first?.url ?? first?.path ?? first?.image_url);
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

function isAbortError(error) {
  return (
    error?.code === "ERR_CANCELED" ||
    error?.name === "CanceledError" ||
    error?.name === "AbortError"
  );
}

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toIsoWithLocalOffset(sqlDateTime) {
  const raw = String(sqlDateTime ?? "").trim();
  if (!raw) return "";
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(raw)) return raw;
  const date = new Date(raw.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return raw;
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const absMin = Math.abs(offsetMin);
  const offH = String(Math.floor(absMin / 60)).padStart(2, "0");
  const offM = String(absMin % 60).padStart(2, "0");
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}:${ss}${sign}${offH}:${offM}`;
}

function toTimestamp(sqlDateTime) {
  if (!sqlDateTime) return NaN;
  return new Date(String(sqlDateTime).replace(" ", "T")).getTime();
}

function validateForm(form) {
  const errors = {};
  const name = String(form.name ?? "").trim();
  const description = String(form.description ?? "").trim();

  if (!name) {
    errors.name = "Informe o nome do evento.";
  } else if (name.length > MAX_NAME_LENGTH) {
    errors.name = `O nome deve ter no máximo ${MAX_NAME_LENGTH} caracteres.`;
  }

  if (!description) {
    errors.description = "Informe a descrição do evento.";
  } else if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `A descrição deve ter no máximo ${MAX_DESCRIPTION_LENGTH} caracteres.`;
  }

  if (!form.start_time) {
    errors.start_time = "Selecione a data e o horário de início.";
  }

  if (!form.end_time) {
    errors.end_time = "Selecione a data e o horário de término.";
  } else if (form.start_time && toTimestamp(form.end_time) <= toTimestamp(form.start_time)) {
    errors.end_time = "O término deve ser posterior ao início.";
  }

  if (!form.isFree && String(form.value ?? "").trim() !== "") {
    const numericValue = Number(String(form.value).replace(",", "."));
    if (Number.isNaN(numericValue) || numericValue < 0) {
      errors.value = "Informe um valor válido (ou deixe vazio se for gratuito).";
    } else if (numericValue > MAX_VALUE) {
      errors.value = `O valor máximo permitido é R$ ${MAX_VALUE.toLocaleString("pt-BR")}.`;
    }
  }

  return errors;
}

const ICONS = {
  "arrow-left": (
    <>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </>
  ),
  upload: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </>
  ),
  close: (
    <>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </>
  ),
  check: <polyline points="20 6 9 17 4 12" />,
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

const SERVER_FIELD_MAP = {
  name: "name",
  description: "description",
  value: "value",
  start_time: "start_time",
  end_time: "end_time",
  artists: "artists",
};

export default function EventRegister() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    name: "",
    description: "",
    value: "",
    isFree: false,
    start_time: "",
    end_time: "",
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [photos, setPhotos] = useState([]);
  const [photoError, setPhotoError] = useState("");
  const [selectedArtists, setSelectedArtists] = useState([]);
  const [artistQuery, setArtistQuery] = useState("");
  const [artistResults, setArtistResults] = useState([]);
  const [artistLoading, setArtistLoading] = useState(false);
  const [artistSearchError, setArtistSearchError] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "", errors: [] });
  const blobUrlsRef = useRef([]);

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Busca artistas com debounce e cancelamento via AbortController
  useEffect(() => {
    const controller = new AbortController();
    const timerId = setTimeout(async () => {
      setArtistLoading(true);
      setArtistSearchError("");

      try {
        const response = await api.get("/artists/search", {
          params: { search: artistQuery.trim() },
          signal: controller.signal,
        });

        const list = Array.isArray(response.data?.data) ? response.data.data : [];
        setArtistResults(list);
      } catch (error) {
        if (isAbortError(error)) return;
        console.error("Erro ao buscar artistas:", error);
        setArtistSearchError("Não foi possível buscar os artistas agora.");
        setArtistResults([]);
      } finally {
        if (!controller.signal.aborted) {
          setArtistLoading(false);
        }
      }
    }, ARTIST_SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timerId);
      controller.abort();
    };
  }, [artistQuery]);

  function handleToggleArtist(artist) {
    const artistId = artist?.user_id ?? artist?.id;
    if (artistId === undefined || artistId === null) return;

    setSelectedArtists((prev) => {
      const exists = prev.some((item) => String(item.user_id) === String(artistId));
      if (exists) {
        return prev.filter((item) => String(item.user_id) !== String(artistId));
      }
      if (prev.length >= MAX_ARTISTS) {
        setFieldErrors((errs) => ({
          ...errs,
          artists: `Você pode selecionar no máximo ${MAX_ARTISTS} artistas por evento.`,
        }));
        return prev;
      }
      setFieldErrors((errs) => ({ ...errs, artists: "" }));
      return [
        ...prev,
        {
          user_id: artistId,
          artistic_name: String(artist.artistic_name ?? artist.name ?? "Artista").trim(),
          avatar: getArtistAvatarUrl(artist),
        },
      ];
    });
    setFeedback({ type: "", message: "", errors: [] });
  }

  function handleRemoveArtist(artistId) {
    setSelectedArtists((prev) => prev.filter((item) => String(item.user_id) !== String(artistId)));
    setFieldErrors((errs) => ({ ...errs, artists: "" }));
  }

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    if (name === "isFree") {
      setForm((prev) => ({
        ...prev,
        isFree: checked,
        value: checked ? "" : prev.value,
      }));
      setFieldErrors((prev) => ({ ...prev, value: "" }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    setFeedback({ type: "", message: "", errors: [] });
  }

  function handlePhotosAdd(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (files.length === 0) return;

    const remaining = Math.max(0, MAX_PHOTOS - photos.length);
    const added = [];
    let errorMessage = "";

    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        errorMessage = errorMessage || `${file.name}: use imagens JPG, PNG ou WebP.`;
        continue;
      }
      if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
        errorMessage = errorMessage || `${file.name}: tamanho máximo de ${MAX_IMAGE_MB} MB.`;
        continue;
      }
      if (added.length >= remaining) {
        errorMessage = errorMessage || `Você pode enviar no máximo ${MAX_PHOTOS} imagens.`;
        break;
      }

      const previewUrl = URL.createObjectURL(file);
      blobUrlsRef.current.push(previewUrl);
      added.push({
        key: `${Date.now()}-${added.length}-${file.name}`,
        file,
        previewUrl,
        name: file.name,
      });
    }

    setPhotoError(errorMessage);
    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added]);
    }
  }

  function handlePhotoRemove(photoToRemove) {
    URL.revokeObjectURL(photoToRemove.previewUrl);
    blobUrlsRef.current = blobUrlsRef.current.filter((url) => url !== photoToRemove.previewUrl);
    setPhotos((prev) => prev.filter((item) => item.key !== photoToRemove.key));
    setPhotoError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    setFeedback({ type: "", message: "", errors: [] });

    const validationErrors = validateForm(form);
    const invalidKeys = Object.keys(validationErrors);
    if (invalidKeys.length > 0) {
      setFieldErrors(validationErrors);
      setFeedback({
        type: "error",
        message: "Revise os campos destacados antes de confirmar o evento.",
        errors: [],
      });
      document.getElementById(invalidKeys[0])?.focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSaving(true);

    try {
      const payload = new FormData();
      payload.append("establishment_id", String(id));
      payload.append("name", String(form.name ?? "").trim());
      payload.append("description", String(form.description ?? "").trim());

      const rawValue = String(form.value ?? "").trim();
      payload.append("value", form.isFree || rawValue === "" ? "0" : rawValue.replace(",", "."));

      payload.append("start_time", toIsoWithLocalOffset(form.start_time));
      payload.append("end_time", toIsoWithLocalOffset(form.end_time));

      selectedArtists.forEach((artist) => {
        payload.append("artists[]", String(artist.user_id));
      });

      photos.forEach((photo) => {
        payload.append("images[]", photo.file);
      });

      await api.post("/events", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast.success({
        title: "Evento criado",
        message: "Evento marcado com sucesso!",
      });

      navigate(`/venues/${id}`, { replace: true });
    } catch (error) {
      console.error("Erro ao cadastrar evento:", error);
      const responseErrors = error?.response?.data?.errors ?? {};
      const mappedFieldErrors = {};
      const extraErrors = [];

      for (const [serverKey, messages] of Object.entries(responseErrors)) {
        const msg = Array.isArray(messages) ? messages[0] : String(messages);
        const targetField = serverKey.startsWith("artists")
          ? "artists"
          : SERVER_FIELD_MAP[serverKey];
        if (targetField) {
          mappedFieldErrors[targetField] = msg;
        } else {
          extraErrors.push(msg);
        }
      }

      if (Object.keys(mappedFieldErrors).length > 0) {
        setFieldErrors(mappedFieldErrors);
      }

      const message =
        error?.response?.data?.message ||
        "Não foi possível marcar o evento. Verifique os campos preenchidos.";

      setFeedback({ type: "error", message, errors: extraErrors });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  const todayIso = getTodayIsoDate();

  return (
    <div className="det-page ev-reg">
      <form onSubmit={handleSubmit} noValidate>
        <header className="det-hero">
          <div className="det-container">
            <Link to={`/venues/${id}`} className="det-back">
              <Icon name="arrow-left" size={16} />
              Voltar aos detalhes do estabelecimento
            </Link>
            <h1>Marcar um Evento</h1>
            <p className="ev-reg__subtitle">
              Preencha os detalhes da programação para divulgar o evento no seu espaço cultural.
            </p>
          </div>
        </header>

        <div className="det-content">
          <div className="det-container">
            {feedback.message && (
              <div className={`ev-reg__alert ev-reg__alert--${feedback.type}`} role="alert">
                <p className="ev-reg__alert-title">{feedback.message}</p>
                {feedback.errors.length > 0 && (
                  <ul className="ev-reg__alert-list">
                    {feedback.errors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="det-layout">
              <div className="det-main">
                {/* Detalhes do evento */}
                <section className="det-panel" aria-labelledby="ev-details-title">
                  <h2 id="ev-details-title">Detalhes do evento</h2>

                  <div className="ev-reg__field ev-reg__space">
                    <label htmlFor="name">
                      Nome do Evento <span className="ev-reg__required">*</span>
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      maxLength={MAX_NAME_LENGTH}
                      className="ev-reg__input"
                      value={form.name}
                      onChange={handleChange}
                      placeholder="Ex: Noite do Samba e Choro"
                      aria-invalid={fieldErrors.name ? "true" : undefined}
                      aria-describedby={fieldErrors.name ? "ev-name-error" : "ev-name-hint"}
                      required
                    />
                    <div className="ev-reg__meta-row">
                      {fieldErrors.name ? (
                        <span id="ev-name-error" className="ev-reg__error">
                          {fieldErrors.name}
                        </span>
                      ) : (
                        <span />
                      )}
                      <span id="ev-name-hint" className="ev-reg__hint">
                        {form.name.length}/{MAX_NAME_LENGTH} caracteres
                      </span>
                    </div>
                  </div>

                  <div className="ev-reg__field">
                    <label htmlFor="description">
                      Descrição do Evento <span className="ev-reg__required">*</span>
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      rows={5}
                      maxLength={MAX_DESCRIPTION_LENGTH}
                      className="ev-reg__textarea"
                      value={form.description}
                      onChange={handleChange}
                      placeholder="Conte sobre as atrações, programação, classificação indicativa..."
                      aria-invalid={fieldErrors.description ? "true" : undefined}
                      aria-describedby={fieldErrors.description ? "ev-desc-error" : "ev-desc-hint"}
                      required
                    />
                    <div className="ev-reg__meta-row">
                      {fieldErrors.description ? (
                        <span id="ev-desc-error" className="ev-reg__error">
                          {fieldErrors.description}
                        </span>
                      ) : (
                        <span />
                      )}
                      <span id="ev-desc-hint" className="ev-reg__hint">
                        {form.description.length}/{MAX_DESCRIPTION_LENGTH} caracteres
                      </span>
                    </div>
                  </div>
                </section>

                {/* Data e horário */}
                <section className="det-panel" aria-labelledby="ev-date-title">
                  <h2 id="ev-date-title">Data e horário</h2>

                  <div className="ev-reg__grid ev-reg__grid--2">
                    <div className="ev-reg__field">
                      <label>
                        Início do evento <span className="ev-reg__required">*</span>
                      </label>
                      <div className={`ev-reg__picker ${fieldErrors.start_time ? "ev-reg__picker--invalid" : ""}`}>
                        <DateTimePicker
                          name="start_time"
                          value={form.start_time}
                          onChange={handleChange}
                          minDate={todayIso}
                          placeholder="Selecione início"
                        />
                      </div>
                      {fieldErrors.start_time && (
                        <span className="ev-reg__error">{fieldErrors.start_time}</span>
                      )}
                    </div>

                    <div className="ev-reg__field">
                      <label>
                        Fim do evento <span className="ev-reg__required">*</span>
                      </label>
                      <div className={`ev-reg__picker ${fieldErrors.end_time ? "ev-reg__picker--invalid" : ""}`}>
                        <DateTimePicker
                          name="end_time"
                          value={form.end_time}
                          onChange={handleChange}
                          minDate={form.start_time || todayIso}
                          placeholder="Selecione término"
                        />
                      </div>
                      {fieldErrors.end_time && (
                        <span className="ev-reg__error">{fieldErrors.end_time}</span>
                      )}
                    </div>
                  </div>
                </section>

                {/* Entrada e valor */}
                <section className="det-panel" aria-labelledby="ev-value-title">
                  <h2 id="ev-value-title">Entrada e valor</h2>

                  <label className="ev-reg__checkbox">
                    <input
                      type="checkbox"
                      name="isFree"
                      checked={form.isFree}
                      onChange={handleChange}
                    />
                    <span>Este evento é gratuito</span>
                  </label>

                  {!form.isFree && (
                    <div className="ev-reg__field ev-reg__value-field">
                      <label htmlFor="value">Valor do ingresso (R$)</label>
                      <input
                        id="value"
                        name="value"
                        type="number"
                        step="0.01"
                        min="0"
                        max={MAX_VALUE}
                        className="ev-reg__input"
                        value={form.value}
                        onChange={handleChange}
                        placeholder="Ex: 25.00"
                        aria-invalid={fieldErrors.value ? "true" : undefined}
                      />
                      <span className="ev-reg__field-note">
                        Deixe vazio se a entrada for gratuita.
                      </span>
                      {fieldErrors.value && (
                        <span className="ev-reg__error">{fieldErrors.value}</span>
                      )}
                    </div>
                  )}
                </section>

                {/* Artistas */}
                <section className="det-panel" aria-labelledby="ev-artists-title">
                  <div className="ev-reg__section-head">
                    <div>
                      <h2 id="ev-artists-title">Artistas participantes (opcional)</h2>
                      <p className="ev-reg__field-note">
                        Pesquise e selecione até {MAX_ARTISTS} artistas cadastrados na plataforma.
                      </p>
                    </div>
                    <span className="ev-reg__counter">
                      {selectedArtists.length}/{MAX_ARTISTS}
                    </span>
                  </div>

                  {selectedArtists.length > 0 && (
                    <ul className="ev-reg__artist-chips" aria-label="Artistas selecionados">
                      {selectedArtists.map((artist) => (
                        <li key={artist.user_id} className="ev-reg__artist-chip">
                          <span className="ev-reg__artist-chip-avatar" aria-hidden="true">
                            {artist.avatar ? (
                              <img src={artist.avatar} alt="" />
                            ) : (
                              getInitials(artist.artistic_name)
                            )}
                          </span>
                          <span className="ev-reg__artist-chip-name">{artist.artistic_name}</span>
                          <button
                            type="button"
                            className="ev-reg__artist-chip-remove"
                            onClick={() => handleRemoveArtist(artist.user_id)}
                            aria-label={`Remover ${artist.artistic_name}`}
                          >
                            <Icon name="close" size={12} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="ev-reg__search-wrap">
                    <span className="ev-reg__search-icon" aria-hidden="true">
                      <Icon name="search" size={16} />
                    </span>
                    <input
                      id="ev-artist-search"
                      type="search"
                      className="ev-reg__input ev-reg__search-input"
                      value={artistQuery}
                      onChange={(e) => setArtistQuery(e.target.value)}
                      placeholder="Buscar artista pelo nome artístico…"
                      aria-label="Buscar artista pelo nome artístico"
                      autoComplete="off"
                    />
                    {artistQuery && (
                      <button
                        type="button"
                        className="ev-reg__search-clear"
                        onClick={() => setArtistQuery("")}
                        aria-label="Limpar busca"
                      >
                        <Icon name="close" size={14} />
                      </button>
                    )}
                  </div>

                  {selectedArtists.length >= MAX_ARTISTS && (
                    <p className="ev-reg__limit-note" role="status">
                      Limite máximo de {MAX_ARTISTS} artistas atingido. Remova um artista para selecionar outro.
                    </p>
                  )}

                  {fieldErrors.artists && (
                    <p className="ev-reg__error ev-reg__artists-error" role="alert">
                      {fieldErrors.artists}
                    </p>
                  )}

                  <div className="ev-reg__artist-results" aria-busy={artistLoading}>
                    {artistLoading ? (
                      <p className="det-muted ev-reg__artist-state" role="status">
                        Buscando artistas…
                      </p>
                    ) : artistSearchError ? (
                      <p className="ev-reg__error ev-reg__artist-state" role="alert">
                        {artistSearchError}
                      </p>
                    ) : artistResults.length === 0 ? (
                      <p className="det-muted ev-reg__artist-state">
                        {artistQuery.trim()
                          ? "Nenhum artista encontrado para essa busca."
                          : "Nenhum artista cadastrado encontrado."}
                      </p>
                    ) : (
                      <ul className="ev-reg__artist-list" role="listbox" aria-label="Resultados de artistas">
                        {artistResults.map((artist) => {
                          const artistId = artist.user_id ?? artist.id;
                          const name = String(artist.artistic_name ?? artist.name ?? "Artista").trim();
                          const isSelected = selectedArtists.some(
                            (item) => String(item.user_id) === String(artistId),
                          );
                          const limitReached = !isSelected && selectedArtists.length >= MAX_ARTISTS;
                          const avatar = getArtistAvatarUrl(artist);
                          const categoryLabel = Array.isArray(artist.categories)
                            ? artist.categories
                                .slice(0, 2)
                                .map((cat) => (typeof cat === "string" ? cat : cat?.name))
                                .filter(Boolean)
                                .join(" · ")
                            : "";

                          return (
                            <li key={artistId}>
                              <button
                                type="button"
                                className={`ev-reg__artist-option${
                                  isSelected ? " ev-reg__artist-option--selected" : ""
                                }`}
                                onClick={() => handleToggleArtist(artist)}
                                disabled={limitReached}
                                role="option"
                                aria-selected={isSelected}
                              >
                                <span className="ev-reg__artist-avatar" aria-hidden="true">
                                  {avatar ? <img src={avatar} alt="" /> : getInitials(name)}
                                </span>
                                <span className="ev-reg__artist-info">
                                  <span className="ev-reg__artist-name">{name}</span>
                                  {categoryLabel && (
                                    <span className="ev-reg__artist-cat">{categoryLabel}</span>
                                  )}
                                </span>
                                <span className="ev-reg__artist-action">
                                  {isSelected ? (
                                    <>
                                      <Icon name="check" size={14} /> Selecionado
                                    </>
                                  ) : (
                                    "Selecionar"
                                  )}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </section>

                {/* Imagens */}
                <section className="det-panel" aria-labelledby="ev-images-title">
                  <h2 id="ev-images-title">Imagens do evento (opcional)</h2>

                  {photos.length < MAX_PHOTOS && (
                    <label className="ev-reg__dropzone">
                      <input
                        type="file"
                        accept={ALLOWED_IMAGE_TYPES.join(",")}
                        multiple
                        onChange={handlePhotosAdd}
                        className="det-sr-only"
                      />
                      <span className="ev-reg__dropzone-icon">
                        <Icon name="upload" size={20} />
                      </span>
                      <span className="ev-reg__dropzone-title">
                        Adicionar cartaz ou fotos do evento ({photos.length}/{MAX_PHOTOS})
                      </span>
                      <span className="det-muted">JPG, PNG ou WebP — máximo {MAX_IMAGE_MB} MB por imagem</span>
                    </label>
                  )}

                  {photoError && (
                    <p className="ev-reg__error ev-reg__photo-error" role="alert">
                      {photoError}
                    </p>
                  )}

                  {photos.length > 0 && (
                    <div className="ev-reg__photo-grid">
                      {photos.map((photo, index) => (
                        <div key={photo.key} className="ev-reg__photo-card">
                          {index === 0 && <span className="ev-reg__photo-tag">Capa</span>}
                          <button
                            type="button"
                            className="ev-reg__photo-remove"
                            onClick={() => handlePhotoRemove(photo)}
                            aria-label={`Remover ${photo.name}`}
                          >
                            <Icon name="close" size={14} />
                          </button>
                          <img src={photo.previewUrl} alt={photo.name} />
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <aside className="ev-reg__aside">
                <section className="det-panel det-panel--status">
                  <h2>Publicar evento</h2>
                  <p className="det-muted">
                    Confira o nome, a data e o horário antes de confirmar o agendamento.
                  </p>

                  <div className="ev-reg__aside-actions">
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? "Salvando..." : "Confirmar evento"}
                    </button>
                    <Link to={`/venues/${id}`} className="btn-app btn-app--secondary">
                      Cancelar
                    </Link>
                  </div>
                </section>
              </aside>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
