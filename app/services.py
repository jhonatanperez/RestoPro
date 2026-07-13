from datetime import datetime, timezone, date

from sqlalchemy import case
from sqlalchemy.orm import Session, joinedload
from fastapi import HTTPException, status

from app.models import Restaurante, Rol, Usuario, Mesa, Pedido, DetallePedido, Factura, ControlCaja, CategoriaMenu, Producto, Cliente
from app.schemas import SetupAdminRequest, UsuarioCreate, UsuarioUpdate, FacturaCreate, CajaApertura, CajaCierre, ProductoCreate, ProductoUpdate, RegistrarItemRequest
from app.auth import hash_password, verify_password, create_access_token
from app.utils.crud import get_or_404
from app.utils import build_modulos_dict
from app.utils.auditoria import registrar_log


def _obtener_campana_activa(db: Session, restaurante_id: int) -> "CampanasFechasEspeciales | None":
    from app.models import CampanasFechasEspeciales
    hoy = date.today()
    return db.query(CampanasFechasEspeciales).filter(
        CampanasFechasEspeciales.restaurante_id == restaurante_id,
        CampanasFechasEspeciales.esta_activa == True,
        CampanasFechasEspeciales.fecha_inicio <= hoy,
        CampanasFechasEspeciales.fecha_fin >= hoy,
    ).first()


def _get_caja_abierta(db: Session, usuario_id: int) -> ControlCaja:
    caja = db.query(ControlCaja).filter(
        ControlCaja.estado == "ABIERTA",
        ControlCaja.usuario_id == usuario_id,
    ).first()
    if not caja:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Debe abrir caja antes de facturar")
    return caja


def setup_admin(db: Session, data: SetupAdminRequest) -> dict:
    if db.query(Usuario).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El administrador inicial ya fue creado",
        )

    restaurante = db.get(Restaurante, 1)
    if not restaurante:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Restaurante piloto no encontrado. Ejecute la inicialización.",
        )

    if db.query(Usuario).filter(
        Usuario.username == data.username,
        Usuario.restaurante_id == 1,
    ).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El nombre de usuario ya existe en este restaurante",
        )

    rol_admin = db.query(Rol).filter(Rol.nombre_rol == "Administrador").first()

    usuario = Usuario(
        restaurante_id=1,
        rol_id=rol_admin.id,
        nombre=data.nombre,
        username=data.username,
        email=data.email,
        password_hash=hash_password(data.password),
        is_super_admin=False,
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)

    return {
        "id_usuario": usuario.id,
        "mensaje": "Administrador inicial creado exitosamente",
    }


def authenticate_user(db: Session, username: str, password: str, slug: str | None = None) -> dict:
    if slug:
        restaurante_slug = db.query(Restaurante).filter(Restaurante.slug == slug).first()
        if not restaurante_slug:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Restaurante no encontrado",
            )
        usuario = db.query(Usuario).filter(
            Usuario.username == username,
            Usuario.restaurante_id == restaurante_slug.id,
            Usuario.activo == True,
        ).first()
    else:
        usuario = db.query(Usuario).filter(
            Usuario.username == username,
            Usuario.activo == True,
        ).first()

    if not usuario or not verify_password(password, usuario.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales inválidas",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not slug and not usuario.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Acceso denegado. Debes iniciar sesión desde la URL de tu restaurante.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if usuario.is_super_admin:
        modulos = {}
        restaurant_nombre = None
        restaurant_logo_url = None
        restaurante_slug = None
    else:
        restaurante = get_or_404(db, Restaurante, usuario.restaurante_id)
        if not restaurante.activo:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="El restaurante está desactivado",
            )
        modulos = build_modulos_dict(restaurante)
        restaurant_nombre = restaurante.nombre_comercial
        restaurant_logo_url = restaurante.logo_url
        restaurante_slug = restaurante.slug

    rol = db.get(Rol, usuario.rol_id)

    token_data = {
        "id_usuario": usuario.id,
        "nombre": usuario.nombre,
        "nombre_rol": rol.nombre_rol,
        "is_super_admin": usuario.is_super_admin,
        "restaurante_id": usuario.restaurante_id,
        "modulos_activos": modulos,
    }

    access_token = create_access_token(data=token_data)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "id_usuario": usuario.id,
        "nombre": usuario.nombre,
        "nombre_rol": rol.nombre_rol,
        "is_super_admin": usuario.is_super_admin,
        "restaurante_id": usuario.restaurante_id,
        "modulos_activos": modulos,
        "restaurant_nombre": restaurant_nombre,
        "restaurant_logo_url": restaurant_logo_url,
        "slug": restaurante_slug,
    }


