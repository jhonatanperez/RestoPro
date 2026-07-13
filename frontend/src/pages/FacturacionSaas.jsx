import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

function StatCard({ label, value, sub, icon, accent }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-start gap-4">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 ${accent}`}>
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        <p className="text-2xl font-bold text-white mt-0.5">{value}</p>
        {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
      </div>
    </div>
  );
}

export default function FacturacionSaas() {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/admin/dashboard').then(({ data }) => setData(data)).catch(() => {});
  }, []);

  if (!user?.is_super_admin) {
    return <p className="text-center py-16 text-red-500 font-bold">Acceso denegado</p>;
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Facturación SaaS</h1>
          <p className="text-sm text-gray-500 mt-1">
            Resumen de cobros y facturación acumulada de la plataforma
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Ingresos Totales"
            value={data?.ingresos_Totales != null ? `$${(data.ingresos_Totales).toLocaleString('es-CO', { minimumFractionDigits: '0' })}` : '—'}
            sub="histórico acumulado"
            icon={<span>💰</span>}
            accent="bg-emerald-400/10 text-emerald-400"
          />
          <StatCard
            label="Restaurantes Activos"
            value={data?.restaurantes_activos ?? '—'}
            sub="con facturación"
            icon={<span>🏪</span>}
            accent="bg-blue-400/10 text-blue-400"
          />
          <StatCard
            label="Planes Vencidos"
            value={data?.restaurantes_sin_plan ?? '—'}
            sub="requieren renovación"
            icon={<span>⚠️</span>}
            accent="bg-red-400/10 text-red-400"
          />
          <StatCard
            label="Ingreso Promedio"
            value={data?.total_restaurantes ? `$${Math.round((data.ingresos_Totales || 0) / data.total_restaurantes).toLocaleString('es-CO')}` : '—'}
            sub="por restaurante"
            icon={<span>📊</span>}
            accent="bg-indigo-400/10 text-indigo-400"
          />
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-gray-800 flex items-center justify-center">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-500">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" />
            </svg>
          </div>
          <p className="text-gray-400 font-medium">Próximamente: Detalle de facturación por restaurante</p>
          <p className="text-xs text-gray-600 mt-1">Visualización de cobros mensuales, recibos y estado de pagos</p>
        </div>
      </div>
    </div>
  );
}
