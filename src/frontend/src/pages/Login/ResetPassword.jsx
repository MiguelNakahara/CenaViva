import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useSiteSettings } from "../../context/SiteSettingsContext";
import { useToast } from "../../feedback/context/ToastContext";
import api from "../../services/api";
import "./Login.css";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { settings, resolveImage } = useSiteSettings();
  const logoUrl = resolveImage(settings.site_logo);

  const token = searchParams.get("token") || "";
  const initialEmail = searchParams.get("email") || "";

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!token) {
      setError("Link de redefinição inválido ou incompleto. Solicite um novo link.");
      return;
    }

    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setError("Informe um endereço de e-mail válido.");
      return;
    }

    if (password.length < 8) {
      setError("A nova senha deve ter pelo menos 8 caracteres.");
      return;
    }

    if (password !== passwordConfirmation) {
      setError("A confirmação de senha não coincide.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      const { data } = await api.post("/reset-password", {
        token,
        email: cleanedEmail,
        password,
        password_confirmation: passwordConfirmation,
      });

      toast.success({
        title: data?.message || "Senha redefinida com sucesso!",
      });
      navigate("/login", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Não foi possível redefinir a senha. Solicite um novo link."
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
          <h1>Definir nova senha</h1>
          <p>Escolha uma senha forte com pelo menos 8 caracteres para proteger sua conta.</p>
        </div>

        {!token ? (
          <div
            className="auth-form"
            role="alert"
            style={{
              padding: "16px",
              borderRadius: "10px",
              backgroundColor: "#fef2f2",
              border: "1px solid #fecaca",
              fontSize: "13.5px",
              color: "#991b1b",
            }}
          >
            <p style={{ margin: "0 0 10px" }}>
              Este link de redefinição está incompleto ou inválido.
            </p>
            <Link to="/forgot-password" className="highlight-link">
              Solicitar um novo link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="input-group fade-in-up delay-1">
              <label htmlFor="reset-email">E-mail</label>
              <input
                id="reset-email"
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

            <div className="input-group fade-in-up delay-2">
              <label htmlFor="reset-password">Nova senha</label>
              <input
                id="reset-password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                placeholder="Mínimo 8 caracteres"
                required
                autoComplete="new-password"
              />
            </div>

            <div className="input-group fade-in-up delay-2">
              <label htmlFor="reset-password-confirm">Confirmar nova senha</label>
              <input
                id="reset-password-confirm"
                type="password"
                value={passwordConfirmation}
                onChange={(e) => {
                  setPasswordConfirmation(e.target.value);
                  setError("");
                }}
                placeholder="Repita a nova senha"
                required
                autoComplete="new-password"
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
              className={`btn-login fade-in-up delay-3 ${loading ? "is-loading" : ""}`}
              disabled={loading}
            >
              <span className="btn-login-text">
                {loading ? "Salvando..." : "Salvar nova senha"}
              </span>
            </button>
          </form>
        )}

        <div className="auth-footer fade-in-up delay-4">
          <p>
            Precisa de outro link?{" "}
            <Link to="/forgot-password" className="highlight-link">
              Reenviar e-mail
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
