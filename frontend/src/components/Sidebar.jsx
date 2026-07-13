import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useRestaurant } from "../context/RestaurantContext";
import { useTheme } from "../context/ThemeContext";
import { API_BASE } from "../constants";
import api from "../api";

const SUPER_NAV = [
  { key: "dashboard", label: "Consola", path: "/superadmin/dashboard", icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { key: "superadmin", label: "Restaurantes", path: "/superadmin/clientes", icon: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" },
  { key: "solicitudes", label: "Solicitudes", path: "/superadmin/solicitudes", icon: "M22 12h-4l-3 9L9 3l-3 9H2" },
  { key: "facturacion-saas", label: "Facturación SaaS", path: "/superadmin/facturacion-saas", icon: "M20 4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V6a2 2 0 00-2-2zm0 0l-8 5-8-5" },
];

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", path: "/dashboard", icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" },
  { key: "mesas", label: "Mesas", path: "/mesas", icon: "M3 10h18M3 14h18M3 18h18M3 6h18", moduleKey: "modulo_mesas" },
  { key: "pedidos", label: "Pedidos", path: "/pedidos", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01", moduleKey: "modulo_pedidos" },
  { key: "menu", label: "Insumos", path: "/menu", icon: "M4 6h16M4 10h16M4 14h16M4 18h16" },
  { key: "gestion-menu", label: "Gestión Menú", path: "/gestion-menu", icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" },
  { key: "mi-perfil", label: "Mi Perfil", path: "/mi-perfil", icon: "M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 3a4 4 0 100 8 4 4 0 000-8z" },
  { key: "facturacion", label: "Facturación", path: "/facturacion", icon: "M9 14l6-6m-5.5.5h.01M14.5 9.5h.01M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z", moduleKey: "modulo_facturacion" },
  { key: "auditoria", label: "Auditoría", path: "/admin/auditoria", icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z", moduleKey: "modulo_auditoria" },
  { key: "perfil-restaurante", label: "Perfil del Rest.", path: "/restaurante/perfil", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
  { key: "gastos", label: "Gastos", path: "/gastos", icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
  { key: "usuarios", label: "Usuarios", path: "/usuarios", icon: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" },
  { key: "activar-modulos", label: "Activar Módulos", path: "/activar-modulos", icon: "M12 6v6m0 0v6m0-6h6m-6 0H6" },
  { key: "domicilios", label: "Domicilios", path: null, icon: "M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10l2-1m0 0l2 1m-2-1v10a1 1 0 002 0V16m0 0l2 1m-2-1v10a1 1 0 002 0V16m0 0l2 1m-2-1v10a1 1 0 002 0V16", moduleKey: "modulo_domicilios", premium: true },
  { key: "crm", label: "Campañas y Fechas", path: "/campanas", icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z", moduleKey: "modulo_fidelizacion_crm" },
  { key: "clientes", label: "Clientes", path: "/clientes", icon: "M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75", moduleKey: "modulo_fidelizacion_crm" },
];

const VISIBLE_KEYS = {
  Propietario: new Set([
    "dashboard", "mesas", "pedidos", "menu", "mi-perfil",
    "facturacion", "auditoria", "perfil-restaurante",
    "usuarios", "activar-modulos", "domicilios", "crm", "clientes",
    "gestion-menu", "gastos",
  ]),
  Administrador: new Set([
    "dashboard", "mesas", "pedidos", "menu", "mi-perfil",
    "facturacion", "auditoria", "perfil-restaurante", "usuarios",
    "gestion-menu", "gastos", "crm", "clientes",
  ]),
  Mesero: new Set(["mesas", "pedidos", "mi-perfil"]),
  Cocinero: new Set(["pedidos", "mi-perfil", "gestion-menu"]),
  Cajero: new Set(["mesas", "mi-perfil", "facturacion"]),
};

export default function Sidebar({ modules, mobileOpen, onClose }) {
  const { user, logout } = useAuth();
  const { restaurantSlug } = useRestaurant();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [restaurantInfo, setRestaurantInfo] = useState(null);

  useEffect(() => {
    if (user?.is_super_admin || !user) return;
    api
      .get("/restaurante/perfil")
      .then(({ data }) => setRestaurantInfo({
        nombre: data.nombre_comercial,
        logo_url: data.logo_url,
      }))
      .catch(() => {});
  }, [user?.is_super_admin]);

  const handleLogout = () => {
    logout();
    navigate(restaurantSlug ? `/${restaurantSlug}/login` : "/login");
  };

  const isSuper = user?.is_super_admin;

  if (isSuper) {
    const isActive = (path) =>
      path === "/superadmin/dashboard" ? location.pathname === "/superadmin/dashboard" : location.pathname.startsWith(path);

    return (
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-sidebar-bg flex flex-col transform transition-transform duration-300 ease-in-out ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      } md:translate-x-0`}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" />
              </svg>
            </div>
            <div>
              <div className="text-white font-bold text-lg leading-tight">Plataforma SaaS</div>
              <div className="text-xs text-gray-400">Consola de Control</div>
            </div>
          </div>
          <button onClick={onClose} className="md:hidden w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer border-none">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {SUPER_NAV.map((item) => {
            const active = isActive(item.path);
            return (
              <div
                key={item.key}
                onClick={() => navigate(item.path)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-all duration-200 ${
                  active
                    ? "bg-primary/15 text-white border-l-2 border-primary"
                    : "text-gray-400 hover:bg-white/5 hover:text-gray-200"
                }`}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                  <path d={item.icon} />
                </svg>
                <span>{item.label}</span>
              </div>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0 overflow-hidden">
              {user?.foto_perfil ? (
                <img src={user.foto_perfil} alt="" className="w-full h-full object-cover" />
              ) : (
                user?.nombre?.charAt(0)?.toUpperCase() || "S"
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-gray-200 truncate">{user?.nombre || "Super Admin"}</div>
              <div className="text-xs text-gray-500">Plataforma SaaS</div>
            </div>
          </div>

          <button
            onClick={toggleTheme}
            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-400 border border-white/10 rounded-lg hover:bg-white/5 hover:text-gray-200 transition-all duration-200"
          >
            {theme === "dark" ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
              </svg>
            )}
            <span>{theme === "dark" ? "Modo Claro" : "Modo Oscuro"}</span>
          </button>

          <button onClick={handleLogout} className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-400 border border-red-400/30 rounded-lg hover:bg-red-400/10 hover:border-red-400 transition-all duration-200">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>
    );
  }

  const isSuplantando = user?.nombre?.includes('(suplantando)');
  const role = user?.nombre_rol;
  const visibleKeys = VISIBLE_KEYS[role] || new Set();

  const isActive = (path) => {
    if (!path) return false;
    const fullPath = restaurantSlug ? `/${restaurantSlug}${path}` : path;
    if (fullPath === `/${restaurantSlug}/dashboard`) return location.pathname === fullPath;
    return location.pathname.startsWith(fullPath);
  };

  const moduleActive = (item) => {
    if (item.key === "mi-perfil" || item.key === "activar-modulos") return true;
    if (item.moduleKey && modules) return modules[item.moduleKey] === true;
    return !item.moduleKey;
  };

  return (
    <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-sidebar-bg flex flex-col transform transition-transform duration-300 ease-in-out ${
      mobileOpen ? 'translate-x-0' : '-translate-x-full'
    } md:translate-x-0`}>
      <div className="flex items-center justify-between p-5 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0 overflow-hidden">
            {restaurantInfo?.logo_url ? (
              <img src={`${API_BASE}${restaurantInfo.logo_url}`} alt="" className="w-full h-full object-cover" />
            ) : (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3h18v18H3z" /><path d="M3 9h18" /><path d="M9 3v18" />
              </svg>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-white font-bold text-lg leading-tight truncate max-w-[120px]">{restaurantInfo?.nombre || "RestoPro"}</div>
            <div className="text-xs text-gray-400 truncate max-w-[120px]">{role || ""}</div>
          </div>
        </div>
        <button onClick={onClose} className="md:hidden w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer border-none shrink-0">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {isSuplantando && (
          <div
            onClick={() => { logout(); navigate('/superadmin/clientes'); }}
            className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold bg-purple-500/15 text-purple-400 hover:bg-purple-500/25 cursor-pointer transition-all duration-200 mb-3 border border-purple-500/20"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Volver al Super Admin</span>
          </div>
        )}
        {NAV_ITEMS.map((item) => {
          if (!visibleKeys.has(item.key)) return null;

          const active = isActive(item.path);
          const modActive = moduleActive(item);
          const clickable = modActive && item.path;

          let itemClasses = "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm";
          if (clickable && active) {
            itemClasses += " font-medium bg-primary/15 text-white border-l-2 border-primary cursor-pointer";
          } else if (clickable && !active) {
            itemClasses += " font-medium text-gray-400 hover:bg-white/5 hover:text-gray-200 transition-all duration-200 cursor-pointer";
          } else {
            itemClasses += " text-gray-500 opacity-40 cursor-not-allowed";
          }

          return (
            <div
              key={item.key}
              onClick={() => clickable && navigate(`/${restaurantSlug}${item.path}`)}
              className={itemClasses}
            >
              <div className="flex items-center gap-3">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                  <path d={item.icon} />
                </svg>
                <span>{item.label}</span>
              </div>
              {item.premium && !modActive && (
                <span className="ml-auto text-[10px] font-bold text-bronze bg-bronze/10 px-1.5 py-0.5 rounded">Premium</span>
              )}
              {item.moduleKey && !modActive && !item.premium && (
                <span className="ml-auto text-[10px] font-bold text-gray-500 bg-white/5 px-1.5 py-0.5 rounded">Bloqueado</span>
              )}
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-2">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0 overflow-hidden">
            {user?.foto_perfil ? (
              <img src={user.foto_perfil} alt="" className="w-full h-full object-cover" />
            ) : (
              user?.nombre?.charAt(0)?.toUpperCase() || "U"
            )}
          </div>
          <div className="flex-1 min-w-0 ml-3">
            <div className="text-sm font-medium text-gray-200 truncate">{user?.nombre || "Usuario"}</div>
            <div className="text-xs text-gray-500">{role || ""}</div>
          </div>
        </div>

        <button
          onClick={toggleTheme}
          className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-400 border border-white/10 rounded-lg hover:bg-white/5 hover:text-gray-200 transition-all duration-200"
        >
          {theme === "dark" ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
            </svg>
          )}
          <span>{theme === "dark" ? "Modo Claro" : "Modo Oscuro"}</span>
        </button>

        <button onClick={handleLogout} className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-400 border border-red-400/30 rounded-lg hover:bg-red-400/10 hover:border-red-400 transition-all duration-200">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </aside>
  );
}
