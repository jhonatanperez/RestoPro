from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from math import ceil

from app.deps import get_db, RoleChecker, get_current_active_user
from app.models import AuditoriaLog
from app.schemas import AuditoriaLogCreate, AuditoriaLogResponse, AuditoriaLogPaginatedResponse
from app.tenant import get_tenant
from app.utils.auditoria import registrar_log

router = APIRouter(
    prefix="/api/v1/auditoria",
    tags=["Auditoría y Logs"],
)

admin_only = RoleChecker(["Propietario", "Administrador"])


@router.get(
    "/logs",
    response_model=AuditoriaLogPaginatedResponse,
    summary="Obtener logs de auditoría paginados",
)
def listar_logs(
    page: int = Query(1, ge=1, description="Número de página"),
    size: int = Query(25, ge=1, le=200, description="Registros por página"),
    usuario: str | None = Query(None, description="Filtrar por nombre de usuario"),
    modulo: str | None = Query(None, description="Filtrar por módulo"),
    fecha_desde: str | None = Query(None, description="Fecha inicio (YYYY-MM-DD)"),
    fecha_hasta: str | None = Query(None, description="Fecha fin (YYYY-MM-DD)"),
    _payload: dict = Depends(admin_only),
    db: Session = Depends(get_db),
):
    tenant_id = get_tenant()
    query = db.query(AuditoriaLog)

    if tenant_id:
        query = query.filter(AuditoriaLog.restaurante_id == tenant_id)

    if usuario:
        query = query.filter(AuditoriaLog.usuario_nombre.ilike(f"%{usuario}%"))
    if modulo:
        query = query.filter(AuditoriaLog.modulo == modulo)
    if fecha_desde:
        query = query.filter(AuditoriaLog.fecha_registro >= fecha_desde)
    if fecha_hasta:
        query = query.filter(AuditoriaLog.fecha_registro <= f"{fecha_hasta} 23:59:59")

    total = query.count()
    total_pages = ceil(total / size) if total else 1
    offset = (page - 1) * size

    items = query.order_by(desc(AuditoriaLog.fecha_registro)).offset(offset).limit(size).all()

    return AuditoriaLogPaginatedResponse(
        items=items,
        total=total,
        page=page,
        size=size,
        total_pages=total_pages,
    )


@router.post(
    "/logs",
    response_model=AuditoriaLogResponse,
    status_code=201,
    summary="Registrar un evento de auditoría",
)
def crear_log(
    data: AuditoriaLogCreate,
    payload: dict = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    return registrar_log(
        db=db,
        usuario_id=payload.get("id_usuario"),
        usuario_nombre=data.usuario_nombre,
        rol=data.rol,
        modulo=data.modulo,
        accion=data.accion,
        detalles=data.detalles,
    )
