import { useState, useEffect, useCallback } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

const MODULO_LABELS = {
  modulo_mesas: 'Módulo de Mesas',
  modulo_pedidos: 'Pedidos y Mesas',
  modulo_inventario: 'Inventario Avanzado',
  modulo_auditoria: 'Caja Negra y Auditoría',
  modulo_facturacion: 'Facturación y Reportes',
  modulo_domicilios: 'Domicilios Premium',
  modulo_fidelizacion_crm: 'Fidelización CRM',
  modulo_meseros_cocina: 'Meseros en Cocina',
};

const TARIFAS = {
  modulo_pedidos: '$30.000 COP / mes',
  modulo_facturacion: '$30.000 COP / mes',
  modulo_inventario: '$35.000 COP / mes',
  modulo_auditoria: '$25.000 COP / mes',
  modulo_mesas: '$30.000 COP / mes',
  modulo_domicilios: '$40.000 COP / mes',
  modulo_fidelizacion_crm: '$35.000 COP / mes',
  modulo_meseros_cocina: '$20.000 COP / mes',
};

const ESTADO_BADGE = {
  pendiente: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  aprobada: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  rechazada: 'bg-red-500/15 text-red-400 border-red-500/30',
};

function LoadingSkeleton() {
  return (
                <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 animate-pulse">
          <div className="flex items-center gap-4">
            <div className="h-10 w-10 rounded-lg bg-gray-800" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 rounded bg-gray-800" />
              <div className="h-3 w-24 rounded bg-gray-800/60" />
            </div>
            <div className="h-8 w-24 rounded-lg bg-gray-800" />
            <div className="h-8 w-24 rounded-lg bg-gray-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ mensaje }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-12 text-center">
      <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-gray-800 flex items-center justify-center">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-500">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
        </svg>
      </div>
      <p className="text-gray-400 font-medium">{mensaje}</p>
    </div>
  );
}

export default function SolicitudesAdmin() {
  const { user } = useAuth();
  const [solicitudes, setSolicitudes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [accionando, setAccionando] = useState(null);

  const cargar = useCallback(() => {
    setCargando(true);
    api.get('/alertas/activacion')
      .then(({ data }) => setSolicitudes(data))
      .catch(() => {})
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const handleAprobar = async (id) => {
    setAccionando(id);
    try {
      await api.put(`/alertas/activacion/${id}/aprobar`);
      cargar();
    } catch {
      alert("Error al aprobar la solicitud");
    } finally {
      setAccionando(null);
    }
  };

  const handleRechazar = async (id) => {
    setAccionando(id);
    try {
      await api.put(`/alertas/activacion/${id}/rechazar`);
      cargar();
    } catch {
      alert("Error al rechazar la solicitud");
    } finally {
      setAccionando(null);
    }
  };

  if (!user?.is_super_admin) {
    return <p className="text-center py-16 text-red-500 font-bold">Acceso denegado</p>;
  }

  const pendientes = solicitudes.filter((s) => s.estado === 'pendiente');
  const historial = solicitudes.filter((s) => s.estado !== 'pendiente');

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Solicitudes de Módulos</h1>
          <p className="text-sm text-gray-500 mt-1">
            Gestiona las solicitudes de activación de módulos enviadas por los restaurantes
          </p>
        </div>

        {cargando ? (
          <LoadingSkeleton />
        ) : solicitudes.length === 0 ? (
                <EmptyState mensaje="No hay solicitudes pendientes en este momento" />
        ) : (
          <>
              <section>
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-lg font-semibold text-white">Pendientes</h2>
                <span className="text-xs font-bold bg-amber-500/15 text-amber-400 px-2 py-0.5 rounded-full">
                  {pendientes.length}
                </span>
              </div>

              {pendientes.length === 0 ? (
          <EmptyState mensaje="No hay solicitudes pendientes en este momento" />
              ) : (
    <div className="space-y-3">
                  {pendientes.map((sol) => (
                    <div
                      key={sol.id}
                      className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
                          </svg>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{sol.restaurante_nombre}</p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {MODULO_LABELS[sol.modulo_solicitado] || sol.modulo_solicitado}
                          </p>
                          <div className="flex items-center gap-3 mt-1.5">
                            <span className="text-xs font-medium text-emerald-400">
                              {TARIFAS[sol.modulo_solicitado] || '$30.000 COP / mes'}
                            </span>
                            <span className="text-xs text-gray-600">|</span>
                            <span className="text-xs text-gray-500">
                              {new Date(sol.fecha_creacion).toLocaleDateString('es-CO', {
                                day: 'numeric', month: 'short', year: 'numeric',
                              })}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleAprobar(sol.id)}
                          disabled={accionando === sol.id}
                          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-semibold px-4 py-2 rounded-xl border-none cursor-pointer transition-all"
                        >
                          {accionando === sol.id ? (
                            '...'
                          ) : (
                            <>
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                              Aprobar
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => handleRechazar(sol.id)}
                          disabled={accionando === sol.id}
                          className="flex items-center gap-1.5 bg-gray-800 hover:bg-red-500/20 disabled:opacity-40 text-gray-300 hover:text-red-400 text-sm font-semibold px-4 py-2 rounded-xl border border-gray-700 hover:border-red-500/30 cursor-pointer transition-all"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                          Rechazar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </section>

            {historial.length > 0 && (
            <section>
                <h2 className="text-lg font-semibold text-white mb-4">Historial</h2>
                <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
                  <div className="divide-y divide-gray-800">
                    {historial.map((sol) => (
                      <div key={sol.id} className="flex items-center gap-4 px-6 py-3.5">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white truncate">{sol.restaurante_nombre}</p>
                          <p className="text-xs text-gray-400">
                            {MODULO_LABELS[sol.modulo_solicitado] || sol.modulo_solicitado}
                          </p>
                        </div>
                        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${ESTADO_BADGE[sol.estado] || 'bg-gray-800 text-gray-400 border-gray-700'}`}>
                          {sol.estado === 'aprobada' ? 'Aprobada' : sol.estado === 'rechazada' ? 'Rechazada' : sol.estado}
                        </span>
                        <span className="text-xs text-gray-500 shrink-0">
                          {new Date(sol.fecha_creacion).toLocaleDateString('es-CO', {
                            day: 'numeric', month: 'short',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
            </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
