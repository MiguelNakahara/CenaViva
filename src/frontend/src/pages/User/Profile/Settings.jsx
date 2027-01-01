import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaDownload,
  FaFileContract,
  FaPen,
  FaRightFromBracket,
  FaShieldHalved,
  FaTrash,
  FaUser,
} from "react-icons/fa6";
import { useModal } from "../../../feedback/context/ModalContext";
import { useToast } from "../../../feedback/context/ToastContext";
import api from "../../../services/api";
import "./Settings.css";

export default function Settings() {
  const navigate = useNavigate();
  const modal = useModal();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    document.title = "Configurações — CenaViva";
  }, []);

  const getStoredUserId = () => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null")?.id ?? null;
    } catch {
      return null;
    }
  };

  const handleDeleteAccount = async () => {
    const userId = getStoredUserId();
    if (!userId || deletingAccount) return;

    const confirmed = await modal.confirm({
      type: "warning",
      title: "Excluir minha conta definitivamente?",
      message:
        "Todos os seus dados pessoais, portfólio, estabelecimentos, eventos e avaliações serão removidos permanentemente (LGPD Art. 18, VI). Essa ação não pode ser desfeita.",
      confirmLabel: "Sim, excluir minha conta",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    setDeletingAccount(true);
    try {
      await api.delete(`/users/${userId}`);
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.dispatchEvent(new Event("auth-changed"));
      toast.success({ title: "Conta excluída com sucesso." });
      navigate("/", { replace: true });
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Não foi possível excluir sua conta agora.",
      });
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleExportData = async () => {
    try {
      setExporting(true);
      const { data } = await api.get("/me/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `cenaviva-meus-dados-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success({ title: "Seus dados foram exportados em JSON." });
    } catch (err) {
      toast.error({
        title: err.response?.data?.message || "Não foi possível exportar seus dados.",
      });
    } finally {
      setExporting(false);
    }
  };

  const handleLogoutAll = async () => {
    const confirmed = await modal.confirm({
      type: "warning",
      title: "Sair de todos os dispositivos",
      message:
        "Todas as suas sessões ativas em outros navegadores ou celulares serão encerradas imediatamente.",
      confirmLabel: "Sim, desconectar todos",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    try {
      setLoggingOutAll(true);
      await api.post("/logout-all");
    } catch {
      // Mesmo se o token já tiver expirado, limpa a sessão local
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setLoggingOutAll(false);
      toast.success({ title: "Sessões encerradas em todos os dispositivos." });
      navigate("/login");
    }
  };

  return (
    <div className="prf-page">
      <div className="settings-hero">
        <div className="settings-container">
          <h1>Configurações da Conta</h1>
          <p>Gerencie seu perfil, privacidade LGPD e segurança das sessões no CenaViva.</p>
        </div>
      </div>

      <div className="prf-content">
        <div className="settings-container settings-grid">
          <article className="settings-card">
            <span className="settings-card__icon" aria-hidden="true">
              <FaUser />
            </span>
            <h2>Perfil e Dados Pessoais</h2>
            <p>Atualize nome, foto de perfil, endereço e informações da sua conta.</p>
            <div className="settings-card__actions">
              <Link to="/profile/edit" className="btn btn-primary">
                <FaPen aria-hidden="true" /> Editar perfil
              </Link>
              <Link to="/profile" className="btn btn-outline-orange">
                Ver meu perfil
              </Link>
            </div>
          </article>

          <article className="settings-card">
            <span className="settings-card__icon" aria-hidden="true">
              <FaShieldHalved />
            </span>
            <h2>Privacidade &amp; LGPD</h2>
            <p>Consulte os termos, política de privacidade ou baixe uma cópia dos seus dados.</p>
            <div className="settings-card__actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleExportData}
                disabled={exporting}
              >
                <FaDownload aria-hidden="true" />
                {exporting ? "Exportando..." : "Exportar dados (JSON)"}
              </button>
              <Link to="/privacy" className="btn btn-outline-orange">
                <FaFileContract aria-hidden="true" /> Privacidade
              </Link>
            </div>
          </article>

          <article className="settings-card settings-card--full">
            <span className="settings-card__icon is-danger" aria-hidden="true">
              <FaRightFromBracket />
            </span>
            <h2>Segurança das Sessões</h2>
            <p>
              Encerre sua conta em todos os aparelhos conectados caso suspeite de algum acesso não
              autorizado.
            </p>
            <div className="settings-card__actions">
              <button
                type="button"
                className="btn-app btn-app--tertiary"
                onClick={handleLogoutAll}
                disabled={loggingOutAll}
              >
                <FaRightFromBracket aria-hidden="true" />
                {loggingOutAll ? "Encerrando..." : "Sair de todos os dispositivos"}
              </button>
              <Link to="/terms-of-use" className="btn-app btn-app--secondary">
                Ler Termos de Uso
              </Link>
              <button
                type="button"
                className="btn-app btn-app--tertiary"
                style={{ color: "#dc2626", borderColor: "#fca5a5" }}
                onClick={handleDeleteAccount}
                disabled={deletingAccount}
              >
                <FaTrash aria-hidden="true" />
                {deletingAccount ? "Excluindo conta..." : "Excluir minha conta"}
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
