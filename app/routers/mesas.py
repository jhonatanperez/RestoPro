import asyncio
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_active_user, RoleChecker
from app.schemas import (
    RegistrarItemRequest,
    RegistrarItemResponse,
    PedidoCuentaResponse,
    LiberarMesaResponse,
    MesaResponse,
    MesaCreate,
)
from app.services import (
    registrar_items,
    obtener_cuenta,
    liberar_mesa,
    create_mesa,
    delete_mesa,
)
from app.models import Mesa
from app.websocket_manager import manager
from app.utils.auditoria import registrar_log

def _broadcast_nuevo_pedido(numero_mesa: int, pedido_id: int, mesa_id: int, total_items: int) -> None:
    try:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        loop.run_until_complete(manager.broadcast_to_role({
            "type": "nuevo_pedido",
            "title": "Nuevo Pedido",
            "message": f"Mesa #{numero_mesa} — Pedido #{pedido_id} ({total_items} items)",
            "data": {
                "pedido_id": pedido_id,
                "mesa_id": mesa_id,
                "mesa": f"Mesa {numero_mesa}",
                "total_items": total_items,
            },
        }, "Cocinero"))
    except Exception:
        pass
    finally:
        loop.close()


router = APIRouter(
    prefix="/api/v1",
    tags=["Mesas, Pedidos y Adiciones"],
)

mesero_admin = RoleChecker(["Propietario", "Administrador", "Mesero"])
admin_only = RoleChecker(["Propietario", "Administrador"])


@router.post(
    "/pedidos/registrar-item",
    response_model=RegistrarItemResponse,
    status_code=201,
    summary="Registrar ítems en una mesa (Apertura o Adición automática)",
    description=(
        "Máquina de estados:\n"
        "- **LIBRE** → Ocupa la mesa, crea pedido ABIERTO e inserta ítems.\n"
        "- **OCUPADA** → Busca el pedido ABIERTO existente y agrega ítems (Adición).\n"
        "- **SUCIA** → HTTP 400: la mesa no ha sido limpiada."
    ),
)
def endpoint_registrar_items(
    data: RegistrarItemRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    payload: dict = Depends(mesero_admin),
):
    total_items = len(data.items)
    result = registrar_items(db, data, auditoria={
        "usuario_id": payload.get("id_usuario"),
        "usuario_nombre": payload.get("nombre"),
        "rol": payload.get("nombre_rol"),
        "modulo": "Mesas",
        "accion": f"Registrar items en Mesa #{data.mesa_id}",
    })
    try:
        mesa = db.get(Mesa, data.mesa_id)
        if mesa:
            background_tasks.add_task(
                _broadcast_nuevo_pedido,
                mesa.numero_mesa, result["pedido_id"], data.mesa_id, total_items,
            )
    except Exception:
        pass
    return result


@router.get(
    "/pedidos/mesa/{mesa_id}/cuenta",
    response_model=PedidoCuentaResponse,
    summary="Obtener la cuenta detallada de una mesa",
    description="Retorna el pedido ABIERTO de la mesa con todos sus detalles y total acumulado.",
)
def endpoint_cuenta_mesa(
    mesa_id: int,
    db: Session = Depends(get_db),
    _payload: dict = Depends(get_current_active_user),
):
    return obtener_cuenta(db, mesa_id)


@router.post(
    "/mesas/{mesa_id}/liberar",
    response_model=LiberarMesaResponse,
    summary="Liberar una mesa (SUCIA → LIBRE)",
    description="Cambia el estado de la mesa de SUCIA a LIBRE después de la limpieza.",
)
def endpoint_liberar_mesa(
    mesa_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(mesero_admin),
):
    result = liberar_mesa(db, mesa_id)
    try:
        registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                      "Mesas", f"Liberar Mesa #{result['numero_mesa']}",
                      f"Estado anterior: {result['estado_anterior']} → LIBRE")
    except Exception:
        pass
    return result


@router.get(
    "/mesas",
    response_model=list[MesaResponse],
    summary="Listar todas las mesas activas del restaurante",
)
def endpoint_listar_mesas(
    db: Session = Depends(get_db),
    _payload: dict = Depends(get_current_active_user),
):
    return db.query(Mesa).filter(Mesa.is_active == True).order_by(Mesa.numero_mesa).all()


@router.get(
    "/mesas/{mesa_id}",
    response_model=MesaResponse,
    summary="Obtener una mesa por ID",
)
def endpoint_mesa_detail(
    mesa_id: int,
    db: Session = Depends(get_db),
    _payload: dict = Depends(get_current_active_user),
):
    mesa = db.get(Mesa, mesa_id)
    if not mesa or not mesa.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mesa no encontrada")
    return mesa


@router.post(
    "/mesas",
    response_model=MesaResponse,
    status_code=201,
    summary="Crear una nueva mesa",
    description="Crea una nueva mesa con el número especificado. Solo administradores.",
)
def endpoint_crear_mesa(
    data: MesaCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    result = create_mesa(db, data.numero_mesa)
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Mesas", f"Crear Mesa #{result.numero_mesa}",
                  f"ID: {result.id}")
    return result


@router.delete(
    "/mesas/{mesa_id}",
    status_code=204,
    summary="Eliminar una mesa (desactivar)",
    description="Desactiva una mesa por su ID. Solo administradores.",
)
def endpoint_eliminar_mesa(
    mesa_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    delete_mesa(db, mesa_id)
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Mesas", f"Eliminar Mesa #{mesa_id}",
                  "Mesa desactivada del sistema")
