import axios from "axios";
import { API_BASE, STORAGE_KEYS } from "./constants";

let currentSlug = null;

export function setSlug(slug) {
  currentSlug = slug;
}

export function clearSlug() {
  currentSlug = null;
}

const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  paramsSerializer: {
    serialize: (params) => {
      const usp = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (Array.isArray(v)) {
          for (const item of v) usp.append(k, String(item));
        } else if (v !== null && v !== undefined) {
          usp.append(k, String(v));
        }
      }
      return usp.toString();
    },
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (currentSlug) {
    config.headers["X-Restaurant-Slug"] = currentSlug;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 || status === 403) {
      const url = error.config?.url || "";
      if (!url.includes("/auth/login")) {
        const stored = localStorage.getItem(STORAGE_KEYS.USER);
        const user = stored ? JSON.parse(stored) : null;
        const slug = currentSlug || user?.slug || null;
        localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
        localStorage.removeItem(STORAGE_KEYS.USER);
        clearSlug();
        window.location.href = slug ? `/${slug}/login` : "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;