def get_modules_from_token(db: Session, token_payload: dict) -> dict:
    if token_payload.get("is_super_admin") and not token_payload.get("restaurante_id"):
        return {"id_restaurante": 0, "modulos_activos": {}}
    restaurante_id = token_payload.get("restaurante_id", 1)
    restaurante = get_or_404(db, Restaurante, restaurante_id)
    return {"id_restaurante": restaurante.id, "modulos_activos": build_modulos_dict(restaurante)}


ESTADOS_ACTIVOS = {"PENDIENTE", "EN_PREPARACION", "LISTO_PARA_ENTREGAR"}


def list_pedidos_paginated(
    db: Session,
    page: int = 1,
    size: int = 12,
    estados: list[str] | None = None,
    restaurante_id: int | None = None,
) -> dict:
    from app.tenant import get_tenant
    if restaurante_id is None:
        restaurante_id = get_tenant() or 1
    q = db.query(Pedido).filter(Pedido.restaurante_id == restaurante_id)

    if estados:
        q = q.filter(Pedido.estado.in_(estados))

    total = q.count()

    prioridad = case(
        (Pedido.estado == "PENDIENTE", 0),
        (Pedido.estado == "EN_PREPARACION", 1),
        (Pedido.estado == "LISTO_PARA_ENTREGAR", 2),
        else_=3,
    )

    q = q.order_by(
        prioridad,
        Pedido.created_at.asc(),
    )

    items = q.offset((page - 1) * size).limit(size).all()

    return {
        "items": items,
        "total": total,
        "page": page,
        "size": size,
        "total_pages": max(1, -(-total // size)),
    }


def update_pedido_estado(db: Session, pedido_id: int, nuevo_estado: str) -> Pedido:
    pedido = get_or_404(db, Pedido, pedido_id)
    pedido.estado = nuevo_estado
    pedido.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(pedido)
    return pedido


def update_detalle_pedido_estado(db: Session, item_id: int, nuevo_estado: str):
    item = get_or_404(db, DetallePedido, item_id)
    item.estado_item = nuevo_estado

    if nuevo_estado == "ENTREGADO":
        pedido = db.get(Pedido, item.pedido_id)
        if pedido and pedido.estado not in ("ENTREGADO", "PAGADO"):
            todos_entregados = all(
                d.estado_item == "ENTREGADO"
                for d in pedido.detalles
            )
            if todos_entregados:
                pedido.estado = "ENTREGADO"
                pedido.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(item)
    return item


def delete_detalle_pedido(db: Session, item_id: int) -> dict:
    item = get_or_404(db, DetallePedido, item_id)

    if item.estado_item == "ENTREGADO":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se puede eliminar un ítem que ya fue entregado",
        )

    producto_nombre = item.producto
    cantidad = item.cantidad
    pedido_id = item.pedido_id

    db.delete(item)
    db.flush()

    pedido = db.get(Pedido, pedido_id)
    if not pedido:
        db.commit()
        return {"detail": "Ítem eliminado correctamente", "pedido_id": pedido_id, "producto": producto_nombre, "cantidad": cantidad}

    items_restantes = db.query(DetallePedido).filter(DetallePedido.pedido_id == pedido_id).count()

    if items_restantes == 0:
        if pedido.mesa_id:
            mesa = db.get(Mesa, pedido.mesa_id)
            if mesa:
                mesa.estado = "LIBRE" if pedido.estado in ("PENDIENTE", "EN_PREPARACION") else "SUCIA"

        db.delete(pedido)
        db.commit()
        return {"detail": "Ítem eliminado. Pedido cancelado y mesa liberada.", "pedido_id": pedido_id, "producto": producto_nombre, "cantidad": cantidad}

    pedido.total_acumulado = _calcular_total(db, pedido_id)
    db.commit()

    return {"detail": "Ítem eliminado correctamente", "pedido_id": pedido_id, "producto": producto_nombre, "cantidad": cantidad}


def _get_rol_id(db: Session, nombre_rol: str) -> int:
    rol = db.query(Rol).filter(Rol.nombre_rol == nombre_rol).first()
    if not rol:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Rol '{nombre_rol}' no encontrado")
    return rol.id


def _usuario_to_dict(usuario: Usuario) -> dict:
    return {
        "id": usuario.id,
        "restaurante_id": usuario.restaurante_id,
        "nombre": usuario.nombre,
        "username": usuario.username,
        "email": usuario.email,
        "rol": usuario.rol.nombre_rol,
        "activo": usuario.activo,
        "is_super_admin": usuario.is_super_admin,
    }


def create_usuario(db: Session, data: UsuarioCreate, restaurante_id: int) -> dict:
    if db.query(Usuario).filter(
        Usuario.username == data.username,
        Usuario.restaurante_id == restaurante_id,
    ).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El username ya existe en este restaurante")
    if data.email and db.query(Usuario).filter(
        Usuario.email == data.email,
        Usuario.restaurante_id == restaurante_id,
    ).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El email ya existe en este restaurante")

    usuario = Usuario(
        restaurante_id=restaurante_id,
        rol_id=_get_rol_id(db, data.rol),
        nombre=data.nombre,
        username=data.username,
        email=data.email,
        password_hash=hash_password(data.password),
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)
    return _usuario_to_dict(usuario)


def create_propietario_for_restaurant(db: Session, restaurante_id: int, nombre: str, username: str, email: str | None, password: str) -> dict:
    restaurante = db.get(Restaurante, restaurante_id)
    if not restaurante:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurante no encontrado")

    if db.query(Usuario).filter(
        Usuario.username == username,
        Usuario.restaurante_id == restaurante_id,
    ).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El username ya existe en este restaurante")
    if email and db.query(Usuario).filter(
        Usuario.email == email,
        Usuario.restaurante_id == restaurante_id,
    ).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El email ya existe en este restaurante")

    rol = db.query(Rol).filter(Rol.nombre_rol == "Propietario").first()
    if not rol:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Rol Propietario no encontrado")

    usuario = Usuario(
        restaurante_id=restaurante_id,
        rol_id=rol.id,
        nombre=nombre,
        username=username,
        email=email,
        password_hash=hash_password(password),
        activo=True,
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)

    return {
        "id": usuario.id,
        "restaurante_id": usuario.restaurante_id,
        "nombre": usuario.nombre,
        "username": usuario.username,
        "email": usuario.email,
        "rol": "Propietario",
        "activo": usuario.activo,
        "mensaje": f"Propietario '{usuario.nombre}' creado exitosamente para {restaurante.nombre_comercial}",
    }


def list_usuarios(db: Session, restaurante_id: int, rol: str | None) -> list[dict]:
    q = db.query(Usuario).options(joinedload(Usuario.rol)).filter(
        Usuario.restaurante_id == restaurante_id,
    )
    if rol:
        q = q.join(Rol).filter(Rol.nombre_rol == rol)
    return [_usuario_to_dict(u) for u in q.order_by(Usuario.id).all()]


def update_usuario(db: Session, usuario_id: int, data: UsuarioUpdate) -> dict:
    usuario = db.get(Usuario, usuario_id, options=[joinedload(Usuario.rol)])
    if not usuario:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado")

    if data.nombre is not None:
        usuario.nombre = data.nombre
    if data.username is not None:
        if db.query(Usuario).filter(
            Usuario.username == data.username,
            Usuario.restaurante_id == usuario.restaurante_id,
            Usuario.id != usuario_id,
        ).first():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El username ya existe en este restaurante")
        usuario.username = data.username
    if data.email is not None:
        if db.query(Usuario).filter(
            Usuario.email == data.email,
            Usuario.restaurante_id == usuario.restaurante_id,
            Usuario.id != usuario_id,
        ).first():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El email ya existe en este restaurante")
        usuario.email = data.email
    if data.password is not None:
        usuario.password_hash = hash_password(data.password)
    if data.rol is not None:
        usuario.rol_id = _get_rol_id(db, data.rol)
    if data.activo is not None:
        usuario.activo = data.activo
    if data.is_super_admin is not None:
        usuario.is_super_admin = data.is_super_admin

    db.commit()
    db.refresh(usuario)
    return _usuario_to_dict(usuario)


def delete_usuario(db: Session, usuario_id: int, current_user_id: int | None = None) -> None:
    usuario = get_or_404(db, Usuario, usuario_id)
    if current_user_id is not None and usuario.id == current_user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes eliminar tu propia cuenta",
        )
    db.delete(usuario)
    db.commit()


