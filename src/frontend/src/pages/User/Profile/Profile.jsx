import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../../services/api";
import "./Profile.css";

/* ==========================================================================
   PÁGINA DE PERFIL DO USUÁRIO

   O que aparece depende do tipo da conta:
   - Todos:                dados pessoais, senha, dados da conta e foto
   - Dono de estabelecimento: + contato/CNPJ e estabelecimentos cadastrados
   - Artista:              + contato/CNPJ, endereço, categorias,
                             portfólio e documentos

   Como este arquivo está organizado:
   1. Configurações       -> rotas do app e endereços da API
   2. Ícones              -> desenhos usados na página
   3. Tipos de usuário    -> nome de cada tipo de conta
   4. Funções auxiliares  -> arrumam e formatam os dados que vêm da API
   5. Componentes pequenos-> foto, campos, CPF, estabelecimentos, mensagens
   6. Página              -> busca os dados e monta a tela
   ========================================================================== */


/* ==========================================================================
   1. CONFIGURAÇÕES
   Se algum caminho for diferente no seu projeto, ajuste aqui.
   ========================================================================== */

// Rotas das telas do app (as do seu App.jsx).
const EDIT_PROFILE_PATH = "/profile/edit";
const FORGOT_PASSWORD_PATH = "/forgot-password";
// Página do portfólio do artista (rota /portfolios/:id).
function getPortfolioPath(userId) {
  return `/portfolios/${userId}`;
}
const ESTABLISHMENTS_PATH = "/venues"; // lista de estabelecimentos
const LOGIN_PATH = "/login";

// Página de detalhes de um estabelecimento (rota /venues/:id).
function getEstablishmentPagePath(id) {
  return `/venues/${id}`;
}

// Endereços da API (as rotas do Laravel).
function getProfileUrl(userId) {
  return `/users/${userId}`;
}

// Mesma chamada usada na página de listagem. Se você mudar lá, mude aqui também.
function getUserEstablishmentsUrl(userId) {
  return `/my-establishments/${userId}`;
}

// Pega o id do usuário logado, guardado no navegador no momento do login.
function getStoredUserId() {
  try {
    return JSON.parse(localStorage.getItem("user"))?.id ?? null;
  } catch {
    return null;
  }
}


/* ==========================================================================
   2. ÍCONES
   Para adicionar um novo: copie o desenho de https://feathericons.com
   e coloque aqui com um nome.
   ========================================================================== */

const ICONS = {
  edit: <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />,
  eye: (
    <>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  "eye-off": (
    <>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </>
  ),
  file: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </>
  ),
  "chevron-right": <polyline points="9 18 15 12 9 6" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </>
  ),
};

