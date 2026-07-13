import { createContext, useContext, useState, useCallback } from "react";
import api, { clearSlug } from "../api";
import { STORAGE_KEYS } from "../constants";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.USER);
    return stored ? JSON.parse(stored) : null;
  });

  const _saveUser = (data) => {
    const userData = {
      id_usuario: data.id_usuario, nombre: data.nombre,
      nombre_rol: data.nombre_rol, modulos_activos: data.modulos_activos,
      is_super_admin: data.is_super_admin || false,
      restaurante_id: data.restaurante_id,
      slug: data.slug || null,
      foto_perfil: data.foto_perfil || null,
      restaurant_nombre: data.restaurant_nombre || null,
      restaurant_logo_url: data.restaurant_logo_url || null,
    };
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(userData));
    setUser(userData);
  };

  const login = async (username, password, slug = null) => {
    const body = { username, password };
    if (slug) body.slug = slug;
    const { data } = await api.post("/auth/login", body);
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.access_token);
    _saveUser(data);
    return data;
  };

  const register = async (payload) => {
    await api.post("/auth/setup-admin", payload);
  };

  const updateProfile = useCallback((updates) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...updates };
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    clearSlug();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
