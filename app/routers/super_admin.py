from datetime import date
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_active_user
from app.models import Restaurante, Rol, Usuario, RestaurantePlan, Factura
from app.schemas import (
    RestauranteCreate,
    RestauranteUpdate,
    RestauranteResponse,
    RestaurantePlanResponse,
    RestaurantePlanUpdate,
    AdminSuplantarResponse,
    AdminCreateRequest,
    AdminCreateResponse,
    ModulosActivos,
    SuperAdminDashboardResponse,
    TopClienteItem,
    TopUsuariosItem,
    PlanProximoVencer,
)
from app.auth import create_access_token, hash_password
from app.utils import build_modulos_dict, generate_unique_slug
from app.services import create_propietario_for_restaurant

router = APIRouter(
    prefix="/api/v1/admin",
    tags=["Super Administrador"],
)


def super_admin_required(payload: dict = Depends(get_current_active_user)) -> dict:
    if not payload.get("is_super_admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Se requiere permisos de Super Administrador",
        )
    return payload


TARIFAS_MODULOS = {
    "modulo_pedidos": 30_000,
    "modulo_facturacion": 30_000,
    "modulo_inventario": 35_000,
    "modulo_auditoria": 25_000,
    "modulo_fidelizacion_crm": 35_000,
}
VALOR_BASE = 40_000


def _calcular_mensualidad(plan: RestaurantePlan | None) -> int:
    if not plan:
        return VALOR_BASE
    total = VALOR_BASE
    for campo, precio in TARIFAS_MODULOS.items():
        if getattr(plan, campo, False):
            total += precio
    return total


@router.get(
    "/restaurantes",
    response_model=list[RestauranteResponse],
    summary="Listar todos los restaurantes",
)
def listar_restaurantes(
    db: Session = Depends(get_db),
    _payload: dict = Depends(super_admin_required),
):
    restaurantes = db.query(Restaurante).order_by(Restaurante.id).all()
    planes = {p.restaurante_id: p for p in db.query(RestaurantePlan).all()}
    result = []
    for r in restaurantes:
        base = RestauranteResponse.model_validate(r)
        plan = planes.get(r.id)
        base.mensualidad_total = _calcular_mensualidad(plan)
        result.append(base)
    return result


@router.post(
    "/restaurantes",
    response_model=RestauranteResponse,
    status_code=201,
    summary="Crear un nuevo restaurante",
)
def crear_restaurante(
    data: RestauranteCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(super_admin_required),
):
    existente = db.query(Restaurante).filter(Restaurante.nit == data.nit).first()
    if existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ya existe un restaurante con el NIT {data.nit}",
        )

    payload = data.model_dump()
    if not payload.get("slug"):
        payload["slug"] = generate_unique_slug(db, payload["nombre_comercial"])
    restaurante = Restaurante(**payload)
    db.add(restaurante)
    db.flush()

    # Crear usuarios seed activos para cada rol (excepto Propietario,
    # que se crea explícitamente con crear_propietario_restaurante)
    roles = db.query(Rol).filter(Rol.nombre_rol != "Propietario").all()
    password_base = hash_password("123456")
    for rol in roles:
        username_base = f"{rol.nombre_rol.lower()}{restaurante.id}"
        db.add(Usuario(
            restaurante_id=restaurante.id,
            rol_id=rol.id,
            nombre=f"{rol.nombre_rol} {restaurante.nombre_comercial}",
            username=username_base,
            password_hash=password_base,
            activo=True,
        ))

    db.commit()
    db.refresh(restaurante)
    return restaurante


@router.patch(
    "/restaurantes/{restaurante_id}",
    response_model=RestauranteResponse,
    summary="Actualizar configuración de un restaurante",
)
def actualizar_restaurante(
    restaurante_id: int,
    data: RestauranteUpdate,
    db: Session = Depends(get_db),
    _payload: dict = Depends(super_admin_required),
):
    restaurante = db.get(Restaurante, restaurante_id)
    if not restaurante:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurante no encontrado")

    new_slug = data.slug if data.slug is not None else restaurante.slug

    if new_slug and new_slug != getattr(restaurante, "slug", None):
        slug_conflict = db.query(Restaurante).filter(
            Restaurante.slug == new_slug,
            Restaurante.id != restaurante.id,
        ).first()
        if slug_conflict:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"El slug '{new_slug}' ya está en uso por otro restaurante",
            )

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(restaurante, field, value)

    if not restaurante.slug:
        restaurante.slug = generate_unique_slug(db, restaurante.nombre_comercial)

    db.commit()
    db.refresh(restaurante)
    return restaurante


@router.delete(
    "/restaurantes/{restaurante_id}",
    status_code=200,
    summary="Eliminar un restaurante y todos sus datos asociados",
)
def eliminar_restaurante(
    restaurante_id: int,
    db: Session = Depends(get_db),
    _payload: dict = Depends(super_admin_required),
):
    restaurante = db.get(Restaurante, restaurante_id)
    if not restaurante:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurante no encontrado")

    nombre = restaurante.nombre_comercial

    db.query(RestaurantePlan).filter(RestaurantePlan.restaurante_id == restaurante_id).delete()
    db.query(Usuario).filter(Usuario.restaurante_id == restaurante_id).delete()
    db.delete(restaurante)
    db.commit()

    return {"mensaje": f"Restaurante '{nombre}' eliminado correctamente"}


