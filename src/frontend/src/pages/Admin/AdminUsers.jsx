import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowUpRightFromSquare,
  FaBan,
  FaBuilding,
  FaCheck,
  FaClock,
  FaMagnifyingGlass,
  FaMicrophoneLines,
  FaUser,
  FaUsers,
} from "react-icons/fa6";
import { useToast } from "../../feedback/context/ToastContext";
import api from "../../services/api";
import AdminRailHeader from "./AdminRailHeader";
import {
  formatShortDate,
  getInitials,
  getStatusMeta,
  getStoredAdminUser,
  getUserTypeLabel,
  resolveMediaUrl,
} from "./adminUtils";

const EMPTY_COUNTS = {
  total: 0,
  active: 0,
  review: 0,
  suspended: 0,
  artists: 0,
  venues: 0,
  customers: 0,
};

export default function AdminUsers() {
  const toast = useToast();
  const currentAdmin = getStoredAdminUser();

  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [highlights, setHighlights] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [userTypeFilter, setUserTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const params = { page };
        if (debouncedSearch) params.search = debouncedSearch;
        if (statusFilter) params.status = statusFilter;
        if (userTypeFilter) params.user_type = userTypeFilter;

        const { data } = await api.get("/admin/users", {
          params,
          signal: controller.signal,
        });
        setItems(Array.isArray(data?.data) ? data.data : []);
        setCounts({ ...EMPTY_COUNTS, ...(data?.counts ?? {}) });
        setHighlights(Array.isArray(data?.highlights) ? data.highlights : []);
        setMeta({
          current_page: data?.current_page ?? 1,
          last_page: data?.last_page ?? 1,
          total: data?.total ?? 0,
        });
      } catch (err) {
        if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
        toast.error({ title: "Não foi possível carregar os usuários." });
      } finally {
        setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [debouncedSearch, page, refreshKey, statusFilter, toast, userTypeFilter]);

  const handleStatusChange = async (userId, nextStatus) => {
    try {
      setUpdatingId(userId);
      await api.patch(`/admin/users/${userId}/status`, { status: nextStatus });
      toast.success({ title: "Status do usuário atualizado." });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Erro ao atualizar status.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const applyFilter = (nextStatus, nextType) => {
    setStatusFilter(nextStatus);
    setUserTypeFilter(nextType);
    setPage(1);
  };

  return (
    <div className="admin-dash">
      {/* ======================= ÁREA CENTRAL ======================= */}
      <div className="admin-dash__center admin-dash__center--centered">
        <div className="admin-center-inner">
          <div className="admin-page-header" style={{ marginBottom: 0 }}>
            <div>
              <h1 id="admin-users-title">Usuários</h1>
              <p>
                Acompanhe contas registradas e gerencie o acesso. Dados sensíveis permanecem
                ocultos conforme a LGPD.
              </p>
            </div>
          </div>

          <article className="admin-card">
            <div className="admin-toolbar">
              <div className="admin-search-box">
                <FaMagnifyingGlass aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar usuário por nome..."
                  aria-label="Buscar usuário por nome"
                />
              </div>

              <div style={{ display: "inline-flex", gap: "8px", flexWrap: "wrap" }}>
                <select
                  className="admin-select"
                  value={userTypeFilter}
                  onChange={(e) => {
                    setUserTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filtrar por tipo de conta"
                >
                  <option value="">Todos os tipos</option>
                  <option value="artist">Artistas</option>
                  <option value="venue">Estabelecimentos</option>
                  <option value="customer">Clientes</option>
                </select>

                <select
                  className="admin-select"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filtrar por status"
                >
                  <option value="">Todos os status</option>
                  <option value="active">Ativo</option>
                  <option value="review">Em revisão</option>
                  <option value="suspended">Suspenso</option>
                </select>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Tipo de conta</th>
                    <th>Cadastro</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={5} className="admin-empty-state">
                        Carregando usuários...
                      </td>
                    </tr>
                  )}

                  {!loading && items.length === 0 && (
                    <tr>
                      <td colSpan={5} className="admin-empty-state">
                        Nenhum usuário encontrado.
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    items.map((item) => {
                      const statusMeta = getStatusMeta(item.status);
                      const isSelf = Number(item.id) === Number(currentAdmin?.id);
                      const profileLink =
                        item.user_type === "artist"
                          ? `/portfolios/${item.id}`
                          : `/users/${item.id}/profile`;

                      return (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.name}</strong>
                            {isSelf && (
                              <span
                                style={{
                                  marginLeft: "8px",
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  color: "var(--color-primary)",
                                }}
                              >
                                (você)
                              </span>
                            )}
                          </td>
                          <td>{getUserTypeLabel(item.user_type)}</td>
                          <td>{formatShortDate(item.created_at)}</td>
                          <td>
                            <span className="admin-status-pill">
                              <span className={`admin-status-dot is-${statusMeta.tone}`} />
                              {statusMeta.label}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                              <select
                                className="admin-select"
                                style={{ height: "32px", fontSize: "12px" }}
                                value={item.status || "active"}
                                disabled={isSelf || updatingId === item.id}
                                onChange={(e) => handleStatusChange(item.id, e.target.value)}
                                aria-label={`Alterar status de ${item.name}`}
                              >
                                <option value="active">Ativo</option>
                                <option value="review">Em revisão</option>
                                <option value="suspended">Suspenso</option>
                              </select>

                              <Link to={profileLink} className="admin-btn-soft" title="Ver perfil">
                                <FaArrowUpRightFromSquare aria-hidden="true" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {meta.last_page > 1 && (
              <div className="admin-pagination">
                <button
                  type="button"
                  className="admin-btn-soft"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Anterior
                </button>
                <span>
                  Página {meta.current_page} de {meta.last_page}
                </span>
                <button
                  type="button"
                  className="admin-btn-soft"
                  disabled={page >= meta.last_page}
                  onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                >
                  Próxima
                </button>
              </div>
            )}
          </article>
        </div>
      </div>

      {/* ======================= PAINEL DIREITO ======================= */}
      <aside className="admin-dash__rail" aria-label="Resumo de usuários">
        <AdminRailHeader />

        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>Resumo de Contas</h3>
          </div>

          <div className="admin-rail-kpi-grid">
            <button
              type="button"
              className={`admin-rail-kpi ${statusFilter === "" && userTypeFilter === "" ? "is-active" : ""}`}
              onClick={() => applyFilter("", "")}
            >
              <span className="admin-rail-kpi__icon tone-orange" aria-hidden="true">
                <FaUsers />
              </span>
              <strong>{loading ? "…" : counts.total}</strong>
              <span>Cadastrados</span>
            </button>

            <button
              type="button"
              className={`admin-rail-kpi ${statusFilter === "review" ? "is-active" : ""}`}
              onClick={() => applyFilter("review", "")}
            >
              <span className="admin-rail-kpi__icon tone-amber" aria-hidden="true">
                <FaClock />
              </span>
              <strong>{loading ? "…" : counts.review}</strong>
              <span>Em revisão</span>
            </button>

            <button
              type="button"
              className={`admin-rail-kpi ${statusFilter === "active" ? "is-active" : ""}`}
              onClick={() => applyFilter("active", "")}
            >
              <span className="admin-rail-kpi__icon tone-green" aria-hidden="true">
                <FaCheck />
              </span>
              <strong>{loading ? "…" : counts.active}</strong>
              <span>Ativos</span>
            </button>

            <button
              type="button"
              className={`admin-rail-kpi ${statusFilter === "suspended" ? "is-active" : ""}`}
              onClick={() => applyFilter("suspended", "")}
            >
              <span className="admin-rail-kpi__icon tone-coral" aria-hidden="true">
                <FaBan />
              </span>
              <strong>{loading ? "…" : counts.suspended}</strong>
              <span>Suspensos</span>
            </button>
          </div>
        </div>

        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>Por Tipo de Conta</h3>
          </div>

          <div className="admin-rail-breakdown">
            <button
              type="button"
              className={`admin-rail-breakdown__row ${userTypeFilter === "artist" ? "is-active" : ""}`}
              onClick={() => applyFilter("", userTypeFilter === "artist" ? "" : "artist")}
            >
              <span className="admin-rail-breakdown__label">
                <FaMicrophoneLines aria-hidden="true" /> Artistas
              </span>
              <span className="admin-rail-breakdown__badge">{counts.artists}</span>
            </button>

            <button
              type="button"
              className={`admin-rail-breakdown__row ${userTypeFilter === "venue" ? "is-active" : ""}`}
              onClick={() => applyFilter("", userTypeFilter === "venue" ? "" : "venue")}
            >
              <span className="admin-rail-breakdown__label">
                <FaBuilding aria-hidden="true" /> Estabelecimentos
              </span>
              <span className="admin-rail-breakdown__badge">{counts.venues}</span>
            </button>

            <button
              type="button"
              className={`admin-rail-breakdown__row ${userTypeFilter === "customer" ? "is-active" : ""}`}
              onClick={() => applyFilter("", userTypeFilter === "customer" ? "" : "customer")}
            >
              <span className="admin-rail-breakdown__label">
                <FaUser aria-hidden="true" /> Clientes
              </span>
              <span className="admin-rail-breakdown__badge">{counts.customers}</span>
            </button>
          </div>
        </div>

        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>Últimos Cadastros</h3>
          </div>

          <div className="admin-dash__applicants">
            {highlights.map((usr) => {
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
                    <Link to={profileLink} title="Ver perfil público">
                      <FaUser aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}
