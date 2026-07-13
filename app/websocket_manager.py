import asyncio
import json
from typing import Any
from fastapi import WebSocket

WS_TIMEOUT = 5


class ConnectionManager:
    def __init__(self) -> None:
        self._role_connections: dict[str, set[WebSocket]] = {}
        self._user_connections: dict[int, set[WebSocket]] = {}
        self._restaurant_connections: dict[int, set[WebSocket]] = {}
        self._ws_info: dict[WebSocket, dict[str, Any]] = {}

    async def connect(self, ws: WebSocket, user_id: int, role: str, restaurante_id: int | None = None) -> None:
        await ws.accept()
        self._role_connections.setdefault(role, set()).add(ws)
        self._user_connections.setdefault(user_id, set()).add(ws)
        if restaurante_id is not None:
            self._restaurant_connections.setdefault(restaurante_id, set()).add(ws)
        self._ws_info[ws] = {"user_id": user_id, "role": role, "restaurante_id": restaurante_id}

    def disconnect(self, ws: WebSocket) -> None:
        info = self._ws_info.pop(ws, None)
        if info:
            self._role_connections.get(info["role"], set()).discard(ws)
            self._user_connections.get(info["user_id"], set()).discard(ws)
            rid = info.get("restaurante_id")
            if rid is not None:
                self._restaurant_connections.get(rid, set()).discard(ws)

    async def _safe_send(self, ws: WebSocket, message: dict) -> None:
        try:
            await asyncio.wait_for(ws.send_json(message), timeout=WS_TIMEOUT)
        except Exception:
            self.disconnect(ws)

    async def broadcast_to_role(self, message: dict, role: str) -> None:
        coros = [self._safe_send(ws, message) for ws in list(self._role_connections.get(role, set()))]
        if coros:
            await asyncio.gather(*coros, return_exceptions=True)

    async def send_personal(self, message: dict, user_id: int) -> None:
        coros = [self._safe_send(ws, message) for ws in list(self._user_connections.get(user_id, set()))]
        if coros:
            await asyncio.gather(*coros, return_exceptions=True)

    async def broadcast_to_restaurant(self, message: dict, restaurante_id: int) -> None:
        coros = [self._safe_send(ws, message) for ws in list(self._restaurant_connections.get(restaurante_id, set()))]
        if coros:
            await asyncio.gather(*coros, return_exceptions=True)

    @property
    def active_connections(self) -> int:
        return len(self._ws_info)


manager = ConnectionManager()
