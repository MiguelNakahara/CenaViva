import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowUpRightFromSquare,
  FaCheck,
  FaClock,
  FaCloudArrowUp,
  FaFileLines,
  FaFloppyDisk,
  FaImage,
  FaPen,
  FaPlus,
  FaTrashCan,
  FaUsers,
  FaXmark,
} from "react-icons/fa6";
import { useSiteSettings } from "../../context/SiteSettingsContext";
import { useModal } from "../../feedback/context/ModalContext";
import { useToast } from "../../feedback/context/ToastContext";
import api from "../../services/api";
import AdminRailHeader from "./AdminRailHeader";
import { getInitials, resolveMediaUrl } from "./adminUtils";

const INITIAL_FORM = {
  hero_title: "",
  hero_subtitle: "",
  contact_email: "",
  contact_phone: "",
  about_title: "",
  about_us: "",
};

const IMAGE_KEYS = [
  "site_logo",
  "hero_image",
  "about_image_1",
  "about_image_2",
  "about_image_3",
];

const EMPTY_IMAGES = {
  site_logo: "",
  hero_image: "",
  about_image_1: "",
  about_image_2: "",
  about_image_3: "",
};

const EMPTY_FILES = {
  site_logo: null,
  hero_image: null,
  about_image_1: null,
  about_image_2: null,
  about_image_3: null,
};

const EMPTY_FLAGS = {
  site_logo: false,
  hero_image: false,
  about_image_1: false,
  about_image_2: false,
  about_image_3: false,
};

const MAX_SIZE_BYTES = 4 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const previewUrls = new Set();

function makePreview(file) {
  const url = URL.createObjectURL(file);
  previewUrls.add(url);
  return url;
}

function dropPreview(url) {
  if (!url || !previewUrls.has(url)) return;
  URL.revokeObjectURL(url);
  previewUrls.delete(url);
}

function dropAllPreviews() {
  for (const url of previewUrls) URL.revokeObjectURL(url);
  previewUrls.clear();
}

