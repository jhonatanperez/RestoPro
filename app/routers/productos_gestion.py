from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.deps import get_db, RoleChecker
from app.models import CategoriaMenu, Producto
from app.schemas import (
    CategoriaMenuCreate, CategoriaMenuUpdate, CategoriaMenuResponse,
    ProductoCreate, ProductoUpdate, ProductoGestionResponse,
    CategoriaConProductosResponse,
)
from app.services import (
    create_producto, update_producto, delete_producto,
)
from app.utils.auditoria import registrar_log

router = APIRouter(
    prefix="/api/v1/productos",
    tags=["Gestión de Menú — Productos y Categorías"],
)

puede_gestionar = RoleChecker(["Propietario", "Administrador", "Cocinero"])


@router.get("/gestion", response_model=list[CategoriaConProductosResponse])
def gestion_menu(
    db: Session = Depends(get_db),
    payload: dict = Depends(puede_gestionar),
):
    restaurante_id = payload.get("restaurante_id")
    if not restaurante_id:
        from app.tenant import get_tenant
        restaurante_id = get_tenant()

    categorias = db.query(CategoriaMenu).filter(
        CategoriaMenu.restaurante_id == restaurante_id,
    ).order_by(CategoriaMenu.id).all()

    resultado = []
    for cat in categorias:
        productos = db.query(Producto).filter(
            Producto.categoria_id == cat.id,
            Producto.restaurante_id == restaurante_id,
        ).order_by(Producto.nombre).all()

        resultado.append(CategoriaConProductosResponse(
            id=cat.id,
            nombre=cat.nombre,
            descripcion=cat.descripcion,
            productos=[
                ProductoGestionResponse(
                    id=p.id,
                    categoria_id=p.categoria_id,
                    categoria_nombre=cat.nombre,
                    restaurante_id=p.restaurante_id,
                    nombre=p.nombre,
                    descripcion=p.descripcion,
                    precio=p.precio,
                    disponible=p.disponible,
                )
                for p in productos
            ],
        ))

    return resultado


@router.post("/categorias", response_model=CategoriaMenuResponse, status_code=201)
def crear_categoria(
    data: CategoriaMenuCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(puede_gestionar),
):
    restaurante_id = payload.get("restaurante_id")
    if not restaurante_id:
        from app.tenant import get_tenant
        restaurante_id = get_tenant()

    existente = db.query(CategoriaMenu).filter(
        CategoriaMenu.restaurante_id == restaurante_id,
        CategoriaMenu.nombre == data.nombre,
    ).first()
    if existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe una categoría con ese nombre en este restaurante",
        )

    categoria = CategoriaMenu(
        restaurante_id=restaurante_id,
        nombre=data.nombre,
        descripcion=data.descripcion,
    )
    db.add(categoria)
    db.commit()
    db.refresh(categoria)

    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Menú", f"Crear categoría '{data.nombre}'", "")

    return categoria


@router.put("/categorias/{categoria_id}", response_model=CategoriaMenuResponse)
def actualizar_categoria(
    categoria_id: int,
    data: CategoriaMenuUpdate,
    db: Session = Depends(get_db),
    payload: dict = Depends(puede_gestionar),
):
    categoria = db.get(CategoriaMenu, categoria_id)
    if not categoria:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Categoría no encontrada")

    if data.nombre is not None:
        existente = db.query(CategoriaMenu).filter(
            CategoriaMenu.restaurante_id == categoria.restaurante_id,
            CategoriaMenu.nombre == data.nombre,
            CategoriaMenu.id != categoria_id,
        ).first()
        if existente:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Ya existe otra categoría con ese nombre")
        categoria.nombre = data.nombre
    if data.descripcion is not None:
        categoria.descripcion = data.descripcion

    db.commit()
    db.refresh(categoria)

    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Menú", f"Actualizar categoría ID {categoria_id}",
                  f"Nombre: {categoria.nombre}")

    return categoria


@router.post("", response_model=ProductoGestionResponse, status_code=201)
def crear_producto(
    data: ProductoCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(puede_gestionar),
):
    restaurante_id = payload.get("restaurante_id")
    if not restaurante_id:
        from app.tenant import get_tenant
        restaurante_id = get_tenant()

    cat = db.get(CategoriaMenu, data.categoria_id)
    categoria_nombre = cat.nombre if cat else ""

    prod = create_producto(db, data, restaurante_id=restaurante_id)

    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Menú", f"Crear producto '{data.nombre}'",
                  f"Precio: {data.precio}, Categoría: {categoria_nombre}")

    return ProductoGestionResponse(
        id=prod.id,
        categoria_id=prod.categoria_id,
        categoria_nombre=categoria_nombre,
        restaurante_id=prod.restaurante_id,
        nombre=prod.nombre,
        descripcion=prod.descripcion,
        precio=prod.precio,
        disponible=prod.disponible,
    )


@router.put("/{producto_id}", response_model=ProductoGestionResponse)
def actualizar_producto(
    producto_id: int,
    data: ProductoUpdate,
    db: Session = Depends(get_db),
    payload: dict = Depends(puede_gestionar),
):
    prod = update_producto(db, producto_id, data)

    cat = db.get(CategoriaMenu, prod.categoria_id)
    categoria_nombre = cat.nombre if cat else ""

    cambios = ", ".join(f"{k}={v}" for k, v in data.model_dump(exclude_unset=True).items())
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Menú", f"Actualizar producto ID {producto_id}",
                  f"Cambios: {cambios}")

    return ProductoGestionResponse(
        id=prod.id,
        categoria_id=prod.categoria_id,
        categoria_nombre=categoria_nombre,
        restaurante_id=prod.restaurante_id,
        nombre=prod.nombre,
        descripcion=prod.descripcion,
        precio=prod.precio,
        disponible=prod.disponible,
    )


@router.delete("/{producto_id}", status_code=204)
def eliminar_producto(
    producto_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(puede_gestionar),
):
    delete_producto(db, producto_id)
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Menú", f"Desactivar producto ID {producto_id}",
                  "Soft delete — producto marcado como no disponible")
