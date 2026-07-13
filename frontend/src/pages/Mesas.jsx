import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { ESTADO_COLOR } from '../constants';

const ESTADO_ICON = {
  LIBRE: 'M5 13l4 4L19 7',
  OCUPADA: 'M12 9v2m0 4h.01M21 12a9 9 0 1 1 -18 0 9 9 0 0 1 18 0z',
  SUCIA: 'M19 7l-.867 12.142A2 2 0 0 1 16.138 21H7.862a2 2 0 0 1-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v3M4 7h16',
};

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const created = new Date(dateStr);
  if (isNaN(created.getTime())) return '';
  const min = Math.floor((Date.now() - created.getTime()) / 60000);
  if (min < 1) return 'recién';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `hace ${h}h ${m}m` : `hace ${h}h`;
}

export default function Mesas() {
  const { user } = useAuth();
  const [mesas, setMesas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedMesa, setSelectedMesa] = useState(null);
  const [modalMode, setModalMode] = useState(null);
  const [cuenta, setCuenta] = useState(null);
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [catFiltro, setCatFiltro] = useState('');
  const [carrito, setCarrito] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [cuentasMap, setCuentasMap] = useState({});
  const [showNuevaMesa, setShowNuevaMesa] = useState(false);
  const [nuevaMesaNumero, setNuevaMesaNumero] = useState('');

  const puedeGestionar = user?.nombre_rol === 'Propietario' || user?.nombre_rol === 'Administrador';
  const esAdminMesero = puedeGestionar || user?.nombre_rol === 'Mesero';

  const cargarMesas = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/mesas');
      setMesas(data);
    } catch {
      setError('Error al cargar las mesas');
    } finally {
      setLoading(false);
    }
  }, []);

  const cargarMenu = useCallback(async () => {
    try {
      const [catRes, prodRes] = await Promise.all([
        api.get('/menu/categorias'),
        api.get('/menu/productos', { params: { solo_disponibles: true } }),
      ]);
      setCategorias(catRes.data);
      setProductos(prodRes.data);
    } catch {}
  }, []);

  useEffect(() => { cargarMesas(); }, [cargarMesas]);
  useEffect(() => { cargarMenu(); }, [cargarMenu]);

  useEffect(() => {
    const occupied = mesas.filter((m) => m.estado === 'OCUPADA');
    if (occupied.length === 0) { setCuentasMap({}); return; }
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(
        occupied.map(async (mesa) => {
          try {
            const { data } = await api.get(`/pedidos/mesa/${mesa.id}/cuenta`);
            return [mesa.id, data];
          } catch { return [mesa.id, null]; }
        })
      );
      if (!cancelled) setCuentasMap(Object.fromEntries(entries));
    })();
    return () => { cancelled = true; };
  }, [mesas]);

  const recargarCuenta = useCallback(async () => {
    if (!selectedMesa || modalMode !== 'cuenta') return;
    try {
      const { data } = await api.get(`/pedidos/mesa/${selectedMesa.id}/cuenta`);
      setCuenta(data);
    } catch {}
  }, [selectedMesa, modalMode]);

  useEffect(() => {
    const handler = () => { cargarMesas(); recargarCuenta(); };
    window.addEventListener('ws-notification', handler);
    return () => window.removeEventListener('ws-notification', handler);
  }, [cargarMesas, recargarCuenta]);

  const handleEnviarPedido = async () => {
    if (carrito.length === 0) { toast.error( 'Agrega al menos un producto'); return; }
    if (!selectedMesa) return;
    setEnviando(true);
    try {
      const items = carrito.map((i) => ({ producto_id: i.producto_id, cantidad: i.cantidad }));
      const { data } = await api.post('/pedidos/registrar-item', {
        mesa_id: selectedMesa.id, usuario_id: user.id_usuario, items,
      });
      toast.success( data.mensaje);
      setCarrito([]); setCatFiltro(''); cerrarModal(); cargarMesas();
    } catch (err) {
      toast.error( err.response?.data?.detail || 'Error al enviar pedido');
    } finally { setEnviando(false); }
  };

  const handleCrearMesa = async () => {
    const num = Number(nuevaMesaNumero);
    if (!num || num < 1) { toast.error( 'Ingresa un número de mesa válido'); return; }
    try {
      await api.post('/mesas', { numero_mesa: num });
      toast.success( `Mesa #${num} creada correctamente`);
      setShowNuevaMesa(false); setNuevaMesaNumero(''); cargarMesas();
    } catch (err) {
      toast.error( err.response?.data?.detail || 'Error al crear mesa');
    }
  };

  const handleEliminarMesa = async (mesa) => {
    if (!window.confirm(`¿Eliminar Mesa #${mesa.numero_mesa} permanentemente?`)) return;
    try {
      await api.delete(`/mesas/${mesa.id}`);
      toast.success( `Mesa #${mesa.numero_mesa} eliminada`);
      cargarMesas();
    } catch (err) {
      toast.error( err.response?.data?.detail || 'Error al eliminar mesa');
    }
  };

  const handleLiberar = async (mesa) => {
    if (!window.confirm(`¿Liberar Mesa #${mesa.numero_mesa}?`)) return;
    try {
      const { data } = await api.post(`/mesas/${mesa.id}/liberar`);
      toast.success( data.mensaje);
      setMesas((prev) => prev.map((m) => m.id === mesa.id ? { ...m, estado: 'LIBRE' } : m));
      cargarMesas();
    } catch (err) {
      toast.error( err.response?.data?.detail || 'Error al liberar mesa');
    }
  };

  const verCuenta = async (mesa) => {
    try {
      const { data } = await api.get(`/pedidos/mesa/${mesa.id}/cuenta`);
      setCuenta(data);
      setSelectedMesa(mesa);
      setModalMode('cuenta');
    } catch (err) {
      toast.error( err.response?.data?.detail || 'Error al obtener cuenta');
    }
  };

  const eliminarItem = async (itemId) => {
    if (!window.confirm('¿Eliminar este item del pedido?')) return;
    try {
      const { data } = await api.delete(`/meseros-cocina/items/${itemId}`);
      if (data.detail && data.detail.includes('Pedido cancelado')) {
        toast.success( data.detail); cerrarModal(); cargarMesas();
      } else {
        toast.success( 'Item eliminado del pedido');
        verCuenta(selectedMesa);
      }
    } catch (err) {
      toast.error( err.response?.data?.detail || 'Error al eliminar item');
    }
  };

  const marcarItemEntregado = async (itemId) => {
    try {
      await api.patch(`/meseros-cocina/items/${itemId}/estado`, { estado_item: 'ENTREGADO' });
      setCuenta((prev) => ({
        ...prev,
        detalles: prev.detalles.map((d) => d.id === itemId ? { ...d, estado_item: 'ENTREGADO' } : d),
      }));
      toast.success( 'Item marcado como entregado');
    } catch (err) {
      toast.error( err.response?.data?.detail || 'Error al marcar item');
    }
  };

  const marcarPedidoEntregado = async () => {
    try {
      const { data } = await api.patch(`/meseros-cocina/pedidos/${cuenta.id}/estado`, { estado: 'ENTREGADO' });
      setCuenta((prev) => ({ ...prev, estado: data.estado }));
      setCuenta((prev) => ({
        ...prev,
        detalles: prev.detalles.map((d) => ({ ...d, estado_item: 'ENTREGADO' })),
      }));
      toast.success( 'Pedido marcado como entregado');
    } catch (err) {
      toast.error( err.response?.data?.detail || 'Error al marcar pedido');
    }
  };

  const cerrarModal = () => {
    setSelectedMesa(null); setModalMode(null); setCuenta(null);
    setCarrito([]); setCatFiltro('');
  };

  const agregarAlCarrito = (producto) => {
    setCarrito((prev) => {
      const exists = prev.find((i) => i.producto_id === producto.id);
      if (exists) return prev.map((i) => i.producto_id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i);
      return [...prev, { producto_id: producto.id, nombre: producto.nombre, cantidad: 1, precio_unitario: producto.precio }];
    });
  };

  const cambiarCantidad = (id, delta) => {
    setCarrito((prev) =>
      prev.map((i) => i.producto_id === id ? { ...i, cantidad: Math.max(1, i.cantidad + delta) } : i)
        .filter((i) => i.cantidad > 0)
    );
  };

  const quitarDelCarrito = (id) => {
    setCarrito((prev) => prev.filter((i) => i.producto_id !== id));
  };

  const productosFiltrados = catFiltro
    ? productos.filter((p) => p.categoria_id === Number(catFiltro))
    : productos;

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-5 py-6 space-y-4">
        <p className="text-center text-text-muted dark:text-slate-400 mt-16">Cargando mesas...</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-5 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="m-0 text-gray-900 dark:text-slate-100">Gestión de Mesas</h2>
        <div className="flex items-center gap-2">
          {puedeGestionar && (
            <button onClick={() => setShowNuevaMesa(true)}
              className="bg-primary hover:bg-primary-hover text-white font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer disabled:opacity-50 flex items-center gap-2">
              + Nueva Mesa
            </button>
          )}
          <button onClick={cargarMesas}
            className="bg-white dark:bg-slate-800 border border-border dark:border-slate-600 text-text-secondary dark:text-slate-400 hover:text-primary hover:border-primary rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Actualizar
          </button>
        </div>
      </div>

      {showNuevaMesa && (
        <div className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-300 dark:border-green-700 rounded-lg">
          <input type="number" min="1" placeholder="Número de mesa"
            value={nuevaMesaNumero}
            onChange={(e) => setNuevaMesaNumero(e.target.value)}
            className="px-3 py-2 border border-border dark:border-slate-600 rounded-lg text-sm w-44 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            onKeyDown={(e) => { if (e.key === 'Enter') handleCrearMesa(); }}
          />
          <button onClick={handleCrearMesa}
            className="bg-primary hover:bg-primary-hover text-white font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer flex items-center gap-2">Crear</button>
          <button onClick={() => { setShowNuevaMesa(false); setNuevaMesaNumero(''); }}
            className="bg-white dark:bg-slate-800 border border-border dark:border-slate-600 text-text-secondary dark:text-slate-400 hover:text-primary hover:border-primary rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer flex items-center gap-2">Cancelar</button>
        </div>
      )}

      {error && <p className="text-red-500 dark:text-red-400">{error}</p>}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {mesas.map((mesa) => {
          const color = ESTADO_COLOR[mesa.estado] || ESTADO_COLOR.LIBRE;
          const cuentaData = cuentasMap[mesa.id];
          const total = cuentaData?.total_acumulado;
          const tiempo = cuentaData?.fecha_creacion;
          const isClickable = (mesa.estado === 'LIBRE' && esAdminMesero) || mesa.estado === 'OCUPADA';

          const handleCardClick = () => {
            if (mesa.estado === 'LIBRE' && esAdminMesero) {
              setSelectedMesa(mesa); setModalMode('abrir'); setCarrito([]);
            } else if (mesa.estado === 'OCUPADA') {
              verCuenta(mesa);
            }
          };

          return (
            <div key={mesa.id}
              onClick={isClickable ? handleCardClick : undefined}
              className={`rounded-xl p-4 border-2 flex flex-col items-center gap-2 transition-all duration-200 ${isClickable ? 'cursor-pointer hover:shadow-lg hover:-translate-y-0.5' : ''}`}
              style={{ borderColor: color.border, background: color.bg }}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-3xl font-extrabold leading-none" style={{ color: color.text }}>
                  {mesa.numero_mesa}
                </span>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={ESTADO_ICON[mesa.estado]} />
                </svg>
              </div>
              <span className="px-3 py-0.5 rounded-full text-xs font-bold tracking-wider text-white" style={{ background: color.border }}>
                {mesa.estado}
              </span>

              {mesa.estado === 'OCUPADA' && total !== undefined && (
                <div className="text-center mt-1">
                  <p className="text-sm font-bold" style={{ color: color.text }}>${total.toLocaleString()}</p>
                  {tiempo && <p className="text-xs mt-0.5" style={{ color: color.text, opacity: 0.75 }}>{timeAgo(tiempo)}</p>}
                </div>
              )}

              <div className="flex flex-col gap-1.5 w-full mt-1">
                {mesa.estado === 'OCUPADA' && esAdminMesero && (
                  <button onClick={(e) => { e.stopPropagation(); setSelectedMesa(mesa); setModalMode('agregar'); setCarrito([]); }}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg px-3 py-1.5 text-xs transition-all duration-300 cursor-pointer w-full">
                    + Adición
                  </button>
                )}
                {mesa.estado === 'SUCIA' && esAdminMesero && (
                  <button onClick={(e) => { e.stopPropagation(); handleLiberar(mesa); }}
                    className="bg-success hover:bg-green-600 text-white font-medium rounded-lg px-3 py-1.5 text-xs transition-all duration-300 cursor-pointer w-full">
                    Liberar Mesa
                  </button>
                )}
                {puedeGestionar && (
                  <button onClick={(e) => { e.stopPropagation(); handleEliminarMesa(mesa); }}
                    className="bg-danger hover:bg-red-600 text-white font-medium rounded-lg px-3 py-1.5 text-xs transition-all duration-300 cursor-pointer w-full">
                    Eliminar
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalMode === 'cuenta' && cuenta && selectedMesa && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-5" onClick={cerrarModal}>
          <div className="bg-white dark:bg-card-bg rounded-2xl p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="m-0 text-gray-900 dark:text-slate-100">Cuenta - Mesa #{selectedMesa.numero_mesa}</h3>
              <button onClick={cerrarModal} className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 flex items-center justify-center cursor-pointer border-none text-text-secondary dark:text-slate-400 transition-colors">X</button>
            </div>

            <div className="flex flex-wrap items-center gap-3 mb-4 text-sm text-gray-700 dark:text-slate-300">
              <span>Pedido #{cuenta.id}</span>
              <span className={`px-3 py-0.5 rounded-full text-xs font-bold tracking-wider ${
                cuenta.estado === 'PENDIENTE' ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-300' :
                cuenta.estado === 'EN_PREPARACION' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300' :
                cuenta.estado === 'LISTO_PARA_ENTREGAR' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300' :
                cuenta.estado === 'ENTREGADO' ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300' :
                cuenta.estado === 'PAGADO' ? 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-300' :
                'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
              }`}>
                {cuenta.estado === 'PENDIENTE' ? '⏳ Pendiente' :
                 cuenta.estado === 'EN_PREPARACION' ? '👨‍🍳 En Preparación' :
                 cuenta.estado === 'LISTO_PARA_ENTREGAR' ? '🍽 Listo para Entregar' :
                 cuenta.estado === 'ENTREGADO' ? '✅ Entregado' :
                 cuenta.estado === 'PAGADO' ? '💳 Pagado' : cuenta.estado}
              </span>
              <span className="ml-auto font-bold text-text-primary dark:text-slate-100 text-base">Total: ${cuenta.total_acumulado.toLocaleString()}</span>
            </div>

            <div className="block md:hidden space-y-2">
              {cuenta.detalles.map((d) => (
                <div key={d.id} className="bg-gray-50 dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-gray-800 dark:text-slate-200">{d.producto}</p>
                      {d.notas && <p className="text-xs text-gray-400 dark:text-slate-500 italic mt-0.5">📝 {d.notas}</p>}
                    </div>
                    <span className="px-2 py-0.5 rounded-lg text-xs font-semibold shrink-0" style={{
                      color: d.estado_item === 'ENTREGADO' ? '#065f46' : '#92400e',
                      background: d.estado_item === 'ENTREGADO' ? '#d1fae5' : '#fef3c7',
                    }}>
                      {d.estado_item === 'EN_COCINA' ? '👨‍🍳 En Cocina' : d.estado_item === 'ENTREGADO' ? '✅ Entregado' : d.estado_item}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <span className="text-gray-500 dark:text-slate-400">{d.cantidad} x ${d.precio_unitario.toLocaleString()}</span>
                    <span className="font-bold text-gray-800 dark:text-slate-200">${d.subtotal.toLocaleString()}</span>
                  </div>
                  {esAdminMesero && d.estado_item === 'EN_COCINA' && (
                    <div className="mt-2 flex gap-2">
                      <button onClick={() => marcarItemEntregado(d.id)}
                        className="flex-1 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg py-2.5 text-xs transition-all duration-300 cursor-pointer border-none">🍽 Entregar</button>
                      <button onClick={() => eliminarItem(d.id)}
                        className="flex-1 bg-danger hover:bg-red-600 text-white font-medium rounded-lg py-2.5 text-xs transition-all duration-300 cursor-pointer border-none">✕ Eliminar</button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="hidden md:block">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr>
                    <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Producto</th>
                    <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Can</th>
                    <th className="text-right text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">P/U</th>
                    <th className="text-right text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Subtotal</th>
                    <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Estado</th>
                    {esAdminMesero && <th className="text-center text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-3 py-2 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Acción</th>}
                  </tr>
                </thead>
                <tbody>
                  {cuenta.detalles.map((d) => (
                    <tr key={d.id}>
                      <td className="text-left px-3 py-2 text-sm border-b border-border-light dark:border-slate-700 text-slate-900 dark:text-slate-200">
                        {d.producto}
                        {d.notas && <span className="block text-xs text-text-muted dark:text-slate-500 italic mt-0.5">📝 {d.notas}</span>}
                      </td>
                      <td className="px-3 py-2 text-sm border-b border-border-light dark:border-slate-700 text-slate-900 dark:text-slate-200">{d.cantidad}</td>
                      <td className="text-right px-3 py-2 text-sm border-b border-border-light dark:border-slate-700 text-slate-900 dark:text-slate-200">${d.precio_unitario.toLocaleString()}</td>
                      <td className="text-right px-3 py-2 text-sm border-b border-border-light dark:border-slate-700 text-slate-900 dark:text-slate-200">${d.subtotal.toLocaleString()}</td>
                      <td className="px-3 py-2 text-sm border-b border-border-light dark:border-slate-700">
                        <span className="px-2 py-0.5 rounded-lg text-xs font-semibold" style={{
                          color: d.estado_item === 'ENTREGADO' ? '#065f46' : '#92400e',
                          background: d.estado_item === 'ENTREGADO' ? '#d1fae5' : '#fef3c7',
                        }}>
                          {d.estado_item === 'EN_COCINA' ? '👨‍🍳 En Cocina' : d.estado_item === 'ENTREGADO' ? '✅ Entregado' : d.estado_item}
                        </span>
                      </td>
                      {esAdminMesero && (
                        <td className="text-center px-3 py-2 text-sm border-b border-border-light">
                          <div className="flex items-center justify-center gap-1">
                            {d.estado_item === 'EN_COCINA' && (
                              <>
                                <button onClick={() => marcarItemEntregado(d.id)}
                                  className="bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg px-3 py-1 text-xs transition-all duration-300 cursor-pointer">🍽 Entregar</button>
                                <button onClick={() => eliminarItem(d.id)}
                                  className="bg-danger hover:bg-red-600 text-white font-medium rounded-lg px-3 py-1 text-xs transition-all duration-300 cursor-pointer">✕</button>
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between mt-4 pt-3 border-t border-border-light dark:border-slate-700">
              <div className="font-bold text-lg text-gray-900 dark:text-slate-100">Total: ${cuenta.total_acumulado.toLocaleString()}</div>
              {esAdminMesero && (cuenta.estado === 'LISTO_PARA_ENTREGAR') && (
                <button onClick={() => marcarPedidoEntregado()}
                  className="bg-success hover:bg-green-600 text-white font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer flex items-center gap-1.5">
                  ✅ Marcar Todo como Entregado
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {(modalMode === 'abrir' || modalMode === 'agregar') && selectedMesa && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-5" onClick={cerrarModal}>
          <div className="bg-white dark:bg-card-bg rounded-2xl p-6 w-full max-h-[90vh] overflow-y-auto shadow-2xl" style={{ maxWidth: 800 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="m-0 text-gray-900 dark:text-slate-100">
                {modalMode === 'abrir' ? `Abrir Pedido - Mesa #${selectedMesa.numero_mesa}` : `Adición - Mesa #${selectedMesa.numero_mesa}`}
              </h3>
              <button onClick={cerrarModal} className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 flex items-center justify-center cursor-pointer border-none text-text-secondary dark:text-slate-400 transition-colors">X</button>
            </div>

            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1 min-w-0">
                <h4 className="text-gray-900 dark:text-slate-100">Menú</h4>
                <select value={catFiltro} onChange={(e) => setCatFiltro(e.target.value)}
                  className="w-full mb-2 px-3 py-2 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                  <option value="">Todas las categorías</option>
                  {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {productosFiltrados.map((p) => (
                    <div key={p.id} className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-2.5 flex flex-col gap-1.5">
                      <div>
                        <strong className="text-sm text-slate-900 dark:text-slate-200">{p.nombre}</strong>
                        <span className="font-bold text-text-primary dark:text-slate-100 text-sm block mt-1">${p.precio.toLocaleString()}</span>
                      </div>
                      <button type="button" onClick={() => agregarAlCarrito(p)}
                        className="self-end mt-1 bg-primary hover:bg-primary-hover text-white rounded px-2.5 py-1 text-xs cursor-pointer transition-colors">+ Agregar</button>
                    </div>
                  ))}
                  {productosFiltrados.length === 0 && <p className="text-text-muted dark:text-slate-400 col-span-2">No hay productos disponibles.</p>}
                </div>
              </div>

              <div className="w-full md:w-72 flex-shrink-0">
                <h4 className="text-gray-900 dark:text-slate-100">Carrito</h4>
                {carrito.length === 0 ? (
                  <p className="text-text-muted dark:text-slate-400 text-center p-5">Selecciona productos del menú</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto my-2">
                    {carrito.map((item) => (
                      <div key={item.producto_id} className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-2">
                        <div className="flex items-center gap-2 mb-1">
                          <strong className="flex-1 text-sm text-slate-900 dark:text-slate-200">{item.nombre}</strong>
                          <span className="font-bold text-text-primary dark:text-slate-100 text-sm">${(item.precio_unitario * item.cantidad).toLocaleString()}</span>
                          <button onClick={() => quitarDelCarrito(item.producto_id)}
                            className="bg-red-100 text-red-600 border-none rounded cursor-pointer px-2 py-0.5 font-bold text-xs">X</button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => cambiarCantidad(item.producto_id, -1)}
                            className="w-6 h-6 bg-primary text-white border-none rounded flex items-center justify-center cursor-pointer font-bold text-sm">-</button>
                          <span className="min-w-5 text-center font-bold text-sm">{item.cantidad}</span>
                          <button onClick={() => cambiarCantidad(item.producto_id, 1)}
                            className="w-6 h-6 bg-primary text-white border-none rounded flex items-center justify-center cursor-pointer font-bold text-sm">+</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <button disabled={carrito.length === 0 || enviando} onClick={handleEnviarPedido}
                  className="w-full bg-primary hover:bg-primary-hover text-white font-medium rounded-lg py-2.5 transition-all duration-300 cursor-pointer disabled:opacity-50 mt-2">
                  {enviando ? 'Enviando...' : modalMode === 'abrir' ? 'Abrir Pedido' : 'Agregar Items'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
