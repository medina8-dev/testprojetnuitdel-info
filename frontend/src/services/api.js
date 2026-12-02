import axios from "axios";

const STORAGE_KEYS = {
  ACCESS: "explorer_assist_access",
  REFRESH: "explorer_assist_refresh",
  USER: "explorer_assist_user",
};

const baseURL = import.meta.env.VITE_API_URL || "/api";

// Instance Axios unique, réutilisée par toutes les pages
const api = axios.create({
  baseURL,
  timeout: 12000,
});

export function getStoredTokens() {
  return {
    access: localStorage.getItem(STORAGE_KEYS.ACCESS),
    refresh: localStorage.getItem(STORAGE_KEYS.REFRESH),
  };
}

export function setStoredSession({ access, refresh, user }) {
  if (access) localStorage.setItem(STORAGE_KEYS.ACCESS, access);
  if (refresh) localStorage.setItem(STORAGE_KEYS.REFRESH, refresh);
  if (user) localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
}

export function clearStoredSession() {
  localStorage.removeItem(STORAGE_KEYS.ACCESS);
  localStorage.removeItem(STORAGE_KEYS.REFRESH);
  localStorage.removeItem(STORAGE_KEYS.USER);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function extractApiError(error, fallback = "Erreur de communication avec le serveur.") {
  if (!error) return fallback;
  if (!error.response) {
    return navigator.onLine
      ? "Serveur Django inaccessible. Vérifiez que le backend est démarré."
      : "Mode hors connexion actif : impossible de joindre le serveur.";
  }
  const data = error.response.data;
  if (typeof data === "string") return data;
  if (data?.detail) return data.detail;
  if (typeof data === "object") {
    const firstKey = Object.keys(data)[0];
    const val = data[firstKey];
    if (Array.isArray(val) && val.length > 0) return `${firstKey} : ${val[0]}`;
    if (typeof val === "string") return `${firstKey} : ${val}`;
  }
  return fallback;
}

// Injection automatique du JWT sur chaque requête sortante
api.interceptors.request.use((config) => {
  const { access } = getStoredTokens();
  if (access && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${access}`;
  }
  return config;
});

// Renouvellement automatique du jeton expiré (401)
let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthEndpoint =
      originalRequest?.url?.includes("/auth/token/") ||
      originalRequest?.url?.includes("/auth/register/");

    if (error.response?.status === 401 && !originalRequest?._retry && !isAuthEndpoint) {
      const { refresh } = getStoredTokens();
      if (!refresh) {
        clearStoredSession();
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${baseURL}/auth/token/refresh/`, { refresh })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const { data } = await refreshPromise;
        setStoredSession({ access: data.access, refresh: data.refresh });
        originalRequest.headers.Authorization = `Bearer ${data.access}`;
        return api(originalRequest);
      } catch (refreshError) {
        clearStoredSession();
        window.dispatchEvent(new CustomEvent("explorer-assist:session-expired"));
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