def _next_numero_factura(db: Session, restaurante_id: int) -> str:
    from app.tenant import get_tenant
    rid = restaurante_id or get_tenant() or 1
    ultima = db.query(Factura).filter(Factura.restaurante_id == rid).order_by(Factura.id.desc()).first()
    siguiente = (ultima.id + 1) if ultima else 1
    return f"F{rid}-{siguiente:04d}"


def abrir_caja(db: Session, data: CajaApertura, usuario_id: int, restaurante_id: int | None = None) -> ControlCaja:
    abierta = db.query(ControlCaja).filter(
        ControlCaja.estado == "ABIERTA",
        ControlCaja.usuario_id == usuario_id,
    ).first()
    if abierta:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ya tienes una caja abierta")

    caja = ControlCaja(
        restaurante_id=restaurante_id or get_tenant() or 1,
        usuario_id=usuario_id,
        monto_inicial=data.monto_inicial,
    )
    db.add(caja)
    db.commit()
    db.refresh(caja)
    return caja


def cerrar_caja(db: Session, data: CajaCierre, usuario_id: int) -> ControlCaja:
    caja = db.query(ControlCaja).filter(
        ControlCaja.estado == "ABIERTA",
        ControlCaja.usuario_id == usuario_id,
    ).first()
    if not caja:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No hay ninguna caja abierta")

    from sqlalchemy import func
    total_efectivo = db.query(func.coalesce(func.sum(Factura.total), 0)).filter(
        Factura.caja_id == caja.id,
        Factura.metodo_pago == "efectivo",
    ).scalar()

    caja.monto_final_calculado = caja.monto_inicial + (total_efectivo or 0.0)
    caja.monto_final_real = data.monto_final_real
    caja.fecha_cierre = datetime.now(timezone.utc)
    caja.estado = "CERRADA"
    db.commit()
    db.refresh(caja)
    return caja


