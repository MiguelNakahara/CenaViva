import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Injeta automaticamente o token de autenticação caso o usuário esteja logado
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data instanceof FormData && config.headers) {
      if (typeof config.headers.delete === 'function') {
        config.headers.delete('Content-Type');
      } else {
        delete config.headers['Content-Type'];
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const PUBLIC_PATHS = new Set(['/', '/about-us', '/contact', '/login', '/register', '/forgot-password', '/reset-password', '/terms-of-use', '/privacy']);

function isPublicPath(pathname) {
  if (PUBLIC_PATHS.has(pathname)) return true;
  // Portfólio de artista (/portfolios/:id) é público, mas edição não
  return /^\/portfolios\/\d+\/?$/.test(pathname);
}

// Trata expiração de sessão (401) limpando token e dados locais mínimos
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = String(error.config?.url || '');
      const isAuthEndpoint =
        requestUrl.includes('/login') || requestUrl.includes('/auth/google');

      if (!isAuthEndpoint) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');

        if (typeof window !== 'undefined' && !isPublicPath(window.location.pathname)) {
          window.location.assign('/login');
        }
      }
    }
    return Promise.reject(error);
  }
);

export { api };
export default api;
