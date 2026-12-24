import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../services/api";
import { toSafeUrl } from "../utils/safeUrl";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
const STORAGE_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

function resolvePublicMediaUrl(path) {
  const raw = String(path ?? "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) {
    return toSafeUrl(raw);
  }
  const clean = raw.replace(/^\/+/, "");
  return `${STORAGE_ORIGIN}/storage/${clean}`;
}

const DEFAULT_SITE_SETTINGS = {
  hero_title: "A ponte entre seu talento e quem precisa dele.",
  hero_subtitle:
    "Descubra eventos, artistas e espaços culturais perto de si — sem precisar de criar conta.",
  contact_email: "contato@cenaviva.com.br",
  contact_phone: "(14) 0000-0000",
  about_title: "Conectando talentos e fortalecendo a cultura",
  about_us: "",
  site_logo: "",
  hero_image: "",
  about_image_1: "",
  about_image_2: "",
  about_image_3: "",
};

const SiteSettingsContext = createContext({
  settings: DEFAULT_SITE_SETTINGS,
  rawSettings: {},
  teamMembers: [],
  loaded: false,
  refreshSettings: async () => {},
  resolveImage: resolvePublicMediaUrl,
});

export function SiteSettingsProvider({ children }) {
  const [rawSettings, setRawSettings] = useState({});
  const [teamMembers, setTeamMembers] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const loadAll = useCallback(async (signal) => {
    try {
      const [settingsRes, teamRes] = await Promise.allSettled([
        api.get("/settings", { signal }),
        api.get("/team-members", { signal }),
      ]);

      if (settingsRes.status === "fulfilled") {
        const data = settingsRes.value?.data?.data;
        if (data && typeof data === "object" && !Array.isArray(data)) {
          setRawSettings(data);
        }
      }

      if (teamRes.status === "fulfilled") {
        const list = teamRes.value?.data?.data;
        setTeamMembers(Array.isArray(list) ? list : []);
      }
    } finally {
      if (!signal?.aborted) {
        setLoaded(true);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const refreshSettings = useCallback(async () => {
    await loadAll();
  }, [loadAll]);

  const settings = {
    ...DEFAULT_SITE_SETTINGS,
    ...Object.fromEntries(
      Object.entries(rawSettings).filter(
        ([, value]) => value !== null && value !== undefined && String(value).trim() !== ""
      )
    ),
  };

  return (
    <SiteSettingsContext.Provider
      value={{
        settings,
        rawSettings,
        teamMembers,
        loaded,
        refreshSettings,
        resolveImage: resolvePublicMediaUrl,
      }}
    >
      {children}
    </SiteSettingsContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
