import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.auth import decode_access_token
from app.websocket_manager import manager

logger = logging.getLogger(__name__)

router = APIRouter()


@router.websocket("/ws/{token}")
async def websocket_endpoint(websocket: WebSocket, token: str):
    try:
        payload = decode_access_token(token)
        if payload is None:
            logger.warning("[WS] Token inválido o expirado")
            await websocket.close(code=1008)
            return

        user_id = payload.get("id_usuario")
        role = payload.get("nombre_rol")
        restaurante_id = payload.get("restaurante_id")

        if not user_id or not role:
            logger.warning("[WS] Payload sin user_id o role")
            await websocket.close(code=1008)
            return

        await manager.connect(websocket, user_id, role, restaurante_id)
        logger.info("[WS] Conectado user=%s role=%s", user_id, role)

        try:
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
            logger.info("[WS] Desconectado user=%s", user_id)
            manager.disconnect(websocket)
        except Exception:
            logger.exception("[WS] Error en loop de user=%s", user_id)
            manager.disconnect(websocket)
    except Exception:
        logger.exception("[WS] Error al establecer conexión")
        try:
            await websocket.close(code=1011)
        except Exception:
            pass
