import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowRight,
  FaCheck,
  FaHandshake,
  FaHeadset,
  FaMicrophoneLines,
  FaShieldHalved,
} from "react-icons/fa6";
import { useSiteSettings } from "../../context/SiteSettingsContext";
import "./AboutUs.css";

const VALUE_PILLARS = [
  {
    icon: FaMicrophoneLines,
    title: "Visibilidade Artística",
    description:
      "Portfólios completos com galeria, vídeos, currículo e agenda para dar destaque real aos talentos da cidade.",
  },
  {
    icon: FaHandshake,
    title: "Conexão Direta",
    description:
      "Aproximamos artistas, produtores, espaços culturais e o público em um só lugar, sem intermediários.",
  },
  {
    icon: FaShieldHalved,
    title: "Segurança e LGPD",
    description:
      "Dados protegidos com criptografia, transparência no uso das informações e controle total do titular.",
  },
];

const COMPETENCIES = [
  "Portfólios completos de artistas",
  "Mapa cultural interativo",
  "Agenda de eventos próximos e anteriores",
  "Avaliações e reputação da comunidade",
  "Gestão de espaços culturais",
  "Conformidade e privacidade (LGPD)",
];

const DEFAULT_TEAM_MEMBERS = [
  {
    id: "default-1",
    initials: "CC",
    name: "Equipe de Produto",
    role: "Concepção e Experiência",
    accent: "#1f2937",
  },
  {
    id: "default-2",
    initials: "DV",
    name: "Desenvolvimento",
    role: "Plataforma e Segurança",
    accent: "#2a211d",
  },
  {
    id: "default-3",
    initials: "CR",
    name: "Curadoria Cultural",
    role: "Artistas e Espaços",
    accent: "#1b2430",
  },
  {
    id: "default-4",
    initials: "SP",
    name: "Suporte e LGPD",
    role: "Atendimento e Privacidade",
    accent: "#27272a",
  },
];

const CARD_ACCENTS = ["#1f2937", "#2a211d", "#1b2430", "#27272a"];

