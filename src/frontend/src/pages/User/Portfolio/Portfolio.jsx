import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../../services/api";
import { useModal } from "../../../feedback/context/ModalContext";
import { useToast } from "../../../feedback/context/ToastContext";
import ReviewForm from "../../../components/Review/ReviewForm";
import { toSafeUrl } from "../../../utils/safeUrl";
import "./Portfolio.css";

/* ==========================================================================
   PÁGINA DE PORTFÓLIO DO ARTISTA

   Rota da página: /portfolio/:id   (o :id é o id do artista)
   É a página que quem quer contratar o artista vê.

   Visual: fundo escuro, rótulos pequenos em caixa alta, título grande ao lado
   do texto, galeria em carrossel e cartões com texto sobre a imagem.

   Como este arquivo está organizado:
   1. Configurações       -> rota do login e endereço da API
   2. Ícones              -> desenhos usados na página
   3. Funções auxiliares  -> arrumam e formatam os dados que vêm da API
   4. Componentes pequenos-> louros, estrelas, foto, galeria, vídeos, avaliações...
   5. Página              -> busca os dados e monta a tela
   ========================================================================== */


/* ==========================================================================
   1. CONFIGURAÇÕES
   ========================================================================== */

const LOGIN_PATH = "/login";

// Endereço da API que devolve o portfólio de UM artista, pelo id dele.
function getPortfolioUrl(id) {
  return `/artist/${id}`;
}

const MAX_VIDEOS = 5; // quantidade máxima de vídeos do YouTube exibidos
const REVIEWS_PREVIEW = 4; // avaliações exibidas por bloco (e +4 ao clicar em "Exibir mais")


/* ==========================================================================
   2. ÍCONES
   Para adicionar um novo: copie o desenho de https://feathericons.com
   e coloque aqui com um nome.
   ========================================================================== */

