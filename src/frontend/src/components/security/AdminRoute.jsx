import { useEffect, useState } from "react";
import { Link, Outlet } from "react-router-dom";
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
    return (
      <div
        role="alert"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          backgroundColor: "#f5f5f5",
        }}
      >
        <div
          style={{
            maxWidth: "460px",
            width: "100%",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "20px",
            padding: "40px 28px",
            textAlign: "center",
            boxShadow: "0 12px 32px rgba(0,0,0,0.06)",
          }}
        >
          <h1 style={{ fontSize: "24px", fontWeight: 800, color: "#121212", marginBottom: "10px" }}>
            Área restrita
          </h1>
          <p style={{ fontSize: "15px", lineHeight: 1.6, color: "#475569", marginBottom: "24px" }}>
            Esta área é exclusiva para administradores da plataforma CenaViva.
            {!token ? " Faça login com uma conta de administrador para continuar." : ""}
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: "10px", flexWrap: "wrap" }}>
            <Link to="/" className="btn btn-primary">
              Voltar para o início
            </Link>
            {!token && (
              <Link to="/login" className="btn btn-outline-orange">
                Fazer login
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <Outlet />;
}

export default AdminRoute;