@router.post(
    "/restaurantes/{restaurante_id}/crear-propietario",
    response_model=AdminCreateResponse,
    status_code=201,
    summary="Crear propietario para un restaurante",
)
def crear_propietario_restaurante(
    restaurante_id: int,
    data: AdminCreateRequest,
    db: Session = Depends(get_db),
    payload: dict = Depends(super_admin_required),
):
    result = create_propietario_for_restaurant(
        db,
        restaurante_id=restaurante_id,
        nombre=data.nombre,
        username=data.username,
        email=data.email,
        password=data.password,
    )
    return result


@router.get(
    "/restaurantes/{restaurante_id}/suplantar",
    response_model=AdminSuplantarResponse,
    summary="Suplantar administrador local de un restaurante",
)
def suplantar_admin(
    restaurante_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(super_admin_required),
):
    from app.tenant import set_tenant
    restaurante = db.get(Restaurante, restaurante_id)
    if not restaurante:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurante no encontrado")

    admin_local = (
        db.query(Usuario).filter(
            Usuario.restaurante_id == restaurante_id,
            Usuario.rol.has(Rol.nombre_rol == "Propietario"),
            Usuario.activo == True,
        ).order_by(Usuario.id).first()
        or db.query(Usuario).filter(
            Usuario.restaurante_id == restaurante_id,
            Usuario.rol.has(Rol.nombre_rol == "Administrador"),
            Usuario.activo == True,
        ).order_by(Usuario.id).first()
    )

    if not admin_local:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No hay un propietario o administrador activo en este restaurante",
        )

    rol_suplantado = admin_local.rol.nombre_rol

    modulos = build_modulos_dict(restaurante)
    token_data = {
        "id_usuario": payload["id_usuario"],
        "nombre": f"{payload['nombre']} (suplantando)",
        "nombre_rol": rol_suplantado,
        "is_super_admin": True,
        "restaurante_id": restaurante_id,
        "modulos_activos": modulos,
    }

    access_token = create_access_token(data=token_data)
    set_tenant(restaurante_id)

    return AdminSuplantarResponse(
        access_token=access_token,
        token_type="bearer",
        id_usuario=payload["id_usuario"],
        nombre=token_data["nombre"],
        nombre_rol=rol_suplantado,
        restaurante_id=restaurante_id,
        slug=restaurante.slug,
        modulos_activos=ModulosActivos(**modulos),
        mensaje=f"Suplantando {rol_suplantado} de {restaurante.nombre_comercial}",
    )


LOGO_DIR = Path(__file__).resolve().parent.parent.parent / "static" / "logos"
LOGO_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg"}


@router.post(
    "/restaurantes/{restaurante_id}/upload-logo",
    status_code=200,
    summary="Subir logo del restaurante",
)
async def upload_logo(
    restaurante_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    payload: dict = Depends(super_admin_required),
):
    restaurante = db.get(Restaurante, restaurante_id)
    if not restaurante:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurante no encontrado")

    ext = (Path(file.filename or "").suffix or "").lower() if file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato no soportado. Use PNG o JPG",
        )

    LOGO_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"logo_{restaurante_id}{ext}"
    filepath = LOGO_DIR / filename

    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El archivo está vacío")

    filepath.write_bytes(contents)

    logo_url = f"/static/logos/{filename}"
    restaurante.logo_url = logo_url
    db.commit()
    db.refresh(restaurante)

    return {"logo_url": logo_url, "mensaje": "Logo actualizado correctamente"}


@router.get(
    "/restaurantes/{restaurante_id}/plan",
    response_model=RestaurantePlanResponse,
    summary="Obtener plan de módulos de un restaurante",
)
def obtener_plan(
    restaurante_id: int,
    db: Session = Depends(get_db),
    _payload: dict = Depends(super_admin_required),
):
    plan = db.query(RestaurantePlan).filter(RestaurantePlan.restaurante_id == restaurante_id).first()
    if not plan:
        plan = RestaurantePlan(restaurante_id=restaurante_id)
        db.add(plan)
        db.commit()
        db.refresh(plan)
    return plan


