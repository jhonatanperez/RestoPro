import { useState, useEffect, useCallback } from "react";
import { Navigate, useLocation, useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import Sidebar from "./Sidebar";
import NotificationListener from "./NotificationListener";
import { useNotifications } from "../hooks/useNotifications";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { restaurant_slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [modules, setModules] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tenancyBlocked, setTenancyBlocked] = useState(false);

  useNotifications();

  useEffect(() => {
    if (!user || user.is_super_admin || !restaurant_slug) return;
    if (user.slug && user.slug !== restaurant_slug) {
      setTenancyBlocked(true);
      logout();
      navigate(`/${restaurant_slug}/login`, { replace: true });
    }
  }, [user, restaurant_slug, logout, navigate]);

  const fetchModules = useCallback(() => {
    if (!user) return;
    api
      .get("/restaurant/modules")
      .then(({ data }) => setModules(data.modulos_activos))
      .catch(() => setModules(null));
  }, [user]);

  useEffect(() => {
    fetchModules();
  }, [fetchModules, location.pathname]);

  useEffect(() => {
    const handler = () => fetchModules();
    window.addEventListener("refresh-modules", handler);
    return () => window.removeEventListener("refresh-modules", handler);
  }, [fetchModules]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  if (!user || tenancyBlocked) {
    const loginPath = restaurant_slug ? `/${restaurant_slug}/login` : "/login";
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <NotificationListener />

      {/* Backdrop for mobile sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Hamburger button — visible only on mobile */}
      <button
        onClick={() => setSidebarOpen((prev) => !prev)}
        className="fixed top-4 left-4 z-30 md:hidden w-11 h-11 rounded-xl bg-sidebar-bg text-white flex items-center justify-center shadow-lg hover:bg-opacity-90 transition-all cursor-pointer border-none"
        aria-label="Toggle sidebar"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {sidebarOpen ? (
            <>
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </>
          ) : (
            <>
              <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
            </>
          )}
        </svg>
      </button>

      <Sidebar
        modules={modules}
        mobileOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="pt-16 md:pt-0 md:ml-64 min-h-screen p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}