def procesar_factura(db: Session, data: FacturaCreate, usuario_id: int) -> Factura:
    caja = _get_caja_abierta(db, usuario_id)

    pedido = db.get(Pedido, data.pedido_id, options=[joinedload(Pedido.detalles)])
    if not pedido:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pedido no encontrado")

    if pedido.estado == "PAGADO":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El pedido ya fue facturado")

    subtotal = sum((d.cantidad - d.cantidad_pagada) * d.precio_unitario for d in pedido.detalles if d.cantidad_pagada < d.cantidad)
    total = subtotal + data.impuestos + data.propina - data.descuento

    campana = _obtener_campana_activa(db, pedido.restaurante_id)
    if campana and data.cliente_id:
        descuento_campana = subtotal * (campana.porcentaje_descuento / 100)
        total -= descuento_campana

    descuento_bono = 0.0
    if data.bono_bienvenida and data.cliente_id:
        cliente = db.get(Cliente, data.cliente_id)
        if cliente and not cliente.bono_bienvenida_redimido:
            descuento_bono = subtotal * 0.15
            total -= descuento_bono
            cliente.bono_bienvenida_redimido = True

    if total < 0:
        total = 0.0

    numero = _next_numero_factura(db, pedido.restaurante_id)
    factura = Factura(
        restaurante_id=pedido.restaurante_id,
        numero_factura=numero,
        pedido_id=data.pedido_id,
        cliente_id=data.cliente_id,
        subtotal=subtotal,
        impuestos=data.impuestos,
        propina=data.propina,
        descuento=data.descuento + descuento_bono,
        total=total,
        metodo_pago=data.metodo_pago,
        caja_id=caja.id,
    )
    for d in pedido.detalles:
        d.cantidad_pagada = d.cantidad
    pedido.estado = "PAGADO"
    pedido.estado_pedido = "CERRADO"
    pedido.updated_at = datetime.now(timezone.utc)

    if pedido.mesa_id:
        mesa = db.get(Mesa, pedido.mesa_id)
        if mesa:
            mesa.estado = "SUCIA"

    db.add(factura)
    db.commit()
    db.refresh(factura)
    return factura


