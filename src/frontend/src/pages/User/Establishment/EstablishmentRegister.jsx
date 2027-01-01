import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import api from "../../../services/api";
import "./EstablishmentRegister.css";

/* ==========================================================================
   PÁGINA DE CADASTRO DE ESTABELECIMENTO

   Rota da página: /local/cadastrar
   Só quem está logado consegue cadastrar.

   Precisa do pacote do mapa:   npm install leaflet

   Como este arquivo está organizado:
   1. Configurações       -> rotas, endereços da API e limites
   2. Ícones              -> desenhos usados na página
   3. Funções auxiliares  -> máscaras e conferências
   4. Envio e erros       -> monta o que vai para o "store" do controller e traduz os erros
   5. Componentes pequenos-> campo, chips, mapa, mensagens
   6. Página              -> monta o formulário e envia
   ========================================================================== */


/* ==========================================================================
   1. CONFIGURAÇÕES
   ========================================================================== */

const LOGIN_PATH = "/login";

// Para onde a pessoa vai depois de cadastrar (ou ao cancelar).
const LIST_PATH = "/venues";

// Endereço da API que recebe o cadastro (método "store" do controller).
const STORE_URL = "/establishments";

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
  eye: (
    <>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  "chevron-left": <polyline points="15 18 9 12 15 6" />,
  "chevron-right": <polyline points="9 18 15 12 9 6" />,
};

