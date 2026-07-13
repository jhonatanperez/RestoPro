import { useState, useEffect, useRef } from 'react';
import { API_BASE } from '../constants';
import api from '../api';
import { useAuth } from '../context/AuthContext';

export default function PerfilRestaurante() {
  const { updateProfile, logout } = useAuth();
  const fileInputRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [slugOriginal, setSlugOriginal] = useState('');

  const [perfil, setPerfil] = useState({
    nombre_comercial: '',
    telefono: '',
    direccion: '',
    nit: '',
    slug: '',
    logo_url: null,
  });

  useEffect(() => {
    api
      .get('/restaurante/perfil')
      .then(({ data }) => {
        setPerfil({
          nombre_comercial: data.nombre_comercial || '',
          telefono: data.telefono || '',
          direccion: data.direccion || '',
          nit: data.nit || '',
          slug: data.slug || '',
          logo_url: data.logo_url || null,
        });
        setSlugOriginal(data.slug || '');
      })
      .catch(() => setError('Error al cargar el perfil'))
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (campo) => (e) =>
    setPerfil((p) => ({ ...p, [campo]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const { data } = await api.put('/restaurante/perfil', {
        nombre_comercial: perfil.nombre_comercial,
        telefono: perfil.telefono || null,
        direccion: perfil.direccion || null,
        slug: perfil.slug || null,
      });
      const slugChanged = data.slug && data.slug !== slugOriginal;
      setPerfil((p) => ({
        ...p,
        nombre_comercial: data.nombre_comercial,
        telefono: data.telefono || '',
        direccion: data.direccion || '',
        slug: data.slug || '',
      }));
      setSlugOriginal(data.slug || '');
      updateProfile({ restaurant_nombre: data.nombre_comercial });
      if (slugChanged) {
        const newUrl = `${window.location.origin}/${data.slug}/login`;
        logout();
        window.location.href = newUrl;
        return;
      }
      setSuccess('Perfil actualizado correctamente');
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(detail || 'Error al guardar los cambios');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoClick = () => fileInputRef.current?.click();

  const handleLogoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post('/restaurante/perfil/upload-logo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPerfil((p) => ({ ...p, logo_url: data.logo_url }));
      updateProfile({ restaurant_logo_url: data.logo_url });
      setSuccess('Logo actualizado correctamente');
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(detail || 'Error al subir el logo');
    } finally {
      e.target.value = '';
      setUploading(false);
    }
  };

  const logoFullUrl = perfil.logo_url
    ? `${API_BASE}${perfil.logo_url}`
    : null;

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 flex items-center justify-center min-h-[300px]">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Perfil del Restaurante</h2>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-7 space-y-6">
        {/* Logo */}
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
            Logo del Restaurante
          </label>
          <div className="flex items-center gap-6">
            <div
              onClick={handleLogoClick}
              className="relative w-28 h-28 rounded-xl border-2 border-dashed border-gray-300 hover:border-indigo-400 bg-gray-50 flex items-center justify-center cursor-pointer transition-all overflow-hidden group shrink-0"
            >
              {uploading ? (
                <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              ) : logoFullUrl ? (
                <>
                  <img
                    src={logoFullUrl}
                    alt="Logo"
                    className="w-full h-full object-contain p-2"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.nextSibling.style.display = 'flex';
                    }}
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-xl">
                    <svg
                      className="w-8 h-8 text-white"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                      <circle cx="12" cy="13" r="4" />
                    </svg>
                  </div>
                </>
              ) : (
                <svg
                  className="w-10 h-10 text-gray-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              )}
            </div>
            <div className="flex-1">
              <button
                type="button"
                onClick={handleLogoClick}
                disabled={uploading}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold py-2.5 px-5 rounded-xl text-sm shadow-md hover:shadow-lg active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:cursor-not-allowed border-none"
              >
                {uploading ? 'Subiendo...' : logoFullUrl ? 'Actualizar logo' : 'Seleccionar imagen'}
              </button>
              <p className="text-xs text-gray-400 mt-2">PNG o JPG. Se ajustará automáticamente.</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg"
              className="hidden"
              onChange={handleLogoChange}
            />
          </div>
        </div>

        <hr className="border-gray-200" />

        {/* Datos editables */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              Nombre del Restaurante
            </label>
            <input
              value={perfil.nombre_comercial}
              onChange={handleChange('nombre_comercial')}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 transition-all"
              placeholder="Ej: RestoPro"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              Teléfono
            </label>
            <input
              value={perfil.telefono}
              onChange={handleChange('telefono')}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 transition-all"
              placeholder="+57 300 123 4567"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              Dirección Física
            </label>
            <input
              value={perfil.direccion}
              onChange={handleChange('direccion')}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 transition-all"
              placeholder="Cra 1 # 2-3, Centro"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              Vínculo de Acceso (slug)
            </label>
            <input
              value={perfil.slug}
              onChange={handleChange('slug')}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 transition-all font-mono"
              placeholder="mi-restaurante"
            />
            <p className="text-xs text-amber-600 mt-1.5">
              ⚠ Al cambiar el vínculo, todos los usuarios deberán iniciar sesión nuevamente con la nueva URL.
            </p>
          </div>
        </div>

        {/* Mensajes */}
        {error && (
          <p className="bg-red-50 text-red-600 text-sm rounded-lg p-3">{error}</p>
        )}
        {success && (
          <p className="bg-green-50 text-green-700 text-sm rounded-lg p-3">{success}</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold py-4 rounded-xl text-sm shadow-lg hover:shadow-xl active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:cursor-not-allowed border-none"
        >
          {saving ? 'GUARDANDO...' : 'GUARDAR CAMBIOS'}
        </button>
      </form>

      {/* Campos Informativos Bloqueados */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-7 space-y-4">
        <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">
          Información del Sistema
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              NIT / Identificación Fiscal
            </label>
            <span className="inline-block bg-gray-100 text-gray-600 font-semibold text-sm rounded-xl px-4 py-3 border border-gray-200">
              {perfil.nit || '—'}
            </span>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
              Enlace de Acceso Privado
            </label>
            <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
              <svg
                className="w-4 h-4 text-gray-400 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <span className="text-sm text-gray-500 font-mono truncate">
                {`${window.location.origin}/${perfil.slug || slugOriginal}/login`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
