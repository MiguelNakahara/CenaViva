import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import api from "../../../services/api";
import "./EstablishmentEdit.css";

/* ==========================================================================
   PÁGINA DE EDIÇÃO DO ESTABELECIMENTO

   Rota da página: /local/edit/:id   (o :id é o id do estabelecimento)
   Só o responsável (dono) do cadastro consegue abrir o formulário.

   Precisa do pacote do mapa:   npm install leaflet

   Como este arquivo está organizado:
   1. Configurações       -> rotas, endereços da API e limites
   2. Ícones              -> desenhos usados na página
   3. Funções auxiliares  -> máscaras, conferências e leitura dos dados da API
   4. Envio e erros       -> monta o que vai para a API e traduz os erros
   5. Componentes pequenos-> campo, chips, mapa, mensagens
   6. Página              -> busca os dados, confere o dono e monta o formulário
   ========================================================================== */


/* ==========================================================================
   1. CONFIGURAÇÕES
   ========================================================================== */

const LOGIN_PATH = "/login";
const LIST_PATH = "/venues";

// Página de detalhes do estabelecimento (para onde voltamos).
function getDetailsPath(id) {
  return `/venues/${id}`;
}

// Endereço da API: GET devolve o estabelecimento; o envio usa o mesmo endereço.
// Como o envio leva arquivos (fotos), ele vai por POST com "_method=PUT",
// que é como o Laravel recebe um PUT com arquivos.
function getEstablishmentUrl(id) {
  return `/establishments/${id}`;
}

// Listas de opções para marcar.
const CATEGORIES_URL = "/categories/venue";
const INFRASTRUCTURES_URL = "/infrastructures";
const SOCIAL_MEDIAS_URL = "/social-medias";

// Consulta de CEP (ViaCEP) e busca de endereço no mapa (OpenStreetMap Nominatim).
const VIACEP_URL = "https://viacep.com.br/ws";
const GEOCODE_URL = "https://nominatim.openstreetmap.org/search";

// Limites
const MAX_NAME_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 600; // o backend aceita no máximo 600
const MAX_CAPACITY = 100000;
const MAX_PHOTOS = 10;
const MAX_IMAGE_MB = 2; // o backend aceita no máximo 2 MB por foto
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Mapa: posição inicial (Brasil inteiro) e zoom quando já existe um pino.
const MAP_DEFAULT_CENTER = [-14.235, -51.925];
const MAP_DEFAULT_ZOOM = 4;
const MAP_PIN_ZOOM = 16;

// Estados: sigla e nome (a API pode devolver qualquer um dos dois).
const STATES = [
  ["AC", "Acre"], ["AL", "Alagoas"], ["AP", "Amapá"], ["AM", "Amazonas"], ["BA", "Bahia"],
  ["CE", "Ceará"], ["DF", "Distrito Federal"], ["ES", "Espírito Santo"], ["GO", "Goiás"],
  ["MA", "Maranhão"], ["MT", "Mato Grosso"], ["MS", "Mato Grosso do Sul"], ["MG", "Minas Gerais"],
  ["PA", "Pará"], ["PB", "Paraíba"], ["PR", "Paraná"], ["PE", "Pernambuco"], ["PI", "Piauí"],
  ["RJ", "Rio de Janeiro"], ["RN", "Rio Grande do Norte"], ["RS", "Rio Grande do Sul"],
  ["RO", "Rondônia"], ["RR", "Roraima"], ["SC", "Santa Catarina"], ["SP", "São Paulo"],
  ["SE", "Sergipe"], ["TO", "Tocantins"],
];

const STATE_OPTIONS = [
  { value: "", label: "Selecione" },
  ...STATES.map(([uf, name]) => ({ value: uf, label: `${uf} — ${name}` })),
];


/* ==========================================================================
   2. ÍCONES
   ========================================================================== */

const ICONS = {
  "arrow-left": (
    <>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </>
  ),
  upload: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </>
  ),
  x: (
    <>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </>
  ),
  pin: (
    <>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </>
  ),
};

