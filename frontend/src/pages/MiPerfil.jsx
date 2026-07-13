import { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';

const GRUPOS_SANGUINEOS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function MiPerfil() {
  const { user, updateProfile } = useAuth();
  const fileInputRef = useRef(null);
  const [foto, setFoto] = useState(user?.foto_perfil || null);
  const [form, setForm] = useState({
    nombre: user?.nombre || 'Carlos Andrés',
    documento: '1.234.567.890',
    rol: user?.nombre_rol || 'Cocinero',
    tipo_sangre: 'O+',
    celular: '300 123 4567',
  });

  const esAdmin = user?.nombre_rol === 'Administrador';

  const iniciales = form.nombre
    .split(' ')
    .map((p) => p.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleCambiarFoto = () => fileInputRef.current?.click();

  const handleFotoSeleccionada = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      setFoto(dataUrl);
      updateProfile({ foto_perfil: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const handleChange = (campo) => (e) => setForm((p) => ({ ...p, [campo]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    updateProfile({ nombre: form.nombre });
    alert('Información actualizada correctamente.');
  };

  const handleImprimirCarnet = () => window.print();

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Mi Perfil Personal</h2>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* FORMULARIO 60% */}
        <div className="flex-1">
          <form onSubmit={handleSubmit} className="bg-white dark:bg-[#151B2C] rounded-2xl border border-gray-200 dark:border-slate-700 shadow-sm p-7 space-y-6">
            {/* Avatar */}
            <div className="flex items-center gap-5">
              <div className="relative">
                <div className="w-24 h-24 rounded-full bg-indigo-600 flex items-center justify-center text-white text-3xl font-bold shrink-0 overflow-hidden ring-4 ring-indigo-100">
                  {foto ? (
                    <img src={foto} alt="Foto" className="w-full h-full object-cover" />
                  ) : (
                    iniciales
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleCambiarFoto}
                  className="absolute -bottom-1 -right-1 w-8 h-8 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full flex items-center justify-center shadow-md border-2 border-white transition-all cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" />
                  </svg>
                </button>
                <input ref={fileInputRef} type="file" accept=".png,.jpg,.jpeg" className="hidden" onChange={handleFotoSeleccionada} />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-800 dark:text-slate-100">{form.nombre}</p>
                <button type="button" onClick={handleCambiarFoto} className="text-xs text-indigo-600 hover:text-indigo-700 font-medium mt-1 cursor-pointer bg-transparent border-none p-0">
                  Cambiar Foto
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Nombre Completo</label>
                <input value={form.nombre} onChange={handleChange('nombre')} className="w-full border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 transition-all dark:bg-slate-700 dark:text-slate-100" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Cédula / Documento</label>
                <input value={form.documento} onChange={handleChange('documento')} disabled={!esAdmin} className="w-full border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 transition-all dark:bg-slate-700 dark:text-slate-100 disabled:bg-gray-100 disabled:dark:bg-slate-700 disabled:text-gray-400 disabled:dark:text-slate-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Rol en la Empresa</label>
                <div className="inline-flex items-center gap-2 bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3 text-sm font-semibold text-indigo-700">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                  </svg>
                  {form.rol}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Tipo de Sangre</label>
                <select value={form.tipo_sangre} onChange={handleChange('tipo_sangre')} className="w-full border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 transition-all bg-white dark:bg-slate-700 dark:text-slate-100">
                  {GRUPOS_SANGUINEOS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Celular de Contacto</label>
                <input value={form.celular} onChange={handleChange('celular')} className="w-full border border-gray-300 dark:border-slate-600 rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-400 transition-all dark:bg-slate-700 dark:text-slate-100" />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button type="submit" className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl text-sm shadow-lg hover:shadow-xl active:scale-[0.98] transition-all duration-200 cursor-pointer border-none">
                ACTUALIZAR MI INFORMACIÓN
              </button>
              {esAdmin && (
                <button type="button" onClick={handleImprimirCarnet} className="flex items-center gap-2 bg-gray-800 hover:bg-gray-900 text-white font-semibold py-4 px-6 rounded-xl text-sm shadow-lg hover:shadow-xl active:scale-[0.98] transition-all duration-200 cursor-pointer border-none">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" />
                  </svg>
                  IMPRIMIR CARNET
                </button>
              )}
            </div>
          </form>
        </div>

        {/* CARNET CORPORATIVO 40% */}
        <div className="lg:w-80 shrink-0">
          <div className="sticky top-8">
            <p className="text-xs font-semibold text-gray-400 dark:text-slate-500 uppercase tracking-wider mb-3 text-center lg:text-left">Vista previa del carnet</p>
            <div className="w-64 h-96 mx-auto bg-white dark:bg-[#151B2C] rounded-2xl shadow-xl border border-gray-200 dark:border-slate-700 overflow-hidden flex flex-col">
              {/* Encabezado oscuro */}
              <div className="bg-slate-900 px-5 py-4 text-center">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <svg className="w-5 h-5 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 3h18v18H3z" /><path d="M3 9h18" /><path d="M9 3v18" />
                  </svg>
                  <span className="text-white font-bold text-sm tracking-wide">RESTOPRO</span>
                </div>
                <p className="text-[10px] text-gray-400 dark:text-slate-500 tracking-widest uppercase">RestoPro</p>
              </div>

              {/* Cuerpo */}
              <div className="flex-1 flex flex-col items-center justify-center px-5 py-4">
                <div className="w-20 h-20 rounded-full bg-indigo-600 flex items-center justify-center text-white text-2xl font-bold shrink-0 ring-4 ring-indigo-100 mb-3 overflow-hidden">
                  {foto ? (
                    <img src={foto} alt="" className="w-full h-full object-cover" />
                  ) : (
                    iniciales
                  )}
                </div>
                <p className="text-lg font-bold text-gray-800 dark:text-slate-100 text-center leading-tight">{form.nombre}</p>
                <p className="text-xs font-bold text-indigo-600 tracking-widest mt-1 uppercase">{form.rol}</p>
              </div>

              {/* Pie con datos y código de barras simulado */}
              <div className="border-t border-gray-100 px-5 py-4 space-y-2">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-gray-400 dark:text-slate-500">Cédula</span>
                  <span className="font-semibold text-gray-700 dark:text-slate-300">{form.documento}</span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-gray-400 dark:text-slate-500">Sangre</span>
                  <span className="font-semibold text-gray-700 dark:text-slate-300">{form.tipo_sangre}</span>
                </div>
                <div className="flex items-center justify-center gap-[3px] pt-2">
                  {Array.from({ length: 24 }).map((_, i) => (
                    <div
                      key={i}
                      className="bg-gray-800 rounded-sm"
                      style={{
                        width: i % 3 === 0 ? 3 : 2,
                        height: i % 5 === 0 ? 10 : i % 2 === 0 ? 7 : 5,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