def procesar_factura_parcial(db: Session, data, usuario_id: int) -> Factura:
    """Genera una factura por una selección parcial de ítems de un pedido."""
    caja = _get_caja_abierta(db, usuario_id)

    pedido = db.get(Pedido, data.pedido_id, options=[joinedload(Pedido.detalles)])
    if not pedido:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pedido no encontrado")

    if pedido.estado == "PAGADO":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El pedido ya fue facturado completamente")

    detalles_map = {d.id: d for d in pedido.detalles}

    for item in data.items:
        detalle = detalles_map.get(item.detalle_id)
        if not detalle:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Detalle ID {item.detalle_id} no pertenece al pedido #{pedido.id}")
        disponible = detalle.cantidad - detalle.cantidad_pagada
        if item.cantidad > disponible:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Solo quedan {disponible} unidades de '{detalle.producto}' por pagar")

    subtotal = sum(
        detalles_map[item.detalle_id].precio_unitario * item.cantidad
        for item in data.items
    )
    total = subtotal + data.impuestos + data.propina - data.descuento

    campana = _obtener_campana_activa(db, pedido.restaurante_id)
    cliente_id = getattr(data, "cliente_id", None)
    if campana and cliente_id:
        descuento_campana = subtotal * (campana.porcentaje_descuento / 100)
        total -= descuento_campana

    descuento_bono = 0.0
    if getattr(data, "bono_bienvenida", False) and cliente_id:
        cliente = db.get(Cliente, cliente_id)
        if cliente and not cliente.bono_bienvenida_redimido:
            descuento_bono = subtotal * 0.15
            total -= descuento_bono
            cliente.bono_bienvenida_redimido = True

    if total < 0:
        total = 0.0

    numero = _next_numero_factura(db, pedido.restaurante_id)
    factura = Factura(
        restaurante_id=pedido.restaurante_id,
        numero_factura=numero,
        pedido_id=data.pedido_id,
        cliente_id=cliente_id,
        subtotal=subtotal,
        impuestos=data.impuestos,
        propina=data.propina,
        descuento=data.descuento + descuento_bono,
        total=total,
        metodo_pago=data.metodo_pago,
        caja_id=caja.id,
    )

    for item in data.items:
        detalle = detalles_map[item.detalle_id]
        detalle.cantidad_pagada += item.cantidad

    todos_pagados = all(d.cantidad_pagada >= d.cantidad for d in pedido.detalles)
    if todos_pagados:
        pedido.estado = "PAGADO"
        pedido.estado_pedido = "CERRADO"
        pedido.updated_at = datetime.now(timezone.utc)
        if pedido.mesa_id:
            mesa = db.get(Mesa, pedido.mesa_id)
            if mesa:
                mesa.estado = "SUCIA"

    db.add(factura)
    db.commit()
    db.refresh(factura)
    return factura


def get_factura(db: Session, factura_id: int) -> Factura:
    factura = db.get(Factura, factura_id)
    if not factura:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Factura no encontrada")
    return factura


def list_categorias(db: Session) -> list[CategoriaMenu]:
    return db.query(CategoriaMenu).order_by(CategoriaMenu.id).all()


