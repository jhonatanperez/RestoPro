from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_active_user
from app.models import Restaurante
from app.schemas import RestauranteResponse, RestaurantePerfilUpdate

router = APIRouter(
    prefix="/api/v1/restaurante",
    tags=["Restaurante — Perfil"],
)

LOGO_DIR = Path(__file__).resolve().parent.parent.parent / "static" / "logos"
LOGO_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg"}


def get_restaurante_id(token: dict) -> int:
    from app.tenant import get_tenant
    rid = token.get("restaurante_id") or get_tenant()
    if not rid:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tiene un restaurante asignado",
        )
    return rid


@router.get(
    "/perfil",
    response_model=RestauranteResponse,
    summary="Obtener perfil del restaurante del usuario autenticado",
)
def obtener_perfil(
    payload: dict = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    restaurante_id = get_restaurante_id(payload)
    restaurante = db.get(Restaurante, restaurante_id)
    if not restaurante:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    return restaurante


@router.put(
    "/perfil",
    response_model=RestauranteResponse,
    summary="Actualizar datos de marca del restaurante",
)
def actualizar_perfil(
    data: RestaurantePerfilUpdate,
    payload: dict = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    restaurante_id = get_restaurante_id(payload)
    restaurante = db.get(Restaurante, restaurante_id)
    if not restaurante:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )

    if data.slug is not None and data.slug != restaurante.slug:
        slug_conflict = db.query(Restaurante).filter(
            Restaurante.slug == data.slug,
            Restaurante.id != restaurante.id,
        ).first()
        if slug_conflict:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"El slug '{data.slug}' ya está en uso por otro restaurante",
            )

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(restaurante, field, value)

    db.commit()
    db.refresh(restaurante)
    return restaurante


@router.post(
    "/perfil/upload-logo",
    status_code=200,
    summary="Subir logo del restaurante (admin local)",
)
async def upload_logo_local(
    file: UploadFile = File(...),
    payload: dict = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    restaurante_id = get_restaurante_id(payload)
    restaurante = db.get(Restaurante, restaurante_id)
    if not restaurante:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )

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
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo está vacío",
        )

    filepath.write_bytes(contents)

    logo_url = f"/static/logos/{filename}"
    restaurante.logo_url = logo_url
    db.commit()
    db.refresh(restaurante)

    return {"logo_url": logo_url, "mensaje": "Logo actualizado correctamente"}
