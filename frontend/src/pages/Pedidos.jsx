import { useState, useEffect, useCallback } from "react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import {
  SIGUIENTE_ESTADO,
  ACCION_LABEL,
  ESTADO_COLOR_HEX,
  BADGE_CLASES,
  ESTADOS_ACTIVOS,
  ESTADOS_COMPLETADOS,
} from "../constants";

const PAGE_SIZE = 36;
const TABS = [
  { key: "activos", label: "En Proceso", estados: ESTADOS_ACTIVOS },
  { key: "historial", label: "Historial", estados: ESTADOS_COMPLETADOS },
];

function useNow(interval = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(id);
  }, [interval]);
  return now;
}

function TimerBadge({ createdAt, now }) {
  const diff = now - new Date(createdAt).getTime();
  const min = Math.floor(diff / 60000);

  let text;
  if (min < 1) text = "recién";
  else if (min < 60) text = `hace ${min} min`;
  else {
    const h = Math.floor(min / 60);
    const m = min % 60;
    text = m > 0 ? `hace ${h}h ${m}m` : `hace ${h}h`;
  }

  let cls = "text-xs font-bold px-2 py-0.5 rounded-full ";
  if (min < 10) cls += "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400";
  else if (min < 20) cls += "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400";
  else cls += "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 animate-pulse";

  return <span className={cls}>{text}</span>;
}

