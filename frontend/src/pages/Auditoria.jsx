import { useState, useEffect } from 'react';
import api from '../api';

const MODULOS = ['Todos', 'Inventario', 'Pedidos', 'Facturación', 'Caja', 'Mesas', 'Menú', 'Usuarios', 'Permisos'];

const MODULO_BADGES = {
  Inventario: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-500' },
  Pedidos: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-500' },
  Facturación: { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-500' },
  Permisos: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-500' },
  Caja: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-500' },
  Mesas: { bg: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-500' },
  'Menú': { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-500' },
  Usuarios: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-500' },
};

const ROL_BADGES = {
  Admin: 'bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300',
  Administrador: 'bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300',
  Mesero: 'bg-sky-50 text-sky-600',
  Cajero: 'bg-amber-50 text-amber-600',
  Cocinero: 'bg-red-50 text-red-600',
};


function formatearFecha(iso) {
  if (!iso) return '-';
  const limpia = iso.replace('T', ' ');
  const partes = limpia.split('.');
  const [fecha, hora] = partes[0].split(' ');
  if (!fecha || !hora) return limpia;
  const [year, month, day] = fecha.split('-');
  return `${day}/${month}/${year} ${hora.slice(0, 5)}`;
}

export default function Auditoria() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [moduloActivo, setModuloActivo] = useState('Todos');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedLog, setSelectedLog] = useState(null);
  const size = 25;

  const fetchLogs = (p) => {
    setLoading(true);
    const params = { page: p, size };
    if (moduloActivo !== 'Todos') params.modulo = moduloActivo;
    if (busqueda.trim()) params.usuario = busqueda.trim();
    api
      .get('/auditoria/logs', { params })
      .then(({ data }) => {
        setLogs(
          data.items.map((item) => ({
            id: item.id,
            fecha: item.fecha_registro,
            usuario: item.usuario_nombre,
            rol: item.rol,
            modulo: item.modulo,
            accion: item.accion,
            detalles: item.detalles,
          }))
        );
        setPage(data.page);
        setTotalPages(data.total_pages);
        setTotal(data.total);
      })
      .catch(() => {
        setLogs([]);
        setTotalPages(1);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  };

  const handleFilterChange = (nuevoModulo, nuevaBusqueda) => {
    setModuloActivo(nuevoModulo);
    setBusqueda(nuevaBusqueda);
    fetchLogs(1);
  };

  useEffect(() => {
    fetchLogs(1);
  }, []);

  const irPagina = (p) => {
    if (p < 1 || p > totalPages) return;
    fetchLogs(p);
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col p-6 overflow-y-auto">
      <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mb-0 mb-6">
        Auditoría y Seguridad
      </h1>

      <div className="bg-white dark:bg-[#151B2C] rounded-2xl border border-gray-200 dark:border-slate-700 shadow-sm p-5 mb-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Buscar por empleado o acción
            </label>
            <div className="relative">
              <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                value={busqueda}
                onChange={(e) => handleFilterChange(moduloActivo, e.target.value)}
                placeholder="Buscar..."
                className="w-full border border-gray-300 dark:border-slate-600 rounded-xl pl-10 pr-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 bg-white dark:bg-[#151B2C]"
              />
            </div>
          </div>
          <div className="sm:w-64">
            <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-2">
              Módulo
            </label>
            <select
              value={moduloActivo}
              onChange={(e) => handleFilterChange(e.target.value, busqueda)}
              className="w-full border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 bg-white dark:bg-[#151B2C] appearance-none"
            >
              {MODULOS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-[#151B2C] rounded-2xl border border-gray-200 dark:border-slate-700 shadow-sm">
            <svg className="w-14 h-14 text-gray-200 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />
            </svg>
            <p className="text-sm text-gray-400 dark:text-slate-500 m-0">No se encontraron registros de auditoría</p>
          </div>
        ) : (
          <>
            <div className="bg-white dark:bg-[#151B2C] rounded-2xl border border-gray-200 dark:border-slate-700 shadow-sm overflow-hidden">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-slate-700">
                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Fecha / Hora</th>
                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Usuario / Rol</th>
                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Módulo</th>
                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Acción</th>
                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Detalles</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {logs.map((log) => {
                    const badge = MODULO_BADGES[log.modulo] || { bg: 'bg-gray-50 dark:bg-slate-800/50', text: 'text-gray-600 dark:text-slate-300', border: 'border-gray-400' };
                    const rolBadge = ROL_BADGES[log.rol] || 'bg-gray-50 dark:bg-slate-800/50 text-gray-500 dark:text-slate-400';
                    return (
                      <tr key={log.id} onClick={() => setSelectedLog(log)} className="hover:bg-gray-50/50 transition-colors cursor-pointer">
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="text-sm font-medium text-gray-600 dark:text-slate-300">{formatearFecha(log.fecha)}</span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 text-xs font-bold flex items-center justify-center flex-shrink-0">
                              {log.usuario.split(' ').map((p) => p[0]).join('').toUpperCase().slice(0, 2)}
                            </span>
                            <div>
                              <p className="text-sm font-bold text-slate-800 dark:text-slate-100 m-0">{log.usuario}</p>
                              <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full ${rolBadge}`}>
                                {log.rol}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full ${badge.bg} ${badge.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.border}`} />
                            {log.modulo}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-sm font-semibold text-slate-700">{log.accion}</span>
                        </td>
                        <td className="px-5 py-4 max-w-xs">
                          <div className="bg-slate-50 rounded-lg px-3 py-2 text-xs text-slate-600 leading-relaxed break-words">
                            {log.detalles}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between me-4 px-1">
              <span className="text-xs text-gray-500 dark:text-slate-400 font-medium">
                {total} registro{total !== 1 ? 's' : ''} · Pág. {page} de {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => irPagina(page - 1)}
                  disabled={page <= 1}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-[#151B2C] text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800/50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Anterior
                </button>
                {(() => {
                  const pages = [];
                  const start = Math.max(1, page - 2);
                  const end = Math.min(totalPages, page + 2);
                  for (let i = start; i <= end; i++) {
                    pages.push(i);
                  }
                  return pages.map((p) => (
                    <button
                      key={p}
                      onClick={() => irPagina(p)}
                      className={`w-8 h-8 text-xs font-bold rounded-lg border transition-colors ${
                        p === page
                          ? 'bg-indigo-600 text-white border-indigo-600' 
                          : 'bg-white dark:bg-[#151B2C] text-gray-600 dark:text-slate-300 border-gray-300 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-800/50' 
                      }`}
                    >
                      {p}
                    </button>
                  ));
                })()}
                <button
                  onClick={() => irPagina(page + 1)}
                  disabled={page >= totalPages}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-[#151B2C] text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800/50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {selectedLog && (
        <>
          <div className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm" onClick={() => setSelectedLog(null)} />
          <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white dark:bg-[#151B2C] shadow-2xl flex flex-col animate-slide-in-right">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-slate-700">
              <h2 className="text-lg font-extrabold text-slate-800 dark:text-slate-100 m-0">Detalle del Registro</h2>
              <button
                onClick={() => setSelectedLog(null)}
                className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-slate-700 text-gray-400 dark:text-slate-500 hover:bg-gray-200 hover:text-gray-600 dark:text-slate-300 flex items-center justify-center transition-all cursor-pointer border-none"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-600 text-lg font-extrabold flex items-center justify-center flex-shrink-0">
                  {selectedLog.usuario.split(' ').map((p) => p[0]).join('').toUpperCase().slice(0, 2)}
                </div>
                <div>
                  <p className="text-base font-bold text-slate-800 dark:text-slate-100 m-0">{selectedLog.usuario}</p>
                  <span className={`inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full mt-1 ${ROL_BADGES[selectedLog.rol] || 'bg-gray-50 dark:bg-slate-800/50 text-gray-500 dark:text-slate-400'}`}>
                    {selectedLog.rol}
                  </span>
                </div>
              </div>

              <div className="h-px bg-gray-100 dark:bg-slate-700" />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider m-0 mb-1">Fecha y Hora</p>
                  <p className="text-sm font-semibold text-slate-700 m-0">{formatearFecha(selectedLog.fecha)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider m-0 mb-1">Módulo</p>
                  {(() => {
                    const badge = MODULO_BADGES[selectedLog.modulo] || { bg: 'bg-gray-50 dark:bg-slate-800/50', text: 'text-gray-600 dark:text-slate-300', border: 'border-gray-400' };
                    return (
                      <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full ${badge.bg} ${badge.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.border}`} />
                        {selectedLog.modulo}
                      </span>
                    );
                  })()}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider m-0 mb-1">Acción Realizada</p>
                <div className="bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100 m-0">{selectedLog.accion}</p>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider m-0 mb-1">Detalles Completos</p>
                <div className="bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
                  <p className="text-sm text-slate-600 m-0 leading-relaxed whitespace-pre-wrap">{selectedLog.detalles || 'Sin detalles adicionales'}</p>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-wider m-0 mb-1">ID de Registro</p>
                <p className="text-xs text-gray-400 dark:text-slate-500 m-0 font-mono">#{selectedLog.id}</p>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-100 dark:border-slate-700">
              <button
                onClick={() => setSelectedLog(null)}
                className="w-full bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 text-gray-700 font-bold py-3 rounded-xl text-sm transition-all duration-200 cursor-pointer border-none"
              >
                Cerrar
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
