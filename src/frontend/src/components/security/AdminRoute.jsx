import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import api from "../../services/api";
import "../../pages/Admin/AdminLayout.css";

export function AdminRoute() {
  const token = localStorage.getItem("token");
  const [status, setStatus] = useState(token ? "loading" : "denied");

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    async function checkAdmin() {
      try {
        const response = await api.get("/me", { signal: controller.signal });
        const sessionUser = response.data?.user;
        const isAdmin = Boolean(sessionUser?.is_admin);

        if (sessionUser) {
          localStorage.setItem("user", JSON.stringify(sessionUser));
        }

        if (!controller.signal.aborted) {
          setStatus(isAdmin ? "allowed" : "denied");
        }
      } catch (error) {
        if (
          error?.code === "ERR_CANCELED" ||
          error?.name === "CanceledError" ||
          error?.name === "AbortError"
        ) {
          return;
        }

        if (!controller.signal.aborted) {
          setStatus("denied");
        }
      }
    }

    checkAdmin();
    return () => controller.abort();
  }, [token]);

  if (status === "loading") {
    return (
      <div className="admin-guard-loading" role="status" aria-live="polite">
        <div className="admin-guard-spinner" aria-hidden="true" />
        <p>Verificando permissões de administrador...</p>
      </div>
    );
  }

  if (status !== "allowed") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

export default AdminRoute;
