from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.deps import get_db, verificar_modulo_activo
from app.schemas import (
    CampanaCreate, CampanaUpdate, CampanaResponse,
    ClienteCreate, ClienteResponse,
    ClienteBuscarRequest, ClienteBuscarResponse, ClienteRegistroPOS,
)
from app.models import CampanasFechasEspeciales, Cliente
from app.tenant import get_tenant
from app.utils.auditoria import registrar_log

router = APIRouter(
    prefix="/api/v1/campanas",
    tags=["Campañas y Fechas Especiales"],
)

admin_only = verificar_modulo_activo("modulo_fidelizacion_crm")


def _get_tenant_id(payload: dict) -> int:
    tenant_id = payload.get("restaurante_id") or get_tenant()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant no identificado")
    return tenant_id


# ──────────────────────────────────────────
# CRUD Campañas
# ──────────────────────────────────────────

@router.get("/", response_model=list[CampanaResponse], summary="Listar campañas del restaurante")
def listar_campanas(
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)
    return db.query(CampanasFechasEspeciales).filter(
        CampanasFechasEspeciales.restaurante_id == tenant_id
    ).order_by(CampanasFechasEspeciales.fecha_inicio.desc()).all()


@router.post("/", response_model=CampanaResponse, status_code=201, summary="Crear nueva campaña")
def crear_campana(
    data: CampanaCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)

    if data.fecha_fin < data.fecha_inicio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La fecha de fin no puede ser menor a la fecha de inicio",
        )

    campana = CampanasFechasEspeciales(
        restaurante_id=tenant_id,
        nombre_campana=data.nombre_campana,
        esta_activa=data.esta_activa,
        porcentaje_descuento=data.porcentaje_descuento,
        fecha_inicio=data.fecha_inicio,
        fecha_fin=data.fecha_fin,
        mensaje_difusion=data.mensaje_difusion,
    )
    db.add(campana)
    db.commit()
    db.refresh(campana)

    registrar_log(
        db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
        "Campañas", f"Crear campaña: {data.nombre_campana}",
        f"Descuento: {data.porcentaje_descuento}%, Fechas: {data.fecha_inicio} al {data.fecha_fin}",
    )

    return campana


@router.get("/{campana_id}", response_model=CampanaResponse, summary="Obtener detalle de campaña")
def obtener_campana(
    campana_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)
    campana = db.query(CampanasFechasEspeciales).filter(
        CampanasFechasEspeciales.id == campana_id,
        CampanasFechasEspeciales.restaurante_id == tenant_id,
    ).first()
    if not campana:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaña no encontrada")
    return campana


@router.put("/{campana_id}", response_model=CampanaResponse, summary="Actualizar campaña")
def actualizar_campana(
    campana_id: int,
    data: CampanaUpdate,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)
    campana = db.query(CampanasFechasEspeciales).filter(
        CampanasFechasEspeciales.id == campana_id,
        CampanasFechasEspeciales.restaurante_id == tenant_id,
    ).first()
    if not campana:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaña no encontrada")

    if data.nombre_campana is not None:
        campana.nombre_campana = data.nombre_campana
    if data.porcentaje_descuento is not None:
        campana.porcentaje_descuento = data.porcentaje_descuento
    if data.fecha_inicio is not None:
        campana.fecha_inicio = data.fecha_inicio
    if data.fecha_fin is not None:
        campana.fecha_fin = data.fecha_fin
    if data.mensaje_difusion is not None:
        campana.mensaje_difusion = data.mensaje_difusion
    if data.esta_activa is not None:
        campana.esta_activa = data.esta_activa

    if campana.fecha_fin < campana.fecha_inicio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La fecha de fin no puede ser menor a la fecha de inicio",
        )

    db.commit()
    db.refresh(campana)

    registrar_log(
        db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
        "Campañas", f"Actualizar campaña: {campana.nombre_campana}",
        f"Activa: {campana.esta_activa}, Descuento: {campana.porcentaje_descuento}%",
    )

    return campana


@router.patch("/{campana_id}/toggle", response_model=CampanaResponse, summary="Activar/desactivar campaña")
def toggle_campana(
    campana_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)
    campana = db.query(CampanasFechasEspeciales).filter(
        CampanasFechasEspeciales.id == campana_id,
        CampanasFechasEspeciales.restaurante_id == tenant_id,
    ).first()
    if not campana:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaña no encontrada")

    campana.esta_activa = not campana.esta_activa
    db.commit()
    db.refresh(campana)

    estado = "activada" if campana.esta_activa else "desactivada"
    registrar_log(
        db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
        "Campañas", f"Campaña {estado}: {campana.nombre_campana}",
        f"Descuento: {campana.porcentaje_descuento}%",
    )

    return campana


@router.delete("/{campana_id}", status_code=204, summary="Eliminar campaña")
def eliminar_campana(
    campana_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)
    campana = db.query(CampanasFechasEspeciales).filter(
        CampanasFechasEspeciales.id == campana_id,
        CampanasFechasEspeciales.restaurante_id == tenant_id,
    ).first()
    if not campana:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaña no encontrada")

    nombre = campana.nombre_campana
    db.delete(campana)
    db.commit()

    registrar_log(
        db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
        "Campañas", f"Eliminar campaña: {nombre}",
    )


# ──────────────────────────────────────────
# Utilidad: obtener campaña activa para hoy
# ──────────────────────────────────────────