function ImageUploadField({
  id,
  label,
  hint,
  file,
  existingUrl,
  previewUrl,
  removed,
  fit = "cover",
  isDragging,
  onDragState,
  onSelectFile,
  onClear,
}) {
  const displayUrl = previewUrl || (removed ? "" : existingUrl);
  const isNew = Boolean(previewUrl);

  const handleDrop = (event) => {
    event.preventDefault();
    onDragState(false);
    const dropped = event.dataTransfer?.files?.[0];
    if (dropped) onSelectFile(dropped);
  };

  return (
    <div className="admin-field">
      <label htmlFor={id}>
        <FaImage aria-hidden="true" /> {label}
      </label>

      <input
        id={id}
        type="file"
        className="admin-upload-input"
        accept="image/png,image/jpeg,image/webp"
        onChange={(event) => {
          const picked = event.target.files?.[0];
          if (picked) onSelectFile(picked);
          event.target.value = "";
        }}
      />

      <label
        htmlFor={id}
        className={`admin-dropzone ${isDragging ? "is-dragging" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          onDragState(true);
        }}
        onDragLeave={() => onDragState(false)}
        onDrop={handleDrop}
      >
        <FaCloudArrowUp className="admin-dropzone__icon" aria-hidden="true" />
        <span className="admin-dropzone__title">
          {file ? file.name : "Clique para escolher ou arraste a imagem"}
        </span>
        <span className="admin-dropzone__hint">{hint}</span>
      </label>

      {displayUrl && (
        <div className={`admin-upload-preview ${fit === "contain" ? "is-contain" : ""}`}>
          <img src={displayUrl} alt={`Pré-visualização de ${label}`} />
          <span className={`admin-upload-tag ${isNew ? "is-new" : ""}`}>
            {isNew ? "Nova" : "Atual"}
          </span>
          <button
            type="button"
            className="admin-upload-remove"
            onClick={onClear}
            title={isNew ? "Descartar nova imagem" : "Remover imagem atual"}
            aria-label={`Remover imagem de ${label}`}
          >
            <FaXmark aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

const PAGES = [
  { id: "general", label: "Página 1 · Geral e Contato" },
  { id: "about", label: "Página 2 · Sobre Nós" },
  { id: "team", label: "Página 3 · Equipe" },
];

const CHECKLIST_PAGE_1 = [
  { key: "hero_title", label: "Título principal" },
  { key: "hero_subtitle", label: "Subtítulo" },
  { key: "contact_email", label: "E-mail principal" },
  { key: "contact_phone", label: "Telefone principal" },
];

const CHECKLIST_PAGE_2 = [
  { key: "about_title", label: "Título 1 (Sobre Nós)" },
  { key: "about_us", label: "Texto institucional 1" },
];

const INITIAL_MEMBER_FORM = {
  id: null,
  name: "",
  role: "",
  imageFile: null,
  existingImage: "",
  previewUrl: "",
  removeImage: false,
};

export default function AdminSettings() {
  const toast = useToast();
  const modal = useModal();
  const { refreshSettings } = useSiteSettings();

  const [activePage, setActivePage] = useState("general"); // general | about | team
  const [form, setForm] = useState(INITIAL_FORM);
  const [existingImages, setExistingImages] = useState(EMPTY_IMAGES);
  const [files, setFiles] = useState(EMPTY_FILES);
  const [previews, setPreviews] = useState(EMPTY_IMAGES);
  const [removedImages, setRemovedImages] = useState(EMPTY_FLAGS);
  const [dragging, setDragging] = useState(EMPTY_FLAGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // CRUD Equipe (Página 3)
  const [team, setTeam] = useState([]);
  const [memberForm, setMemberForm] = useState(INITIAL_MEMBER_FORM);
  const [memberDragging, setMemberDragging] = useState(false);
  const [savingMember, setSavingMember] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      try {
        const [settingsRes, teamRes] = await Promise.all([
          api.get("/settings", { signal: controller.signal }),
          api.get("/team-members", { signal: controller.signal }),
        ]);

        const settings = settingsRes?.data?.data ?? {};
        setForm({
          hero_title: settings.hero_title ?? "",
          hero_subtitle: settings.hero_subtitle ?? "",
          contact_email: settings.contact_email ?? "",
          contact_phone: settings.contact_phone ?? "",
          about_title: settings.about_title ?? "",
          about_us: settings.about_us ?? "",
        });
        setExistingImages({
          site_logo: resolveMediaUrl(settings.site_logo),
          hero_image: resolveMediaUrl(settings.hero_image),
          about_image_1: resolveMediaUrl(settings.about_image_1),
          about_image_2: resolveMediaUrl(settings.about_image_2),
          about_image_3: resolveMediaUrl(settings.about_image_3),
        });
        setTeam(Array.isArray(teamRes?.data?.data) ? teamRes.data.data : []);
      } catch (err) {
        if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
        toast.error({ title: "Não foi possível carregar as configurações." });
      } finally {
        setLoading(false);
      }
    }

    loadData();
    return () => controller.abort();
  }, [toast]);

  useEffect(() => dropAllPreviews, []);

  const handleFieldChange = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const validateImage = (file) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error({ title: "Formato inválido. Envie JPG, PNG ou WebP." });
      return false;
    }
    if (file.size > MAX_SIZE_BYTES) {
      toast.error({ title: "Arquivo muito grande. Limite máximo de 4 MB." });
      return false;
    }
    return true;
  };

  const handleSelectFile = (field) => (file) => {
    if (!validateImage(file)) return;
    const nextUrl = makePreview(file);
    setPreviews((prev) => {
      dropPreview(prev[field]);
      return { ...prev, [field]: nextUrl };
    });
    setFiles((prev) => ({ ...prev, [field]: file }));
    setRemovedImages((prev) => ({ ...prev, [field]: false }));
  };

  const handleClearImage = (field) => () => {
    if (previews[field]) {
      dropPreview(previews[field]);
      setPreviews((prev) => ({ ...prev, [field]: "" }));
      setFiles((prev) => ({ ...prev, [field]: null }));
      return;
    }
    setRemovedImages((prev) => ({ ...prev, [field]: true }));
  };

  const handleSubmitSettings = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const payload = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        payload.append(key, String(value ?? ""));
      });
      IMAGE_KEYS.forEach((key) => {
        if (files[key]) {
          payload.append(key, files[key]);
        } else if (removedImages[key]) {
          payload.append(`remove_${key}`, "1");
        }
      });

      const { data } = await api.post("/admin/settings", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const updated = data?.data ?? {};
      setExistingImages({
        site_logo: resolveMediaUrl(updated.site_logo),
        hero_image: resolveMediaUrl(updated.hero_image),
        about_image_1: resolveMediaUrl(updated.about_image_1),
        about_image_2: resolveMediaUrl(updated.about_image_2),
        about_image_3: resolveMediaUrl(updated.about_image_3),
      });
      dropAllPreviews();
      setPreviews(EMPTY_IMAGES);
      setFiles(EMPTY_FILES);
      setRemovedImages(EMPTY_FLAGS);
      await refreshSettings();
      toast.success({ title: "Configurações salvas e aplicadas ao site!" });
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Erro ao salvar configurações.",
      });
    } finally {
      setSaving(false);
    }
  };

  // ==================== CRUD EQUIPE (Página 3) ====================
  const resetMemberForm = () => {
    dropPreview(memberForm.previewUrl);
    setMemberForm(INITIAL_MEMBER_FORM);
  };

  const handleSelectMemberImage = (file) => {
    if (!validateImage(file)) return;
    const nextUrl = makePreview(file);
    dropPreview(memberForm.previewUrl);
    setMemberForm((prev) => ({
      ...prev,
      imageFile: file,
      previewUrl: nextUrl,
      removeImage: false,
    }));
  };

  const handleClearMemberImage = () => {
    if (memberForm.previewUrl) {
      dropPreview(memberForm.previewUrl);
      setMemberForm((prev) => ({ ...prev, imageFile: null, previewUrl: "" }));
      return;
    }
    setMemberForm((prev) => ({ ...prev, removeImage: true }));
  };

  const handleEditMember = (member) => {
    dropPreview(memberForm.previewUrl);
    setMemberForm({
      id: member.id,
      name: member.name || "",
      role: member.role || "",
      imageFile: null,
      existingImage: resolveMediaUrl(member.image),
      previewUrl: "",
      removeImage: false,
    });
  };

  const handleSaveMember = async (event) => {
    event.preventDefault();
    const cleanName = memberForm.name.trim();
    const cleanRole = memberForm.role.trim();

    if (!cleanName || !cleanRole) {
      toast.error({ title: "Informe o nome completo e a função." });
      return;
    }

    try {
      setSavingMember(true);
      const payload = new FormData();
      payload.append("name", cleanName);
      payload.append("role", cleanRole);
      if (memberForm.imageFile) payload.append("image", memberForm.imageFile);
      if (memberForm.removeImage) payload.append("remove_image", "1");

      if (memberForm.id) {
        const { data } = await api.post(`/admin/team-members/${memberForm.id}`, payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const saved = data?.data;
        setTeam((prev) => prev.map((m) => (m.id === saved.id ? saved : m)));
        toast.success({ title: "Membro atualizado com sucesso!" });
      } else {
        const { data } = await api.post("/admin/team-members", payload, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const created = data?.data;
        if (created) setTeam((prev) => [...prev, created]);
        toast.success({ title: "Membro adicionado à equipe!" });
      }

      resetMemberForm();
      await refreshSettings();
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Erro ao salvar membro da equipe.",
      });
    } finally {
      setSavingMember(false);
    }
  };

  const handleDeleteMember = async (member) => {
    const confirmed = await modal.confirm({
      type: "warning",
      title: "Remover membro",
      message: `Deseja remover "${member.name}" da equipe?`,
      confirmLabel: "Sim, remover",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    try {
      await api.delete(`/admin/team-members/${member.id}`);
      setTeam((prev) => prev.filter((m) => m.id !== member.id));
      if (memberForm.id === member.id) resetMemberForm();
      await refreshSettings();
      toast.success({ title: "Membro removido da equipe." });
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Erro ao remover membro.",
      });
    }
  };

  // Indicadores para o aside direito
  const allTextItems = [...CHECKLIST_PAGE_1, ...CHECKLIST_PAGE_2];
  const filledTextsCount = allTextItems.filter(
    (item) => String(form[item.key] ?? "").trim() !== ""
  ).length;
  const filledImagesCount = IMAGE_KEYS.filter(
    (key) => Boolean(previews[key] || (!removedImages[key] && existingImages[key]))
  ).length;

  const activeChecklist =
    activePage === "about" ? CHECKLIST_PAGE_2 : CHECKLIST_PAGE_1;

  return (
    <div className="admin-dash">
      {/* ======================= ÁREA CENTRAL ======================= */}
      <div className="admin-dash__center admin-dash__center--centered">
        <div className="admin-center-inner">
          <div className="admin-page-header" style={{ marginBottom: 0 }}>
            <div>
              <h1 id="admin-settings-title">Configurações do Site</h1>
              <p>
                Edite textos, imagens institucionais e a equipe exibida publicamente na
                plataforma.
              </p>
            </div>
          </div>

          {/* Navegação em 3 páginas */}
          <nav className="admin-settings-tabs" aria-label="Páginas de configuração">
            {PAGES.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={activePage === tab.id ? "is-active" : ""}
                onClick={() => setActivePage(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {loading ? (
            <div className="admin-card">
              <p>Carregando configurações atuais...</p>
            </div>
          ) : activePage === "general" ? (
            <form className="admin-card admin-settings-form" onSubmit={handleSubmitSettings}>
              <div className="admin-settings-section-title">
                <h2>Identidade &amp; Contato Principal</h2>
                <p>
                  Informações exibidas na página inicial, cabeçalho, rodapé e página de contato.
                </p>
              </div>

              <div className="admin-settings-grid">
                <div className="admin-field">
                  <label htmlFor="hero_title">Título principal</label>
                  <input
                    id="hero_title"
                    type="text"
                    value={form.hero_title}
                    onChange={handleFieldChange("hero_title")}
                    placeholder="Ex.: A ponte entre seu talento e quem precisa dele."
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="hero_subtitle">Subtítulo</label>
                  <input
                    id="hero_subtitle"
                    type="text"
                    value={form.hero_subtitle}
                    onChange={handleFieldChange("hero_subtitle")}
                    placeholder="Ex.: Descubra eventos, artistas e espaços culturais..."
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="contact_email">E-mail de Contato Principal</label>
                  <input
                    id="contact_email"
                    type="email"
                    value={form.contact_email}
                    onChange={handleFieldChange("contact_email")}
                    placeholder="contato@cenaviva.com.br"
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="contact_phone">Telefone de Contato Principal</label>
                  <input
                    id="contact_phone"
                    type="text"
                    value={form.contact_phone}
                    onChange={handleFieldChange("contact_phone")}
                    placeholder="(14) 0000-0000"
                  />
                </div>

                <ImageUploadField
                  id="site_logo"
                  label="Logo do Site"
                  hint="Substitui 'SIMBOLO' e 'LOGOTIPO' · PNG, JPG ou WebP até 4 MB"
                  file={files.site_logo}
                  existingUrl={existingImages.site_logo}
                  previewUrl={previews.site_logo}
                  removed={removedImages.site_logo}
                  fit="contain"
                  isDragging={dragging.site_logo}
                  onDragState={(state) => setDragging((prev) => ({ ...prev, site_logo: state }))}
                  onSelectFile={handleSelectFile("site_logo")}
                  onClear={handleClearImage("site_logo")}
                />

                <ImageUploadField
                  id="hero_image"
                  label="Imagem de Capa (Hero)"
                  hint="Fundo principal da página inicial · PNG, JPG ou WebP até 4 MB"
                  file={files.hero_image}
                  existingUrl={existingImages.hero_image}
                  previewUrl={previews.hero_image}
                  removed={removedImages.hero_image}
                  fit="cover"
                  isDragging={dragging.hero_image}
                  onDragState={(state) => setDragging((prev) => ({ ...prev, hero_image: state }))}
                  onSelectFile={handleSelectFile("hero_image")}
                  onClear={handleClearImage("hero_image")}
                />
              </div>

              <div className="admin-settings-actions">
                <button type="submit" className="admin-btn-primary" disabled={saving}>
                  <FaFloppyDisk aria-hidden="true" />
                  <span>{saving ? "Salvando..." : "Salvar configurações"}</span>
                </button>
              </div>
            </form>
          ) : activePage === "about" ? (
            <form className="admin-card admin-settings-form" onSubmit={handleSubmitSettings}>
              <div className="admin-settings-section-title">
                <h2>Conteúdo da página Sobre Nós</h2>
                <p>
                  Altere o título, o texto institucional e as 3 imagens exibidas na página Sobre
                  Nós. Separe parágrafos com uma linha em branco.
                </p>
              </div>

              <div className="admin-settings-grid">
                <div className="admin-field admin-field--full">
                  <label htmlFor="about_title">Título 1</label>
                  <input
                    id="about_title"
                    type="text"
                    value={form.about_title}
                    onChange={handleFieldChange("about_title")}
                    placeholder="Ex.: Conectando talentos e fortalecendo a cultura"
                  />
                </div>

                <div className="admin-field admin-field--full">
                  <label htmlFor="about_us">Sobre nós (texto institucional 1)</label>
                  <textarea
                    id="about_us"
                    rows={5}
                    value={form.about_us}
                    onChange={handleFieldChange("about_us")}
                    placeholder="Escreva a história e o propósito da plataforma..."
                  />
                </div>

                <ImageUploadField
                  id="about_image_1"
                  label="Imagem 1 (principal ao lado do texto)"
                  hint="Destaque maior da colagem · PNG, JPG ou WebP até 4 MB"
                  file={files.about_image_1}
                  existingUrl={existingImages.about_image_1}
                  previewUrl={previews.about_image_1}
                  removed={removedImages.about_image_1}
                  fit="cover"
                  isDragging={dragging.about_image_1}
                  onDragState={(state) =>
                    setDragging((prev) => ({ ...prev, about_image_1: state }))
                  }
                  onSelectFile={handleSelectFile("about_image_1")}
                  onClear={handleClearImage("about_image_1")}
                />

                <ImageUploadField
                  id="about_image_2"
                  label="Imagem 2 (secundária ao lado do texto)"
                  hint="Card menor sobreposto · PNG, JPG ou WebP até 4 MB"
                  file={files.about_image_2}
                  existingUrl={existingImages.about_image_2}
                  previewUrl={previews.about_image_2}
                  removed={removedImages.about_image_2}
                  fit="cover"
                  isDragging={dragging.about_image_2}
                  onDragState={(state) =>
                    setDragging((prev) => ({ ...prev, about_image_2: state }))
                  }
                  onSelectFile={handleSelectFile("about_image_2")}
                  onClear={handleClearImage("about_image_2")}
                />

                <div className="admin-field--full">
                  <ImageUploadField
                    id="about_image_3"
                    label="Imagem 3 (Nossa estrutura para o circuito cultural)"
                    hint="Imagem lateral da seção de diferenciais · PNG, JPG ou WebP até 4 MB"
                    file={files.about_image_3}
                    existingUrl={existingImages.about_image_3}
                    previewUrl={previews.about_image_3}
                    removed={removedImages.about_image_3}
                    fit="cover"
                    isDragging={dragging.about_image_3}
                    onDragState={(state) =>
                      setDragging((prev) => ({ ...prev, about_image_3: state }))
                    }
                    onSelectFile={handleSelectFile("about_image_3")}
                    onClear={handleClearImage("about_image_3")}
                  />
                </div>
              </div>

              <div className="admin-settings-actions">
                <button type="submit" className="admin-btn-primary" disabled={saving}>
                  <FaFloppyDisk aria-hidden="true" />
                  <span>{saving ? "Salvando..." : "Salvar Sobre Nós"}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="admin-team-layout">
              <form className="admin-card admin-settings-form" onSubmit={handleSaveMember}>
                <div className="admin-settings-section-title">
                  <h2>{memberForm.id ? "Editar membro da equipe" : "Adicionar membro à equipe"}</h2>
                  <p>
                    Cadastre os integrantes exibidos na seção &ldquo;Nossa equipe dedicada&rdquo;
                    da página Sobre Nós.
                  </p>
                </div>

                <div className="admin-settings-grid">
                  <div className="admin-field">
                    <label htmlFor="member_name">Nome e Sobrenome</label>
                    <input
                      id="member_name"
                      type="text"
                      value={memberForm.name}
                      onChange={(e) =>
                        setMemberForm((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="Ex.: Ana Paula Silva"
                      required
                    />
                  </div>

                  <div className="admin-field">
                    <label htmlFor="member_role">Função</label>
                    <input
                      id="member_role"
                      type="text"
                      value={memberForm.role}
                      onChange={(e) =>
                        setMemberForm((prev) => ({ ...prev, role: e.target.value }))
                      }
                      placeholder="Ex.: Curadoria Cultural"
                      required
                    />
                  </div>

                  <div className="admin-field--full">
                    <ImageUploadField
                      id="member_image"
                      label="Foto (opcional)"
                      hint="Retrato quadrado ou vertical · PNG, JPG ou WebP até 4 MB"
                      file={memberForm.imageFile}
                      existingUrl={memberForm.existingImage}
                      previewUrl={memberForm.previewUrl}
                      removed={memberForm.removeImage}
                      fit="cover"
                      isDragging={memberDragging}
                      onDragState={setMemberDragging}
                      onSelectFile={handleSelectMemberImage}
                      onClear={handleClearMemberImage}
                    />
                  </div>
                </div>

                <div className="admin-settings-actions" style={{ gap: "10px" }}>
                  {memberForm.id && (
                    <button
                      type="button"
                      className="admin-btn-soft"
                      onClick={resetMemberForm}
                    >
                      Cancelar edição
                    </button>
                  )}
                  <button type="submit" className="admin-btn-primary" disabled={savingMember}>
                    {memberForm.id ? (
                      <FaFloppyDisk aria-hidden="true" />
                    ) : (
                      <FaPlus aria-hidden="true" />
                    )}
                    <span>
                      {savingMember
                        ? "Salvando..."
                        : memberForm.id
                        ? "Salvar alterações"
                        : "Adicionar membro"}
                    </span>
                  </button>
                </div>
              </form>

              <article className="admin-card">
                <div className="admin-settings-section-title" style={{ marginBottom: "16px" }}>
                  <h2>Equipe cadastrada ({team.length})</h2>
                  <p>
                    Enquanto não houver membros cadastrados, a página Sobre Nós exibe os cards
                    padrão.
                  </p>
                </div>

                {team.length === 0 ? (
                  <p className="admin-empty-state">Nenhum membro cadastrado ainda.</p>
                ) : (
                  <div className="admin-team-grid">
                    {team.map((member) => {
                      const imgUrl = resolveMediaUrl(member.image);
                      return (
                        <div key={member.id} className="admin-team-card">
                          <div className="admin-team-card__media">
                            {imgUrl ? (
                              <img src={imgUrl} alt={member.name} />
                            ) : (
                              <span>{getInitials(member.name)}</span>
                            )}
                          </div>
                          <div className="admin-team-card__body">
                            <small>{member.role}</small>
                            <strong>{member.name}</strong>
                          </div>
                          <div className="admin-team-card__actions">
                            <button
                              type="button"
                              className="admin-btn-soft"
                              onClick={() => handleEditMember(member)}
                            >
                              <FaPen aria-hidden="true" /> Editar
                            </button>
                            <button
                              type="button"
                              className="admin-btn-danger-soft"
                              onClick={() => handleDeleteMember(member)}
                            >
                              <FaTrashCan aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            </div>
          )}
        </div>
      </div>

      {/* ======================= PAINEL DIREITO ======================= */}
      <aside className="admin-dash__rail" aria-label="Status das configurações">
        <AdminRailHeader />

        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>Status do Site</h3>
          </div>

          <div className="admin-rail-kpi-grid">
            <div className="admin-rail-kpi">
              <span className="admin-rail-kpi__icon tone-orange" aria-hidden="true">
                <FaFileLines />
              </span>
              <strong>
                {loading ? "…" : `${filledTextsCount}/${allTextItems.length}`}
              </strong>
              <span>Textos ativos</span>
            </div>

            <div className="admin-rail-kpi">
              <span className="admin-rail-kpi__icon tone-dark" aria-hidden="true">
                <FaImage />
              </span>
              <strong>{loading ? "…" : `${filledImagesCount}/${IMAGE_KEYS.length}`}</strong>
              <span>Imagens ativas</span>
            </div>
          </div>

          <div className="admin-rail-breakdown">
            <div className="admin-rail-breakdown__row" style={{ cursor: "default" }}>
              <span className="admin-rail-breakdown__label">
                <FaUsers aria-hidden="true" /> Equipe cadastrada
              </span>
              <span className="admin-rail-breakdown__badge">{team.length}</span>
            </div>
          </div>
        </div>

        {activePage !== "team" && (
          <div className="admin-dash__widget">
            <div className="admin-dash__widget-head">
              <h3>
                {activePage === "about" ? "Checklist Sobre Nós" : "Checklist Geral"}
              </h3>
            </div>

            <div className="admin-rail-breakdown">
              {activeChecklist.map((item) => {
                const ok = String(form[item.key] ?? "").trim() !== "";
                return (
                  <div
                    key={item.key}
                    className="admin-rail-breakdown__row"
                    style={{ cursor: "default" }}
                  >
                    <span className="admin-rail-breakdown__label">
                      {ok ? (
                        <FaCheck style={{ color: "#16a34a" }} aria-hidden="true" />
                      ) : (
                        <FaClock aria-hidden="true" />
                      )}
                      {item.label}
                    </span>
                    <span
                      className={`admin-rail-breakdown__badge ${ok ? "is-ok" : "is-pending"}`}
                    >
                      {ok ? "OK" : "Padrão"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>Páginas Públicas</h3>
          </div>

          <div className="admin-rail-links">
            <Link to="/" className="admin-rail-link-btn">
              <span>Página Inicial</span>
              <FaArrowUpRightFromSquare aria-hidden="true" />
            </Link>
            <Link to="/about-us" className="admin-rail-link-btn">
              <span>Sobre Nós</span>
              <FaArrowUpRightFromSquare aria-hidden="true" />
            </Link>
            <Link to="/contact" className="admin-rail-link-btn">
              <span>Contato</span>
              <FaArrowUpRightFromSquare aria-hidden="true" />
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}
