from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_active_user
from app.models import GastoProveedor, Usuario
from app.schemas import GastoProveedorCreate, GastoProveedorResponse
from app.tenant import get_tenant
from app.utils.auditoria import registrar_log

router = APIRouter(
    prefix="/api/v1/gastos",
    tags=["Gastos — Compras y Proveedores"],
)


@router.get("/", response_model=list[GastoProveedorResponse])
def listar_gastos(
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    restaurante_id = payload.get("restaurante_id") or get_tenant()
    if not restaurante_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tenant no identificado")

    gastos = (
        db.query(GastoProveedor)
        .filter(GastoProveedor.restaurante_id == restaurante_id)
        .order_by(GastoProveedor.fecha_gasto.desc())
        .all()
    )
    return gastos


@router.post("/", response_model=GastoProveedorResponse, status_code=201)
def crear_gasto(
    data: GastoProveedorCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    restaurante_id = payload.get("restaurante_id") or get_tenant()
    if not restaurante_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tenant no identificado")

    gasto = GastoProveedor(
        restaurante_id=restaurante_id,
        proveedor_nombre=data.proveedor_nombre,
        descripcion=data.descripcion,
        monto=data.monto,
        fecha_gasto=data.fecha_gasto or datetime.now(timezone.utc),
    )
    db.add(gasto)
    db.flush()

    usuario = db.get(Usuario, payload["id_usuario"])
    registrar_log(
        db=db,
        usuario_id=payload["id_usuario"],
        usuario_nombre=usuario.nombre if usuario else "Desconocido",
        rol=payload.get("nombre_rol", ""),
        modulo="Gastos",
        accion=f"Registrar gasto a '{data.proveedor_nombre}'",
        detalles=f"Monto: ${data.monto:,.0f}. Descripción: {data.descripcion or 'Sin descripción'}",
    )

    db.commit()
    db.refresh(gasto)
    return gasto


@router.delete("/{gasto_id}", status_code=204)
def eliminar_gasto(
    gasto_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(get_current_active_user),
):
    restaurante_id = payload.get("restaurante_id") or get_tenant()
    gasto = db.get(GastoProveedor, gasto_id)
    if not gasto or gasto.restaurante_id != restaurante_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gasto no encontrado")

    usuario = db.get(Usuario, payload["id_usuario"])
    registrar_log(
        db=db,
        usuario_id=payload["id_usuario"],
        usuario_nombre=usuario.nombre if usuario else "Desconocido",
        rol=payload.get("nombre_rol", ""),
        modulo="Gastos",
        accion=f"Eliminar gasto a '{gasto.proveedor_nombre}'",
        detalles=f"Monto: ${gasto.monto:,.0f}. Descripción: {gasto.descripcion or 'Sin descripción'}",
    )

    db.delete(gasto)
    db.commit()
