import { useState, useEffect } from "react";
import { useRestaurant } from "../context/RestaurantContext";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import { toast } from "react-toastify";

function formatFecha(d) {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}/${m}`;
}

export default function Clientes() {
  const { restaurantSlug } = useRestaurant();
  const { user } = useAuth();
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [form, setForm] = useState({ nombre: "", telefono: "", email: "", perfil_usuario: null, preferencia_consumo: null, acompanante_habitual: null });
  const [dia, setDia] = useState("");
  const [mes, setMes] = useState("");
  const [saving, setSaving] = useState(false);

  const fecha_nacimiento = dia && mes ? `2000-${mes}-${dia}` : "";

  const qrUrl = restaurantSlug
    ? `${window.location.origin}/${restaurantSlug}/registro`
    : "";

  const cargar = () => {
    setLoading(true);
    api
      .get("/campanas/clientes/")
      .then(({ data }) => setClientes(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    cargar();
  }, []);

  const handleCrear = async () => {
    if (!form.nombre.trim() || !form.telefono.trim() || !fecha_nacimiento) {
      toast.error("Nombre, teléfono y cumpleaños son obligatorios");
      return;
    }
    setSaving(true);
    try {
      await api.post("/campanas/clientes/", {
        nombre: form.nombre.trim(),
        telefono: form.telefono.trim(),
        email: form.email || null,
        fecha_nacimiento,
        perfil_usuario: form.perfil_usuario,
        preferencia_consumo: form.preferencia_consumo,
        acompanante_habitual: form.acompanante_habitual,
      });
      toast.success("Cliente creado");
      setShowForm(false);
      setForm({ nombre: "", telefono: "", email: "", perfil_usuario: null, preferencia_consumo: null, acompanante_habitual: null });
      setDia(""); setMes("");
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Error al crear cliente");
    }
    setSaving(false);
  };

  const downloadQR = () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const link = document.createElement("a");
      link.download = `QR-${restaurantSlug || "registro"}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent(qrUrl)}`;
  };

  return (
    <div className="max-w-5xl mx-auto px-5 py-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Clientes</h1>
          <p className="text-sm text-gray-500 dark:text-slate-400">Gestiona tus clientes y el código QR de bienvenida</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setShowQR(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-4 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all flex items-center gap-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
            </svg>
            Código QR
          </button>
          <button
            onClick={() => setShowForm(true)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-4 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all flex items-center gap-2"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Nuevo Cliente
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-16 text-gray-500 dark:text-slate-500">Cargando clientes...</div>
      ) : clientes.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-5xl mb-4">👥</div>
          <h3 className="text-lg font-semibold text-gray-600 dark:text-slate-400 mb-2">Sin clientes registrados</h3>
          <p className="text-sm text-gray-500 dark:text-slate-400 mb-6">
            Los clientes se registran escaneando el QR o desde el punto de venta
          </p>
          <button
            onClick={() => setShowQR(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-5 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all"
          >
            Ver código QR
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-slate-700/50">
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-slate-300">Nombre</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-slate-300">Teléfono</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-slate-300">Cumpleaños</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-600 dark:text-slate-300">Registro</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600 dark:text-slate-300">Bono</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-600 dark:text-slate-300">Código</th>
              </tr>
            </thead>
            <tbody>
              {clientes.map((c) => (
                <tr key={c.id} className="border-t border-gray-100 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-slate-100">{c.nombre}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-slate-400">{c.telefono || "—"}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-slate-400 text-xs">{formatFecha(c.fecha_nacimiento)}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-slate-400 text-xs">
                     {c.fecha_registro ? new Date(c.fecha_registro).toLocaleDateString() : "—"}
                   </td>
                  <td className="px-4 py-3 text-center">
                    {c.bono_bienvenida_redimido ? (
                      <span className="text-[10px] font-bold text-gray-600 dark:text-slate-300 bg-gray-100 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                        USADO
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-full">
                        DISPONIBLE
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {c.codigo_bono ? (
                      <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">{c.codigo_bono}</span>
                    ) : (
                       <span className="text-xs text-gray-400 dark:text-slate-500">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Nuevo Cliente */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white m-0">Nuevo Cliente</h2>
              <button onClick={() => setShowForm(false)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors border-none cursor-pointer bg-transparent">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-slate-400 mb-1">Nombre *</label>
              <input type="text" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Nombre completo" className="w-full px-4 py-2.5 border border-gray-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-slate-400 mb-1">Teléfono *</label>
               <input type="text" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} placeholder="Número de celular" className="w-full px-4 py-2.5 border border-gray-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-slate-400 mb-1">Email (opcional)</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@ejemplo.com" className="w-full px-4 py-2.5 border border-gray-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-slate-400 mb-1">Cumpleaños *</label>
              <div className="flex gap-3">
                <select value={dia} onChange={(e) => setDia(e.target.value)} className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all">
                  <option value="">Día</option>
                  {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={String(i + 1).padStart(2, "0")}>{i + 1}</option>)}
                </select>
                <select value={mes} onChange={(e) => setMes(e.target.value)} className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-slate-600 rounded-xl text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all">
                  <option value="">Mes</option>
                  {["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"].map((m, i) => (
                    <option key={i + 1} value={String(i + 1).padStart(2, "0")}>{m}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-slate-400 mb-2">Perfil (opcional)</label>
              <div className="flex flex-wrap gap-2">
                {[
                  { v: "ESTUDIANTE", l: "Estudiante", i: "M12 14l9-5-9-5-9 5 9 5z" },
                  { v: "OFICINISTA", l: "Oficinista", i: "M20 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z" },
                  { v: "INDEPENDIENTE", l: "Independiente", i: "M13 10V3L4 14h7v7l9-11h-7z" },
                  { v: "CORPORATIVO", l: "Corporativo", i: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16" },
                  { v: "OTRO", l: "Otro", i: "M16 7a4 4 0 11-8 0 4 4 0 018 0z" },
                ].map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    onClick={() => setForm({ ...form, perfil_usuario: form.perfil_usuario === o.v ? null : o.v })}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                      form.perfil_usuario === o.v
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400"
                        : "border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-600 dark:text-slate-400 hover:border-indigo-300"
                    }`}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={o.i} /></svg>
                    {o.l}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-slate-400 mb-2">Preferencia (opcional)</label>
              <div className="flex flex-wrap gap-2">
                {[
                  { v: "COMIDA", l: "Comida", e: "🍽️" },
                  { v: "CAFE_POSTRES", l: "Café/Postres", e: "☕" },
                  { v: "LICORES_COCTELERIA", l: "Licores", e: "🍸" },
                  { v: "RUMBAS_EVENTOS", l: "Rumbas", e: "🎉" },
                ].map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    onClick={() => setForm({ ...form, preferencia_consumo: form.preferencia_consumo === o.v ? null : o.v })}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                      form.preferencia_consumo === o.v
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400"
                        : "border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-600 dark:text-slate-400 hover:border-indigo-300"
                    }`}
                  >
                    <span className="text-sm">{o.e}</span>
                    {o.l}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-slate-400 mb-2">Acompañante (opcional)</label>
              <div className="flex flex-wrap gap-2">
                {[
                  { v: "AMIGOS", l: "Amigos", e: "👥" },
                  { v: "PAREJA", l: "Pareja", e: "💑" },
                  { v: "FAMILIA", l: "Familia", e: "👨‍👩‍👧‍👦" },
                  { v: "SOLO", l: "Solo", e: "🧑" },
                ].map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    onClick={() => setForm({ ...form, acompanante_habitual: form.acompanante_habitual === o.v ? null : o.v })}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                      form.acompanante_habitual === o.v
                        ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400"
                        : "border-gray-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-600 dark:text-slate-400 hover:border-indigo-300"
                    }`}
                  >
                    <span className="text-sm">{o.e}</span>
                    {o.l}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button onClick={() => setShowForm(false)} className="flex-1 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 text-gray-700 dark:text-slate-300 font-medium px-4 py-2.5 rounded-xl text-sm border border-gray-200 dark:border-slate-600 cursor-pointer transition-all">Cancelar</button>
              <button onClick={handleCrear} disabled={saving} className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all disabled:opacity-50">{saving ? "Guardando..." : "Crear Cliente"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Código QR */}
      {showQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowQR(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-6 space-y-4 text-center" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white m-0">Código QR de Registro</h2>
              <button onClick={() => setShowQR(false)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors border-none cursor-pointer bg-transparent">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <p className="text-sm text-gray-500 dark:text-slate-400 m-0">
              Los clientes escanean este QR para registrarse y obtener su bono del 15%
            </p>
            <div className="bg-gray-50 dark:bg-slate-700 rounded-xl p-4 flex items-center justify-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(qrUrl)}`}
                alt="QR de registro"
                className="w-64 h-64 rounded-lg"
              />
            </div>
            <p className="text-xs text-gray-400 dark:text-slate-500 m-0 break-all">{qrUrl}</p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  const w = window.open("", "_blank");
                  w.document.write(`<html><head><title>QR Registro</title></head><body style="display:flex;justify-content:center;align-items:center;height:100vh;margin:0"><img src="https://api.qrserver.com/v1/create-qr-code/?size=800x800&data=${encodeURIComponent(qrUrl)}" style="max-width:90vw"/></body></html>`);
                  w.document.close();
                }}
                className="flex-1 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 text-gray-700 dark:text-slate-300 font-medium px-4 py-2.5 rounded-xl text-sm border border-gray-200 dark:border-slate-600 cursor-pointer transition-all"
              >
                Imprimir
              </button>
              <button
                onClick={downloadQR}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all"
              >
                Descargar PNG
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
