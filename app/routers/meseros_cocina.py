import asyncio
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_active_user, RoleChecker
from app.schemas import PedidoResponse, PedidoUpdateEstado, DetallePedidoUpdateEstado, PedidosPaginatedResponse
from app.models import Pedido
from app.services import list_pedidos_paginated, update_pedido_estado, update_detalle_pedido_estado, delete_detalle_pedido
from app.utils.auditoria import registrar_log
from app.websocket_manager import manager

router = APIRouter(
    prefix="/api/v1/meseros-cocina",
    tags=["Meseros y Cocina"],
)


@router.get(
    "/pedidos",
    response_model=PedidosPaginatedResponse,
    summary="Listar pedidos paginados, activos primero",
)
def listar_pedidos(
    page: int = Query(1, ge=1),
    size: int = Query(12, ge=1, le=50),
    estado: str | None = Query(None),
    estados: list[str] = Query(None),
    db: Session = Depends(get_db),
    _payload: dict = Depends(get_current_active_user),
):
    if estado and not estados:
        estados = [estado]
    return list_pedidos_paginated(db, page=page, size=size, estados=estados)


@router.patch(
    "/pedidos/{pedido_id}/estado",
    response_model=PedidoResponse,
    summary="Actualizar el estado de un pedido",
)
async def actualizar_estado_pedido(
    pedido_id: int,
    data: PedidoUpdateEstado,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    pedido = update_pedido_estado(db, pedido_id, data.estado)

    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Pedidos", f"Cambiar estado Pedido #{pedido_id}",
                  f"{pedido.mesa}: {data.estado}")

    restaurante_id = payload.get("restaurante_id") or pedido.restaurante_id

    asyncio.create_task(manager.broadcast_to_restaurant({
        "type": "pedido_actualizado",
        "pedido_id": pedido_id,
        "mesa": pedido.mesa,
        "estado": data.estado,
        "total": pedido.total_acumulado,
    }, restaurante_id))

    if data.estado == "LISTO_PARA_ENTREGAR":
        asyncio.create_task(manager.broadcast_to_role({
            "type": "pedido_listo",
            "title": "🍽 Plato Listo para Entregar",
            "message": f"Pedido #{pedido_id} — {pedido.mesa} está listo",
            "data": {"pedido_id": pedido_id, "mesa": pedido.mesa},
        }, "Mesero"))
        asyncio.create_task(manager.broadcast_to_role({
            "type": "pedido_listo",
            "title": "🍽 Plato Listo para Entregar",
            "message": f"Pedido #{pedido_id} — {pedido.mesa} está listo",
            "data": {"pedido_id": pedido_id, "mesa": pedido.mesa},
        }, "Administrador"))

    elif data.estado == "ENTREGADO":
        asyncio.create_task(manager.broadcast_to_role({
            "type": "pedido_entregado",
            "title": "✅ Pedido Entregado",
            "message": f"Pedido #{pedido_id} — {pedido.mesa} entregado, pendiente de facturación",
            "data": {"pedido_id": pedido_id, "mesa": pedido.mesa, "total": pedido.total_acumulado},
        }, "Cajero"))

    return pedido


@router.patch(
    "/items/{item_id}/estado",
    summary="Actualizar el estado de un ítem del pedido",
)
async def actualizar_estado_item(
    item_id: int,
    data: DetallePedidoUpdateEstado,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    result = update_detalle_pedido_estado(db, item_id, data.estado_item)
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Pedidos", f"Cambiar estado ítem #{item_id}",
                  f"Producto: {result.producto}, Estado: {data.estado_item}")

    pedido = db.get(Pedido, result.pedido_id)
    restaurante_id = payload.get("restaurante_id") or (pedido.restaurante_id if pedido else None)
    if restaurante_id:
        asyncio.create_task(manager.broadcast_to_restaurant({
            "type": "pedido_actualizado",
            "pedido_id": result.pedido_id,
            "mesa": pedido.mesa if pedido else None,
            "estado": pedido.estado if pedido else None,
            "total": pedido.total_acumulado if pedido else None,
        }, restaurante_id))

    return result


@router.delete(
    "/items/{item_id}",
    status_code=200,
    summary="Eliminar un ítem del pedido",
    description="Elimina un detalle de pedido que aún no haya sido entregado y recalcula el total.",
)
def eliminar_item_pedido(
    item_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(RoleChecker(["Propietario", "Administrador", "Mesero"])),
):
    result = delete_detalle_pedido(db, item_id)
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Pedidos", f"Eliminar ítem #{item_id}",
                  f"Producto: {result['producto']}, Cantidad: {result['cantidad']}")
    return result
