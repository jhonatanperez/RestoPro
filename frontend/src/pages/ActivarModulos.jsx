import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const MODULOS_SISTEMA = [
  {
    key: 'modulo_mesas',
    label: 'Mesas',
    desc: 'Gestión de mesas, asignación y estados',
    precio: '$30.000 COP',
  },
  {
    key: 'modulo_pedidos',
    label: 'Pedidos y Mesas',
    desc: 'Gestión de mesas, pedidos y cocina',
    precio: '$30.000 COP',
  },
  {
    key: 'modulo_inventario',
    label: 'Inventario Avanzado',
    desc: 'Control FIFO/PEPS, lotes y mermas',
    precio: '$35.000 COP',
  },
  {
    key: 'modulo_auditoria',
    label: 'Caja Negra y Auditoría',
    desc: 'Logs de auditoría y trazabilidad',
    precio: '$25.000 COP',
  },
  {
    key: 'modulo_facturacion',
    label: 'Facturación y Reportes',
    desc: 'Caja, facturas, reportes financieros',
    precio: '$30.000 COP',
  },
  {
    key: 'modulo_fidelizacion_crm',
    label: 'Fidelización y Campañas',
    desc: 'Puntos, clientes y campañas de fechas especiales',
    precio: '$35.000 COP',
  },
];

export default function ActivarModulos() {
  const { user } = useAuth();
  const [plan, setPlan] = useState(null);
  const [solicitando, setSolicitando] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [exito, setExito] = useState(null);

  useEffect(() => {
    if (!user) return;
    api.get('/restaurant/modules').then(({ data }) => setPlan(data.modulos_activos)).catch(() => {});
  }, [user]);

  const inactivos = MODULOS_SISTEMA.filter((m) => !plan?.[m.key]);

  const handleSolicitar = async () => {
    if (!solicitando) return;
    setEnviando(true);
    try {
      await api.post('/alertas/activacion', {
        modulo: solicitando.key,
        mensaje: mensaje || null,
      });
      setExito(`Solicitud enviada para ${solicitando.label}. El Super Admin recibirá la notificación.`);
      setSolicitando(null);
      setMensaje('');
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al enviar solicitud');
    } finally {
      setEnviando(false);
    }
  };

  const rol = user?.nombre_rol;
  if (rol !== 'Propietario') {
    return <p className="text-center py-16 text-red-500 font-bold">Solo el Propietario puede acceder a esta sección</p>;
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-3xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">Activar Módulos</h1>
          <p className="text-sm text-gray-500 mt-1">Solicita la activación de nuevos módulos para tu plan</p>
        </div>

        {exito && (
          <div className="mb-6 flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-5 py-4">
            <span className="text-emerald-400 text-xl">✓</span>
            <p className="text-sm text-emerald-300 font-medium flex-1">{exito}</p>
            <button onClick={() => setExito(null)} className="text-emerald-400/60 hover:text-emerald-300 border-none bg-transparent cursor-pointer">&times;</button>
          </div>
        )}

        <div className="space-y-4">
          {inactivos.length === 0 ? (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 text-center">
              <p className="text-gray-400 font-medium">Todos los módulos están activos en tu plan actual.</p>
            </div>
          ) : (
            inactivos.map((m) => (
              <div key={m.key} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-white">{m.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{m.desc}</p>
                  <p className="text-xs text-emerald-400 mt-1 font-medium">{m.precio}</p>
                </div>
                <button
                  onClick={() => setSolicitando(m)}
                  className="shrink-0 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-5 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all"
                >
                  Solicitar Activación
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {solicitando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => !enviando && setSolicitando(null)} />
          <div className="relative w-full max-w-md bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-white">Confirmar Solicitud</h3>
              <button onClick={() => !enviando && setSolicitando(null)} className="text-gray-400 hover:text-white text-2xl leading-none cursor-pointer border-none bg-transparent">&times;</button>
            </div>
            <p className="text-sm text-gray-300 mb-4">
              Vas a solicitar la activación de <strong className="text-white">{solicitando.label}</strong>.
              El Super Administrador revisará y aprobará la solicitud.
            </p>
            <div className="mb-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">Comentario (opcional)</label>
              <textarea
                value={mensaje}
                onChange={(e) => setMensaje(e.target.value)}
                placeholder="Ej: Necesitamos este módulo para el próximo mes"
                rows={3}
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600 resize-none"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleSolicitar}
                disabled={enviando}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all disabled:opacity-40"
              >
                {enviando ? 'Enviando...' : 'Enviar Solicitud'}
              </button>
              <button
                onClick={() => setSolicitando(null)}
                disabled={enviando}
                className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
