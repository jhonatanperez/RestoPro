from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_active_user
from app.models import AlertaSistema, Restaurante, SolicitudActivacion, RestaurantePlan
from app.schemas import AlertaSistemaResponse, SolicitudActivacionRequest, SolicitudActivacionResponse
from app.tenant import get_tenant

router = APIRouter(
    prefix="/api/v1/alertas",
    tags=["Alertas — Solicitudes de Activación"],
)


@router.post(
    "/activacion",
    response_model=SolicitudActivacionResponse,
    status_code=201,
    summary="Solicitar activación de un módulo (solo Propietario/Admin)",
)
def solicitar_activacion(
    data: SolicitudActivacionRequest,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    if payload.get("is_super_admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Los super administradores no pueden solicitar activaciones",
        )

    rol = payload.get("nombre_rol", "")
    if rol not in ("Propietario", "Administrador"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo el Propietario o Administrador puede solicitar activaciones",
        )

    restaurante_id = payload.get("restaurante_id") or get_tenant()
    if not restaurante_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tenant no identificado",
        )

    plan = db.get(RestaurantePlan, restaurante_id)
    if plan and getattr(plan, data.modulo, False):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este módulo ya está activo en el plan del restaurante",
        )

    solicitud = SolicitudActivacion(
        restaurante_id=restaurante_id,
        modulo_solicitado=data.modulo,
        estado="pendiente",
        mensaje=data.mensaje,
        creado_por=payload["id_usuario"],
    )
    db.add(solicitud)
    db.commit()
    db.refresh(solicitud)
    return solicitud


@router.get(
    "/activacion",
    response_model=list[SolicitudActivacionResponse],
    summary="Listar solicitudes de activación del restaurante",
)
def listar_solicitudes(
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    query = db.query(
        SolicitudActivacion,
        Restaurante.nombre_comercial,
    ).join(
        Restaurante, Restaurante.id == SolicitudActivacion.restaurante_id,
    )

    if not payload.get("is_super_admin"):
        restaurante_id = payload.get("restaurante_id") or get_tenant()
        if not restaurante_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tenant no identificado")
        query = query.filter(SolicitudActivacion.restaurante_id == restaurante_id)

    rows = query.order_by(SolicitudActivacion.fecha_creacion.desc()).all()

    result = []
    for solicitud, nombre_comercial in rows:
        obj = SolicitudActivacionResponse.model_validate(solicitud)
        obj.restaurante_nombre = nombre_comercial
        result.append(obj)
    return result


@router.put(
    "/activacion/{solicitud_id}/aprobar",
    response_model=SolicitudActivacionResponse,
    summary="Aprobar solicitud de activación de módulo (Super Admin)",
)
def aprobar_solicitud(
    solicitud_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    if not payload.get("is_super_admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Se requiere permisos de Super Administrador")

    solicitud = db.get(SolicitudActivacion, solicitud_id)
    if not solicitud:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Solicitud no encontrada")
    if solicitud.estado != "pendiente":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"La solicitud ya fue {solicitud.estado}")

    plan = db.query(RestaurantePlan).filter(RestaurantePlan.restaurante_id == solicitud.restaurante_id).first()
    if not plan:
        plan = RestaurantePlan(restaurante_id=solicitud.restaurante_id)
        db.add(plan)

    setattr(plan, solicitud.modulo_solicitado, True)

    restaurante = db.get(Restaurante, solicitud.restaurante_id)
    SYNC_MODULES = {"modulo_mesas", "modulo_meseros_cocina", "modulo_domicilios", "modulo_fidelizacion_crm", "modulo_pedidos", "modulo_inventario", "modulo_auditoria", "modulo_facturacion"}
    if solicitud.modulo_solicitado in SYNC_MODULES and restaurante and hasattr(restaurante, solicitud.modulo_solicitado):
        setattr(restaurante, solicitud.modulo_solicitado, True)

    solicitud.estado = "aprobada"
    solicitud.fecha_atencion = datetime.now(timezone.utc)
    db.commit()
    db.refresh(solicitud)

    try:
        import asyncio
        from app.websocket_manager import manager
        loop = asyncio.get_event_loop()
        if loop.is_running():
            loop.create_task(manager.broadcast_to_restaurant(
                {"type": "modules_updated"},
                solicitud.restaurante_id,
            ))
    except RuntimeError:
        pass

    obj = SolicitudActivacionResponse.model_validate(solicitud)
    if restaurante:
        obj.restaurante_nombre = restaurante.nombre_comercial
    return obj


@router.put(
    "/activacion/{solicitud_id}/rechazar",
    response_model=SolicitudActivacionResponse,
    summary="Rechazar/archivar solicitud de activación de módulo (Super Admin)",
)
def rechazar_solicitud(
    solicitud_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    if not payload.get("is_super_admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Se requiere permisos de Super Administrador")

    solicitud = db.get(SolicitudActivacion, solicitud_id)
    if not solicitud:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Solicitud no encontrada")
    if solicitud.estado != "pendiente":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"La solicitud ya fue {solicitud.estado}")

    solicitud.estado = "rechazada"
    solicitud.fecha_atencion = datetime.now(timezone.utc)
    db.commit()
    db.refresh(solicitud)

    restaurante = db.get(Restaurante, solicitud.restaurante_id)
    obj = SolicitudActivacionResponse.model_validate(solicitud)
    if restaurante:
        obj.restaurante_nombre = restaurante.nombre_comercial
    return obj


superadmin_router = APIRouter(
    prefix="/api/v1/superadmin",
    tags=["SuperAdmin — Alertas del Sistema"],
)


@superadmin_router.get(
    "/alertas",
    response_model=list[AlertaSistemaResponse],
    summary="Obtener últimas alertas del sistema (solo Super Admin)",
)
def listar_alertas(
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    if not payload.get("is_super_admin"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Se requiere permisos de Super Administrador")

    rows = (
        db.query(AlertaSistema, Restaurante.nombre_comercial)
        .outerjoin(Restaurante, Restaurante.id == AlertaSistema.restaurante_id)
        .order_by(AlertaSistema.fecha_creacion.desc())
        .limit(50)
        .all()
    )

    result = []
    for alerta, nombre in rows:
        obj = AlertaSistemaResponse.model_validate(alerta)
        obj.restaurante_nombre = nombre or ""
        result.append(obj)
    return result
