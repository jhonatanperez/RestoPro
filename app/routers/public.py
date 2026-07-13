import random
import string

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Restaurante, Cliente
from app.schemas import RestaurantePublicResponse, ClienteRegistroQR, ClienteRegistroQRResponse

router = APIRouter(
    prefix="/api/v1/public",
    tags=["Público"],
)


def get_db_public():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get(
    "/restaurantes/{slug}",
    response_model=RestaurantePublicResponse,
    summary="Obtener datos públicos de un restaurante por su slug",
)
def obtener_restaurante_publico(slug: str, db: Session = Depends(get_db_public)):
    restaurante = db.query(Restaurante).filter(Restaurante.slug == slug).first()
    if not restaurante:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    if not restaurante.activo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Este restaurante se encuentra temporalmente inactivo",
        )
    return restaurante


def _generar_codigo_bono(db: Session, restaurante_id: int) -> str:
    for _ in range(20):
        codigo = "".join(random.choices(string.digits, k=4))
        existe = db.query(Cliente).filter(
            Cliente.restaurante_id == restaurante_id,
            Cliente.codigo_bono == codigo,
        ).first()
        if not existe:
            return codigo
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="No se pudo generar un código único. Intente de nuevo.",
    )


@router.post(
    "/clientes/registro-qr",
    response_model=ClienteRegistroQRResponse,
    status_code=201,
    summary="Registro público de cliente vía QR — genera código de 4 dígitos",
)
def registro_cliente_qr(data: ClienteRegistroQR, db: Session = Depends(get_db_public)):
    restaurante = db.query(Restaurante).filter(Restaurante.slug == data.restaurante_slug).first()
    if not restaurante:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Restaurante no encontrado",
        )
    if not restaurante.activo:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Este restaurante se encuentra temporalmente inactivo",
        )

    existing = db.query(Cliente).filter(
        Cliente.restaurante_id == restaurante.id,
        Cliente.telefono == data.telefono,
    ).first()

    if existing:
        if existing.codigo_bono and not existing.bono_bienvenida_redimido:
            return ClienteRegistroQRResponse(
                cliente_id=existing.id,
                nombre=existing.nombre,
                codigo_bono=existing.codigo_bono,
                mensaje="Ya estás registrado. Tu código de bienvenida sigue vigente.",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este número ya está registrado. Si ya redimiste tu bono, no puedes generar uno nuevo.",
        )

    codigo = _generar_codigo_bono(db, restaurante.id)

    cliente = Cliente(
        restaurante_id=restaurante.id,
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

    return ClienteRegistroQRResponse(
        cliente_id=cliente.id,
        nombre=cliente.nombre,
        codigo_bono=codigo,
        mensaje=f"¡Registro exitoso! Tu código de bienvenida es: {codigo}. Preséntalo en caja para obtener tu 15% de descuento.",
    )
