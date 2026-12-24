import { Link } from "react-router-dom";
import { FaGear } from "react-icons/fa6";
import { getInitials, getStoredAdminUser, resolveMediaUrl } from "./adminUtils";

export default function AdminRailHeader() {
  const adminUser = getStoredAdminUser();
  const adminName = adminUser?.name || "Administrador";
  const adminAvatar = resolveMediaUrl(adminUser?.profile_image);

  return (
    <div className="admin-dash__rail-top">
      <Link
        to="/admin/settings"
        className="admin-dash__icon-btn"
        title="Configurações do site"
        aria-label="Configurações do site"
      >
        <FaGear aria-hidden="true" />
      </Link>

      <Link to="/profile" className="admin-dash__profile-chip">
        <div>
          <strong>{adminName}</strong>
          <span>Ver perfil</span>
        </div>
        <span className="admin-dash__profile-avatar" aria-hidden="true">
          {adminAvatar ? (
            <img src={adminAvatar} alt="" />
          ) : (
            getInitials(adminName)
          )}
        </span>
      </Link>
    </div>
  );
}
