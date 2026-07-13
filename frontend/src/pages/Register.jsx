import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    nombre: '',
    username: '',
    password: '',
  });
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await register(form);
      navigate('/login');
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (Array.isArray(detail)) {
        setError(detail.map((d) => d.msg).join('. '));
      } else {
        setError(detail || 'Error de conexión con el servidor');
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-app-bg flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="bg-white dark:bg-card-bg rounded-xl shadow-xl w-full max-w-md p-8">
        <h2 className="text-2xl font-bold text-center text-text-primary">Configurar Administrador</h2>
        <p className="text-sm text-text-secondary text-center mb-6">Crea el primer usuario administrador del sistema</p>
        {error && <p className="bg-red-50 text-red-600 text-sm rounded-lg p-3 mb-4">{error}</p>}
        <div className="mb-4">
          <label className="block text-sm font-medium text-text-secondary mb-1">Nombre completo</label>
          <input
            className="w-full px-3 py-2.5 rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all"
            name="nombre"
            placeholder="Nombre del administrador"
            value={form.nombre}
            onChange={handleChange}
            required
          />
        </div>
        <div className="mb-4">
          <label className="block text-sm font-medium text-text-secondary mb-1">Usuario</label>
          <input
            className="w-full px-3 py-2.5 rounded-lg border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary transition-all"
            name="username"
            placeholder="Nombre de usuario"
            value={form.username}
            onChange={handleChange}
            required
          />
        </div>
        <div className="mb-4">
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
        <button className="w-full bg-primary hover:bg-primary-hover text-white font-medium py-2.5 rounded-lg transition-all duration-300 cursor-pointer" type="submit">Crear Administrador</button>
        <p className="text-sm text-center mt-4 text-text-secondary">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="text-primary hover:text-primary-hover">Iniciar sesión</Link>
        </p>
      </form>
    </div>
  );
}