@router.get("/activa/hoy", response_model=CampanaResponse | None, summary="Obtener campaña activa para la fecha actual")
def campana_activa_hoy(
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)
    hoy = date.today()
    return db.query(CampanasFechasEspeciales).filter(
        CampanasFechasEspeciales.restaurante_id == tenant_id,
        CampanasFechasEspeciales.esta_activa == True,
        CampanasFechasEspeciales.fecha_inicio <= hoy,
        CampanasFechasEspeciales.fecha_fin >= hoy,
    ).first()


# ──────────────────────────────────────────
# CRUD Clientes (mínimo para fidelización)
# ──────────────────────────────────────────

@router.get("/clientes/", response_model=list[ClienteResponse], summary="Listar clientes")
def listar_clientes(
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)
    return db.query(Cliente).filter(
        Cliente.restaurante_id == tenant_id,
        Cliente.activo == True,
    ).order_by(Cliente.nombre).all()


@router.post("/clientes/", response_model=ClienteResponse, status_code=201, summary="Crear cliente")
def crear_cliente(
    data: ClienteCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)

    if data.telefono:
        existing = db.query(Cliente).filter(
            Cliente.restaurante_id == tenant_id,
            Cliente.telefono == data.telefono,
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ya existe un cliente con ese teléfono en este restaurante",
            )

    cliente = Cliente(
        restaurante_id=tenant_id,
        nombre=data.nombre,
        telefono=data.telefono,
        email=data.email,
        fecha_nacimiento=data.fecha_nacimiento,
        perfil_usuario=data.perfil_usuario,
        preferencia_consumo=data.preferencia_consumo,
        acompanante_habitual=data.acompanante_habitual,
    )
    db.add(cliente)
    db.commit()
    db.refresh(cliente)
    return cliente


@router.get("/clientes/{cliente_id}", response_model=ClienteResponse, summary="Obtener detalle de cliente")
def obtener_cliente(
    cliente_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)
    cliente = db.query(Cliente).filter(
        Cliente.id == cliente_id,
        Cliente.restaurante_id == tenant_id,
    ).first()
    if not cliente:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cliente no encontrado")
    return cliente


# ──────────────────────────────────────────
# POS: Buscar cliente por cédula o código
# ──────────────────────────────────────────

@router.post("/clientes/buscar", response_model=ClienteBuscarResponse, summary="Buscar cliente por cédula o código QR")
def buscar_cliente(
    data: ClienteBuscarRequest,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)
    busqueda = data.busqueda.strip()

    cliente = None
    if len(busqueda) == 4 and busqueda.isdigit():
        cliente = db.query(Cliente).filter(
            Cliente.restaurante_id == tenant_id,
            Cliente.codigo_bono == busqueda,
        ).first()

    if not cliente:
        cliente = db.query(Cliente).filter(
            Cliente.restaurante_id == tenant_id,
            Cliente.telefono == busqueda,
        ).first()

    if not cliente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cliente no encontrado. Puede registrarlo desde este formulario.",
        )

    if cliente.bono_bienvenida_redimido:
        return ClienteBuscarResponse(
            id=cliente.id,
            nombre=cliente.nombre,
            telefono=cliente.telefono,
            bono_bienvenida_redimido=True,
            codigo_bono=cliente.codigo_bono,
            perfil_usuario=cliente.perfil_usuario,
            preferencia_consumo=cliente.preferencia_consumo,
            acompanante_habitual=cliente.acompanante_habitual,
            mensaje="Este cliente ya redimió su bono de bienvenida.",
        )

    return ClienteBuscarResponse(
        id=cliente.id,
        nombre=cliente.nombre,
        telefono=cliente.telefono,
        bono_bienvenida_redimido=False,
        codigo_bono=cliente.codigo_bono,
        perfil_usuario=cliente.perfil_usuario,
        preferencia_consumo=cliente.preferencia_consumo,
        acompanante_habitual=cliente.acompanante_habitual,
        mensaje=f"¡Bienvenido {cliente.nombre}! Tu bono del 15% está disponible.",
    )


# ──────────────────────────────────────────
# POS: Registrar cliente desde el punto de venta
# ──────────────────────────────────────────

@router.post("/clientes/registro-pos", response_model=ClienteResponse, status_code=201, summary="Registrar cliente desde el POS")
def registrar_cliente_pos(
    data: ClienteRegistroPOS,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    tenant_id = _get_tenant_id(payload)

    if data.restaurante_id != tenant_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El restaurante no coincide con el contexto actual",
        )

    existing = db.query(Cliente).filter(
        Cliente.restaurante_id == tenant_id,
        Cliente.telefono == data.telefono,
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe un cliente con ese teléfono en este restaurante",
        )

    import random, string
    codigo = "".join(random.choices(string.digits, k=4))
    while db.query(Cliente).filter(
        Cliente.restaurante_id == tenant_id,
        Cliente.codigo_bono == codigo,
    ).first():
        codigo = "".join(random.choices(string.digits, k=4))

    cliente = Cliente(
        restaurante_id=tenant_id,
        nombre=data.nombre,
        telefono=data.telefono,
        fecha_nacimiento=data.fecha_nacimiento,
        perfil_usuario=data.perfil_usuario,
        preferencia_consumo=data.preferencia_consumo,
        acompanante_habitual=data.acompanante_habitual,
        bono_bienvenida_redimido=False,
        codigo_bono=codigo,
    )
    db.add(cliente)
    db.commit()
    db.refresh(cliente)
    return cliente
