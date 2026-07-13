import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const DATA_INICIAL = [
  { id: 1, nombre: 'Tomate Chonto', stock: '15.5 kg', min: 5, ubicacion: 'Estante A - Fila 1', categoria: 'Verduras', vence_en: '3 días' },
  { id: 2, nombre: 'Carne de Res (Posta)', stock: '22.0 kg', min: 10, ubicacion: 'Congelador 2', categoria: 'Carnes', vence_en: '5 días' },
  { id: 3, nombre: 'Arroz Blanco', stock: '4.0 kg', min: 5, ubicacion: 'Estante A - Fila 3', categoria: 'Granos', vence_en: '45 días' },
  { id: 4, nombre: 'Limón Naranja', stock: '2.0 kg', min: 5, ubicacion: 'Canasta baja', categoria: 'Frutas', vence_en: '2 días' },
];

const CATEGORIAS = ['Todos', 'Verduras', 'Frutas', 'Carnes', 'Granos', 'Lácteos'];

function parseStock(ser) {
  const str = String(ser);
  const num = parseFloat(str);
  const unidad = str.replace(/[\d\s.]/g, '') || 'kg';
  return { cantidad: num, unidad };
}

function formatStock(cantidad, unidad) {
  return `${cantidad.toFixed(1)} ${unidad}`;
}

function diasVence(texto) {
  if (!texto || texto === 'Sin fecha') return 999;
  if (/^\d{4}-\d{2}-\d{2}/.test(texto)) {
    const diff = new Date(texto) - new Date();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }
  const m = texto.match(/\d+/);
  return m ? parseInt(m[0], 10) : 999;
}

const nextId = (() => {
  let id = 5;
  return () => id++;
})();

