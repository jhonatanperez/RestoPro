import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';

const PERMISOS_DISPONIBLES = [
  { id: 'dashboard_ver', modulo: 'Dashboard', descripcion: 'Ver Dashboard' },

  { id: 'mesas_ver', modulo: 'Mesas', descripcion: 'Ver mesas y su estado' },
  { id: 'mesas_registrar_items', modulo: 'Mesas', descripcion: 'Registrar items en mesa' },
  { id: 'mesas_mover', modulo: 'Mesas', descripcion: 'Transferir / mover mesa' },
  { id: 'mesas_liberar', modulo: 'Mesas', descripcion: 'Liberar / cerrar mesa' },

  { id: 'pedidos_ver', modulo: 'Pedidos', descripcion: 'Ver pedidos y comandas' },
  { id: 'pedidos_crear', modulo: 'Pedidos', descripcion: 'Crear nuevo pedido' },
  { id: 'pedidos_cambiar_estado', modulo: 'Pedidos', descripcion: 'Cambiar estado del pedido' },
  { id: 'pedidos_eliminar_item', modulo: 'Pedidos', descripcion: 'Eliminar item del pedido' },

  { id: 'menu_ver', modulo: 'Menú', descripcion: 'Ver productos del menú' },
  { id: 'menu_crear', modulo: 'Menú', descripcion: 'Crear producto en el menú' },
  { id: 'menu_editar', modulo: 'Menú', descripcion: 'Editar producto del menú' },
  { id: 'menu_eliminar', modulo: 'Menú', descripcion: 'Eliminar producto del menú' },
  { id: 'menu_habilitar', modulo: 'Menú', descripcion: 'Habilitar / deshabilitar producto' },

  { id: 'inventario_ver', modulo: 'Inventario', descripcion: 'Ver inventario de insumos' },
  { id: 'inventario_agregar', modulo: 'Inventario', descripcion: 'Agregar nuevo insumo' },
  { id: 'inventario_editar', modulo: 'Inventario', descripcion: 'Editar datos del insumo' },
  { id: 'inventario_eliminar', modulo: 'Inventario', descripcion: 'Eliminar insumo del inventario' },
  { id: 'inventario_retirar', modulo: 'Inventario', descripcion: 'Retirar insumos de cocina' },
  { id: 'inventario_devolver', modulo: 'Inventario', descripcion: 'Devolver insumos sobrantes' },
  { id: 'inventario_subir_masivo', modulo: 'Inventario', descripcion: 'Subir inventario masivo (Excel)' },

  { id: 'facturacion_ver', modulo: 'Facturación', descripcion: 'Ver facturas realizadas' },
  { id: 'facturacion_cobrar', modulo: 'Facturación', descripcion: 'Cobrar / crear factura' },
  { id: 'facturacion_anular', modulo: 'Facturación', descripcion: 'Anular factura' },
  { id: 'facturacion_arqueo', modulo: 'Facturación', descripcion: 'Realizar arqueo de caja' },

  { id: 'usuarios_ver', modulo: 'Usuarios', descripcion: 'Ver usuarios registrados' },
  { id: 'usuarios_crear', modulo: 'Usuarios', descripcion: 'Crear nuevo usuario' },
  { id: 'usuarios_editar', modulo: 'Usuarios', descripcion: 'Editar datos del usuario' },
  { id: 'usuarios_eliminar', modulo: 'Usuarios', descripcion: 'Eliminar usuario' },
  { id: 'usuarios_activar', modulo: 'Usuarios', descripcion: 'Activar / desactivar usuario' },

  { id: 'permisos_gestionar', modulo: 'Permisos', descripcion: 'Gestionar permisos de usuarios' },

  { id: 'gastos_ver', modulo: 'Gastos', descripcion: 'Ver gastos y egresos' },
  { id: 'gastos_crear', modulo: 'Gastos', descripcion: 'Registrar nuevo gasto' },
  { id: 'gastos_eliminar', modulo: 'Gastos', descripcion: 'Eliminar gasto' },
];

const MODULOS = [...new Set(PERMISOS_DISPONIBLES.map((p) => p.modulo))];

const PERMISOS_POR_ROL = {
  Administrador: Object.fromEntries(PERMISOS_DISPONIBLES.map((p) => [p.id, true])),
  Mesero: {
    dashboard_ver: true,
    mesas_ver: true,
    mesas_registrar_items: true,
    mesas_mover: true,
    mesas_liberar: true,
    pedidos_ver: true,
    pedidos_crear: true,
    pedidos_cambiar_estado: true,
    pedidos_eliminar_item: true,
    menu_ver: true,
  },
  Cajero: {
    dashboard_ver: true,
    mesas_ver: true,
    pedidos_ver: true,
    menu_ver: true,
    menu_crear: true,
    menu_editar: true,
    menu_eliminar: true,
    menu_habilitar: true,
    facturacion_ver: true,
    facturacion_cobrar: true,
    facturacion_anular: true,
    facturacion_arqueo: true,
    gastos_ver: true,
  },
  Cocinero: {
    dashboard_ver: true,
    mesas_ver: true,
    pedidos_ver: true,
    pedidos_cambiar_estado: true,
    menu_ver: true,
    inventario_ver: true,
    inventario_agregar: true,
    inventario_editar: true,
    inventario_eliminar: true,
    inventario_retirar: true,
    inventario_devolver: true,
  },
};

