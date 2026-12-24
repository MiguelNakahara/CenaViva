import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowUpRightFromSquare,
  FaBan,
  FaBuilding,
  FaCheck,
  FaClock,
  FaMagnifyingGlass,
  FaPlus,
} from "react-icons/fa6";
import { useToast } from "../../feedback/context/ToastContext";
import api from "../../services/api";
import AdminRailHeader from "./AdminRailHeader";
import { formatShortDate, getInitials, getStatusMeta, resolveMediaUrl } from "./adminUtils";

const EMPTY_COUNTS = { total: 0, active: 0, review: 0, suspended: 0 };

export default function AdminEstablishments() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [highlights, setHighlights] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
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

        const { data } = await api.get("/admin/establishments", {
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
        toast.error({ title: "Não foi possível carregar os estabelecimentos." });
      } finally {
        setLoading(false);
      }
    }

    load();
    return () => controller.abort();
  }, [debouncedSearch, page, refreshKey, statusFilter, toast]);

  const handleStatusChange = async (id, nextStatus) => {
    try {
      setUpdatingId(id);
      await api.patch(`/admin/establishments/${id}/status`, { status: nextStatus });
      toast.success({ title: "Status do estabelecimento atualizado." });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Erro ao atualizar status.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const applyStatusCard = (nextStatus) => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  return (
    <div className="admin-dash">
      {/* ======================= ÁREA CENTRAL ======================= */}
      <div className="admin-dash__center admin-dash__center--centered">
        <div className="admin-center-inner">
          <div className="admin-page-header" style={{ marginBottom: 0 }}>
            <div>
              <h1 id="admin-establishments-title">Estabelecimentos</h1>
              <p>
                Gerencie, aprove ou suspenda os espaços culturais cadastrados na plataforma.
              </p>
            </div>

            <Link to="/venues/register" className="admin-btn-primary">
              <FaPlus aria-hidden="true" />
              <span>Novo estabelecimento</span>
            </Link>
          </div>

          <article className="admin-card">
            <div className="admin-toolbar">
              <div className="admin-search-box">
                <FaMagnifyingGlass aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar estabelecimento por nome..."
                  aria-label="Buscar estabelecimento por nome"
                />
              </div>

              <select
                className="admin-select"
                value={statusFilter}
                onChange={(e) => applyStatusCard(e.target.value)}
                aria-label="Filtrar por status"
              >
                <option value="">Todos os status</option>
                <option value="active">Ativo</option>
                <option value="review">Em revisão</option>
                <option value="suspended">Suspenso</option>
              </select>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Responsável</th>
                    <th>Capacidade</th>
                    <th>Criado em</th>
                    <th>Status</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={6} className="admin-empty-state">
                        Carregando estabelecimentos...
                      </td>
                    </tr>
                  )}

                  {!loading && items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="admin-empty-state">
                        Nenhum estabelecimento encontrado.
                      </td>
                    </tr>
                  )}

                  {!loading &&
                    items.map((item) => {
                      const statusMeta = getStatusMeta(item.status);
                      return (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.name}</strong>
                          </td>
                          <td>{item.user?.name || "—"}</td>
                          <td>{item.capacity ? `${item.capacity} pessoas` : "—"}</td>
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
                                disabled={updatingId === item.id}
                                onChange={(e) => handleStatusChange(item.id, e.target.value)}
                                aria-label={`Alterar status de ${item.name}`}
                              >
                                <option value="active">Ativo</option>
                                <option value="review">Em revisão</option>
                                <option value="suspended">Suspenso</option>
                              </select>

                              <Link
                                to={`/venues/${item.id}`}
                                className="admin-btn-soft"
                                title="Abrir página pública"
                              >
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
      <aside className="admin-dash__rail" aria-label="Resumo de estabelecimentos">
        <AdminRailHeader />

        <div className="admin-dash__widget">
          <div className="admin-dash__widget-head">
            <h3>Resumo de Locais</h3>
          </div>

          <div className="admin-rail-kpi-grid">
            <button
              type="button"
              className={`admin-rail-kpi ${statusFilter === "" ? "is-active" : ""}`}
              onClick={() => applyStatusCard("")}
            >
              <span className="admin-rail-kpi__icon tone-orange" aria-hidden="true">
                <FaBuilding />
              </span>
              <strong>{loading ? "…" : counts.total}</strong>
              <span>Cadastrados</span>
            </button>

            <button
              type="button"
              className={`admin-rail-kpi ${statusFilter === "review" ? "is-active" : ""}`}
              onClick={() => applyStatusCard("review")}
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
              onClick={() => applyStatusCard("active")}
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
              onClick={() => applyStatusCard("suspended")}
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
            <h3>{counts.review > 0 ? "Aguardando Revisão" : "Locais em Destaque"}</h3>
          </div>

          <div className="admin-dash__mini-grid">
            {highlights.map((est) => {
              const coverUrl = resolveMediaUrl(est.cover);
              const isPending = est.status === "review";
              const isBusy = updatingId === est.id;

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
                      onClick={() => handleStatusChange(est.id, "active")}
                    >
                      {isBusy ? "..." : "Aprovar"}
                    </button>
                  ) : (
                    <Link to={`/venues/${est.id}`} className="admin-dash__mini-cta">
                      Ver local
                    </Link>
                  )}
                </div>
              );
            })}
          </div>

          {!loading && highlights.length === 0 && (
            <p className="admin-dash__rail-empty">Nenhum local cadastrado ainda.</p>
          )}
        </div>
      </aside>
    </div>
  );
}
