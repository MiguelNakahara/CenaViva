/**
 * Permite apenas URLs externas seguras (http/https), bloqueando esquemas
 * perigosos como javascript: ou data:.
 */
export function toSafeUrl(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return "";

  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return "";
  } catch {
    return "";
  }
}

export function toSafeHref(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  if (/^(mailto:|tel:)/i.test(value)) return value;
  return toSafeUrl(value);
}
