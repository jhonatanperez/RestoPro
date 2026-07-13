import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import api from "../api";
import { API_BASE } from "../constants";

const PERFILES = [
  { value: "ESTUDIANTE", label: "Estudiante", icon: "M12 14l9-5-9-5-9 5 9 5z M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" },
  { value: "OFICINISTA", label: "Oficinista", icon: "M20 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2zM16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16" },
  { value: "INDEPENDIENTE", label: "Independiente", icon: "M13 10V3L4 14h7v7l9-11h-7z" },
  { value: "CORPORATIVO", label: "Corporativo", icon: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" },
  { value: "OTRO", label: "Otro", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
];

const PREFERENCIAS = [
  { value: "COMIDA", label: "Comida", emoji: "🍽️" },
  { value: "CAFE_POSTRES", label: "Café y Postres", emoji: "☕" },
  { value: "LICORES_COCTELERIA", label: "Licores y Cócteles", emoji: "🍸" },
  { value: "RUMBAS_EVENTOS", label: "Rumbas y Eventos", emoji: "🎉" },
];

const ACOMPAÑANTES = [
  { value: "AMIGOS", label: "Amigos", emoji: "👥" },
  { value: "PAREJA", label: "Pareja", emoji: "💑" },
  { value: "FAMILIA", label: "Familia", emoji: "👨‍👩‍👧‍👦" },
  { value: "SOLO", label: "Solo", emoji: "🧑" },
];

const MESES = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

function OptionGrid({ options, selected, onSelect, render }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((opt) => {
        const active = selected === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onSelect(active ? null : opt.value)}
            className={`flex flex-col items-center justify-center gap-1 p-3 rounded-xl border-2 text-xs font-medium transition-all duration-200 cursor-pointer ${
              active
                ? "border-indigo-500 bg-indigo-50 text-indigo-700 shadow-sm"
                : "border-gray-200 bg-white text-gray-600 hover:border-indigo-300 hover:bg-indigo-50/50"
            }`}
          >
            {render(opt)}
          </button>
        );
      })}
    </div>
  );
}

