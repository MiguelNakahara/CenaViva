import { toSafeUrl } from "../../utils/safeUrl";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
const STORAGE_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export function resolveMediaUrl(path) {
  const raw = String(path ?? "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) {
    return toSafeUrl(raw);
  }
  const clean = raw.replace(/^\/+/, "");
  return `${STORAGE_ORIGIN}/storage/${clean}`;
}

export function getStoredAdminUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null") || {};
  } catch {
    return {};
  }
}

export function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export function getFirstName(name) {
  const trimmed = String(name ?? "").trim();
  if (!trimmed) return "Admin";
  return trimmed.split(/\s+/)[0];
}

export function getInitials(name) {
  const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const STATUS_META = {
  active: { label: "Ativo", tone: "active" },
  review: { label: "Em revisão", tone: "review" },
  suspended: { label: "Suspenso", tone: "suspended" },
};

export function getStatusMeta(status) {
  const key = String(status ?? "active").toLowerCase();
  return STATUS_META[key] || { label: key || "Ativo", tone: "active" };
}

export const USER_TYPE_LABELS = {
  artist: "Artista",
  venue: "Estabelecimento",
  customer: "Cliente",
};

export function getUserTypeLabel(type) {
  const key = String(type ?? "").toLowerCase();
  return USER_TYPE_LABELS[key] || "Usuário";
}

export function formatShortDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });
}

export function formatDateTimeShort(value) {
  if (!value) return "A definir";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "A definir";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return "Gratuito";
  return num.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function extractArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  return [];
}
