import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../../services/api";
import "./EditProfile.css";

const PROFILE_PATH = "/profile";
const FORGOT_PASSWORD_PATH = "/forgot-password";
const LOGIN_PATH = "/login";

function getProfileUrl(userId) {
  return `/users/${userId}`;
}

function getUpdateProfileUrl(userId) {
  return `/users/${userId}`;
}

const CATEGORIES_URL = "/categories/artist";

const MAX_PHOTO_SIZE_MB = 2;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

function getStoredUserId() {
  try {
    return JSON.parse(localStorage.getItem("user"))?.id ?? null;
  } catch {
    return null;
  }
}

const ICONS = {
  "arrow-left": (
    <>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </>
  ),
  camera: (
    <>
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </>
  ),
  lock: (
    <>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
  check: (
    <>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </>
  ),
};

function Icon({ name, size = 18 }) {
  return (
    <svg
      className="edt-icon"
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

const TYPE_BY_VALUE = {
  owner: "owner",
  dono: "owner",
  proprietario: "owner",
  proprietário: "owner",
  establishment: "owner",
  establishment_owner: "owner",
  estabelecimento: "owner",
  venue: "owner",

  artist: "artist",
  artista: "artist",

  user: "user",
  usuario: "user",
  usuário: "user",
  visitor: "user",
  visitante: "user",
  customer: "user",
  client: "user",
};

function getUserTypeKey(type) {
  const value = String(type ?? "")
    .toLowerCase()
    .trim()
    .replaceAll(" ", "_");

  return TYPE_BY_VALUE[value] ?? "other";
}

const EMPTY_FORM = {
  name: "",
  email: "",
  birthDate: "",
  whatsapp: "",
  businessPhone: "",
  website: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
  zipCode: "",
  categoryIds: [],
};

const STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

function onlyDigits(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function maskPhone(value) {
  const digits = onlyDigits(value).slice(0, 11);

  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function maskZipCode(value) {
  const digits = onlyDigits(value).slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function formatStoredZipCode(value) {
  const digits = onlyDigits(value);
  if (!digits) return "";
  const padded = digits.length <= 8 ? digits.padStart(8, "0") : digits.slice(0, 8);
  return maskZipCode(padded);
}

const INPUT_MASKS = {
  whatsapp: maskPhone,
  businessPhone: maskPhone,
  zipCode: maskZipCode,
};

function maskCpf(digits) {
  if (digits.length !== 11) return digits ? "•".repeat(digits.length) : "";
  return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
}

function formatCnpj(digits) {
  if (digits.length !== 14) return digits;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

function formatPhoneForInput(value) {
  let digits = onlyDigits(value);
  if (digits.startsWith("55") && digits.length > 11) digits = digits.slice(2);
  return maskPhone(digits);
}

function getToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function normalizeWebsite(value) {
  const url = value.trim();
  if (!url) return "";
  return url.startsWith("http") ? url : `https://${url}`;
}

function isValidWebsite(value) {
  try {
    const url = new URL(normalizeWebsite(value));
    const isHttp = url.protocol === "http:" || url.protocol === "https:";
    return isHttp && url.hostname.includes(".");
  } catch {
    return false;
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateForm(form, { hasBusinessData, isArtist, categoriesTouched }) {
  const errors = {};

  if (form.name.trim().length < 2) {
    errors.name = "Informe seu nome completo.";
  }

  if (!form.email.trim()) {
    errors.email = "Informe seu e-mail.";
  } else if (!EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = "Informe um e-mail válido, como nome@exemplo.com.";
  }

  if (!form.birthDate) {
    errors.birthDate = "Informe sua data de nascimento.";
  } else if (form.birthDate > getToday()) {
    errors.birthDate = "A data de nascimento não pode ser no futuro.";
  } else if (form.birthDate < "1900-01-01") {
    errors.birthDate = "Informe uma data de nascimento válida.";
  }

  if (hasBusinessData) {
    if (onlyDigits(form.whatsapp) && onlyDigits(form.whatsapp).length < 10) {
      errors.whatsapp = "Informe o número com DDD, como (14) 99999-9999.";
    }
    if (onlyDigits(form.businessPhone) && onlyDigits(form.businessPhone).length < 10) {
      errors.businessPhone = "Informe o número com DDD, como (14) 3333-4444.";
    }
    if (form.website.trim() && !isValidWebsite(form.website)) {
      errors.website = "Informe um endereço válido, como www.meusite.com.br.";
    }
  }

  if (isArtist) {
    if (!form.street.trim()) errors.street = "Informe a rua.";
    if (!form.city.trim()) errors.city = "Informe a cidade.";
    if (!form.state) errors.state = "Selecione o estado.";
    if (form.zipCode && onlyDigits(form.zipCode).length !== 8) {
      errors.zipCode = "O CEP precisa ter 8 números.";
    }
    if (categoriesTouched && form.categoryIds.length === 0) {
      errors.categories = "Selecione pelo menos uma categoria.";
    }
  }

  return errors;
}

function pick(object, keys) {
  for (const key of keys) {
    const value = object[key];
    if (value !== undefined && value !== null && value !== "") return value;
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

function getPhotoUrl(image) {
  const path = typeof image === "string" ? image : (image?.url ?? image?.path ?? image?.image_url);
  if (!path) return "";

  if (/^(https?:|data:|blob:)/i.test(path)) return path;

  const cleanPath = String(path).replace(/^\/+/, "");
  const storagePath = cleanPath.startsWith("storage/") ? cleanPath : `storage/${cleanPath}`;
  return `${API_ORIGIN}/${storagePath}`;
}

function getCategoryIds(list) {
  if (!Array.isArray(list)) return [];

  const ids = [];
  for (const item of list) {
    const id = typeof item === "object" ? item?.id : item;
    if (id !== undefined && id !== null && id !== "") ids.push(id);
  }
  return ids;
}

function formatProfileForForm(responseData) {
  let raw = responseData?.data ?? responseData;
  if (Array.isArray(raw)) raw = raw[0];
  if (!raw) return null;

  const rawAddress = Array.isArray(raw.address) ? raw.address[0] : raw.address;
  const address = rawAddress && typeof rawAddress === "object" ? rawAddress : {};

  const birthDate = String(pick(raw, ["birth_date", "birthdate", "date_of_birth"])).slice(0, 10);

  return {
    typeKey: getUserTypeKey(pick(raw, ["type", "user_type", "role"])),
    cpfMasked: maskCpf(onlyDigits(pick(raw, ["cpf"]))),
    cnpj: formatCnpj(onlyDigits(pick(raw, ["cnpj"]))),
    photoUrl: getPhotoUrl(pick(raw, ["profile_image", "profile_photo", "avatar", "photo", "image"])),

    form: {
      name: String(pick(raw, ["name", "full_name"])).trim(),
      email: String(pick(raw, ["email"])).trim(),
      birthDate: /^\d{4}-\d{2}-\d{2}$/.test(birthDate) ? birthDate : "",
      whatsapp: formatPhoneForInput(pick(raw, ["whatsapp", "whatsapp_number"])),
      businessPhone: formatPhoneForInput(pick(raw, ["business_phone", "commercial_phone", "phone"])),
      website: String(pick(raw, ["website", "site"])),
      street: String(address.street ?? ""),
      number: String(address.number ?? address.pivot?.number ?? ""),
      complement: String(address.complement ?? address.pivot?.complement ?? ""),
      neighborhood: String(address.neighborhood ?? ""),
      city: String(address.city ?? ""),
      state: String(address.abbreviation_state ?? address.state ?? "").toUpperCase(),
      zipCode: formatStoredZipCode(address.postal_code ?? address.zip_code ?? ""),
      categoryIds: getCategoryIds(raw.categories),
    },
  };
}

function buildFormData(form, initialForm, { hasBusinessData, isArtist, categoriesTouched, photoFile }) {
  const data = new FormData();
  data.append("_method", "PUT");

  data.append("name", form.name.trim());
  data.append("email", form.email.trim());
  data.append("birth_date", form.birthDate);

  if (hasBusinessData) {
    data.append("whatsapp", onlyDigits(form.whatsapp));
    data.append("business_phone", onlyDigits(form.businessPhone));
    data.append("website", normalizeWebsite(form.website));
  }

  if (isArtist) {
    const addressKeys = ["street", "number", "complement", "neighborhood", "city", "state", "zipCode"];
    const addressChanged = addressKeys.some(
      (key) => String(form[key] ?? "").trim() !== String(initialForm?.[key] ?? "").trim(),
    );
    const hasAddressData =
      onlyDigits(form.zipCode).length === 8 ||
      Boolean(form.street.trim() || form.city.trim() || form.neighborhood.trim() || form.state);

    if (addressChanged && hasAddressData) {
      if (form.street.trim()) data.append("address[street]", form.street.trim());
      if (form.number.trim()) data.append("address[number]", form.number.trim());
      if (form.complement.trim()) data.append("address[complement]", form.complement.trim());
      if (form.neighborhood.trim()) data.append("address[neighborhood]", form.neighborhood.trim());
      if (form.city.trim()) data.append("address[city]", form.city.trim());
      if (form.state) data.append("address[state]", form.state);
      if (onlyDigits(form.zipCode).length === 8) data.append("address[zip_code]", onlyDigits(form.zipCode));
    }

    if (categoriesTouched) {
      for (const id of form.categoryIds) data.append("categories[]", id);
    }
  }

  if (photoFile) data.append("profile_image", photoFile);

  return data;
}

const SERVER_FIELD_TO_FORM_FIELD = {
  name: "name",
  email: "email",
  birth_date: "birthDate",
  whatsapp: "whatsapp",
  business_phone: "businessPhone",
  website: "website",
  "address.street": "street",
  "address.number": "number",
  "address.complement": "complement",
  "address.neighborhood": "neighborhood",
  "address.city": "city",
  "address.state": "state",
  "address.zip_code": "zipCode",
  categories: "categories",
  profile_image: "photo",
};

function readServerErrors(serverErrors) {
  const fieldErrors = {};
  let otherMessage = "";

  for (const [serverField, messages] of Object.entries(serverErrors ?? {})) {
    const message = Array.isArray(messages) ? messages[0] : String(messages);
    const formField = SERVER_FIELD_TO_FORM_FIELD[serverField];

    if (formField) {
      fieldErrors[formField] = message;
    } else if (!otherMessage) {
      otherMessage = message;
    }
  }

  return { fieldErrors, otherMessage };
}

function getErrorType(error) {
  const code = error?.response?.status;

  if (code === 404) return "notfound";
  if (code === 401) return "session";
  return "network";
}

const ERROR_MESSAGES = {
  notfound: {
    title: "Perfil não encontrado",
    text: "Não encontramos os dados da sua conta.",
  },
  session: {
    title: "Sua sessão expirou",
    text: "Entre novamente para editar o seu perfil.",
  },
  network: {
    title: "Não foi possível carregar o seu perfil",
    text: "Verifique sua conexão e tente novamente.",
  },
};

function getInitials(name) {
  const words = String(name ?? "").trim().split(" ").filter(Boolean);
  if (words.length === 0) return "?";

  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}

function FormField({ name, label, value, onChange, error, hint, required, readOnly, wide, options, ...inputProps }) {
  const id = `edt-${name}`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const describedBy = [hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined;

  const className = ["edt-field", wide ? "edt-field--wide" : "", readOnly ? "edt-field--readonly" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={className}>
      <label htmlFor={id}>
        {label}
        {required && (
          <span className="edt-required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>

      {options ? (
        <select
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          aria-required={required || undefined}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
        >
          <option value="">Selecione</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <div className="edt-input-wrap">
          <input
            id={id}
            name={name}
            value={value}
            onChange={onChange}
            readOnly={readOnly}
            aria-required={required || undefined}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={describedBy}
            {...inputProps}
          />
          {readOnly && <Icon name="lock" size={16} />}
        </div>
      )}

      {hint && (
        <p id={hintId} className="edt-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="edt-error">
          {error}
        </p>
      )}
    </div>
  );
}

function Avatar({ src, name }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return <img className="edt-avatar" src={src} alt={`Foto de perfil de ${name}`} onError={() => setFailed(true)} />;
  }

  return (
    <div className="edt-avatar edt-avatar--initials" aria-hidden="true">
      {getInitials(name)}
    </div>
  );
}

function CategoriesField({ selectedIds, onToggle, error }) {
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadOptions() {
      setLoading(true);
      setFailed(false);

      try {
        const response = await api.get(CATEGORIES_URL, { signal: controller.signal });
        if (controller.signal.aborted) return;

        const list = Array.isArray(response.data) ? response.data : (response.data?.data ?? []);

        const normalized = list.map((item) =>
          typeof item === "string"
            ? { id: item, name: item }
            : { id: item?.id ?? item?.name, name: item?.name ?? item?.title ?? "" },
        );
        setOptions(normalized.filter((option) => option.name));
      } catch (requestError) {
        if (
          controller.signal.aborted ||
          requestError?.code === "ERR_CANCELED" ||
          requestError?.name === "CanceledError" ||
          requestError?.name === "AbortError"
        ) {
          return;
        }
        console.error("Falha ao carregar as categorias:", requestError);
        setFailed(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadOptions();

    return () => {
      controller.abort();
    };
  }, [attempt]);

  const selectedKeys = selectedIds.map(String);

  let body;

  if (loading) {
    body = (
      <p className="edt-muted" role="status">
        Carregando categorias…
      </p>
    );
  } else if (failed) {
    body = (
      <div className="edt-inline-message" role="alert">
        <p>Não foi possível carregar as categorias.</p>
        <button type="button" className="btn-app btn-app--secondary" onClick={() => setAttempt(attempt + 1)}>
          Tentar novamente
        </button>
      </div>
    );
  } else if (options.length === 0) {
    body = <p className="edt-muted">Nenhuma categoria disponível no momento.</p>;
  } else {
    body = (
      <fieldset className="edt-fieldset" aria-describedby={error ? "edt-categories-error" : undefined}>
        <legend className="edt-sr-only">Selecione as suas categorias</legend>

        <div className="edt-chips">
          {options.map((option) => (
            <label key={option.id} className="edt-chip">
              <input
                type="checkbox"
                checked={selectedKeys.includes(String(option.id))}
                onChange={() => onToggle(option.id)}
              />
              <span>{option.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <div>
      {body}
      {error && (
        <p id="edt-categories-error" className="edt-error">
          {error}
        </p>
      )}
    </div>
  );
}

function ErrorMessage({ errorType, onRetry }) {
  const message = ERROR_MESSAGES[errorType];

  return (
    <div className="edt-message" role="alert">
      <div className="edt-message__icon">
        <Icon name="alert" size={28} />
      </div>
      <h2>{message.title}</h2>
      <p>{message.text}</p>

      {(errorType === "network" || errorType === "session") && (
        <div className="edt-message__actions">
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

function LoadingSkeleton() {
  return (
    <div role="status">
      <span className="edt-sr-only">Carregando o formulário…</span>

      <div className="edt-form" aria-hidden="true">
        <div className="edt-skeleton edt-skeleton--photo" />
        <div className="edt-skeleton edt-skeleton--panel" />
        <div className="edt-skeleton edt-skeleton--panel" />
      </div>
    </div>
  );
}

export default function EditProfile() {
  const userId = getStoredUserId();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [requestError, setRequestError] = useState("");
  const [attempt, setAttempt] = useState(0);

  const [form, setForm] = useState(EMPTY_FORM);
  const [initialForm, setInitialForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [categoriesTouched, setCategoriesTouched] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (!userId) return undefined;

    let ignore = false;

    async function loadProfile() {
      setLoading(true);
      setRequestError("");

      try {
        const response = await api.get(getProfileUrl(userId));
        if (ignore) return;

        const data = formatProfileForForm(response.data);
        if (data) {
          setProfile(data);
          setForm(data.form);
          setInitialForm(data.form);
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

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm) || photoFile !== null;

  useEffect(() => {
    if (!isDirty) return undefined;

    function warnBeforeLeaving(event) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [isDirty]);

  const errorType = userId ? requestError : "session";
  const isLoading = userId ? loading : false;

  const isOwner = profile?.typeKey === "owner";
  const isArtist = profile?.typeKey === "artist";
  const hasBusinessData = isOwner || isArtist;

  const avatarSrc = photoPreview || profile?.photoUrl || "";

  function focusField(name) {
    document.getElementById(`edt-${name}`)?.focus();
  }

  function handleChange(event) {
    const { name, value } = event.target;
    const mask = INPUT_MASKS[name];

    setForm({ ...form, [name]: mask ? mask(value) : value });
    setErrors({ ...errors, [name]: "" });
    setSaveError("");
    setSaved(false);
  }

  function handleToggleCategory(id) {
    const key = String(id);
    const alreadySelected = form.categoryIds.map(String).includes(key);

    const categoryIds = alreadySelected
      ? form.categoryIds.filter((item) => String(item) !== key)
      : [...form.categoryIds, id];

    setForm({ ...form, categoryIds });
    setCategoriesTouched(true);
    setErrors({ ...errors, categories: "" });
    setSaveError("");
    setSaved(false);
  }

  function handlePhotoChange(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setErrors({ ...errors, photo: "Escolha uma imagem nos formatos JPG, PNG ou WebP." });
      return;
    }

    if (file.size > MAX_PHOTO_SIZE_MB * 1024 * 1024) {
      setErrors({ ...errors, photo: `A imagem deve ter no máximo ${MAX_PHOTO_SIZE_MB} MB.` });
      return;
    }

    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setErrors({ ...errors, photo: "" });
    setSaveError("");
    setSaved(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaved(false);
    setSaveError("");

    const options = { hasBusinessData, isArtist, categoriesTouched, photoFile };

    const newErrors = validateForm(form, options);
    const invalidFields = Object.keys(newErrors);

    if (invalidFields.length > 0) {
      setErrors(newErrors);
      setSaveError("Revise os campos destacados.");
      focusField(invalidFields[0]);
      return;
    }

    setSubmitting(true);

    try {
      const response = await api.post(getUpdateProfileUrl(userId), buildFormData(form, initialForm, options));

      const updated = formatProfileForForm(response.data);
      if (updated) {
        setProfile(updated);
        setForm(updated.form);
        setInitialForm(updated.form);
      } else {
        setInitialForm(form);
      }

      if (response.data?.user) {
        const userObj = response.data.user;
        try {
          const prevUser = JSON.parse(localStorage.getItem("user") || "{}");
          localStorage.setItem("user", JSON.stringify({
            id: userObj.id,
            name: userObj.name,
            user_type: userObj.user_type,
            profile_image: userObj.profile_image ?? null,
            is_admin: Boolean(userObj.is_admin ?? prevUser?.is_admin),
          }));
          window.dispatchEvent(new Event("auth-changed"));
        } catch {
          // ignore
        }
      }

      setErrors({});
      setCategoriesTouched(false);
      setPhotoFile(null);
      setPhotoPreview("");
      setSaved(true);
    } catch (error) {
      console.error("Falha ao salvar o perfil:", error);
      const code = error?.response?.status;

      if (code === 422) {
        const { fieldErrors, otherMessage } = readServerErrors(error.response.data?.errors);
        setErrors(fieldErrors);
        setSaveError(otherMessage || "Revise os campos destacados.");
        const firstField = Object.keys(fieldErrors)[0];
        if (firstField) focusField(firstField);
      } else if (code === 401) {
        setSaveError("Sua sessão expirou. Entre novamente para salvar.");
      } else {
        setSaveError("Não foi possível salvar agora. Verifique sua conexão e tente novamente.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  let content = null;

  if (isLoading) {
    content = <LoadingSkeleton />;
  } else if (errorType) {
    content = <ErrorMessage errorType={errorType} onRetry={() => setAttempt(attempt + 1)} />;
  } else if (profile) {
    content = (
      <form className="edt-form" onSubmit={handleSubmit} noValidate>
        <section className="edt-panel" aria-labelledby="edt-photo-title">
          <h2 id="edt-photo-title">Foto de perfil</h2>

          <div className="edt-photo">
            <Avatar key={avatarSrc} src={avatarSrc} name={form.name} />

            <div className="edt-photo__info">
              <input
                id="edt-photo"
                className="edt-sr-only"
                type="file"
                accept={ALLOWED_PHOTO_TYPES.join(",")}
                onChange={handlePhotoChange}
                aria-describedby="edt-photo-hint"
              />
              <label htmlFor="edt-photo" className="btn-app btn-app--secondary">
                <Icon name="camera" size={16} />
                Alterar foto
              </label>

              <p id="edt-photo-hint" className="edt-hint">
                JPG, PNG ou WebP, até {MAX_PHOTO_SIZE_MB} MB.
              </p>
              {photoFile && (
                <p className="edt-hint">Nova foto escolhida. Clique em “Salvar alterações” para confirmar.</p>
              )}
              {errors.photo && (
                <p className="edt-error" role="alert">
                  {errors.photo}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="edt-panel" aria-labelledby="edt-personal-title">
          <h2 id="edt-personal-title">Dados pessoais</h2>

          <div className="edt-grid">
            <FormField
              name="name"
              label="Nome completo"
              required
              wide
              value={form.name}
              onChange={handleChange}
              error={errors.name}
              autoComplete="name"
            />
            <FormField
              name="email"
              label="E-mail"
              required
              type="email"
              value={form.email}
              onChange={handleChange}
              error={errors.email}
              autoComplete="email"
            />
            <FormField
              name="birthDate"
              label="Data de nascimento"
              required
              type="date"
              max={getToday()}
              value={form.birthDate}
              onChange={handleChange}
              error={errors.birthDate}
              autoComplete="bday"
            />
            <FormField
              name="cpf"
              label="CPF"
              readOnly
              value={profile.cpfMasked}
              placeholder="Não informado"
              hint="Validado no cadastro. Não pode ser alterado por aqui."
            />
          </div>
        </section>

        {hasBusinessData && (
          <section className="edt-panel" aria-labelledby="edt-contact-title">
            <h2 id="edt-contact-title">Contato e dados profissionais</h2>

            <div className="edt-grid">
              <FormField
                name="whatsapp"
                label="WhatsApp"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(14) 99999-9999"
                value={form.whatsapp}
                onChange={handleChange}
                error={errors.whatsapp}
              />
              <FormField
                name="businessPhone"
                label="Telefone comercial"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(14) 3333-4444"
                value={form.businessPhone}
                onChange={handleChange}
                error={errors.businessPhone}
              />
              <FormField
                name="website"
                label="Site"
                inputMode="url"
                autoComplete="url"
                placeholder="www.meusite.com.br"
                value={form.website}
                onChange={handleChange}
                error={errors.website}
              />
              <FormField
                name="cnpj"
                label={isArtist ? "CNPJ (se tiver)" : "CNPJ"}
                readOnly
                value={profile.cnpj}
                placeholder="Não informado"
                hint="Validado no cadastro. Não pode ser alterado por aqui."
              />
            </div>
          </section>
        )}

        {isArtist && (
          <section className="edt-panel" aria-labelledby="edt-address-title">
            <h2 id="edt-address-title">Endereço</h2>

            <div className="edt-grid">
              <FormField
                name="street"
                label="Rua"
                required
                wide
                autoComplete="address-line1"
                value={form.street}
                onChange={handleChange}
                error={errors.street}
              />
              <FormField
                name="number"
                label="Número"
                value={form.number}
                onChange={handleChange}
                error={errors.number}
              />
              <FormField
                name="complement"
                label="Complemento"
                autoComplete="address-line2"
                value={form.complement}
                onChange={handleChange}
                error={errors.complement}
              />
              <FormField
                name="neighborhood"
                label="Bairro"
                value={form.neighborhood}
                onChange={handleChange}
                error={errors.neighborhood}
              />
              <FormField
                name="city"
                label="Cidade"
                required
                autoComplete="address-level2"
                value={form.city}
                onChange={handleChange}
                error={errors.city}
              />
              <FormField
                name="state"
                label="Estado"
                required
                options={STATES}
                value={form.state}
                onChange={handleChange}
                error={errors.state}
              />
              <FormField
                name="zipCode"
                label="CEP"
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="00000-000"
                value={form.zipCode}
                onChange={handleChange}
                error={errors.zipCode}
              />
            </div>
          </section>
        )}

        {isArtist && (
          <section className="edt-panel" aria-labelledby="edt-categories-title">
            <h2 id="edt-categories-title">Categorias</h2>

            <CategoriesField
              selectedIds={form.categoryIds}
              onToggle={handleToggleCategory}
              error={errors.categories}
            />
          </section>
        )}

        <section className="edt-panel" aria-labelledby="edt-password-title">
          <h2 id="edt-password-title">Senha</h2>

          <p className="edt-panel__text">Para trocar a sua senha, use a opção de recuperação de senha.</p>
          <Link to={FORGOT_PASSWORD_PATH} className="edt-link">
            Esqueci minha senha
          </Link>
        </section>

        <div className="edt-actions">
          <p className="edt-actions__message" data-kind={saveError ? "error" : saved ? "success" : ""} role="status">
            {saveError && (
              <>
                <Icon name="alert" size={16} />
                {saveError}
              </>
            )}
            {!saveError && saved && (
              <>
                <Icon name="check" size={16} />
                Alterações salvas.
              </>
            )}
          </p>

          <div className="edt-actions__buttons">
            <Link to={PROFILE_PATH} className="btn edt-cancel">
              {saved && !isDirty ? "Voltar ao perfil" : "Cancelar"}
            </Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Salvando…" : "Salvar alterações"}
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="edt-page">
      <header className="edt-hero">
        <div className="edt-container">
          <Link to={PROFILE_PATH} className="edt-back">
            <Icon name="arrow-left" size={16} />
            Voltar para o perfil
          </Link>

          <h1>Editar perfil</h1>
          <p>
            Atualize suas informações. Os campos marcados com{" "}
            <span className="edt-required" aria-hidden="true">
              *
            </span>
            <span className="edt-sr-only">asterisco</span> são obrigatórios.
          </p>
        </div>
      </header>

      <div className="edt-content" aria-busy={isLoading}>
        <div className="edt-container">{content}</div>
      </div>
    </div>
  );
}