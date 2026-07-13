import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { useRestaurant } from '../context/RestaurantContext';
import { toast } from 'react-toastify';

const ROLES = ['Propietario', 'Administrador', 'Mesero', 'Cajero', 'Cocinero'];
const ROL_COLORS = {
  Propietario: '#dc2626',
  Administrador: '#7c3aed',
  Mesero: '#0ea5e9',
  Cajero: '#f59e0b',
  Cocinero: '#ef4444',
};

const INIT_FORM = { nombre: '', username: '', email: '', password: '', rol: 'Mesero' };

export default function Usuarios() {
  const { user } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtroRol, setFiltroRol] = useState('');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(INIT_FORM);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [changePassUser, setChangePassUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const navigate = useNavigate();
  const { restaurantSlug } = useRestaurant();
  const puedeGestionar = user?.nombre_rol === 'Propietario' || user?.nombre_rol === 'Administrador';

  const cargar = useCallback(async () => {
    try {
      setLoading(true);
      const params = filtroRol ? { rol: filtroRol } : {};
      const { data } = await api.get('/usuarios/', { params });
      setUsuarios(data);
    } catch {
      setUsuarios([]);
    } finally {
      setLoading(false);
    }
  }, [filtroRol]);

  useEffect(() => { cargar(); }, [cargar]);

  useEffect(() => {
    if (!showModal) {
      setEditId(null);
      setForm(INIT_FORM);
    }
  }, [showModal]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setShowModal(false);
        setConfirmDelete(null);
        setChangePassUser(null);
        setNewPassword('');
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, []);

  if (!puedeGestionar) {
    return (
      <div className="max-w-sm mx-auto mt-20 px-5 py-10 text-center">
        <div className="flex justify-center">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h3 className="text-danger dark:text-red-400 mt-3 mb-1">Acceso Restringido</h3>
        <p className="text-text-secondary dark:text-slate-400 mt-0">Solo el propietario o administrador puede gestionar usuarios.</p>
      </div>
    );
  }

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const openCreate = () => {
    setEditId(null);
    setForm(INIT_FORM);
    setShowModal(true);
  };

  const openEdit = (u) => {
    setEditId(u.id);
    setForm({ nombre: u.nombre, username: u.username, email: u.email || '', password: '', rol: u.rol });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editId) {
        const payload = {};
        if (form.nombre) payload.nombre = form.nombre;
        if (form.username) payload.username = form.username;
        if (form.email) payload.email = form.email;
        if (form.password) payload.password = form.password;
        if (form.rol) payload.rol = form.rol;
        await api.patch(`/usuarios/${editId}`, payload);
        toast.success('Usuario actualizado correctamente');
      } else {
        await api.post('/usuarios/', form);
        toast.success('Usuario creado correctamente');
      }
      setShowModal(false);
      cargar();
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail) ? detail.map((d) => d.msg).join(', ') : detail || 'Error al guardar';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/usuarios/${confirmDelete.id}`);
      toast.success(`Usuario ${confirmDelete.nombre} eliminado`);
      setConfirmDelete(null);
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Error al eliminar usuario');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleActivo = async (u) => {
    try {
      const nuevaAccion = u.activo ? 'desactivado' : 'activado';
      await api.patch(`/usuarios/${u.id}`, { activo: !u.activo });
      toast.success(`Usuario ${u.nombre} ${nuevaAccion}`);
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Error al cambiar estado');
    }
  };

  const handleChangePassword = async () => {
    if (!changePassUser || !newPassword || newPassword.length < 6) return;
    setChangingPass(true);
    try {
      await api.patch(`/usuarios/${changePassUser.id}`, { password: newPassword });
      toast.success(`Contraseña de ${changePassUser.nombre} actualizada`);
      setChangePassUser(null);
      setNewPassword('');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Error al cambiar contraseña');
    } finally {
      setChangingPass(false);
    }
  };

  const esMiUsuario = (u) => u.id === user?.id_usuario;

  const usuariosFiltrados = usuarios.filter((u) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return u.nombre.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q);
  });

  const getInitials = (name) => {
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getAvatarColor = (name) => {
    const colors = ['#7c3aed', '#0ea5e9', '#f59e0b', '#ef4444', '#10b981', '#ec4899', '#8b5cf6', '#14b8a6'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-5 py-6 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="m-0">Usuarios</h2>
        </div>
        <div className="flex flex-col gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 p-4 bg-white dark:bg-slate-800 rounded-xl border border-border-light dark:border-slate-700">
              <div className="w-10 h-10 rounded-full bg-gray-200 animate-pulse" />
              <div className="flex-1">
                <div className="bg-gray-200 rounded animate-pulse" style={{ width: '40%', height: 14, marginBottom: '6'}} />
                <div className="bg-gray-200 rounded animate-pulse" style={{ width: '25%', height: '12'}} />
              </div>
              <div className="w-20 h-6 rounded-full bg-gray-200 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-5 py-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="m-0 text-2xl font-bold text-gray-900 dark:text-slate-100">Usuarios</h2>
          <p className="m-0 mt-1 text-text-muted dark:text-slate-400 text-sm">
            {usuarios.length} empleado{usuarios.length !== 1 ? 's' : ''} registrado{usuarios.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="flex-1 md:flex-initial flex items-center gap-2 bg-white dark:bg-slate-800 border border-border dark:border-slate-600 rounded-lg px-3 py-2 md:w-64">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
              <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              placeholder="Buscar empleado..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border-none outline-none text-sm w-full bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
            />
          </div>
          <select value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)} className="px-3 py-2 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all">
            <option value="">Todos los roles</option>
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button onClick={openCreate} className="whitespace-nowrap bg-primary hover:bg-primary-hover text-white font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span className="hidden sm:inline">Nuevo Empleado</span>
            <span className="sm:hidden">+</span>
          </button>
        </div>
      </div>

      {usuariosFiltrados.length === 0 ? (
        <div className="text-center py-16 space-y-3 bg-white dark:bg-slate-800 rounded-xl border border-border-light dark:border-slate-700">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <h3 className="m-0 text-text-secondary dark:text-slate-400">No hay empleados</h3>
          <p className="m-0 text-text-muted dark:text-slate-500 text-sm">
            {search ? 'Intenta con otros términos de búsqueda' : 'Presiona "Nuevo Empleado" para agregar uno'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile: card layout */}
          <div className="block md:hidden space-y-3">
            {usuariosFiltrados.map((u) => (
              <div key={u.id} className={`bg-white dark:bg-slate-800 rounded-xl border border-border-light dark:border-slate-700 p-4 ${!u.activo ? 'opacity-60' : ''}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0" style={{ background: getAvatarColor(u.nombre) }}>
                      {getInitials(u.nombre)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate text-slate-900 dark:text-slate-100">
                        {u.nombre}
                        {esMiUsuario(u) && <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">tú</span>}
                      </div>
                      <div className="text-xs text-text-muted dark:text-slate-400 truncate">@{u.username}</div>
                    </div>
                  </div>
                  <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold text-white shrink-0" style={{ background: ROL_COLORS[u.rol] || '#6b7280' }}>{u.rol}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className={u.email ? 'text-text-secondary dark:text-slate-400' : 'text-gray-300 dark:text-slate-600'}>{u.email || 'Sin email'}</span>
                  <button
                    onClick={() => handleToggleActivo(u)}
                    className="relative w-9 h-5 rounded-full border-none cursor-pointer transition-colors"
                    style={{ background: u.activo ? '#d1fae5' : '#fee2e2' }}
                    title={u.activo ? 'Desactivar' : 'Activar'}
                  >
                    <span className="block w-4 h-4 rounded-full bg-white shadow-sm transition-transform absolute top-0.5 left-0.5" style={{ background: u.activo ? '#10b981' : '#ef4444', transform: u.activo ? 'translateX(14px)' : 'translateX(0)' }} />
                  </button>
                </div>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => openEdit(u)} className="flex-1 flex items-center justify-center gap-1.5 border border-border dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-text-secondary dark:text-slate-400 hover:text-primary hover:border-primary transition-all px-3 py-2.5 text-sm font-medium cursor-pointer">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                    Editar
                  </button>
                  <button onClick={() => navigate(`/${restaurantSlug}/permisos?usuarioId=${u.id}`)} className="flex-1 flex items-center justify-center gap-1.5 border border-border dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 hover:border-indigo-300 transition-all px-3 py-2.5 text-sm font-medium cursor-pointer">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    Permisos
                  </button>
                  {!esMiUsuario(u) && (
                    <button onClick={() => { setChangePassUser(u); setNewPassword(''); }} className="flex-1 flex items-center justify-center gap-1.5 border border-border dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 hover:text-amber-500 hover:border-amber-300 transition-all px-3 py-2.5 text-sm font-medium cursor-pointer">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
                      </svg>
                      Contraseña
                    </button>
                  )}
                  {!esMiUsuario(u) && (
                    <button onClick={() => setConfirmDelete(u)} className="flex-1 flex items-center justify-center gap-1.5 border border-danger/30 rounded-lg text-danger dark:text-red-400 hover:bg-danger/5 transition-all px-3 py-2.5 text-sm font-medium cursor-pointer bg-white dark:bg-slate-800">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                      Eliminar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop: table layout */}
          <div className="hidden md:block bg-white dark:bg-slate-800 rounded-xl border border-border dark:border-slate-700 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-4 py-3 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700 w-10"></th>
                  <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-4 py-3 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Nombre</th>
                  <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-4 py-3 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Username</th>
                  <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-4 py-3 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Email</th>
                  <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-4 py-3 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Rol</th>
                  <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-4 py-3 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700">Estado</th>
                   <th className="text-left text-xs font-semibold text-text-secondary dark:text-slate-400 uppercase tracking-wider px-4 py-3 bg-gray-50 dark:bg-slate-800 border-b border-border-light dark:border-slate-700 w-52">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuariosFiltrados.map((u, idx) => (
                  <tr key={u.id} className={`${!u.activo ? 'opacity-50' : ''}${idx % 2 === 0 ? ' bg-white dark:bg-slate-800' : ' bg-gray-50/50 dark:bg-slate-700/30'}`}>
                    <td className="px-4 py-3 border-b border-border-light dark:border-slate-700">
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0" style={{ background: getAvatarColor(u.nombre) }}>
                        {getInitials(u.nombre)}
                      </div>
                    </td>
                    <td className="px-4 py-3 border-b border-border-light dark:border-slate-700">
                      <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">{u.nombre}</span>
                      {esMiUsuario(u) && <span className="inline-block ml-1.5 px-1.5 py-0.5 rounded-full bg-primary/10 text-primary dark:text-indigo-300 text-[10px] font-bold align-middle">tú</span>}
                    </td>
                    <td className="px-4 py-3 border-b border-border-light dark:border-slate-700"><code className="bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded text-xs text-gray-700 dark:text-slate-300 font-mono">{u.username}</code></td>
                    <td className={`px-4 py-3 border-b border-border-light dark:border-slate-700 ${u.email ? 'text-text-primary dark:text-slate-200' : 'text-gray-300 dark:text-slate-600'}`}>{u.email || '—'}</td>
                    <td className="px-4 py-3 border-b border-border-light dark:border-slate-700">
                      <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold text-white" style={{ background: ROL_COLORS[u.rol] || '#6b7280' }}>{u.rol}</span>
                    </td>
                    <td className="px-4 py-3 border-b border-border-light dark:border-slate-700">
                      <button
                        onClick={() => handleToggleActivo(u)}
                        className="relative w-9 h-5 rounded-full border-none cursor-pointer transition-colors"
                        style={{ background: u.activo ? '#d1fae5' : '#fee2e2' }}
                        title={u.activo ? 'Desactivar' : 'Activar'}
                      >
                        <span className="block w-4 h-4 rounded-full bg-white shadow-sm transition-transform absolute top-0.5 left-0.5" style={{ background: u.activo ? '#10b981' : '#ef4444', transform: u.activo ? 'translateX(14px)' : 'translateX(0)' }} />
                      </button>
                    </td>
                    <td className="px-4 py-3 border-b border-border-light dark:border-slate-700">
                      <div className="flex gap-1">
                        <button onClick={() => openEdit(u)} className="w-8 h-8 flex items-center justify-center border border-border dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 text-text-secondary dark:text-slate-400 hover:text-primary hover:border-primary transition-all" title="Editar">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleToggleActivo(u)}
                          className="w-8 h-8 flex items-center justify-center border border-border dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 text-text-secondary dark:text-slate-400 hover:text-primary hover:border-primary transition-all"
                          title={u.activo ? 'Desactivar' : 'Activar'}
                        >
                          {u.activo ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" />
                            </svg>
                          ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polygon points="5 3 19 12 5 21 5 3" />
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={() => navigate(`/${restaurantSlug}/permisos?usuarioId=${u.id}`)}
                          className="w-8 h-8 flex items-center justify-center border border-border dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 hover:border-indigo-300 transition-all"
                          title="Permisos"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                        </button>
                        {!esMiUsuario(u) && (
                          <button
                            onClick={() => { setChangePassUser(u); setNewPassword(''); }}
                            className="w-8 h-8 flex items-center justify-center border border-border dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 hover:text-amber-500 hover:border-amber-300 transition-all"
                            title="Cambiar contraseña"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
                            </svg>
                          </button>
                        )}
                        {!esMiUsuario(u) && (
                          <button
                            onClick={() => setConfirmDelete(u)}
                            className="w-8 h-8 flex items-center justify-center border border-border dark:border-slate-600 rounded-md bg-white dark:bg-slate-800 text-danger dark:text-red-400 hover:text-primary hover:border-primary transition-all"
                            title="Eliminar"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Modal Crear / Editar */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-5" onClick={() => setShowModal(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 pt-6 pb-0">
              <h3 className="m-0 text-lg text-gray-900 dark:text-slate-100">
                {editId ? 'Editar Empleado' : 'Nuevo Empleado'}
              </h3>
              <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center border-none rounded-lg bg-gray-100 dark:bg-slate-700 cursor-pointer text-text-secondary dark:text-slate-400">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="px-6 py-5 space-y-4">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-text-secondary dark:text-slate-400">Nombre completo</label>
                  <input name="nombre" placeholder="Ej. Juan Pérez" value={form.nombre} onChange={handleChange} required className="w-full px-3 py-2.5 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-text-secondary dark:text-slate-400">Nombre de usuario</label>
                  <input name="username" placeholder="Ej. juanperez" value={form.username} onChange={handleChange} required className="w-full px-3 py-2.5 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-text-secondary dark:text-slate-400">Correo electrónico</label>
                  <input name="email" type="email" placeholder="Ej. juan@restaurante.com" value={form.email} onChange={handleChange} required className="w-full px-3 py-2.5 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-text-secondary dark:text-slate-400">Contraseña</label>
                  <input name="password" type="password" placeholder={editId ? 'Dejar vacío para mantener' : 'Mín. 6 caracteres'} value={form.password} onChange={handleChange} required={!editId} className="w-full px-3 py-2.5 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-text-secondary dark:text-slate-400">Rol</label>
                  <select name="rol" value={form.rol} onChange={handleChange} className="w-full px-3 py-2.5 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all cursor-pointer">
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 px-6 py-4 bg-gray-50 dark:bg-slate-700/50 border-t border-border-light dark:border-slate-700">
                <button type="button" onClick={() => setShowModal(false)} className="w-full sm:w-auto bg-white dark:bg-slate-800 border border-border dark:border-slate-600 text-text-secondary dark:text-slate-400 hover:text-primary hover:border-primary rounded-lg px-4 py-3 sm:py-2 text-sm transition-all duration-300 cursor-pointer">Cancelar</button>
                <button type="submit" disabled={saving} className="w-full sm:w-auto bg-primary hover:bg-primary-hover text-white font-medium rounded-lg px-4 py-3 sm:py-2 text-sm transition-all duration-300 cursor-pointer disabled:opacity-50">
                  {saving ? 'Guardando...' : editId ? 'Actualizar' : 'Crear Empleado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmar Eliminación */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-5" onClick={() => !deleting && setConfirmDelete(null)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 pt-6 pb-0">
              <h3 className="m-0 text-lg text-gray-900 dark:text-slate-100">Eliminar Empleado</h3>
            </div>
            <div className="px-6 pt-6 pb-2 text-center">
              <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3 text-xl font-bold flex-shrink-0" style={{ background: '#fee2e2', color: '#dc2626' }}>
                {getInitials(confirmDelete.nombre)}
              </div>
              <p className="m-0 mb-1 font-semibold text-base text-gray-900 dark:text-slate-100">{confirmDelete.nombre}</p>
              <p className="m-0 mb-4 text-text-muted dark:text-slate-400 text-sm">
                @{confirmDelete.username} · {confirmDelete.rol}
              </p>
              <p className="text-danger dark:text-red-400 text-sm bg-red-50 dark:bg-red-900/20 p-2 rounded-lg m-0 mb-4">
                Esta acción no se puede deshacer. El usuario perderá todo acceso al sistema.
              </p>
              <div className="flex gap-2 justify-center">
                <button onClick={() => setConfirmDelete(null)} disabled={deleting} className="bg-white dark:bg-slate-800 border border-border dark:border-slate-600 text-text-secondary dark:text-slate-400 hover:text-primary hover:border-primary rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer">Cancelar</button>
                <button onClick={handleDelete} disabled={deleting} className="bg-danger hover:bg-red-600 text-white font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer disabled:opacity-50">
                  {deleting ? 'Eliminando...' : 'Sí, eliminar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Cambiar Contraseña */}
      {changePassUser && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-5" onClick={() => { setChangePassUser(null); setNewPassword(''); }}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 pt-6 pb-0">
              <h3 className="m-0 text-lg text-gray-900 dark:text-slate-100">Cambiar Contraseña</h3>
              <button onClick={() => { setChangePassUser(null); setNewPassword(''); }} className="w-8 h-8 flex items-center justify-center border-none rounded-lg bg-gray-100 dark:bg-slate-700 cursor-pointer text-text-secondary dark:text-slate-400">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="px-6 pt-5 pb-2 text-center">
              <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-3 text-xl font-bold flex-shrink-0" style={{ background: '#fef3c7', color: '#d97706' }}>
                {getInitials(changePassUser.nombre)}
              </div>
              <p className="m-0 mb-1 font-semibold text-base text-gray-900 dark:text-slate-100">{changePassUser.nombre}</p>
              <p className="m-0 mb-4 text-text-muted dark:text-slate-400 text-sm">@{changePassUser.username} · {changePassUser.rol}</p>
              <div className="flex flex-col gap-1 text-left">
                <label className="text-xs font-semibold text-text-secondary dark:text-slate-400">Nueva contraseña</label>
                <input
                  type="password"
                  placeholder="Mín. 6 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoFocus
                  className="w-full px-3 py-2.5 border border-border dark:border-slate-600 rounded-lg text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all"
                />
              </div>
            </div>
            <div className="flex gap-3 justify-end px-6 py-4 bg-gray-50 dark:bg-slate-700/50 border-t border-border-light dark:border-slate-700">
              <button onClick={() => { setChangePassUser(null); setNewPassword(''); }} disabled={changingPass} className="bg-white dark:bg-slate-800 border border-border dark:border-slate-600 text-text-secondary dark:text-slate-400 hover:text-primary hover:border-primary rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer">Cancelar</button>
              <button onClick={handleChangePassword} disabled={changingPass || newPassword.length < 6} className="bg-amber-500 hover:bg-amber-600 text-white font-medium rounded-lg px-4 py-2 text-sm transition-all duration-300 cursor-pointer disabled:opacity-50">
                {changingPass ? 'Guardando...' : 'Guardar contraseña'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