export default function Insumos() {
  const { user } = useAuth();
  const puedeEditar = user?.nombre_rol === 'Administrador' || user?.nombre_rol === 'Cajero' || user?.nombre_rol === 'Cocinero' || user?.nombre_rol === 'Propietario';

  const [insumos, setInsumos] = useState(DATA_INICIAL);

  useEffect(() => {
    api.get('/inventario/productos').then(({ data }) => {
      if (Array.isArray(data) && data.length > 0) {
        setInsumos(data.map((p) => ({
          id: p.id,
          nombre: p.nombre,
          stock: `${p.stock_total} ${p.unidad_medida || 'UND'}`,
          min: p.stock_minimo,
          ubicacion: p.ubicacion || 'Sin ubicación',
          categoria: p.categoria || 'General',
          vence_en: p.fecha_vencimiento ? p.fecha_vencimiento : 'Sin fecha',
        })));
      }
    }).catch(() => {});
  }, []);
  const [categoriaActiva, setCategoriaActiva] = useState('Todos');
  const [cantidades, setCantidades] = useState({});
  const [retiros, setRetiros] = useState([]);
  const [devoluciones, setDevoluciones] = useState({});
  const [selectedRetiroId, setSelectedRetiroId] = useState(null);
  const [mensaje, setMensaje] = useState(null);

  const [modoPanel, setModoPanel] = useState('retirar');
  const [showModal, setShowModal] = useState(false);
  const [editingInsumo, setEditingInsumo] = useState(null);
  const [nuevoInsumo, setNuevoInsumo] = useState({ nombre: '', stock: '', min: '', ubicacion: '', categoria: 'Verduras', unidad_medida: 'UND', vence_en:  ''});
  const [agregandoStock, setAgregandoStock] = useState(null);
  const [showMermaModal, setShowMermaModal] = useState(false);
  const [mermaForm, setMermaForm] = useState({ producto_id: '', cantidad: '', motivo: 'Vencido' });
  const [mermaSearch, setMermaSearch] = useState('');

  const fileInputRef = useRef(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [showUpload, setShowUpload] = useState(false);

  const retiroSeleccionado = retiros.find((r) => r.id === selectedRetiroId) || null;
  const filtrados = categoriaActiva === 'Todos'
    ? insumos
    : insumos.filter((i) => i.categoria === categoriaActiva);

  const getCantidad = (id) => cantidades[id] || 0;
  const totalInsumos = Object.keys(cantidades).length;

  const totalDevoluciones = Object.values(devoluciones).reduce((sum, v) => sum + (v || 0), 0);

  const cambiarCant = (id, delta) => {
    setCantidades((prev) => {
      const actual = prev[id] || 0;
      const nueva = Math.max(0, actual + delta);
      if (nueva === 0) {
        const { [id]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: nueva };
    });
  };

  const seleccionarRetiro = (id) => {
    setSelectedRetiroId(id);
    setDevoluciones({});
  };

  const handleDevolucionChange = (insumoId, valor) => {
    const num = Math.max(0, parseFloat(valor) || 0);
    setDevoluciones((prev) => {
      if (num === 0) {
        const { [insumoId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [insumoId]: num };
    });
  };

  const handleConfirmarRetiro = async () => {
    if (totalInsumos === 0) return;

    const items = Object.entries(cantidades).map(([id, cantidad]) => {
      const insumo = insumos.find((i) => i.id === Number(id));
      const { cantidad: stockNum, unidad } = parseStock(insumo?.stock || '0 kg' );
      return { insumoId: Number(id), nombre: insumo?.nombre || '', cantidad, stockNum, unidad };
    });

    for (const item of items) {
      if (item.cantidad > item.stockNum) {
        alert(`Stock insuficiente para ${item.nombre}. Disponible: ${item.stockNum} ${item.unidad}, solicitado: ${item.cantidad} ${item.unidad}`);
        return;
      }
    }

    for (const item of items) {
      try {
        await api.post('/inventario/retirar', {
          producto_id: item.insumoId,
          cantidad_retirar: item.cantidad,
          motivo: 'Retiro desde inventario',
        });
      } catch (err) {
        alert(err.response?.data?.detail || `Error al retirar ${item.nombre}`);
        return;
      }
    }

    setInsumos((prev) => prev.map((i) => {
      const { cantidad: stockNum, unidad } = parseStock(i.stock);
      const retirando = getCantidad(i.id);
      return { ...i, stock: formatStock(stockNum - (retirando > 0 ? retirando : 0), unidad) };
    }));
    setRetiros((prev) => [...prev, { id: Date.now(), eimestamp: new Date().toLocaleString(), items }]);
    setCantidades({});
    const detalle = items.map((i) => `${i.nombre}: ${i.cantidad} ${i.unidad}`).join(', ');
    try {
      await api.post('/auditoria/logs', {
        usuario_nombre: user?.nombre || 'Desconocido',
        rol: user?.nombre_rol || '',
        modulo: 'Inventario',
        accion: `Retirar ${items.length} insumo(s) del inventario`,
        detalles: detalle,
      });
    } catch { /* offline */ }
    setMensaje(`✅ ${items.length} insumo(s) retirado(s)`);
    setTimeout(() => setMensaje(null), 3000);
  };

  const handleConfirmarDevolucion = async () => {
    const total = Object.values(devoluciones).reduce((s, v) => s + (v || 0), 0);
    if (total === 0 || !retiroSeleccionado) return;
    setInsumos((prev) => prev.map((i) => {
      const devolver = devoluciones[i.id] || 0;
      if (devolver === 0) return i;
      const { cantidad: stockNum, unidad } = parseStock(i.stock);
      return { ...i, stock: formatStock(stockNum + devolver, unidad) };
    }));
    setDevoluciones({});
    setSelectedRetiroId(null);
    try {
      const items = Object.entries(devoluciones).filter(([, v]) => v > 0).map(([id, v]) => {
        const ins = insumos.find((i) => i.id === Number(id));
        return `${ins?.nombre || id}: ${v}`;
      }).join(', ');
      await api.post('/auditoria/logs', {
        usuario_nombre: user?.nombre || 'Desconocido',
        rol: user?.nombre_rol || '',
        modulo:'Inventario' ,
        accion: 'Devolver insumos al inventario',
        detalles: items || `Devolución de retiro #${retiroSeleccionado?.id}`,
      });
    } catch { /* offline */ }
    setMensaje(`✅ ${total.toFixed(1)} devuelto(s) al inventario`);
    setTimeout(() => setMensaje(null), 3000);
  };

  const handleAbrirEditar = (insumo) => {
    const { cantidad, unidad } = parseStock(insumo.stock);
    const esFecha = /^\d{4}-\d{2}-\d{2}/.test(insumo.vence_en);
    setEditingInsumo(insumo);
    setNuevoInsumo({
      nombre: insumo.nombre,
      stock: String(cantidad),
      min: String(insumo.min),
      ubicacion: insumo.ubicacion,
      categoria: insumo.categoria,
      unidad_medida: unidad,
      vence_en: esFecha ? insumo.vence_en.slice(0, 10) : '',
    });
    setShowModal(true);
  };

  const handleAbrirAgregar = () => {
    setEditingInsumo(null);
    setAgregandoStock(null);
    setNuevoInsumo({ nombre: '', stock: '', min: '', ubicacion: '', categoria: 'Verduras', unidad_medida: 'UND', vence_en:  ''});
    setShowModal(true);
  };

  const handleAgregarStock = (insumo) => {
    const { unidad } = parseStock(insumo.stock);
    setEditingInsumo(null);
    setAgregandoStock(insumo);
    setNuevoInsumo({
      nombre: insumo.nombre,
      stock: '',
      min: String(insumo.min),
      ubicacion: insumo.ubicacion,
      categoria: insumo.categoria,
      unidad_medida: unidad,
      vence_en: '',
    });
    setShowModal(true);
  };

  const handleGuardarInsumo = async (e) => {
    e.preventDefault();
    const nombre = nuevoInsumo.nombre.trim();
    if (!nombre) return;

    const cantidad = parseFloat(nuevoInsumo.stock) || 0;
    const unidad = nuevoInsumo.unidad_medida || 'UND';
    const stockSer = `${cantidad.toFixed(1)} ${unidad}`;
    const _vence = nuevoInsumo.vence_en
      ? (() => { const d = Math.ceil((new Date(nuevoInsumo.vence_en) - new Date()) / (1000 * 60 * 60 * 24)); return d > 0 ? `${d} días` : d === 0 ?'Hoy' : 'Vencido'; })()
      :'Sin fecha';

    if (agregandoStock) {
      const { cantidad: stockbase, unidad: unidadBase } = parseStock(agregandoStock.stock);
      const nuevototal = stockbase + cantidad;
      const nuevoStockSer = `${nuevototal.toFixed(1)} ${unidadBase}`;
      try {
        await api.put(`/inventario/productos/${agregandoStock.id}/stock`, {
          cantidad_agregar: cantidad,
        });
      } catch { /* offline */ }
      setInsumos((prev) => prev.map((i) =>
        i.id === agregandoStock.id
          ? { ...i, stock: nuevoStockSer, vence_en: _vence !=='Sin fecha' ? _vence: i.vence_en }
          : i
      ));
      try {
        await api.post('/auditoria/logs', {
          usuario_nombre: user?.nombre || 'Desconocido',
          rol: user?.nombre_rol || '',
          modulo:'Inventario' ,
          accion: `Agregar stock a  ${nombre} `,
          detalles: `+${cantidad} ${unidad} (aneerior: ${agregandoStock.stock}, nuevo: ${nuevoStockSer})`,
        });
      } catch { /* offline */ }
      setMensaje(`✅  ${nombre} : +${cantidad} ${unidad} (ahora ${nuevoStockSer})`);
    } else if (editingInsumo) {
      setInsumos((prev) => prev.map((i) =>
        i.id === editingInsumo.id
          ? { ...i, nombre, stock: stockSer, min: parseFloat(nuevoInsumo.min) || 0, ubicacion: nuevoInsumo.ubicacion.trim() ||'Sin ubicación' , categoria: nuevoInsumo.categoria, vence_en: _vence}
          : i
      ));
      try {
        await api.post('/auditoria/logs', {
          usuario_nombre: user?.nombre || 'Desconocido',
          rol: user?.nombre_rol || '',
          modulo:'Inventario' ,
          accion: `Editar insumo  ${nombre} `,
          detalles: `Stock: ${stockSer}, Mín: ${nuevoInsumo.min}, Categoría: ${nuevoInsumo.categoria}`,
        });
      } catch { /* offline */ }
      setMensaje(`✅  ${nombre}  actualizado`);
    } else {
      try {
        const { data: nuevoProducto } = await api.post('/inventario/productos', {
          nombre,
          stock_total: cantidad,
          stock_minimo: parseFloat(nuevoInsumo.min) || 0,
          unidad_medida: unidad,
          ubicacion: nuevoInsumo.ubicacion.trim() || null,
          categoria: nuevoInsumo.categoria,
          fecha_vencimiento: nuevoInsumo.vence_en || null,
        });
        setInsumos((prev) => [...prev, {
          id: nuevoProducto.id,
          nombre: nuevoProducto.nombre,
          stock: `${nuevoProducto.stock_total} ${nuevoProducto.unidad_medida || 'UND'}`,
          min: nuevoProducto.stock_minimo,
          ubicacion: nuevoProducto.ubicacion || 'Sin ubicación',
          categoria: nuevoProducto.categoria || 'General',
          vence_en: nuevoProducto.fecha_vencimiento || 'Sin fecha',
        }]);
        setMensaje(`✅ ${nombre} agregado al inventario`);
      } catch (err) {
        const detail = err.response?.data?.detail;
        alert(typeof detail === 'string' ? detail : 'Error al crear el producto');
        return;
      }
    }
    setShowModal(false);
    setEditingInsumo(null);
    setAgregandoStock(null);
    setNuevoInsumo({ nombre: '', stock: '', min: '', ubicacion: '', categoria: 'Verduras', unidad_medida: 'UND', vence_en:  ''});
    setTimeout(() => setMensaje(null), 3000);
  };

  const handleDescargarPlantilla = async () => {
    try {
      const resp = await api.get('/inventario/descargar-plantilla', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([resp.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'plantilla_inventario.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setMensaje('⚠️ No se pudo descargar la plantilla');
      setTimeout(() => setMensaje(null), 3000);
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadFile(file);
      setUploadResult(null);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      setUploadFile(file);
      setUploadResult(null);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleProcesarUpload = async () => {
    if (!uploadFile) return;
    setUploadLoading(true);
    setUploadResult(null);
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      const { data } = await api.post('/inventario/cargar-excel', formData);
      const msg = data.total_errores > 0
        ? `¡Éxito! Se importaron ${data.importados} producto(s). ${data.total_errores} fila(s) con errores.`
        : `¡Éxito! Se importaron ${data.importados} producto(s) correctamente.`;
      setUploadResult({ tipo: 'exito', mensaje: msg });
      await cargarInsumosBackend();
    } catch (err) {
      const detalle = err.response?.data?.detail || 'Error al procesar el archivo';
      const mensaje = Array.isArray(detalle) ? detalle.map((d) => d.msg || String(d)).join('; ') : detalle;
      setUploadResult({ tipo: 'error', mensaje });
    } finally {
      setUploadLoading(false);
      setUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleEliminarInsumo = async (insumo) => {
    if (!window.confirm(`¿Eliminar ${insumo.nombre} del inventario? Esta acción no se puede deshacer.`)) return;

    try {
      await api.delete(`/inventario/productos/${insumo.id}`);
    } catch { /* offline */ }

    setInsumos((prev) => prev.filter((i) => i.id !== insumo.id));
    setMensaje(`🗑️  ${insumo.nombre}  eliminado del inventario`);
    setTimeout(() => setMensaje(null), 3000);
  };

  const cargarInsumosBackend = async () => {
    try {
      const { data } = await api.get('/inventario/productos');
      if (Array.isArray(data) && data.length > 0) {
        setInsumos(data.map((p) => ({
          id: p.id,
          nombre: p.nombre,
          stock: `${p.stock_total} ${p.unidad_medida || 'kg'}`,
          min: p.stock_minimo,
          ubicacion: p.ubicacion || 'Sin ubicación',
          categoria: p.categoria || 'Varios',
          vence_en: p.fecha_vencimiento
            ? (() => {
                const d = Math.ceil((new Date(p.fecha_vencimiento) - new Date()) / (1000 * 60 * 60 * 24));
                return d > 0 ? `${d} días` : d === 0 ? 'Hoy' : 'Vencido';
              })()
            : 'Sin fecha',
        })));
      }
    } catch {
      // fallback a DATA_INICIAL
    }
  };

  const handleReportarMerma = async () => {
    const prodId = Number(mermaForm.producto_id);
    const cantidad = parseFloat(mermaForm.cantidad);
    if (!prodId || !cantidad || cantidad <= 0) return;

    const prod = insumos.find((i) => i.id === prodId);
    try {
      await api.post('/inventario/merma', {
        producto_id: prodId,
        cantidad_perdida: cantidad,
        motivo: mermaForm.motivo,
      });
    } catch {
      try {
        await api.post('/auditoria/logs', {
          usuario_nombre: user?.nombre || 'Desconocido',
          rol: user?.nombre_rol || '',
          modulo:'Inventario' ,
          accion: `Reportar merma de ${cantidad} del producto '${prod?.nombre}'`,
          detalles: `Motivo: ${mermaForm.motivo}. Modo local (sin conexión al servidor de inventario).`,
        });
      } catch {
        // completameneegoffline, segomieegauditoría
      }
    }

    setInsumos((prev) =>
      prev.map((i) => {
        if (i.id !== prodId) return i;
        const { cantidad: stockNum, unidad } = parseStock(i.stock);
        const nuevo = Math.max(0, stockNum - cantidad);
        return { ...i, stock: formatStock(nuevo, unidad) };
      })
    );
    setMensaje(`⚠️ Merma registrada: ${cantidad} de ${prod?.nombre} — Motivo: ${mermaForm.motivo}`);
    setShowMermaModal(false);
    setMermaForm({ producto_id: '', cantidad: '', motivo: 'Vencido' });
    setMermaSearch('');
    setTimeout(() => setMensaje(null), 4000);
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col">
      {mensaje && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-600 text-white px-6 py-3 rounded-xl text-sm font-bold shadow-lg animate-fade-in">
          {mensaje}
        </div>
      )}

      {user?.nombre_rol === 'Administrador' && (
        <div className="flex-shrink-0 bg-white border-b border-gray-200 px-6 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowUpload((v) => !v)}
              className="flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer bg-transparent border-none"
            >
              <svg className={`w-4 h-4 transition-transform ${showUpload ? 'rotate-90' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
              Carga masiva desde Excel
            </button>
            <button
              onClick={handleDescargarPlantilla}
              className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-indigo-600 transition-colors cursor-pointer bg-transparent border-none"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Descargar Plantilla
            </button>
          </div>

          {showUpload && (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onClick={handleUploadClick}
              className="mt-3 border-2 border-dashed border-indigo-300 bg-indigo-50/40 rounded-xl p-8 flex flex-col items-center justify-center gap-3 transition-colors hover:border-indigo-400 hover:bg-indigo-50/60 cursor-pointer"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              {uploadFile ? (
                <>
                  <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" />
                    </svg>
                  </div>
                  <p className="text-sm font-semibold text-indigo-700 m-0">{uploadFile.name}</p>
                  <span className="text-xs text-gray-400">{(uploadFile.size / 1024).toFixed(1)} KB</span>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleProcesarUpload(); }}
                    disabled={uploadLoading}
                    className="mt-1 px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm font-bold shadow-md hover:shadow-lg active:scale-[0.98] transition-all duration-200 cursor-pointer border-none"
                  >
                    {uploadLoading ? (
                      <span className="flex items-center gap-2">
                        <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Procesando archivo...
                      </span>
                    ) : (
                      'PROCESAR Y SUBIR INVENTARIO'
                    )}
                  </button>
                </>
              ) : (
                <>
                  <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-500 flex items-center justify-center">
                    <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-gray-500 m-0">
                    Arrastra aquí tu archivo de inventario .xlsx o haz clic para buscarlo
                  </p>
                  <span className="text-xs text-gray-400">Formatos aceptados: .xlsx, .xls, .csv</span>
                </>
              )}

              {uploadResult && (
                <div className={`mt-2 px-5 py-3 rounded-xl text-sm font-bold ${
                  uploadResult.tipo === 'exito'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}>
                  {uploadResult.mensaje}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex-shrink-0 flex items-center gap-3 px-6 py-3 bg-white border-b border-gray-200 overflow-x-auto">
        <div className="flex gap-2 min-w-max">
          {CATEGORIAS.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoriaActiva(cat)}
              className={`px-6 py-3 rounded-xl text-sm font-bold transition-all duration-200 cursor-pointer select-none touch-manipulation ${
                categoriaActiva === cat
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        {puedeEditar && (
          <>
            <button
              onClick={() => setShowMermaModal(true)}
              className="flex-shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 active:scale-95 transition-all duration-200 cursor-pointer border-none shadow-sm"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
              Reportar Merma
            </button>
            <button
              onClick={handleAbrirAgregar}
              className="flex-shrink-0 flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 active:scale-95 transition-all duration-200 cursor-pointer border-none shadow-sm"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Agregar insumo
            </button>
          </>
        )}
      </div>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtrados.map((insumo) => {
              const stock = parseStock(insumo.stock);
              const critico = stock.cantidad <= insumo.min;
              const vence = diasVence(insumo.vence_en);
              const cantidad = getCantidad(insumo.id);

              return (
                <div
                  key={insumo.id}
                  className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-800 leading-tight m-0">{insumo.nombre}</h3>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {puedeEditar && (
                        <>
                          <button
                            onClick={() => handleAgregarStock(insumo)}
                            className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 hover:bg-emerald-200 hover:text-emerald-700 flex items-center justify-center transition-all cursor-pointer border-none"
                            title="Agregar stock"
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                            </svg>
                          </button>
                          <button
                            onClick={() => handleAbrirEditar(insumo)}
                            className="w-8 h-8 rounded-lg bg-gray-100 text-gray-400 hover:bg-indigo-100 hover:text-indigo-600 flex items-center justify-center transition-all cursor-pointer border-none"
                            title="Editar insumo"
                          >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                        </>
                      )}
                      {user?.nombre_rol === 'Administrador' && (
                        <button
                          onClick={() => handleEliminarInsumo(insumo)}
                          className="w-8 h-8 rounded-lg bg-gray-100 text-gray-400 hover:bg-red-100 hover:text-red-600 flex items-center justify-center transition-all cursor-pointer border-none"
                          title="Eliminar insumo"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      )}
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${
                        vence < 3 ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-500'
                      }`}>
                        {vence < 3 ? '⚠️ ' : ''}Vence en {insumo.vence_en}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`text-lg font-extrabold ${critico ? 'text-rose-500' : 'text-emerald-600'}`}>
                      {insumo.stock}
                    </span>
                    {critico && (
                      <span className="flex items-center gap-1 text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                        </svg>
                        Stock Crítico
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-gray-500">
                    <svg className="w-3.5 h-3.5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                    </svg>
                    {insumo.ubicacion}
                  </div>

                  {modoPanel === 'devolver' ? (
                    <div className="flex items-center justify-between me-auto pe-2 border-r border-gray-100">
                      <span className="text-sm font-semibold text-gray-600">Devolver</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={devoluciones[insumo.id] || ''}
                          onChange={(e) => handleDevolucionChange(insumo.id, e.target.value)}
                          placeholder="0"
                          className="w-20 text-center text-base font-bold border border-gray-300 bg-white rounded-lg px-2 py-2 outline-none focus:ring-2 focus:ring-indigo-400"
                        />
                        <span className="text-xs text-gray-400">{stock.unidad}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between me-auto pe-2 border-r border-gray-100">
                      <button
                        onClick={() => cambiarCant(insumo.id, -1)}
                        disabled={cantidad === 0}
                        className="w-12 h-12 rounded-xl bg-gray-100 text-gray-600 text-2xl font-bold flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-200 active:scale-95 transition-all duration-150 cursor-pointer select-none touch-manipulation border-none"
                      >
                        −
                      </button>
                      <span className="text-xl font-extrabold text-indigo-600 min-w-[48px] text-center select-none">
                        {cantidad}
                      </span>
                      <button
                        onClick={() => cambiarCant(insumo.id, 1)}
                        className="w-12 h-12 rounded-xl bg-indigo-600 text-white text-2xl font-bold flex items-center justify-center hover:bg-indigo-700 active:scale-95 transition-all duration-150 cursor-pointer select-none touch-manipulation border-none shadow-sm"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {filtrados.length === 0 && (
              <div className="col-span-full text-center py-20 text-gray-400 text-sm">
                No hay insumos en esta categoría
              </div>
            )}
          </div>
        </div>

        <div className="lg:w-[35%] bg-gray-50 border-r lg:border-r-0 lg:border-l border-gray-200 flex flex-col">
          <div className="flex border-b border-gray-200 bg-white">
            <button
              onClick={() => setModoPanel('retirar')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-4 text-sm font-bold transition-all duration-200 cursor-pointer border-none ${
                modoPanel === 'retirar'
                  ? 'text-indigo-600 bg-white shadow-[inset_0_-3px_0_#4f46e5]'
                  : 'text-gray-400 bg-gray-50 hover:text-gray-600'
              }`}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              Retirar
            </button>
            <button
              onClick={() => setModoPanel('devolver')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-4 text-sm font-bold transition-all duration-200 cursor-pointer border-none ${
                modoPanel === 'devolver'
                  ? 'text-amber-600 bg-white shadow-[inset_0_-3px_0_#d97706]'
                  : 'text-gray-400 bg-gray-50 hover:text-gray-600'
              }`}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
              </svg>
              Devolver
            </button>
          </div>

          {modoPanel === 'retirar' ? (
            <>
              {totalInsumos === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 py-12">
                  <svg className="w-12 h-12 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                  </svg>
                  <p className="text-sm text-gray-400 text-center m-0">Selecciona insumos para retirar</p>
                </div>
              ) : (
                <div className="flex-1 flex flex-col min-h-0">
                  <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
                    {Object.entries(cantidades).map(([id, cantidad]) => {
                      const insumo = insumos.find((i) => i.id === Number(id));
                      if (!insumo) return null;
                      const { unidad } = parseStock(insumo.stock);
                      return (
                        <div key={id} className="flex items-center justify-between bg-white rounded-lg px-4 py-3 border border-gray-100">
                          <div className="flex-1 min-w-0 mr-3">
                            <p className="text-sm font-semibold text-gray-800 m-0 truncate">{insumo.nombre}</p>
                            <p className="text-xs text-gray-400 m-0">{insumo.ubicacion}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-extrabold text-indigo-600">{cantidad}</span>
                            <span className="text-xs text-gray-400">{unidad}</span>
                            <button
                              onClick={() => cambiarCant(Number(id), -cantidad)}
                              className="w-8 h-8 rounded-lg bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-600 flex items-center justify-center transition-all cursor-pointer border-none"
                            >
                              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="px-6 py-4 border-t border-gray-200 bg-white space-y-2">
                    <button
                      onClick={handleConfirmarRetiro}
                      disabled={totalInsumos === 0}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl text-base shadow-lg hover:shadow-xl active:scale-[0.98] transition-all duration-200 cursor-pointer border-none"
                    >
                      CONFIRMAR RETIRO DE INSUMOS
                    </button>
                    {retiros.length > 0 && (
                      <div className="flex items-center justify-center gap-1.5 pe-1">
                        <svg className="w-3.5 h-3.5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" />
                        </svg>
                        <span className="text-xs text-gray-400">{retiros.length} retiro(s) hoy</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              {retiros.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 py-12">
                  <svg className="w-12 h-12 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                  </svg>
                  <p className="text-sm text-gray-400 text-center m-0">Aún no hay retiros para devolver</p>
                </div>
              ) : (
                <>
                  <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider px-1 mb-2">Selecciona un retiro</p>
                    {retiros.map((retiro) => {
                      const isSeleceed = retiro.id === selectedRetiroId;
                      return (
                        <button
                          key={retiro.id}
                          onClick={() => seleccionarRetiro(isSeleceed ? null : retiro.id)}
                          className={`w-full text-left rounded-lg px-4 py-3 border transition-all duration-200 cursor-pointer ${
                            isSeleceed
                              ? 'bg-amber-50 border-amber-400 shadow-sm'
                              : 'bg-white border-gray-200 hover:border-amber-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-sm font-bold text-gray-800">Retiro #{retiros.indexOf(retiro) + 1}</span>
                            <span className="text-xs text-gray-400">{retiro.timestamp}</span>
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                            {retiro.items.map((ri) => (
                              <span key={ri.insumoId} className="text-xs text-gray-500">
                                {ri.nombre} <span className="font-semibold text-gray-700">{ri.cantidad}{ri.unidad}</span>
                              </span>
                            ))}
                          </div>
                        </button>
                      );
                    })}

                    {retiroSeleccionado && (
                      <>
                        <div className="flex items-center gap-2 pe-2">
                          <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Devolver del retiro #{retiros.indexOf(retiroSeleccionado) + 1}</span>
                          <div className="flex-1 h-px bg-amber-200" />
                        </div>
                        {retiroSeleccionado.items.map((ri) => {
                          const insumo = insumos.find((i) => i.id === ri.insumoId);
                          if (!insumo) return null;
                          const devolver = devoluciones[ri.insumoId] || 0;
                          const { unidad } = parseStock(insumo.stock);
                          return (
                            <div key={ri.insumoId} className="flex items-center justify-between bg-white rounded-lg px-4 py-3 border border-gray-100">
                              <div className="flex-1 min-w-0 mr-3">
                                <p className="text-sm font-semibold text-gray-800 m-0 truncate">{ri.nombre}</p>
                                <p className="text-xs text-gray-400 m-0">Retiraste {ri.cantidad}{ri.unidad}</p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min="0"
                                  max={ri.cantidad}
                                  step="0.1"
                                  value={devolver || ''}
                                  onChange={(e) => handleDevolucionChange(ri.insumoId, e.target.value)}
                                  placeholder="0"
                                  className="w-16 text-center text-sm font-bold border border-gray-300 bg-white rounded-lg px-1 py-1.5 outline-none focus:ring-2 focus:ring-amber-400"
                                />
                                <span className="text-xs text-gray-400 w-6">{unidad}</span>
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}
                  </div>

                  {retiroSeleccionado && (
                    <div className="px-6 py-4 border-t border-gray-200 bg-white">
                      <button
                        onClick={handleConfirmarDevolucion}
                        disabled={Object.keys(devoluciones).length === 0}
                        className="w-full bg-amber-600 hover:bg-amber-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl text-base shadow-lg hover:shadow-xl active:scale-[0.98] transition-all duration-200 cursor-pointer border-none"
                      >
                        CONFIRMAR DEVOLUCIÓN
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => { setShowModal(false); setEditingInsumo(null); setAgregandoStock(null); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-gray-800 m-0">{agregandoStock ? `Agregar stock a ${agregandoStock.nombre}` : editingInsumo ? 'Editar insumo' : 'Agregar insumo'}</h2>
              <button
                onClick={() => { setShowModal(false); setEditingInsumo(null); }}
                className="w-8 h-8 rounded-lg bg-gray-100 text-gray-400 hover:bg-gray-200 hover:text-gray-600 flex items-center justify-center transition-all cursor-pointer border-none"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleGuardarInsumo} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Nombre</label>
                <input
                  required
                  value={nuevoInsumo.nombre}
                  onChange={(e) => setNuevoInsumo((p) => ({ ...p, nombre: e.target.value }))}
                  placeholder="Ej: Cebolla Cabezona"
                  disabled={!!agregandoStock}
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 disabled:bg-gray-100 disabled:text-gray-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Cantidad</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.1"
                    value={nuevoInsumo.stock}
                    onChange={(e) => setNuevoInsumo((p) => ({ ...p, stock: e.target.value }))}
                    placeholder="Ej: 10"
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Unidad de medida</label>
                  <select
                    value={nuevoInsumo.unidad_medida}
                    onChange={(e) => setNuevoInsumo((p) => ({ ...p, unidad_medida: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 bg-white"
                  >
                    <option value="KG">Kilogramos (KG)</option>
                    <option value="L">Litros (L)</option>
                    <option value="LT">Litros (LT)</option>
                    <option value="UND">Unidades (UND)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Stock mínimo</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.1"
                    value={nuevoInsumo.min}
                    onChange={(e) => setNuevoInsumo((p) => ({ ...p, min: e.target.value }))}
                    placeholder="Ej: 5"
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Fecha de vencimiento</label>
                  <input
                    type="date"
                    value={nuevoInsumo.vence_en}
                    onChange={(e) => setNuevoInsumo((p) => ({ ...p, vence_en: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Ubicación</label>
                <input
                  value={nuevoInsumo.ubicacion}
                  onChange={(e) => setNuevoInsumo((p) => ({ ...p, ubicacion: e.target.value }))}
                  placeholder="Ej: Estante C - Fila 2"
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Categoría</label>
                  <select
                    value={nuevoInsumo.categoria}
                    onChange={(e) => setNuevoInsumo((p) => ({ ...p, categoria: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 bg-white"
                  >
                    {CATEGORIAS.filter((c) => c !== 'Todos').map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl text-base shadow-lg hover:shadow-xl active:scale-[0.98] transition-all duration-200 cursor-pointer border-none"
              >
                {agregandoStock ? 'AGREGAR STOCK' : editingInsumo ? 'GUARDAR CAMBIOS' : 'AGREGAR AL INVENTARIO'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showMermaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setShowMermaModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-gray-800 m-0">Reportar Merma / Desperdicio</h2>
              <button
                onClick={() => setShowMermaModal(false)}
                className="w-8 h-8 rounded-lg bg-gray-100 text-gray-400 hover:bg-gray-200 hover:text-gray-600 flex items-center justify-center transition-all cursor-pointer border-none"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Buscar insumo</label>
                <input
                  value={mermaSearch}
                  onChange={(e) => { setMermaSearch(e.target.value); setMermaForm((p) => ({ ...p, producto_id: '' })); }}
                  placeholder="Escribe para buscar..."
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-rose-400"
                />
                {mermaSearch.trim() && (
                  <div className="mt-2 max-h-48 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100">
                    {(() => {
                      const q = mermaSearch.toLowerCase().trim();
                      const matches = insumos.filter((i) => i.nombre.toLowerCase().includes(q));
                      return matches.length === 0 ? (
                        <div className="px-4 py-3 text-sm text-gray-400">Sin resultados</div>
                      ) : (
                        matches.map((i) => (
                          <button
                            key={i.id}
                            type="button"
                            onClick={() => { setMermaForm((p) => ({ ...p, producto_id: String(i.id) })); setMermaSearch(i.nombre); }}
                            className={`w-full text-left px-4 py-3 text-sm font-medium transition-colors cursor-pointer border-none ${
                              Number(mermaForm.producto_id) === i.id
                                ? 'bg-rose-100 text-rose-800'
                                : 'hover:bg-gray-50 text-gray-700'
                            }`}
                          >
                            {i.nombre}
                            <span className="ml-2 text-xs text-gray-400">{i.stock}</span>
                          </button>
                        ))
                      );
                    })()}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Cantidad perdida</label>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.1"
                  value={mermaForm.cantidad}
                  onChange={(e) => setMermaForm((p) => ({ ...p, cantidad: e.target.value }))}
                  placeholder="Ej: 2.5"
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-rose-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Motivo</label>
                <select
                  value={mermaForm.motivo}
                  onChange={(e) => setMermaForm((p) => ({ ...p, motivo: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-rose-400 bg-white"
                >
                  <option value="Vencido">Vencido</option>
                  <option value="Mal preparado">Mal preparado</option>
                  <option value="Descompuesto">Descompuesto</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>
              <div className="flex gap-3 pe-2">
                <button
                  onClick={() => setShowMermaModal(false)}
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-4 rounded-xl text-base transition-all duration-200 cursor-pointer border-none"
                >
                  CANCELAR
                </button>
                <button
                  onClick={handleReportarMerma}
                  disabled={!mermaForm.producto_id || !mermaForm.cantidad || parseFloat(mermaForm.cantidad) <= 0}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl text-base shadow-lg hover:shadow-xl active:scale-[0.98] transition-all duration-200 cursor-pointer border-none"
                >
                  REPORTAR MERMA
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