def list_productos(db: Session, categoria_id: int | None = None, solo_disponibles: bool = False, restaurante_id: int | None = None) -> list[Producto]:
    from app.tenant import get_tenant
    rid = restaurante_id or get_tenant() or 1
    q = db.query(Producto).filter(Producto.restaurante_id == rid)
    if categoria_id:
        q = q.filter(Producto.categoria_id == categoria_id)
    if solo_disponibles:
        q = q.filter(Producto.disponible == True)
    return q.order_by(Producto.categoria_id, Producto.nombre).all()


def get_producto(db: Session, producto_id: int) -> Producto:
    return get_or_404(db, Producto, producto_id)


def create_producto(db: Session, data: ProductoCreate, restaurante_id: int | None = None) -> Producto:
    prod = Producto(
        categoria_id=data.categoria_id,
        restaurante_id=restaurante_id,
        nombre=data.nombre,
        descripcion=data.descripcion,
        precio=data.precio,
        disponible=data.disponible,
    )
    db.add(prod)
    db.commit()
    db.refresh(prod)
    return prod


def update_producto(db: Session, producto_id: int, data: ProductoUpdate) -> Producto:
    prod = get_or_404(db, Producto, producto_id)

    if data.categoria_id is not None:
        prod.categoria_id = data.categoria_id
    if data.nombre is not None:
        prod.nombre = data.nombre
    if data.descripcion is not None:
        prod.descripcion = data.descripcion
    if data.precio is not None:
        prod.precio = data.precio
    if data.disponible is not None:
        prod.disponible = data.disponible

    db.commit()
    db.refresh(prod)
    return prod


def delete_producto(db: Session, producto_id: int) -> None:
    prod = get_or_404(db, Producto, producto_id)
    prod.disponible = False
    db.commit()


# ──────────────────────────────────────────
# Máquina de Estados — Mesas, Pedidos y Adiciones
# ──────────────────────────────────────────

def _validar_producto(db: Session, producto_id: int) -> Producto:
    prod = get_or_404(db, Producto, producto_id)
    if not prod.disponible:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"'{prod.nombre}' no está disponible")
    return prod


def _validar_usuario(db: Session, usuario_id: int) -> Usuario:
    usr = get_or_404(db, Usuario, usuario_id)
    if not usr.activo:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="El usuario está desactivado")
    return usr


def _calcular_total(db: Session, pedido_id: int) -> float:
    from sqlalchemy import func
    resultado = db.query(
        func.coalesce(func.sum(DetallePedido.cantidad * DetallePedido.precio_unitario), 0.0)
    ).filter(
        DetallePedido.pedido_id == pedido_id,
    ).scalar()
    return float(resultado)


def _crear_detalles(
    db: Session, pedido_id: int, items: list, productos_cache: dict[int, Producto], restaurante_id: int,
) -> list[dict]:
    creados = []
    for item in items:
        prod = productos_cache[item.producto_id]
        detalle = DetallePedido(
            restaurante_id=restaurante_id,
            pedido_id=pedido_id,
            producto_id=prod.id,
            producto=prod.nombre,
            cantidad=item.cantidad,
            precio_unitario=prod.precio,
            estado_item="EN_COCINA",
            notas=item.notas,
        )
        db.add(detalle)
        db.flush()
        creados.append({
            "item_id": detalle.id,
            "producto": prod.nombre,
            "cantidad": item.cantidad,
            "precio_unitario": prod.precio,
        })
    return creados


