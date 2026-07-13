from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.deps import get_db, RoleChecker
from app.schemas import UsuarioCreate, UsuarioUpdate, UsuarioResponse
from app.services import create_usuario, list_usuarios, update_usuario, delete_usuario, migrar_seed_users_restaurante
from app.utils.auditoria import registrar_log

router = APIRouter(
    prefix="/api/v1/usuarios",
    tags=["Usuarios y Roles"],
)

admin_only = RoleChecker(["Propietario", "Administrador"])


@router.post("/", response_model=UsuarioResponse, status_code=201, summary="Crear un nuevo empleado")
def crear_usuario(
    data: UsuarioCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    restaurante_id = payload.get("restaurante_id")
    if not restaurante_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="restaurante_id no encontrado en el token")
    result = create_usuario(db, data, restaurante_id=restaurante_id)
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Usuarios", f"Crear usuario '{data.username}'",
                  f"Nombre: {data.nombre}, Rol: {data.nombre_rol}, Email: {data.email}")
    return result


@router.post("/migrar-seed", status_code=200, summary="Migrar seed users inactivos del restaurante")
def migrar_seed(
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    restaurante_id = payload.get("restaurante_id")
    if not restaurante_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="restaurante_id no encontrado en el token")
    result = migrar_seed_users_restaurante(db, restaurante_id, payload)
    return result


@router.get("/", response_model=list[UsuarioResponse], summary="Listar empleados del restaurante")
def listar_usuarios(
    rol: str | None = Query(None, description="Filtrar por rol"),
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    restaurante_id = payload.get("restaurante_id")
    if not restaurante_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="restaurante_id no encontrado en el token")
    return list_usuarios(db, restaurante_id, rol)


@router.patch("/{usuario_id}", response_model=UsuarioResponse, summary="Modificar o desactivar un empleado")
def actualizar_usuario(
    usuario_id: int,
    data: UsuarioUpdate,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    result = update_usuario(db, usuario_id, data)
    campos = data.model_dump(exclude_unset=True)
    if "password" in campos:
        campos["password"] = "***"
    cambios = ", ".join(f"{k}={v}" for k, v in campos.items())
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Usuarios", f"Modificar usuario ID {usuario_id}",
                  f"Cambios: {cambios}")
    return result


@router.delete("/{usuario_id}", status_code=204, summary="Eliminar un empleado físicamente")
def eliminar_usuario(
    usuario_id: int,
    db: Session = Depends(get_db),
    payload: dict = Depends(admin_only),
):
    current_user_id = payload.get("id_usuario")
    delete_usuario(db, usuario_id, current_user_id)
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Usuarios", f"Eliminar usuario ID {usuario_id}",
                  "Usuario eliminado físicamente del sistema")