function Icon({ name, size = 18 }) {
  return (
    <svg
      className="reg-icon"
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


/* ----- Estado inicial e conferência do formulário ----- */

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

// Confere os campos antes de enviar. Devolve um objeto { campo: "mensagem" }.
// Ele vazio significa que está tudo certo. A ordem aqui é a ordem em que
// o cursor vai para o primeiro erro.
// Os campos obrigatórios são os mesmos que o "store" do controller exige.
function validateForm(form, social, socialIds) {
  const errors = {};

  if (!form.name.trim()) errors.name = "Informe o nome do estabelecimento.";
  else if (form.name.trim().length > MAX_NAME_LENGTH) errors.name = `Use no máximo ${MAX_NAME_LENGTH} caracteres.`;

  if (!form.description.trim()) errors.description = "Conte um pouco sobre o espaço.";
  else if (form.description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `A descrição deve ter no máximo ${MAX_DESCRIPTION_LENGTH} caracteres.`;
  }

  const capacity = Number(form.capacity);
  if (form.capacity === "") errors.capacity = "Informe a capacidade estimada.";
  else if (capacity < 1 || capacity > MAX_CAPACITY) {
    errors.capacity = `Informe um número entre 1 e ${MAX_CAPACITY.toLocaleString("pt-BR")}.`;
  }

  if (!form.cnpj) errors.cnpj = "Informe o CNPJ.";
  else if (!isValidCnpj(form.cnpj)) errors.cnpj = "CNPJ inválido. Confira os números.";

  // Endereço
  // Rua, Bairro, Cidade e Estado são preenchidos automaticamente pelo ViaCEP.
  if (onlyDigits(form.postalCode).length !== 8) errors.postalCode = "Informe o CEP com 8 números.";
  else if (!form.city.trim() || !form.state) {
    errors.postalCode = "Não foi possível obter cidade e estado para este CEP. Confira os números digitados.";
  }
  if (!form.number.trim()) errors.number = "Informe o número.";

  // Mapa: a localização é obrigatória (latitude e longitude).
  const lat = parseCoordinate(form.lat);
  const lng = parseCoordinate(form.lng);

  if (form.lat.trim() === "") errors.lat = "Marque o local no mapa ou informe a latitude.";
  else if (!isValidLat(lat)) errors.lat = "A latitude fica entre -90 e 90.";

  if (form.lng.trim() === "") errors.lng = "Marque o local no mapa ou informe a longitude.";
  else if (!isValidLng(lng)) errors.lng = "A longitude fica entre -180 e 180.";

  // Contatos (WhatsApp e telefone comercial são obrigatórios)
  if (!form.whatsapp) errors.whatsapp = "Informe o WhatsApp.";
  else if (!isValidPhone(form.whatsapp)) errors.whatsapp = "Informe o DDD e o número (10 ou 11 números).";

  if (!form.comercialPhone) errors.comercialPhone = "Informe o telefone comercial.";
  else if (!isValidPhone(form.comercialPhone)) {
    errors.comercialPhone = "Informe o DDD e o número (10 ou 11 números).";
  }

  if (form.website && !isValidWebsite(form.website)) errors.website = "Informe um endereço válido, como meusite.com.br.";

  // Redes sociais (opcionais)
  for (const id of socialIds) {
    const value = String(social[id] ?? "").trim();
    if (value && !isValidSocial(value)) errors[`social-${id}`] = "Use o @usuario ou o link completo (sem espaços).";
  }

  return errors;
}


/* ==========================================================================
   4. ENVIO E ERROS
   ========================================================================== */

// Monta os dados que vão para o "store" do controller (com fotos, por isso é um FormData).
// Os nomes dos campos são exatamente os que o controller lê. Se mudar lá, mude aqui.
function buildFormData(form, { userId, social, socialOptions, gallery }) {
  const data = new FormData();

  if (userId) data.append("user_id", String(userId));
  data.append("venueName", form.name.trim());
  data.append("venueDescription", form.description.trim());
  data.append("capacity", form.capacity);
  data.append("cnpj", onlyDigits(form.cnpj));

  // Endereço
  data.append("postal_code", onlyDigits(form.postalCode));
  data.append("street", form.street.trim());
  data.append("number", form.number.trim());
  data.append("complement", form.complement.trim());
  data.append("neighborhood", form.neighborhood.trim());
  data.append("city", form.city.trim());
  data.append("abbreviation_state", form.state); // sigla (SP)
  data.append("state", getStateName(form.state)); // nome completo (São Paulo)
  data.append("lat", String(parseCoordinate(form.lat)));
  data.append("lng", String(parseCoordinate(form.lng)));

  // Contatos
  data.append("whatsapp", onlyDigits(form.whatsapp));
  data.append("comercial_phone", onlyDigits(form.comercialPhone));
  data.append("website", normalizeWebsite(form.website));

  // Categorias e infraestrutura
  for (const id of form.categoryIds) data.append("categories[]", id);
  for (const id of form.infrastructureIds) data.append("infrastructures[]", id);

  // Redes sociais: o controller espera socialMedia[NOME DA REDE] = usuário ou link.
  // Só vão as que foram preenchidas.
  for (const option of socialOptions) {
    const value = String(social[option.id] ?? "").trim();
    if (value) data.append(`socialMedia[${option.name}]`, value);
  }

  // Fotos (opcionais)
  for (const photo of gallery) data.append("venuePhotos[]", photo.file);

  return data;
}

// Nome completo do estado a partir da sigla ("SP" -> "São Paulo").
function getStateName(code) {
  const found = STATES.find(([uf]) => uf === code);
  return found ? found[1] : "";
}

// Nome do campo no servidor -> nome do campo no formulário.
const SERVER_FIELD_TO_FORM_FIELD = {
  venueName: "name",
  venueDescription: "description",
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
  abbreviation_state: "state",
  state: "state",
  lat: "lat",
  lng: "lng",
};

function getFormFieldFromServer(serverField) {
  if (SERVER_FIELD_TO_FORM_FIELD[serverField]) return SERVER_FIELD_TO_FORM_FIELD[serverField];
  if (serverField.startsWith("venuePhotos")) return "gallery";
  if (serverField.startsWith("categories")) return "categories";
  if (serverField.startsWith("infrastructures")) return "infrastructures";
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
//   name      -> nome do campo (também vira o id: "reg-name")
//   required  -> mostra o asterisco (*)
//   wide      -> ocupa a linha inteira
//   options   -> lista de { value, label }: vira uma caixa de escolha (select)
//   multiline -> vira um campo de texto grande (textarea)
// Qualquer outra prop (type, placeholder, maxLength...) vai direto para o campo.
function FormField({ name, label, value, onChange, error, hint, required, wide, options, multiline, ...inputProps }) {
  const id = `reg-${name}`;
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
    <div className={wide ? "reg-field reg-field--wide" : "reg-field"}>
      <label htmlFor={id}>
        {label}
        {required && (
          <span className="reg-required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>

      {control}

      {hint && (
        <p id={hintId} className="reg-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="reg-error">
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
    <div id={`reg-${id}`} tabIndex={-1} className="reg-chip-group" role="group" aria-labelledby={`reg-${id}-title`}>
      <span id={`reg-${id}-title`} className="reg-sr-only">
        {title}
      </span>

      {status === "loading" && options.length === 0 && <p className="reg-hint">Carregando opções…</p>}

      {status === "failed" && (
        <p className="reg-hint">
          Não foi possível carregar todas as opções.{" "}
          <button type="button" className="reg-text-button" onClick={onRetry}>
            Tentar novamente
          </button>
        </p>
      )}

      {options.length > 0 && (
        <ul className="reg-chips">
          {options.map((option) => (
            <li key={option.id}>
              <label className="reg-chip">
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
        <p id={`reg-${id}-error`} className="reg-error">
          {error}
        </p>
      )}
    </div>
  );
}

// Pino laranja do mapa, desenhado com CSS (assim não dependemos de imagens do pacote).
const PIN_ICON = L.divIcon({
  className: "reg-pin",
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
      className="reg-map"
      role="application"
      aria-label="Mapa. Clique para marcar a localização do estabelecimento ou arraste o pino."
    />
  );
}


// Mensagem exibida quando não há usuário logado.
function SessionMessage() {
  return (
    <div className="reg-message" role="alert">
      <div className="reg-message__icon">
        <Icon name="alert" size={28} />
      </div>
      <h2>Entre para cadastrar um estabelecimento</h2>
      <p>Você precisa estar logado para cadastrar um espaço na plataforma.</p>

      <div className="reg-message__actions">
        <Link to={LOGIN_PATH} className="btn btn-primary">
          Fazer login
        </Link>
        <Link to={LIST_PATH} className="btn-app btn-app--secondary">
          Voltar para os estabelecimentos
        </Link>
      </div>
    </div>
  );
}


/* ==========================================================================
   6. PÁGINA
   ========================================================================== */

export default function EstablishmentRegister() {
  const navigate = useNavigate();
  const userId = getStoredUserId();

  // ----- Listas de opções (cada uma carrega sozinha: se uma falhar, o resto funciona) -----
  const [lists, setLists] = useState({
    categories: { items: [], status: "loading" },
    infrastructures: { items: [], status: "loading" },
    socialMedias: { items: [], status: "loading" },
  });
  const [listAttempt, setListAttempt] = useState(0);

  // ----- Formulário -----
  const [form, setForm] = useState(EMPTY_FORM);
  const [social, setSocial] = useState({}); // { idDaRede: "texto" }
  const [gallery, setGallery] = useState([]); // fotos escolhidas (arquivos novos)
  const [previewKey, setPreviewKey] = useState(null); // foto aberta no modal de visualização
  const [errors, setErrors] = useState({}); // mensagem de erro de cada campo
  const [dirty, setDirty] = useState(false); // a pessoa já preencheu alguma coisa?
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

  // Se a pessoa já preencheu algo, o navegador avisa antes de fechar ou recarregar a aba.
  useEffect(() => {
    if (!dirty) return undefined;

    function warnBeforeLeaving(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [dirty]);

  const categoryOptions = lists.categories.items;
  const infrastructureOptions = lists.infrastructures.items;
  const socialOptions = lists.socialMedias.items.filter(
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
    document.getElementById(`reg-${name}`)?.focus();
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
        added.push({ key: newKey(), url: makePreview(file), name: file.name, file, });
      }
    }

    setErrors((current) => ({ ...current, gallery: problem }));
    if (added.length === 0) return;

    setGallery([...gallery, ...added]);
    setAnnouncement(`${gallery.length + added.length} fotos.`);
    markChanged();
  }

  // Tira uma foto (o X no canto dela ou de dentro do modal de prévia).
  function removePhoto(key) {
    const index = gallery.findIndex((item) => item.key === key);
    const photo = index >= 0 ? gallery[index] : null;
    if (photo?.file) dropPreview(photo.url);

    const nextGallery = gallery.filter((item) => item.key !== key);
    setGallery(nextGallery);

    if (previewKey === key) {
      if (nextGallery.length === 0) {
        setPreviewKey(null);
      } else {
        const nextIndex = Math.min(index, nextGallery.length - 1);
        setPreviewKey(nextGallery[nextIndex].key);
      }
    }

    setAnnouncement(`Foto removida. ${nextGallery.length} fotos.`);
    clearError("gallery");
    markChanged();
    if (previewKey !== key || nextGallery.length === 0) {
      focusAfterRender.current = "reg-gallery"; // a área de escolher fotos recebe o cursor
    }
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

  // Cancelar: se já preencheu algo, pergunta antes de descartar.
  function handleCancelClick(event) {
    if (dirty && !window.confirm("Descartar o cadastro que você começou?")) event.preventDefault();
  }

  // Clique em "Cadastrar estabelecimento".
  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || !userId) return;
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
      const data = buildFormData(form, { userId, social, socialOptions, gallery });

      await api.post(STORE_URL, data, {
        // Garante o envio de arquivos mesmo se o seu "api" usar JSON como padrão.
        headers: { "Content-Type": "multipart/form-data" },
      });

      // 3) Deu certo: vai para a lista de estabelecimentos.
      setDirty(false);
      navigate(LIST_PATH);
    } catch (error) {
      console.error("Falha ao cadastrar o estabelecimento:", error);
      const code = error?.response?.status;

      if (code === 422) {
        // O servidor recusou algum campo: mostra a mensagem embaixo de cada um.
        const { fieldErrors, otherMessage } = readServerErrors(error.response.data?.errors);
        setErrors(fieldErrors);
        setSaveError(otherMessage || "Revise os campos destacados.");
        const firstField = Object.keys(fieldErrors)[0];
        if (firstField) focusField(firstField);
      } else if (code === 403) {
        setSaveError("Você não tem permissão para cadastrar este estabelecimento.");
      } else if (code === 401) {
        setSaveError("Sua sessão expirou. Entre novamente para cadastrar.");
      } else if (code === 413) {
        setSaveError("As fotos são grandes demais para enviar de uma vez. Tente com menos fotos.");
      } else {
        setSaveError("Não foi possível cadastrar agora. Verifique sua conexão e tente novamente.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Decide o que aparece no corpo da página.
  let content = null;

  if (!userId) {
    content = <SessionMessage />;
  } else {
    const mapLat = parseCoordinate(form.lat);
    const mapLng = parseCoordinate(form.lng);
    const hasPin = isValidLat(mapLat) && isValidLng(mapLng);

    content = (
      <form className="reg-form" onSubmit={handleSubmit} noValidate>
        {/* ---------- Fotos ---------- */}
        <section className="reg-panel" aria-labelledby="reg-photos-title">
          <h2 id="reg-photos-title">Fotos do espaço</h2>
          <p className="reg-panel__intro">
            As fotos são opcionais; a primeira é a capa do estabelecimento. Até {MAX_PHOTOS} fotos (JPG, PNG ou WebP, até {MAX_IMAGE_MB} MB cada).
          </p>

          <PhotoDropzone
            id="reg-gallery"
            onFiles={addPhotos}
            count={gallery.length}
            describedBy={errors.gallery ? "reg-gallery-error" : undefined}
          />

          {errors.gallery && (
            <p id="reg-gallery-error" className="reg-error">
              {errors.gallery}
            </p>
          )}

          {gallery.length > 0 && (
            <ul className="reg-photos">
              {gallery.map((photo, index) => (
                <li key={photo.key} className="reg-photo">
                  <button
                    type="button"
                    className="reg-photo__open"
                    onClick={() => setPreviewKey(photo.key)}
                    aria-label={`Ampliar foto ${index + 1}: ${photo.name}`}
                  >
                    <img src={photo.url} alt={`Foto ${index + 1} (${photo.name})`} />
                    <span className="reg-photo__overlay" aria-hidden="true">
                      <Icon name="eye" size={18} />
                      <span>Visualizar</span>
                    </span>
                  </button>

                  {index === 0 && <span className="reg-photo__tag">Capa</span>}

                  {/* X no canto de cima para tirar a foto */}
                  <button
                    type="button"
                    className="reg-remove"
                    onClick={() => removePhoto(photo.key)}
                    aria-label={`Remover foto ${index + 1}`}
                  >
                    <Icon name="x" size={16} />
                  </button>

                  <div className="reg-photo__meta" title={photo.name}>
                    <span className="reg-photo__name">{photo.name}</span>
                    {photo.file && <span className="reg-photo__size">{formatBytes(photo.file.size)}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------- Informações ---------- */}
        <section className="reg-panel" aria-labelledby="reg-info-title">
          <h2 id="reg-info-title">Informações do espaço</h2>

          <div className="reg-grid">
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
              required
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
              required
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
        <section className="reg-panel" aria-labelledby="reg-categories-title">
          <h2 id="reg-categories-title">Categorias artísticas e culturais</h2>
          <p className="reg-panel__intro">Marque os tipos de arte e cultura que o espaço recebe.</p>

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
        <section className="reg-panel" aria-labelledby="reg-infra-title">
          <h2 id="reg-infra-title">Infraestrutura</h2>
          <p className="reg-panel__intro">Marque o que o espaço oferece aos artistas e ao público.</p>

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
        <section className="reg-panel" aria-labelledby="reg-address-title">
          <h2 id="reg-address-title">Endereço</h2>
          <p className="reg-panel__intro">
            Informe o CEP para preencher Rua, Bairro, Cidade e Estado automaticamente pelo ViaCEP.
          </p>

          <div className="reg-grid reg-grid--address">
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
                  <span className={`reg-cep-status reg-cep-status--${cepStatus.type}`}>{cepStatus.message}</span>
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
            <FormField
              name="number"
              label="Número"
              required
              inputMode="numeric"
              value={form.number}
              onChange={handleChange}
              error={errors.number}
            />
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

          <div className="reg-map-block">
            <h3>Localização no mapa *</h3>
            <p className="reg-panel__intro">
              Clique no mapa para marcar o local exato ou arraste o pino. Também é possível digitar a latitude e a
              longitude.
            </p>

            <div className="reg-map-tools">
              <button type="button" className="btn-app btn-app--secondary" onClick={findAddressOnMap} disabled={searching}>
                <Icon name="search" size={16} />
                {searching ? "Buscando…" : "Localizar pelo endereço"}
              </button>
              <button type="button" className="btn-app btn-app--tertiary" onClick={clearPin} disabled={!hasPin && !form.lat && !form.lng}>
                Remover pino
              </button>
            </div>

            <LocationMap lat={hasPin ? mapLat : null} lng={hasPin ? mapLng : null} onPick={pickOnMap} />

            <p className="reg-map-message" role="status">
              {mapMessage}
            </p>

            <div className="reg-grid">
              <FormField
                name="lat"
                label="Latitude"
                required
                inputMode="decimal"
                value={form.lat}
                onChange={handleChange}
                error={errors.lat}
                placeholder="-21.123456"
              />
              <FormField
                name="lng"
                label="Longitude"
                required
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
        <section className="reg-panel" aria-labelledby="reg-contact-title">
          <h2 id="reg-contact-title">Canais de contato</h2>

          <div className="reg-grid">
            <FormField
              name="whatsapp"
              label="WhatsApp"
              required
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
              required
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
        <section className="reg-panel" aria-labelledby="reg-social-title">
          <h2 id="reg-social-title">Redes sociais</h2>
          <p className="reg-panel__intro">Opcional. Informe o @usuario ou o link do perfil.</p>

          {lists.socialMedias.status === "failed" && (
            <p className="reg-hint">
              Não foi possível carregar todas as redes.{" "}
              <button type="button" className="reg-text-button" onClick={() => setListAttempt(listAttempt + 1)}>
                Tentar novamente
              </button>
            </p>
          )}

          {socialOptions.length === 0 && lists.socialMedias.status !== "failed" && (
            <p className="reg-hint">{lists.socialMedias.status === "loading" ? "Carregando redes sociais…" : "Nenhuma rede social disponível."}</p>
          )}

          <div className="reg-grid">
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
        <div className="reg-actions">
          <p className={saveError ? "reg-actions__message reg-actions__message--error" : "reg-actions__message"} role="alert">
            {saveError || (dirty ? "Você tem um cadastro em andamento." : "")}
          </p>

          <div className="reg-actions__buttons">
            <Link to={LIST_PATH} className="btn-app btn-app--secondary" onClick={handleCancelClick}>
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Cadastrando…" : "Cadastrar estabelecimento"}
            </button>
          </div>
        </div>

        {/* Avisos para leitores de tela (foto adicionada ou removida) */}
        <p className="reg-sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
      </form>
    );
  }

  return (
    <div className="reg-page">
      {/* Faixa superior escura */}
      <header className="reg-hero">
        <div className="reg-container">
          <Link to={LIST_PATH} className="reg-back" onClick={handleCancelClick}>
            <Icon name="arrow-left" size={16} />
            Voltar para os estabelecimentos
          </Link>

          <h1>Cadastrar estabelecimento</h1>
          <p className="reg-hero__text">Preencha os dados do seu espaço. Os campos com * são obrigatórios.</p>
        </div>
      </header>

      {/* Conteúdo principal */}
      <div className="reg-content">
        <div className="reg-container">{content}</div>
      </div>

      {previewKey && (
        <ImagePreviewModal
          photos={gallery}
          activeKey={previewKey}
          onSelect={setPreviewKey}
          onRemove={removePhoto}
          onClose={() => setPreviewKey(null)}
        />
      )}
    </div>
  );
}

// Modal de pré-visualização em tamanho ampliado das fotos selecionadas.
function ImagePreviewModal({ photos, activeKey, onSelect, onRemove, onClose }) {
  const index = photos.findIndex((item) => item.key === activeKey);
  const photo = index >= 0 ? photos[index] : null;
  const hasMultiple = photos.length > 1;

  function goPrev() {
    if (!hasMultiple) return;
    const prevIndex = (index - 1 + photos.length) % photos.length;
    onSelect(photos[prevIndex].key);
  }

  function goNext() {
    if (!hasMultiple) return;
    const nextIndex = (index + 1) % photos.length;
    onSelect(photos[nextIndex].key);
  }

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft" && photos.length > 1) {
        onSelect(photos[(index - 1 + photos.length) % photos.length].key);
      } else if (event.key === "ArrowRight" && photos.length > 1) {
        onSelect(photos[(index + 1) % photos.length].key);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [index, photos, onClose, onSelect]);

  if (!photo) return null;

  return (
    <div
      className="reg-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Prévia da imagem ${photo.name}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="reg-lightbox__dialog">
        <header className="reg-lightbox__head">
          <div className="reg-lightbox__info">
            {index === 0 && <span className="reg-photo__tag reg-photo__tag--inline">Capa</span>}
            <strong className="reg-lightbox__name" title={photo.name}>
              {photo.name}
            </strong>
            <span className="reg-lightbox__meta">
              {index + 1} de {photos.length}
              {photo.file ? ` · ${formatBytes(photo.file.size)}` : ""}
            </span>
          </div>

          <button type="button" className="reg-lightbox__close" onClick={onClose} aria-label="Fechar prévia">
            <Icon name="x" size={20} />
          </button>
        </header>

        <div className="reg-lightbox__stage">
          {hasMultiple && (
            <button
              type="button"
              className="reg-lightbox__nav reg-lightbox__nav--prev"
              onClick={goPrev}
              aria-label="Foto anterior"
            >
              <Icon name="chevron-left" size={22} />
            </button>
          )}

          <img src={photo.url} alt={`Prévia ampliada de ${photo.name}`} className="reg-lightbox__img" />

          {hasMultiple && (
            <button
              type="button"
              className="reg-lightbox__nav reg-lightbox__nav--next"
              onClick={goNext}
              aria-label="Próxima foto"
            >
              <Icon name="chevron-right" size={22} />
            </button>
          )}
        </div>

        <footer className="reg-lightbox__foot">
          <button
            type="button"
            className="btn-app btn-app--tertiary reg-lightbox__danger"
            onClick={() => onRemove(photo.key)}
          >
            Remover esta foto
          </button>
          <button type="button" className="btn-app btn-app--secondary" onClick={onClose}>
            Fechar
          </button>
        </footer>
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
        className="reg-sr-only"
        type="file"
        accept={IMAGE_TYPES.join(",")}
        multiple
        onChange={handleChange}
        aria-describedby={describedBy}
      />
      <label
        htmlFor={id}
        className={dragging ? "reg-dropzone reg-dropzone--dragging" : "reg-dropzone"}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <Icon name="upload" size={28} />
        <span className="reg-dropzone__title">Escolher fotos ou arrastar até aqui</span>
        <span className="reg-dropzone__hint">
          {count} de {MAX_PHOTOS} fotos
        </span>
      </label>
    </>
  );
}
