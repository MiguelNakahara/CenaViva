import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../../services/api";
import { useModal } from "../../feedback/context/ModalContext";
import "./ReviewForm.css";

const MIN_COMMENT_LENGTH = 10;
const MAX_COMMENT_LENGTH = 255;
const MAX_PHOTOS = 5;
const MAX_IMAGE_MB = 2;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const RATING_LABELS = {
  1: "Péssimo",
  2: "Ruim",
  3: "Regular",
  4: "Bom",
  5: "Excelente",
};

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

function formatReviewDate(value) {
  if (!value) return "";
  const normalized = String(value).trim().replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

function StarIcon({ filled }) {
  return (
    <svg
      className="rev-star-svg"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg
      className="rev-icon"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function getLoggedUserId() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null")?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Lista de avaliações com média, estrelas, comentário, fotos anexadas e exclusão própria.
 */
export function ReviewList({ reviews = [], variant = "light", onDeleteReview }) {
  const modal = useModal();
  const loggedUserId = getLoggedUserId();
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  async function handleDelete(reviewId) {
    if (!reviewId || deletingId !== null) return;
    const confirmed = await modal.confirm({
      type: "warning",
      title: "Excluir avaliação?",
      message: "Deseja mesmo excluir esta avaliação? Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    setDeletingId(reviewId);
    setDeleteError("");
    try {
      await api.delete(`/reviews/${reviewId}`);
      onDeleteReview?.(reviewId);
    } catch (error) {
      console.error("Erro ao excluir avaliação:", error);
      setDeleteError(
        error?.response?.data?.message ||
          "Não foi possível excluir a avaliação agora."
      );
    } finally {
      setDeletingId(null);
    }
  }

  if (!Array.isArray(reviews) || reviews.length === 0) {
    return (
      <p className={`rev-empty rev-empty--${variant}`}>
        Ainda não há avaliações. Seja o primeiro a avaliar!
      </p>
    );
  }

  const average =
    reviews.reduce((sum, item) => sum + Number(item?.rating ?? 0), 0) / reviews.length;

  return (
    <div className={`rev-list-wrap rev-list-wrap--${variant}`}>
      <div className="rev-summary">
        <span className="rev-summary__score">{average.toFixed(1).replace(".", ",")}</span>
        <div className="rev-summary__meta">
          <span className="rev-summary__stars" aria-label={`Média ${average.toFixed(1)} de 5`}>
            {[1, 2, 3, 4, 5].map((value) => (
              <span
                key={value}
                className={value <= Math.round(average) ? "rev-static-star--filled" : "rev-static-star"}
              >
                <StarIcon filled={value <= Math.round(average)} />
              </span>
            ))}
          </span>
          <span className="rev-summary__count">
            {reviews.length} {reviews.length === 1 ? "avaliação" : "avaliações"}
          </span>
        </div>
      </div>

      {deleteError && (
        <p className="rev-error" role="alert" style={{ marginBottom: "10px" }}>
          {deleteError}
        </p>
      )}

      <ul className="rev-list">
        {reviews.map((review, index) => {
          const rating = Number(review?.rating ?? 0);
          const authorName = String(review?.user?.name ?? "Usuário").trim() || "Usuário";
          const dateLabel = formatReviewDate(review?.created_at);
          const images = (Array.isArray(review?.images) ? review.images : [])
            .map((img) => getStorageUrl(img))
            .filter(Boolean);
          const authorId = review?.reviewer_id ?? review?.user?.id ?? null;
          const canDelete =
            Boolean(review?.id) &&
            loggedUserId !== null &&
            authorId !== null &&
            String(loggedUserId) === String(authorId);

          return (
            <li key={review?.id ?? `rev-${index}`} className="rev-card">
              <div className="rev-card__head">
                <div>
                  <strong className="rev-card__author">{authorName}</strong>
                  {dateLabel && <span className="rev-card__date">{dateLabel}</span>}
                </div>
                <div className="rev-card__head-right">
                  <span className="rev-card__stars" aria-label={`Nota ${rating} de 5`}>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <span
                        key={value}
                        className={value <= rating ? "rev-static-star--filled" : "rev-static-star"}
                      >
                        <StarIcon filled={value <= rating} />
                      </span>
                    ))}
                  </span>
                  {canDelete && (
                    <button
                      type="button"
                      className="rev-card__delete-btn"
                      onClick={() => handleDelete(review.id)}
                      disabled={deletingId === review.id}
                    >
                      {deletingId === review.id ? "Excluindo…" : "Excluir"}
                    </button>
                  )}
                </div>
              </div>

              {review?.comment && <p className="rev-card__comment">{review.comment}</p>}

              {images.length > 0 && (
                <div className="rev-card__photos">
                  {images.map((src, imgIdx) => (
                    <a
                      key={`${src}-${imgIdx}`}
                      href={src}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rev-card__photo"
                      aria-label={`Abrir foto ${imgIdx + 1} da avaliação`}
                    >
                      <img src={src} alt={`Foto ${imgIdx + 1} da avaliação`} loading="lazy" />
                    </a>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Formulário reutilizável de avaliação (1–5 estrelas, comentário e fotos opcionais).
 * Integrado com POST /api/reviews.
 */
export default function ReviewForm({
  variant = "light",
  targetType,
  targetId,
  title = "Deixar uma avaliação",
  subtitle = "Compartilhe sua experiência com uma nota, um comentário e fotos opcionais.",
  placeholder = "Conte como foi a sua experiência…",
  buttonLabel = "Enviar avaliação",
  alreadyReviewed = false,
  onSuccess,
}) {
  const location = useLocation();
  const isAuthenticated = Boolean(localStorage.getItem("token"));
  const baseId = useId();
  const commentId = `${baseId}-comment`;
  const fileInputId = `${baseId}-files`;

  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState("");
  const [photos, setPhotos] = useState([]);
  const [photoError, setPhotoError] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState({ type: "", message: "" });

  const blobUrlsRef = useRef([]);
  const submittingRef = useRef(false);

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const displayRating = hoveredRating || rating;

  function handleSelectRating(value) {
    setRating(value);
    setErrors((prev) => ({ ...prev, rating: "" }));
    setSubmitFeedback({ type: "", message: "" });
  }

  function handleStarKeyDown(event, value) {
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      handleSelectRating(Math.min(5, value + 1));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      handleSelectRating(Math.max(1, value - 1));
    }
  }

  function handlePhotosAdd(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (files.length === 0) return;

    const remaining = Math.max(0, MAX_PHOTOS - photos.length);
    const added = [];
    let message = "";

    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        message = message || `${file.name}: use imagens JPG, PNG ou WebP.`;
        continue;
      }
      if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
        message = message || `${file.name}: máximo de ${MAX_IMAGE_MB} MB por foto.`;
        continue;
      }
      if (added.length >= remaining) {
        message = message || `Você pode anexar no máximo ${MAX_PHOTOS} fotos.`;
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

    setPhotoError(message);
    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added]);
      setSubmitFeedback({ type: "", message: "" });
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
    if (submitting || submittingRef.current) return;

    const nextErrors = {};
    const trimmedComment = comment.trim();

    if (rating < 1 || rating > 5) {
      nextErrors.rating = "Selecione uma nota de 1 a 5 estrelas.";
    }
    if (!trimmedComment) {
      nextErrors.comment = "Escreva um comentário sobre sua experiência.";
    } else if (trimmedComment.length < MIN_COMMENT_LENGTH) {
      nextErrors.comment = `O comentário deve ter pelo menos ${MIN_COMMENT_LENGTH} caracteres.`;
    } else if (trimmedComment.length > MAX_COMMENT_LENGTH) {
      nextErrors.comment = `O comentário deve ter no máximo ${MAX_COMMENT_LENGTH} caracteres.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSubmitFeedback({ type: "", message: "" });
      return;
    }

    if (!targetType || targetId === undefined || targetId === null) {
      setSubmitFeedback({
        type: "error",
        message: "Não foi possível identificar o item a ser avaliado.",
      });
      return;
    }

    setErrors({});
    setSubmitFeedback({ type: "", message: "" });
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const payload = new FormData();
      payload.append("target_type", String(targetType));
      payload.append("target_id", String(targetId));
      payload.append("rating", String(rating));
      payload.append("comment", trimmedComment);

      photos.forEach((photo) => {
        payload.append("images[]", photo.file);
      });

      const response = await api.post("/reviews", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setSubmitFeedback({
        type: "success",
        message: response.data?.message || "Avaliação enviada com sucesso!",
      });
      setRating(0);
      setHoveredRating(0);
      setComment("");
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      blobUrlsRef.current = [];
      setPhotos([]);
      setPhotoError("");

      onSuccess?.(response.data?.data ?? null);
    } catch (error) {
      console.error("Erro ao enviar avaliação:", error);
      const serverErrors = error?.response?.data?.errors ?? {};
      const mappedErrors = {};

      for (const [key, messages] of Object.entries(serverErrors)) {
        const msg = Array.isArray(messages) ? messages[0] : String(messages);
        if (key === "rating") mappedErrors.rating = msg;
        else if (key === "comment") mappedErrors.comment = msg;
        else if (key.startsWith("images")) setPhotoError(msg);
      }

      if (Object.keys(mappedErrors).length > 0) {
        setErrors(mappedErrors);
      }

      const message =
        error?.response?.data?.message ||
        "Não foi possível enviar a avaliação. Tente novamente.";
      setSubmitFeedback({ type: "error", message });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  if (!isAuthenticated) {
    return (
      <div className={`rev-form rev-form--${variant} rev-form--notice`} role="note">
        <p className="rev-form__subtitle">
          Para deixar uma avaliação, é necessário entrar na sua conta.
        </p>
        <div>
          <Link
            to="/login"
            state={{
              prevRoute: `${location.pathname}${location.search}`,
              authNotice: "Entre na sua conta para publicar uma avaliação.",
            }}
            className="btn-app btn-app--secondary"
          >
            Fazer login para avaliar
          </Link>
        </div>
      </div>
    );
  }

  if (alreadyReviewed) {
    return (
      <div className={`rev-form rev-form--${variant} rev-form--notice`} role="status">
        <p className="rev-form__subtitle">
          Você já avaliou este item. Para enviar uma nova avaliação, exclua a anterior.
        </p>
      </div>
    );
  }

  return (
    <form
      className={`rev-form rev-form--${variant}`}
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="rev-form__head">
        <h3>{title}</h3>
        {subtitle && <p className="rev-form__subtitle">{subtitle}</p>}
      </div>

      {submitFeedback.message && (
        <div
          className={`rev-form__banner rev-form__banner--${submitFeedback.type}`}
          role={submitFeedback.type === "error" ? "alert" : "status"}
        >
          {submitFeedback.message}
        </div>
      )}

      {/* Nota de 1 a 5 estrelas */}
      <div className="rev-field">
        <span className="rev-label">
          Sua nota <span className="rev-required" aria-hidden="true">*</span>
        </span>
        <div
          className="rev-stars-row"
          role="radiogroup"
          aria-label="Nota de 1 a 5 estrelas"
          onMouseLeave={() => setHoveredRating(0)}
        >
          {[1, 2, 3, 4, 5].map((value) => {
            const isSelected = rating === value;
            const isFilled = value <= displayRating;

            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`${value} ${value === 1 ? "estrela" : "estrelas"} — ${RATING_LABELS[value]}`}
                className={`rev-star-btn${isFilled ? " rev-star-btn--filled" : ""}`}
                onClick={() => handleSelectRating(value)}
                onMouseEnter={() => setHoveredRating(value)}
                onKeyDown={(e) => handleStarKeyDown(e, value)}
              >
                <StarIcon filled={isFilled} />
              </button>
            );
          })}
          {displayRating > 0 && (
            <span className="rev-rating-text">
              {displayRating}/5 · {RATING_LABELS[displayRating]}
            </span>
          )}
        </div>
        {errors.rating && (
          <p className="rev-error" role="alert">
            {errors.rating}
          </p>
        )}
      </div>

      {/* Comentário */}
      <div className="rev-field">
        <label htmlFor={commentId} className="rev-label">
          Comentário <span className="rev-required" aria-hidden="true">*</span>
        </label>
        <textarea
          id={commentId}
          rows={4}
          maxLength={MAX_COMMENT_LENGTH}
          className="rev-textarea"
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            setErrors((prev) => ({ ...prev, comment: "" }));
            setSubmitFeedback({ type: "", message: "" });
          }}
          placeholder={placeholder}
          aria-invalid={errors.comment ? "true" : undefined}
        />
        <div className="rev-meta-row">
          {errors.comment ? (
            <span className="rev-error" role="alert">
              {errors.comment}
            </span>
          ) : (
            <span className="rev-hint-min">Mínimo de {MIN_COMMENT_LENGTH} caracteres</span>
          )}
          <span className="rev-counter">
            {comment.length}/{MAX_COMMENT_LENGTH}
          </span>
        </div>
      </div>

      {/* Anexo de fotos */}
      <div className="rev-field">
        <span className="rev-label">Fotos (opcional)</span>

        {photos.length < MAX_PHOTOS && (
          <label htmlFor={fileInputId} className="rev-dropzone">
            <input
              id={fileInputId}
              type="file"
              accept={ALLOWED_IMAGE_TYPES.join(",")}
              multiple
              className="rev-sr-only"
              onChange={handlePhotosAdd}
            />
            <span className="rev-dropzone__icon">
              <UploadIcon />
            </span>
            <span className="rev-dropzone__text">
              Anexar fotos ({photos.length}/{MAX_PHOTOS})
            </span>
            <span className="rev-dropzone__hint">
              JPG, PNG ou WebP · máx. {MAX_IMAGE_MB} MB cada
            </span>
          </label>
        )}

        {photoError && (
          <p className="rev-error" role="alert">
            {photoError}
          </p>
        )}

        {photos.length > 0 && (
          <ul className="rev-photos" aria-label="Fotos anexadas à avaliação">
            {photos.map((photo) => (
              <li key={photo.key} className="rev-photo">
                <img src={photo.previewUrl} alt={photo.name} />
                <button
                  type="button"
                  className="rev-photo__remove"
                  onClick={() => handlePhotoRemove(photo)}
                  aria-label={`Remover ${photo.name}`}
                >
                  <CloseIcon />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rev-actions">
        <button type="submit" className="btn btn-primary rev-submit" disabled={submitting}>
          {submitting ? "Enviando…" : buttonLabel}
        </button>
      </div>
    </form>
  );
}