// Uso: <Icon name="edit" size={16} />
function Icon({ name, size = 18 }) {
  return (
    <svg
      className="prf-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}


/* ==========================================================================
   3. TIPOS DE USUÁRIO
   ========================================================================== */

// Nome exibido para cada tipo de conta. Para mudar um texto, edite aqui.
const USER_TYPES = {
  owner: "Proprietário de estabelecimento",
  artist: "Artista",
  admin: "Administrador",
  user: "Usuário",
  other: "Não informado",
};

// Traduz o valor que vem da API para uma das chaves acima.
// Se o seu backend usar outro valor, acrescente uma linha aqui.
const TYPE_BY_VALUE = {
  owner: "owner",
  dono: "owner",
  proprietario: "owner",
  proprietário: "owner",
  establishment: "owner",
  establishment_owner: "owner",
  estabelecimento: "owner",

  artist: "artist",
  artista: "artist",

  admin: "admin",
  administrator: "admin",
  administrador: "admin",

  user: "user",
  usuario: "user",
  usuário: "user",
  visitor: "user",
  visitante: "user",
};

function getUserTypeKey(type) {
  const value = String(type ?? "")
    .toLowerCase()
    .trim()
    .replaceAll(" ", "_");

  return TYPE_BY_VALUE[value] ?? "other";
}


/* ==========================================================================
   4. FUNÇÕES AUXILIARES
   Ficam todas juntas aqui: se o formato do JSON da API for diferente do
   esperado, é neste bloco que você ajusta (principalmente em formatProfile).
   ========================================================================== */

// Devolve o primeiro campo preenchido de uma lista de nomes possíveis.
// Ex.: pick(raw, ["name", "full_name"]) tenta "name" e depois "full_name".
function pick(object, keys) {
  for (const key of keys) {
    const value = object[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
}

// Deixa só os números: "123.456.789-00" -> "12345678900"
function onlyDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
}

// CPF completo: 12345678900 -> 123.456.789-00
function formatCpf(digits) {
  if (digits.length !== 11) return digits;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

// CPF escondido: 12345678900 -> ***.456.789-**
function maskCpf(digits) {
  if (digits.length !== 11) return "•".repeat(digits.length);
  return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
}

// CNPJ: 12345678000199 -> 12.345.678/0001-99
function formatCnpj(digits) {
  if (digits.length !== 14) return digits;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

// Telefone: 14999998888 -> (14) 99999-8888
function formatPhone(value) {
  let digits = onlyDigits(value);
  if (!digits) return "";

  // Tira o código do país (55), se vier junto.
  if (digits.startsWith("55") && digits.length > 11) digits = digits.slice(2);

  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return String(value);
}

// Número com código do país, usado nos links do WhatsApp e de ligação.
function getPhoneWithCountry(value) {
  const digits = onlyDigits(value);
  if (!digits) return "";
  return digits.startsWith("55") && digits.length > 11 ? digits : `55${digits}`;
}

// Site: devolve { url, text } ou null. Ex.: "meusite.com/" -> texto "meusite.com".
function getWebsite(value) {
  let url = String(value ?? "").trim();
  if (!url) return null;

  // Segurança: ignora endereços que não sejam http/https (ex.: "javascript:...").
  if (url.includes(":") && !url.startsWith("http")) return null;

  if (!url.startsWith("http")) url = `https://${url}`;

  let text = url.replace("https://", "").replace("http://", "");
  if (text.endsWith("/")) text = text.slice(0, -1);

  return { url, text };
}

// Data com hora vinda do banco: "2026-09-10T12:00:00Z" -> "10 de setembro de 2026"
function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}

// Data de nascimento: usamos só "AAAA-MM-DD" para o fuso horário não mudar o dia
// (sem isso, "1990-05-20" poderia aparecer como 19 de maio no Brasil).
function formatBirthDate(value) {
  if (!value) return "";

  const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);

  // Se o formato for outro (ex.: já veio "20/05/1990"), mostra como veio.
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}

// Origem da API (ex.: http://localhost:8000), usada para completar o
// endereço da foto quando a API devolve só o caminho.
function getApiOrigin() {
  try {
    return new URL(api.defaults.baseURL).origin;
  } catch {
    return "";
  }
}

const API_ORIGIN = getApiOrigin();

// Endereço completo da foto de perfil.
function getPhotoUrl(image) {
  const path = typeof image === "string" ? image : (image?.url ?? image?.path ?? image?.image_url);
  if (!path) return "";

  // Já é um endereço completo: usa como está.
  if (/^(https?:|data:|blob:)/i.test(path)) return path;

  const cleanPath = String(path).replace(/^\/+/, "");
  const storagePath = cleanPath.startsWith("storage/") ? cleanPath : `storage/${cleanPath}`;
  return `${API_ORIGIN}/${storagePath}`;
}

// Categorias podem vir como texto ("Música") ou objeto ({ name: "Música" }).
function getNames(list) {
  if (!Array.isArray(list)) return [];

  const names = [];
  for (const item of list) {
    const name = typeof item === "string" ? item : (item?.name ?? item?.title ?? item?.label);
    if (name) names.push(name);
  }
  return names;
}

// Endereço: devolve as linhas para exibir e "Cidade - UF" (usado na lista de estabelecimentos).
function formatAddress(rawAddress) {
  // A API pode mandar um objeto ou uma lista com um objeto.
  const address = Array.isArray(rawAddress) ? rawAddress[0] : rawAddress;

  if (!address) return { lines: [], cityAndState: "" };
  if (typeof address === "string") return { lines: [address], cityAndState: "" };

  const number = address.number ?? address.pivot?.number;
  const rawComplement = String(address.complement ?? address.pivot?.complement ?? "").trim();
  const isCepRange = /^(de\s+\d+|at[eé]\s+\d+|lado\s+(par|[ií]mpar)|-\s*at[eé]|-\s*de\s+\d+)/i.test(rawComplement);
  const complement = isCepRange ? "" : rawComplement;
  const street = [address.street, number, complement].filter(Boolean).join(", ");
  const cityAndState = [address.city, address.state].filter(Boolean).join(" - ");
  const rawPostal = address.postal_code ?? address.zip_code;
  let zipCode = "";
  if (rawPostal !== undefined && rawPostal !== null && String(rawPostal).trim() !== "") {
    const digits = String(rawPostal).replace(/\D/g, "");
    const padded = digits.length > 0 && digits.length <= 8 ? digits.padStart(8, "0") : digits;
    zipCode = padded.length === 8 ? `CEP ${padded.slice(0, 5)}-${padded.slice(5)}` : `CEP ${rawPostal}`;
  }

  const lines = [street, address.neighborhood, cityAndState, zipCode].filter(Boolean);
  return { lines, cityAndState };
}

// Iniciais para o círculo quando não há foto: "Maria da Silva" -> "MS"
function getInitials(name) {
  const words = String(name ?? "").trim().split(" ").filter(Boolean);
  if (words.length === 0) return "?";

  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

// Recebe a resposta da API e devolve um objeto pronto para a tela.
// Devolve null se não houver usuário na resposta.
function formatProfile(responseData) {
  // A API pode devolver o objeto direto, dentro de { data: ... } ou em uma lista.
  let raw = responseData?.data ?? responseData;
  if (Array.isArray(raw)) raw = raw[0];
  if (!raw) return null;

  // Se o nome de algum campo no seu backend for diferente, acrescente-o na lista.
  const rawType = String(pick(raw, ["type", "user_type", "role"])).trim();
  const typeKey = getUserTypeKey(rawType);

  const whatsapp = pick(raw, ["whatsapp", "whatsapp_number"]);
  const businessPhone = pick(raw, ["business_phone", "commercial_phone", "phone"]);
  const address = formatAddress(raw.address);

  return {
    name: String(pick(raw, ["name", "full_name"])).trim(),
    email: String(pick(raw, ["email"])).trim(),
    typeKey: typeKey,
    typeLabel: typeKey === "other" && rawType ? rawType : USER_TYPES[typeKey],
    cpf: onlyDigits(pick(raw, ["cpf"])),
    birthDateText: formatBirthDate(pick(raw, ["birth_date", "birthdate", "date_of_birth"])),
    createdAtText: formatDate(raw.created_at),
    createdAtRaw: raw.created_at ?? "",
    updatedAtText: formatDate(raw.updated_at),
    updatedAtRaw: raw.updated_at ?? "",
    photoUrl: getPhotoUrl(pick(raw, ["profile_image", "profile_photo", "avatar", "photo", "image"])),

    // Dados de dono de estabelecimento e de artista
    whatsappText: formatPhone(whatsapp),
    whatsappLink: whatsapp ? `https://wa.me/${getPhoneWithCountry(whatsapp)}` : "",
    phoneText: formatPhone(businessPhone),
    phoneLink: businessPhone ? `tel:+${getPhoneWithCountry(businessPhone)}` : "",
    website: getWebsite(pick(raw, ["website", "site"])),
    cnpj: formatCnpj(onlyDigits(pick(raw, ["cnpj"]))),

    // Dados de artista
    addressLines: address.lines,
    categories: getNames(raw.categories),
  };
}

// Descobre o tipo de erro pelo código de resposta da API.
function getErrorType(error) {
  const code = error?.response?.status;

  if (code === 404) return "notfound";
  if (code === 401) return "session";
  return "network";
}

// Mensagem exibida para cada tipo de erro.
const ERROR_MESSAGES = {
  notfound: {
    title: "Perfil não encontrado",
    text: "Não encontramos os dados da sua conta.",
  },
  session: {
    title: "Sua sessão expirou",
    text: "Entre novamente para ver o seu perfil.",
  },
  network: {
    title: "Não foi possível carregar o seu perfil",
    text: "Verifique sua conexão e tente novamente.",
  },
};


/* ==========================================================================
   5. COMPONENTES PEQUENOS
   ========================================================================== */

// Foto de perfil. Se não houver foto (ou ela não carregar), mostra as iniciais.
function Avatar({ photoUrl, name }) {
  const [failed, setFailed] = useState(false);

  if (photoUrl && !failed) {
    return (
      <img
        className="prf-avatar"
        src={photoUrl}
        alt={`Foto de perfil de ${name}`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div className="prf-avatar prf-avatar--initials" aria-hidden="true">
      {getInitials(name)}
    </div>
  );
}

// Um campo com rótulo em cima e valor embaixo.
// Se não houver valor (texto vazio), mostra o texto de "empty" em cinza.
function Field({ label, empty, children }) {
  return (
    <div className="prf-field">
      <dt>{label}</dt>
      <dd>{children || <span className="prf-muted">{empty}</span>}</dd>
    </div>
  );
}

// CPF escondido por padrão, com botão para mostrar (é um dado pessoal sensível).
function CpfValue({ cpf }) {
  const [visible, setVisible] = useState(false);

  return (
    <span className="prf-secret">
      {visible ? (
        <span>{formatCpf(cpf)}</span>
      ) : (
        <>
          <span aria-hidden="true">{maskCpf(cpf)}</span>
          <span className="prf-sr-only">CPF parcialmente oculto</span>
        </>
      )}

      <button
        type="button"
        className="prf-icon-button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? "Ocultar CPF" : "Mostrar CPF completo"}
      >
        <Icon name={visible ? "eye-off" : "eye"} size={16} />
      </button>
    </span>
  );
}

// Lista de estabelecimentos do dono. Busca os dados sozinha, então se der erro
// aqui o resto do perfil continua funcionando.
function OwnerEstablishments({ userId }) {
  const [establishments, setEstablishments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0); // aumenta a cada "Tentar novamente"
  const [showAllCategories, setShowAllCategories] = useState(false);

  useEffect(() => {
    // Se o usuário sair da página antes da resposta chegar, ignoramos a resposta.
    let ignore = false;

    async function loadEstablishments() {
      setLoading(true);
      setFailed(false);

      try {
        const response = await api.get(getUserEstablishmentsUrl(userId));
        if (ignore) return;

        // A API pode devolver a lista direto ou dentro de { data: [...] }.
        const list = Array.isArray(response.data) ? response.data : (response.data?.data ?? []);

        // Sem id não dá para montar o link da página de detalhes.
        setEstablishments(list.filter((item) => item && item.id != null));
      } catch (error) {
        if (ignore) return;
        console.error("Falha ao carregar os estabelecimentos:", error);
        setFailed(true);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadEstablishments();

    return () => {
      ignore = true;
    };
  }, [userId, attempt]);

  // Decide o que aparece dentro do painel.
  let body;

  if (loading) {
    body = (
      <p className="prf-muted" role="status">
        Carregando estabelecimentos…
      </p>
    );
  } else if (failed) {
    body = (
      <div className="prf-message prf-message--small" role="alert">
        <p>Não foi possível carregar seus estabelecimentos.</p>
        <button type="button" className="btn-app btn-app--secondary" onClick={() => setAttempt(attempt + 1)}>
          Tentar novamente
        </button>
      </div>
    );
  } else if (establishments.length === 0) {
    body = <p className="prf-muted">Você ainda não cadastrou nenhum estabelecimento.</p>;
  } else {
    body = (
      <ul className="prf-est-list">
        {establishments.map((item) => {
          const address = formatAddress(item.address);
          const place = address.cityAndState || address.lines[0] || "";

          return (
            <li key={item.id}>
              <Link to={getEstablishmentPagePath(item.id)} className="prf-est">
                <span>
                  <span className="prf-est__name">{item.name || "Estabelecimento sem nome"}</span>
                  {place && <span className="prf-est__place">{place}</span>}
                </span>
                <Icon name="chevron-right" />
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <section className="prf-panel" aria-labelledby="prf-establishments-title">
      <div className="prf-panel__head">
        <h2 id="prf-establishments-title">
          Estabelecimentos cadastrados
          {!loading && !failed && ` (${establishments.length})`}
        </h2>
        <Link to={ESTABLISHMENTS_PATH} className="prf-link">
          Ver todos
        </Link>
      </div>

      {body}
    </section>
  );
}

// Mensagem de erro da página inteira.
function ErrorMessage({ errorType, onRetry }) {
  const message = ERROR_MESSAGES[errorType];

  return (
    <div className="prf-message" role="alert">
      <div className="prf-message__icon">
        <Icon name="alert" size={28} />
      </div>
      <h2>{message.title}</h2>
      <p>{message.text}</p>

      {/* Botão diferente para cada erro: tentar de novo (conexão) ou entrar (sessão) */}
      {(errorType === "network" || errorType === "session") && (
        <div className="prf-message__actions">
          {errorType === "network" && (
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              Tentar novamente
            </button>
          )}
          {errorType === "session" && (
            <Link to={LOGIN_PATH} className="btn btn-primary">
              Fazer login
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

// Blocos cinza exibidos enquanto os dados carregam.
function LoadingSkeleton() {
  return (
    <div role="status">
      <span className="prf-sr-only">Carregando o seu perfil…</span>

      <div className="prf-layout" aria-hidden="true">
        <div className="prf-main">
          <div className="prf-skeleton prf-skeleton--panel" />
          <div className="prf-skeleton prf-skeleton--panel" />
        </div>
        <div className="prf-skeleton prf-skeleton--side" />
      </div>
    </div>
  );
}


/* ==========================================================================
   6. PÁGINA
   ========================================================================== */

function formatConsentDate(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function DeleteAccountPanel({ userId }) {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showConsents, setShowConsents] = useState(false);
  const [consents, setConsents] = useState([]);
  const [consentsLoading, setConsentsLoading] = useState(false);
  const [consentsLoaded, setConsentsLoaded] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [sessionMessage, setSessionMessage] = useState("");

  async function handleExportData() {
    if (exporting) return;
    setExporting(true);
    setDeleteError("");
    setSessionMessage("");

    try {
      const response = await api.get("/me/export", { responseType: "blob" });
      const blob = new Blob([response.data], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "cenaviva-meus-dados.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setSessionMessage("Download dos seus dados iniciado (cenaviva-meus-dados.json).");
    } catch (error) {
      console.error("Erro ao exportar dados:", error);
      setDeleteError(
        error?.response?.data?.message ||
          "Não foi possível exportar seus dados agora. Tente novamente."
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleToggleConsents() {
    const nextOpen = !showConsents;
    setShowConsents(nextOpen);
    if (!nextOpen || consentsLoaded) return;

    setConsentsLoading(true);
    setDeleteError("");
    try {
      const response = await api.get("/consents");
      const list = Array.isArray(response.data?.data) ? response.data.data : [];
      setConsents(list);
      setConsentsLoaded(true);
    } catch (error) {
      console.error("Erro ao carregar consentimentos:", error);
      setDeleteError("Não foi possível carregar o histórico de consentimentos agora.");
    } finally {
      setConsentsLoading(false);
    }
  }

  async function handleLogoutAllDevices() {
    if (loggingOutAll) return;
    setLoggingOutAll(true);
    setDeleteError("");
    setSessionMessage("");

    try {
      await api.post("/logout-all");
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/login");
    } catch (error) {
      console.error("Erro ao sair de todos os dispositivos:", error);
      setDeleteError(
        error?.response?.data?.message ||
          "Não foi possível encerrar as sessões agora. Tente novamente."
      );
      setLoggingOutAll(false);
    }
  }

  async function handleDeleteAccount() {
    if (!userId || deleting) return;
    setDeleting(true);
    setDeleteError("");

    try {
      await api.delete(`/users/${userId}`);
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/");
    } catch (error) {
      console.error("Erro ao excluir conta:", error);
      setDeleteError(
        error?.response?.data?.message ||
          "Não foi possível excluir sua conta agora. Tente novamente."
      );
      setDeleting(false);
    }
  }

  return (
    <section className="prf-panel prf-danger-panel" aria-labelledby="prf-privacy-title">
      <h2 id="prf-privacy-title">Privacidade e dados</h2>
      <p className="prf-muted prf-danger-text">
        Baixe seus dados, consulte seus consentimentos LGPD, encerre sessões ou exclua definitivamente sua conta.
      </p>
      <p className="prf-danger-links">
        <Link to="/privacy" className="prf-link">
          Política de Privacidade
        </Link>
        {" · "}
        <Link to="/terms-of-use" className="prf-link">
          Termos de Uso
        </Link>
      </p>

      {sessionMessage && <p className="prf-privacy-ok">{sessionMessage}</p>}
      {deleteError && !confirming && <p className="prf-delete-error prf-danger-text">{deleteError}</p>}

      <div className="prf-privacy-actions">
        <button
          type="button"
          className="btn-app btn-app--secondary prf-full-btn"
          onClick={handleExportData}
          disabled={exporting || deleting}
        >
          {exporting ? "Gerando arquivo..." : "Baixar meus dados (JSON)"}
        </button>

        <button
          type="button"
          className="btn-app btn-app--secondary prf-full-btn"
          onClick={handleToggleConsents}
          aria-expanded={showConsents}
        >
          {showConsents ? "Ocultar consentimentos" : "Histórico de consentimentos"}
        </button>

        {showConsents && (
          <div className="prf-consents-box">
            {consentsLoading ? (
              <p className="prf-muted prf-consents-empty">Carregando histórico…</p>
            ) : consents.length === 0 ? (
              <p className="prf-muted prf-consents-empty">Nenhum registro encontrado.</p>
            ) : (
              <ul className="prf-consents-list">
                {consents.map((item) => (
                  <li key={item.id} className="prf-consent-item">
                    <div className="prf-consent-item__top">
                      <strong>
                        {item.consent_type === "terms_and_privacy"
                          ? "Termos e Privacidade"
                          : item.consent_type}
                      </strong>
                      <span
                        className={`prf-consent-badge ${
                          item.accepted ? "is-accepted" : "is-revoked"
                        }`}
                      >
                        {item.accepted ? "Aceito" : "Revogado"}
                      </span>
                    </div>
                    <span className="prf-consent-meta">
                      Versão {item.version} · {formatConsentDate(item.accepted_at || item.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button
          type="button"
          className="btn-app btn-app--secondary prf-full-btn"
          onClick={handleLogoutAllDevices}
          disabled={loggingOutAll || deleting}
        >
          {loggingOutAll ? "Encerrando sessões..." : "Sair de todos os dispositivos"}
        </button>
      </div>

      {!confirming ? (
        <button
          type="button"
          className="prf-delete-btn"
          onClick={() => setConfirming(true)}
          disabled={loggingOutAll}
        >
          Excluir minha conta
        </button>
      ) : (
        <div className="prf-delete-confirm" role="alert">
          <p>
            <strong>Atenção:</strong> esta ação é permanente e apaga seus dados, avaliações,
            estabelecimentos e arquivos enviados (mantendo apenas prova anonimizada do consentimento).
          </p>
          {deleteError && <p className="prf-delete-error">{deleteError}</p>}
          <div className="prf-delete-actions">
            <button
              type="button"
              className="prf-delete-btn prf-delete-btn--solid"
              onClick={handleDeleteAccount}
              disabled={deleting}
            >
              {deleting ? "Excluindo..." : "Confirmar exclusão"}
            </button>
            <button
              type="button"
              className="btn-app btn-app--secondary"
              onClick={() => {
                setConfirming(false);
                setDeleteError("");
              }}
              disabled={deleting}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default function Profile() {
  const userId = getStoredUserId();

  const [profile, setProfile] = useState(null); // dados já arrumados
  const [loading, setLoading] = useState(true); // true enquanto busca na API

  useEffect(() => {
    document.title = "Meu perfil — CenaViva";
  }, []);
  const [requestError, setRequestError] = useState(""); // "" = sem erro
  const [attempt, setAttempt] = useState(0); // aumenta a cada "Tentar novamente"
  const [showAllCategories, setShowAllCategories] = useState(false);

  // Busca o perfil na API quando a página abre.
  useEffect(() => {
    // Sem usuário logado não há o que buscar (o erro de sessão é mostrado abaixo).
    if (!userId) return undefined;

    // Se o usuário sair da página antes da resposta chegar, ignoramos a resposta.
    let ignore = false;

    async function loadProfile() {
      setLoading(true);
      setRequestError("");

      try {
        const response = await api.get(getProfileUrl(userId));
        if (ignore) return;

        const data = formatProfile(response.data);
        if (data) {
          setProfile(data);
        } else {
          setRequestError("notfound");
        }
      } catch (error) {
        if (ignore) return;
        console.error("Falha ao carregar o perfil:", error);
        setRequestError(getErrorType(error));
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      ignore = true;
    };
  }, [userId, attempt]);

  // Sem usuário logado: erro de sessão, sem carregamento.
  const errorType = userId ? requestError : "session";
  const isLoading = userId ? loading : false;

  // Só mostramos nome, foto e botão quando o carregamento terminou sem erro.
  const loadedProfile = !isLoading && !errorType ? profile : null;

  // Decide o que aparece no corpo da página.
  let content = null;

  if (isLoading) {
    content = <LoadingSkeleton />;
  } else if (errorType) {
    content = <ErrorMessage errorType={errorType} onRetry={() => setAttempt(attempt + 1)} />;
  } else if (profile) {
    const isOwner = profile.typeKey === "owner";
    const isArtist = profile.typeKey === "artist";

    content = (
      <div className="prf-layout">
        {/* ---------- Coluna principal ---------- */}
        <div className="prf-main">
          {/* Dados pessoais (todos os usuários) */}
          <section className="prf-panel" aria-labelledby="prf-personal-title">
            <h2 id="prf-personal-title">Dados pessoais</h2>

            <dl className="prf-fields">
              <Field label="Nome completo" empty="Não informado">
                {profile.name}
              </Field>
              <Field label="E-mail" empty="Não informado">
                {profile.email}
              </Field>
              <Field label="CPF" empty="Não informado">
                {profile.cpf && <CpfValue cpf={profile.cpf} />}
              </Field>
              <Field label="Data de nascimento" empty="Não informada">
                {profile.birthDateText}
              </Field>
            </dl>
          </section>

          {/* Senha (todos os usuários). A senha nunca é exibida, só os pontinhos. */}
          <section className="prf-panel" aria-labelledby="prf-security-title">
            <h2 id="prf-security-title">Segurança</h2>

            <div className="prf-password">
              <dl>
                <Field label="Senha">
                  <span className="prf-password__dots" aria-hidden="true">
                    ••••••••
                  </span>
                  <span className="prf-sr-only">Senha oculta por segurança</span>
                </Field>
              </dl>

              <Link to={FORGOT_PASSWORD_PATH} className="prf-link">
                Esqueci minha senha
              </Link>
            </div>
          </section>

          {/* Contato e CNPJ (dono de estabelecimento e artista) */}
          {(isOwner || isArtist) && (
            <section className="prf-panel" aria-labelledby="prf-contact-title">
              <h2 id="prf-contact-title">Contato e dados profissionais</h2>

              <dl className="prf-fields">
                <Field label="WhatsApp" empty="Não informado">
                  {profile.whatsappText && (
                    <a
                      className="prf-link"
                      href={profile.whatsappLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${profile.whatsappText} (abre o WhatsApp em nova aba)`}
                    >
                      {profile.whatsappText}
                    </a>
                  )}
                </Field>

                <Field label="Telefone comercial" empty="Não informado">
                  {profile.phoneText && (
                    <a className="prf-link" href={profile.phoneLink}>
                      {profile.phoneText}
                    </a>
                  )}
                </Field>

                <Field label="Site" empty="Não informado">
                  {profile.website && (
                    <a
                      className="prf-link"
                      href={profile.website.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${profile.website.text} (abre em nova aba)`}
                    >
                      {profile.website.text}
                    </a>
                  )}
                </Field>

                <Field label={isArtist ? "CNPJ (se tiver)" : "CNPJ"} empty="Não informado">
                  {profile.cnpj}
                </Field>
              </dl>
            </section>
          )}

          {/* Dono de estabelecimento: lista dos estabelecimentos cadastrados */}
          {isOwner && <OwnerEstablishments userId={userId} />}

          {/* Artista: endereço, categorias, portfólio e documentos */}
          {isArtist && (
            <>
              <section className="prf-panel" aria-labelledby="prf-address-title">
                <h2 id="prf-address-title">Endereço cadastrado</h2>

                {profile.addressLines.length === 0 && <p className="prf-muted">Endereço não informado.</p>}
                {profile.addressLines.map((line, lineIndex) => (
                  <span key={lineIndex} className="prf-address-line">
                    {line}
                  </span>
                ))}
              </section>

              <section className="prf-panel" aria-labelledby="prf-categories-title">
                <h2 id="prf-categories-title">Categorias</h2>

                {profile.categories.length === 0 && <p className="prf-muted">Nenhuma categoria informada.</p>}
                <ul className="prf-tags">
                  {(showAllCategories
                    ? profile.categories
                    : profile.categories.slice(0, 5)
                  ).map((category) => (
                    <li key={category} className="prf-tag">
                      {category}
                    </li>
                  ))}
                  {profile.categories.length > 5 && (
                    <li>
                      <button
                        type="button"
                        className="prf-tag prf-tag--toggle"
                        aria-expanded={showAllCategories}
                        onClick={() => setShowAllCategories((prev) => !prev)}
                      >
                        {showAllCategories
                          ? "Mostrar menos"
                          : `Mostrar mais (+${profile.categories.length - 5})`}
                      </button>
                    </li>
                  )}
                </ul>
              </section>

              <section className="prf-panel" aria-labelledby="prf-artist-title">
                <h2 id="prf-artist-title">Portfólio e documentos</h2>

                <div className="prf-action">
                  <div>
                    <h3>Portfólio</h3>
                    <p>Veja como o seu portfólio aparece para quem visita a plataforma.</p>
                  </div>
                  <Link to={getPortfolioPath(userId)} className="btn-app btn-app--secondary">
                    <Icon name="grid" size={16} />
                    Ver meu portfólio
                  </Link>
                </div>

                <div className="prf-action">
                  <div>
                    <h3>Documentos anexados</h3>
                    <p>Documentos enviados para a análise do seu cadastro.</p>
                  </div>
                  <Link to={`${getPortfolioPath(userId)}#pft-documents-title`} className="btn-app btn-app--secondary">
                    <Icon name="file" size={16} />
                    Ver documentos
                  </Link>
                </div>
              </section>
            </>
          )}
        </div>

        {/* ---------- Coluna lateral: dados da conta ---------- */}
        <aside>
          <section className="prf-panel" aria-labelledby="prf-account-title">
            <h2 id="prf-account-title">Sobre a conta</h2>

            <dl className="prf-fields prf-fields--single">
              <Field label="Tipo de conta" empty="Não informado">
                {profile.typeLabel}
              </Field>
              <Field label="Conta criada em" empty="Não informada">
                {profile.createdAtText && <time dateTime={profile.createdAtRaw}>{profile.createdAtText}</time>}
              </Field>
              <Field label="Última atualização" empty="Não informada">
                {profile.updatedAtText && <time dateTime={profile.updatedAtRaw}>{profile.updatedAtText}</time>}
              </Field>
            </dl>
          </section>

          <DeleteAccountPanel userId={userId} />
        </aside>
      </div>
    );
  }

  return (
    <div className="prf-page">
      {/* Faixa preta com foto, nome, tipo da conta e botão de editar */}
      <header className="prf-hero">
        <div className="prf-container prf-hero__inner">
          {loadedProfile && <Avatar key={loadedProfile.photoUrl} photoUrl={loadedProfile.photoUrl} name={loadedProfile.name} />}

          <div className="prf-hero__info">
            <h1>{loadedProfile ? loadedProfile.name || "Nome não informado" : "Meu perfil"}</h1>
            {loadedProfile && <span className="prf-type">{loadedProfile.typeLabel}</span>}
          </div>

          {loadedProfile && (
            <Link to={EDIT_PROFILE_PATH} className="btn btn-primary prf-edit-button">
              <Icon name="edit" size={16} />
              Editar perfil
            </Link>
          )}
        </div>
      </header>

      {/* Corpo da página */}
      <div className="prf-content" aria-busy={isLoading}>
        <div className="prf-container">{content}</div>
      </div>
    </div>
  );
}
