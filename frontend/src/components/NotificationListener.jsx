import { useEffect } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

const NOTIFICATION_CONFIG = {
  nuevo_pedido: {
    className: "toast-cocina",
    icon: "📋",
    label: "Nuevo Pedido",
  },
  pedido_listo: {
    className: "toast-mesero",
    icon: "🍽",
    label: "Plato Listo",
  },
  pedido_entregado: {
    className: "toast-caja",
    icon: "✅",
    label: "Entregado",
  },
  factura_generada: {
    className: "toast-caja",
    icon: "🧾",
    label: "Factura",
  },
  mesa_sucia: {
    className: "toast-limpieza",
    icon: "🧹",
    label: "Mesa para Limpiar",
  },
};

export default function NotificationListener() {
  useEffect(() => {
    const handler = (e) => {
      const { type, title, message } = e.detail;
      const config = NOTIFICATION_CONFIG[type] || {
        icon: "🔔",
        label: "Notificación",
      };

      toast(
        <div style={toastStyles.content}>
          <span style={toastStyles.icon}>{config.icon}</span>
          <div>
            <div style={toastStyles.title}>{title || config.label}</div>
            <div style={toastStyles.message}>{message}</div>
          </div>
        </div>,
        {
          position: "top-right",
          autoClose: 5000,
          hideProgressBar: false,
          closeOnClick: true,
          pauseOnHover: true,
          draggable: true,
          className: config.className,
        }
      );
    };

    window.addEventListener("ws-notification", handler);
    return () => window.removeEventListener("ws-notification", handler);
  }, []);

  return (
    <>
      <ToastContainer />
      <style>{toastCss}</style>
    </>
  );
}

const toastStyles = {
  content: {
    display: "flex",
    alignItems: "flex-start",
    gap: 10,
  },
  icon: {
    fontSize: "1.5rem",
    lineHeight: 1,
  },
  title: {
    fontWeight: 700,
    fontSize: "0.9rem",
    color: "#111827",
    marginBottom: 2,
  },
  message: {
    fontSize: "0.82rem",
    color: "#6b7280",
    lineHeight: 1.4,
  },
};

const toastCss = `
  .toast-cocina {
    border-left: 4px solid #f59e0b !important;
  }
  .toast-mesero {
    border-left: 4px solid #4f46e5 !important;
  }
  .toast-caja {
    border-left: 4px solid #10b981 !important;
  }
  .toast-limpieza {
    border-left: 4px solid #f97316 !important;
  }
  .Toastify__toast {
    font-family: "Inter", -apple-system, BlinkMacSystemFont, sans-serif !important;
    border-radius: 10px !important;
    box-shadow: 0 4px 14px rgba(0,0,0,0.08) !important;
  }
  .Toastify__progress-bar {
    height: 3px !important;
  }
`;