export default function RegistroPublico() {
  const { restaurant_slug } = useParams();
  const [restaurant, setRestaurant] = useState(null);
  const [loadingRestaurant, setLoadingRestaurant] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [step, setStep] = useState("form");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [dia, setDia] = useState("");
  const [mes, setMes] = useState("");
  const [perfil_usuario, setPerfil] = useState(null);
  const [preferencia_consumo, setPreferencia] = useState(null);
  const [acompanante_habitual, setAcompanante] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!restaurant_slug) { setLoadingRestaurant(false); return; }
    api.get(`/public/restaurantes/${restaurant_slug}`)
      .then(({ data }) => setRestaurant(data))
      .catch(() => setNotFound(true))
      .finally(() => setLoadingRestaurant(false));
  }, [restaurant_slug]);

  const logoUrl = restaurant?.logo_url ? `${API_BASE}${restaurant.logo_url}` : null;
  const restaurantName = restaurant?.nombre_comercial || "Restaurante";
  const initials = restaurantName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const fecha_nacimiento = dia && mes ? `2000-${mes}-${dia}` : "";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nombre.trim() || !telefono.trim() || !fecha_nacimiento) {
      setError("Nombre, teléfono y cumpleaños son obligatorios");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/public/clientes/registro-qr", {
        restaurante_slug: restaurant_slug,
        nombre: nombre.trim(),
        telefono: telefono.trim(),
        fecha_nacimiento,
        perfil_usuario,
        preferencia_consumo,
        acompanante_habitual,
      });
      setResultado(data);
      setStep("exito");
    } catch (err) {
      setError(err.response?.data?.detail || "Error al registrar. Intente de nuevo.");
    }
    setLoading(false);
  };

  if (loadingRestaurant) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center p-4">
        <div className="text-white/80 text-sm">Cargando...</div>
      </div>
    );
  }

  if (notFound || !restaurant) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-700 via-gray-800 to-gray-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 text-center max-w-sm w-full">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-gray-900 m-0 mb-2">Restaurante no encontrado</h2>
          <p className="text-sm text-gray-500 m-0">El enlace no es válido o el restaurante está inactivo.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* ─── Header con marca del restaurante ─── */}
        <div className="text-center mb-6">
          <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center mx-auto mb-4 overflow-hidden shadow-lg border border-white/20">
            {logoUrl ? (
              <img src={logoUrl} alt={restaurantName} className="w-full h-full object-cover" />
            ) : (
              <span className="text-2xl font-bold text-white">{initials}</span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-white mb-1">{restaurantName}</h1>
          <p className="text-white/70 text-sm">Regístrate y obtén un <strong className="text-white/90">15% de descuento</strong></p>
        </div>

        {/* ─── Formulario ─── */}
        {step === "form" && (
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-2xl p-6 space-y-5">
            <div className="text-center pb-2 border-b border-gray-100">
              <p className="text-sm text-gray-500 m-0">Bienvenido a <strong className="text-gray-800">{restaurantName}</strong></p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nombre completo *</label>
              <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Juan Pérez" className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all" autoFocus />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono *</label>
              <input type="text" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Ej: 3001234567" className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cumpleaños *</label>
              <div className="flex gap-3">
                <select value={dia} onChange={(e) => setDia(e.target.value)} className="flex-1 px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all bg-white">
                  <option value="">Día</option>
                  {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={String(i + 1).padStart(2, "0")}>{i + 1}</option>)}
                </select>
                <select value={mes} onChange={(e) => setMes(e.target.value)} className="flex-1 px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all bg-white">
                  <option value="">Mes</option>
                  {MESES.map((m, i) => (
                    <option key={i + 1} value={String(i + 1).padStart(2, "0")}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">¿Qué eres? (opcional)</label>
              <OptionGrid options={PERFILES} selected={perfil_usuario} onSelect={setPerfil} render={(opt) => (
                <>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={opt.icon} /></svg>
                  <span>{opt.label}</span>
                </>
              )} />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">¿Qué te gusta? (opcional)</label>
              <OptionGrid options={PREFERENCIAS} selected={preferencia_consumo} onSelect={setPreferencia} render={(opt) => (
                <>
                  <span className="text-xl">{opt.emoji}</span>
                  <span>{opt.label}</span>
                </>
              )} />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">¿Con quién vienes? (opcional)</label>
              <OptionGrid options={ACOMPAÑANTES} selected={acompanante_habitual} onSelect={setAcompanante} render={(opt) => (
                <>
                  <span className="text-xl">{opt.emoji}</span>
                  <span>{opt.label}</span>
                </>
              )} />
            </div>

            {error && <p className="text-sm text-red-500 m-0">{error}</p>}
            <button type="submit" disabled={loading} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-xl text-sm transition-all duration-200 cursor-pointer disabled:opacity-50">
              {loading ? "Registrando..." : "Obtener mi código de descuento"}
            </button>
            <p className="text-xs text-gray-400 text-center m-0">Tu código se usará en caja para obtener el descuento</p>
          </form>
        )}

        {/* ─── Pantalla de éxito ─── */}
        {step === "exito" && resultado && (
          <div className="bg-white rounded-2xl shadow-2xl p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full mx-auto overflow-hidden bg-white shadow-md border border-gray-100">
              {logoUrl ? (
                <img src={logoUrl} alt={restaurantName} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-indigo-100 flex items-center justify-center">
                  <span className="text-lg font-bold text-indigo-600">{initials}</span>
                </div>
              )}
            </div>
            <h2 className="text-xl font-bold text-gray-900 m-0">¡Bienvenido a {restaurantName}!</h2>
            <p className="text-sm text-gray-600 m-0">{resultado.mensaje}</p>
            <div className="bg-indigo-50 border-2 border-dashed border-indigo-300 rounded-xl p-6">
              <p className="text-xs text-indigo-600 font-medium mb-2 m-0">Tu código de bienvenida</p>
              <p className="text-4xl font-mono font-bold text-indigo-700 tracking-[0.3em] m-0">{resultado.codigo_bono}</p>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <p className="text-xs text-amber-700 m-0">
                <strong>Cómo usarlo:</strong> Preséntate en caja en <strong>{restaurantName}</strong> y menciona tu código <strong>{resultado.codigo_bono}</strong>. El cajero lo ingresará y se aplicará el 15% de descuento.
              </p>
            </div>
            <button
              onClick={() => { setStep("form"); setNombre(""); setTelefono(""); setDia(""); setMes(""); setPerfil(null); setPreferencia(null); setAcompanante(null); setResultado(null); }}
              className="text-sm text-indigo-600 hover:text-indigo-700 font-medium bg-transparent border-none cursor-pointer"
            >
              Registrar otro cliente
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
