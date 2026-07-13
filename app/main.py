import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Depends
from fastapi.staticfiles import StaticFiles
from starlette.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.database import init_db
from app.deps import get_db, get_current_active_user, tenant_middleware
from app.routers import meseros_cocina, usuarios, facturacion, menu, mesas, ws, auditoria, inventario, dashboard, super_admin, public, restaurante_perfil, alertas, productos_gestion, gastos, campanas
from app.schemas import (
    SetupAdminRequest,
    SetupAdminResponse,
    LoginRequest,
    LoginResponse,
    ModulesResponse,
)
from app.services import setup_admin, authenticate_user, get_modules_from_token

logger = logging.getLogger(__name__)

ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://192.168.80.211:5173",
]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Restaurante SaaS — Multi-Tenant",
    description=(
        "API multi-tenant para la gestión de restaurantes. "
        "Cada restaurante es un tenant aislado con sus propios datos."
    ),
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["authorization", "content-type", "x-restaurant-slug", "origin", "accept"],
)

app.middleware("http")(tenant_middleware)

STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
STATIC_DIR.mkdir(parents=True, exist_ok=True)
(STATIC_DIR / "logos").mkdir(parents=True, exist_ok=True)
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.post(
    "/api/v1/auth/setup-admin",
    response_model=SetupAdminResponse,
    status_code=201,
    summary="Crear el primer usuario administrador del sistema",
)
def setup_admin_endpoint(data: SetupAdminRequest, db: Session = Depends(get_db)):
    return setup_admin(db, data)


@app.post(
    "/api/v1/auth/login",
    response_model=LoginResponse,
    summary="Iniciar sesión",
)
def login_endpoint(data: LoginRequest, db: Session = Depends(get_db)):
    return authenticate_user(db, data.username, data.password, slug=data.slug)


@app.get(
    "/api/v1/restaurant/modules",
    response_model=ModulesResponse,
    summary="Obtener módulos activos del restaurante",
)
def get_modules_endpoint(
    payload: dict = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    return get_modules_from_token(db, payload)


app.include_router(meseros_cocina.router)
app.include_router(usuarios.router)
app.include_router(facturacion.router)
app.include_router(menu.router)
app.include_router(mesas.router)
app.include_router(ws.router)
app.include_router(auditoria.router)
app.include_router(inventario.router)
app.include_router(dashboard.router)
app.include_router(super_admin.router)
app.include_router(public.router)
app.include_router(restaurante_perfil.router)
app.include_router(alertas.router)
app.include_router(alertas.superadmin_router)
app.include_router(productos_gestion.router)
app.include_router(gastos.router)
app.include_router(campanas.router)
