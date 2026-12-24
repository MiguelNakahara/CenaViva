import { useState } from "react";
import { Link } from "react-router-dom";
import { useSiteSettings } from "../../context/SiteSettingsContext";
import api from "../../services/api";
import "./Login.css";

export default function ForgotPassword() {
  const { settings, resolveImage } = useSiteSettings();
  const logoUrl = resolveImage(settings.site_logo);

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleaned = email.trim().toLowerCase();

    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError("Informe um endereço de e-mail válido.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      const { data } = await api.post("/forgot-password", { email: cleaned });
      setFeedback(
        data?.message ||
          "Se existir uma conta ativa com este e-mail, enviaremos um link para redefinição de senha."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Não foi possível processar sua solicitação agora. Tente novamente em instantes."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card login-card">
        <div className="auth-header">
          <Link to="/login" className="btn-back" style={{ textDecoration: "none" }}>
            <span className="icon-arrow"></span> Voltar
          </Link>
          {logoUrl ? (
            <img src={logoUrl} alt="Logo CenaViva" className="login-logo-img" />
          ) : (
            <span className="logo-text">CenaViva</span>
          )}
        </div>

        <div className="auth-content fade-in-up">
          <h1>Recuperar senha</h1>
          <p>
            Informe o e-mail cadastrado na sua conta para receber um link de redefinição de senha.
          </p>
        </div>

        {feedback ? (
          <div
            className="auth-form"
            role="status"
            style={{
              padding: "16px",
              borderRadius: "10px",
              backgroundColor: "rgba(255, 107, 53, 0.08)",
              border: "1px solid rgba(255, 107, 53, 0.35)",
              fontSize: "13.5px",
              lineHeight: 1.55,
              color: "#121212",
            }}
          >
            <p style={{ margin: "0 0 10px" }}>{feedback}</p>
            <p style={{ margin: 0, color: "#555" }}>
              Verifique também sua caixa de spam. O link expira em 60 minutos.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="input-group fade-in-up delay-1">
              <label htmlFor="forgot-email">E-mail</label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                placeholder="seu@email.com"
                required
                autoComplete="email"
              />
            </div>

            {error && (
              <p
                role="alert"
                style={{ margin: 0, fontSize: "13px", color: "#dc2626", fontWeight: 600 }}
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              className={`btn-login fade-in-up delay-2 ${loading ? "is-loading" : ""}`}
              disabled={loading}
            >
              <span className="btn-login-text">
                {loading ? "Enviando..." : "Enviar link de recuperação"}
              </span>
            </button>
          </form>
        )}

        <div className="auth-footer fade-in-up delay-3">
          <p>
            Lembrou sua senha?{" "}
            <Link to="/login" className="highlight-link">
              Fazer login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