function getInitials(name) {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AboutUs() {
  const { settings, teamMembers, resolveImage } = useSiteSettings();

  useEffect(() => {
    document.title = "Sobre nós — CenaViva";
  }, []);

  const titleWords = String(settings.about_title || "").trim().split(/\s+/);
  const titleHighlight = titleWords.slice(0, 2).join(" ");
  const titleRest = titleWords.slice(2).join(" ");

  const customParagraphs = String(settings.about_us || "")
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const image1 = resolveImage(settings.about_image_1) || "/assets/images/artistas.png";
  const image2 = resolveImage(settings.about_image_2) || "/assets/images/estabelecimento.png";
  const image3 = resolveImage(settings.about_image_3) || "/assets/images/hero.png";

  const displayedTeam =
    teamMembers.length > 0
      ? teamMembers.map((member, index) => ({
          id: member.id,
          name: member.name,
          role: member.role,
          image: resolveImage(member.image),
          initials: getInitials(member.name),
          accent: CARD_ACCENTS[index % CARD_ACCENTS.length],
        }))
      : DEFAULT_TEAM_MEMBERS;

  return (
    <div className="about-page">
      {/* 1. Banner superior */}
      <header className="about-hero">
        <div className="about-hero__overlay" aria-hidden="true" />
        <div className="about-container about-hero__content">
          <h1>Sobre Nós</h1>
          <nav className="about-breadcrumb" aria-label="Caminho de navegação">
            <Link to="/">Início</Link>
            <span aria-hidden="true">→</span>
            <span>Sobre Nós</span>
          </nav>
        </div>
      </header>

      {/* 2. Seção principal (texto + colagem de imagens) */}
      <section className="about-section about-section--white">
        <div className="about-container about-split">
          <div className="about-intro">
            <h2>
              <span className="about-highlight">{titleHighlight}</span>
              {titleRest ? (
                <>
                  <br />
                  {titleRest}
                </>
              ) : null}
            </h2>

            {customParagraphs.length > 0 ? (
              customParagraphs.map((paragraph, idx) => <p key={idx}>{paragraph}</p>)
            ) : (
              <>
                <p>
                  O <strong>CenaViva</strong> nasceu com o propósito de valorizar a cena
                  cultural local, reunindo artistas, coletivos, espaços culturais e o público em uma
                  única plataforma acessível e intuitiva.
                </p>
                <p>
                  Acreditamos que a cultura transforma comunidades. Por isso, facilitamos a
                  descoberta de eventos próximos a você, damos visibilidade aos criadores e tornamos
                  a conexão entre contratantes e espaços mais simples e transparente.
                </p>
              </>
            )}

            <div className="about-intro__actions">
              <Link to="/" className="btn btn-primary about-cta">
                Explorar catálogo
                <FaArrowRight aria-hidden="true" />
              </Link>
              <Link to="/contact" className="about-phone-link">
                <span className="about-phone-link__icon" aria-hidden="true">
                  <FaHeadset />
                </span>
                <span>
                  <small>Precisa de ajuda?</small>
                  <strong>Fale com nossa equipe</strong>
                </span>
              </Link>
            </div>
          </div>

          <div className="about-collage" aria-hidden="true">
            <div className="about-collage__dots" />
            <div className="about-collage__main">
              <img src={image1} alt="" loading="lazy" />
            </div>
            <div className="about-collage__secondary">
              <img src={image2} alt="" loading="lazy" />
            </div>
            <div className="about-stat-badge">
              <strong>100%</strong>
              <span>Foco na Cultura Local</span>
            </div>
          </div>
        </div>

        {/* 3. Pilares de valor */}
        <div className="about-container about-pillars">
          {VALUE_PILLARS.map((pillar) => {
            const PillarIcon = pillar.icon;
            return (
              <article key={pillar.title} className="about-pillar">
                <span className="about-pillar__icon" aria-hidden="true">
                  <PillarIcon />
                </span>
                <h3>{pillar.title}</h3>
                <p>{pillar.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. Seção de diferenciais */}
      <section className="about-section about-section--light">
        <div className="about-container about-competence">
          <div className="about-competence__media">
            <img src={image3} alt="Evento cultural e palco iluminado" loading="lazy" />
          </div>

          <div className="about-competence__body">
            <h2>
              Nossa estrutura para o <span className="about-highlight">circuito cultural</span>
            </h2>
            <p>
              Da divulgação de shows independentes à gestão completa de espaços culturais, reunimos
              as ferramentas essenciais para impulsionar a economia criativa com praticidade e
              segurança.
            </p>

            <ul className="about-check-grid">
              {COMPETENCIES.map((item) => (
                <li key={item}>
                  <span className="about-check-icon" aria-hidden="true">
                    <FaCheck />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <Link to="/register" className="btn btn-primary about-cta">
              Participar da plataforma
              <FaArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Equipe */}
      <section className="about-section about-section--white">
        <div className="about-container">
          <div className="about-team-header">
            <h2>
              Nossa <span className="about-highlight">equipe dedicada</span>
            </h2>
            <p>
              Pessoas comprometidas em construir uma plataforma acolhedora, segura e feita para a
              cultura local acontecer.
            </p>
          </div>

          <div className="about-team-grid">
            {displayedTeam.map((member) => (
              <article key={member.id} className="about-team-card">
                <div
                  className="about-team-card__visual"
                  style={
                    member.image
                      ? undefined
                      : {
                          background: `radial-gradient(circle at 30% 25%, rgba(255, 107, 53, 0.28), transparent 60%), linear-gradient(160deg, ${member.accent} 0%, #121212 100%)`,
                        }
                  }
                >
                  {member.image ? (
                    <img
                      src={member.image}
                      alt={member.name}
                      className="about-team-card__photo"
                      loading="lazy"
                    />
                  ) : (
                    <span aria-hidden="true">{member.initials}</span>
                  )}
                </div>
                <div className="about-team-card__info">
                  <small>{member.role}</small>
                  <h3>{member.name}</h3>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
