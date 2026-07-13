import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api";

const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function formatDate() {
  const d = new Date();
  return `${DAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

function KPICard({ border, icon, iconBg, iconColor, title, value, subtitle, valueClass }) {
  return (
    <div className={`bg-white dark:bg-[#151B2C] rounded-xl border border-gray-200 dark:border-slate-800 p-5 border-l-4 ${border} shadow-sm`}>
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1">{title}</p>
          <p className={`text-2xl font-extrabold text-gray-900 dark:text-slate-100 mt-1 ${valueClass || ""}`}>{value}</p>
          {subtitle && <p className="text-xs text-gray-500 dark:text-slate-500 mt-1.5">{subtitle}</p>}
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}>
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {icon}
          </svg>
        </div>
      </div>
    </div>
  );
}

function AdminDashboard({ slug }) {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get("/dashboard/stats").then((res) => {
      setStats(res.data);
    }).catch(() => {
      setStats(null);
    }).finally(() => {
      setLoading(false);
    });
  }, [slug]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <div className="w-8 h-8 border-2 border-gray-300 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  const s = stats || {};

  return (
    <div className="space-y-6">
      {/* SECCIÓN 1: KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          border="border-l-blue-500"
          icon={<><path d="M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" /></>}
          iconBg="bg-blue-50"
          iconColor="#2563eb"
          title="Ventas Totales"
          value={`$${(s.ventas_dia || 0).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`}
          subtitle="Facturado este mes"
        />
        <KPICard
          border="border-l-violet-500"
          icon={<><circle cx="12" cy="12" r="10" /><path d="M16 8h-6a2 2 0 000 4h4a2 2 0 010 4H8" /><path d="M12 18V6" /></>}
          iconBg="bg-violet-50"
          iconColor="#7c3aed"
          title="Ticket Promedio"
          value={`$${(s.ticket_promedio || 0).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`}
          subtitle={`Basado en ${s.total_pedidos || 0} pedidos`}
        />
        <KPICard
          border="border-l-rose-500"
          icon={<><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></>}
          iconBg="bg-rose-50 dark:bg-rose-900/20"
          iconColor="#e11d48"
          title="Mermas Reportadas"
          value={`${(s.perdidas_mermas || 0).toLocaleString("es-CO", { maximumFractionDigits: 1 })}`}
           subtitle="Unidades perdidas este mes"
          valueClass="text-rose-600 dark:text-rose-400"
        />
        <KPICard
          border="border-l-emerald-500"
          icon={<><rect x="2" y="4" width="20" height="16" rx="2" /><path d="M12 12v.01M8 12v.01M16 12v.01" /></>}
          iconBg="bg-emerald-50 dark:bg-emerald-900/20"
          iconColor="#059669"
          title="Canales de Pago"
          value={
            <div className="space-y-1.5 mt-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-sm font-semibold text-gray-700 dark:text-slate-300">Efectivo</span>
                <span className="text-sm font-bold text-gray-900 dark:text-slate-100 ml-auto">{s.pago_efectivo_pct || 0}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-sm font-semibold text-gray-700 dark:text-slate-300">Digital</span>
                <span className="text-sm font-bold text-gray-900 dark:text-slate-100 ml-auto">{s.pago_digital_pct || 0}%</span>
              </div>
            </div>
          }
        />
      </div>

      {/* SECCIÓN 2: GRÁFICOS ANALÍTICOS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Columna Izquierda: Top 5 Productos */}
        <div className="bg-white dark:bg-[#151B2C] rounded-xl border border-gray-200 dark:border-slate-800 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-gray-800 dark:text-slate-200 mb-4 flex items-center gap-2">
            <svg className="w-4 h-4 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><polyline points="19 12 12 19 5 12" />
            </svg>
            Platos Más Vendidos
          </h3>
          {(!s.top_productos || s.top_productos.length === 0) ? (
            <div className="flex items-center gap-3 bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-800 rounded-xl px-4 py-4">
              <span className="text-sm font-medium text-gray-500 dark:text-slate-400">Sin ventas registradas este mes</span>
            </div>
          ) : (
            <div className="space-y-4">
              {s.top_productos.map((p, i) => (
                <div key={p.nombre}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <span className="text-sm font-semibold text-gray-800 dark:text-slate-200 truncate">{p.nombre}</span>
                    </div>
                    <span className="text-xs font-bold text-gray-500 dark:text-slate-400 ml-2 shrink-0">{p.vendidos} und</span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${p.porcentaje}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Columna Derecha: Alertas de Stock */}
        <div className="bg-white dark:bg-[#151B2C] rounded-xl border border-gray-200 dark:border-slate-800 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-gray-800 dark:text-slate-200 mb-4 flex items-center gap-2">
            <svg className="w-4 h-4 text-rose-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Estado Crítico de Almacén
          </h3>
          <div className="space-y-3">
            {(!s.alertas_stock || s.alertas_stock.length === 0) ? (
              <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-4">
                <svg className="w-6 h-6 text-emerald-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                </svg>
                <span className="text-sm font-medium text-emerald-800 dark:text-emerald-300">¡Todo el stock está bajo control!</span>
              </div>
            ) : (
              s.alertas_stock.map((a) => (
                <div key={a.nombre} className="flex items-center gap-3 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-xl px-4 py-3">
                  <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-rose-600 dark:text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-rose-800 dark:text-rose-300">{a.nombre}</p>
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">Quedan {a.stock} {a.unidad} (Mínimo: {a.minimo} {a.unidad})</p>
                  </div>
                  <span className="text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-900/30 px-2 py-1 rounded-full shrink-0">Crítico</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* SECCIÓN 3: ACCESOS RÁPIDOS */}
      <div>
        <p className="text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-3">Acceso Rápido</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <QuickCard
            title="Nuevo Pedido"
            desc="Registrar pedido"
            icon="M12 6v6l4 2"
            color="#4f46e5"
            bg="#eef2ff"
          onClick={() => navigate(`/${slug}/pedidos`)}
        />
        <QuickCard
          title="Facturar"
          desc="Cobrar entregados"
          icon="M9 14l6-6m-5.5.5h.01M14.5 9.5h.01M5 21h14"
          color="#10b981"
          bg="#d1fae5"
          onClick={() => navigate(`/${slug}/facturacion`)}
        />
        <QuickCard
          title="Ver Menú / Insumos"
          desc="Productos y stock"
          icon="M4 6h16M4 10h16M4 14h16M4 18h16"
          color="#8b5cf6"
          bg="#ede9fe"
          onClick={() => navigate(`/${slug}/gestion-menu`)}
        />
        <QuickCard
          title="Usuarios"
          desc="Gestionar empleados"
          icon="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197"
          color="#f59e0b"
          bg="#fef3c7"
          onClick={() => navigate(`/${slug}/usuarios`)}
        />
        </div>
      </div>
    </div>
  );
}

function StaffDashboard({ metrics, slug }) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-card-bg rounded-xl border border-border dark:border-slate-700 p-5 border-l-4 border-l-amber-500 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-amber-50 shrink-0">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div>
            <div className="text-2xl font-bold text-text-primary dark:text-slate-100">{metrics?.pedidosPendientes ?? 0}</div>
            <div className="text-sm text-text-secondary dark:text-slate-400 mt-1">Pedidos Pendientes</div>
          </div>
        </div>
        <div className="bg-white dark:bg-card-bg rounded-xl border border-border dark:border-slate-700 p-5 border-l-4 border-l-blue-500 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-blue-50 shrink-0">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
            </svg>
          </div>
          <div>
            <div className="text-2xl font-bold text-text-primary dark:text-slate-100">{metrics?.enPreparacion ?? 0}</div>
            <div className="text-sm text-text-secondary dark:text-slate-400 mt-1">En Preparación</div>
          </div>
        </div>
        <div className="bg-white dark:bg-card-bg rounded-xl border border-border dark:border-slate-700 p-5 border-l-4 border-l-green-500 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-green-50 shrink-0">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div>
            <div className="text-2xl font-bold text-text-primary dark:text-slate-100">{metrics?.entregados ?? 0}</div>
            <div className="text-sm text-text-secondary dark:text-slate-400 mt-1">Entregados (por facturar)</div>
          </div>
        </div>
        <div className="bg-white dark:bg-card-bg rounded-xl border border-border dark:border-slate-700 p-5 border-l-4 border-l-purple-500 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-purple-50 shrink-0">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
          </div>
          <div>
            <div className="text-2xl font-bold text-text-primary dark:text-slate-100">{metrics?.productosDisponibles ?? 0}</div>
            <div className="text-sm text-text-secondary dark:text-slate-400 mt-1">Productos en Menú</div>
          </div>
        </div>
      </div>

      <div className="text-lg font-semibold text-text-primary dark:text-slate-100">Acceso Rápido</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <QuickCard
          title="Nuevo Pedido"
          desc="Registrar pedido de una mesa"
          icon="M12 6v6l4 2"
          color="#4f46e5"
          bg="#eef2ff"
          onClick={() => navigate(`/${slug}/pedidos`)}
        />
        <QuickCard
          title="Facturar"
          desc="Cobrar pedidos entregados"
          icon="M9 14l6-6m-5.5.5h.01M14.5 9.5h.01M5 21h14"
          color="#10b981"
          bg="#d1fae5"
          onClick={() => navigate(`/${slug}/facturacion`)}
        />
        <QuickCard
          title="Ver Menú"
          desc="Catálogo de productos"
          icon="M4 6h16M4 10h16M4 14h16M4 18h16"
          color="#8b5cf6"
          bg="#ede9fe"
          onClick={() => navigate(`/${slug}/gestion-menu`)}
        />
        <QuickCard
          title="Usuarios"
          desc="Gestionar empleados"
          icon="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197"
          color="#f59e0b"
          bg="#fef3c7"
          onClick={() => navigate(`/${slug}/usuarios`)}
        />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { restaurant_slug } = useParams();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  const esAdmin = user?.nombre_rol === "Administrador";

  useEffect(() => {
    if (esAdmin) {
      setMetrics(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setMetrics(null);
    const load = async () => {
      try {
        const [pendientesRes, preparacionRes, entregadosRes, modRes, facturasRes] = await Promise.allSettled([
          api.get("/meseros-cocina/pedidos", { params: { estado: "PENDIENTE" } }),
          api.get("/meseros-cocina/pedidos", { params: { estado: "EN_PREPARACION" } }),
          api.get("/meseros-cocina/pedidos", { params: { estado: "ENTREGADO" } }),
          api.get("/restaurant/modules"),
          api.get("/menu/productos", { params: { solo_disponibles: true } }),
        ]);
        setMetrics({
          pedidosPendientes: pendientesRes.status === "fulfilled" ? (pendientesRes.value.data.items || pendientesRes.value.data).length : 0,
          enPreparacion: preparacionRes.status === "fulfilled" ? (preparacionRes.value.data.items || preparacionRes.value.data).length : 0,
          entregados: entregadosRes.status === "fulfilled" ? (entregadosRes.value.data.items || entregadosRes.value.data).length : 0,
          productosDisponibles: facturasRes.status === "fulfilled" ? facturasRes.value.data.length : 0,
          modulos: modRes.status === "fulfilled" ? modRes.value.data?.modulos_activos : null,
        });
      } catch { setMetrics(null); }
      setLoading(false);
    };
    load();
  }, [esAdmin, restaurant_slug]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-9 h-9 border-2 border-border dark:border-slate-600 border-t-primary rounded-full animate-spin" />
        <p className="text-text-secondary dark:text-slate-400 mt-3">Cargando resumen ejecutivo...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Bienvenido de nuevo, {user?.nombre}</h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">{formatDate()}</p>
        </div>
        <span className="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-200 dark:border-indigo-800">
          {user?.nombre_rol}
        </span>
      </header>

      {esAdmin ? <AdminDashboard slug={restaurant_slug} /> : <StaffDashboard metrics={metrics} slug={restaurant_slug} />}
    </div>
  );
}

function QuickCard({ title, desc, icon, color, bg, onClick }) {
  return (
    <div onClick={onClick} className="bg-white dark:bg-[#151B2C] rounded-xl border border-gray-200 dark:border-slate-800 p-4 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex items-center gap-3 shadow-sm dark:shadow-black/10">
      <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: bg }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={icon} />
        </svg>
      </div>
      <div>
        <div className="text-sm font-semibold text-gray-800 dark:text-slate-200">{title}</div>
        <div className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{desc}</div>
      </div>
    </div>
  );
}
