import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  FaArrowLeft,
  FaBars,
  FaBuilding,
  FaGaugeHigh,
  FaGear,
  FaRightFromBracket,
  FaShieldHalved,
  FaTags,
  FaUsers,
  FaXmark,
} from "react-icons/fa6";
import { useModal } from "../../feedback/context/ModalContext";
import { useToast } from "../../feedback/context/ToastContext";
import api from "../../services/api";
import { getInitials, getStoredAdminUser, resolveMediaUrl } from "./adminUtils";
import "./AdminLayout.css";
import "./AdminDashboard.css";

const NAV_ITEMS = [
  { to: "/admin", label: "Dashboard", icon: FaGaugeHigh, end: true },
  { to: "/admin/establishments", label: "Estabelecimentos", icon: FaBuilding },
  { to: "/admin/users", label: "Usuários", icon: FaUsers },
  { to: "/admin/catalogs", label: "Categorias & Redes", icon: FaTags },
  { to: "/admin/settings", label: "Configurações", icon: FaGear },
];

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const modal = useModal();
  const toast = useToast();

  const adminUser = getStoredAdminUser();
  const adminName = adminUser?.name || "Administrador";
  const adminAvatar = resolveMediaUrl(adminUser?.profile_image);

  const closeSidebar = () => setSidebarOpen(false);

  const handleLogout = async () => {
    const confirmed = await modal.confirm({
      type: "warning",
      title: "Sair da conta",
      message: "Deseja mesmo encerrar sua sessão administrativa?",
      confirmLabel: "Sim, sair",
      cancelLabel: "Cancelar",
    });

    if (!confirmed) return;

    try {
      await api.post("/logout");
    } catch {
      // Mesmo se o token já tiver expirado, limpa a sessão local
    }

    localStorage.removeItem("token");
    localStorage.removeItem("user");
    closeSidebar();
    toast.success({ title: "Sessão encerrada com sucesso" });
    navigate("/");
  };

  return (
    <div className="admin-shell">
      {/* Barra superior exclusiva para mobile */}
      <header className="admin-mobile-bar">
        <button
          type="button"
          className="admin-mobile-toggle"
          onClick={() => setSidebarOpen(true)}
          aria-label="Abrir menu administrativo"
          aria-expanded={sidebarOpen}
        >
          <FaBars aria-hidden="true" />
        </button>

        <div className="admin-mobile-brand">
          <FaShieldHalved aria-hidden="true" />
          <span>CenaViva</span>
          <span className="admin-badge">Admin</span>
        </div>

        <Link to="/profile" className="admin-mobile-avatar" aria-label="Ver perfil">
          {adminAvatar ? (
            <img src={adminAvatar} alt={adminName} />
          ) : (
            <span>{getInitials(adminName)}</span>
          )}
        </Link>
      </header>

      {/* Overlay mobile */}
      {sidebarOpen && (
        <div
          className="admin-overlay"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Sidebar fixa à esquerda */}
      <aside
        className={`admin-sidebar ${sidebarOpen ? "is-open" : ""}`}
        aria-label="Menu do painel administrativo"
      >
        <div className="admin-sidebar__brand">
          <Link to="/admin" className="admin-brand-group" onClick={closeSidebar}>
            <span className="admin-brand-icon" aria-hidden="true">
              <FaShieldHalved />
            </span>
            <div>
              <strong>CenaViva</strong>
              <span className="admin-badge">Painel Admin</span>
            </div>
          </Link>

          <button
            type="button"
            className="admin-sidebar__close"
            onClick={closeSidebar}
            aria-label="Fechar menu administrativo"
          >
            <FaXmark aria-hidden="true" />
          </button>
        </div>

        <nav className="admin-sidebar__nav">
          <ul>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className="admin-nav-link"
                    onClick={closeSidebar}
                  >
                    <Icon aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="admin-sidebar__footer">
          <Link to="/" className="admin-footer-action" onClick={closeSidebar}>
            <FaArrowLeft aria-hidden="true" />
            <span>Voltar ao site</span>
          </Link>

          <button
            type="button"
            className="admin-footer-action admin-footer-action--logout"
            onClick={handleLogout}
          >
            <FaRightFromBracket aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Área principal unificada (todas as páginas usam centro + aside direito) */}
      <div className="admin-main is-dashboard">
        <div className="admin-content--flush">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
