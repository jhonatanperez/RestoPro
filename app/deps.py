from collections.abc import Generator

from fastapi import Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.auth import decode_access_token
from app.tenant import set_tenant, get_tenant

security = HTTPBearer()


def get_db() -> Generator:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_active_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    request: Request = None,
) -> dict:
    payload = decode_access_token(credentials.credentials)
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido o expirado",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if request is not None and not payload.get("is_super_admin"):
        slug = request.headers.get("X-Restaurant-Slug")
        if slug:
            from app.models import Restaurante
            db = SessionLocal()
            try:
                restaurant = db.query(Restaurante).filter(Restaurante.slug == slug).first()
                if restaurant and payload.get("restaurante_id") != restaurant.id:
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="No tienes permisos para acceder a este restaurante",
                    )
            finally:
                db.close()

    return payload


class RoleChecker:
    def __init__(self, allowed_roles: list[str]) -> None:
        self.allowed_roles = allowed_roles

    def __call__(self, payload: dict = Depends(get_current_active_user)) -> dict:
        if payload.get("is_super_admin"):
            return payload
        if payload.get("nombre_rol") not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tiene permisos para acceder a este recurso",
            )
        return payload


async def tenant_middleware(request: Request, call_next):
    slug = request.headers.get("X-Restaurant-Slug")
    auth_header = request.headers.get("Authorization", "")
    token_payload = None
    if auth_header.startswith("Bearer "):
        token = auth_header.removeprefix("Bearer ")
        token_payload = decode_access_token(token)

    if slug:
        db = SessionLocal()
        try:
            from app.models import Restaurante
            restaurant = db.query(Restaurante).filter(Restaurante.slug == slug).first()
            if restaurant:
                if token_payload and token_payload.get("restaurante_id") and not token_payload.get("is_super_admin"):
                    if token_payload["restaurante_id"] != restaurant.id:
                        return Response(
                            status_code=status.HTTP_401_UNAUTHORIZED,
                            content="Sesión expirada. El vínculo del restaurante cambió, debe iniciar sesión nuevamente.",
                            headers={"WWW-Authenticate": "Bearer"},
                        )
                set_tenant(restaurant.id)
        finally:
            db.close()
    elif token_payload and token_payload.get("restaurante_id"):
        set_tenant(token_payload["restaurante_id"])
    response = await call_next(request)
    return response


def verificar_modulo_activo(modulo: str):
    from app.models import RestaurantePlan

    def check(payload: dict = Depends(get_current_active_user)):
        if payload.get("is_super_admin"):
            return payload
        tenant_id = payload.get("restaurante_id") or get_tenant()
        if not tenant_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tenant no identificado")
        db = SessionLocal()
        try:
            plan = db.get(RestaurantePlan, tenant_id)
            if not plan or not getattr(plan, modulo, False):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"El módulo '{modulo}' no está activo en el plan del restaurante",
                )
        finally:
            db.close()
        return payload
    return check
