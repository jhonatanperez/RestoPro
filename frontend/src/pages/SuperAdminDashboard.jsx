import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

function StatCard({ label, value, sub, icon, accent }) {
  return (
    <div className="bg-white dark:bg-[#151B2C] border border-gray-200 dark:border-slate-700 rounded-2xl p-5 flex items-start gap-4 shadow-sm">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${accent}`}>
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500 dark:text-slate-400 font-medium">{label}</p>
        <p className="text-2xl font-bold text-gray-900 dark:text-white mt-0.5">{value}</p>
        {sub && <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{sub}</p>}
      </div>
    </div>
  );
}

export default function SuperAdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [alertas, setAlertas] = useState([]);

  useEffect(() => {
    api.get('/admin/dashboard').then(({ data }) => setData(data)).catch(() => {});
    api.get('/superadmin/alertas').then(({ data }) => setAlertas(data)).catch(() => {});
  }, []);

  if (!user?.is_super_admin) {
    return <p className="text-center py-16 text-red-500 font-bold">Acceso denegado</p>;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B0F19] text-gray-900 dark:text-white transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Consola de Control</h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">Métricas locales de la plataforma SaaS</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Restaurantes"
            value={data?.total_restaurantes ?? 0}
            sub={`${data?.restaurantes_activos ?? 0} activos`}
            icon={<span>🏪</span>}
            accent="bg-emerald-100 dark:bg-emerald-400/10 text-emerald-600 dark:text-emerald-400"
          />
          <StatCard
            label="Usuarios Plataforma"
            value={data?.total_usuarios_plataforma ?? 0}
            sub="en todos los restaurantes"
            icon={<span>👥</span>}
            accent="bg-blue-100 dark:bg-blue-400/10 text-blue-600 dark:text-blue-400"
          />
          <StatCard
            label="Ingresos Totales"
            value={data?.ingresos_Totales != null ? `$${(data.ingresos_Totales).toLocaleString('es-CO', { minimumFractionDigits: 0 })}` : '$0'}
            sub="histórico acumulado"
            icon={<span>📊</span>}
            accent="bg-indigo-100 dark:bg-indigo-400/10 text-indigo-600 dark:text-indigo-400"
          />
          <StatCard
            label="Planes Vencidos"
            value={data?.restaurantes_sin_plan ?? 0}
            sub="requieren renovación"
            icon={<span>⚠️</span>}
            accent="bg-red-100 dark:bg-red-400/10 text-red-600 dark:text-red-400"
          />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#151B2C] border border-gray-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-700">
              <h3 className="font-semibold text-gray-900 dark:text-white">Mejores Clientes por Ingresos</h3>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-slate-700">
              {data?.mejores_clientes?.length > 0 ? data.mejores_clientes.map((c, i) => (
                <div key={c.restaurante_id} className="flex items-center gap-4 px-6 py-3.5">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${i === 0 ? 'bg-yellow-100 dark:bg-yellow-400/20 text-yellow-600 dark:text-yellow-400' : i === 1 ? 'bg-gray-200 dark:bg-gray-400/20 text-gray-600 dark:text-gray-300' : i === 2 ? 'bg-amber-100 dark:bg-amber-600/20 text-amber-600 dark:text-amber-500' : 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500'}`}>
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate capitalize">{c.nombre}</p>
                    <p className="text-xs text-gray-500 dark:text-slate-400">{c.total_facturas} facturas</p>
                  </div>
                  <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">${c.total_ingresos.toLocaleString('es-CO')}</span>
                </div>
              )) : (
                <div className="px-6 py-8 text-center">
                  <p className="text-sm text-gray-400 dark:text-slate-500">Sin datos de ingresos</p>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#151B2C] border border-gray-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-700">
              <h3 className="font-semibold text-gray-900 dark:text-white">Clientes con Más Usuarios</h3>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-slate-700">
              {data?.clientes_mas_usuarios?.length > 0 ? data.clientes_mas_usuarios.map((c, i) => (
                <div key={c.restaurante_id} className="flex items-center gap-4 px-6 py-3.5">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold ${i === 0 ? 'bg-yellow-100 dark:bg-yellow-400/20 text-yellow-600 dark:text-yellow-400' : i === 1 ? 'bg-gray-200 dark:bg-gray-400/20 text-gray-600 dark:text-gray-300' : i === 2 ? 'bg-amber-100 dark:bg-amber-600/20 text-amber-600 dark:text-amber-500' : 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500'}`}>
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate capitalize">{c.nombre}</p>
                  </div>
                  <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">{c.total_usuarios} usuarios</span>
                </div>
              )) : (
                <div className="px-6 py-8 text-center">
                  <p className="text-sm text-gray-400 dark:text-slate-500">Sin datos de usuarios</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {data?.planes_proximos_vencer?.length > 0 && (
          <div className="bg-white dark:bg-[#151B2C] border border-gray-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-700">
              <h3 className="font-semibold text-gray-900 dark:text-white">Planes Próximos a Vencer</h3>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">Dentro de los próximos 30 días</p>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-slate-700">
              {data.planes_proximos_vencer.map((p) => (
                <div key={p.restaurante_id} className="flex items-center gap-4 px-6 py-3.5">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${p.dias_restantes <= 5 ? 'bg-red-500' : p.dias_restantes <= 15 ? 'bg-yellow-500' : 'bg-blue-500'}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate capitalize">{p.nombre}</p>
                  </div>
                  <span className={`text-xs font-medium ${p.dias_restantes <= 5 ? 'text-red-600 dark:text-red-400' : p.dias_restantes <= 15 ? 'text-yellow-600 dark:text-yellow-400' : 'text-gray-500 dark:text-gray-400'}`}>
                    {p.fecha_vencimiento} ({p.dias_restantes} día{p.dias_restantes !== 1 ? 's' : ''})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white dark:bg-[#151B2C] border border-gray-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-700 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white">Alertas del Sistema</h3>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">Últimos 50 eventos críticos registrados</p>
            </div>
            {alertas.length > 0 && (
              <span className="text-xs text-gray-400 dark:text-slate-500">{alertas.length} eventos</span>
            )}
          </div>
          <div className="divide-y divide-gray-100 dark:divide-slate-700 max-h-80 overflow-y-auto">
            {alertas.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-gray-400 dark:text-slate-500">No hay alertas registradas</p>
              </div>
            ) : (
              alertas.map((a) => {
                const badgeStyle =
                  a.tipo === 'ERROR'
                    ? 'bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400 animate-pulse'
                    : a.tipo === 'ADVERTENCIA'
                    ? 'bg-yellow-100 dark:bg-yellow-500/20 text-yellow-600 dark:text-yellow-400'
                    : 'bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400';
                const hora = new Date(a.fecha_creacion).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                return (
                  <div key={a.id} className="flex items-start gap-4 px-6 py-3.5 hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors">
                    <span className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${badgeStyle}`}>{a.tipo}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-900 dark:text-white truncate">{a.mensaje}</p>
                      <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                        {a.modulo}{a.restaurante_nombre ? ` · ${a.restaurante_nombre}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-gray-400 dark:text-slate-500">{hora}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
