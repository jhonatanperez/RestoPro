from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_active_user, RoleChecker
from app.schemas import CategoriaMenuResponse, ProductoCreate, ProductoUpdate, ProductoResponse
from app.services import list_categorias, list_productos, get_producto, create_producto, update_producto, delete_producto
from app.utils.auditoria import registrar_log

router = APIRouter(
    prefix="/api/v1/menu",
    tags=["Menú y Productos"],
)

puede_editar_insumos = RoleChecker(["Propietario", "Administrador", "Cajero", "Cocinero"])


@router.get("/categorias", response_model=list[CategoriaMenuResponse], summary="Listar categorías del menú")
def categorias(
    db: Session = Depends(get_db),
    _payload: dict = Depends(get_current_active_user),
):
    return list_categorias(db)


@router.get("/productos", response_model=list[ProductoResponse], summary="Listar productos")
def productos(
    categoria_id: int | None = Query(None, alias="categoria_id"),
    solo_disponibles: bool = Query(False, alias="solo_disponibles"),
    db: Session = Depends(get_db),
    _payload: dict = Depends(get_current_active_user),
):
    return list_productos(db, categoria_id, solo_disponibles)


@router.get("/productos/{producto_id}", response_model=ProductoResponse, summary="Obtener producto por ID")
def producto_detail(
    producto_id: int,
    db: Session = Depends(get_db),
    _payload: dict = Depends(get_current_active_user),
):
    return get_producto(db, producto_id)


@router.post("/productos", response_model=ProductoResponse, status_code=201, summary="Crear producto")
def crear_producto(
    data: ProductoCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(puede_editar_insumos),
):
    restaurante_id = payload.get("restaurante_id")
    result = create_producto(db, data, restaurante_id=restaurante_id)
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Menú", f"Crear producto '{data.nombre}'",
                  f"Precio: {data.precio}, Categoría: {data.categoria_id}")
    return result


@router.patch("/productos/{producto_id}", response_model=ProductoResponse, summary="Actualizar producto")
def actualizar_producto(
    producto_id: int,
    data: ProductoUpdate,
    db: Session = Depends(get_db),
    payload: dict = Depends(puede_editar_insumos),
):
    result = update_producto(db, producto_id, data)
    cambios = ", ".join(f"{k}={v}" for k, v in data.model_dump(exclude_unset=True).items())
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Menú", f"Actualizar producto ID {producto_id}",
                  f"Cambios: {cambios}")
    return result


@router.delete("/productos/{producto_id}", status_code=204, summary="Eliminar producto")
def eliminar_producto(
    producto_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(puede_editar_insumos),
):
    delete_producto(db, producto_id)
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Menú", f"Eliminar producto ID {producto_id}",
                  "Producto eliminado del sistema")
