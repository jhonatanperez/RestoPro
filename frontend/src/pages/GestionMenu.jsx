import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api';

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 cursor-pointer border-none ${
        checked ? 'bg-emerald-500' : 'bg-gray-300'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

function ProductoModal({ open, onClose, onSave, categorias, editProd }) {
  const [form, setForm] = useState({ nombre: '', descripcion: '', precio: '', categoria_id: '' });
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (editProd) {
      setForm({
        nombre: editProd.nombre,
        descripcion: editProd.descripcion || '',
        precio: String(editProd.precio),
        categoria_id: String(editProd.categoria_id),
      });
    } else {
      setForm({ nombre: '', descripcion: '', precio: '', categoria_id: categorias[0] ? String(categorias[0].id) : '' });
    }
    setError('');
  }, [editProd, open, categorias]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.nombre.trim()) { setError('El nombre es obligatorio'); return; }
    if (!form.precio || parseFloat(form.precio) < 0) { setError('Precio inválido'); return; }
    if (!form.categoria_id) { setError('Selecciona una categoría'); return; }

    setGuardando(true);
    try {
      const body = {
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim() || null,
        precio: parseFloat(form.precio),
        categoria_id: parseInt(form.categoria_id),
      };
      if (editProd) {
        const { data } = await api.put(`/productos/${editProd.id}`, body);
        onSave(data);
      } else {
        const { data } = await api.post('/productos', body);
        onSave(data);
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al guardar el producto');
    } finally {
      setGuardando(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-md mx-4 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">{editProd ? 'Editar Producto' : 'Nuevo Producto'}</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 dark:text-slate-500 hover:bg-gray-100 dark:hover:bg-slate-700 cursor-pointer border-none">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Nombre *</label>
            <input
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              placeholder="Ej: Cappuccino de la Casa"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Descripción</label>
            <textarea
              value={form.descripcion}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none"
              placeholder="Breve descripción del plato"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Categoría *</label>
              <select
                value={form.categoria_id}
                onChange={(e) => setForm({ ...form, categoria_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Precio ($) *</label>
              <input
                type="number"
                min="0"
                step="100"
                value={form.precio}
                onChange={(e) => setForm({ ...form, precio: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                placeholder="6500"
              />
            </div>
          </div>

          <div className="flex gap-3 pe-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-slate-300 bg-gray-100 dark:bg-slate-700 rounded-lg hover:bg-gray-200 dark:hover:bg-slate-600 transition-colors cursor-pointer border-none">
              Cancelar
            </button>
            <button type="submit" disabled={guardando} className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer border-none">
              {guardando ? 'Guardando...' : editProd ? 'Actualizar' : 'Crear Producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CategoriaModal({ open, onClose, onSave, editCat }) {
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (open) {
      if (editCat) {
        setNombre(editCat.nombre);
        setDescripcion(editCat.descripcion || '');
      } else {
        setNombre('');
        setDescripcion('');
      }
      setError('');
    }
  }, [open, editCat]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nombre.trim()) { setError('El nombre es obligatorio'); return; }
    setGuardando(true);
    try {
      if (editCat) {
        const { data } = await api.put(`/productos/categorias/${editCat.id}`, { nombre: nombre.trim(), descripcion: descripcion.trim() || null });
        onSave(data);
      } else {
        const { data } = await api.post('/productos/categorias', { nombre: nombre.trim(), descripcion: descripcion.trim() || null });
        onSave(data);
      }
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Error al guardar la categoría');
    } finally {
      setGuardando(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-sm mx-4 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">{editCat ? 'Editar Categoría' : 'Nueva Categoría'}</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 dark:text-slate-500 hover:bg-gray-100 dark:hover:bg-slate-700 cursor-pointer border-none">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Nombre *</label>
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none" placeholder="Ej: Cafetería Especializada" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Descripción</label>
            <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none" placeholder="Opcional" />
          </div>
          <button type="submit" disabled={guardando} className="w-full px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer border-none">
            {guardando ? 'Guardando...' : editCat ? 'Actualizar' : 'Crear Categoría'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function GestionMenu() {
  const { user } = useAuth();
  const [categorias, setCategorias] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [editProd, setEditProd] = useState(null);
  const [editCat, setEditCat] = useState(null);
  const [showProductoModal, setShowProductoModal] = useState(false);
  const [showCategoriaModal, setShowCategoriaModal] = useState(false);
  const [ToggleLoading, setToggleLoading] = useState({});

  const cargarDatos = useCallback(async () => {
    try {
      const { data } = await api.get('/productos/gestion');
      const cats = data.map((c) => ({ id: c.id, nombre: c.nombre, descripcion: c.descripcion }));
      const prods = data.flatMap((c) =>
        c.productos.map((p) => ({ ...p, categoria_nombre: c.nombre }))
      );
      setCategorias(cats);
      setProductos(prods);
    } catch {
      setCategorias([]);
      setProductos([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargarDatos(); }, [cargarDatos]);

  const handleToggleDisponible = async (prod) => {
    setToggleLoading((prev) => ({ ...prev, [prod.id]: true }));
    try {
      const { data } = await api.put(`/productos/${prod.id}`, { disponible: !prod.disponible });
      setProductos((prev) => prev.map((p) => p.id === prod.id ? { ...p, disponible: data.disponible } : p));
    } catch {
      // revertir error
    } finally {
      setToggleLoading((prev) => ({ ...prev, [prod.id]: false }));
    }
  };

  const handleSaveProducto = (nuevo) => {
    setProductos((prev) => {
      const idx = prev.findIndex((p) => p.id === nuevo.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...nuevo };
        return copy;
      }
      return [...prev, nuevo];
    });
  };

  const handleSaveCategoria = (nueva) => {
    setCategorias((prev) => {
      const idx = prev.findIndex((c) => c.id === nueva.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { id: nueva.id, nombre: nueva.nombre, descripcion: nueva.descripcion };
        return copy;
      }
      return [...prev, { id: nueva.id, nombre: nueva.nombre, descripcion: nueva.descripcion }];
    });
    setProductos((prev) => prev.map((p) => p.categoria_id === nueva.id ? { ...p, categoria_nombre: nueva.nombre } : p));
  };

  const handleDelete = async (prod) => {
    if (!window.confirm(`¿Desactivar ${prod.nombre}? Se ocultará del menú de meseros y clientes.`)) return;
    try {
      await api.delete(`/productos/${prod.id}`);
      setProductos((prev) => prev.map((p) => p.id === prod.id ? { ...p, disponible: false } : p));
    } catch {
      // silent
    }
  };

  if (cargando) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <div className="w-8 h-8 border-2 border-gray-300 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  const puedeEditar = user?.nombre_rol === 'Propietario' || user?.nombre_rol === 'Administrador' || user?.nombre_rol === 'Cocinero';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-slate-100">Gestión del Menú</h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">Administra productos, precios y disponibilidad</p>
        </div>
        {puedeEditar && (
          <div className="flex gap-2">
            <button onClick={() => setShowCategoriaModal(true)} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors cursor-pointer">
              + Categoría
            </button>
            <button onClick={() => { setEditProd(null); setShowProductoModal(true); }} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer border-none">
              + Producto
            </button>
          </div>
        )}
      </div>

      {categorias.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categorias.map((cat) => (
            <div key={cat.id} className="inline-flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-full text-sm">
              <span className="font-medium text-gray-700 dark:text-slate-300">{cat.nombre}</span>
              {puedeEditar && (
                <button
                  onClick={() => { setEditCat(cat); setShowCategoriaModal(true); }}
                  className="p-0.5 text-gray-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer border-none bg-transparent"
                  title="Editar categoría"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {productos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-gray-400 dark:text-slate-500">
          <svg className="w-16 h-16 mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          <p className="text-lg font-medium text-gray-600 dark:text-slate-300">No hay productos en el menú</p>
          <p className="text-sm mt-1">Agrega tu primer producto usando el botón de arriba</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Producto</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Categoría</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Precio</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Disponible</th>
                  {puedeEditar && <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                {productos.map((prod) => (
                  <tr key={prod.id} className={`hover:bg-gray-50 dark:hover:bg-slate-700/50 transition-colors ${!prod.disponible ? 'opacity-50' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-sm shrink-0">
                          {prod.nombre.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900 dark:text-slate-100">{prod.nombre}</p>
                          {prod.descripcion && <p className="text-xs text-gray-400 dark:text-slate-500 mt-0.5 max-w-xs truncate">{prod.descripcion}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800">
                        {prod.categoria_nombre}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-bold text-gray-900 dark:text-slate-100">
                      ${Number(prod.precio || 0).toLocaleString('es-CO')}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex justify-center">
                        {ToggleLoading[prod.id] ? (
                          <div className="w-5 h-5 border-2 border-gray-300 border-t-indigo-600 rounded-full animate-spin" />
                        ) : (
                          <Toggle checked={prod.disponible} onChange={() => handleToggleDisponible(prod)} />
                        )}
                      </div>
                    </td>
                    {puedeEditar && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => { setEditProd(prod); setShowProductoModal(true); }}
                            className="p-2 text-gray-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-colors cursor-pointer border-none"
                            title="Editar"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                          </button>
                          <button
                            onClick={() => handleDelete(prod)}
                            className="p-2 text-gray-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors cursor-pointer border-none"
                            title="Desactivar"
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" /></svg>
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {productos.length > 0 && (
        <div className="text-sm text-gray-400 dark:text-slate-500">
          {productos.filter((p) => p.disponible).length} disponibles &middot; {productos.filter((p) => !p.disponible).length} ocultos
        </div>
      )}

      <ProductoModal
        open={showProductoModal}
        onClose={() => setShowProductoModal(false)}
        onSave={handleSaveProducto}
        categorias={categorias}
        editProd={editProd}
      />

      <CategoriaModal
        open={showCategoriaModal}
        onClose={() => { setShowCategoriaModal(false); setEditCat(null); }}
        onSave={handleSaveCategoria}
        editCat={editCat}
      />
    </div>
  );
}
