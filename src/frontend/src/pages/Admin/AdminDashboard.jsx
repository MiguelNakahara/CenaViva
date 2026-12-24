import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowUpRightFromSquare,
  FaBan,
  FaBuilding,
  FaCalendarDays,
  FaCheck,
  FaChevronDown,
  FaClock,
  FaEllipsisVertical,
  FaGear,
  FaGlobe,
  FaMagnifyingGlass,
  FaMicrophoneLines,
  FaPlus,
  FaSliders,
  FaStar,
  FaUser,
  FaUsers,
  FaXmark,
} from "react-icons/fa6";
import { useToast } from "../../feedback/context/ToastContext";
import api from "../../services/api";
import {
  formatCurrency,
  formatShortDate,
  getFirstName,
  getGreeting,
  getInitials,
  getStatusMeta,
  getStoredAdminUser,
  getUserTypeLabel,
  resolveMediaUrl,
} from "./adminUtils";
import AdminRailHeader from "./AdminRailHeader";
import "./AdminDashboard.css";

const EMPTY_DASHBOARD = {
  total_users: 0,
  total_artists: 0,
  total_venues: 0,
  total_active_events: 0,
  total_establishments: 0,
  pending_establishments: 0,
  total_reviews: 0,
  recent_users: [],
  recent_establishments: [],
  pending_review_list: [],
  upcoming_events: [],
};

