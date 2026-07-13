import { useState, useEffect } from 'react';
import api from '../api';

export default function Gastos() {
  const [gastos, setGastos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ proveedor_nombre: '', descripcion: '', monto: '' });
  const [saving, setSaving] = useState(false);

  const cargar = () => {
    setLoading(true);
    api.get('/gastos/').then(({ data }) => setGastos(data)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { cargar(); }, []);

  const totalMes = gastos.reduce((acc, g) => {
    const fecha = new Date(g.fecha_gasto);
    const ahora = new Date();
    if (fecha.getMonth() === ahora.getMonth() && fecha.getFullYear() === ahora.getFullYear()) {
      return acc + g.monto;
    }
    return acc;
  }, 0);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/gastos/', {
        proveedor_nombre: form.proveedor_nombre,
        descripcion: form.descripcion || null,
        monto: parseFloat(form.monto),
      });
      setShowModal(false);
      setForm({ proveedor_nombre: '', descripcion: '', monto: '' });
      cargar();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este gasto?')) return;
    try {
      await api.delete(`/gastos/${id}`);
      cargar();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al eliminar');
    }
  };

  const formatear = (n) => n.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: '0' });

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Gastos y Proveedores</h1>
            <p className="text-sm text-gray-500 me-1">Registro de compras y egresos operativos</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-5 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all flex items-center gap-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Nuevo Gasto
          </button>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-rose-500/10 flex items-center justify-center text-lg shrink-0">📉</div>
          <div>
            <p className="text-sm text-gray-500 font-medium">Gastos del Mes</p>
            <p className="text-2xl font-bold text-white me-0.5">${formatear(totalMes)}</p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 animate-pulse">
                <div className="h-4 bg-gray-800 rounded w-1/3 mb-3" />
                <div className="h-3 bg-gray-800 rounded w-2/3" />
              </div>
            ))}
          </div>
        ) : gastos.length === 0 ? (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 text-center">
            <p className="text-gray-500 font-medium">No hay gastos registrados aún.</p>
          </div>
        ) : (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">Proveedor</th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">Descripción</th>
                  <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">Monto</th>
                  <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">Fecha</th>
                  <th className="w-10 px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {gastos.map((g) => (
                  <tr key={g.id} className="hover:bg-gray-800/30 transition-colors">
                    <td className="px-5 py-4 font-medium text-white">{g.proveedor_nombre}</td>
                    <td className="px-5 py-4 text-gray-400">{g.descripcion || '—'}</td>
                    <td className="px-5 py-4 text-right font-semibold text-rose-400">${formatear(g.monto)}</td>
                    <td className="px-5 py-4 text-right text-gray-400">{new Date(g.fecha_gasto).toLocaleDateString('es-CO')}</td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleDelete(g.id)}
                        className="text-gray-600 hover:text-red-400 transition-colors border-none bg-transparent cursor-pointer"
                        title="Eliminar"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowModal(false)}>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl w-full max-w-md p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-white">Registrar Gasto</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-white text-2xl leading-none cursor-pointer border-none bg-transparent">&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">Proveedor</label>
                <input name="proveedor_nombre" value={form.proveedor_nombre} onChange={handleChange} required placeholder="Ej. Distribuidora de Alimentos SAS" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">Descripción</label>
                <textarea name="descripcion" value={form.descripcion} onChange={handleChange} placeholder="Ej. Compra de carnes y verduras" rows={2} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600 resize-none" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">Monto ($)</label>
                <input name="monto" type="number" step="0.01" min="0" value={form.monto} onChange={handleChange} required placeholder="0" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600" />
              </div>
              <div className="flex gap-3 pe-2">
                <button type="submit" disabled={saving} className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all disabled:opacity-40">
                  {saving ? 'Guardando...' : 'Guardar Gasto'}
                </button>
                <button type="button" onClick={() => setShowModal(false)} disabled={saving} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all">
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