const ICONS = {
  pin: (
    <>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  message: (
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  ),
  phone: (
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </>
  ),
  link: (
    <>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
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
  music: (
    <>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </>
  ),
  play: <polygon points="5 3 19 12 5 21 5 3" />,
  check: (
    <>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </>
  ),
  close: (
    <>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </>
  ),
  expand: (
    <>
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <line x1="21" y1="3" x2="14" y2="10" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </>
  ),
  "arrow-up-right": (
    <>
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </>
  ),
  "chevron-left": <polyline points="15 18 9 12 15 6" />,
  "chevron-right": <polyline points="9 18 15 12 9 6" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </>
  ),
};

// Uso: <Icon name="pin" size={16} />
function Icon({ name, size = 18 }) {
  return (
    <svg
      className="pft-icon"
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
   3. FUNÇÕES AUXILIARES
   Ficam todas juntas aqui: se o formato do JSON da API for diferente do
   esperado, é neste bloco que você ajusta (principalmente em formatPortfolio).
   ========================================================================== */

// Devolve o primeiro campo preenchido de uma lista de nomes possíveis.
// Ex.: pick(raw, ["artistic_name", "stage_name"]) tenta um e depois o outro.
// Atenção: "false" e "0" contam como preenchidos (o artista respondeu "não").
function pick(object, keys) {
  for (const key of keys) {
    const value = object[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
}

// Deixa só os números: "(14) 99999-8888" -> "14999998888"
function onlyDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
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

// CNPJ: 12345678000199 -> 12.345.678/0001-99
// Aceita o formato alfanumérico. Se não tiver 14 caracteres válidos, devolve "" e o campo não aparece.
function formatCnpj(value) {
  const clean = String(value ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (clean.length !== 14) return "";
  return `${clean.slice(0, 2)}.${clean.slice(2, 5)}.${clean.slice(5, 8)}/${clean.slice(8, 12)}-${clean.slice(12)}`;
}

// Dinheiro: 1500 -> "R$ 1.500,00". Devolve "" se não houver valor.
function formatCurrency(value) {
  const number = Number(value);
  if (!value || Number.isNaN(number) || number <= 0) return "";
  return number.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Nota: 4.8 -> "4,8"
function formatRating(value) {
  return Number(value).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// "2026-09-10T12:00:00Z" -> "10 de setembro de 2026"
function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
}

// Converte "sim/não" que vem da API em verdadeiro/falso.
// Devolve null quando o artista não preencheu (e aí não mostramos nada).
function toBoolean(value) {
  if (value === true || value === 1 || value === "1" || value === "true") return true;
  if (value === false || value === 0 || value === "0" || value === "false") return false;
  return null;
}

// Origem da API (ex.: http://localhost:8000), usada para completar o
// endereço de fotos e documentos quando a API devolve só o caminho.
function getApiOrigin() {
  try {
    return new URL(api.defaults.baseURL).origin;
  } catch {
    return "";
  }
}

const API_ORIGIN = getApiOrigin();

// Endereço completo de um arquivo (foto ou documento).
// Aceita um texto ("fotos/1.jpg") ou um objeto ({ url: "..." } / { path: "..." }).
function getFileUrl(file) {
  const path = typeof file === "string" ? file : (file?.url ?? file?.path ?? file?.file_url);
  if (!path) return "";

  // Já é um endereço completo: usa como está.
  if (path.startsWith("http")) return path;

  // Arquivos salvos no disco "public" do Laravel ficam acessíveis em /storage/...
  const cleanPath = String(path).trim().replace(/^\/+/, "");
  if (!cleanPath) return "";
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

// Fotos da galeria: devolve uma lista de { url, caption }.
function getGallery(list) {
  if (!Array.isArray(list)) return [];

  const photos = [];
  for (const item of list) {
    const url = getFileUrl(item);
    if (!url || photos.some((photo) => photo.url === url)) continue;

    const caption = typeof item === "object" ? String(item.caption ?? item.title ?? item.description ?? "") : "";
    photos.push({ url, caption });
  }
  return photos;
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

// Monta o endereço de uma rede social quando o backend salva apenas o @usuario (pivot.access).
const SOCIAL_PLATFORM_URLS = {
  instagram: (handle) => `https://instagram.com/${handle.replace(/^@/, "")}`,
  facebook: (handle) => `https://facebook.com/${handle.replace(/^@/, "")}`,
  tiktok: (handle) => `https://tiktok.com/@${handle.replace(/^@/, "")}`,
  youtube: (handle) => `https://youtube.com/@${handle.replace(/^@/, "")}`,
  twitch: (handle) => `https://twitch.tv/${handle.replace(/^@/, "")}`,
  linkedin: (handle) => `https://linkedin.com/in/${handle.replace(/^@/, "")}`,
  twitter: (handle) => `https://x.com/${handle.replace(/^@/, "")}`,
  x: (handle) => `https://x.com/${handle.replace(/^@/, "")}`,
  whatsapp: (handle) => {
    const digits = getPhoneWithCountry(handle);
    return digits ? `https://wa.me/${digits}` : "";
  },
};

// Redes sociais: devolve uma lista de { label, display, url }.
function getSocialLinks(list) {
  if (!Array.isArray(list)) return [];

  const links = [];
  for (const item of list) {
    const rawAccess =
      typeof item === "string"
        ? item
        : (item?.pivot?.access ?? item?.access ?? item?.url ?? item?.link ?? "");
    const access = String(rawAccess).trim();
    if (!access) continue;

    // Segurança: ignora endereços que não sejam http/https (ex.: "javascript:...").
    if (access.includes(":") && !/^https?:\/\//i.test(access)) continue;

    const rawPlatform = typeof item === "object" ? String(item.platform ?? item.name ?? item.type ?? "").trim() : "";
    const platformKey = rawPlatform.toLowerCase();

    let url;
    let display;

    if (/^https?:\/\//i.test(access)) {
      url = access;
      display = access.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    } else if (access.includes("/") || (access.includes(".") && !access.startsWith("@"))) {
      url = `https://${access}`;
      display = access.replace(/\/$/, "");
    } else if (SOCIAL_PLATFORM_URLS[platformKey]) {
      url = SOCIAL_PLATFORM_URLS[platformKey](access);
      display = platformKey === "whatsapp" ? formatPhone(access) : `@${access.replace(/^@/, "")}`;
    } else {
      continue;
    }

    if (!url) continue;

    // Nome exibido: o que vier da API ou, se não vier, o site (ex.: "instagram.com").
    let label = rawPlatform;
    if (!label) label = url.replace(/^https?:\/\//i, "").split("/")[0];

    label = label.charAt(0).toUpperCase() + label.slice(1);
    links.push({ label, display: display || label, url });
  }
  return links;
}

// Descobre o código de um vídeo do YouTube a partir do link. Devolve "" se não for válido.
// Aceita: youtube.com/watch?v=CODIGO, youtu.be/CODIGO, youtube.com/shorts/CODIGO
function getYoutubeId(value) {
  try {
    const text = String(value ?? "").trim();
    const url = new URL(text.startsWith("http") ? text : `https://${text}`);
    const host = url.hostname.replace("www.", "");
    let id = "";

    if (host === "youtu.be") {
      id = url.pathname.split("/")[1] ?? "";
    } else if (host === "youtube.com" || host === "m.youtube.com") {
      const parts = url.pathname.split("/");
      if (url.pathname === "/watch") id = url.searchParams.get("v") ?? "";
      if (parts[1] === "shorts" || parts[1] === "embed") id = parts[2] ?? "";
    }

    // O código de um vídeo tem sempre 11 letras, números, "-" ou "_".
    return /^[\w-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}

// Vídeos: devolve até MAX_VIDEOS itens { id, url, title }, só com links válidos do YouTube.
function getVideos(list) {
  if (!Array.isArray(list)) return [];

  const videos = [];
  for (const item of list) {
    const link = typeof item === "string" ? item : (item?.url ?? item?.link ?? "");
    const id = getYoutubeId(link);
    if (!id || videos.some((video) => video.id === id)) continue;

    const title = typeof item === "object" ? String(item.title ?? item.name ?? "") : "";
    videos.push({ id, url: `https://www.youtube.com/watch?v=${id}`, title });

    if (videos.length === MAX_VIDEOS) break;
  }
  return videos;
}

// Spotify: devolve { url, label } ou null. Só aceita links do próprio Spotify.
function getSpotifyLink(value) {
  try {
    const text = String(value ?? "").trim();
    if (!text) return null;

    const url = new URL(text.startsWith("http") ? text : `https://${text}`);
    const isSpotify = url.hostname === "spotify.com" || url.hostname.endsWith(".spotify.com");
    if (!isSpotify) return null;

    let label = "Ouvir no Spotify";
    if (url.pathname.includes("/album/")) label = "Álbum no Spotify";
    if (url.pathname.includes("/playlist/")) label = "Playlist no Spotify";

    // Tira o que vem depois do "?" (códigos de rastreamento).
    return { url: `${url.origin}${url.pathname}`, label };
  } catch {
    return null;
  }
}

// Documento do artista (currículo ou clipping). Devolve { url, name } ou null.
// Procura primeiro em campos diretos (ex.: raw.curriculum) e, se não achar,
// na lista raw.documents, pelo campo "type".
function getDocument(raw, keys, types) {
  let doc = pick(raw, keys);

  if (!doc && Array.isArray(raw.documents)) {
    doc = raw.documents.find((item) => types.includes(String(item?.type ?? "").toLowerCase())) ?? "";
  }

  const url = getFileUrl(doc);
  if (!url) return null;

  const name = typeof doc === "object" ? String(doc.name ?? doc.original_name ?? doc.title ?? "") : "";
  const id = typeof doc === "object" ? (doc?.id ?? null) : null;
  return { id, url, name };
}

// Tipos de documento que contam como "clipping e imprensa".
const CLIPPING_TYPES = ["clipping", "press", "press_clipping", "imprensa", "clipping_imprensa"];

// Descobre se o arquivo é uma imagem (pelo tipo informado pela API ou pela extensão).
function isImageFile(url, item) {
  const mime = typeof item === "object" ? String(item?.mime_type ?? item?.mime ?? "") : "";
  if (mime) return mime.startsWith("image/");
  return /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(url);
}

// Nome do arquivo: usa o nome que vier da API ou o final do endereço ("materia.pdf").
function getFileName(url, item) {
  const name = typeof item === "object" ? String(item?.name ?? item?.original_name ?? item?.title ?? "").trim() : "";
  if (name) return name;

  try {
    return decodeURIComponent(url.split("?")[0].split("/").pop() ?? "");
  } catch {
    return "";
  }
}

// Clippings e imprensa: devolve uma lista de { url, name, isImage } (pode haver vários).
// Junta tudo o que a API enviar: campos diretos (raw.clipping...), raw.documents e imagens do tipo clipping.
function getClippings(raw, images) {
  const sources = [];

  for (const key of ["clippings", "clipping", "press_clipping", "press"]) {
    const value = raw[key];
    if (Array.isArray(value)) sources.push(...value);
    else if (value) sources.push(value);
  }

  if (Array.isArray(raw.documents)) {
    sources.push(...raw.documents.filter((item) => CLIPPING_TYPES.includes(String(item?.type ?? "").toLowerCase())));
  }

  sources.push(...images.filter((item) => String(item?.type ?? "").toLowerCase() === "clipping"));

  const clippings = [];
  for (const item of sources) {
    const url = getFileUrl(item);
    if (!url || clippings.some((clipping) => clipping.url === url)) continue; // ignora vazios e repetidos

    const id = typeof item === "object" ? (item?.id ?? null) : null;
    clippings.push({ id, url, name: getFileName(url, item), isImage: isImageFile(url, item) });
  }
  return clippings;
}

// Avaliações recebidas: devolve uma lista pronta para exibição (autor, foto, link, nota, texto, imagens e data).
function formatReviews(list) {
  if (!Array.isArray(list)) return [];

  const reviews = [];
  for (const item of list) {
    const rating = Number(item?.rating ?? item?.score ?? item?.stars);
    if (!item || Number.isNaN(rating)) continue; // ignora avaliação sem nota

    const reviewer = item.user && typeof item.user === "object" ? item.user : (item.author && typeof item.author === "object" ? item.author : {});
    const author = item.author_name ?? item.reviewer_name ?? reviewer.name ?? "";
    const authorId = reviewer.id ?? item.reviewer_id ?? null;
    const rawUserType = String(reviewer.user_type ?? "").toLowerCase().trim();

    const reviewerImages = Array.isArray(reviewer.images) ? reviewer.images : [];
    const artistImages = Array.isArray(reviewer.artist?.images) ? reviewer.artist.images : [];
    const avatarSource =
      reviewerImages.find((img) => String(img?.type ?? "").toLowerCase() === "avatar") ??
      artistImages.find((img) => String(img?.type ?? "").toLowerCase() === "avatar") ??
      reviewerImages[0] ??
      artistImages[0] ??
      reviewer.profile_image ??
      null;

    const authorProfilePath =
      authorId !== null && authorId !== undefined
        ? rawUserType === "artist"
          ? `/portfolios/${authorId}`
          : `/users/${authorId}/profile`
        : "";

    const images = (Array.isArray(item.images) ? item.images : [])
      .map((img) => getFileUrl(img))
      .filter(Boolean);

    reviews.push({
      id: item.id ?? reviews.length,
      authorId,
      author: String(author).trim() || "Anônimo",
      authorPhoto: avatarSource ? getFileUrl(avatarSource) : "",
      authorProfilePath,
      rating: Math.min(5, Math.max(0, rating)),
      comment: String(item.comment ?? item.text ?? item.review ?? "").trim(),
      images,
      dateText: formatDate(item.created_at),
      dateRaw: item.created_at ?? "",
    });
  }
  return reviews;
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
// Devolve null se não houver artista na resposta.
function formatPortfolio(responseData) {
  // A API pode devolver o objeto direto, dentro de { data: ... } ou em uma lista.
  let raw = responseData?.data ?? responseData;
  if (Array.isArray(raw)) raw = raw[0];
  if (!raw) return null;

  // Dados relacionados enviados pelo ArtistController::show (info, user, links, images, documents, social_medias)
  const info = raw.info && typeof raw.info === "object" ? raw.info : {};
  const user = raw.user && typeof raw.user === "object" ? raw.user : {};
  const artistLinks = Array.isArray(raw.links) ? raw.links : [];
  const artistImages = Array.isArray(raw.images) ? raw.images : [];
  const userImages = Array.isArray(user.images) ? user.images : [];

  // Endereço resumido: só cidade e estado (pode vir em raw.address ou raw.user.address).
  const rawAddressSource = raw.address ?? user.address;
  const rawAddress = Array.isArray(rawAddressSource) ? rawAddressSource[0] : rawAddressSource;
  const address = rawAddress && typeof rawAddress === "object" ? rawAddress : {};
  const stateValue = address.abbreviation_state ?? address.state ?? raw.state;
  const location = [address.city ?? raw.city, stateValue].filter(Boolean).join(" - ");

  // Avaliações: a nota média e o total podem vir prontos; se não, calculamos.
  const reviews = formatReviews(pick(raw, ["reviews", "ratings", "evaluations"]));
  const apiAverage = Number(pick(raw, ["average_rating", "rating_average", "rating"]));
  const calculatedAverage = reviews.length > 0 ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0;
  const ratingCount = Number(pick(raw, ["reviews_count", "ratings_count"])) || reviews.length;

  // Links polimórficos salvos pelo AuthController (type: "website" | "youtube" | "spotify").
  const websiteFromLinks = artistLinks.find((item) => String(item?.type ?? "").toLowerCase() === "website")?.url ?? "";
  const youtubeFromLinks = artistLinks.filter((item) => String(item?.type ?? "").toLowerCase() === "youtube");
  const spotifyFromLinks = artistLinks.find((item) => String(item?.type ?? "").toLowerCase() === "spotify")?.url ?? "";

  // Imagens: separa fotos da galeria, avatar e clipping (AuthController salva imagens de clipping em images).
  const gallerySource =
    artistImages.length > 0
      ? artistImages.filter((item) => {
          const type = String(item?.type ?? "").toLowerCase();
          return type !== "clipping" && type !== "avatar";
        })
      : pick(raw, ["gallery", "photos"]);

  const avatarSource =
    userImages.find((item) => String(item?.type ?? "").toLowerCase() === "avatar") ??
    artistImages.find((item) => String(item?.type ?? "").toLowerCase() === "avatar") ??
    pick(raw, ["profile_image", "profile_photo", "avatar", "photo"]);

  // Se o nome de algum campo no seu backend for diferente, acrescente-o na lista.
  const artisticName = String(pick(raw, ["artistic_name", "stage_name", "artist_name"])).trim();
  const fallbackName = String(pick(raw, ["name", "full_name"]) || user.name || "").trim();
  const whatsapp = pick(info, ["whatsapp", "whatsapp_number"]) || pick(raw, ["whatsapp", "whatsapp_number"]);
  const businessPhone =
    pick(info, ["comercial_phone", "commercial_phone", "business_phone", "phone"]) ||
    pick(raw, ["comercial_phone", "business_phone", "commercial_phone", "phone"]);
  const createdAt = raw.created_at ?? user.created_at ?? "";

  return {
    name: artisticName || fallbackName || "Artista",
    bio: String(pick(raw, ["description", "bio", "biography"]) || info.description || "").trim(),
    photoUrl: getFileUrl(avatarSource),
    categories: getNames(raw.categories),
    location,

    // Informações de contratação (cada uma só aparece se foi preenchida)
    availableForHire: toBoolean(pick(raw, ["available_hire", "available_for_hire", "is_available", "available"])),
    averageFee: formatCurrency(pick(raw, ["fee", "average_fee", "average_cache", "cache"])),
    issuesInvoice: toBoolean(pick(raw, ["issues_invoice", "issue_invoice", "emits_invoice", "invoice"])),
    isMei: toBoolean(pick(raw, ["has_mei", "is_mei", "mei"])),
    hasCnpj: toBoolean(pick(raw, ["has_cnpj"])),
    cnpj: formatCnpj(pick(info, ["cnpj"]) || pick(raw, ["cnpj"])),
    createdAtText: formatDate(createdAt),
    createdAtRaw: createdAt,

    // Contato, site e redes sociais
    whatsappText: formatPhone(whatsapp),
    whatsappLink: whatsapp ? `https://wa.me/${getPhoneWithCountry(whatsapp)}` : "",
    phoneText: formatPhone(businessPhone),
    phoneLink: businessPhone ? `tel:+${getPhoneWithCountry(businessPhone)}` : "",
    website: getWebsite(pick(info, ["website", "site"]) || websiteFromLinks || pick(raw, ["website", "site"])),
    socialLinks: getSocialLinks(raw.social_medias),

    // Galeria, música, vídeos e documentos
    gallery: getGallery(gallerySource),
    spotify: getSpotifyLink(pick(raw, ["spotify", "spotify_url", "playlist_url"]) || spotifyFromLinks),
    videos: getVideos(youtubeFromLinks.length > 0 ? youtubeFromLinks : pick(raw, ["youtube_videos", "videos"])),
    curriculum: getDocument(raw, ["curriculum", "resume", "cv"], ["curriculum", "resume", "cv", "curriculo", "currículo"]),
    clippings: getClippings(raw, artistImages),

    // Avaliações
    reviews,
    ratingCount,
    ratingAverage: apiAverage > 0 ? apiAverage : calculatedAverage,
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
    title: "Portfólio não encontrado",
    text: "Este artista não existe ou o portfólio não está disponível.",
  },
  session: {
    title: "Entre para ver este portfólio",
    text: "Faça login para continuar.",
  },
  network: {
    title: "Não foi possível carregar o portfólio",
    text: "Verifique sua conexão e tente novamente.",
  },
};


/* ==========================================================================
   4. COMPONENTES PEQUENOS
   ========================================================================== */

// Folhas de UM lado do louro: [posição x, posição y, giro, largura, altura].
// O outro lado é o mesmo desenho espelhado pelo CSS.
const LAUREL_LEAVES = [
  [12.8, 66.1, -255, 2.0, 5.2],
  [19.2, 61.2, -255, 2.0, 5.2],
  [8.1, 58.0, -243, 1.9, 4.9],
  [15.0, 54.7, -243, 1.9, 4.9],
  [5.1, 49.3, -232, 1.8, 4.7],
  [12.2, 47.5, -232, 1.8, 4.7],
  [3.8, 40.2, -222, 1.7, 4.5],
  [10.8, 39.7, -222, 1.7, 4.5],
  [4.2, 30.9, -212, 1.7, 4.3],
  [10.8, 31.6, -212, 1.7, 4.3],
  [6.0, 21.8, -203, 1.6, 4.0],
  [12.1, 23.4, -203, 1.6, 4.0],
  [9.3, 13.1, -194, 1.5, 3.8],
  [14.7, 15.5, -194, 1.5, 3.8],
];

// Ramo de louro (só enfeite, por isso fica escondido dos leitores de tela).
function Laurel({ flipped }) {
  return (
    <svg
      className={flipped ? "pft-laurel pft-laurel--flipped" : "pft-laurel"}
      viewBox="0 0 28 74"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M22 70 C3 54 3 24 18 4" fill="none" stroke="currentColor" strokeWidth="1.4" />
      {LAUREL_LEAVES.map(([cx, cy, rotation, rx, ry]) => (
        <ellipse key={`${cx}-${cy}`} cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${rotation} ${cx} ${cy})`} />
      ))}
    </svg>
  );
}

// Emblema com louros dos dois lados (como os prêmios de um cartaz de filme).
// label = texto pequeno em cima, title = texto principal. O resto vai embaixo.
function Badge({ label, title, children }) {
  return (
    <li className="pft-badge">
      <Laurel />
      <span className="pft-badge__text">
        <span className="pft-badge__label">{label}</span>
        <span className="pft-badge__title">{title}</span>
        {children}
      </span>
      <Laurel flipped />
    </li>
  );
}

// Estrelas de 0 a 5. A parte laranja é cortada na proporção da nota (ex.: 4,5 = 90%).
function Stars({ value }) {
  const percent = (Math.min(5, Math.max(0, value)) / 5) * 100;

  return (
    <span className="pft-stars" role="img" aria-label={`Nota ${formatRating(value)} de 5`}>
      <span className="pft-stars__empty" aria-hidden="true">
        ★★★★★
      </span>
      <span className="pft-stars__full" style={{ width: `${percent}%` }} aria-hidden="true">
        ★★★★★
      </span>
    </span>
  );
}

// Foto do artista. Se não houver foto (ou ela não carregar), mostra as iniciais.
function Avatar({ photoUrl, name }) {
  const [failed, setFailed] = useState(false);

  if (photoUrl && !failed) {
    return <img className="pft-avatar" src={photoUrl} alt={`Foto de ${name}`} onError={() => setFailed(true)} />;
  }

  return (
    <div className="pft-avatar pft-avatar--initials" aria-hidden="true">
      {getInitials(name)}
    </div>
  );
}

// Galeria em carrossel: a foto escolhida fica grande no centro e as vizinhas
// aparecem esmaecidas dos lados. Clicar numa vizinha vai até ela; clicar na foto
// do centro abre ela ampliada, numa janela (<dialog>).
// O <dialog> já cuida sozinho de: fechar com a tecla Esc, prender o foco dentro
// da janela e escurecer o fundo.
function Gallery({ photos, name }) {
  const [brokenUrls, setBrokenUrls] = useState([]); // fotos que não carregaram
  const [current, setCurrent] = useState(0); // posição da foto do centro
  const [zoomOpen, setZoomOpen] = useState(false); // janela de foto ampliada aberta?
  const dialogRef = useRef(null);

  // Ignora as fotos que deram erro ao carregar.
  const validPhotos = photos.filter((photo) => !brokenUrls.includes(photo.url));

  // Abre ou fecha a janela conforme o valor de zoomOpen.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (zoomOpen && !dialog.open) dialog.showModal();
    if (!zoomOpen && dialog.open) dialog.close();
  }, [zoomOpen]);

  function markAsBroken(url) {
    setBrokenUrls([...brokenUrls, url]);
  }

  // Nenhuma foto: mostra um aviso no lugar.
  if (validPhotos.length === 0) {
    return (
      <div className="pft-empty">
        <Icon name="image" size={28} />
        <p>Este artista ainda não adicionou fotos à galeria.</p>
      </div>
    );
  }

  // Evita que a posição passe do tamanho da lista (caso uma foto seja removida).
  const index = Math.min(current, validPhotos.length - 1);
  const lastIndex = validPhotos.length - 1;

  function showPrevious() {
    setCurrent(index === 0 ? lastIndex : index - 1);
  }

  function showNext() {
    setCurrent(index === lastIndex ? 0 : index + 1);
  }

  // Setas do teclado trocam de foto (no carrossel e dentro da janela ampliada).
  function handleKeyDown(event) {
    if (event.key === "ArrowLeft") showPrevious();
    if (event.key === "ArrowRight") showNext();
  }

  // Clicar no fundo escuro (fora da foto) fecha a janela.
  function handleDialogClick(event) {
    if (event.target === dialogRef.current) setZoomOpen(false);
  }

  const currentPhoto = validPhotos[index];

  return (
    <>
      <div
        className="pft-carousel"
        role="group"
        aria-roledescription="carrossel"
        aria-label={`Galeria de ${name}`}
        onKeyDown={handleKeyDown}
      >
        {/* A faixa com todas as fotos desliza para deixar a escolhida no centro (veja o CSS) */}
        <ul className="pft-carousel__track" style={{ "--index": index }}>
          {validPhotos.map((photo, photoIndex) => {
            const isCenter = photoIndex === index;

            return (
              <li key={photo.url} className={isCenter ? "pft-slide pft-slide--center" : "pft-slide"}>
                <button
                  type="button"
                  className="pft-slide__button"
                  onClick={() => (isCenter ? setZoomOpen(true) : setCurrent(photoIndex))}
                  aria-label={
                    isCenter
                      ? `Ampliar foto ${photoIndex + 1} de ${validPhotos.length}`
                      : `Ir para a foto ${photoIndex + 1} de ${validPhotos.length}`
                  }
                  aria-current={isCenter ? "true" : undefined}
                >
                  <img
                    src={photo.url}
                    alt={photo.caption || `Foto ${photoIndex + 1} da galeria de ${name}`}
                    loading="lazy"
                    onError={() => markAsBroken(photo.url)}
                  />

                  {/* Legenda e ícone de ampliar: só na foto do centro */}
                  {isCenter && (
                    <>
                      <span className="pft-slide__expand">
                        <Icon name="expand" size={16} />
                      </span>
                      <span className="pft-slide__caption">
                        <span className="pft-slide__title">{photo.caption || `Foto ${photoIndex + 1}`}</span>
                        <span className="pft-slide__subtitle">{name}</span>
                      </span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Controles: contador e setas */}
      {validPhotos.length > 1 && (
        <div className="pft-carousel__controls">
          <p aria-live="polite">
            Foto {index + 1} de {validPhotos.length}
          </p>
          <div className="pft-carousel__buttons">
            <button type="button" className="pft-round-button" onClick={showPrevious} aria-label="Foto anterior">
              <Icon name="chevron-left" />
            </button>
            <button type="button" className="pft-round-button" onClick={showNext} aria-label="Próxima foto">
              <Icon name="chevron-right" />
            </button>
          </div>
        </div>
      )}

      {/* Janela com a foto ampliada */}
      <dialog
        ref={dialogRef}
        className="pft-lightbox"
        aria-label={`Galeria de ${name}`}
        onClose={() => setZoomOpen(false)}
        onClick={handleDialogClick}
        onKeyDown={handleKeyDown}
      >
        {zoomOpen && (
          <div className="pft-lightbox__content">
            <img
              className="pft-lightbox__image"
              src={currentPhoto.url}
              alt={currentPhoto.caption || `Foto ${index + 1} da galeria de ${name}`}
            />

            <div className="pft-lightbox__bar">
              <p aria-live="polite">
                Foto {index + 1} de {validPhotos.length}
                {currentPhoto.caption && `: ${currentPhoto.caption}`}
              </p>

              <div className="pft-carousel__buttons">
                {validPhotos.length > 1 && (
                  <>
                    <button type="button" className="pft-round-button" onClick={showPrevious} aria-label="Foto anterior">
                      <Icon name="chevron-left" />
                    </button>
                    <button type="button" className="pft-round-button" onClick={showNext} aria-label="Próxima foto">
                      <Icon name="chevron-right" />
                    </button>
                  </>
                )}
                <button type="button" className="pft-round-button" onClick={() => setZoomOpen(false)} aria-label="Fechar">
                  <Icon name="close" />
                </button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

async function openPrivateDocument(doc) {
  if (!doc) return;
  if (doc.id) {
    try {
      const response = await api.get(`/documents/${doc.id}`, { responseType: "blob" });
      const objectUrl = URL.createObjectURL(response.data);
      window.open(objectUrl, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      return;
    } catch (error) {
      console.error("Erro ao abrir documento protegido:", error);
    }
  }
  if (doc.url) {
    window.open(doc.url, "_blank", "noopener,noreferrer");
  }
}

// Uma linha de documento (currículo): título, descrição e botão para abrir.
function DocumentRow({ title, description, doc }) {
  return (
    <div className="pft-document">
      <h3>{title}</h3>
      <p>{doc ? doc.name || description : "O artista ainda não anexou este documento."}</p>

      {doc && (
        <button
          type="button"
          className="pft-text-link"
          onClick={() => openPrivateDocument(doc)}
          aria-label={`Abrir ${title} (abre em nova aba)`}
          style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }}
        >
          Abrir
          <Icon name="arrow-up-right" size={16} />
        </button>
      )}
    </div>
  );
}

// Um quadro do mural. Imagem: mostra a miniatura. PDF (ou imagem que não carregou): mostra um ícone.
function ClippingFrame({ item, number }) {
  const [failed, setFailed] = useState(false);
  const label = `Clipping ${number}`; // o nome do arquivo não é exibido
  const showImage = item.isImage && !failed && !item.id;

  return (
    <button
      type="button"
      className="pft-frame"
      onClick={() => openPrivateDocument(item)}
      aria-label={`Abrir ${label} (abre em nova aba)`}
      style={{ textAlign: "left", cursor: "pointer" }}
    >
      <span className="pft-frame__mat">
        {showImage ? (
          <img src={item.url} alt="" loading="lazy" onError={() => setFailed(true)} />
        ) : (
          <span className="pft-frame__file">
            <Icon name="file" size={32} />
            <span>{item.isImage ? "Imagem" : "PDF"}</span>
          </span>
        )}
      </span>
      <span className="pft-frame__open">
        <Icon name="arrow-up-right" size={14} />
      </span>
    </button>
  );
}

// Quantas linhas do mural aparecem antes de clicar em "Exibir mais".
const MURAL_ROWS = 2;

// Mural de clippings e imprensa: vários quadros lado a lado, como fotos penduradas na parede.
// Mostra só as 2 primeiras linhas; o resto aparece em "Exibir mais".
function ClippingMural({ items }) {
  const gridRef = useRef(null);
  const [columns, setColumns] = useState(4); // quantos quadros cabem em cada linha
  const [showAll, setShowAll] = useState(false);

  // Descobre quantas colunas a grade tem agora (muda conforme a largura da tela).
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    function countColumns() {
      const count = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
      setColumns(Math.max(1, count));
    }

    countColumns();
    window.addEventListener("resize", countColumns);
    return () => window.removeEventListener("resize", countColumns);
  }, [items.length]);

  if (items.length === 0) {
    return (
      <div className="pft-empty">
        <Icon name="file" size={28} />
        <p>O artista ainda não anexou clippings ou matérias de imprensa.</p>
      </div>
    );
  }

  const limit = columns * MURAL_ROWS;
  const hiddenCount = items.length - limit;
  const visibleItems = showAll ? items : items.slice(0, limit);

  return (
    <>
      <ul ref={gridRef} className="pft-mural" id="pft-mural">
        {visibleItems.map((item, index) => (
          <li key={item.url}>
            <ClippingFrame item={item} number={index + 1} />
          </li>
        ))}
      </ul>

      {hiddenCount > 0 && (
        <button
          type="button"
          className="btn-app btn-app--secondary pft-reviews__more pft-mural__more"
          onClick={() => setShowAll(!showAll)}
          aria-expanded={showAll}
          aria-controls="pft-mural"
        >
          {showAll ? "Exibir menos" : `Exibir mais (${hiddenCount})`}
        </button>
      )}
    </>
  );
}

// Vídeo do YouTube: cartão com a miniatura e o texto por cima (abre no YouTube, em nova aba).
function VideoCard({ video, number }) {
  const label = video.title || `Vídeo ${number}`;

  return (
    <a
      className="pft-card"
      href={toSafeUrl(video.url) || undefined}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Assistir "${label}" no YouTube (abre em nova aba)`}
    >
      <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" />
      <span className="pft-card__play">
        <Icon name="play" size={18} />
      </span>
      <span className="pft-card__body">
        <span className="pft-card__tag">YouTube</span>
        <span className="pft-card__title">{label}</span>
        <span className="pft-card__more">
          Assistir
          <Icon name="arrow-up-right" size={14} />
        </span>
      </span>
    </a>
  );
}

function ReviewAvatar({ src, name }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        className="pft-review__avatar"
        src={src}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span className="pft-review__avatar pft-review__avatar--initials" aria-hidden="true">
      {getInitials(name)}
    </span>
  );
}

// Avaliações recebidas: resumo (nota média) à esquerda e lista paginada (+4) à direita.
function Reviews({ reviews, average, count, loggedUserId, onDeleteReview }) {
  const modal = useModal();
  const toast = useToast();
  const [visibleCount, setVisibleCount] = useState(REVIEWS_PREVIEW);
  const [deletingId, setDeletingId] = useState(null);
  const [lightbox, setLightbox] = useState(null); // { images: string[], index: number, author: string }
  const dialogRef = useRef(null);

  async function handleDelete(reviewId) {
    if (!reviewId || deletingId !== null) return;
    const confirmed = await modal.confirm({
      type: "warning",
      title: "Excluir avaliação?",
      message: "Deseja mesmo excluir esta avaliação? Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
      cancelLabel: "Cancelar",
    });
    if (!confirmed) return;

    setDeletingId(reviewId);
    try {
      await api.delete(`/reviews/${reviewId}`);
      toast.success({ title: "Avaliação excluída com sucesso." });
      onDeleteReview?.();
    } catch (error) {
      toast.error({
        title: "Erro ao excluir avaliação",
        message: error?.response?.data?.message || "Não foi possível excluir a avaliação agora.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (lightbox && !dialog.open) dialog.showModal();
    if (!lightbox && dialog.open) dialog.close();
  }, [lightbox]);

  const visibleReviews = reviews.slice(0, visibleCount);
  const hasMore = visibleCount < reviews.length;

  function handleShowMore() {
    setVisibleCount((prev) => prev + REVIEWS_PREVIEW);
  }

  function handleLightboxStep(step) {
    setLightbox((prev) => {
      if (!prev || prev.images.length <= 1) return prev;
      const nextIndex = (prev.index + step + prev.images.length) % prev.images.length;
      return { ...prev, index: nextIndex };
    });
  }

  function handleDialogKeyDown(event) {
    if (event.key === "ArrowLeft") handleLightboxStep(-1);
    else if (event.key === "ArrowRight") handleLightboxStep(1);
  }

  if (count === 0) {
    return (
      <div className="pft-empty">
        <Icon name="check" size={28} />
        <p>Este artista ainda não recebeu avaliações.</p>
      </div>
    );
  }

  return (
    <div className="pft-reviews-layout">
      {/* Resumo: nota média, estrelas e total */}
      <div className="pft-rating-summary">
        <p className="pft-rating-summary__number">{formatRating(average)}</p>
        <Stars value={average} />
        <p className="pft-muted">
          {count} {count === 1 ? "avaliação" : "avaliações"}
        </p>
      </div>

      <div>
        {/* Lista de avaliações */}
        {reviews.length > 0 && (
          <ul className="pft-reviews">
            {visibleReviews.map((review) => (
              <li key={review.id} className="pft-review">
                <div className="pft-review__head">
                  {review.authorProfilePath ? (
                    <Link to={review.authorProfilePath} className="pft-review__author-link">
                      <ReviewAvatar src={review.authorPhoto} name={review.author} />
                      <span className="pft-review__author">{review.author}</span>
                    </Link>
                  ) : (
                    <span className="pft-review__author-link">
                      <ReviewAvatar src={review.authorPhoto} name={review.author} />
                      <span className="pft-review__author">{review.author}</span>
                    </span>
                  )}

                  <div className="pft-review__meta">
                    <Stars value={review.rating} />
                    {review.dateText && (
                      <time className="pft-muted" dateTime={review.dateRaw}>
                        {review.dateText}
                      </time>
                    )}
                    {loggedUserId !== null &&
                      review.authorId !== null &&
                      String(loggedUserId) === String(review.authorId) && (
                        <button
                          type="button"
                          className="pft-review__delete-btn"
                          style={{
                            marginLeft: "8px",
                            padding: "4px 10px",
                            fontSize: "12px",
                            fontWeight: 600,
                            borderRadius: "8px",
                            border: "1px solid rgba(248, 113, 113, 0.55)",
                            background: "transparent",
                            color: "#fca5a5",
                            cursor: "pointer",
                          }}
                          onClick={() => handleDelete(review.id)}
                          disabled={deletingId === review.id}
                        >
                          {deletingId === review.id ? "Excluindo…" : "Excluir"}
                        </button>
                      )}
                  </div>
                </div>

                {review.comment && <p className="pft-review__comment">{review.comment}</p>}

                {review.images.length > 0 && (
                  <div className="pft-review__photos" aria-label="Fotos anexadas à avaliação">
                    {review.images.map((src, imgIdx) => (
                      <button
                        key={`${src}-${imgIdx}`}
                        type="button"
                        className="pft-review__photo"
                        onClick={() =>
                          setLightbox({
                            images: review.images,
                            index: imgIdx,
                            author: review.author,
                          })
                        }
                        aria-label={`Ampliar foto ${imgIdx + 1} da avaliação de ${review.author}`}
                      >
                        <img src={src} alt={`Foto ${imgIdx + 1} enviada por ${review.author}`} loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {/* Botão para exibir +4 avaliações */}
        {hasMore && (
          <button
            type="button"
            className="btn-app btn-app--secondary pft-reviews__more"
            onClick={handleShowMore}
          >
            Exibir mais
          </button>
        )}
      </div>

      {/* Modal de foto ampliada */}
      <dialog
        ref={dialogRef}
        className="pft-review-dialog"
        aria-label="Foto ampliada da avaliação"
        onClose={() => setLightbox(null)}
        onKeyDown={handleDialogKeyDown}
        onClick={(event) => {
          if (event.target === dialogRef.current) setLightbox(null);
        }}
      >
        {lightbox && (
          <div className="pft-review-dialog__content">
            <button
              type="button"
              className="pft-review-dialog__close"
              onClick={() => setLightbox(null)}
              aria-label="Fechar foto ampliada"
            >
              ×
            </button>

            {lightbox.images.length > 1 && (
              <button
                type="button"
                className="pft-review-dialog__nav pft-review-dialog__nav--prev"
                onClick={() => handleLightboxStep(-1)}
                aria-label="Foto anterior"
              >
                <Icon name="chevron-left" size={20} />
              </button>
            )}

            <img
              src={lightbox.images[lightbox.index]}
              alt={`Foto ${lightbox.index + 1} de ${lightbox.images.length} da avaliação de ${lightbox.author}`}
              className="pft-review-dialog__img"
            />

            {lightbox.images.length > 1 && (
              <button
                type="button"
                className="pft-review-dialog__nav pft-review-dialog__nav--next"
                onClick={() => handleLightboxStep(1)}
                aria-label="Próxima foto"
              >
                <Icon name="chevron-right" size={20} />
              </button>
            )}

            <p className="pft-review-dialog__caption">
              Avaliação de {lightbox.author} · {lightbox.index + 1}/{lightbox.images.length}
            </p>
          </div>
        )}
      </dialog>
    </div>
  );
}

// Um cartão de contato (WhatsApp, telefone, site, redes sociais).
// "icon" é o nome do desenho em ICONS. Se "external" for verdadeiro, abre em nova aba.
function ContactLink({ icon, label, value, href, external }) {
  return (
    <a
      className="pft-contact-link"
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      aria-label={external ? `${label}: ${value} (abre em nova aba)` : `${label}: ${value}`}
    >
      <span className="pft-contact-link__icon">
        <Icon name={icon} size={20} />
      </span>
      <span className="pft-contact-link__text">
        <span className="pft-contact-link__label">{label}</span>
        <span className="pft-contact-link__value">{value}</span>
      </span>
      {external && <Icon name="arrow-up-right" size={20} />}
    </a>
  );
}

// Mensagem de erro da página inteira.
function ErrorMessage({ errorType, onRetry }) {
  const message = ERROR_MESSAGES[errorType];

  return (
    <div className="pft-message" role="alert">
      <div className="pft-message__icon">
        <Icon name="alert" size={28} />
      </div>
      <h2>{message.title}</h2>
      <p>{message.text}</p>

      {(errorType === "network" || errorType === "session") && (
        <div className="pft-message__actions">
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
      <span className="pft-sr-only">Carregando o portfólio…</span>

      <div className="pft-container pft-skeleton-area" aria-hidden="true">
        <div className="pft-skeleton pft-skeleton--text" />
        <div className="pft-skeleton pft-skeleton--photo" />
        <div className="pft-skeleton pft-skeleton--text" />
      </div>
    </div>
  );
}


/* ==========================================================================
   5. PÁGINA
   ========================================================================== */

export default function Portfolio() {
  // Pega o :id da rota /portfolio/:id
  const { id } = useParams();
  const navigate = useNavigate();

  const [portfolio, setPortfolio] = useState(null); // dados já arrumados
  const [loading, setLoading] = useState(true); // true enquanto busca na API
  const [errorType, setErrorType] = useState(""); // "" = sem erro
  const [attempt, setAttempt] = useState(0); // aumenta a cada "Tentar novamente"
  const [user_id, setUserId] = useState(null); // id do usuário logado
  const [portfolio_id, setPortfolioId] = useState(null); // id do portfólio carregado
  const [showAllCategories, setShowAllCategories] = useState(false);

  // Busca o portfólio na API quando a página abre (ou quando o id muda).
  useEffect(() => {
    // Se o usuário sair da página antes da resposta chegar, ignoramos a resposta.
    let ignore = false;

    async function loadPortfolio() {
      setLoading(true);
      setErrorType("");

      try {
        const response = await api.get(getPortfolioUrl(id));
        if (ignore) return;

        const rawArtist = response.data?.data ?? response.data;
        const data = formatPortfolio(response.data);

        let storedUserId = null;
        try {
          storedUserId = JSON.parse(localStorage.getItem("user") || "null")?.id ?? null;
        } catch {
          storedUserId = null;
        }

        setPortfolioId(rawArtist?.user_id ?? null);
        setUserId(storedUserId);

        if (data) {
          setPortfolio(data);
        } else {
          setErrorType("notfound");
        }
      } catch (error) {
        if (ignore) return;
        console.error("Falha ao carregar o portfólio:", error);
        setErrorType(getErrorType(error));
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadPortfolio();

    return () => {
      ignore = true;
    };
  }, [id, attempt]);

  // Só mostramos nome, foto e contatos quando o carregamento terminou sem erro.
  const loadedPortfolio = !loading && !errorType ? portfolio : null;

  useEffect(() => {
    document.title = loadedPortfolio ? `${loadedPortfolio.name} — CenaViva` : "Portfólio — CenaViva";
  }, [loadedPortfolio]);
  const isOwner =
    user_id !== null && portfolio_id !== null && String(user_id) === String(portfolio_id);

  // Decide o que aparece depois da faixa preta do topo.
  let content = null;

  if (loading) {
    content = <LoadingSkeleton />;
  } else if (errorType) {
    content = (
      <div className="pft-container pft-section">
        <ErrorMessage errorType={errorType} onRetry={() => setAttempt(attempt + 1)} />
      </div>
    );
  } else if (portfolio) {
    // Informações de contratação: cada item só entra se foi preenchido.
    const facts = [];
    if (portfolio.averageFee) facts.push({ label: "Cachê médio", value: portfolio.averageFee });
    if (portfolio.issuesInvoice !== null) {
      facts.push({ label: "Emite fatura", value: portfolio.issuesInvoice ? "Sim" : "Não" });
    }
    if (portfolio.isMei !== null) facts.push({ label: "MEI", value: portfolio.isMei ? "Sim" : "Não" });
    if (portfolio.cnpj) {
      facts.push({ label: "CNPJ", value: portfolio.cnpj });
    } else if (portfolio.hasCnpj !== null) {
      facts.push({ label: "Possui CNPJ", value: portfolio.hasCnpj ? "Sim" : "Não" });
    }
    if (portfolio.createdAtText) {
      facts.push({
        label: "Na plataforma desde",
        value: <time dateTime={portfolio.createdAtRaw}>{portfolio.createdAtText}</time>,
      });
    }

    const hasContact = portfolio.whatsappText || portfolio.phoneText;
    const hasLinks = portfolio.website || portfolio.socialLinks.length > 0;
    const hasMedia = portfolio.spotify || portfolio.videos.length > 0;

    content = (
      <>
        {/* ---------- Sobre o artista: título grande + biografia ---------- */}
        <section className="pft-section" aria-labelledby="pft-about-title">
          <div className="pft-container">
            <h2 id="pft-about-title" className="pft-label">
              Sobre o artista
            </h2>

            <div className="pft-about">
              <p className="pft-headline">
                Conheça o trabalho de <span className="pft-headline__mark">{portfolio.name}</span>.
              </p>

              {portfolio.bio ? (
                <p className="pft-bio">{portfolio.bio}</p>
              ) : (
                <p className="pft-bio pft-muted">O artista ainda não escreveu uma descrição.</p>
              )}
            </div>

            {/* Informações de contratação */}
            {facts.length > 0 && (
              <dl className="pft-facts">
                {facts.map((fact) => (
                  <div key={fact.label} className="pft-fact">
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>

        {/* ---------- Galeria de fotos ---------- */}
        <section className="pft-section pft-section--wide" aria-labelledby="pft-gallery-title">
          <div className="pft-container">
            <h2 id="pft-gallery-title" className="pft-label">
              Galeria
            </h2>
          </div>

          <Gallery photos={portfolio.gallery} name={portfolio.name} />
        </section>

        {/* ---------- Música (Spotify) e vídeos (YouTube): só aparece se o artista colocou ---------- */}
        {hasMedia && (
          <section className="pft-section" aria-labelledby="pft-media-title">
            <div className="pft-container">
              <h2 id="pft-media-title" className="pft-label">
                Música e vídeos
              </h2>

              {portfolio.spotify && toSafeUrl(portfolio.spotify.url) && (
                <a
                  className="pft-spotify"
                  href={toSafeUrl(portfolio.spotify.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${portfolio.spotify.label} (abre em nova aba)`}
                >
                  <span className="pft-spotify__icon">
                    <Icon name="music" size={22} />
                  </span>
                  <span className="pft-spotify__text">
                    <span className="pft-spotify__title">{portfolio.spotify.label}</span>
                    <span className="pft-spotify__hint">Ouça as músicas do artista</span>
                  </span>
                  <Icon name="arrow-up-right" size={22} />
                </a>
              )}

              {portfolio.videos.length > 0 && (
                <ul className="pft-cards">
                  {portfolio.videos.map((video, index) => (
                    <li key={video.id}>
                      <VideoCard video={video} number={index + 1} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {/* ---------- Documentos principais ---------- */}
        <section className="pft-section" aria-labelledby="pft-documents-title">
          <div className="pft-container">
            <h2 id="pft-documents-title" className="pft-label">
              Documentos
            </h2>

            <div className="pft-documents">
              <DocumentRow title="Currículo" description="Currículo do artista" doc={portfolio.curriculum} />
            </div>
          </div>
        </section>

        {/* ---------- Clipping e imprensa: mural com vários arquivos ---------- */}
        <section className="pft-section" aria-labelledby="pft-clipping-title">
          <div className="pft-container">
            <h2 id="pft-clipping-title" className="pft-label">
              Clipping e imprensa
            </h2>

            <ClippingMural items={portfolio.clippings} />
          </div>
        </section>

        {/* ---------- Avaliações recebidas ---------- */}
        <section className="pft-section pft-section--reviews" aria-labelledby="pft-reviews-title">
          <div className="pft-container">
            <h2 id="pft-reviews-title" className="pft-label">
              Avaliações
            </h2>

            <Reviews
              reviews={portfolio.reviews}
              average={portfolio.ratingAverage}
              count={portfolio.ratingCount}
              loggedUserId={user_id}
              onDeleteReview={() => setAttempt((prev) => prev + 1)}
            />

            {isOwner ? (
              <p className="pft-muted" style={{ marginTop: "20px" }}>
                Você não pode avaliar o seu próprio portfólio.
              </p>
            ) : (
              <ReviewForm
                variant="dark"
                targetType="artist"
                targetId={portfolio_id}
                title="Avalie este artista"
                subtitle="Deixe sua nota de 1 a 5 estrelas, um comentário e anexe fotos da apresentação."
                placeholder="Como foi trabalhar ou assistir à apresentação deste artista?"
                buttonLabel="Enviar avaliação"
                alreadyReviewed={
                  user_id !== null &&
                  Array.isArray(portfolio.reviews) &&
                  portfolio.reviews.some(
                    (r) => String(r?.authorId ?? "") === String(user_id),
                  )
                }
                onSuccess={() => setAttempt((prev) => prev + 1)}
              />
            )}
          </div>
        </section>

        {/* ---------- Contato, site e redes sociais ---------- */}
        {(hasContact || hasLinks) && (
          <section className="pft-section" aria-labelledby="pft-contact-title">
            <div className="pft-container">
              <h2 id="pft-contact-title" className="pft-label">
                Contato
              </h2>

              <div className="pft-contact-grid">
                {portfolio.whatsappText && (
                  <ContactLink
                    icon="message"
                    label="WhatsApp"
                    value={portfolio.whatsappText}
                    href={portfolio.whatsappLink}
                    external
                  />
                )}
                {portfolio.phoneText && (
                  <ContactLink
                    icon="phone"
                    label="Telefone comercial"
                    value={portfolio.phoneText}
                    href={portfolio.phoneLink}
                  />
                )}
                {portfolio.website && toSafeUrl(portfolio.website.url) && (
                  <ContactLink
                    icon="globe"
                    label="Site"
                    value={portfolio.website.text}
                    href={toSafeUrl(portfolio.website.url)}
                    external
                  />
                )}
                {portfolio.socialLinks
                  .map((link) => ({ ...link, safeUrl: toSafeUrl(link.url) }))
                  .filter((link) => link.safeUrl)
                  .map((link) => (
                  <ContactLink
                    key={link.safeUrl}
                    icon="link"
                    label={link.label}
                    value={link.display || link.label}
                    href={link.safeUrl}
                    external
                  />
                ))}
              </div>
            </div>
          </section>
        )}
      </>
    );
  }

  return (
    <div className="pft-page">
      {/* Faixa do topo (simples): foto, nome artístico, cidade, disponibilidade e botão */}
      <header className="pft-hero">
        <div className="pft-container">
          <button
            type="button"
            className="btn-app btn-app--secondary"
            style={{
              marginBottom: "20px",
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              background: "rgba(255,255,255,0.08)",
              color: "#ffffff",
              borderColor: "rgba(255,255,255,0.28)",
            }}
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
          >
            ← Voltar
          </button>
          <div className="pft-hero__inner">
            {loadedPortfolio && <Avatar photoUrl={loadedPortfolio.photoUrl} name={loadedPortfolio.name} />}

            <div className="pft-hero__info">
              <h1>{loadedPortfolio ? loadedPortfolio.name : "Portfólio do artista"}</h1>

              {loadedPortfolio && (loadedPortfolio.location || loadedPortfolio.availableForHire !== null) && (
                <ul className="pft-hero__meta">
                  {/* Endereço resumido: só cidade e estado */}
                  {loadedPortfolio.location && (
                    <li>
                      <Icon name="pin" size={16} />
                      {loadedPortfolio.location}
                    </li>
                  )}

                  {/* Disponibilidade para contratação (só se o artista informou) */}
                  {loadedPortfolio.availableForHire !== null && (
                    <li>
                      <span className="pft-availability" data-available={loadedPortfolio.availableForHire}>
                        {loadedPortfolio.availableForHire && <Icon name="check" size={14} />}
                        {loadedPortfolio.availableForHire
                          ? "Disponível para contratação"
                          : "Indisponível para contratação no momento"}
                      </span>
                    </li>
                  )}
                </ul>
              )}
            </div>

            {/* Botão principal: falar com o artista pelo WhatsApp */}
            {loadedPortfolio && loadedPortfolio.whatsappLink && (
              <a
                className="btn btn-primary pft-cta"
                href={`${loadedPortfolio.whatsappLink}?text=${encodeURIComponent(
                  "Olá! Vi o seu portfólio na plataforma e gostaria de conversar sobre uma contratação.",
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chamar no WhatsApp (abre em nova aba)"
              >
                <Icon name="message" size={16} />
                Chamar no WhatsApp
              </a>
            )}
            <div>
              {loadedPortfolio && isOwner && (
                <Link to={`/portfolios/edit/${portfolio_id}`} className="btn-app btn-app--secondary pft-edit-button">
                  Editar portfólio
                  <Icon name="edit" size={16} />
                </Link>
              )}
            </div>
          </div>

          {/* Emblemas: nota (estrelas) e categorias artísticas */}
          {loadedPortfolio && (loadedPortfolio.ratingCount > 0 || loadedPortfolio.categories.length > 0) && (
            <ul className="pft-badges" aria-label="Nota e categorias">
              {loadedPortfolio.ratingCount > 0 && (
                <Badge label="Avaliação" title={formatRating(loadedPortfolio.ratingAverage)}>
                  <Stars value={loadedPortfolio.ratingAverage} />
                  <a className="pft-badge__link" href="#pft-reviews-title">
                    {loadedPortfolio.ratingCount} {loadedPortfolio.ratingCount === 1 ? "avaliação" : "avaliações"}
                  </a>
                </Badge>
              )}

              {(showAllCategories
                ? loadedPortfolio.categories
                : loadedPortfolio.categories.slice(0, 5)
              ).map((category) => (
                <Badge key={category} label="Categoria" title={category} />
              ))}

              {loadedPortfolio.categories.length > 5 && (
                <li className="pft-badge pft-badge--toggle">
                  <button
                    type="button"
                    className="pft-categories-toggle"
                    aria-expanded={showAllCategories}
                    onClick={() => setShowAllCategories((prev) => !prev)}
                  >
                    {showAllCategories
                      ? "Mostrar menos"
                      : `Mostrar mais (+${loadedPortfolio.categories.length - 5})`}
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      </header>

      {content}
    </div>
  );
}
