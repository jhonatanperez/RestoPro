export const STORAGE_KEYS = {
  ACCESS_TOKEN: "access_token",
  USER: "user",
};

const PROTOCOL = window.location.protocol;
const HOSTNAME = window.location.hostname;
const IS_LOCAL = HOSTNAME === "localhost" || HOSTNAME === "127.0.0.1";
const API_PORT = 8000;
export const API_BASE = IS_LOCAL
  ? `${PROTOCOL}//localhost:${API_PORT}`
  : `${PROTOCOL}//${HOSTNAME}:${API_PORT}`;

export const ESTADOS_PEDIDO = {
  PENDIENTE: "PENDIENTE",
  EN_PREPARACION: "EN_PREPARACION",
  LISTO_PARA_ENTREGAR: "LISTO_PARA_ENTREGAR",
  ENTREGADO: "ENTREGADO",
};

export const SIGUIENTE_ESTADO = {
  PENDIENTE: "EN_PREPARACION",
  EN_PREPARACION: "LISTO_PARA_ENTREGAR",
  LISTO_PARA_ENTREGAR: "ENTREGADO",
};

export const ESTADO_COLOR = {
  LIBRE: { bg: "#d1fae5", text: "#065f46", border: "#34d399" },
  OCUPADA: { bg: "#fef3c7", text: "#92400e", border: "#fbbf24" },
  SUCIA: { bg: "#fee2e2", text: "#991b1b", border: "#f87171" },
};

export const BADGE_CLASES = {
  PENDIENTE: "bg-amber-100 text-amber-800",
  EN_PREPARACION: "bg-blue-100 text-blue-800",
  LISTO_PARA_ENTREGAR: "bg-green-100 text-green-800",
  ENTREGADO: "bg-gray-100 text-gray-600",
};

export const ACCION_LABEL = {
  PENDIENTE: "Iniciar preparación",
  EN_PREPARACION: "Marcar listo",
  LISTO_PARA_ENTREGAR: "Entregar",
  ENTREGADO: null,
};

export const ESTADO_COLOR_HEX = {
  PENDIENTE: "#f39c12",
  EN_PREPARACION: "#3498db",
  LISTO_PARA_ENTREGAR: "#2ecc71",
  ENTREGADO: "#95a5a6",
};

export const PRIORIDAD = { PENDIENTE: 0, EN_PREPARACION: 1, LISTO_PARA_ENTREGAR: 2 };

export const ESTADOS_ACTIVOS = new Set(["PENDIENTE", "EN_PREPARACION", "LISTO_PARA_ENTREGAR"]);
export const ESTADOS_COMPLETADOS = new Set(["ENTREGADO", "PAGADO"]);