function Icon({ name, size = 18 }) {
  return (
    <svg
      className="ede-icon"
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
   ========================================================================== */

/* ----- Usuário e identificadores ----- */

// Id do usuário logado, guardado no navegador no login. Devolve null se não houver.
function getStoredUserId() {
  try {
    return JSON.parse(localStorage.getItem("user"))?.id ?? null;
  } catch {
    return null;
  }
}

// Gera um código único para identificar uma foto na lista.
let keyCounter = 0;
function newKey() {
  keyCounter += 1;
  return `k${keyCounter}`;
}

/* ----- Máscaras (formatam o texto enquanto a pessoa digita) ----- */

function onlyDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
}

// Telefone: 14999998888 -> (14) 99999-8888
function maskPhone(value) {
  let digits = onlyDigits(value);
  if (digits.startsWith("55") && digits.length > 11) digits = digits.slice(2);
  digits = digits.slice(0, 11);

  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

// CEP: 17120000 -> 17120-000
function maskCep(value) {
  const digits = onlyDigits(value).slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

// CNPJ: 12345678000199 -> 12.345.678/0001-99
// (o backend guarda só os números, por isso não aceitamos letras)
function maskCnpj(value) {
  const digits = onlyDigits(value).slice(0, 14);

  let result = digits.slice(0, 2);
  if (digits.length > 2) result += `.${digits.slice(2, 5)}`;
  if (digits.length > 5) result += `.${digits.slice(5, 8)}`;
  if (digits.length > 8) result += `/${digits.slice(8, 12)}`;
  if (digits.length > 12) result += `-${digits.slice(12)}`;
  return result;
}

// Número do endereço: só números (o backend guarda como número).
function maskNumber(value) {
  return onlyDigits(value).slice(0, 6);
}

// Capacidade: só números.
function maskCapacity(value) {
  return onlyDigits(value).slice(0, 6);
}

// Latitude e longitude: só números, "-", "." e ",".
function maskCoordinate(value) {
  return String(value ?? "").replace(/[^\d.,-]/g, "").slice(0, 14);
}

// Aplica a máscara certa a cada campo (se ele tiver uma).
const INPUT_MASKS = {
  whatsapp: maskPhone,
  comercialPhone: maskPhone,
  postalCode: maskCep,
  cnpj: maskCnpj,
  number: maskNumber,
  capacity: maskCapacity,
  lat: maskCoordinate,
  lng: maskCoordinate,
};

/* ----- Conferências ----- */

// Confere os dois dígitos finais do CNPJ.
function isValidCnpj(value) {
  const digits = onlyDigits(value);
  if (digits.length !== 14) return false;
  if (/^(\d)\1+$/.test(digits)) return false; // todos os números iguais

  function calculateDigit(length) {
    const weights = length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < length; i++) sum += Number(digits[i]) * weights[i];

    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  }

  return calculateDigit(12) === Number(digits[12]) && calculateDigit(13) === Number(digits[13]);
}

// Telefone brasileiro: 10 ou 11 números (com DDD).
function isValidPhone(value) {
  const digits = onlyDigits(value);
  return digits.length === 10 || digits.length === 11;
}

// "meusite.com" -> "https://meusite.com"
function normalizeWebsite(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  return /^https?:\/\//i.test(text) ? text : `https://${text}`;
}

// Segurança: só aceita endereços http/https (nada de "javascript:...").
function isValidWebsite(value) {
  const text = String(value ?? "").trim();
  if (text.includes(":") && !/^https?:\/\//i.test(text)) return false;

  try {
    const url = new URL(normalizeWebsite(text));
    return url.hostname.includes(".");
  } catch {
    return false;
  }
}

// Rede social: aceita "@usuario", "usuario" ou um link http/https.
function isValidSocial(value) {
  const text = String(value ?? "").trim();
  if (text.includes(":") && !/^https?:\/\//i.test(text)) return false;
  return !/\s/.test(text);
}

// Texto -> número de latitude/longitude. Devolve null se estiver vazio ou inválido.
function parseCoordinate(value) {
  const text = String(value ?? "").trim().replace(",", ".");
  if (text === "") return null;

  const number = Number(text);
  return Number.isNaN(number) ? null : number;
}

function isValidLat(number) {
  return number !== null && number >= -90 && number <= 90;
}

function isValidLng(number) {
  return number !== null && number >= -180 && number <= 180;
}

// Número -> texto com 6 casas (cerca de 10 cm de precisão): -21.123456
function formatCoordinate(number) {
  return String(Number(Number(number).toFixed(6)));
}

// Sigla do estado a partir da sigla ou do nome ("São Paulo" -> "SP").
function findStateCode(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";

  function simplify(word) {
    return word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  const found = STATES.find(([uf, name]) => simplify(uf) === simplify(text) || simplify(name) === simplify(text));
  return found ? found[0] : "";
}

/* ----- Arquivos ----- */

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

// Confere tipo e tamanho de uma foto escolhida. Devolve a mensagem de erro, ou "" se estiver tudo certo.
function checkImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) return "Use imagens JPG, PNG ou WebP.";
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
    return `A foto deve ter no máximo ${MAX_IMAGE_MB} MB (esta tem ${formatBytes(file.size)}).`;
  }
  return "";
}

function getApiOrigin() {
  try {
    return new URL(api.defaults.baseURL).origin;
  } catch {
    return "";
  }
}

const API_ORIGIN = getApiOrigin();

// Endereço completo de uma foto. Aceita um texto ou um objeto { url } / { path }.
function getPhotoUrl(image) {
  const path = typeof image === "string" ? image : (image?.url ?? image?.path ?? image?.image_url);
  if (!path) return "";
  if (/^(https?:|data:|blob:)/i.test(path)) return path;

  // Arquivos do disco "public" do Laravel ficam em /storage/...
  const cleanPath = String(path).replace(/^\/+/, "");
  const storagePath = cleanPath.startsWith("storage/") ? cleanPath : `storage/${cleanPath}`;
  return `${API_ORIGIN}/${storagePath}`;
}

// Prévias das fotos escolhidas: endereços temporários (blob:) que só existem no navegador.
// Guardamos todos para liberar da memória quando a foto sai da lista ou a página fecha.
const previewUrls = new Set();

function makePreview(file) {
  const url = URL.createObjectURL(file);
  previewUrls.add(url);
  return url;
}

function dropPreview(url) {
  if (!previewUrls.has(url)) return;
  URL.revokeObjectURL(url);
  previewUrls.delete(url);
}

function dropAllPreviews() {
  for (const url of previewUrls) URL.revokeObjectURL(url);
  previewUrls.clear();
}

/* ----- Dados que vêm da API ----- */

// Lista de opções { id, name } a partir da resposta da API (ou de uma lista já pronta).
function toOptions(data) {
  const list = data?.data ?? data;
  if (!Array.isArray(list)) return [];

  const options = [];
  for (const item of list) {
    const id = item?.id;
    const name = typeof item === "string" ? item : (item?.name ?? item?.title ?? item?.label);
    if (id !== undefined && id !== null && name) options.push({ id, name: String(name) });
  }
  return options;
}

// Junta a lista completa com as opções que o estabelecimento já tem
// (assim nada some se a lista não carregar).
function mergeOptions(allOptions, selectedOptions) {
  const merged = [...allOptions];
  for (const item of selectedOptions) {
    if (!merged.some((option) => String(option.id) === String(item.id))) merged.push(item);
  }
  return merged;
}

// Estado inicial do formulário.
const EMPTY_FORM = {
  name: "",
  description: "",
  capacity: "",
  cnpj: "",
  postalCode: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
  lat: "",
  lng: "",
  whatsapp: "",
  comercialPhone: "",
  website: "",
  categoryIds: [],
  infrastructureIds: [],
};

// Recebe a resposta da API e devolve tudo o que o formulário precisa.
// Devolve null se não houver estabelecimento na resposta.
// Se o nome de algum campo no seu backend for diferente, ajuste aqui.
function formatEstablishmentForForm(responseData) {
  let raw = responseData?.data;
  if (Array.isArray(raw)) raw = raw[0];
  if (!raw || typeof raw !== "object") return null;

  const info = raw.info && typeof raw.info === "object" ? raw.info : {};
  const rawAddress = Array.isArray(raw.address) ? raw.address[0] : raw.address;
  const address = rawAddress && typeof rawAddress === "object" ? rawAddress : {};
  const pivot = address.pivot && typeof address.pivot === "object" ? address.pivot : {};

  // Fotos que já existem. "removeKey" é o que enviamos à API para apagar a foto.
  const photos = [];
  for (const [index, image] of (Array.isArray(raw.images) ? raw.images : []).entries()) {
    const url = getPhotoUrl(image);
    if (!url) continue;

    const id = typeof image === "object" ? (image.id ?? null) : null;
    photos.push({ key: `old-${id ?? index}`, url, file: null, name: "", removeKey: id ?? image?.path ?? url });
  }

  // Redes sociais que o estabelecimento já tem: { id, name, value }
  const socialMedias = [];
  for (const item of Array.isArray(raw.social_medias) ? raw.social_medias : []) {
    const id = item?.id ?? item?.social_media_id;
    if (id === undefined || id === null) continue;

    const value = item?.pivot?.access ?? item?.access ?? item?.url ?? item?.link ?? "";
    socialMedias.push({ id, name: String(item?.name ?? item?.platform ?? "Rede social"), value: String(value) });
  }

  const categories = toOptions(raw.categories);
  const infrastructures = toOptions(raw.infrastructures);

  const rawLat = pivot.lat ?? address.lat;
  const rawLng = pivot.lng ?? address.lng;
  const lat = parseCoordinate(rawLat);
  const lng = parseCoordinate(rawLng);

  const form = {
    name: String(raw.name ?? ""),
    description: String(info.description ?? raw.description ?? ""),
    capacity: raw.capacity ? maskCapacity(raw.capacity) : "",
    cnpj: maskCnpj(info.cnpj ?? raw.cnpj ?? ""),
    postalCode: maskCep(
      (() => {
        const digits = String(address.postal_code ?? address.zip_code ?? "").replace(/\D/g, "");
        return digits && digits.length <= 8 ? digits.padStart(8, "0") : digits;
      })(),
    ),
    street: String(address.street ?? ""),
    number: String(pivot.number ?? address.number ?? ""),
    complement: String(pivot.complement ?? address.complement ?? ""),
    neighborhood: String(address.neighborhood ?? ""),
    city: String(address.city ?? ""),
    state: findStateCode(address.abbreviation_state) || findStateCode(address.state),
    lat: isValidLat(lat) && isValidLng(lng) ? formatCoordinate(lat) : "",
    lng: isValidLat(lat) && isValidLng(lng) ? formatCoordinate(lng) : "",
    whatsapp: maskPhone(info.whatsapp ?? ""),
    comercialPhone: maskPhone(info.comercial_phone ?? info.commercial_phone ?? ""),
    website: String(info.website ?? ""),
    categoryIds: categories.map((item) => item.id),
    infrastructureIds: infrastructures.map((item) => item.id),
  };

  const social = {};
  for (const item of socialMedias) social[item.id] = item.value;

  return {
    ownerId: raw.user_id ?? raw.user?.id ?? null,
    name: form.name,
    form,
    social,
    gallery: photos,
    selected: { categories, infrastructures, socialMedias },
  };
}

// Descobre o tipo de erro pelo código de resposta da API.
function getErrorType(error) {
  const code = error?.response?.status;

  if (code === 404) return "notfound";
  if (code === 403) return "forbidden";
  if (code === 401) return "session";
  return "network";
}

// Mensagem exibida para cada tipo de erro ao carregar a página.
const ERROR_MESSAGES = {
  notfound: {
    title: "Estabelecimento não encontrado",
    text: "Ele pode ter sido removido ou o endereço informado está incorreto.",
  },
  forbidden: {
    title: "Você não pode editar este estabelecimento",
    text: "Somente o responsável pelo cadastro pode alterar as informações deste local.",
  },
  session: {
    title: "Sua sessão expirou",
    text: "Entre novamente na plataforma para editar o estabelecimento.",
  },
  network: {
    title: "Não foi possível carregar o estabelecimento",
    text: "Verifique sua conexão e tente novamente.",
  },
};

/* ----- Conferência do formulário ----- */

// Confere os campos antes de enviar. Devolve um objeto { campo: "mensagem" }.
// Ele vazio significa que está tudo certo. A ordem aqui é a ordem em que
// o cursor vai para o primeiro erro.
function validateForm(form, social, socialIds) {
  const errors = {};

  if (!form.name.trim()) errors.name = "Informe o nome do estabelecimento.";
  else if (form.name.trim().length > MAX_NAME_LENGTH) errors.name = `Use no máximo ${MAX_NAME_LENGTH} caracteres.`;

  if (form.description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `A descrição deve ter no máximo ${MAX_DESCRIPTION_LENGTH} caracteres.`;
  }

  // A capacidade é obrigatória no backend.
  const capacity = Number(form.capacity);
  if (form.capacity === "") errors.capacity = "Informe a capacidade estimada.";
  else if (capacity < 1 || capacity > MAX_CAPACITY) {
    errors.capacity = `Informe um número entre 1 e ${MAX_CAPACITY.toLocaleString("pt-BR")}.`;
  }

  if (form.cnpj && !isValidCnpj(form.cnpj)) errors.cnpj = "CNPJ inválido. Confira os números.";

  // Endereço
  // Atenção: o backend só salva o endereço quando o CEP é enviado, e Rua/Bairro/Cidade/Estado vêm do ViaCEP.
  if (onlyDigits(form.postalCode).length !== 8) errors.postalCode = "Informe o CEP com 8 números.";
  else if (!form.city.trim() || !form.state) {
    errors.postalCode = "Não foi possível obter cidade e estado para este CEP. Confira os números digitados.";
  }

  // Mapa: ou os dois (latitude e longitude) ou nenhum.
  const lat = parseCoordinate(form.lat);
  const lng = parseCoordinate(form.lng);
  const hasLat = form.lat.trim() !== "";
  const hasLng = form.lng.trim() !== "";

  if (hasLat && !isValidLat(lat)) errors.lat = "A latitude fica entre -90 e 90.";
  else if (hasLng && !hasLat) errors.lat = "Informe também a latitude.";

  if (hasLng && !isValidLng(lng)) errors.lng = "A longitude fica entre -180 e 180.";
  else if (hasLat && !hasLng) errors.lng = "Informe também a longitude.";

  // Contatos
  if (form.whatsapp && !isValidPhone(form.whatsapp)) errors.whatsapp = "Informe o DDD e o número (10 ou 11 números).";
  if (form.comercialPhone && !isValidPhone(form.comercialPhone)) {
    errors.comercialPhone = "Informe o DDD e o número (10 ou 11 números).";
  }
  if (form.website && !isValidWebsite(form.website)) errors.website = "Informe um endereço válido, como meusite.com.br.";

  // Redes sociais
  for (const id of socialIds) {
    const value = String(social[id] ?? "").trim();
    if (value && !isValidSocial(value)) errors[`social-${id}`] = "Use o @usuario ou o link completo (sem espaços).";
  }

  return errors;
}


/* ==========================================================================
   4. ENVIO E ERROS
   ========================================================================== */

// Monta os dados que vão para a API (com fotos, por isso é um FormData).
// Se o nome de algum campo no seu backend for diferente, ajuste aqui.
// Listas e redes sociais apagadas vão como texto vazio ("") para o backend limpar.
function buildFormData(form, { social, socialIds, gallery }) {
  const data = new FormData();

  // O Laravel só lê arquivos em POST; com "_method" ele trata como PUT.
  data.append("_method", "PUT");

  data.append("name", form.name.trim());
  data.append("description", form.description.trim());
  data.append("capacity", form.capacity);
  data.append("cnpj", onlyDigits(form.cnpj));

  // Endereço (campos soltos, como o "update" do controller espera)
  data.append("postal_code", onlyDigits(form.postalCode));
  data.append("street", form.street.trim());
  data.append("number", form.number.trim());
  data.append("complement", form.complement.trim());
  data.append("neighborhood", form.neighborhood.trim());
  data.append("city", form.city.trim());
  data.append("state", form.state); // sigla (SP)

  const lat = parseCoordinate(form.lat);
  const lng = parseCoordinate(form.lng);
  data.append("lat", lat === null ? "" : String(lat));
  data.append("lng", lng === null ? "" : String(lng));

  // Contatos
  data.append("whatsapp", onlyDigits(form.whatsapp));
  data.append("comercial_phone", onlyDigits(form.comercialPhone));
  data.append("website", normalizeWebsite(form.website));

  // Categorias e infraestrutura
  if (form.categoryIds.length === 0) data.append("categories", "");
  for (const id of form.categoryIds) data.append("categories[]", id);

  if (form.infrastructureIds.length === 0) data.append("infrastructures", "");
  for (const id of form.infrastructureIds) data.append("infrastructures[]", id);

  // Redes sociais: uma por id (vazio = remover)
  for (const id of socialIds) data.append(`social_medias[${id}]`, String(social[id] ?? "").trim());

  // Fotos: as novas vão como arquivo; as antigas apagadas vão pelo id.
  for (const photo of gallery) {
    if (photo.file) data.append("images[]", photo.file);
  }

  return data;
}

// Nome do campo no servidor -> nome do campo no formulário.
const SERVER_FIELD_TO_FORM_FIELD = {
  name: "name",
  description: "description",
  capacity: "capacity",
  cnpj: "cnpj",
  whatsapp: "whatsapp",
  comercial_phone: "comercialPhone",
  website: "website",
  postal_code: "postalCode",
  street: "street",
  number: "number",
  complement: "complement",
  neighborhood: "neighborhood",
  city: "city",
  state: "state",
  lat: "lat",
  lng: "lng",
};

function getFormFieldFromServer(serverField) {
  if (SERVER_FIELD_TO_FORM_FIELD[serverField]) return SERVER_FIELD_TO_FORM_FIELD[serverField];
  if (serverField.startsWith("images") || serverField.startsWith("removed_images")) return "gallery";
  if (serverField.startsWith("categories")) return "categories";
  if (serverField.startsWith("infrastructures")) return "infrastructures";

  // "social_medias.3" -> "social-3"
  if (serverField.startsWith("social_medias.")) return `social-${serverField.split(".")[1]}`;
  return "";
}

// Erros de validação do servidor (422) -> { fieldErrors, otherMessage }.
function readServerErrors(serverErrors) {
  const fieldErrors = {};
  let otherMessage = "";

  for (const [serverField, messages] of Object.entries(serverErrors ?? {})) {
    const message = Array.isArray(messages) ? messages[0] : String(messages);
    const field = getFormFieldFromServer(serverField);

    if (field) fieldErrors[field] = fieldErrors[field] || message;
    else otherMessage = otherMessage || message;
  }

  return { fieldErrors, otherMessage };
}


/* ==========================================================================
   5. COMPONENTES PEQUENOS
   ========================================================================== */

// Campo com rótulo, dica e mensagem de erro, todos ligados ao campo para leitores de tela.
// Props principais:
//   name      -> nome do campo (também vira o id: "ede-name")
//   required  -> mostra o asterisco (*)
//   wide      -> ocupa a linha inteira
//   options   -> lista de { value, label }: vira uma caixa de escolha (select)
//   multiline -> vira um campo de texto grande (textarea)
// Qualquer outra prop (type, placeholder, maxLength...) vai direto para o campo.
function FormField({ name, label, value, onChange, error, hint, required, wide, options, multiline, ...inputProps }) {
  const id = `ede-${name}`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined;

  const sharedProps = {
    id,
    name,
    value,
    onChange,
    "aria-required": required || undefined,
    "aria-invalid": error ? "true" : undefined,
    "aria-describedby": describedBy,
  };

  let control;
  if (options) {
    control = (
      <select {...sharedProps} {...inputProps}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  } else if (multiline) {
    control = <textarea rows={6} {...sharedProps} {...inputProps} />;
  } else {
    control = <input {...sharedProps} {...inputProps} />;
  }

  return (
    <div className={wide ? "ede-field ede-field--wide" : "ede-field"}>
      <label htmlFor={id}>
        {label}
        {required && (
          <span className="ede-required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>

      {control}

      {hint && (
        <p id={hintId} className="ede-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="ede-error">
          {error}
        </p>
      )}
    </div>
  );
}

// Grupo de opções que se marcam (categorias ou infraestrutura). Cada opção é uma caixa
// de seleção de verdade, desenhada como um botão arredondado (chip).
function ChipGroup({ id, title, options, selectedIds, onToggle, status, onRetry, error }) {
  const selected = selectedIds.map(String);

  return (
    <div id={`ede-${id}`} tabIndex={-1} className="ede-chip-group" role="group" aria-labelledby={`ede-${id}-title`}>
      <span id={`ede-${id}-title`} className="ede-sr-only">
        {title}
      </span>

      {status === "loading" && options.length === 0 && <p className="ede-hint">Carregando opções…</p>}

      {status === "failed" && (
        <p className="ede-hint">
          Não foi possível carregar todas as opções.{" "}
          <button type="button" className="ede-text-button" onClick={onRetry}>
            Tentar novamente
          </button>
        </p>
      )}

      {options.length > 0 && (
        <ul className="ede-chips">
          {options.map((option) => (
            <li key={option.id}>
              <label className="ede-chip">
                <input
                  type="checkbox"
                  checked={selected.includes(String(option.id))}
                  onChange={() => onToggle(option.id)}
                />
                <span>{option.name}</span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p id={`ede-${id}-error`} className="ede-error">
          {error}
        </p>
      )}
    </div>
  );
}

// Pino laranja do mapa, desenhado com CSS (assim não dependemos de imagens do pacote).
const PIN_ICON = L.divIcon({
  className: "ede-pin",
  html: "<span></span>",
  iconSize: [30, 38],
  iconAnchor: [15, 38],
});

// Mapa para marcar a localização: clicar no mapa ou arrastar o pino muda a latitude e a longitude.
// "lat" e "lng" são números (ou null quando não há pino). "onPick" recebe o novo ponto.
function LocationMap({ lat, lng, onPick }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onPickRef = useRef(onPick);
  const initialRef = useRef({ lat, lng }); // posição de quando o mapa abriu
  const keepViewRef = useRef(false); // true = o ponto veio de um clique no mapa (não mexe no zoom)

  // Sempre guarda a versão mais nova de onPick (o mapa é criado uma vez só).
  useEffect(() => {
    onPickRef.current = onPick;
  });

  // Cria o mapa uma vez, quando a tela abre.
  useEffect(() => {
    const start = initialRef.current;
    const hasStart = start.lat !== null && start.lng !== null;

    const map = L.map(containerRef.current, { zoomControl: false, scrollWheelZoom: true });
    map.setView(hasStart ? [start.lat, start.lng] : MAP_DEFAULT_CENTER, hasStart ? MAP_PIN_ZOOM : MAP_DEFAULT_ZOOM);

    // Botões de zoom em português
    L.control.zoom({ zoomInTitle: "Aumentar o zoom", zoomOutTitle: "Diminuir o zoom" }).addTo(map);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(map);

    // Clicar no mapa coloca (ou move) o pino.
    map.on("click", (event) => {
      keepViewRef.current = true;
      onPickRef.current(event.latlng.lat, event.latlng.lng);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Mantém o pino igual à latitude e longitude dos campos.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Sem posição: tira o pino.
    if (lat === null || lng === null) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const position = [lat, lng];

    if (!markerRef.current) {
      const marker = L.marker(position, {
        icon: PIN_ICON,
        draggable: true,
        title: "Arraste para ajustar a localização",
        alt: "Localização do estabelecimento",
      }).addTo(map);

      // Soltar o pino depois de arrastar atualiza os campos.
      marker.on("dragend", () => {
        keepViewRef.current = true;
        const point = marker.getLatLng();
        onPickRef.current(point.lat, point.lng);
      });

      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng(position);
    }

    // Quando o ponto veio de uma busca ou dos campos, leva o mapa até ele.
    // Quando veio de um clique ou arraste, o mapa fica como está.
    if (!keepViewRef.current) map.setView(position, Math.max(map.getZoom(), MAP_PIN_ZOOM));
    keepViewRef.current = false;
  }, [lat, lng]);

  return (
    <div
      ref={containerRef}
      className="ede-map"
      role="application"
      aria-label="Mapa. Clique para marcar a localização do estabelecimento ou arraste o pino."
    />
  );
}

// Mensagem de erro da página inteira.
function ErrorMessage({ errorType, onRetry }) {
  const message = ERROR_MESSAGES[errorType] || ERROR_MESSAGES.network;

  return (
    <div className="ede-message" role="alert">
      <div className="ede-message__icon">
        <Icon name="alert" size={28} />
      </div>
      <h2>{message.title}</h2>
      <p>{message.text}</p>

      <div className="ede-message__actions">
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
        <Link to={LIST_PATH} className="btn-app btn-app--secondary">
          Voltar para meus estabelecimentos
        </Link>
      </div>
    </div>
  );
}

// Blocos cinza exibidos enquanto os dados carregam.
function LoadingSkeleton() {
  return (
    <div role="status">
      <span className="ede-sr-only">Carregando os dados do estabelecimento…</span>

      <div className="ede-skeleton-area" aria-hidden="true">
        <div className="ede-skeleton ede-skeleton--panel" />
        <div className="ede-skeleton ede-skeleton--panel" />
        <div className="ede-skeleton ede-skeleton--panel" />
      </div>
    </div>
  );
}


/* ==========================================================================
   6. PÁGINA
   ========================================================================== */

export default function EstablishmentEdit() {
  // Pega o :id da rota /local/edit/:id e o id de quem está logado
  const { id } = useParams();
  const navigate = useNavigate();
  const userId = getStoredUserId();

  // ----- Carregamento -----
  const [loading, setLoading] = useState(true); // true enquanto busca na API
  const [requestError, setRequestError] = useState(""); // "" = sem erro
  const [attempt, setAttempt] = useState(0); // aumenta a cada "Tentar novamente"
  const [original, setOriginal] = useState(null); // dados do estabelecimento (null = ainda não carregou)

  // Listas de opções (categorias, infraestrutura, redes sociais). Cada uma carrega sozinha:
  // se der erro em uma, o resto do formulário continua funcionando.
  const [lists, setLists] = useState({
    categories: { items: [], status: "loading" },
    infrastructures: { items: [], status: "loading" },
    socialMedias: { items: [], status: "loading" },
  });
  const [listAttempt, setListAttempt] = useState(0);

  // ----- Formulário -----
  const [form, setForm] = useState(EMPTY_FORM);
  const [social, setSocial] = useState({}); // { idDaRede: "texto" }
  const [gallery, setGallery] = useState([]); // fotos: antigas (da API) e novas (arquivos escolhidos)
  const [errors, setErrors] = useState({}); // mensagem de erro de cada campo
  const [dirty, setDirty] = useState(false); // há alterações ainda não salvas?
  const [announcement, setAnnouncement] = useState(""); // aviso para leitores de tela
  const [mapMessage, setMapMessage] = useState(""); // resultado da busca no mapa
  const [searching, setSearching] = useState(false); // buscando o endereço no mapa?
  const [loadingCep, setLoadingCep] = useState(false); // consultando o ViaCEP?
  const [cepStatus, setCepStatus] = useState({ type: "", message: "" }); // retorno visual do ViaCEP

  // ----- Envio -----
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState("");

  const aliveRef = useRef(true); // false depois que a página fecha (para ignorar respostas atrasadas)
  const focusAfterRender = useRef(""); // campo que recebe o cursor depois da tela atualizar
  const cepRequestIdRef = useRef(0); // evita resposta antiga sobrescrever uma busca de CEP mais nova
  const lastLookedUpCepRef = useRef(""); // evita consultar o mesmo CEP repetidamente

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!focusAfterRender.current) return;
    document.getElementById(focusAfterRender.current)?.focus();
    focusAfterRender.current = "";
  });

  // Busca o estabelecimento quando a página abre.
  useEffect(() => {
    // Sem usuário logado não há o que buscar (o erro de sessão é mostrado abaixo).
    if (!userId) return undefined;

    // Se o usuário sair da página antes da resposta chegar, ignoramos a resposta.
    let ignore = false;

    async function loadEstablishment() {
      setLoading(true);
      setRequestError("");

      try {
        const response = await api.get(getEstablishmentUrl(id));
        if (ignore) return;

        const data = formatEstablishmentForForm(response.data);

        if (!data) {
          setRequestError("notfound");
        } else if (data.ownerId === null || String(data.ownerId) !== String(userId)) {
          // Segurança: só o dono do cadastro vê o formulário.
          // (O backend também precisa conferir isso ao receber o envio.)
          setRequestError("forbidden");
        } else {
          dropAllPreviews();
          lastLookedUpCepRef.current = onlyDigits(data.form.postalCode);
          setCepStatus({ type: "", message: "" });
          setOriginal(data);
          setForm(data.form);
          setSocial(data.social);
          setGallery(data.gallery);
          setErrors({});
          setDirty(false);
        }
      } catch (error) {
        if (ignore) return;
        console.error("Falha ao carregar o estabelecimento:", error);
        setRequestError(getErrorType(error));
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadEstablishment();

    return () => {
      ignore = true;
    };
  }, [id, userId, attempt]);

  // Busca as listas de opções.
  useEffect(() => {
    let ignore = false;

    async function loadList(url) {
      try {
        const response = await api.get(url);
        return { items: toOptions(response.data), status: "ok" };
      } catch (error) {
        console.error("Falha ao carregar a lista", url, error);
        return { items: [], status: "failed" };
      }
    }

    async function loadAll() {
      setLists((current) => ({
        categories: { ...current.categories, status: "loading" },
        infrastructures: { ...current.infrastructures, status: "loading" },
        socialMedias: { ...current.socialMedias, status: "loading" },
      }));

      const [categories, infrastructures, socialMedias] = await Promise.all([
        loadList(CATEGORIES_URL),
        loadList(INFRASTRUCTURES_URL),
        loadList(SOCIAL_MEDIAS_URL),
      ]);

      if (!ignore) setLists({ categories, infrastructures, socialMedias });
    }

    loadAll();

    return () => {
      ignore = true;
    };
  }, [listAttempt]);

  // Libera da memória as prévias das fotos quando a página fecha.
  useEffect(() => dropAllPreviews, []);

  // Se houver alterações não salvas, o navegador avisa antes de fechar ou recarregar a aba.
  useEffect(() => {
    if (!dirty) return undefined;

    function warnBeforeLeaving(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [dirty]);

  // Sem usuário logado: erro de sessão, sem carregamento.
  const errorType = userId ? requestError : "session";
  const isLoading = userId ? loading : false;

  // Opções exibidas: lista completa + o que o estabelecimento já tem.
  const categoryOptions = mergeOptions(lists.categories.items, original?.selected.categories ?? []);
  const infrastructureOptions = mergeOptions(lists.infrastructures.items, original?.selected.infrastructures ?? []);
  const socialOptions = mergeOptions(lists.socialMedias.items, original?.selected.socialMedias ?? []).filter(
    (item) => String(item?.name ?? "").trim().toLowerCase() !== "whatsapp",
  );

  // Chamada sempre que a pessoa muda alguma coisa.
  function markChanged() {
    setDirty(true);
    setSaveError("");
  }

  function clearError(field) {
    setErrors((current) => ({ ...current, [field]: "" }));
  }

  // Coloca o cursor no campo indicado (usado para levar a pessoa ao primeiro erro).
  function focusField(name) {
    document.getElementById(`ede-${name}`)?.focus();
  }

  // ----- Campos simples -----

  // Chamada a cada letra digitada em qualquer campo simples.
  function handleChange(event) {
    const { name, value } = event.target;
    const mask = INPUT_MASKS[name];
    const nextValue = mask ? mask(value) : value;

    setForm((current) => ({ ...current, [name]: nextValue }));
    clearError(name);
    if (name === "lat" || name === "lng") setMapMessage("");

    if (name === "postalCode") {
      const digits = onlyDigits(nextValue);
      setCepStatus({ type: "", message: "" });

      if (digits.length === 8) {
        if (digits !== lastLookedUpCepRef.current) {
          fetchAddressByCep(digits);
        }
      } else {
        cepRequestIdRef.current += 1;
        lastLookedUpCepRef.current = "";
        setLoadingCep(false);
      }
    }

    markChanged();
  }

  function handleCepBlur() {
    const digits = onlyDigits(form.postalCode);
    if (digits.length === 8 && digits !== lastLookedUpCepRef.current) {
      fetchAddressByCep(digits);
    }
  }

  async function searchCoordinates(queries) {
    for (const [index, query] of queries.entries()) {
      const response = await fetch(`${GEOCODE_URL}?format=jsonv2&limit=1&countrycodes=br&q=${encodeURIComponent(query)}`, {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`Busca recusada (${response.status})`);

      const results = await response.json();
      const lat = parseCoordinate(results[0]?.lat);
      const lng = parseCoordinate(results[0]?.lon);

      if (isValidLat(lat) && isValidLng(lng)) {
        return { lat, lng, isExact: index === 0 };
      }
    }
    return null;
  }

  // Busca endereço pelo ViaCEP, preenche os campos travados e posiciona o pino no mapa.
  async function fetchAddressByCep(rawCep) {
    const cleanCep = onlyDigits(rawCep).slice(0, 8);
    if (cleanCep.length !== 8) return;

    const requestId = ++cepRequestIdRef.current;
    lastLookedUpCepRef.current = cleanCep;
    setLoadingCep(true);
    setCepStatus({ type: "loading", message: "Buscando endereço pelo CEP…" });
    clearError("postalCode");

    try {
      const response = await fetch(`${VIACEP_URL}/${cleanCep}/json/`);
      if (!response.ok) throw new Error(`ViaCEP respondeu HTTP ${response.status}`);

      const data = await response.json();
      if (!aliveRef.current || requestId !== cepRequestIdRef.current) return;

      if (data.erro) {
        setCepStatus({
          type: "error",
          message: "CEP não encontrado. Preencha rua, bairro, cidade e estado manualmente.",
        });
        return;
      }

      const street = String(data.logradouro ?? "").trim();
      const neighborhood = String(data.bairro ?? "").trim();
      const city = String(data.localidade ?? "").trim();
      const state = findStateCode(data.uf);

      // Preserva valores digitados manualmente caso o CEP seja geral (sem rua/bairro)
      setForm((current) => ({
        ...current,
        street: street || current.street,
        neighborhood: neighborhood || current.neighborhood,
        city: city || current.city,
        state: state || current.state,
      }));
      if (!street || !neighborhood) {
        setCepStatus({
          type: "warning",
          message: "CEP geral encontrado — preencha rua e bairro manualmente.",
        });
      }
      setErrors((current) => ({
        ...current,
        postalCode: "",
        ...(street ? { street: "" } : {}),
        ...(neighborhood ? { neighborhood: "" } : {}),
        ...(city ? { city: "" } : {}),
        ...(state ? { state: "" } : {}),
      }));
      markChanged();

      // Posiciona automaticamente o pino no mapa com base no endereço retornado pelo ViaCEP.
      if (city && state) {
        setSearching(true);
        setMapMessage("Atualizando localização no mapa…");

        try {
          const cityQuery = `${city}, ${state}, Brasil`;
          const streetQuery = [street, neighborhood].filter(Boolean).join(", ");
          const queries = streetQuery
            ? [`${streetQuery}, ${cityQuery}`, street ? `${street}, ${cityQuery}` : "", cityQuery].filter(Boolean)
            : [cityQuery];

          const uniqueQueries = [...new Set(queries)];
          const found = await searchCoordinates(uniqueQueries);
          if (!aliveRef.current || requestId !== cepRequestIdRef.current) return;

          if (found) {
            setForm((current) => ({
              ...current,
              lat: formatCoordinate(found.lat),
              lng: formatCoordinate(found.lng),
            }));
            setErrors((current) => ({ ...current, lat: "", lng: "" }));

            const usedCityOnly = !streetQuery || (uniqueQueries.length > 1 && !found.isExact);
            setMapMessage(
              usedCityOnly
                ? "Endereço preenchido. Não achamos a rua exata; o pino está na cidade. Arraste ou clique no mapa para ajustar."
                : "Endereço encontrado e pino posicionado no mapa. Se precisar, ajuste arrastando o pino.",
            );
            setCepStatus({
              type: usedCityOnly ? "warning" : "success",
              message: usedCityOnly
                ? "Endereço preenchido (pino posicionado na cidade)."
                : "Endereço preenchido e mapa atualizado.",
            });
          } else {
            setMapMessage("Endereço preenchido, mas não encontramos o ponto no mapa. Clique no mapa para marcar.");
            setCepStatus({
              type: "warning",
              message: "Endereço preenchido. Ajuste a localização manualmente no mapa.",
            });
          }
        } catch (geoError) {
          if (!aliveRef.current || requestId !== cepRequestIdRef.current) return;
          console.error("Falha ao geocodificar endereço do ViaCEP:", geoError);
          setMapMessage("Endereço preenchido, mas não foi possível atualizar o mapa agora.");
          setCepStatus({
            type: "warning",
            message: "Endereço preenchido. Ajuste a localização manualmente no mapa.",
          });
        } finally {
          if (aliveRef.current && requestId === cepRequestIdRef.current) setSearching(false);
        }
      } else {
        setCepStatus({ type: "success", message: "Endereço preenchido." });
      }
    } catch (error) {
      if (!aliveRef.current || requestId !== cepRequestIdRef.current) return;
      console.error("Falha ao consultar o ViaCEP:", error);
      lastLookedUpCepRef.current = "";
      setCepStatus({
        type: "error",
        message: "Não foi possível consultar o ViaCEP agora. Tente novamente.",
      });
    } finally {
      if (aliveRef.current && requestId === cepRequestIdRef.current) setLoadingCep(false);
    }
  }

  function handleSocialChange(socialId, value) {
    setSocial({ ...social, [socialId]: value });
    clearError(`social-${socialId}`);
    markChanged();
  }

  // Marca ou desmarca uma opção de uma lista. "field" é "categoryIds" ou "infrastructureIds".
  function toggleOption(field, errorField, optionId) {
    const key = String(optionId);
    const current = form[field];
    const alreadySelected = current.map(String).includes(key);

    const next = alreadySelected ? current.filter((item) => String(item) !== key) : [...current, optionId];

    setForm({ ...form, [field]: next });
    clearError(errorField);
    markChanged();
  }

  // ----- Fotos -----

  // Fotos escolhidas (pelo clique ou arrastando). Só entram as válidas.
  function addPhotos(files) {
    const room = MAX_PHOTOS - gallery.length;
    const added = [];
    let problem = "";

    for (const file of files) {
      const fileProblem = checkImage(file);

      if (fileProblem) {
        problem = problem || `${file.name}: ${fileProblem}`;
      } else if (added.length >= room) {
        problem = problem || `Você pode ter no máximo ${MAX_PHOTOS} fotos.`;
      } else {
        added.push({ key: newKey(), url: makePreview(file), name: file.name, file, removeKey: "" });
      }
    }

    setErrors((current) => ({ ...current, gallery: problem }));
    if (added.length === 0) return;

    setGallery([...gallery, ...added]);
    setAnnouncement(`${gallery.length + added.length} fotos.`);
    markChanged();
  }

  // Tira uma foto (o X no canto dela).
  function removePhoto(key) {
    const photo = gallery.find((item) => item.key === key);
    if (photo?.file) dropPreview(photo.url);

    setGallery(gallery.filter((item) => item.key !== key));
    setAnnouncement(`Foto removida. ${gallery.length - 1} fotos.`);
    clearError("gallery");
    markChanged();
    focusAfterRender.current = "ede-gallery"; // a área de escolher fotos recebe o cursor
  }

  // ----- Mapa -----

  // Chamada quando a pessoa clica no mapa ou arrasta o pino.
  function pickOnMap(lat, lng) {
    setForm((current) => ({ ...current, lat: formatCoordinate(lat), lng: formatCoordinate(lng) }));
    setErrors((current) => ({ ...current, lat: "", lng: "" }));
    setMapMessage("Localização marcada no mapa.");
    markChanged();
  }

  function clearPin() {
    setForm({ ...form, lat: "", lng: "" });
    setErrors({ ...errors, lat: "", lng: "" });
    setMapMessage("Pino removido.");
    markChanged();
  }

  // Procura o endereço digitado e leva o pino até lá.
  async function findAddressOnMap() {
    if (!form.city.trim() || !form.state) {
      setMapMessage("Preencha ao menos a cidade e o estado para buscar no mapa.");
      return;
    }

    // Tenta primeiro com o endereço completo e depois só com a cidade.
    const city = `${form.city.trim()}, ${form.state}, Brasil`;
    const street = [[form.street.trim(), form.number.trim()].filter(Boolean).join(" "), form.neighborhood.trim()]
      .filter(Boolean)
      .join(", ");
    const queries = street ? [`${street}, ${city}`, city] : [city];

    setSearching(true);
    setMapMessage("Buscando no mapa…");

    try {
      const found = await searchCoordinates(queries);
      if (!aliveRef.current) return;

      if (found) {
        setForm((current) => ({ ...current, lat: formatCoordinate(found.lat), lng: formatCoordinate(found.lng) }));
        setErrors((current) => ({ ...current, lat: "", lng: "" }));
        setMapMessage(
          found.isExact && street
            ? "Endereço encontrado. Se precisar, ajuste o pino no mapa."
            : "Não achamos o endereço exato; o pino está na cidade. Clique no mapa para ajustar.",
        );
        markChanged();
        return;
      }

      setMapMessage("Não encontramos esse endereço. Clique no mapa para marcar o local.");
    } catch (error) {
      console.error("Falha ao buscar o endereço:", error);
      if (aliveRef.current) setMapMessage("Não foi possível buscar agora. Clique no mapa para marcar o local.");
    } finally {
      if (aliveRef.current) setSearching(false);
    }
  }

  // ----- Envio -----

  // Cancelar: se há alterações, pergunta antes de descartar.
  function handleCancelClick(event) {
    if (dirty && !window.confirm("Descartar as alterações feitas?")) event.preventDefault();
  }

  // Clique em "Salvar alterações".
  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || !original) return;
    setSaveError("");

    const socialIds = socialOptions.map((option) => option.id);

    // 1) Confere os campos aqui mesmo, antes de falar com a API.
    const newErrors = validateForm(form, social, socialIds);
    const invalidFields = Object.keys(newErrors);

    if (invalidFields.length > 0) {
      setErrors(newErrors);
      setSaveError("Revise os campos destacados.");
      focusField(invalidFields[0]); // leva a pessoa até o primeiro erro
      return;
    }

    // 2) Envia para a API.
    setSubmitting(true);

    try {
      const data = buildFormData(form, { social, socialIds, gallery });

      // Fotos antigas que a pessoa tirou: avisa a API quais apagar.
      const keptKeys = gallery.map((photo) => photo.key);
      for (const photo of original.gallery) {
        if (!keptKeys.includes(photo.key)) data.append("removed_images[]", photo.removeKey);
      }

      await api.post(getEstablishmentUrl(id), data, {
        // Garante o envio de arquivos mesmo se o seu "api" usar JSON como padrão.
        headers: { "Content-Type": "multipart/form-data" },
      });

      // 3) Deu certo: volta para a página de detalhes.
      setDirty(false);
      navigate(getDetailsPath(id));
    } catch (error) {
      console.error("Falha ao salvar o estabelecimento:", error);
      const code = error?.response?.status;

      if (code === 422) {
        // O servidor recusou algum campo: mostra a mensagem embaixo de cada um.
        const { fieldErrors, otherMessage } = readServerErrors(error.response.data?.errors);
        setErrors(fieldErrors);
        setSaveError(otherMessage || "Revise os campos destacados.");
        const firstField = Object.keys(fieldErrors)[0];
        if (firstField) focusField(firstField);
      } else if (code === 403) {
        setSaveError("Você não tem permissão para alterar este estabelecimento.");
      } else if (code === 401) {
        setSaveError("Sua sessão expirou. Entre novamente para salvar.");
      } else if (code === 413) {
        setSaveError("As fotos são grandes demais para enviar de uma vez. Tente com menos fotos.");
      } else {
        setSaveError("Não foi possível salvar agora. Verifique sua conexão e tente novamente.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Decide o que aparece no corpo da página.
  let content = null;

  if (isLoading) {
    content = <LoadingSkeleton />;
  } else if (errorType) {
    content = <ErrorMessage errorType={errorType} onRetry={() => setAttempt(attempt + 1)} />;
  } else if (original) {
    const mapLat = parseCoordinate(form.lat);
    const mapLng = parseCoordinate(form.lng);
    const hasPin = isValidLat(mapLat) && isValidLng(mapLng);

    content = (
      <form className="ede-form" onSubmit={handleSubmit} noValidate>
        {/* ---------- Fotos ---------- */}
        <section className="ede-panel" aria-labelledby="ede-photos-title">
          <h2 id="ede-photos-title">Fotos do espaço</h2>
          <p className="ede-panel__intro">
            A primeira foto é a capa do estabelecimento. Até {MAX_PHOTOS} fotos (JPG, PNG ou WebP, até {MAX_IMAGE_MB} MB cada).
          </p>

          <PhotoDropzone
            id="ede-gallery"
            onFiles={addPhotos}
            count={gallery.length}
            describedBy={errors.gallery ? "ede-gallery-error" : undefined}
          />

          {errors.gallery && (
            <p id="ede-gallery-error" className="ede-error">
              {errors.gallery}
            </p>
          )}

          {gallery.length > 0 && (
            <ul className="ede-photos">
              {gallery.map((photo, index) => (
                <li key={photo.key} className="ede-photo">
                  <img src={photo.url} alt={`Foto ${index + 1}${photo.file ? ` (nova: ${photo.name})` : ""}`} />

                  {index === 0 && <span className="ede-photo__tag">Capa</span>}
                  {photo.file && <span className="ede-photo__tag ede-photo__tag--new">Nova</span>}

                  {/* X no canto de cima para tirar a foto */}
                  <button
                    type="button"
                    className="ede-remove"
                    onClick={() => removePhoto(photo.key)}
                    aria-label={`Remover foto ${index + 1}`}
                  >
                    <Icon name="x" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------- Informações ---------- */}
        <section className="ede-panel" aria-labelledby="ede-info-title">
          <h2 id="ede-info-title">Informações do espaço</h2>

          <div className="ede-grid">
            <FormField
              name="name"
              label="Nome do estabelecimento"
              required
              wide
              maxLength={MAX_NAME_LENGTH}
              value={form.name}
              onChange={handleChange}
              error={errors.name}
              autoComplete="organization"
            />

            <FormField
              name="description"
              label="Sobre o espaço"
              wide
              multiline
              maxLength={MAX_DESCRIPTION_LENGTH}
              value={form.description}
              onChange={handleChange}
              error={errors.description}
              hint={`${form.description.length} de ${MAX_DESCRIPTION_LENGTH} caracteres`}
              placeholder="Conte como é o espaço, o tipo de evento que recebe, a estrutura..."
            />

            <FormField
              name="capacity"
              label="Capacidade estimada (pessoas)"
              required
              inputMode="numeric"
              value={form.capacity}
              onChange={handleChange}
              error={errors.capacity}
              placeholder="Ex.: 150"
            />

            <FormField
              name="cnpj"
              label="CNPJ"
              inputMode="numeric"
              autoComplete="off"
              value={form.cnpj}
              onChange={handleChange}
              error={errors.cnpj}
              placeholder="00.000.000/0000-00"
            />
          </div>
        </section>

        {/* ---------- Categorias ---------- */}
        <section className="ede-panel" aria-labelledby="ede-categories-title">
          <h2 id="ede-categories-title">Categorias artísticas e culturais</h2>
          <p className="ede-panel__intro">Marque os tipos de arte e cultura que o espaço recebe.</p>

          <ChipGroup
            id="categories"
            title="Categorias artísticas e culturais"
            options={categoryOptions}
            selectedIds={form.categoryIds}
            onToggle={(optionId) => toggleOption("categoryIds", "categories", optionId)}
            status={lists.categories.status}
            onRetry={() => setListAttempt(listAttempt + 1)}
            error={errors.categories}
          />
        </section>

        {/* ---------- Infraestrutura ---------- */}
        <section className="ede-panel" aria-labelledby="ede-infra-title">
          <h2 id="ede-infra-title">Infraestrutura</h2>
          <p className="ede-panel__intro">Marque o que o espaço oferece aos artistas e ao público.</p>

          <ChipGroup
            id="infrastructures"
            title="Infraestrutura"
            options={infrastructureOptions}
            selectedIds={form.infrastructureIds}
            onToggle={(optionId) => toggleOption("infrastructureIds", "infrastructures", optionId)}
            status={lists.infrastructures.status}
            onRetry={() => setListAttempt(listAttempt + 1)}
            error={errors.infrastructures}
          />
        </section>

        {/* ---------- Endereço e mapa ---------- */}
        <section className="ede-panel" aria-labelledby="ede-address-title">
          <h2 id="ede-address-title">Endereço</h2>
          <p className="ede-panel__intro">
            Informe o CEP para preencher Rua, Bairro, Cidade e Estado automaticamente pelo ViaCEP.
          </p>

          <div className="ede-grid ede-grid--address">
            <FormField
              name="postalCode"
              label="CEP"
              required
              inputMode="numeric"
              autoComplete="postal-code"
              value={form.postalCode}
              onChange={handleChange}
              onBlur={handleCepBlur}
              error={errors.postalCode}
              hint={
                cepStatus.message ? (
                  <span className={`ede-cep-status ede-cep-status--${cepStatus.type}`}>{cepStatus.message}</span>
                ) : undefined
              }
              aria-busy={loadingCep}
              placeholder="00000-000"
            />
            <FormField
              name="street"
              label="Rua"
              required
              autoComplete="address-line1"
              value={form.street}
              onChange={handleChange}
              error={errors.street}
              placeholder="Nome da rua ou avenida"
            />
            <FormField name="number" label="Número" inputMode="numeric" value={form.number} onChange={handleChange} error={errors.number} />
            <FormField
              name="complement"
              label="Complemento"
              maxLength={60}
              value={form.complement}
              onChange={handleChange}
              error={errors.complement}
            />
            <FormField
              name="neighborhood"
              label="Bairro"
              required
              value={form.neighborhood}
              onChange={handleChange}
              error={errors.neighborhood}
              placeholder="Bairro"
            />
            <FormField
              name="city"
              label="Cidade"
              required
              autoComplete="address-level2"
              value={form.city}
              onChange={handleChange}
              error={errors.city}
              placeholder="Cidade"
            />
            <FormField
              name="state"
              label="Estado"
              required
              options={STATE_OPTIONS}
              value={form.state}
              onChange={handleChange}
              error={errors.state}
            />
          </div>

          <div className="ede-map-block">
            <h3>Localização no mapa</h3>
            <p className="ede-panel__intro">
              Clique no mapa para marcar o local exato ou arraste o pino. Também é possível digitar a latitude e a
              longitude.
            </p>

            <div className="ede-map-tools">
              <button type="button" className="btn-app btn-app--secondary" onClick={findAddressOnMap} disabled={searching}>
                <Icon name="search" size={16} />
                {searching ? "Buscando…" : "Localizar pelo endereço"}
              </button>
              <button type="button" className="btn-app btn-app--tertiary" onClick={clearPin} disabled={!hasPin && !form.lat && !form.lng}>
                Remover pino
              </button>
            </div>

            <LocationMap lat={hasPin ? mapLat : null} lng={hasPin ? mapLng : null} onPick={pickOnMap} />

            <p className="ede-map-message" role="status">
              {mapMessage}
            </p>

            <div className="ede-grid">
              <FormField
                name="lat"
                label="Latitude"
                inputMode="decimal"
                value={form.lat}
                onChange={handleChange}
                error={errors.lat}
                placeholder="-21.123456"
              />
              <FormField
                name="lng"
                label="Longitude"
                inputMode="decimal"
                value={form.lng}
                onChange={handleChange}
                error={errors.lng}
                placeholder="-48.123456"
              />
            </div>
          </div>
        </section>

        {/* ---------- Contatos ---------- */}
        <section className="ede-panel" aria-labelledby="ede-contact-title">
          <h2 id="ede-contact-title">Canais de contato</h2>

          <div className="ede-grid">
            <FormField
              name="whatsapp"
              label="WhatsApp"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={form.whatsapp}
              onChange={handleChange}
              error={errors.whatsapp}
              placeholder="(00) 00000-0000"
            />
            <FormField
              name="comercialPhone"
              label="Telefone comercial"
              type="tel"
              inputMode="tel"
              value={form.comercialPhone}
              onChange={handleChange}
              error={errors.comercialPhone}
              placeholder="(00) 0000-0000"
            />
            <FormField
              name="website"
              label="Site oficial"
              wide
              inputMode="url"
              autoComplete="url"
              value={form.website}
              onChange={handleChange}
              error={errors.website}
              placeholder="meusite.com.br"
            />
          </div>
        </section>

        {/* ---------- Redes sociais ---------- */}
        <section className="ede-panel" aria-labelledby="ede-social-title">
          <h2 id="ede-social-title">Redes sociais</h2>

          {lists.socialMedias.status === "failed" && (
            <p className="ede-hint">
              Não foi possível carregar todas as redes.{" "}
              <button type="button" className="ede-text-button" onClick={() => setListAttempt(listAttempt + 1)}>
                Tentar novamente
              </button>
            </p>
          )}

          {socialOptions.length === 0 && lists.socialMedias.status !== "failed" && (
            <p className="ede-hint">{lists.socialMedias.status === "loading" ? "Carregando redes sociais…" : "Nenhuma rede social disponível."}</p>
          )}

          <div className="ede-grid">
            {socialOptions.map((option) => (
              <FormField
                key={option.id}
                name={`social-${option.id}`}
                label={option.name}
                autoComplete="off"
                value={social[option.id] ?? ""}
                onChange={(event) => handleSocialChange(option.id, event.target.value)}
                error={errors[`social-${option.id}`]}
                placeholder="@usuario ou link completo"
              />
            ))}
          </div>
        </section>

        {/* ---------- Barra de ações (fica visível ao rolar a página) ---------- */}
        <div className="ede-actions">
          <p className={saveError ? "ede-actions__message ede-actions__message--error" : "ede-actions__message"} role="alert">
            {saveError || (dirty ? "Você tem alterações não salvas." : "")}
          </p>

          <div className="ede-actions__buttons">
            <Link to={getDetailsPath(id)} className="btn-app btn-app--secondary" onClick={handleCancelClick}>
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Salvando…" : "Salvar alterações"}
            </button>
          </div>
        </div>

        {/* Avisos para leitores de tela (foto adicionada ou removida) */}
        <p className="ede-sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
      </form>
    );
  }

  return (
    <div className="ede-page">
      {/* Faixa superior escura */}
      <header className="ede-hero">
        <div className="ede-container">
          <Link to={getDetailsPath(id)} className="ede-back" onClick={handleCancelClick}>
            <Icon name="arrow-left" size={16} />
            Voltar para o estabelecimento
          </Link>

          <h1>{original && !errorType ? `Editar ${original.name || "estabelecimento"}` : "Editar estabelecimento"}</h1>
        </div>
      </header>

      {/* Conteúdo principal */}
      <div className="ede-content" aria-busy={isLoading}>
        <div className="ede-container">{content}</div>
      </div>
    </div>
  );
}

// Área para escolher as fotos: clicar abre a janela de arquivos e também dá para arrastar.
// O campo de arquivo de verdade fica escondido; a área tracejada é o "rótulo" dele.
function PhotoDropzone({ id, onFiles, count, describedBy }) {
  const [dragging, setDragging] = useState(false);

  function handleChange(event) {
    onFiles([...event.target.files]);
    event.target.value = ""; // permite escolher a mesma foto de novo depois
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    onFiles([...event.dataTransfer.files]);
  }

  function handleDragOver(event) {
    event.preventDefault(); // sem isso o navegador não deixa soltar o arquivo aqui
    setDragging(true);
  }

  return (
    <>
      <input
        id={id}
        className="ede-sr-only"
        type="file"
        accept={IMAGE_TYPES.join(",")}
        multiple
        onChange={handleChange}
        aria-describedby={describedBy}
      />
      <label
        htmlFor={id}
        className={dragging ? "ede-dropzone ede-dropzone--dragging" : "ede-dropzone"}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <Icon name="upload" size={28} />
        <span className="ede-dropzone__title">Escolher fotos ou arrastar até aqui</span>
        <span className="ede-dropzone__hint">
          {count} de {MAX_PHOTOS} fotos
        </span>
      </label>
    </>
  );
}
