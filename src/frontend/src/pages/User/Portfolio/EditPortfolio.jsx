import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../../services/api";
import { useModal } from "../../../feedback/context/ModalContext";
import { useToast } from "../../../feedback/context/ToastContext";
import "./Portfolio.css";
import "./EditPortfolio.css";

/* ==========================================================================
   1. CONFIGURAÇÕES E ÍCONES
   ========================================================================== */

const MAX_VIDEOS = 5;

function getArtistUrl(id) {
  return `/artist/${id}`;
}

const ICONS = {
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
  check: <polyline points="20 6 9 17 4 12" />,
  plus: (
    <>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </>
  ),
  file: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </>
  ),
  message: (
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  ),
  phone: (
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </>
  ),
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </>
  ),
  "arrow-left": (
    <>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </>
  ),
  "arrow-up-right": (
    <>
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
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
      className="pft-icon"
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
   2. FUNÇÕES AUXILIARES E MÁSCARAS
   ========================================================================== */

function getApiOrigin() {
  try {
    return new URL(api.defaults.baseURL).origin;
  } catch {
    return "";
  }
}

const API_ORIGIN = getApiOrigin();

function getFileUrl(file) {
  const path = typeof file === "string" ? file : (file?.url ?? file?.path ?? file?.file_url);
  if (!path) return "";
  if (path.startsWith("http") || path.startsWith("blob:")) return path;
  const cleanPath = String(path).trim().replace(/^\/+/, "");
  if (!cleanPath) return "";
  const storagePath = cleanPath.startsWith("storage/") ? cleanPath : `storage/${cleanPath}`;
  return `${API_ORIGIN}/${storagePath}`;
}

function onlyDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function maskPhone(value) {
  let digits = onlyDigits(value);
  if (digits.startsWith("55") && digits.length > 11) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);

  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function maskCnpj(value) {
  const digits = onlyDigits(value).slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

function toBoolean(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function isImageFile(item) {
  if (item?.file) return item.file.type.startsWith("image/");
  const url = String(item?.url ?? item?.name ?? "").toLowerCase();
  return /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/.test(url);
}

function extractFileName(item, fallback = "Arquivo anexado") {
  if (item?.file?.name) return item.file.name;
  if (item?.name) return item.name;
  const raw = String(item?.url ?? item?.path ?? "");
  const last = raw.split("/").pop()?.split("?")[0];
  return last || fallback;
}

/* ==========================================================================
   3. PREVIEW DE ARQUIVO COM BOTÃO X
   ========================================================================== */

function FilePreviewItem({ item, onRemove, variant = "media" }) {
  const showImage = isImageFile(item);

  return (
    <div className={`epft-preview epft-preview--${variant}`}>
      <button
        type="button"
        className="epft-preview__remove"
        onClick={onRemove}
        aria-label={`Remover ${item.name}`}
        title="Remover arquivo"
      >
        <Icon name="close" size={14} />
      </button>

      {showImage ? (
        <img className="epft-preview__img" src={item.previewUrl} alt={item.name} />
      ) : (
        <div className="epft-preview__doc">
          <span className="epft-preview__doc-icon">
            <Icon name="file" size={24} />
          </span>
          <span className="epft-preview__doc-name" title={item.name}>
            {item.name}
          </span>
          {item.previewUrl && (
            <a
              className="epft-preview__doc-link"
              href={item.previewUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Visualizar
              <Icon name="arrow-up-right" size={13} />
            </a>
          )}
        </div>
      )}

      {showImage && (
        <span className="epft-preview__caption" title={item.name}>
          {item.name}
        </span>
      )}
    </div>
  );
}

/* ==========================================================================
   4. PÁGINA EDIT PORTFOLIO
   ========================================================================== */

export default function EditPortfolio() {
  const { id } = useParams();
  const navigate = useNavigate();
  const modal = useModal();
  const toast = useToast();
  const [isPublished, setIsPublished] = useState(true);
  const [togglingPublish, setTogglingPublish] = useState(false);

  let storedUser = null;
  try {
    storedUser = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    storedUser = null;
  }
  const loggedUserId = storedUser?.id ?? null;
  const isAdmin = Boolean(storedUser?.is_admin);
  const canAccessById = isAdmin || (loggedUserId !== null && String(loggedUserId) === String(id));

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "", errors: [] });

  const [allCategories, setAllCategories] = useState([]);
  const [allSocialMedias, setAllSocialMedias] = useState([]);

  const [form, setForm] = useState({
    artistic_name: "",
    description: "",
    fee: "",
    cnpj: "",
    available_hire: false,
    issues_invoice: false,
    has_mei: false,
    has_cnpj: false,
    whatsapp: "",
    comercial_phone: "",
    website: "",
    spotify: "",
    youtube_links: [""],
    categories: [],
    social_medias: {},
  });

  const [gallery, setGallery] = useState([]);
  const [removedImageIds, setRemovedImageIds] = useState([]);

  const [curriculum, setCurriculum] = useState(null);
  const [removedCurriculumId, setRemovedCurriculumId] = useState(null);

  const [clipping, setClipping] = useState([]);
  const [removedClippingIds, setRemovedClippingIds] = useState([]);

  const blobUrlsRef = useRef([]);

  function registerBlobUrl(file) {
    const url = URL.createObjectURL(file);
    blobUrlsRef.current.push(url);
    return url;
  }

  useEffect(() => {
    return () => {
      blobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (!canAccessById) {
      toast.warning({
        title: "Acesso negado",
        message: "Você não tem permissão para editar este portfólio.",
      });
      navigate(id ? `/portfolios/${id}` : "/", { replace: true });
      return;
    }

    let ignore = false;

    async function loadData() {
      setLoading(true);
      setLoadError("");

      try {
        const [artistRes, catRes, socialRes] = await Promise.all([
          api.get(getArtistUrl(id)),
          api.get("/categories/artist").catch(() => ({ data: [] })),
          api.get("/social-medias").catch(() => ({ data: [] })),
        ]);

        if (ignore) return;

        let raw = artistRes.data?.data ?? artistRes.data;
        if (Array.isArray(raw)) raw = raw[0];
        if (!raw) {
          setLoadError("Portfólio não encontrado.");
          return;
        }

        const ownerId = raw.user_id ?? raw.user?.id;
        if (!isAdmin && loggedUserId !== null && ownerId !== undefined && String(ownerId) !== String(loggedUserId)) {
          toast.warning({
            title: "Acesso negado",
            message: "Você não tem permissão para editar este portfólio.",
          });
          navigate(`/portfolios/${id}`, { replace: true });
          return;
        }

        const categoriesList = Array.isArray(catRes.data?.data ?? catRes.data)
          ? (catRes.data?.data ?? catRes.data)
          : [];
        const socialsList = Array.isArray(socialRes.data?.data ?? socialRes.data)
          ? (socialRes.data?.data ?? socialRes.data)
          : [];

        setAllCategories(categoriesList);
        setAllSocialMedias(socialsList);
        setIsPublished(raw.is_published === undefined ? true : Boolean(raw.is_published));

        const info = raw.info && typeof raw.info === "object" ? raw.info : {};
        const links = Array.isArray(raw.links) ? raw.links : [];
        const images = Array.isArray(raw.images) ? raw.images : [];
        const documents = Array.isArray(raw.documents) ? raw.documents : [];

        const websiteFromLinks =
          links.find((l) => String(l?.type ?? "").toLowerCase() === "website")?.url ?? "";
        const spotifyFromLinks =
          links.find((l) => String(l?.type ?? "").toLowerCase() === "spotify")?.url ?? "";
        const youtubeLinks = links
          .filter((l) => String(l?.type ?? "").toLowerCase() === "youtube")
          .map((l) => l.url)
          .filter(Boolean);

        const socialMap = {};
        socialsList.forEach((s) => {
          socialMap[s.id] = "";
        });
        if (Array.isArray(raw.social_medias)) {
          raw.social_medias.forEach((sm) => {
            const smId = sm.id ?? sm.social_media_id;
            const access = sm?.pivot?.access ?? sm?.access ?? sm?.url ?? "";
            if (smId !== undefined) socialMap[smId] = String(access);
          });
        }

        const selectedCategoryIds = Array.isArray(raw.categories)
          ? raw.categories.map((c) => (typeof c === "object" ? c.id : c)).filter(Boolean)
          : [];

        setForm({
          artistic_name: raw.artistic_name ?? raw.stage_name ?? raw.name ?? "",
          description: raw.description ?? info.description ?? "",
          fee: raw.fee ?? raw.average_fee ?? "",
          cnpj: maskCnpj(info.cnpj ?? raw.cnpj ?? ""),
          available_hire: toBoolean(raw.available_hire ?? raw.available_for_hire),
          issues_invoice: toBoolean(raw.issues_invoice),
          has_mei: toBoolean(raw.has_mei),
          has_cnpj: toBoolean(raw.has_cnpj),
          whatsapp: maskPhone(info.whatsapp ?? raw.whatsapp ?? ""),
          comercial_phone: maskPhone(info.comercial_phone ?? raw.comercial_phone ?? ""),
          website: info.website ?? websiteFromLinks ?? raw.website ?? "",
          spotify: raw.spotify ?? spotifyFromLinks ?? "",
          youtube_links: youtubeLinks.length > 0 ? youtubeLinks : [""],
          categories: selectedCategoryIds,
          social_medias: socialMap,
        });

        const existingGallery = images
          .filter((img) => {
            const type = String(img?.type ?? "").toLowerCase();
            return type !== "avatar" && type !== "clipping";
          })
          .map((img, idx) => ({
            key: `existing-img-${img.id ?? idx}`,
            id: img.id ?? null,
            previewUrl: getFileUrl(img),
            name: extractFileName(img, `Foto ${idx + 1}`),
            isExisting: true,
          }))
          .filter((img) => img.previewUrl);
        setGallery(existingGallery);

        const existingResume = documents.find((doc) =>
          ["curriculum", "resume", "cv", "curriculo", "currículo"].includes(
            String(doc?.type ?? "").toLowerCase(),
          ),
        );
        if (existingResume) {
          setCurriculum({
            key: `existing-cv-${existingResume.id ?? "cv"}`,
            id: existingResume.id ?? null,
            previewUrl: getFileUrl(existingResume),
            name: extractFileName(existingResume, "Currículo.pdf"),
            isExisting: true,
          });
        }

        const clippingDocs = documents.filter((doc) =>
          ["clipping", "press", "press_clipping", "imprensa"].includes(
            String(doc?.type ?? "").toLowerCase(),
          ),
        );
        const clippingImgs = images.filter(
          (img) => String(img?.type ?? "").toLowerCase() === "clipping",
        );

        const existingClipping = [...clippingDocs, ...clippingImgs]
          .map((item, idx) => ({
            key: `existing-clip-${item.id ?? idx}-${idx}`,
            id: item.id ?? null,
            previewUrl: getFileUrl(item),
            name: extractFileName(item, `Clipping ${idx + 1}`),
            isExisting: true,
          }))
          .filter((item) => item.previewUrl);
        setClipping(existingClipping);
      } catch (error) {
        if (ignore) return;
        console.error("Erro ao carregar edição do portfólio:", error);
        setLoadError("Não foi possível carregar os dados do portfólio.");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadData();
    return () => {
      ignore = true;
    };
  }, [id]);

  /* ---------------- Handlers ---------------- */

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    if (type === "checkbox") {
      setForm((prev) => ({ ...prev, [name]: checked }));
      return;
    }

    if (name === "whatsapp" || name === "comercial_phone") {
      setForm((prev) => ({ ...prev, [name]: maskPhone(value) }));
      return;
    }

    if (name === "cnpj") {
      setForm((prev) => ({ ...prev, cnpj: maskCnpj(value) }));
      return;
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function toggleCategory(categoryId) {
    setForm((prev) => {
      const exists = prev.categories.includes(categoryId);
      return {
        ...prev,
        categories: exists
          ? prev.categories.filter((item) => item !== categoryId)
          : [...prev.categories, categoryId],
      };
    });
  }

  function handleSocialChange(socialId, value) {
    setForm((prev) => ({
      ...prev,
      social_medias: { ...prev.social_medias, [socialId]: value },
    }));
  }

  function handleYoutubeChange(index, value) {
    setForm((prev) => {
      const updated = [...prev.youtube_links];
      updated[index] = value;
      return { ...prev, youtube_links: updated };
    });
  }

  function addYoutubeLink() {
    if (form.youtube_links.length >= MAX_VIDEOS) return;
    setForm((prev) => ({ ...prev, youtube_links: [...prev.youtube_links, ""] }));
  }

  function removeYoutubeLink(index) {
    setForm((prev) => {
      const filtered = prev.youtube_links.filter((_, i) => i !== index);
      return { ...prev, youtube_links: filtered.length > 0 ? filtered : [""] };
    });
  }

  function handleGalleryAdd(event) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const newItems = files.map((file, idx) => ({
      key: `new-img-${Date.now()}-${idx}-${file.name}`,
      file,
      previewUrl: registerBlobUrl(file),
      name: file.name,
      isExisting: false,
    }));

    setGallery((prev) => [...prev, ...newItems]);
    event.target.value = "";
  }

  function handleGalleryRemove(itemToRemove) {
    if (itemToRemove.isExisting && itemToRemove.id) {
      setRemovedImageIds((prev) => [...prev, itemToRemove.id]);
    }
    setGallery((prev) => prev.filter((item) => item.key !== itemToRemove.key));
  }

  function handleCurriculumChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (curriculum?.isExisting && curriculum.id) {
      setRemovedCurriculumId(curriculum.id);
    }

    setCurriculum({
      key: `new-cv-${Date.now()}-${file.name}`,
      file,
      previewUrl: registerBlobUrl(file),
      name: file.name,
      isExisting: false,
    });
    event.target.value = "";
  }

  function handleCurriculumRemove() {
    if (curriculum?.isExisting && curriculum.id) {
      setRemovedCurriculumId(curriculum.id);
    }
    setCurriculum(null);
  }

  function handleClippingAdd(event) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const newItems = files.map((file, idx) => ({
      key: `new-clip-${Date.now()}-${idx}-${file.name}`,
      file,
      previewUrl: registerBlobUrl(file),
      name: file.name,
      isExisting: false,
    }));

    setClipping((prev) => [...prev, ...newItems]);
    event.target.value = "";
  }

  function handleClippingRemove(itemToRemove) {
    if (itemToRemove.isExisting && itemToRemove.id) {
      setRemovedClippingIds((prev) => [...prev, itemToRemove.id]);
    }
    setClipping((prev) => prev.filter((item) => item.key !== itemToRemove.key));
  }

  /* ---------------- Envio PUT /artist/{id} ---------------- */

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setFeedback({ type: "", message: "", errors: [] });

    try {
      const payload = new FormData();
      payload.append("_method", "PUT");

      payload.append("artistic_name", form.artistic_name.trim());
      payload.append("description", form.description.trim());
      payload.append("fee", form.fee !== "" ? String(form.fee) : "");
      payload.append("cnpj", onlyDigits(form.cnpj));

      payload.append("available_hire", form.available_hire ? "1" : "0");
      payload.append("issues_invoice", form.issues_invoice ? "1" : "0");
      payload.append("has_mei", form.has_mei ? "1" : "0");
      payload.append("has_cnpj", form.has_cnpj ? "1" : "0");

      payload.append("whatsapp", onlyDigits(form.whatsapp));
      payload.append("comercial_phone", onlyDigits(form.comercial_phone));
      payload.append("website", form.website.trim());
      payload.append("spotify", form.spotify.trim());

      form.youtube_links
        .map((link) => link.trim())
        .filter(Boolean)
        .forEach((link) => payload.append("youtube_links[]", link));

      form.categories.forEach((catId) => payload.append("categories[]", catId));

      Object.entries(form.social_medias).forEach(([socialId, access]) => {
        const clean = String(access ?? "").trim();
        if (clean) payload.append(`social_medias[${socialId}]`, clean);
      });

      gallery
        .filter((item) => !item.isExisting && item.file)
        .forEach((item) => payload.append("images[]", item.file));
      removedImageIds.forEach((imgId) => payload.append("removed_images[]", imgId));

      if (curriculum && !curriculum.isExisting && curriculum.file) {
        payload.append("curriculum", curriculum.file);
      }
      if (removedCurriculumId) {
        payload.append("removed_curriculum", String(removedCurriculumId));
      }

      clipping
        .filter((item) => !item.isExisting && item.file)
        .forEach((item) => payload.append("clipping[]", item.file));
      removedClippingIds.forEach((clipId) => payload.append("removed_clipping[]", clipId));

      await api.post(getArtistUrl(id), payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setFeedback({
        type: "success",
        message: "Portfólio atualizado com sucesso!",
        errors: [],
      });

      setTimeout(() => navigate(`/portfolios/${id}`), 900);
    } catch (error) {
      const apiErrors = error?.response?.data?.errors
        ? Object.values(error.response.data.errors).flat()
        : [];
      const message =
        error?.response?.data?.message || "Não foi possível salvar as alterações. Verifique os campos.";

      setFeedback({ type: "error", message, errors: apiErrors });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish() {
    if (togglingPublish) return;
    const nextValue = !isPublished;
    const confirmed = await modal.confirm({
      type: "warning",
      title: nextValue ? "Publicar portfólio?" : "Despublicar portfólio?",
      message: nextValue
        ? "Seu portfólio voltará a aparecer nas buscas públicas e na página inicial."
        : "Seu portfólio ficará oculto do catálogo e das buscas públicas, mas sua conta e seus dados serão preservados.",
      confirmLabel: nextValue ? "Publicar" : "Despublicar",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    setTogglingPublish(true);
    try {
      const response = await api.patch(`/artist/${id}/publish`, { is_published: nextValue });
      setIsPublished(Boolean(response.data?.is_published ?? nextValue));
      toast.success({
        title: nextValue ? "Portfólio publicado" : "Portfólio despublicado",
        message: response.data?.message || "",
      });
    } catch (error) {
      toast.error({
        title: "Erro ao alterar visibilidade",
        message: error?.response?.data?.message || "Tente novamente em instantes.",
      });
    } finally {
      setTogglingPublish(false);
    }
  }

  /* ---------------- Renderização ---------------- */

  if (loading) {
    return (
      <div className="pft-page">
        <header className="pft-hero">
          <div className="pft-container">
            <h1>Editando portfólio…</h1>
          </div>
        </header>
        <div className="pft-container pft-skeleton-area" role="status">
          <div className="pft-skeleton pft-skeleton--text" />
          <div className="pft-skeleton pft-skeleton--photo" />
          <div className="pft-skeleton pft-skeleton--text" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="pft-page">
        <div className="pft-container pft-section">
          <div className="pft-message" role="alert">
            <div className="pft-message__icon">
              <Icon name="alert" size={28} />
            </div>
            <h2>{loadError}</h2>
            <Link to={`/portfolios/${id}`} className="btn btn-primary">
              Voltar ao portfólio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pft-page epft-page">
      <form onSubmit={handleSubmit} noValidate>
        {/* ---------- TOPO ---------- */}
        <header className="pft-hero">
          <div className="pft-container">
            <div className="epft-hero-top">
              <Link to={`/portfolios/${id}`} className="epft-back-link">
                <Icon name="arrow-left" size={16} />
                Voltar ao portfólio
              </Link>

              <div className="epft-actions">
                <Link to={`/portfolios/${id}`} className="btn-app btn-app--secondary epft-btn-outline">
                  Cancelar
                </Link>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "Salvando..." : "Salvar alterações"}
                </button>
              </div>
            </div>

            <div className="epft-hero-field">
              <label htmlFor="artistic_name" className="pft-label">
                Nome artístico
              </label>
              <input
                id="artistic_name"
                name="artistic_name"
                type="text"
                className="epft-input epft-input--hero"
                value={form.artistic_name}
                onChange={handleChange}
                placeholder="Seu nome artístico"
                required
              />
            </div>

            <div className="epft-hero-categories">
              <span className="pft-label">Categorias de atuação</span>
              <div className="epft-chips" role="group" aria-label="Selecione suas categorias">
                {allCategories.map((cat) => {
                  const selected = form.categories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      className={`epft-chip ${selected ? "epft-chip--selected" : ""}`}
                      onClick={() => toggleCategory(cat.id)}
                      aria-pressed={selected}
                    >
                      {selected && <Icon name="check" size={14} />}
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </header>

        <div className="pft-container">
          {feedback.message && (
            <div className={`epft-alert epft-alert--${feedback.type}`} role="alert">
              <p className="epft-alert__title">{feedback.message}</p>
              {feedback.errors.length > 0 && (
                <ul className="epft-alert__list">
                  {feedback.errors.map((err, index) => (
                    <li key={index}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* ---------- SOBRE O ARTISTA ---------- */}
          <section className="pft-section" aria-labelledby="epft-about-title">
            <h2 id="epft-about-title" className="pft-label">
              Sobre o artista
            </h2>

            <div className="pft-about">
              <p className="pft-headline">
                Conte a história de{" "}
                <span className="pft-headline__mark">{form.artistic_name || "seu trabalho"}</span>.
              </p>

              <div className="epft-field">
                <label htmlFor="description" className="epft-field__label">
                  Biografia / Apresentação
                </label>
                <textarea
                  id="description"
                  name="description"
                  className="epft-textarea"
                  rows={6}
                  value={form.description}
                  onChange={handleChange}
                  placeholder="Fale sobre sua trajetória, estilo artístico e principais apresentações..."
                />
              </div>
            </div>

            {/* Informações de contratação */}
            <div className="pft-facts">
              <div className="epft-field">
                <label htmlFor="fee" className="epft-field__label">
                  Cachê médio (R$)
                </label>
                <input
                  id="fee"
                  name="fee"
                  type="number"
                  min="0"
                  step="0.01"
                  className="epft-input"
                  value={form.fee}
                  onChange={handleChange}
                  placeholder="Ex: 1500.00"
                />
              </div>

              <div className="epft-field">
                <label htmlFor="cnpj" className="epft-field__label">
                  CNPJ (opcional)
                </label>
                <input
                  id="cnpj"
                  name="cnpj"
                  type="text"
                  className="epft-input"
                  value={form.cnpj}
                  onChange={handleChange}
                  placeholder="00.000.000/0000-00"
                  maxLength={18}
                />
              </div>
            </div>

            <div className="epft-checkbox-grid">
              <label className="epft-checkbox-card">
                <input
                  type="checkbox"
                  name="available_hire"
                  checked={form.available_hire}
                  onChange={handleChange}
                />
                <span className="epft-checkbox-card__box">
                  <Icon name="check" size={14} />
                </span>
                <span className="epft-checkbox-card__text">
                  <strong>Disponível para contratação</strong>
                  <small>Exibe o selo de disponibilidade no topo do portfólio</small>
                </span>
              </label>

              <label className="epft-checkbox-card">
                <input
                  type="checkbox"
                  name="issues_invoice"
                  checked={form.issues_invoice}
                  onChange={handleChange}
                />
                <span className="epft-checkbox-card__box">
                  <Icon name="check" size={14} />
                </span>
                <span className="epft-checkbox-card__text">
                  <strong>Emite fatura / nota fiscal</strong>
                  <small>Informa contratantes sobre emissão de NF</small>
                </span>
              </label>

              <label className="epft-checkbox-card">
                <input
                  type="checkbox"
                  name="has_mei"
                  checked={form.has_mei}
                  onChange={handleChange}
                />
                <span className="epft-checkbox-card__box">
                  <Icon name="check" size={14} />
                </span>
                <span className="epft-checkbox-card__text">
                  <strong>Possui MEI</strong>
                  <small>Microempreendedor Individual ativo</small>
                </span>
              </label>

              <label className="epft-checkbox-card">
                <input
                  type="checkbox"
                  name="has_cnpj"
                  checked={form.has_cnpj}
                  onChange={handleChange}
                />
                <span className="epft-checkbox-card__box">
                  <Icon name="check" size={14} />
                </span>
                <span className="epft-checkbox-card__text">
                  <strong>Possui CNPJ</strong>
                  <small>Atua como pessoa jurídica</small>
                </span>
              </label>
            </div>
          </section>

          {/* ---------- GALERIA DE FOTOS ---------- */}
          <section className="pft-section" aria-labelledby="epft-gallery-title">
            <h2 id="epft-gallery-title" className="pft-label">
              Galeria de fotos
            </h2>

            <label className="epft-dropzone">
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleGalleryAdd}
                className="pft-sr-only"
              />
              <span className="epft-dropzone__icon">
                <Icon name="upload" size={22} />
              </span>
              <span className="epft-dropzone__title">Adicionar fotos à galeria</span>
              <span className="pft-muted">PNG, JPG ou WebP — selecione uma ou mais imagens</span>
            </label>

            {gallery.length > 0 && (
              <div className="epft-preview-grid">
                {gallery.map((item) => (
                  <FilePreviewItem
                    key={item.key}
                    item={item}
                    variant="media"
                    onRemove={() => handleGalleryRemove(item)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* ---------- MÚSICA E VÍDEOS ---------- */}
          <section className="pft-section" aria-labelledby="epft-media-title">
            <h2 id="epft-media-title" className="pft-label">
              Música e vídeos
            </h2>

            <div className="epft-field">
              <label htmlFor="spotify" className="epft-field__label">
                <Icon name="music" size={15} /> Link do Spotify (artista, álbum ou playlist)
              </label>
              <input
                id="spotify"
                name="spotify"
                type="url"
                className="epft-input"
                value={form.spotify}
                onChange={handleChange}
                placeholder="https://open.spotify.com/artist/..."
              />
            </div>

            <div className="epft-youtube-list">
              <span className="epft-field__label">Vídeos do YouTube (até {MAX_VIDEOS})</span>

              {form.youtube_links.map((link, index) => (
                <div key={index} className="epft-youtube-row">
                  <input
                    type="url"
                    className="epft-input"
                    value={link}
                    onChange={(e) => handleYoutubeChange(index, e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                  />
                  <button
                    type="button"
                    className="epft-icon-btn"
                    onClick={() => removeYoutubeLink(index)}
                    aria-label={`Remover vídeo ${index + 1}`}
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}

              {form.youtube_links.length < MAX_VIDEOS && (
                <button
                  type="button"
                  className="btn-app btn-app--secondary epft-btn-outline epft-btn-add"
                  onClick={addYoutubeLink}
                >
                  <Icon name="plus" size={15} />
                  Adicionar link do YouTube
                </button>
              )}
            </div>
          </section>

          {/* ---------- DOCUMENTOS ---------- */}
          <section className="pft-section" aria-labelledby="epft-documents-title">
            <h2 id="epft-documents-title" className="pft-label">
              Documentos
            </h2>

            <div className="epft-documents-grid">
              <div className="epft-doc-block">
                <h3>Currículo</h3>
                <p className="pft-muted">
                  Arquivo em PDF com sua trajetória artística.{" "}
                  <strong>Atenção:</strong> este currículo fica acessível no seu portfólio para
                  quem desejar contratá-lo. <strong>Não inclua dados sensíveis</strong> nem
                  documentos pessoais (CPF, RG, endereço residencial ou dados de saúde).
                </p>

                <label className="epft-dropzone epft-dropzone--compact">
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={handleCurriculumChange}
                    className="pft-sr-only"
                  />
                  <span className="epft-dropzone__icon">
                    <Icon name="file" size={20} />
                  </span>
                  <span className="epft-dropzone__title">
                    {curriculum ? "Substituir currículo (PDF)" : "Enviar currículo (PDF)"}
                  </span>
                  <span className="pft-muted">Apenas formato PDF</span>
                </label>

                {curriculum && (
                  <div className="epft-preview-single">
                    <FilePreviewItem
                      item={curriculum}
                      variant="doc"
                      onRemove={handleCurriculumRemove}
                    />
                  </div>
                )}
              </div>

              <div className="epft-doc-block">
                <h3>Clipping e imprensa</h3>
                <p className="pft-muted">Matérias, recortes e menções na imprensa (PDF ou imagens).</p>

                <label className="epft-dropzone epft-dropzone--compact">
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    multiple
                    onChange={handleClippingAdd}
                    className="pft-sr-only"
                  />
                  <span className="epft-dropzone__icon">
                    <Icon name="upload" size={20} />
                  </span>
                  <span className="epft-dropzone__title">Adicionar arquivos de clipping</span>
                  <span className="pft-muted">PDF, PNG ou JPG — múltiplos arquivos</span>
                </label>

                {clipping.length > 0 && (
                  <div className="epft-preview-grid epft-preview-grid--compact">
                    {clipping.map((item) => (
                      <FilePreviewItem
                        key={item.key}
                        item={item}
                        variant="doc"
                        onRemove={() => handleClippingRemove(item)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* ---------- CONTATO, SITE E REDES SOCIAIS ---------- */}
          <section className="pft-section" aria-labelledby="epft-contact-title">
            <h2 id="epft-contact-title" className="pft-label">
              Contato e redes sociais
            </h2>

            <div className="pft-contact-grid">
              <div className="epft-contact-field">
                <label htmlFor="whatsapp" className="epft-contact-field__label">
                  <Icon name="message" size={16} /> WhatsApp
                </label>
                <input
                  id="whatsapp"
                  name="whatsapp"
                  type="tel"
                  className="epft-input"
                  value={form.whatsapp}
                  onChange={handleChange}
                  placeholder="(00) 00000-0000"
                  maxLength={15}
                />
              </div>

              <div className="epft-contact-field">
                <label htmlFor="comercial_phone" className="epft-contact-field__label">
                  <Icon name="phone" size={16} /> Telefone comercial
                </label>
                <input
                  id="comercial_phone"
                  name="comercial_phone"
                  type="tel"
                  className="epft-input"
                  value={form.comercial_phone}
                  onChange={handleChange}
                  placeholder="(00) 0000-0000"
                  maxLength={15}
                />
              </div>

              <div className="epft-contact-field">
                <label htmlFor="website" className="epft-contact-field__label">
                  <Icon name="globe" size={16} /> Site oficial
                </label>
                <input
                  id="website"
                  name="website"
                  type="url"
                  className="epft-input"
                  value={form.website}
                  onChange={handleChange}
                  placeholder="https://seusite.com"
                />
              </div>

              {allSocialMedias
                .filter((sm) => String(sm?.name ?? "").trim().toLowerCase() !== "whatsapp")
                .map((sm) => (
                <div key={sm.id} className="epft-contact-field">
                  <label htmlFor={`social-${sm.id}`} className="epft-contact-field__label">
                    <Icon name="link" size={16} /> {sm.name}
                  </label>
                  <input
                    id={`social-${sm.id}`}
                    type="text"
                    className="epft-input"
                    value={form.social_medias[sm.id] ?? ""}
                    onChange={(e) => handleSocialChange(sm.id, e.target.value)}
                    placeholder="@usuario ou link completo"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* ---------- VISIBILIDADE DO PORTFÓLIO ---------- */}
          <section className="pft-section" aria-labelledby="epft-visibility-title">
            <h2 id="epft-visibility-title" className="pft-label">
              Visibilidade do portfólio
            </h2>
            <p className="pft-muted" style={{ marginBottom: "14px" }}>
              {isPublished
                ? "Seu portfólio está visível publicamente no catálogo e nas buscas. Você pode despublicá-lo a qualquer momento sem apagar sua conta."
                : "Seu portfólio está oculto do catálogo e das buscas públicas. Apenas você (e administradores) conseguem visualizá-lo."}
            </p>
            <button
              type="button"
              className="btn-app btn-app--secondary epft-btn-outline"
              onClick={handleTogglePublish}
              disabled={togglingPublish}
            >
              {togglingPublish
                ? "Atualizando..."
                : isPublished
                  ? "Despublicar portfólio"
                  : "Publicar portfólio novamente"}
            </button>
          </section>

          {/* ---------- RODAPÉ DE AÇÕES ---------- */}
          <div className="epft-footer-actions">
            <Link to={`/portfolios/${id}`} className="btn-app btn-app--secondary epft-btn-outline">
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Salvando alterações..." : "Salvar alterações"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}