def registrar_items(db: Session, data: RegistrarItemRequest, auditoria: dict | None = None) -> dict:
    mesa = get_or_404(db, Mesa, data.mesa_id, f"Mesa ID {data.mesa_id} no encontrada")
    if not mesa.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"La Mesa #{mesa.numero_mesa} está desactivada")
    usuario = _validar_usuario(db, data.usuario_id)

    productos_cache = {}
    for item in data.items:
        if item.producto_id not in productos_cache:
            productos_cache[item.producto_id] = _validar_producto(db, item.producto_id)

    escenario = mesa.estado
    pedido = None
    items_agregados = []

    from app.tenant import get_tenant
    rid = get_tenant() or 1
    try:
        if escenario == "SUCIA":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"La Mesa #{mesa.numero_mesa} está sucia. Debe ser limpiada antes de recibir un nuevo pedido.",
            )

        if escenario == "LIBRE":
            mesa.estado = "OCUPADA"
            pedido = Pedido(
                restaurante_id=rid, mesa_id=mesa.id, usuario_id=usuario.id,
                mesa=f"Mesa {mesa.numero_mesa}", estado="PENDIENTE", estado_pedido="ABIERTO",
            )
            db.add(pedido)
            db.flush()
        else:
            pedido = db.query(Pedido).filter(
                Pedido.mesa_id == mesa.id, Pedido.estado_pedido == "ABIERTO",
            ).first()
            if not pedido:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"La Mesa #{mesa.numero_mesa} está ocupada sin pedido abierto.",
                )

        items_agregados = _crear_detalles(db, pedido.id, data.items, productos_cache, rid)
        pedido.total_acumulado = _calcular_total(db, pedido.id)

        if auditoria:
            registrar_log(
                db=db,
                usuario_id=auditoria["usuario_id"],
                usuario_nombre=auditoria["usuario_nombre"],
                rol=auditoria["rol"],
                modulo=auditoria["modulo"],
                accion=auditoria["accion"],
                detalles=auditoria.get("detalles"),
            )

        db.commit()
        return {
            "pedido_id": pedido.id,
            "escenario": escenario,
            "mesa_id": mesa.id,
            "mesa_estado": mesa.estado,
            "items_agregados": items_agregados,
            "total_acumulado": pedido.total_acumulado,
            "mensaje": (
                f"Mesa #{mesa.numero_mesa} ocupada. Pedido #{pedido.id} abierto con {len(data.items)} ítem(s)."
                if escenario == "LIBRE"
                else f"Adición registrada en Pedido #{pedido.id}. {len(data.items)} ítem(s) agregado(s)."
            ),
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Error transaccional: {str(e)}")


def obtener_cuenta(db: Session, mesa_id: int) -> dict:
    mesa = get_or_404(db, Mesa, mesa_id)
    if not mesa.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"La Mesa #{mesa.numero_mesa} está desactivada")

    pedido = db.query(Pedido).options(
        joinedload(Pedido.detalles),
    ).filter(
        Pedido.mesa_id == mesa_id,
        Pedido.estado_pedido == "ABIERTO",
    ).first()

    if not pedido:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"La Mesa #{mesa.numero_mesa} no tiene un pedido abierto.",
        )

    detalles_resp = []
    for d in pedido.detalles:
        detalles_resp.append({
            "id": d.id,
            "producto_id": d.producto_id,
            "producto": d.producto,
            "cantidad": d.cantidad,
            "precio_unitario": d.precio_unitario,
            "subtotal": round(d.cantidad * d.precio_unitario, 2),
            "notas": d.notas,
            "estado_item": d.estado_item,
            "fecha_adicion": d.fecha_adicion,
        })

    return {
        "id": pedido.id,
        "mesa_id": pedido.mesa_id,
        "usuario_id": pedido.usuario_id,
        "estado": pedido.estado,
        "estado_pedido": pedido.estado_pedido,
        "total_acumulado": pedido.total_acumulado,
        "fecha_creacion": pedido.created_at,
        "detalles": detalles_resp,
    }


def create_mesa(db: Session, numero_mesa: int) -> Mesa:
    from app.tenant import get_tenant
    restaurante_id = get_tenant() or 1

    if db.query(Mesa).filter(
        Mesa.restaurante_id == restaurante_id,
        Mesa.numero_mesa == numero_mesa,
        Mesa.is_active == True,
    ).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"La mesa número {numero_mesa} ya existe en este restaurante",
        )
    mesa = Mesa(numero_mesa=numero_mesa, estado="LIBRE", restaurante_id=restaurante_id)
    db.add(mesa)
    db.commit()
    db.refresh(mesa)
    return mesa


def delete_mesa(db: Session, mesa_id: int) -> None:
    mesa = get_or_404(db, Mesa, mesa_id)
    if not mesa.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="La mesa ya está desactivada")
    mesa.is_active = False
    db.commit()


