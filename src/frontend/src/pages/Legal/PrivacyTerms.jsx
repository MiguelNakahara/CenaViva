import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  FaShieldHalved,
  FaFileLines,
  FaDatabase,
  FaGear,
  FaCookieBite,
  FaGlobe,
  FaLock,
  FaUserCheck,
  FaTriangleExclamation,
  FaEnvelope,
} from "react-icons/fa6";
import "./PrivacyTerms.css";

const LAST_UPDATED = "24 de dezembro de 2026";

const SECTIONS = [
  {
    id: "introducao",
    navLabel: "Introdução",
    title: "Introdução",
    icon: FaFileLines,
    content: (
      <>
        <p>
          Bem-vindo ao <strong>CenaViva</strong> (Cultura Agudos). Estes Termos de Uso e
          Política de Privacidade explicam, de forma clara e transparente, como coletamos,
          utilizamos, armazenamos, compartilhamos e protegemos os dados pessoais de visitantes,
          clientes, artistas e proprietários de espaços culturais.
        </p>
        <p>
          Ao criar uma conta ou utilizar os recursos da plataforma, você declara estar ciente das
          condições aqui descritas e concorda com o tratamento de dados em conformidade com a{" "}
          <strong>Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018)</strong>.
        </p>
      </>
    ),
  },
  {
    id: "coleta",
    navLabel: "Coleta de Dados",
    title: "Coleta de Dados",
    icon: FaDatabase,
    content: (
      <>
        <p>Coletamos apenas os dados necessários para o funcionamento de cada perfil:</p>
        <ul>
          <li>
            <strong>Todos os usuários:</strong> nome completo, e-mail, senha (armazenada com hash
            criptográfico), data de nascimento (cadastro restrito a maiores de 18 anos), tipo de
            conta e registro de consentimento (data, versão aceita, IP e navegador).
          </li>
          <li>
            <strong>Identificação fiscal:</strong> CPF (coletado apenas para artistas e
            proprietários de espaços, criptografado em repouso — não utilizado para o perfil
            explorador/cliente) e, quando aplicável, CNPJ (criptografado em repouso) usado
            exclusivamente para verificar a veracidade da declaração de CNPJ ou MEI.
          </li>
          <li>
            <strong>Localização e endereço:</strong> CEP/endereço utilizados para filtrar eventos
            e espaços culturais próximos à sua região, evitando exibir atrações distantes da sua
            localidade.
          </li>
          <li>
            <strong>Artistas e espaços culturais:</strong> nome artístico ou do local, biografia/
            descrição, categorias, telefone comercial, WhatsApp, website, redes sociais, fotos,
            currículo (PDF), clippings e endereço com coordenadas para exibição no mapa.
          </li>
          <li>
            <strong>Avaliações e interações:</strong> nota (1 a 5 estrelas), comentário, fotos
            anexadas e vínculo com eventos/espaços/artistas avaliados.
          </li>
          <li>
            <strong>Login com Google:</strong> identificador da conta Google (criptografado em
            repouso), nome e e-mail verificado fornecidos via OAuth.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "uso",
    navLabel: "Uso dos Dados",
    title: "Uso dos Dados",
    icon: FaGear,
    content: (
      <>
        <p>Seus dados são utilizados exclusivamente para as seguintes finalidades:</p>
        <ul>
          <li>Criar, autenticar e manter a segurança da sua conta.</li>
          <li>
            Exibir eventos e espaços culturais próximos à região do usuário com base no endereço
            informado (evitando mostrar atrações de outras regiões/estados distantes).
          </li>
          <li>
            Exibir publicamente o portfólio de artistas, espaços culturais e eventos cadastrados no
            catálogo e no mapa cultural interativo.
          </li>
          <li>Viabilizar contato direto entre público, artistas e proprietários de espaços.</li>
          <li>Permitir avaliações, reputação e filtragem por relevância ou nota média.</li>
          <li>Prevenir fraudes, abusos e autoavaliações indevidas.</li>
          <li>Cumprir obrigações legais e manter trilha de auditoria do consentimento LGPD.</li>
        </ul>
      </>
    ),
  },
  {
    id: "dados-sensiveis",
    navLabel: "Dados Sensíveis",
    title: "Dados Sensíveis e Conteúdo do Usuário",
    icon: FaTriangleExclamation,
    content: (
      <>
        <p>
          O CenaViva <strong>não solicita nem possui campos específicos</strong> para dados
          pessoais sensíveis (como origem racial ou étnica, convicção religiosa, opinião política,
          dados de saúde, biometria ou orientação sexual).
        </p>
        <p>
          Recomendamos que você <strong>não insira dados sensíveis</strong> em campos de texto
          livre (como biografia, descrição de eventos, comentários de avaliações), em fotos enviadas
          ou em currículos anexados.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    navLabel: "Cookies e Sessão",
    title: "Cookies e Armazenamento Local",
    icon: FaCookieBite,
    content: (
      <>
        <p>
          Para manter você conectado com segurança, armazenamos localmente no navegador
          (<code>localStorage</code>) apenas:
        </p>
        <ul>
          <li>O token de autenticação temporário (com expiração automática).</li>
          <li>
            Dados mínimos de interface (<code>id</code>, <code>name</code>, <code>user_type</code>{" "}
            e caminho da foto de perfil). <strong>Não armazenamos</strong> CPF, e-mail, data de
            nascimento ou ID do Google no <code>localStorage</code>.
          </li>
        </ul>
        <p>
          Ao encerrar sua sessão ou excluir sua conta, os tokens e dados locais são removidos.
        </p>
      </>
    ),
  },
  {
    id: "terceiros",
    navLabel: "Serviços de Terceiros",
    title: "Serviços de Terceiros e Transferências",
    icon: FaGlobe,
    content: (
      <>
        <p>
          Algumas funcionalidades dependem de serviços externos e podem envolver{" "}
          <strong>transferência internacional de dados (Art. 33 da LGPD)</strong>:
        </p>
        <ul>
          <li>
            <strong>Google OAuth (EUA/Global):</strong> utilizado apenas quando você escolhe entrar
            com sua conta Google; recebe o token de autenticação e retorna nome, e-mail verificado
            e identificador único da conta.
          </li>
          <li>
            <strong>ViaCEP (Brasil):</strong> consulta de logradouro, bairro, cidade e estado a
            partir do CEP informado no cadastro (expõe o IP do navegador ao serviço).
          </li>
          <li>
            <strong>OpenStreetMap / Nominatim (Internacional):</strong> geocodificação aproximada
            do endereço para posicionamento do pino no mapa e carregamento dos mapas interativos
            (expõe IP e endereço consultado).
          </li>
          <li>
            <strong>Google News RSS (EUA/Global):</strong> obtenção de notícias culturais públicas
            exibidas na página inicial, realizada diretamente pelo nosso servidor (sem enviar o IP
            do usuário).
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "seguranca",
    navLabel: "Segurança",
    title: "Segurança e Criptografia",
    icon: FaLock,
    content: (
      <>
        <p>Adotamos medidas técnicas e administrativas para proteger seus dados:</p>
        <ul>
          <li>
            Senhas protegidas com hash criptográfico forte; tokens de API com prazo de expiração.
          </li>
          <li>
            <strong>CPF, CNPJ (incluindo MEI) e ID do Google criptografados em repouso</strong>,
            com verificação de unicidade/integridade via índice hash (blind index) — ocultos das
            rotas públicas de terceiros.
          </li>
          <li>
            <strong>Currículos e clippings</strong> armazenados em disco privado controlado e
            servidos pela API com proteção contra indexação (<code>noindex</code>) para que
            visitantes e contratantes possam conhecer o trabalho do artista com segurança.
          </li>
          <li>
            Controle rigoroso de autorização: apenas o titular autenticado pode visualizar seus
            dados privados, editar seu perfil ou excluir sua conta.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "direitos",
    navLabel: "Seus Direitos",
    title: "Direitos do Titular e Exclusão de Conta",
    icon: FaUserCheck,
    content: (
      <>
        <p>Nos termos do Art. 18 da LGPD, você pode exercer a qualquer momento:</p>
        <ul>
          <li>Confirmação da existência de tratamento e acesso aos seus dados na página de perfil.</li>
          <li>Correção de dados incompletos, inexatos ou desatualizados em <strong>Editar perfil</strong>.</li>
          <li>
            <strong>Exclusão definitiva e retenção mínima (Art. 16, I e Art. 18, VI):</strong>{" "}
            disponível diretamente no seu perfil, removendo dados pessoais, tokens, avaliações,
            estabelecimentos/eventos e arquivos enviados. Apenas a prova de consentimento
            (versão e data do aceite) é mantida de forma <strong>anonimizada</strong> (sem nome,
            e-mail, CPF ou IP), e tokens/sessões expirados são limpos diariamente por rotina
            agendada.
          </li>
          <li>
            <strong>Portabilidade e histórico de consentimentos:</strong> você pode baixar uma
            cópia dos seus dados em formato JSON e consultar seu histórico de aceites diretamente
            no painel de privacidade do seu perfil.
          </li>
          <li>Informações sobre compartilhamento de dados com terceiros e revogação de consentimento.</li>
        </ul>
      </>
    ),
  },
  {
    id: "contato",
    navLabel: "Contato (DPO)",
    title: "Contato e Encarregado de Dados (DPO)",
    icon: FaEnvelope,
    content: (
      <>
        <p>
          Se você tiver dúvidas sobre estes Termos de Uso, sobre o tratamento dos seus dados
          pessoais ou desejar solicitar algum direito previsto na LGPD, entre em contato com o
          nosso Encarregado de Proteção de Dados (DPO):
        </p>
        <p className="legal-contact-box">
          <strong>E-mail de privacidade:</strong> privacidade@cenaviva.com.br
          <br />
          <strong>Plataforma:</strong> CenaViva — Cultura Agudos
        </p>
        <p className="legal-note">
          Reservamo-nos o direito de atualizar este documento periodicamente. Sempre que houver
          alteração relevante, a data de última atualização no topo da página será modificada.
        </p>
      </>
    ),
  },
];

export default function PrivacyTerms({ mode = "privacy" }) {
  const location = useLocation();
  const [activeId, setActiveId] = useState(SECTIONS[0].id);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0 }
    );

    SECTIONS.forEach((section) => {
      const el = document.getElementById(section.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleNavClick = (event, id) => {
    event.preventDefault();
    setActiveId(id);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const heroTitle =
    mode === "terms" ? "Termos de Uso" : "Política de Privacidade";
  const heroSubtitle =
    mode === "terms"
      ? "Conheça as regras de uso, responsabilidades e condições para participar da plataforma CenaViva."
      : "Saiba como coletamos, utilizamos, armazenamos e protegemos seus dados pessoais em conformidade com a LGPD.";

  useEffect(() => {
    document.title = `${heroTitle} — CenaViva`;
  }, [heroTitle]);

  return (
    <div className="legal-page">
      <header className="legal-hero">
        <div className="legal-hero__inner">
          <div className="legal-hero__icon" aria-hidden="true">
            <FaShieldHalved />
          </div>
          <h1>{heroTitle}</h1>
          <p className="legal-hero__subtitle">{heroSubtitle}</p>
          <span className="legal-hero__updated">Última atualização: {LAST_UPDATED}</span>
        </div>
      </header>

      <div className="legal-body">
        <div className="legal-container">
          <aside className="legal-sidebar" aria-label="Navegação rápida">
            <div className="legal-sidebar__card">
              <h2>Navegação rápida</h2>
              <nav>
                <ul>
                  {SECTIONS.map((section) => {
                    const NavIcon = section.icon;
                    const isActive = activeId === section.id;
                    return (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          className={`legal-nav-link ${isActive ? "is-active" : ""}`}
                          onClick={(e) => handleNavClick(e, section.id)}
                          aria-current={isActive ? "location" : undefined}
                        >
                          <NavIcon aria-hidden="true" />
                          <span>{section.navLabel}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>
          </aside>

          <article className="legal-content-card">
            {SECTIONS.map((section, index) => {
              const SectionIcon = section.icon;
              return (
                <section
                  key={section.id}
                  id={section.id}
                  className={`legal-section ${index > 0 ? "legal-section--divider" : ""}`}
                  aria-labelledby={`${section.id}-heading`}
                >
                  <div className="legal-section__head">
                    <span className="legal-section__icon" aria-hidden="true">
                      <SectionIcon />
                    </span>
                    <h2 id={`${section.id}-heading`}>{section.title}</h2>
                  </div>
                  <div className="legal-section__body">{section.content}</div>
                </section>
              );
            })}
          </article>
        </div>
      </div>
    </div>
  );
}
