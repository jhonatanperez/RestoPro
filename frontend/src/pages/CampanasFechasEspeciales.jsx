import { useState, useEffect } from "react";
import api from "../api";
import { toast } from "react-toastify";

const CAMPANAS_PREDEFINIDAS = [
  { nombre: "Día de la Madre", emoji: "👩‍👧", color: "from-pink-500 to-rose-500" },
  { nombre: "Día del Padre", emoji: "👨‍👧", color: "from-blue-500 to-indigo-500" },
  { nombre: "Amor y Amistad", emoji: "❤️", color: "from-red-500 to-pink-500" },
  { nombre: "Cumpleaños", emoji: "🎂", color: "from-amber-500 to-orange-500" },
];

const EMPTY_FORM = {
  nombre_campana: "",
  porcentaje_descuento: 10,
  fecha_inicio: "",
  fecha_fin: "",
  mensaje_difusion: "",
  esta_activa: false,
};

export default function CampanasFechasEspeciales() {
  const [campanas, setCampanas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  const cargar = () => {
    setLoading(true);
    api
      .get("/campanas/")
      .then(({ data }) => setCampanas(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    cargar();
  }, []);

  const getExisting = (nombre) =>
    campanas.find((c) => c.nombre_campana === nombre);

  const openFormPredefinida = (predef) => {
    const existente = getExisting(predef.nombre);
    if (existente) {
      setEditingId(existente.id);
      setForm({
        nombre_campana: existente.nombre_campana,
        porcentaje_descuento: existente.porcentaje_descuento,
        fecha_inicio: existente.fecha_inicio,
        fecha_fin: existente.fecha_fin,
        mensaje_difusion: existente.mensaje_difusion || "",
        esta_activa: existente.esta_activa,
      });
    } else {
      setEditingId(null);
      setForm({
        ...EMPTY_FORM,
        nombre_campana: predef.nombre,
        mensaje_difusion: `¡${predef.nombre}! Aprovecha nuestra promoción especial con descuento.`,
      });
    }
    setShowForm(true);
  };

  const openFormPersonalizada = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM });
    setShowForm(true);
  };

  const openFormEditar = (campana) => {
    setEditingId(campana.id);
    setForm({
      nombre_campana: campana.nombre_campana,
      porcentaje_descuento: campana.porcentaje_descuento,
      fecha_inicio: campana.fecha_inicio,
      fecha_fin: campana.fecha_fin,
      mensaje_difusion: campana.mensaje_difusion || "",
      esta_activa: campana.esta_activa,
    });
    setShowForm(true);
  };

  const validate = () => {
    const e = {};
    if (!form.nombre_campana.trim()) e.nombre_campana = "Requerido";
    if (!form.fecha_inicio) e.fecha_inicio = "Requerido";
    if (!form.fecha_fin) e.fecha_fin = "Requerido";
    if (form.fecha_inicio && form.fecha_fin && form.fecha_fin < form.fecha_inicio)
      e.fecha_fin = "La fecha de fin no puede ser menor a la de inicio";
    if (form.porcentaje_descuento < 1 || form.porcentaje_descuento > 90)
      e.porcentaje_descuento = "Entre 1% y 90%";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        nombre_campana: form.nombre_campana.trim(),
        porcentaje_descuento: parseFloat(form.porcentaje_descuento),
        fecha_inicio: form.fecha_inicio,
        fecha_fin: form.fecha_fin,
        mensaje_difusion: form.mensaje_difusion || null,
        esta_activa: form.esta_activa,
      };
      if (editingId) {
        await api.put(`/campanas/${editingId}`, payload);
        toast.success("Campaña actualizada");
      } else {
        await api.post("/campanas/", payload);
        toast.success("Campaña creada");
      }
      setShowForm(false);
      setEditingId(null);
      setForm({ ...EMPTY_FORM });
      setErrors({});
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (campana) => {
    try {
      await api.patch(`/campanas/${campana.id}/toggle`);
      toast.success(
        campana.esta_activa
          ? `"${campana.nombre_campana}" desactivada`
          : `"${campana.nombre_campana}" activada`
      );
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Error al cambiar estado");
    }
  };

  const handleDelete = async (campana) => {
    if (!confirm(`¿Eliminar la campaña "${campana.nombre_campana}"?`)) return;
    try {
      await api.delete(`/campanas/${campana.id}`);
      toast.success("Campaña eliminada");
      cargar();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Error al eliminar");
    }
  };

  const hoy = new Date().toISOString().split("T")[0];

  const isInRange = (c) => hoy >= c.fecha_inicio && hoy <= c.fecha_fin;

  const formatDate = (d) => {
    if (!d) return "";
    const [y, m, day] = d.split("-");
    return `${day}/${m}/${y}`;
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Campañas y Fechas Especiales
            </h1>
            <p className="text-sm text-gray-500">
              Descuentos especiales para fechas destacadas
            </p>
          </div>
          <button
            onClick={openFormPersonalizada}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-5 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all flex items-center gap-2"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Crear Fecha Personalizada
          </button>
        </div>

        {loading ? (
          <div className="text-center py-16 text-gray-500">Cargando campañas...</div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {CAMPANAS_PREDEFINIDAS.map((predef) => {
                const existente = getExisting(predef.nombre);
                const activa = existente?.esta_activa;
                const enRango = existente ? isInRange(existente) : false;

                return (
                  <div
                    key={predef.nombre}
                    onClick={() => openFormPredefinida(predef)}
                    className={`relative bg-gray-900 border rounded-2xl p-5 cursor-pointer transition-all duration-200 hover:border-indigo-500/50 hover:shadow-lg hover:shadow-indigo-500/5 ${
                      activa ? "border-green-500/40" : "border-gray-800"
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div
                        className={`w-12 h-12 rounded-xl bg-gradient-to-br ${predef.color} flex items-center justify-center text-2xl`}
                      >
                        {predef.emoji}
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (existente) handleToggle(existente);
                          else {
                            setForm({
                              ...EMPTY_FORM,
                              nombre_campana: predef.nombre,
                            });
                            setEditingId(null);
                            setShowForm(true);
                          }
                        }}
                        className={`relative w-11 h-6 rounded-full transition-colors duration-200 border-none cursor-pointer ${
                          activa ? "bg-green-500" : "bg-gray-700"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform duration-200 ${
                            activa ? "translate-x-5" : ""
                          }`}
                        />
                      </button>
                    </div>
                    <h3 className="font-semibold text-sm mb-1">{predef.nombre}</h3>
                    {existente ? (
                      <div className="text-xs text-gray-400 space-y-0.5">
                        <p>
                          <span className="text-green-400 font-bold">
                            {existente.porcentaje_descuento}%
                          </span>{" "}
                          descuento
                        </p>
                        <p>
                          {formatDate(existente.fecha_inicio)} –{" "}
                          {formatDate(existente.fecha_fin)}
                        </p>
                        {enRango && activa && (
                          <span className="inline-block mt-1 text-[10px] font-bold text-green-400 bg-green-400/10 px-1.5 py-0.5 rounded">
                            VIGENTE
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500 italic">
                        Sin configurar — clic para crear
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {campanas.filter(
              (c) =>
                !CAMPANAS_PREDEFINIDAS.some((p) => p.nombre === c.nombre_campana)
            ).length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-gray-300 mb-3">
                  Fechas Personalizadas
                </h2>
                <div className="space-y-3">
                  {campanas
                    .filter(
                      (c) =>
                        !CAMPANAS_PREDEFINIDAS.some(
                          (p) => p.nombre === c.nombre_campana
                        )
                    )
                    .map((campana) => (
                      <div
                        key={campana.id}
                        className={`bg-gray-900 border rounded-xl p-4 flex items-center justify-between gap-4 ${
                          campana.esta_activa
                            ? "border-green-500/30"
                            : "border-gray-800"
                        }`}
                      >
                        <div
                          className="flex-1 cursor-pointer"
                          onClick={() => openFormEditar(campana)}
                        >
                          <div className="flex items-center gap-3 mb-1">
                            <h3 className="font-semibold text-sm">
                              {campana.nombre_campana}
                            </h3>
                            {campana.esta_activa && (
                              <span className="text-[10px] font-bold text-green-400 bg-green-400/10 px-1.5 py-0.5 rounded">
                                ACTIVA
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-400">
                            <span className="text-indigo-400 font-bold">
                              {campana.porcentaje_descuento}%
                            </span>{" "}
                            descuento · {formatDate(campana.fecha_inicio)} –{" "}
                            {formatDate(campana.fecha_fin)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => handleToggle(campana)}
                            className={`relative w-11 h-6 rounded-full transition-colors duration-200 border-none cursor-pointer ${
                              campana.esta_activa ? "bg-green-500" : "bg-gray-700"
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform duration-200 ${
                                campana.esta_activa ? "translate-x-5" : ""
                              }`}
                            />
                          </button>
                          <button
                            onClick={() => handleDelete(campana)}
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-400/10 transition-colors border-none cursor-pointer bg-transparent"
                            title="Eliminar"
                          >
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {campanas.length === 0 && (
              <div className="text-center py-16">
                <div className="text-5xl mb-4">📅</div>
                <h3 className="text-lg font-semibold text-gray-400 mb-2">
                  Sin campañas configuradas
                </h3>
                <p className="text-sm text-gray-500 mb-6">
                  Crea una campaña para ofrecer descuentos en fechas especiales
                </p>
                <button
                  onClick={openFormPersonalizada}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-5 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all"
                >
                  Crear primera campaña
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">
                  {editingId ? "Editar Campaña" : "Nueva Campaña"}
                </h2>
                <button
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                    setErrors({});
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors border-none cursor-pointer bg-transparent"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">
                  Nombre de la campaña
                </label>
                <input
                  type="text"
                  value={form.nombre_campana}
                  onChange={(e) =>
                    setForm({ ...form, nombre_campana: e.target.value })
                  }
                  placeholder="Ej: Día de la Madre, Navidad..."
                  className={`w-full bg-gray-800 border rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 transition-colors ${
                    errors.nombre_campana ? "border-red-500" : "border-gray-700"
                  }`}
                />
                {errors.nombre_campana && (
                  <p className="text-xs text-red-400 mt-1">{errors.nombre_campana}</p>
                )}
              </div>

              <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-4">
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Defina el beneficio
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="1"
                    max="90"
                    value={form.porcentaje_descuento}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        porcentaje_descuento: parseFloat(e.target.value) || 10,
                      })
                    }
                    className={`w-20 bg-gray-900 border rounded-xl px-4 py-2.5 text-center text-xl font-bold text-white focus:outline-none focus:border-indigo-500 transition-colors ${
                      errors.porcentaje_descuento
                        ? "border-red-500"
                        : "border-gray-600"
                    }`}
                  />
                  <span className="text-lg font-semibold text-gray-300">
                    % Descuento
                  </span>
                </div>
                {errors.porcentaje_descuento && (
                  <p className="text-xs text-red-400 mt-1">
                    {errors.porcentaje_descuento}
                  </p>
                )}
                <p className="text-xs text-gray-500 mt-2">
                  Los clientes recibirán un {form.porcentaje_descuento}% de descuento en su compra durante esta campaña.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Duración de la campaña
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">
                      Fecha de inicio
                    </label>
                    <input
                      type="date"
                      value={form.fecha_inicio}
                      onChange={(e) =>
                        setForm({ ...form, fecha_inicio: e.target.value })
                      }
                      className={`w-full bg-gray-800 border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors ${
                        errors.fecha_inicio ? "border-red-500" : "border-gray-700"
                      }`}
                    />
                    {errors.fecha_inicio && (
                      <p className="text-xs text-red-400 mt-1">{errors.fecha_inicio}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">
                      Fecha de fin
                    </label>
                    <input
                      type="date"
                      value={form.fecha_fin}
                      min={form.fecha_inicio || undefined}
                      onChange={(e) =>
                        setForm({ ...form, fecha_fin: e.target.value })
                      }
                      className={`w-full bg-gray-800 border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors ${
                        errors.fecha_fin ? "border-red-500" : "border-gray-700"
                      }`}
                    />
                    {errors.fecha_fin && (
                      <p className="text-xs text-red-400 mt-1">{errors.fecha_fin}</p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">
                  Mensaje de Difusión
                </label>
                <textarea
                  rows={4}
                  value={form.mensaje_difusion}
                  onChange={(e) =>
                    setForm({ ...form, mensaje_difusion: e.target.value })
                  }
                  placeholder="Redacte el mensaje promocional que se enviará a los clientes..."
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() =>
                    setForm({ ...form, esta_activa: !form.esta_activa })
                  }
                  className={`relative w-12 h-7 rounded-full transition-colors duration-200 border-none cursor-pointer ${
                    form.esta_activa ? "bg-green-500" : "bg-gray-700"
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 bg-white rounded-full transition-transform duration-200 shadow ${
                      form.esta_activa ? "translate-x-5" : ""
                    }`}
                  />
                </button>
                <span className="text-sm text-gray-300">
                  {form.esta_activa
                    ? "Campaña activa — se aplicará automáticamente"
                    : "Campaña inactiva"}
                </span>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                    setErrors({});
                  }}
                  className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-semibold px-4 py-2.5 rounded-xl text-sm border border-gray-700 cursor-pointer transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-4 py-2.5 rounded-xl text-sm border-none cursor-pointer transition-all disabled:opacity-50"
                >
                  {saving
                    ? "Guardando..."
                    : editingId
                    ? "Actualizar"
                    : "Crear Campaña"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
