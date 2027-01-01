import { useEffect, useState } from "react";
import { FaArrowRight, FaClock, FaEnvelope, FaPhone } from "react-icons/fa6";
import api from "../../services/api";
import { useSiteSettings } from "../../context/SiteSettingsContext";
import "./Contact.css";

const HOURS = [
  { day: "Segunda – Sexta", value: "09:00 – 18:00" },
  { day: "Sábado", value: "Sob agendamento" },
  { day: "Domingo", value: "Fechado" },
  { day: "Tempo médio de resposta", value: "Até 1 dia útil" },
];

const SUBJECT_OPTIONS = [
  "Dúvida geral",
  "Suporte para artista",
  "Suporte para espaço cultural",
  "Parcerias e patrocínio",
  "Privacidade e LGPD",
];

const INITIAL_FORM = {
  name: "",
  email: "",
  company: "",
  subject: "",
  message: "",
};

export default function Contact() {
  const { settings } = useSiteSettings();
  const mainEmail = settings.contact_email;
  const mainPhone = settings.contact_phone;

  useEffect(() => {
    document.title = "Contato — CenaViva";
  }, []);

  const teamChannels = [
    {
      initials: "SG",
      name: "Suporte Geral",
      role: "Dúvidas sobre conta e plataforma",
      email: mainEmail,
    },
    {
      initials: "PC",
      name: "Parcerias Culturais",
      role: "Espaços, eventos e editais",
      email: "parcerias@cenaviva.com.br",
    },
    {
      initials: "DP",
      name: "Privacidade e LGPD",
      role: "Encarregado de Dados (DPO)",
      email: "privacidade@cenaviva.com.br",
    },
  ];

  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setError("");
    setSent(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError("Preencha nome, e-mail e mensagem para enviar.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError("Informe um endereço de e-mail válido.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSent(false);

    try {
      await api.post("/contact", {
        name: form.name.trim(),
        email: form.email.trim(),
        company: form.company.trim() || null,
        subject: form.subject || "Contato",
        message: form.message.trim(),
      });
      setSent(true);
      setForm(INITIAL_FORM);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 422) {
        const errors = err.response?.data?.errors;
        const firstMsg = errors ? Object.values(errors).flat()[0] : "";
        setError(firstMsg || "Revise os dados informados e tente novamente.");
      } else if (status === 429) {
        setError("Muitas tentativas em pouco tempo. Aguarde um minuto e tente novamente.");
      } else {
        setError(
          err?.response?.data?.message ||
            "Não foi possível enviar sua mensagem agora. Tente novamente mais tarde."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="contact-page">
      {/* 1. Hero escuro com foto e cards flutuantes */}
      <header className="contact-hero">
        <div className="contact-container contact-hero__grid">
          <div className="contact-hero__left">
            <span className="contact-eyebrow">
              <span className="contact-eyebrow__dot" aria-hidden="true" />
              CONTATO
            </span>

            <h1>
              Fale <em>conosco.</em>
            </h1>
            <p className="contact-hero__subtitle">
              Comece uma conversa. Sem burocracia — tire dúvidas, envie sugestões ou fale sobre
              parcerias culturais diretamente com a equipe.
            </p>

            <div className="contact-team">
              <h2>Canais da equipe</h2>
              <ul>
                {teamChannels.map((channel) => (
                  <li key={channel.name} className="contact-team-item">
                    <span className="contact-team-avatar" aria-hidden="true">
                      {channel.initials}
                    </span>
                    <div>
                      <strong>{channel.name}</strong>
                      <span>
                        {channel.role} ·{" "}
                        <a href={`mailto:${channel.email}`}>{channel.email}</a>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="contact-hero__media">
            <img
              src="/assets/images/mulher.png"
              alt="Atendimento e comunidade CenaViva"
              loading="eager"
            />
            <div className="contact-floating-cards">
              {mainPhone && (
                <div className="contact-float-card">
                  <span className="contact-float-card__icon" aria-hidden="true">
                    <FaPhone />
                  </span>
                  <div>
                    <small>TELEFONE</small>
                    <strong>{mainPhone}</strong>
                  </div>
                </div>
              )}

              <div className="contact-float-card">
                <span className="contact-float-card__icon" aria-hidden="true">
                  <FaEnvelope />
                </span>
                <div>
                  <small>E-MAIL</small>
                  <strong>{mainEmail}</strong>
                </div>
              </div>

              <div className="contact-float-card">
                <span className="contact-float-card__icon" aria-hidden="true">
                  <FaClock />
                </span>
                <div>
                  <small>ATENDIMENTO</small>
                  <strong>Agudos · Seg–Sex, 9h–18h</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="contact-hero__curve" aria-hidden="true" />
      </header>

      {/* 2. Seção branca com horários + formulário */}
      <section className="contact-body">
        <div className="contact-container contact-body__grid">
          <div className="contact-body__left">
            <span className="contact-eyebrow contact-eyebrow--light">
              <span className="contact-eyebrow__dot" aria-hidden="true" />
              PREFERE ESCREVER?
            </span>

            <h2>
              Envie uma <em>mensagem.</em>
            </h2>
            <p className="contact-body__lead">
              Poucas linhas já bastam. Retornamos com orientações ou para conversar sobre seu evento
              ou espaço cultural.
            </p>

            <dl className="contact-hours">
              {HOURS.map((row) => (
                <div key={row.day} className="contact-hours__row">
                  <dt>{row.day}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="contact-form-card">
            <form onSubmit={handleSubmit} noValidate>
              {error && (
                <p className="contact-feedback contact-feedback--error" role="alert">
                  {error}
                </p>
              )}
              {sent && (
                <p className="contact-feedback contact-feedback--success" role="status">
                  Mensagem enviada com sucesso! Retornaremos em breve pelo e-mail informado.
                </p>
              )}

              <div className="contact-field">
                <label htmlFor="contact-name">Nome</label>
                <input
                  id="contact-name"
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Seu nome completo"
                  required
                />
              </div>

              <div className="contact-field">
                <label htmlFor="contact-email">E-mail</label>
                <input
                  id="contact-email"
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="voce@email.com"
                  required
                />
              </div>

              <div className="contact-field">
                <label htmlFor="contact-company">Espaço ou coletivo (opcional)</label>
                <input
                  id="contact-company"
                  type="text"
                  name="company"
                  value={form.company}
                  onChange={handleChange}
                  placeholder="Nome do local, banda ou projeto"
                />
              </div>

              <div className="contact-field">
                <label htmlFor="contact-subject">Assunto</label>
                <select
                  id="contact-subject"
                  name="subject"
                  value={form.subject}
                  onChange={handleChange}
                >
                  <option value="">Selecione um assunto</option>
                  {SUBJECT_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div className="contact-field">
                <label htmlFor="contact-message">Mensagem</label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={4}
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Conte brevemente como podemos ajudar..."
                  required
                />
              </div>

              <button type="submit" className="contact-submit" disabled={submitting}>
                {submitting ? "Enviando..." : "Enviar mensagem"}
                <FaArrowRight aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