function PedidoCard({ pedido, puedeAvanzar, onAvanzar, onItemToggle, now }) {
  const pendiente = pedido.estado === "PENDIENTE";
  const [expandido, setExpandido] = useState(false);
  const maxVisibles = 4;
  const tieneMas = pedido.detalles.length > maxVisibles;
  const detallesVisibles = expandido ? pedido.detalles : pedido.detalles.slice(0, maxVisibles);

  const handleItemCheck = async (item, checked) => {
    const nuevoEstado = checked ? "ENTREGADO" : "EN_COCINA";
    try {
      await api.patch(`/meseros-cocina/items/${item.id}/estado`, { estado_item: nuevoEstado });
      onItemToggle(pedido.id, item.id, nuevoEstado);
    } catch {}
  };

  return (
    <div
      className={`bg-white dark:bg-[#151B2C] rounded-xl border border-gray-200 dark:border-slate-700 p-5 shadow-sm ${
        pendiente
          ? "border-l-4 border-l-amber-500"
          : "border-gray-200 dark:border-slate-700 border-l-4"
      }`}
      style={{ borderLeftColor: !pendiente ? ESTADO_COLOR_HEX[pedido.estado] : undefined }}
    >
      <div className="flex items-center justify-between mb-2">
        <strong className="text-lg font-bold text-gray-900 dark:text-slate-100">{pedido.mesa}</strong>
        <span className={`text-xs font-bold px-3 py-1 rounded-full ${BADGE_CLASES[pedido.estado] || ""}`}>
          {pedido.estado.replace(/_/g, " ")}
        </span>
      </div>
      <div className="flex items-center gap-2 mb-2">
        <p className="text-xs text-gray-400">{new Date(pedido.created_at).toLocaleString()}</p>
        <TimerBadge createdAt={pedido.created_at} now={now} />
      </div>
      <div className="space-y-1.5 mb-3">
        {detallesVisibles.map((d) => {
          const checked = d.estado_item === "ENTREGADO";
          return (
            <div
              key={d.id}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 transition-colors ${
                checked ? "bg-green-50 dark:bg-green-900/20" : "bg-gray-50 dark:bg-slate-800/50"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => handleItemCheck(d, e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0 bg-white dark:bg-slate-700"
              />
              <span className={`text-lg font-bold min-w-[24px] text-center ${checked ? "text-green-500 dark:text-green-400" : "text-indigo-600 dark:text-indigo-400"}`}>
                {d.cantidad}
              </span>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium m-0 ${checked ? "line-through text-gray-400 dark:text-slate-500" : "text-gray-800 dark:text-slate-200"}`}>
                  {d.producto}
                </p>
                {d.notas && (
                  <p className="text-xs text-red-500 m-0 mt-0.5 leading-tight">📝 {d.notas}</p>
                )}
              </div>
            </div>
          );
        })}
        {tieneMas && (
          <button
            onClick={(e) => { e.stopPropagation(); setExpandido(!expandido); }}
            className="w-full text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 rounded-lg py-2 transition-colors cursor-pointer border-none"
          >
            {expandido
              ? "Mostrar menos"
              : `Ver ${pedido.detalles.length - maxVisibles} producto${pedido.detalles.length - maxVisibles !== 1 ? "s" : ""} más`}
          </button>
        )}
      </div>
      {puedeAvanzar(pedido.estado) && (
        <button
          onClick={() => onAvanzar(pedido.id, pedido.estado)}
          className={`w-full font-bold rounded-xl transition-all duration-200 cursor-pointer border-2 ${
            pendiente
              ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-500 active:scale-[0.98] shadow-lg text-lg py-5"
              : "bg-blue-500 hover:bg-blue-600 text-white border-blue-500 active:scale-[0.98] text-base py-4"
          }`}
        >
          {ACCION_LABEL[pedido.estado]}
        </button>
      )}
    </div>
  );
}

function Paginacion({ page, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-4 pt-4">
      <button
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        className="px-5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 text-sm font-bold text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all shadow-sm"
      >
        ← Anterior
      </button>
      <span className="text-sm font-medium text-gray-400 dark:text-slate-500">
        Página {page} de {totalPages}
      </span>
      <button
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        className="px-5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 text-sm font-bold text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all shadow-sm"
      >
        Siguiente →
      </button>
    </div>
  );
}

export default function Pedidos() {
  const { user } = useAuth();
  const [tab, setTab] = useState("activos");
  const [data, setData] = useState({ items: [], total: 0, page: 1, total_pages: 1 });
  const [page, setPage] = useState(1);
  const now = useNow(30000);

  const esMesero = user?.nombre_rol === "Mesero" || user?.nombre_rol === "Administrador";
  const esCocina = user?.nombre_rol === "Cocinero" || user?.nombre_rol === "Administrador";

  const puedeAvanzar = (estado) => {
    if (estado === "ENTREGADO") return false;
    if (estado === "PENDIENTE" || estado === "EN_PREPARACION") return esCocina;
    if (estado === "LISTO_PARA_ENTREGAR") return esMesero;
    return false;
  };

  const cargarPedidos = useCallback(async () => {
      try {
        const rolesActivos = { Cocinero: new Set(["PENDIENTE", "EN_PREPARACION"]), Mesero: ESTADOS_ACTIVOS, Administrador: ESTADOS_ACTIVOS };
        const params = { page, size: PAGE_SIZE };
        if (tab === "activos") {
          params.estados = [...(rolesActivos[user?.nombre_rol] || ESTADOS_ACTIVOS)];
        }
        if (tab === "historial") {
          params.estados = [...ESTADOS_COMPLETADOS];
        }
        const { data: result } = await api.get("/meseros-cocina/pedidos", { params });
        setData(result);
      } catch {
        setData({ items: [], total: 0, page: 1, total_pages: 1 });
      }
    }, [page, tab, user]);

  useEffect(() => { cargarPedidos(); }, [cargarPedidos]);

  useEffect(() => {
    const handler = () => cargarPedidos();
    window.addEventListener("ws-notification", handler);
    return () => window.removeEventListener("ws-notification", handler);
  }, [cargarPedidos]);

  useEffect(() => { setPage(1); }, [tab]);

  const handleCambiarEstado = async (id, estadoActual) => {
    const nuevo = SIGUIENTE_ESTADO[estadoActual];
    if (!nuevo) return;
    await api.patch(`/meseros-cocina/pedidos/${id}/estado`, { estado: nuevo });
    cargarPedidos();
  };

  const handleItemToggle = (pedidoId, itemId, nuevoEstado) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((p) =>
        p.id === pedidoId
          ? { ...p, detalles: p.detalles.map((d) => d.id === itemId ? { ...d, estado_item: nuevoEstado } : d) }
          : p
      ),
    }));
  };

  const items = data.items;

  return (
    <div className="max-w-6xl mx-auto px-5 py-6 space-y-4">
      <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">Cocina</h2>

      <div className="flex gap-1 bg-gray-100 dark:bg-slate-800 rounded-xl p-1 w-fit">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all cursor-pointer border-none ${
              tab === t.key ? "bg-white dark:bg-slate-700 text-gray-800 dark:text-slate-100 shadow-sm" : "text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-300"
            }`}
          >
            {t.label}
            {tab === t.key && (
              <span className="ml-2 text-xs font-medium text-gray-400 dark:text-slate-500">
                ({data.total})
              </span>
            )}
          </button>
        ))}
      </div>

      {esCocina && tab === "activos" && items.some((p) => p.estado === "PENDIENTE") && (
        <div className="flex justify-end">
          <button
            onClick={async () => {
              const pendientes = items.filter((p) => p.estado === "PENDIENTE");
              for (const p of pendientes) {
                await api.patch(`/meseros-cocina/pedidos/${p.id}/estado`, { estado: "EN_PREPARACION" }).catch(() => {});
              }
              cargarPedidos();
            }}
            className="bg-amber-500 hover:bg-amber-600 text-white font-bold px-6 py-3 rounded-xl text-sm border-none cursor-pointer transition-all active:scale-[0.98] shadow-lg"
          >
            Iniciar todas ({items.filter((p) => p.estado === "PENDIENTE").length})
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-center py-16 text-gray-400 dark:text-slate-500">
          {tab === "activos" ? "No hay pedidos activos" : "No hay historial de pedidos"}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {items.map((p) => (
              <PedidoCard
                key={p.id}
                pedido={p}
                puedeAvanzar={puedeAvanzar}
                onAvanzar={handleCambiarEstado}
                onItemToggle={handleItemToggle}
                now={now}
              />
            ))}
          </div>
          <Paginacion
            page={data.page}
            totalPages={data.total_pages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