export default function AdminDashboard() {
  const toast = useToast();
  const adminUser = getStoredAdminUser();
  const adminName = adminUser?.name || "Administrador";

  const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  // Interações unificadas em uma única tela
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("establishments"); // establishments | users | events
  const [statusFilter, setStatusFilter] = useState("all");
  const [userTypeFilter, setUserTypeFilter] = useState("all"); // all | artist
  const [selectedRowKey, setSelectedRowKey] = useState("");
  const [openMenuKey, setOpenMenuKey] = useState("");
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [updatingKey, setUpdatingKey] = useState("");

  const tableSectionRef = useRef(null);
  const newMenuRef = useRef(null);

  const reloadDashboard = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const { data } = await api.get("/admin/dashboard", { signal: controller.signal });
        const payload = data?.data ?? {};
        setDashboard({ ...EMPTY_DASHBOARD, ...payload });
        setError("");
      } catch (err) {
        if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
        setError("Não foi possível carregar os dados do painel agora.");
      } finally {
        setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [refreshKey]);

  // Fecha menus ao clicar fora
  useEffect(() => {
    function handleOutsideClick(event) {
      if (newMenuRef.current && !newMenuRef.current.contains(event.target)) {
        setNewMenuOpen(false);
      }
      if (!event.target.closest?.(".admin-row-actions")) {
        setOpenMenuKey("");
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Filtragem unificada via barra de pesquisa + aba + status + tipo de usuário
  const normalizedSearch = search.trim().toLowerCase();

  const filteredEstablishments = useMemo(() => {
    return dashboard.recent_establishments.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!normalizedSearch) return true;
      return (
        String(item.name || "").toLowerCase().includes(normalizedSearch) ||
        String(item.owner_name || "").toLowerCase().includes(normalizedSearch)
      );
    });
  }, [dashboard.recent_establishments, normalizedSearch, statusFilter]);

  const filteredUsers = useMemo(() => {
    return dashboard.recent_users.filter((item) => {
      if (userTypeFilter !== "all" && String(item.user_type || "").toLowerCase() !== userTypeFilter) {
        return false;
      }
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!normalizedSearch) return true;
      return (
        String(item.name || "").toLowerCase().includes(normalizedSearch) ||
        getUserTypeLabel(item.user_type).toLowerCase().includes(normalizedSearch)
      );
    });
  }, [dashboard.recent_users, normalizedSearch, statusFilter, userTypeFilter]);

  const filteredEvents = useMemo(() => {
    return dashboard.upcoming_events.filter((item) => {
      if (!normalizedSearch) return true;
      return (
        String(item.name || "").toLowerCase().includes(normalizedSearch) ||
        String(item.establishment_name || "").toLowerCase().includes(normalizedSearch)
      );
    });
  }, [dashboard.upcoming_events, normalizedSearch]);

  const focusTable = (tab, status = "all", userType = "all") => {
    setActiveTab(tab);
    setStatusFilter(status);
    setUserTypeFilter(userType);
    setSelectedRowKey("");
    setOpenMenuKey("");
    tableSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleUpdateEstablishmentStatus = async (estId, nextStatus) => {
    const key = `est-${estId}`;
    try {
      setUpdatingKey(key);
      await api.patch(`/admin/establishments/${estId}/status`, { status: nextStatus });
      toast.success({
        title:
          nextStatus === "active"
            ? "Estabelecimento aprovado!"
            : nextStatus === "suspended"
            ? "Estabelecimento suspenso."
            : "Movido para revisão.",
      });
      setOpenMenuKey("");
      reloadDashboard();
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Erro ao atualizar status.",
      });
    } finally {
      setUpdatingKey("");
    }
  };

  const handleUpdateUserStatus = async (userId, nextStatus) => {
    const key = `usr-${userId}`;
    try {
      setUpdatingKey(key);
      await api.patch(`/admin/users/${userId}/status`, { status: nextStatus });
      toast.success({ title: "Status do usuário atualizado." });
      setOpenMenuKey("");
      reloadDashboard();
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Erro ao atualizar status.",
      });
    } finally {
      setUpdatingKey("");
    }
  };

  const pendingCards =
    dashboard.pending_review_list.length > 0
      ? dashboard.pending_review_list
      : dashboard.recent_establishments.slice(0, 3);

  const summaryCards = [
    {
      id: "establishments",
      title: "Estabelecimentos",
      subtitle: `${dashboard.total_establishments} cadastrado(s)`,
      icon: FaBuilding,
      tone: "orange",
      tab: "establishments",
      status: "all",
      userType: "all",
    },
    {
      id: "artists",
      title: "Artistas",
      subtitle: `${dashboard.total_artists} perfil(is)`,
      icon: FaMicrophoneLines,
      tone: "dark",
      tab: "users",
      status: "all",
      userType: "artist",
    },
    {
      id: "events",
      title: "Eventos Ativos",
      subtitle: `${dashboard.total_active_events} programado(s)`,
      icon: FaCalendarDays,
      tone: "amber",
      tab: "events",
      status: "all",
      userType: "all",
    },
    {
      id: "users",
      title: "Usuários",
      subtitle: `${dashboard.total_users} conta(s)`,
      icon: FaUsers,
      tone: "slate",
      tab: "users",
      status: "all",
      userType: "all",
    },
    {
      id: "review",
      title: "Em Revisão",
      subtitle: `${dashboard.pending_establishments} pendente(s)`,
      icon: FaClock,
      tone: "coral",
      tab: "establishments",
      status: "review",
      userType: "all",
    },
  ];

  const viewAllTarget =
    activeTab === "users"
      ? "/admin/users"
      : activeTab === "establishments"
      ? "/admin/establishments"
      : "/";

  const visibleEstablishments = filteredEstablishments.slice(0, 7);
  const visibleUsers = filteredUsers.slice(0, 7);
  const visibleEvents = filteredEvents.slice(0, 7);

  const currentRowsCount =
    activeTab === "establishments"
      ? visibleEstablishments.length
      : activeTab === "users"
      ? visibleUsers.length
      : visibleEvents.length;

  return (
    <div className="admin-dash">
      {/* ======================= COLUNA CENTRAL ======================= */}
      <div className="admin-dash__center">
        {/* Topo: Busca + Botão Ações */}
        <div className="admin-dash__toprow">
          <div className="admin-dash__search">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar locais, usuários ou eventos..."
              aria-label="Buscar no painel administrativo"
            />
            <FaMagnifyingGlass aria-hidden="true" />
          </div>

          <div className="admin-dash__new-wrap" ref={newMenuRef}>
            <button
              type="button"
              className="admin-dash__new-btn"
              onClick={() => setNewMenuOpen((prev) => !prev)}
              aria-expanded={newMenuOpen}
            >
              <FaPlus aria-hidden="true" />
              <span>Ações</span>
              <FaChevronDown className="caret" aria-hidden="true" />
            </button>

            {newMenuOpen && (
              <div className="admin-dash__dropdown" role="menu">
                <Link
                  to="/venues/register"
                  role="menuitem"
                  onClick={() => setNewMenuOpen(false)}
                >
                  <FaBuilding aria-hidden="true" />
                  <span>Novo Estabelecimento</span>
                </Link>
                <Link
                  to="/admin/settings"
                  role="menuitem"
                  onClick={() => setNewMenuOpen(false)}
                >
                  <FaGear aria-hidden="true" />
                  <span>Configurações do Site</span>
                </Link>
                <Link
                  to="/"
                  role="menuitem"
                  onClick={() => setNewMenuOpen(false)}
                >
                  <FaGlobe aria-hidden="true" />
                  <span>Abrir Site Público</span>
                </Link>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="admin-dash__error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={reloadDashboard}>
              Tentar novamente
            </button>
          </div>
        )}

        {/* Banner de Boas-vindas */}
        <section className="admin-dash__hero" aria-label="Resumo diário">
          <div className="admin-dash__hero-copy">
            <h1>
              {getGreeting()}, {getFirstName(adminName)}
            </h1>
            <p>
              {dashboard.pending_establishments > 0
                ? `Há ${dashboard.pending_establishments} estabelecimento(s) aguardando revisão e ${dashboard.total_active_events} evento(s) ativos na plataforma.`
                : `Tudo em dia! ${dashboard.total_active_events} evento(s) ativos e ${dashboard.total_reviews} avaliação(ões) registradas.`}
            </p>
            <button
              type="button"
              className="admin-dash__hero-cta"
              onClick={() =>
                focusTable(
                  "establishments",
                  dashboard.pending_establishments > 0 ? "review" : "all",
                  "all"
                )
              }
            >
              {dashboard.pending_establishments > 0 ? "Revisar agora" : "Ver plataforma"}
            </button>
          </div>

          <svg
            className="admin-dash__hero-art"
            viewBox="0 0 220 140"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="152" cy="76" r="56" fill="rgba(255,255,255,0.12)" />
            <circle cx="176" cy="54" r="34" fill="rgba(18,18,18,0.18)" />
            <rect
              x="104"
              y="34"
              width="74"
              height="52"
              rx="10"
              fill="#FFFFFF"
              fillOpacity="0.96"
            />
            <rect x="115" y="46" width="28" height="6" rx="3" fill="#FF6B35" />
            <rect x="115" y="57" width="52" height="5" rx="2.5" fill="#E5E7EB" />
            <rect x="115" y="66" width="40" height="5" rx="2.5" fill="#E5E7EB" />
            <circle cx="164" cy="96" r="22" fill="#121212" />
            <path
              d="M156 96.5L161.5 102L173 90.5"
              stroke="#FF6B35"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M90 108C98 84 114 82 126 98"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="94" cy="60" r="5" fill="rgba(255,255,255,0.55)" />
            <circle cx="196" cy="36" r="4" fill="rgba(255,255,255,0.45)" />
          </svg>
        </section>

        {/* 5 Cards de Visão Geral / Acesso Rápido */}
        <section className="admin-dash__section" aria-label="Resumo da plataforma">
          <div className="admin-dash__section-head">
            <h2>Visão da Plataforma</h2>
            <Link to="/admin/establishments" className="admin-dash__pill-btn">
              Ver todos
            </Link>
          </div>

          <div className="admin-dash__cards">
            {summaryCards.map((card) => {
              const Icon = card.icon;
              const isSelected =
                (card.id === "review" &&
                  activeTab === "establishments" &&
                  statusFilter === "review") ||
                (card.id === "establishments" &&
                  activeTab === "establishments" &&
                  statusFilter === "all") ||
                (card.id === "artists" &&
                  activeTab === "users" &&
                  userTypeFilter === "artist") ||
                (card.id === "users" &&
                  activeTab === "users" &&
                  userTypeFilter === "all") ||
                (card.id === "events" && activeTab === "events");

              return (
                <button
                  key={card.id}
                  type="button"
                  className={`admin-dash__stat-card ${isSelected ? "is-selected" : ""}`}
                  onClick={() => focusTable(card.tab, card.status, card.userType)}
                >
                  <span className={`admin-dash__stat-icon tone-${card.tone}`} aria-hidden="true">
                    <Icon />
                  </span>
                  <strong>{loading ? "…" : card.title}</strong>
                  <span>{loading ? "Carregando" : card.subtitle}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Tabela Unificada de Gerenciamento */}
        <section
          className="admin-dash__section admin-dash__section--grow"
          ref={tableSectionRef}
          aria-label="Gerenciamento rápido"
        >
          <div className="admin-dash__section-head">
            <div className="admin-dash__tabs-head">
              <h2>Progresso da Plataforma</h2>
              <div className="admin-dash__tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "establishments"}
                  className={activeTab === "establishments" ? "is-active" : ""}
                  onClick={() => {
                    setActiveTab("establishments");
                    setStatusFilter("all");
                    setUserTypeFilter("all");
                    setSelectedRowKey("");
                    setOpenMenuKey("");
                  }}
                >
                  Locais
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "users"}
                  className={activeTab === "users" ? "is-active" : ""}
                  onClick={() => {
                    setActiveTab("users");
                    setStatusFilter("all");
                    setUserTypeFilter("all");
                    setSelectedRowKey("");
                    setOpenMenuKey("");
                  }}
                >
                  Usuários
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "events"}
                  className={activeTab === "events" ? "is-active" : ""}
                  onClick={() => {
                    setActiveTab("events");
                    setStatusFilter("all");
                    setUserTypeFilter("all");
                    setSelectedRowKey("");
                    setOpenMenuKey("");
                  }}
                >
                  Eventos
                </button>
              </div>

              {activeTab === "users" && userTypeFilter === "artist" && (
                <button
                  type="button"
                  className="admin-dash__active-chip"
                  onClick={() => setUserTypeFilter("all")}
                  title="Remover filtro de artistas"
                >
                  <FaMicrophoneLines aria-hidden="true" />
                  <span>Apenas artistas</span>
                  <FaXmark aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="admin-dash__head-controls">
              {activeTab !== "events" && (
                <label className="admin-dash__status-filter">
                  <FaSliders aria-hidden="true" />
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setOpenMenuKey("");
                    }}
                    aria-label="Filtrar por status"
                  >
                    <option value="all">Todos os status</option>
                    <option value="active">Ativo</option>
                    <option value="review">Em revisão</option>
                    <option value="suspended">Suspenso</option>
                  </select>
                  <FaChevronDown className="filter-caret" aria-hidden="true" />
                </label>
              )}

              <Link to={viewAllTarget} className="admin-dash__pill-btn">
                Ver todos
              </Link>
            </div>
          </div>

          <div className="admin-dash__table-card">
            <div className="admin-dash__table-scroll">
              <table className="admin-dash__table">
                <thead>
                  <tr>
                    {activeTab === "establishments" && (
                      <>
                        <th>Estabelecimento</th>
                        <th>Responsável</th>
                        <th>Status</th>
                      </>
                    )}
                    {activeTab === "users" && (
                      <>
                        <th>Nome</th>
                        <th>Tipo de Conta</th>
                        <th>Status</th>
                      </>
                    )}
                    {activeTab === "events" && (
                      <>
                        <th>Evento</th>
                        <th>Local</th>
                        <th>Valor</th>
                      </>
                    )}
                    <th className="col-action">
                      <span className="admin-dash__col-label">
                        {activeTab === "events" ? "Data" : "Ações"}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={4} className="admin-dash__table-empty">
                        Carregando dados da plataforma...
                      </td>
                    </tr>
                  )}

                  {!loading && currentRowsCount === 0 && (
                    <tr>
                      <td colSpan={4} className="admin-dash__table-empty">
                        Nenhum registro encontrado com os filtros atuais.
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    activeTab === "establishments" &&
                    visibleEstablishments.map((item, idx) => {
                      const rowKey = `est-${item.id}`;
                      const meta = getStatusMeta(item.status);
                      const isRowActive = selectedRowKey === rowKey;
                      const isBusy = updatingKey === rowKey;
                      const isMenuOpen = openMenuKey === rowKey;
                      const openUp = visibleEstablishments.length >= 4 && idx >= visibleEstablishments.length - 2;

                      return (
                        <tr
                          key={rowKey}
                          className={`${isRowActive ? "is-highlighted" : ""} ${isMenuOpen ? "has-open-menu" : ""}`}
                          onClick={() =>
                            setSelectedRowKey((prev) => (prev === rowKey ? "" : rowKey))
                          }
                        >
                          <td className="cell-strong">{item.name}</td>
                          <td>{item.owner_name}</td>
                          <td>
                            <span className="admin-status-pill">
                              <span className={`admin-status-dot is-${meta.tone}`} />
                              {meta.label}
                            </span>
                          </td>
                          <td
                            className={`col-action admin-row-actions ${isMenuOpen ? "is-open" : ""}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="admin-dash__row-menu-btn"
                              disabled={isBusy}
                              onClick={() =>
                                setOpenMenuKey((prev) => (prev === rowKey ? "" : rowKey))
                              }
                              aria-expanded={isMenuOpen}
                              aria-label={`Ações para ${item.name}`}
                            >
                              <FaEllipsisVertical aria-hidden="true" />
                            </button>

                            {isMenuOpen && (
                              <div
                                className={`admin-dash__row-menu ${openUp ? "is-open-up" : ""}`}
                                role="menu"
                              >
                                {item.status !== "active" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateEstablishmentStatus(item.id, "active")
                                    }
                                  >
                                    <FaCheck aria-hidden="true" /> Aprovar
                                  </button>
                                )}
                                {item.status !== "review" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateEstablishmentStatus(item.id, "review")
                                    }
                                  >
                                    <FaClock aria-hidden="true" /> Em revisão
                                  </button>
                                )}
                                {item.status !== "suspended" && (
                                  <button
                                    type="button"
                                    className="is-danger"
                                    onClick={() =>
                                      handleUpdateEstablishmentStatus(item.id, "suspended")
                                    }
                                  >
                                    <FaBan aria-hidden="true" /> Suspender
                                  </button>
                                )}
                                <Link to={`/venues/${item.id}`}>
                                  <FaArrowUpRightFromSquare aria-hidden="true" /> Ver página
                                </Link>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}

                  {!loading &&
                    activeTab === "users" &&
                    visibleUsers.map((item, idx) => {
                      const rowKey = `usr-${item.id}`;
                      const meta = getStatusMeta(item.status);
                      const isRowActive = selectedRowKey === rowKey;
                      const isBusy = updatingKey === rowKey;
                      const isMenuOpen = openMenuKey === rowKey;
                      const openUp = visibleUsers.length >= 4 && idx >= visibleUsers.length - 2;
                      const isSelf = Number(item.id) === Number(adminUser?.id);
                      const profilePath =
                        item.user_type === "artist"
                          ? `/portfolios/${item.id}`
                          : `/users/${item.id}/profile`;

                      return (
                        <tr
                          key={rowKey}
                          className={`${isRowActive ? "is-highlighted" : ""} ${isMenuOpen ? "has-open-menu" : ""}`}
                          onClick={() =>
                            setSelectedRowKey((prev) => (prev === rowKey ? "" : rowKey))
                          }
                        >
                          <td className="cell-strong">{item.name}</td>
                          <td>{getUserTypeLabel(item.user_type)}</td>
                          <td>
                            <span className="admin-status-pill">
                              <span className={`admin-status-dot is-${meta.tone}`} />
                              {meta.label}
                            </span>
                          </td>
                          <td
                            className={`col-action admin-row-actions ${isMenuOpen ? "is-open" : ""}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="admin-dash__row-menu-btn"
                              disabled={isBusy}
                              onClick={() =>
                                setOpenMenuKey((prev) => (prev === rowKey ? "" : rowKey))
                              }
                              aria-expanded={isMenuOpen}
                              aria-label={`Ações para ${item.name}`}
                            >
                              <FaEllipsisVertical aria-hidden="true" />
                            </button>

                            {isMenuOpen && (
                              <div
                                className={`admin-dash__row-menu ${openUp ? "is-open-up" : ""}`}
                                role="menu"
                              >
                                <Link to={profilePath}>
                                  <FaUser aria-hidden="true" /> Ver perfil
                                </Link>
                                {!isSelf && item.status !== "active" && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateUserStatus(item.id, "active")}
                                  >
                                    <FaCheck aria-hidden="true" /> Ativar conta
                                  </button>
                                )}
                                {!isSelf && item.status !== "suspended" && (
                                  <button
                                    type="button"
                                    className="is-danger"
                                    onClick={() => handleUpdateUserStatus(item.id, "suspended")}
                                  >
                                    <FaBan aria-hidden="true" /> Suspender
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}

                  {!loading &&
                    activeTab === "events" &&
                    visibleEvents.map((item) => {
                      const rowKey = `evt-${item.id}`;
                      const isRowActive = selectedRowKey === rowKey;

                      return (
                        <tr
                          key={rowKey}
                          className={isRowActive ? "is-highlighted" : ""}
                          onClick={() =>
                            setSelectedRowKey((prev) => (prev === rowKey ? "" : rowKey))
                          }
                        >
                          <td className="cell-strong">{item.name}</td>
                          <td>{item.establishment_name}</td>
                          <td>{formatCurrency(item.value)}</td>
                          <td className="col-action" onClick={(e) => e.stopPropagation()}>
                            <Link
                              to={`/venues/${item.establishment_id}/events/${item.id}`}
                              className="admin-dash__table-link"
                            >
                              <span>{formatShortDate(item.start_time)}</span>
                              <FaArrowUpRightFromSquare aria-hidden="true" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {/* ======================= PAINEL DIREITO ======================= */}
      <aside className="admin-dash__rail" aria-label="Atividades recentes">
        <AdminRailHeader />

        {/* Novos Cadastros */}
        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>Novos Cadastros</h3>
            <Link to="/admin/users" className="admin-dash__mini-pill">
              Ver todos
            </Link>
          </div>

          <div className="admin-dash__applicants">
            {dashboard.recent_users.slice(0, 6).map((usr) => {
              const avatarUrl = resolveMediaUrl(usr.avatar);
              const profileLink =
                usr.user_type === "artist"
                  ? `/portfolios/${usr.id}`
                  : `/users/${usr.id}/profile`;

              return (
                <div key={usr.id} className="admin-dash__applicant">
                  <span className="admin-dash__applicant-avatar" aria-hidden="true">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="" />
                    ) : (
                      getInitials(usr.name)
                    )}
                  </span>
                  <div className="admin-dash__applicant-info">
                    <strong>{usr.name}</strong>
                    <span>{getUserTypeLabel(usr.user_type)}</span>
                  </div>
                  <div className="admin-dash__applicant-actions">
                    <Link
                      to={profileLink}
                      title="Ver perfil público"
                      aria-label={`Ver perfil de ${usr.name}`}
                    >
                      <FaUser aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      title="Filtrar na tabela"
                      aria-label={`Gerenciar ${usr.name}`}
                      onClick={() => {
                        setSearch(usr.name);
                        focusTable("users", "all", "all");
                      }}
                    >
                      <FaStar aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}

            {!loading && dashboard.recent_users.length === 0 && (
              <p className="admin-dash__rail-empty">Nenhum usuário recente.</p>
            )}
          </div>
        </div>

        {/* Aguardando Revisão (3 mini-cards inferiores) */}
        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>
              {dashboard.pending_review_list.length > 0
                ? "Aguardando Revisão"
                : "Locais Recentes"}
            </h3>
            <Link to="/admin/establishments" className="admin-dash__mini-pill">
              Ver todos
            </Link>
          </div>

          <div className="admin-dash__mini-grid">
            {pendingCards.slice(0, 3).map((est) => {
              const coverUrl = resolveMediaUrl(est.cover);
              const isBusy = updatingKey === `est-${est.id}`;
              const isPending = est.status === "review";

              return (
                <div key={est.id} className="admin-dash__mini-card">
                  <span className="admin-dash__mini-avatar" aria-hidden="true">
                    {coverUrl ? (
                      <img src={coverUrl} alt="" />
                    ) : (
                      getInitials(est.name)
                    )}
                  </span>
                  <strong title={est.name}>{est.name}</strong>
                  <span>{getStatusMeta(est.status).label}</span>
                  {isPending ? (
                    <button
                      type="button"
                      className="admin-dash__mini-cta"
                      disabled={isBusy}
                      onClick={() => handleUpdateEstablishmentStatus(est.id, "active")}
                    >
                      {isBusy ? "..." : "Aprovar"}
                    </button>
                  ) : (
                    <Link
                      to={`/venues/${est.id}`}
                      className="admin-dash__mini-cta"
                    >
                      Ver local
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}
