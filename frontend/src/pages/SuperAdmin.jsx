import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

const MODULOS = [
  { key: 'modulo_pedidos', label: 'Pedidos y Mesas', desc: 'Gestión de mesas, pedidos y cocina' },
  { key: 'modulo_inventario', label: 'Inventario Avanzado', desc: 'Control FIFO/PEPS, lotes y mermas' },
  { key: 'modulo_auditoria', label: 'Caja Negra y Auditoría', desc: 'Logs de auditoría y trazabilidad' },
  { key: 'modulo_facturacion', label: 'Facturación y Reportes', desc: 'Caja, facturas, reportes financieros' },
  { key: 'modulo_fidelizacion_crm', label: 'Fidelización y Campañas', desc: 'Puntos, clientes y campañas de fechas especiales' },
];

function ToggleSwitch({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
        checked ? 'bg-emerald-500' : 'bg-gray-700'
      } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function formatCOP(amount) {
  return `$${amount.toLocaleString('es-CO')} COP`;
}

function diasRestantes(fecha) {
  if (!fecha) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fin = new Date(fecha + 'T00:00:00');
  const diff = Math.ceil((fin - hoy) / (1000 * 60 * 60 * 24));
  return diff;
}

function PanelLateral({ restaurante, plan, onClose, onSave }) {
  const [form, setForm] = useState({ ...plan });
  const [saving, setSaving] = useState(false);

  useEffect(() => { setForm({ ...plan }); }, [plan]);

  const activos = MODULOS.filter((m) => form[m.key]).length;
  const TodoApagado = activos === 0;

  const handleToggle = (key) => {
    setForm((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {};
      for (const m of MODULOS) {
        if (form[m.key] !== plan[m.key]) payload[m.key] = form[m.key];
      }
      if (form.fecha_vencimiento !== plan.fecha_vencimiento) {
        payload.fecha_vencimiento = form.fecha_vencimiento || null;
      }
      if (Object.keys(payload).length === 0) { onClose(); return; }
      const { data } = await api.put(`/admin/restaurantes/${restaurante.id}/plan`, payload);
      onSave({ ...plan, ...data });
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const diff = diasRestantes(form.fecha_vencimiento);
  const peligro = diff !== null && diff <= 5;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-gray-900 shadow-2xl h-full overflow-y-auto animate-slide-left">
        <div className="p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-bold text-white">{restaurante.nombre_comercial}</h3>
              <p className="text-sm text-gray-400">NIT: {restaurante.nit} · {restaurante.ciudad}</p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none cursor-pointer border-none bg-transparent">&times;</button>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Módulos contratados</p>
            {MODULOS.map((m) => {
              const checked = form[m.key] ?? false;
              return (
                <div key={m.key} className="flex items-center justify-between bg-gray-800 rounded-xl px-5 py-4">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {m.label}
                      <span className={`ml-2 text-[10px] font-bold px-2 py-0.5 rounded ${checked ? 'bg-emerald-400/10 text-emerald-400' : 'bg-slate-100/10 text-slate-400'}`}>
                        {checked ? 'Activo' : 'Inactivo'}
                      </span>
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">{m.desc}</p>
                  </div>
                  <ToggleSwitch checked={checked} onChange={() => handleToggle(m.key)} />
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Fecha de corte</p>
            <div className="relative">
              <input
                type="date"
                value={form.fecha_vencimiento || ''}
                onChange={(e) => setForm({ ...form, fecha_vencimiento: e.target.value || null })}
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 [color-scheme:dark]"
              />
              {peligro && (
                <div className="mt-2 flex items-center gap-2 bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-2.5">
                  <span className="text-red-400 text-lg leading-none">⚠</span>
                  <p className="text-sm text-red-300 font-medium">
                    {diff === 0
                      ? 'El plan vence hoy'
                      : `El plan vence en ${diff} día${diff !== 1 ? 's' : ''}`}
                  </p>
                </div>
              )}
              {diff !== null && diff > 5 && (
                <p className="mt-1.5 text-xs text-gray-500">
                  {diff} día{diff !== 1 ? 's' : ''} restantes
                </p>
              )}
            </div>
          </div>

          {TodoApagado && (
            <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 rounded-lg px-4 py-2.5">
              <span className="text-amber-400 text-lg leading-none">⚠</span>
              <p className="text-sm text-amber-300 font-medium">Debe haber al menos un módulo activo para guardar</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={saving || TodoApagado}
              className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all disabled:opacity-40"
            >
              {saving ? 'Guardando...' : 'Guardar Cambios'}
            </button>
            <button
              onClick={onClose}
              className="px-6 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CrearPropietarioModal({ restaurante, onClose, onSuccess }) {
  const [form, setForm] = useState({ nombre: '', username: '', email: '', password: '' });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/admin/restaurantes/${restaurante.id}/crear-propietario`, form);
      onSuccess(`Propietario creado para ${restaurante.nombre_comercial}`);
      onClose();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al crear propietario');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-md bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-white">Crear Propietario</h3>
            <p className="text-sm text-gray-400 mt-0.5">{restaurante.nombre_comercial}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none cursor-pointer border-none bg-transparent">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">Nombre completo</label>
            <input required placeholder="Ej: Carlos López" value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">Username</label>
            <input required placeholder="Ej: propietario.restaurante" value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">Email</label>
            <input type="email" placeholder="Ej: propietario@restaurante.com" value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">Contraseña</label>
            <input type="password" required placeholder="Mínimo 6 caracteres" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={saving}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all disabled:opacity-40"
            >
              {saving ? 'Creando...' : 'Crear Propietario'}
            </button>
            <button type="button" onClick={onClose}
              className="px-6 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


function ConfirmDeleteModal({ restaurante, deleting, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onCancel} />
      <div className="relative w-full max-w-md bg-gray-900 border border-gray-800 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-white">Eliminar Restaurante</h3>
          <button onClick={onCancel} className="text-gray-400 hover:text-white text-2xl leading-none cursor-pointer border-none bg-transparent">&times;</button>
        </div>
        <p className="text-sm text-gray-300 mb-2">
          ¿Estás seguro de eliminar <strong className="text-white">{restaurante.nombre_comercial}</strong>?
        </p>
        <p className="text-xs text-gray-500 mb-6">
          Esta acción eliminará el restaurante, su plan, usuarios y todos los datos asociados. No se puede deshacer.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onConfirm}
            disabled={deleting}
            className="flex-1 bg-red-600 hover:bg-red-500 text-white font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all disabled:opacity-40"
          >
            {deleting ? 'Eliminando...' : 'Sí, eliminar'}
          </button>
          <button
            onClick={onCancel}
            className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold py-3 rounded-xl text-sm border-none cursor-pointer transition-all"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}


export default function SuperAdmin() {
  const { user } = useAuth();
  const [restaurantes, setRestaurantes] = useState([]);
  const [planesMap, setPlanesMap] = useState({});
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ nombre_comercial: '', nit: '', ciudad: 'Pereira' });
  const [selectedId, setSelectedId] = useState(null);
  const [planActivo, setPlanActivo] = useState(null);
  const [showPropietarioModal, setShowPropietarioModal] = useState(false);
  const [propietarioRestaurante, setPropietarioRestaurante] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const cargarRestaurantes = async () => {
    const { data: rs } = await api.get('/admin/restaurantes');
    setRestaurantes(rs);
    await Promise.all(rs.map(async (r) => {
      try {
        const { data: plan } = await api.get(`/admin/restaurantes/${r.id}/plan`);
        setPlanesMap((prev) => ({ ...prev, [r.id]: plan }));
      } catch {}
    }));
  };

  useEffect(() => { cargarRestaurantes(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/admin/restaurantes', form);
      const { data: plan } = await api.get(`/admin/restaurantes/${data.id}/plan`);
      setRestaurantes((prev) => [...prev, data]);
      setPlanesMap((prev) => ({ ...prev, [data.id]: plan }));
      setShowCreate(false);
      setForm({ nombre_comercial: '', nit: '', ciudad: 'Pereira' });
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al crear restaurante');
    }
  };

  const abrirPanel = async (r) => {
    setSelectedId(r.id);
    try {
      const { data } = await api.get(`/admin/restaurantes/${r.id}/plan`);
      setPlanActivo(data);
    } catch {
      setPlanActivo(null);
    }
  };

  const cerrarPanel = () => { setSelectedId(null); setPlanActivo(null); };

  const onSavePlan = (updated) => {
    setPlanesMap((prev) => ({ ...prev, [selectedId]: updated }));
    cerrarPanel();
  };

  const handleGenerarSlug = async (r, e) => {
    e.stopPropagation();
    try {
      await api.patch(`/admin/restaurantes/${r.id}`, {});
      await cargarRestaurantes();
      setSuccessMsg(`Slug generado para ${r.nombre_comercial}`);
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al generar slug');
    }
  };

  const handleEliminar = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { data } = await api.delete(`/admin/restaurantes/${deleteTarget.id}`);
      setRestaurantes((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
      setSuccessMsg(data.mensaje);
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al eliminar restaurante');
    } finally {
      setDeleting(false);
    }
  };

  const handleSuplantar = async (id) => {
    try {
      const { data } = await api.get(`/admin/restaurantes/${id}/suplantar`);
      localStorage.setItem('access_token', data.access_token);
      const userData = {
        id_usuario: data.id_usuario, nombre: data.nombre,
        nombre_rol: data.nombre_rol, modulos_activos: data.modulos_activos,
        is_super_admin: false, restaurante_id: data.restaurante_id,
        slug: data.slug,
      };
      localStorage.setItem('user', JSON.stringify(userData));
      window.location.href = data.slug ? `/${data.slug}/dashboard` : '/dashboard';
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al suplantar');
    }
  };

  if (!user?.is_super_admin) {
    return <p className="text-center py-16 text-red-500 font-bold">Acceso denegado</p>;
  }

  const seleccionado = restaurantes.find((r) => r.id === selectedId);

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Consola de Control</h1>
            <p className="text-sm text-gray-500 mt-1">Gestión generalizada de planes y módulos</p>
          </div>
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-5 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all"
          >
            {showCreate ? 'Cancelar' : '+ Nuevo Cliente'}
          </button>
        </div>

        {showCreate && (
          <form onSubmit={handleCreate} className="mb-8 bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Registrar nuevo restaurante</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input required placeholder="Nombre comercial" value={form.nombre_comercial}
                onChange={(e) => setForm({ ...form, nombre_comercial: e.target.value })}
                className="bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600"
              />
              <input required placeholder="NIT" value={form.nit}
                onChange={(e) => setForm({ ...form, nit: e.target.value })}
                className="bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600"
              />
              <input placeholder="Ciudad" value={form.ciudad}
                onChange={(e) => setForm({ ...form, ciudad: e.target.value })}
                className="bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-indigo-500 placeholder:text-gray-600"
              />
            </div>
            {form.nombre_comercial && (
              <p className="text-xs text-gray-500">
                Slug: <code className="text-indigo-400 font-mono bg-gray-800 px-1.5 py-0.5 rounded">
                  {form.nombre_comercial.toLowerCase().replace(/[^a-z0-9áéíóúñ\s-]/g, '').replace(/[á]/g, 'a').replace(/[é]/g, 'e').replace(/[í]/g, 'i').replace(/[ó]/g, 'o').replace(/[ú]/g, 'u').replace(/[ñ]/g, 'n').replace(/[\s-]+/g, '-').replace(/^-+|-+$/g, '')}
                </code>
              </p>
            )}
            <button type="submit" className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-6 py-3 md:py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all">
              Crear Restaurante
            </button>
          </form>
        )}

        {/* Mobile: card layout for restaurants */}
        <div className="block md:hidden space-y-3">
          {restaurantes.map((r) => {
            const plan = planesMap[r.id];
            const modulosActivos = plan
              ? [plan.modulo_pedidos, plan.modulo_inventario, plan.modulo_auditoria, plan.modulo_facturacion, plan.modulo_fidelizacion_crm].filter(Boolean).length
              : 0;
            const diff = plan ? diasRestantes(plan.fecha_vencimiento) : null;
            const peligro = diff !== null && diff <= 5;
            return (
              <div key={r.id} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-base shrink-0">
                      {r.nombre_comercial.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-white text-sm truncate">{r.nombre_comercial}</p>
                      <p className="text-xs text-gray-500">ID: {r.id} · {r.nit}</p>
                    </div>
                  </div>
                  <span className={`text-xs font-bold px-3 py-1 rounded-full shrink-0 ${
                    r.activo ? 'bg-emerald-400/10 text-emerald-400' : 'bg-gray-700 text-gray-500'
                  }`}>
                    {r.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-400">
                  <span><span className="text-gray-500">Slug:</span> {r.slug ? (
                    <code className="text-indigo-300 font-mono bg-gray-800 px-1.5 py-0.5 rounded">{r.slug}</code>
                  ) : (
                    <button onClick={(e) => handleGenerarSlug(r, e)} className="text-amber-400 hover:text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 px-2 py-0.5 rounded text-xs font-semibold border-none cursor-pointer transition-all">
                      + Generar slug
                    </button>
                  )}</span>
                  <span><span className="text-gray-500">Ciudad:</span> {r.ciudad}</span>
                  <span><span className="text-gray-500">Plan:</span> {modulosActivos}/5 módulos{r.mensualidad_total > 0 ? ` · ${formatCOP(r.mensualidad_total)}` : ''}</span>
                  <span><span className="text-gray-500">Corte:</span> {plan?.fecha_vencimiento ? (
                    <span className={peligro ? 'text-red-400' : ''}>{plan.fecha_vencimiento}{peligro && ' ⚠'}</span>
                  ) : 'Sin fecha'}</span>
                </div>
                <div className="flex gap-2 pt-1">
                  <button onClick={() => { setPropietarioRestaurante(r); setShowPropietarioModal(true); }}
                    className="flex-1 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 font-semibold py-3 rounded-xl text-xs border-none cursor-pointer transition-all">
                    + Propietario
                  </button>
                  <button onClick={() => abrirPanel(r)}
                    className="flex-1 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 font-semibold py-3 rounded-xl text-xs border-none cursor-pointer transition-all">
                    Plan
                  </button>
                  <button onClick={() => handleSuplantar(r.id)}
                    className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold py-3 rounded-xl text-xs border-none cursor-pointer transition-all">
                    Gestionar
                  </button>
                  <button onClick={() => setDeleteTarget(r)}
                    className="flex-1 bg-red-600/10 hover:bg-red-600/20 text-red-400 font-semibold py-3 rounded-xl text-xs border-none cursor-pointer transition-all">
                    Eliminar
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop: table layout for restaurants */}
        <div className="hidden md:block bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-6 py-4 font-semibold">Cliente</th>
                  <th className="text-left px-4 py-4 font-semibold">NIT</th>
                  <th className="text-left px-4 py-4 font-semibold">Slug</th>
                  <th className="text-left px-4 py-4 font-semibold">Ciudad</th>
                  <th className="text-center px-4 py-4 font-semibold">Estado</th>
                  <th className="text-center px-4 py-4 font-semibold">Plan</th>
                  <th className="text-center px-4 py-4 font-semibold">Corte</th>
                  <th className="text-right px-6 py-4 font-semibold">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {restaurantes.map((r) => {
                  const plan = planesMap[r.id];
                  const modulosActivos = plan
                    ? [plan.modulo_pedidos, plan.modulo_inventario, plan.modulo_auditoria, plan.modulo_facturacion, plan.modulo_fidelizacion_crm].filter(Boolean).length
                    : 0;
                  const diff = plan ? diasRestantes(plan.fecha_vencimiento) : null;
                  const peligro = diff !== null && diff <= 5;
                  return (
                    <tr key={r.id} className="hover:bg-gray-800/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                            {r.nombre_comercial.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-white">{r.nombre_comercial}</p>
                            <p className="text-xs text-gray-500">ID: {r.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-gray-400">{r.nit}</td>
                      <td className="px-4 py-4">
                        {r.slug ? (
                          <code className="text-xs font-mono bg-gray-800 text-indigo-300 px-2 py-0.5 rounded">{r.slug}</code>
                        ) : (
                          <button onClick={(e) => handleGenerarSlug(r, e)} className="text-xs font-semibold text-amber-400 hover:text-amber-300 bg-amber-400/10 hover:bg-amber-400/20 px-2.5 py-1 rounded-lg border-none cursor-pointer transition-all">
                            + Generar slug
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-4 text-gray-400">{r.ciudad}</td>
                      <td className="px-4 py-4 text-center">
                        <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                          r.activo ? 'bg-emerald-400/10 text-emerald-400' : 'bg-gray-700 text-gray-500'
                        }`}>
                          {r.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="text-gray-400 text-xs">{modulosActivos}/5 módulos</div>
                        {r.mensualidad_total > 0 && (
                          <div className="text-slate-400 text-xs">{formatCOP(r.mensualidad_total)}</div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-center">
                        {plan?.fecha_vencimiento ? (
                          <span className={`text-xs font-medium ${peligro ? 'text-red-400' : 'text-gray-400'}`}>
                            {plan.fecha_vencimiento}
                            {peligro && <span className="ml-1.5 text-red-400">⚠</span>}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-600">Sin fecha</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => { setPropietarioRestaurante(r); setShowPropietarioModal(true); }}
                            className="bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 font-semibold px-3.5 py-2 rounded-lg text-xs border-none cursor-pointer transition-all"
                          >
                            + Propietario
                          </button>
                          <button
                            onClick={() => abrirPanel(r)}
                            className="bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 font-semibold px-3.5 py-2 rounded-lg text-xs border-none cursor-pointer transition-all"
                          >
                            Plan
                          </button>
                          <button
                            onClick={() => handleSuplantar(r.id)}
                            className="bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold px-3.5 py-2 rounded-lg text-xs border-none cursor-pointer transition-all"
                          >
                            Gestionar
                          </button>
                          <button
                            onClick={() => setDeleteTarget(r)}
                            className="bg-red-600/10 hover:bg-red-600/20 text-red-400 font-semibold px-3.5 py-2 rounded-lg text-xs border-none cursor-pointer transition-all"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {seleccionado && planActivo && (
        <PanelLateral
          restaurante={seleccionado}
          plan={planActivo}
          onClose={cerrarPanel}
          onSave={onSavePlan}
        />
      )}

      {showPropietarioModal && propietarioRestaurante && (
        <CrearPropietarioModal
          restaurante={propietarioRestaurante}
          onClose={() => { setShowPropietarioModal(false); setPropietarioRestaurante(null); }}
          onSuccess={(msg) => setSuccessMsg(msg)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          restaurante={deleteTarget}
          deleting={deleting}
          onConfirm={handleEliminar}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {successMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-6 py-3 rounded-xl shadow-lg text-sm font-semibold animate-slide-up">
          {successMsg}
          <button onClick={() => setSuccessMsg(null)} className="ml-4 text-white/80 hover:text-white border-none bg-transparent cursor-pointer">&times;</button>
        </div>
      )}
    </div>
  );
}