def migrar_seed_users_restaurante(
    db: Session,
    restaurante_id: int,
    auditor: dict,
) -> dict:
    """Migra los seed users inactivos de un restaurante existente.

    Para restaurantes creados antes del fix, los usuarios seed
    (administrador{N}, mesero{N}, etc.) fueron creados con activo=False
    y password deshabilitado.  Esta función:
      - Activa los seed users existentes y les asigna password "123456"
      - Crea los que falten
      - Elimina el Propietario inactivo duplicado (si existe)
      - Audita cada cambio
    """
    password_hash = hash_password("123456")
    roles = (
        db.query(Rol)
        .filter(Rol.nombre_rol != "Propietario")
        .order_by(Rol.id)
        .all()
    )
    cambios = []

    for rol in roles:
        username = f"{rol.nombre_rol.lower()}{restaurante_id}"
        usuario = (
            db.query(Usuario)
            .filter(
                Usuario.restaurante_id == restaurante_id,
                Usuario.username == username,
            )
            .first()
        )

        if usuario:
            if not usuario.activo or usuario.password_hash == "!":
                before = f"activo={usuario.activo}"
                usuario.activo = True
                usuario.password_hash = password_hash
                registrar_log(
                    db,
                    auditor["id_usuario"],
                    auditor["nombre"],
                    auditor["nombre_rol"],
                    "Usuarios",
                    f"Migrar seed user: activado {username}",
                    f"ID {usuario.id} - {before} → activo=True, password restablecido",
                )
                cambios.append(f"activado {username} (ID {usuario.id})")
        else:
            usuario = Usuario(
                restaurante_id=restaurante_id,
                rol_id=rol.id,
                nombre=f"{rol.nombre_rol} #{restaurante_id}",
                username=username,
                password_hash=password_hash,
                activo=True,
            )
            db.add(usuario)
            db.flush()
            registrar_log(
                db,
                auditor["id_usuario"],
                auditor["nombre"],
                auditor["nombre_rol"],
                "Usuarios",
                f"Migrar seed user: creado {username}",
                f"ID {usuario.id} - rol={rol.nombre_rol}, activo=True",
            )
            cambios.append(f"creado {username} (ID {usuario.id})")

    # Eliminar Propietario inactivo duplicado (el viejo seed)
    prop_dup = (
        db.query(Usuario)
        .join(Rol, Usuario.rol_id == Rol.id)
        .filter(
            Usuario.restaurante_id == restaurante_id,
            Rol.nombre_rol == "Propietario",
            Usuario.activo == False,
            Usuario.password_hash == "!",
        )
        .first()
    )
    if prop_dup:
        pid = prop_dup.id
        db.delete(prop_dup)
        registrar_log(
            db,
            auditor["id_usuario"],
            auditor["nombre"],
            auditor["nombre_rol"],
            "Usuarios",
            "Migrar seed user: eliminado Propietario duplicado inactivo",
            f"ID {pid} - username={prop_dup.username}",
        )
        cambios.append(f"eliminado Propietario duplicado inactivo ID {pid}")

    db.commit()
    return {
        "mensaje": f"Seed users migrados para restaurante {restaurante_id}",
        "cambios": cambios,
    }


def liberar_mesa(db: Session, mesa_id: int) -> dict:
    mesa = get_or_404(db, Mesa, mesa_id)

    estado_anterior = mesa.estado

    if mesa.estado == "LIBRE":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"La Mesa #{mesa.numero_mesa} ya está libre.",
        )

    if mesa.estado == "OCUPADA":
        pedido_abierto = db.query(Pedido).filter(
            Pedido.mesa_id == mesa_id,
            Pedido.estado_pedido == "ABIERTO",
        ).first()
        if pedido_abierto:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"La Mesa #{mesa.numero_mesa} está ocupada con el Pedido #{pedido_abierto.id} abierto. "
                "Debe cerrar o cancelar el pedido antes de liberar la mesa.",
            )

    mesa.estado = "LIBRE"
    db.commit()

    return {
        "mesa_id": mesa.id,
        "numero_mesa": mesa.numero_mesa,
        "estado_anterior": estado_anterior,
        "estado_nuevo": "LIBRE",
        "mensaje": f"Mesa #{mesa.numero_mesa} liberada correctamente ({estado_anterior} → LIBRE).",
    }
