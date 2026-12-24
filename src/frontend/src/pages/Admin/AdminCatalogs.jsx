import { useEffect, useMemo, useState } from "react";
import {
  FaBuilding,
  FaCheck,
  FaFacebook,
  FaGlobe,
  FaInstagram,
  FaLinkedin,
  FaMagnifyingGlass,
  FaMicrophoneLines,
  FaPen,
  FaPlus,
  FaScrewdriverWrench,
  FaShareNodes,
  FaSpotify,
  FaTiktok,
  FaTrashCan,
  FaTwitch,
  FaWhatsapp,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";
import { useModal } from "../../feedback/context/ModalContext";
import { useToast } from "../../feedback/context/ToastContext";
import api from "../../services/api";
import AdminRailHeader from "./AdminRailHeader";

const CATEGORY_TYPES = [
  {
    id: "artistic",
    label: "Artística",
    plural: "Categorias Artísticas",
    description: "Música, teatro, dança, artes visuais...",
    placeholder: "Ex.: Música Popular, Teatro, Dança...",
    icon: FaMicrophoneLines,
    tone: "artistic",
  },
  {
    id: "establishment",
    label: "Estabelecimento",
    plural: "Categorias de Estabelecimento",
    description: "Teatro, galeria, bar cultural, centro...",
    placeholder: "Ex.: Centro Cultural, Galeria, Auditório...",
    icon: FaBuilding,
    tone: "establishment",
  },
  {
    id: "infrastructure",
    label: "Infraestrutura",
    plural: "Infraestruturas",
    description: "Acessibilidade, palco, som, estacionamento...",
    placeholder: "Ex.: Acessibilidade, Palco, Som profissional...",
    icon: FaScrewdriverWrench,
    tone: "infrastructure",
  },
];

const CATEGORY_META_MAP = Object.fromEntries(CATEGORY_TYPES.map((t) => [t.id, t]));

const EMPTY_DATA = {
  artistic: [],
  establishment: [],
  infrastructure: [],
  social_media: [],
};

const EMPTY_COUNTS = {
  artistic: 0,
  establishment: 0,
  infrastructure: 0,
  social_media: 0,
  total_categories: 0,
};

function getSocialIcon(name) {
  const key = String(name ?? "").toLowerCase();
  if (key.includes("insta")) return FaInstagram;
  if (key.includes("face")) return FaFacebook;
  if (key.includes("you") || key.includes("yt")) return FaYoutube;
  if (key.includes("tik")) return FaTiktok;
  if (key.includes("whats") || key.includes("zap")) return FaWhatsapp;
  if (key.includes("link")) return FaLinkedin;
  if (key.includes("spot")) return FaSpotify;
  if (key.includes("twitch")) return FaTwitch;
  if (key.includes("twitter") || key === "x") return FaXTwitter;
  if (key.includes("site") || key.includes("web") || key.includes("portf")) return FaGlobe;
  return FaShareNodes;
}

export default function AdminCatalogs() {
  const toast = useToast();
  const modal = useModal();

  const [activeTab, setActiveTab] = useState("categories"); // categories | social
  const [catalogs, setCatalogs] = useState(EMPTY_DATA);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  // Estado da aba Categorias
  const [formType, setFormType] = useState("artistic");
  const [catName, setCatName] = useState("");
  const [editingCat, setEditingCat] = useState(null); // { id, type, name }
  const [catFilter, setCatFilter] = useState("all"); // all | artistic | establishment | infrastructure
  const [catSearch, setCatSearch] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  // Estado da aba Redes Sociais
  const [socialName, setSocialName] = useState("");
  const [editingSocial, setEditingSocial] = useState(null); // { id, name }
  const [socialSearch, setSocialSearch] = useState("");
  const [savingSocial, setSavingSocial] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const { data } = await api.get("/admin/catalogs", { signal: controller.signal });
        setCatalogs({ ...EMPTY_DATA, ...(data?.data ?? {}) });
        setCounts({ ...EMPTY_COUNTS, ...(data?.counts ?? {}) });
      } catch (err) {
        if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
        toast.error({ title: "Não foi possível carregar as categorias e redes sociais." });
      } finally {
        setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [refreshKey, toast]);

  const reload = () => setRefreshKey((k) => k + 1);

  const selectedTypeMeta = CATEGORY_META_MAP[editingCat ? editingCat.type : formType];

  const allCategories = useMemo(() => {
    const merged = [
      ...catalogs.artistic,
      ...catalogs.establishment,
      ...catalogs.infrastructure,
    ];
    const query = catSearch.trim().toLowerCase();

    return merged.filter((item) => {
      if (catFilter !== "all" && item.type !== catFilter) return false;
      if (!query) return true;
      return String(item.name || "").toLowerCase().includes(query);
    });
  }, [catFilter, catSearch, catalogs]);

  const filteredSocials = useMemo(() => {
    const query = socialSearch.trim().toLowerCase();
    return catalogs.social_media.filter((item) => {
      if (!query) return true;
      return String(item.name || "").toLowerCase().includes(query);
    });
  }, [catalogs.social_media, socialSearch]);

  // ==================== HANDLERS CATEGORIAS ====================
  const handleSubmitCategory = async (event) => {
    event.preventDefault();
    const cleanName = catName.trim();
    if (cleanName.length < 2) {
      toast.error({ title: "Informe um nome com pelo menos 2 caracteres." });
      return;
    }

    const targetType = editingCat ? editingCat.type : formType;

    try {
      setSavingCat(true);
      if (editingCat) {
        await api.put(`/admin/catalogs/${targetType}/${editingCat.id}`, {
          name: cleanName,
        });
        toast.success({ title: "Categoria atualizada com sucesso!" });
      } else {
        await api.post(`/admin/catalogs/${targetType}`, {
          name: cleanName,
        });
        toast.success({ title: "Categoria adicionada com sucesso!" });
      }

      setCatName("");
      setEditingCat(null);
      reload();
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Erro ao salvar categoria.",
      });
    } finally {
      setSavingCat(false);
    }
  };

  const handleEditCategory = (item) => {
    setEditingCat(item);
    setFormType(item.type);
    setCatName(item.name);
    setActiveTab("categories");
  };

  const handleCancelEditCategory = () => {
    setEditingCat(null);
    setCatName("");
  };

  const handleDeleteCategory = async (item) => {
    const meta = CATEGORY_META_MAP[item.type];
    const confirmed = await modal.confirm({
      type: "warning",
      title: "Remover item",
      message: `Deseja remover "${item.name}" de ${meta?.plural || "categorias"}?`,
      confirmLabel: "Sim, remover",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    try {
      await api.delete(`/admin/catalogs/${item.type}/${item.id}`);
      if (editingCat && editingCat.id === item.id && editingCat.type === item.type) {
        handleCancelEditCategory();
      }
      toast.success({ title: "Item removido com sucesso." });
      reload();
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Não foi possível remover este item.",
      });
    }
  };

  // ==================== HANDLERS REDES SOCIAIS ====================
  const handleSubmitSocial = async (event) => {
    event.preventDefault();
    const cleanName = socialName.trim();
    if (cleanName.length < 2) {
      toast.error({ title: "Informe o nome da rede social (mín. 2 caracteres)." });
      return;
    }

    try {
      setSavingSocial(true);
      if (editingSocial) {
        await api.put(`/admin/catalogs/social_media/${editingSocial.id}`, {
          name: cleanName,
        });
        toast.success({ title: "Rede social atualizada!" });
      } else {
        await api.post("/admin/catalogs/social_media", {
          name: cleanName,
        });
        toast.success({ title: "Rede social adicionada!" });
      }

      setSocialName("");
      setEditingSocial(null);
      reload();
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Erro ao salvar rede social.",
      });
    } finally {
      setSavingSocial(false);
    }
  };

  const handleEditSocial = (item) => {
    setEditingSocial(item);
    setSocialName(item.name);
    setActiveTab("social");
  };

  const handleDeleteSocial = async (item) => {
    const confirmed = await modal.confirm({
      type: "warning",
      title: "Remover rede social",
      message: `Deseja remover "${item.name}" da lista de redes sociais?`,
      confirmLabel: "Sim, remover",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    try {
      await api.delete(`/admin/catalogs/social_media/${item.id}`);
      if (editingSocial?.id === item.id) {
        setEditingSocial(null);
        setSocialName("");
      }
      toast.success({ title: "Rede social removida com sucesso." });
      reload();
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Não foi possível remover a rede social.",
      });
    }
  };

  const selectCategoryFromRail = (typeId) => {
    setActiveTab("categories");
    setCatFilter(typeId);
    if (!editingCat && typeId !== "all") {
      setFormType(typeId);
    }
  };

  return (
    <div className="admin-dash">
      {/* ======================= ÁREA CENTRAL ======================= */}
      <div className="admin-dash__center admin-dash__center--centered">
        <div className="admin-center-inner">
          <div className="admin-page-header" style={{ marginBottom: 0 }}>
            <div>
              <h1 id="admin-catalogs-title">Categorias &amp; Redes Sociais</h1>
              <p>
                Gerencie as categorias artísticas, categorias de estabelecimentos, infraestruturas
                e redes sociais disponíveis nos cadastros.
              </p>
            </div>
          </div>

          {/* Abas principais: Categorias | Redes Sociais */}
          <nav className="admin-settings-tabs" aria-label="Seções de catálogos">
            <button
              type="button"
              className={activeTab === "categories" ? "is-active" : ""}
              onClick={() => setActiveTab("categories")}
            >
              Categorias e Infraestruturas ({counts.total_categories})
            </button>
            <button
              type="button"
              className={activeTab === "social" ? "is-active" : ""}
              onClick={() => setActiveTab("social")}
            >
              Redes Sociais ({counts.social_media})
            </button>
          </nav>

          {activeTab === "categories" ? (
            <>
              {/* Formulário unificado com seletor visual de tipo */}
              <form
                className={`admin-card admin-catalog-form is-tone-${selectedTypeMeta.tone}`}
                onSubmit={handleSubmitCategory}
              >
                <div className="admin-settings-section-title">
                  <h2>
                    {editingCat
                      ? `Editando: ${selectedTypeMeta.label}`
                      : "Cadastrar nova categoria ou infraestrutura"}
                  </h2>
                  <p>
                    {editingCat
                      ? "Altere o nome abaixo e salve para atualizar em toda a plataforma."
                      : "Escolha o tipo desejado e informe o nome para disponibilizar nos formulários."}
                  </p>
                </div>

                {/* Seletor visual dos 3 tipos */}
                <div className="admin-type-selector" role="radiogroup" aria-label="Tipo de categoria">
                  {CATEGORY_TYPES.map((type) => {
                    const Icon = type.icon;
                    const isSelected = (editingCat ? editingCat.type : formType) === type.id;
                    const isDisabled = Boolean(editingCat && editingCat.type !== type.id);

                    return (
                      <button
                        key={type.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={isDisabled}
                        className={`admin-type-option is-tone-${type.tone} ${isSelected ? "is-selected" : ""}`}
                        onClick={() => setFormType(type.id)}
                      >
                        <span className="admin-type-option__icon" aria-hidden="true">
                          <Icon />
                        </span>
                        <span className="admin-type-option__text">
                          <strong>{type.label}</strong>
                          <small>{type.description}</small>
                        </span>
                        {isSelected && (
                          <span className="admin-type-option__check" aria-hidden="true">
                            <FaCheck />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="admin-catalog-input-row">
                  <div className="admin-field" style={{ flex: 1 }}>
                    <label htmlFor="catalog-cat-name">Nome de {selectedTypeMeta.label}</label>
                    <input
                      id="catalog-cat-name"
                      type="text"
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder={selectedTypeMeta.placeholder}
                      maxLength={120}
                      required
                    />
                  </div>

                  <div className="admin-catalog-form__actions">
                    {editingCat && (
                      <button
                        type="button"
                        className="admin-btn-soft"
                        style={{ height: "42px" }}
                        onClick={handleCancelEditCategory}
                      >
                        Cancelar
                      </button>
                    )}
                    <button type="submit" className="admin-btn-primary" style={{ height: "42px" }} disabled={savingCat}>
                      <FaPlus aria-hidden="true" />
                      <span>
                        {savingCat
                          ? "Salvando..."
                          : editingCat
                          ? "Salvar alteração"
                          : `Adicionar ${selectedTypeMeta.label}`}
                      </span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Listagem com identificação visual por tipo */}
              <article className="admin-card">
                <div className="admin-toolbar">
                  <div className="admin-search-box">
                    <FaMagnifyingGlass aria-hidden="true" />
                    <input
                      type="search"
                      value={catSearch}
                      onChange={(e) => setCatSearch(e.target.value)}
                      placeholder="Buscar categoria ou infraestrutura..."
                      aria-label="Buscar categoria ou infraestrutura"
                    />
                  </div>

                  <div className="admin-catalog-filters" role="group" aria-label="Filtrar por tipo">
                    <button
                      type="button"
                      className={`admin-filter-pill ${catFilter === "all" ? "is-active" : ""}`}
                      onClick={() => setCatFilter("all")}
                    >
                      Todas ({counts.total_categories})
                    </button>
                    {CATEGORY_TYPES.map((type) => {
                      const Icon = type.icon;
                      return (
                        <button
                          key={type.id}
                          type="button"
                          className={`admin-filter-pill is-tone-${type.tone} ${catFilter === type.id ? "is-active" : ""}`}
                          onClick={() => setCatFilter(type.id)}
                        >
                          <Icon aria-hidden="true" />
                          <span>{type.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {loading ? (
                  <p className="admin-empty-state">Carregando categorias...</p>
                ) : allCategories.length === 0 ? (
                  <p className="admin-empty-state">
                    Nenhum item encontrado com os filtros atuais.
                  </p>
                ) : (
                  <div className="admin-catalog-list">
                    {allCategories.map((item) => {
                      const meta = CATEGORY_META_MAP[item.type];
                      const Icon = meta.icon;
                      const isEditing =
                        editingCat && editingCat.id === item.id && editingCat.type === item.type;

                      return (
                        <div
                          key={`${item.type}-${item.id}`}
                          className={`admin-catalog-item is-tone-${meta.tone} ${isEditing ? "is-editing" : ""}`}
                        >
                          <span className="admin-catalog-item__icon" aria-hidden="true">
                            <Icon />
                          </span>

                          <div className="admin-catalog-item__info">
                            <strong>{item.name}</strong>
                            <div className="admin-catalog-item__meta">
                              <span className={`admin-cat-badge is-tone-${meta.tone}`}>
                                {meta.label}
                              </span>
                              <span className="admin-usage-label">
                                {item.usage_count === 0
                                  ? "Sem vínculos"
                                  : `${item.usage_count} vínculo(s)`}
                              </span>
                            </div>
                          </div>

                          <div className="admin-catalog-item__actions">
                            <button
                              type="button"
                              className="admin-btn-soft"
                              onClick={() => handleEditCategory(item)}
                              title={`Editar ${item.name}`}
                            >
                              <FaPen aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="admin-btn-danger-soft"
                              onClick={() => handleDeleteCategory(item)}
                              title={
                                item.usage_count > 0
                                  ? "Item em uso — remova os vínculos antes de excluir"
                                  : `Remover ${item.name}`
                              }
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
            </>
          ) : (
            <>
              {/* Formulário Redes Sociais */}
              <form
                className="admin-card admin-catalog-form is-tone-social"
                onSubmit={handleSubmitSocial}
              >
                <div className="admin-settings-section-title">
                  <h2>
                    {editingSocial
                      ? `Editando rede social: ${editingSocial.name}`
                      : "Cadastrar nova rede social"}
                  </h2>
                  <p>
                    As redes cadastradas aqui ficam disponíveis nos perfis de artistas e
                    estabelecimentos.
                  </p>
                </div>

                <div className="admin-catalog-input-row">
                  <div className="admin-field" style={{ flex: 1 }}>
                    <label htmlFor="catalog-social-name">Nome da rede social</label>
                    <input
                      id="catalog-social-name"
                      type="text"
                      value={socialName}
                      onChange={(e) => setSocialName(e.target.value)}
                      placeholder="Ex.: Instagram, YouTube, TikTok, Spotify..."
                      maxLength={120}
                      required
                    />
                  </div>

                  <div className="admin-catalog-form__actions">
                    {editingSocial && (
                      <button
                        type="button"
                        className="admin-btn-soft"
                        style={{ height: "42px" }}
                        onClick={() => {
                          setEditingSocial(null);
                          setSocialName("");
                        }}
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="submit"
                      className="admin-btn-primary"
                      style={{ height: "42px" }}
                      disabled={savingSocial}
                    >
                      <FaPlus aria-hidden="true" />
                      <span>
                        {savingSocial
                          ? "Salvando..."
                          : editingSocial
                          ? "Salvar alteração"
                          : "Adicionar rede social"}
                      </span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Listagem de Redes Sociais */}
              <article className="admin-card">
                <div className="admin-toolbar">
                  <div className="admin-search-box">
                    <FaMagnifyingGlass aria-hidden="true" />
                    <input
                      type="search"
                      value={socialSearch}
                      onChange={(e) => setSocialSearch(e.target.value)}
                      placeholder="Buscar rede social..."
                      aria-label="Buscar rede social"
                    />
                  </div>
                </div>

                {loading ? (
                  <p className="admin-empty-state">Carregando redes sociais...</p>
                ) : filteredSocials.length === 0 ? (
                  <p className="admin-empty-state">Nenhuma rede social encontrada.</p>
                ) : (
                  <div className="admin-catalog-list">
                    {filteredSocials.map((item) => {
                      const SocialIcon = getSocialIcon(item.name);
                      const isEditing = editingSocial?.id === item.id;

                      return (
                        <div
                          key={item.id}
                          className={`admin-catalog-item is-tone-social ${isEditing ? "is-editing" : ""}`}
                        >
                          <span className="admin-catalog-item__icon" aria-hidden="true">
                            <SocialIcon />
                          </span>

                          <div className="admin-catalog-item__info">
                            <strong>{item.name}</strong>
                            <div className="admin-catalog-item__meta">
                              <span className="admin-cat-badge is-tone-social">Rede social</span>
                              <span className="admin-usage-label">
                                {item.usage_count === 0
                                  ? "Sem vínculos"
                                  : `${item.usage_count} perfil(is)`}
                              </span>
                            </div>
                          </div>

                          <div className="admin-catalog-item__actions">
                            <button
                              type="button"
                              className="admin-btn-soft"
                              onClick={() => handleEditSocial(item)}
                              title={`Editar ${item.name}`}
                            >
                              <FaPen aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="admin-btn-danger-soft"
                              onClick={() => handleDeleteSocial(item)}
                              title={
                                item.usage_count > 0
                                  ? "Rede em uso — remova os vínculos antes de excluir"
                                  : `Remover ${item.name}`
                              }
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
            </>
          )}
        </div>
      </div>

      {/* ======================= PAINEL DIREITO ======================= */}
      <aside className="admin-dash__rail" aria-label="Resumo de catálogos">
        <AdminRailHeader />

        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>Resumo de Catálogos</h3>
          </div>

          <div className="admin-rail-kpi-grid">
            <button
              type="button"
              className={`admin-rail-kpi ${activeTab === "categories" && catFilter === "artistic" ? "is-active" : ""}`}
              onClick={() => selectCategoryFromRail("artistic")}
            >
              <span className="admin-rail-kpi__icon tone-orange" aria-hidden="true">
                <FaMicrophoneLines />
              </span>
              <strong>{loading ? "…" : counts.artistic}</strong>
              <span>Artísticas</span>
            </button>

            <button
              type="button"
              className={`admin-rail-kpi ${activeTab === "categories" && catFilter === "establishment" ? "is-active" : ""}`}
              onClick={() => selectCategoryFromRail("establishment")}
            >
              <span className="admin-rail-kpi__icon tone-blue" aria-hidden="true">
                <FaBuilding />
              </span>
              <strong>{loading ? "…" : counts.establishment}</strong>
              <span>Estabelecimentos</span>
            </button>

            <button
              type="button"
              className={`admin-rail-kpi ${activeTab === "categories" && catFilter === "infrastructure" ? "is-active" : ""}`}
              onClick={() => selectCategoryFromRail("infrastructure")}
            >
              <span className="admin-rail-kpi__icon tone-green" aria-hidden="true">
                <FaScrewdriverWrench />
              </span>
              <strong>{loading ? "…" : counts.infrastructure}</strong>
              <span>Infraestruturas</span>
            </button>

            <button
              type="button"
              className={`admin-rail-kpi ${activeTab === "social" ? "is-active" : ""}`}
              onClick={() => setActiveTab("social")}
            >
              <span className="admin-rail-kpi__icon tone-purple" aria-hidden="true">
                <FaShareNodes />
              </span>
              <strong>{loading ? "…" : counts.social_media}</strong>
              <span>Redes Sociais</span>
            </button>
          </div>
        </div>

        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>Legenda Visual</h3>
          </div>

          <div className="admin-rail-breakdown">
            <div className="admin-rail-breakdown__row" style={{ cursor: "default" }}>
              <span className="admin-rail-breakdown__label">
                <span className="admin-legend-dot is-tone-artistic" /> Categoria Artística
              </span>
              <span className="admin-rail-breakdown__badge">{counts.artistic}</span>
            </div>
            <div className="admin-rail-breakdown__row" style={{ cursor: "default" }}>
              <span className="admin-rail-breakdown__label">
                <span className="admin-legend-dot is-tone-establishment" /> Estabelecimento
              </span>
              <span className="admin-rail-breakdown__badge">{counts.establishment}</span>
            </div>
            <div className="admin-rail-breakdown__row" style={{ cursor: "default" }}>
              <span className="admin-rail-breakdown__label">
                <span className="admin-legend-dot is-tone-infrastructure" /> Infraestrutura
              </span>
              <span className="admin-rail-breakdown__badge">{counts.infrastructure}</span>
            </div>
            <div className="admin-rail-breakdown__row" style={{ cursor: "default" }}>
              <span className="admin-rail-breakdown__label">
                <span className="admin-legend-dot is-tone-social" /> Rede Social
              </span>
              <span className="admin-rail-breakdown__badge">{counts.social_media}</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
