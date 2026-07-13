import { useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { API_BASE, STORAGE_KEYS } from "../constants";

const RECONNECT_DELAY = 3000;

const WS_BASE = API_BASE.replace(/^http/, "ws");

export function useNotifications({ onNotification } = {}) {
  const { user } = useAuth();
  const wsRef = useRef(null);
  const isClosedRef = useRef(false);
  const reconnectTimerRef = useRef(null);
  const onNotifRef = useRef(onNotification);

  useEffect(() => {
    onNotifRef.current = onNotification;
  }, [onNotification]);

  useEffect(() => {
    if (!user) return;

    isClosedRef.current = false;

    const connect = () => {
      if (isClosedRef.current || !user) return;

      const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      if (!token) return;

      if (wsRef.current?.readyState === WebSocket.OPEN) return;

      const url = `${WS_BASE}/ws/${token}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "modules_updated") {
            window.dispatchEvent(new CustomEvent("refresh-modules"));
          }
          window.dispatchEvent(
            new CustomEvent("ws-notification", { detail: data })
          );
          if (onNotifRef.current) onNotifRef.current(data);
        } catch {
          console.error("[WS] Error al parsear mensaje");
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (!isClosedRef.current) {
          reconnectTimerRef.current = setTimeout(connect, RECONNECT_DELAY);
        }
      };

      ws.onerror = () => ws.close();
    };

    connect();

    return () => {
      isClosedRef.current = true;

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      const ws = wsRef.current;
      if (ws) {
        wsRef.current = null;
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
      }
    };
  }, [user]);
}