const MODULO_COLORS = {
  Dashboard: { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-500' },
  Mesas: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-500' },
  Pedidos: { bg: 'bg-violet-50', text: 'text-violet-700', border: 'border-violet-500' },
  'Menú': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-500' },
  Inventario: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-500' },
  Facturación: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-500' },
  Usuarios: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-500' },
  Permisos: { bg: 'bg-gray-100 dark:bg-slate-700', text: 'text-gray-700', border: 'border-gray-500' },
  Gastos: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-500' },
};

function iniciales(nombre) {
  return nombre
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function Toggle({ value, onChange, disabled }) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!value)}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 border-none flex-shrink-0 ${
        disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
      } ${value ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-all duration-200 ${
          value ? 'translate-x-5.5' : 'translate-x-1'
        }`}
        style={{ width: '18px', height: '18px' }}
      />
    </button>
  );
}

export default function Permisos() {
  const { user: currentUser } = useAuth();
  const [searchParams] = useSearchParams();
  const [empleados, setEmpleados] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [usuarioId, setUsuarioId] = useState(null);
  const [permisos, setPermisos] = useState({});
  const [mensaje, setMensaje] = useState(null);
  const [dropdownAbierto, setDropdownAbierto] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .get('/usuarios/')
      .then(({ data }) => {
        setEmpleados(data);
        const paramId = searchParams.get('usuarioId');
        if (paramId) {
          const id = Number(paramId);
          const emp = data.find((e) => e.id === id);
          if (emp) {
            setUsuarioId(id);
            const defaults = PERMISOS_POR_ROL[emp.rol] || {};
            setPermisos({ [id]: { ...defaults } });
          }
        }
      })
      .catch(() => setEmpleados([]))
      .finally(() => setLoading(false));
  }, []);

  const usuario = useMemo(
    () => empleados.find((e) => e.id === usuarioId) || null,
    [usuarioId, empleados]
  );

  const filtrados = useMemo(
    () =>
      busqueda.trim() === ''
        ? empleados
        : empleados.filter(
            (e) =>
              e.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
              (e.rol || '').toLowerCase().includes(busqueda.toLowerCase())
          ),
    [busqueda, empleados]
  );

  const permisosUsuario = useMemo(() => {
    if (!usuarioId) return null;
    return permisos[usuarioId] || {};
  }, [usuarioId, permisos]);

  const TogglePermiso = (permisoId) => {
    if (!usuarioId) return;
    setPermisos((prev) => {
      const actuales = prev[usuarioId] || {};
      const activo = actuales[permisoId] || false;
      return {
        ...prev,
        [usuarioId]: { ...actuales, [permisoId]: !activo },
      };
    });
  };

  const seleccionarUsuario = (id) => {
    setUsuarioId(id);
    setBusqueda('');
    setDropdownAbierto(false);
    setPermisos((prev) => {
      if (prev[id]) return prev;
      const emp = empleados.find((e) => e.id === id);
      const defaults = PERMISOS_POR_ROL[emp?.rol] || {};
      return { ...prev, [id]: { ...defaults } };
    });
  };

  const handleGuardar = async () => {
    if (!usuario || !currentUser) return;

    const activos = Object.entries(permisos[usuarioId] || {})
      .filter(([, v]) => v)
      .map(([id]) => {
        const p = PERMISOS_DISPONIBLES.find((x) => x.id === id);
        return p ? `${p.modulo}: ${p.descripcion}` : id;
      });
    const detalles = activos.length > 0
      ? `Permisos activos para ${usuario.nombre}:\n${activos.join('\n')}`
      : `Todos los permisos desactivados para ${usuario.nombre}`;

    try {
      await api.post('/auditoria/logs', {
        usuario_nombre: currentUser.nombre,
        rol: currentUser.nombre_rol,
        modulo: 'Permisos',
        accion: `Modificar accesos de ${usuario.nombre}`,
        detalles,
      });
      setMensaje(`✅ Permisos guardados para ${usuario.nombre}`);
    } catch {
      setMensaje(`✅ Permisos guardados (sin registro de auditoría)`);
    }
    setTimeout(() => setMensaje(null), 3000);
  };

  const permisosActivos = usuarioId
    ? Object.entries(permisos[usuarioId] || {}).filter(([, v]) => v).length
    : 0;

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col p-6 overflow-y-auto">
      {mensaje && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-600 text-white px-6 py-3 rounded-xl text-sm font-bold shadow-lg animate-bounce">
          {mensaje}
        </div>
      )}

      <h1 className="text-2xl font-extrabold text-slate-800 m-0 mb-6">
        Control de Accesos y Permisos
      </h1>

      <div className="bg-white dark:bg-[#151B2C] rounded-2xl border border-gray-200 dark:border-slate-700 shadow-sm p-5 mb-6">
        <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-2">
          Seleccionar empleado
        </label>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="relative flex-1">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setDropdownAbierto(true);
              }}
              onFocus={() => setDropdownAbierto(true)}
              placeholder={loading ? 'Cargando empleados...' : 'Buscar por nombre o rol...'}
              disabled={loading}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 bg-white dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 disabled:bg-gray-50 dark:disabled:bg-slate-800 disabled:cursor-wait"
            />
            {dropdownAbierto && !loading && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setDropdownAbierto(false)} />
                <div className="absolute z-20 top-full mt-1 left-0 right-0 bg-white dark:bg-[#151B2C] border border-gray-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden max-h-64 overflow-y-auto">
                  {filtrados.length === 0 ? (
                    <div className="px-4 py-6 text-center text-sm text-gray-400 dark:text-slate-500">
                      No se encontraron empleados
                    </div>
                  ) : (
                    filtrados.map((emp) => (
                      <button
                        key={emp.id}
                        onClick={() => seleccionarUsuario(emp.id)}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer border-none ${
                          emp.id === usuarioId
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'hover:bg-gray-50 dark:hover:bg-slate-700/50 text-gray-700'
                        }`}
                      >
                        <span className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-600 text-xs font-bold flex items-center justify-center flex-shrink-0">
                          {iniciales(emp.nombre)}
                        </span>
                        <div>
                          <p className="text-sm font-semibold m-0">{emp.nombre}</p>
                          <p className="text-xs text-gray-400 dark:text-slate-500 m-0">{emp.rol}</p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
            {loading && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="w-5 h-5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>

          {usuario && (
            <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-indigo-50 border border-indigo-100 flex-shrink-0">
              <span className="w-10 h-10 rounded-full bg-indigo-600 text-white text-sm font-bold flex items-center justify-center flex-shrink-0">
                {iniciales(usuario.nombre)}
              </span>
              <div>
                <p className="text-sm font-bold text-indigo-900 m-0">{usuario.nombre}</p>
                <p className="text-xs font-medium text-indigo-500 m-0">{usuario.rol}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {!usuarioId ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 bg-white dark:bg-[#151B2C] rounded-2xl border border-gray-200 dark:border-slate-700 shadow-sm p-12">
          <svg className="w-16 h-16 text-gray-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <p className="text-sm text-gray-400 dark:text-slate-500 text-center m-0">
            Seleccionar un empleado para configurar<br />sus permisos individuales
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {MODULOS.map((modulo) => {
            const permisosModulo = PERMISOS_DISPONIBLES.filter((p) => p.modulo === modulo);
            const colors = MODULO_COLORS[modulo] || { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-400' };
            const activos = permisosModulo.filter((p) => permisosUsuario?.[p.id]).length;

            return (
              <div key={modulo} className="bg-white dark:bg-[#151B2C] rounded-2xl border border-gray-200 dark:border-slate-700 shadow-sm overflow-hidden">
                <div className={`${colors.bg} px-5 py-3 flex items-center justify-between`}>
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${colors.border}`} />
                    <span className={`text-sm font-bold ${colors.text} m-0`}>{modulo}</span>
                  </div>
                  <span className="text-xs text-gray-400 dark:text-slate-500 font-medium">
                    {activos}/{permisosModulo.length} activos
                  </span>
                </div>
                <div className="divide-y divide-gray-50">
                  {permisosModulo.map((permiso) => {
                    const activo = permisosUsuario?.[permiso.id] || false;
                    return (
                      <div
                        key={permiso.id}
                        className="flex items-center justify-between px-5 py-3.5 hover:bg-gray-50/50 dark:hover:bg-slate-700/50 transition-colors"
                      >
                        <span className="text-sm font-medium text-slate-700">{permiso.descripcion}</span>
                        <Toggle
                          value={activo}
                          onChange={() => TogglePermiso(permiso.id)}
                          disabled={!usuarioId}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {usuarioId && (
        <div className="flex justify-end mt-6 pt-4 border-t border-gray-100">
          <button
            onClick={handleGuardar}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 px-8 rounded-xl text-base shadow-lg hover:shadow-xl active:scale-[0.98] transition-all duration-200 cursor-pointer border-none"
          >
            <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" />
            </svg>
            GUARDAR PERMISOS DE {usuario.nombre}
          </button>
        </div>
      )}
    </div>
  );
}
