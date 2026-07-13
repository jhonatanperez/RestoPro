import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { restaurant_slug: slug } = useParams();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [restaurant, setRestaurant] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [isValidTenant, setIsValidTenant] = useState(true);
  const [tenantError, setTenantError] = useState('');

  useEffect(() => {
    if (!slug) { setRestaurant(null); return; }
    let cancelled = false;
    setFetching(true);
    setIsValidTenant(true);
    setTenantError('');
    api.get(`/public/restaurantes/${slug}`)
      .then(({ data }) => {
        if (!cancelled) {
          setRestaurant(data);
          setIsValidTenant(true);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const statusCode = err.response?.status;
        const detail = err.response?.data?.detail;
        if (statusCode === 404) {
          setIsValidTenant(false);
          setTenantError('Restaurante no encontrado');
        } else if (statusCode === 403) {
          setIsValidTenant(false);
          setTenantError(detail || 'Este restaurante se encuentra temporalmente inactivo');
        } else {
          setRestaurant(null);
          setIsValidTenant(false);
          setTenantError('Error de conexión con el servidor');
        }
      })
      .finally(() => { if (!cancelled) setFetching(false); });
    return () => { cancelled = true; };
  }, [slug]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(form.username, form.password, slug);
      navigate(slug ? `/${slug}/dashboard` : '/dashboard');
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (typeof detail === 'string') {
        setError(detail);
      } else if (Array.isArray(detail)) {
        setError(detail.map((d) => d.msg).join('. '));
      } else {
        setError('Error de conexión con el servidor');
      }
    } finally {
      setLoading(false);
    }
  };

  if (slug && !fetching && !isValidTenant) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-app-bg flex items-center justify-center px-4">
        <div className="bg-white dark:bg-card-bg rounded-2xl shadow-xl w-full max-w-md p-10 text-center">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
            <svg className="w-10 h-10 text-red-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <h1 className="text-3xl font-extrabold text-text-primary mb-3">
            404
          </h1>
          <p className="text-base font-semibold text-text-primary mb-2">
            {tenantError || 'Restaurante no encontrado'}
          </p>
          <p className="text-sm text-text-secondary mb-8">
            El establecimiento <span className="font-semibold text-text-primary">"{slug}"</span> no existe o no se encuentra activo en este momento.
          </p>
          <Link
            to="/login"
            className="inline-block w-full bg-primary hover:bg-primary-hover text-white font-medium py-2.5 rounded-lg transition-all duration-300 no-underline"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-app-bg flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="bg-white dark:bg-card-bg rounded-xl shadow-xl w-full max-w-md p-8">
        <h2 className="text-2xl font-bold text-center text-text-primary mb-2">
          {slug ? `Bienvenido a ${fetching ? '...' : restaurant?.nombre_comercial || slug}` : 'Iniciar Sesión'}
        </h2>
        {slug && !fetching && restaurant?.logo_url && (
          <div className="flex justify-center mb-4">
            <img src={`${api.defaults.baseURL?.replace('/api/v1', '')}${restaurant.logo_url}`}
              alt={restaurant.nombre_comercial} className="h-16 w-16 object-contain rounded-xl" />
          </div>
        )}
        <p className="text-sm text-text-secondary text-center mb-6">Accede a tu panel de administración</p>
        {error && (
          <p className="bg-red-50 text-red-600 text-sm rounded-lg p-3 mb-4">{error}</p>
        )}
        <div className="mb-4">
          <label className="block text-sm font-medium text-text-secondary mb-1">Usuario</label>
          <input
            className="w-full px-3 py-2.5 rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all"
            type="text"
            name="username"
            placeholder="Nombre de usuario"
            value={form.username}
            onChange={handleChange}
            required
          />
        </div>
        <div className="mb-6">
          <label className="block text-sm font-medium text-text-secondary mb-1">Contraseña</label>
          <input
            className="w-full px-3 py-2.5 rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all"
            type="password"
            name="password"
            placeholder="Contraseña"
            value={form.password}
            onChange={handleChange}
            required
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary hover:bg-primary-hover text-white font-medium py-2.5 rounded-lg transition-all duration-300 cursor-pointer disabled:opacity-50"
        >
          {loading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
        </button>
        <p className="text-sm text-center mt-4 text-text-secondary">
          ¿No tienes cuenta?{' '}
          <Link to="/register" className="text-primary hover:text-primary-hover">Registrarse</Link>
        </p>
      </form>
    </div>
  );
}