@router.put(
    "/restaurantes/{restaurante_id}/plan",
    response_model=RestaurantePlanResponse,
    summary="Actualizar plan de módulos de un restaurante",
)
def actualizar_plan(
    restaurante_id: int,
    data: RestaurantePlanUpdate,
    db: Session = Depends(get_db),
    _payload: dict = Depends(super_admin_required),
):
    restaurante = db.get(Restaurante, restaurante_id)
    if not restaurante:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurante no encontrado")

    plan = db.query(RestaurantePlan).filter(RestaurantePlan.restaurante_id == restaurante_id).first()
    if not plan:
        plan = RestaurantePlan(restaurante_id=restaurante_id)
        db.add(plan)

    updated_fields = data.model_dump(exclude_unset=True)
    for field, value in updated_fields.items():
        setattr(plan, field, value)

    # Sincronizar módulos del Plan al Restaurante (la app lee de restaurante_config)
    SYNC_MODULES = {"modulo_mesas", "modulo_meseros_cocina", "modulo_domicilios", "modulo_fidelizacion_crm", "modulo_pedidos", "modulo_inventario", "modulo_auditoria", "modulo_facturacion"}
    for field in SYNC_MODULES:
        if field in updated_fields and hasattr(restaurante, field):
            setattr(restaurante, field, getattr(plan, field))

    db.commit()
    db.refresh(plan)

    import asyncio
    from app.websocket_manager import manager
    try:
        loop = asyncio.get_event_loop()
        if loop.is_running():
            loop.create_task(manager.broadcast_to_restaurant(
                {"type": "modules_updated"},
                restaurante_id,
            ))
    except RuntimeError:
        pass

    return plan


@router.get(
    "/dashboard",
    response_model=SuperAdminDashboardResponse,
    summary="Dashboard SaaS con métricas globales de la plataforma",
)
def saas_dashboard(
    db: Session = Depends(get_db),
    _payload: dict = Depends(super_admin_required),
):
    total_restaurantes = db.query(func.count(Restaurante.id)).scalar() or 0
    restaurantes_activos = db.query(func.count(Restaurante.id)).filter(Restaurante.activo == True).scalar() or 0
    total_usuarios_plataforma = db.query(func.count(Usuario.id)).scalar() or 0

    ingresos_totales = db.query(func.coalesce(func.sum(Factura.total), 0)).scalar() or 0.0

    top_ingresos = db.query(
        Restaurante.id,
        Restaurante.nombre_comercial,
        func.coalesce(func.sum(Factura.total), 0).label("total_ingresos"),
        func.count(Factura.id).label("total_facturas"),
    ).join(
        Factura, Factura.restaurante_id == Restaurante.id, isouter=True
    ).group_by(
        Restaurante.id, Restaurante.nombre_comercial,
    ).order_by(
        func.coalesce(func.sum(Factura.total), 0).desc(),
    ).limit(5).all()

    mejores_clientes = [
        TopClienteItem(
            restaurante_id=r.id,
            nombre=r.nombre_comercial,
            total_ingresos=float(r.total_ingresos),
            total_facturas=int(r.total_facturas),
        ) for r in top_ingresos
    ]

    top_usuarios = db.query(
        Restaurante.id,
        Restaurante.nombre_comercial,
        func.count(Usuario.id).label("total_usuarios"),
    ).join(
        Usuario, Usuario.restaurante_id == Restaurante.id,
    ).filter(
        Usuario.is_super_admin == False,
    ).group_by(
        Restaurante.id, Restaurante.nombre_comercial,
    ).order_by(
        func.count(Usuario.id).desc(),
    ).limit(5).all()

    clientes_mas_usuarios = [
        TopUsuariosItem(
            restaurante_id=r.id,
            nombre=r.nombre_comercial,
            total_usuarios=int(r.total_usuarios),
        ) for r in top_usuarios
    ]

    from datetime import timedelta
    hoy = date.today()
    dentro_de_30 = hoy + timedelta(days=30)

    planes_vencidos = db.query(
        RestaurantePlan.restaurante_id,
    ).filter(
        RestaurantePlan.fecha_vencimiento.isnot(None),
        RestaurantePlan.fecha_vencimiento <= hoy,
    ).count()

    planes_prox = db.query(
        RestaurantePlan.restaurante_id,
        Restaurante.nombre_comercial,
        RestaurantePlan.fecha_vencimiento,
    ).join(
        Restaurante, Restaurante.id == RestaurantePlan.restaurante_id,
    ).filter(
        RestaurantePlan.fecha_vencimiento.isnot(None),
        RestaurantePlan.fecha_vencimiento >= hoy,
        RestaurantePlan.fecha_vencimiento <= dentro_de_30,
    ).order_by(
        RestaurantePlan.fecha_vencimiento.asc(),
    ).all()

    planes_proximos_vencer = [
        PlanProximoVencer(
            restaurante_id=r.restaurante_id,
            nombre=r.nombre_comercial,
            fecha_vencimiento=r.fecha_vencimiento,
            dias_restantes=(r.fecha_vencimiento - hoy).days,
        ) for r in planes_prox
    ]

    return SuperAdminDashboardResponse(
        total_restaurantes=total_restaurantes,
        restaurantes_activos=restaurantes_activos,
        total_usuarios_plataforma=total_usuarios_plataforma,
        ingresos_totales=ingresos_totales,
        mejores_clientes=mejores_clientes,
        clientes_mas_usuarios=clientes_mas_usuarios,
        planes_proximos_vencer=planes_proximos_vencer,
        restaurantes_sin_plan=planes_vencidos,
    )
