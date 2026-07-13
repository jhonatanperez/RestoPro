from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from app.models import AuditoriaLog
from app.tenant import get_tenant

# ── Acciones de solo lectura que NO deben auditarse ──
_READ_ACTIONS = frozenset({
    "Reporte de ventas",
    "Consultar",
})

# ── Prefijos de acción rutinarios que NO se registran (operación diaria) ──
_ROUTINE_PREFIXES = (
    "Cambiar estado",
    "Agregar",
    "Retirar",
    "Liberar Mesa",
    "Crear Mesa",
    "Registrar items en Mesa",
)

# ── Prefijos de acción que SIEMPRE se registran (críticos) ──
_CRITICAL_PREFIXES = (
    "Eliminar",
    "Procesar factura",
    "Factura parcial",
    "Abrir caja",
    "Cerrar caja",
    "Reportar merma",
    "Carga masiva",
    "Migrar",
    "Desactivar",
    "Registrar gasto",
    "Crear usuario",
    "Modificar usuario",
    "Eliminar usuario",
    "Crear producto",
    "Actualizar producto",
    "Crear categoría",
    "Actualizar categoría",
)


def _es_lectura(accion: str) -> bool:
    return any(accion.startswith(p) for p in _READ_ACTIONS)


def _es_rutinario(accion: str, detalles: str | None) -> bool:
    """Detecta eventos operativos rutinarios que no aportan valor de auditoría
    y solo saturan el log.

    Se registran SOLO acciones críticas: facturación, pagos, mermas,
    usuarios, precios/menú, y administración de tenants."""
    if any(accion.startswith(p) for p in _CRITICAL_PREFIXES):
        return False
    return any(accion.startswith(p) for p in _ROUTINE_PREFIXES)


def registrar_log(
    db: Session,
    usuario_id: int | None,
    usuario_nombre: str,
    rol: str,
    modulo: str,
    accion: str,
    detalles: str | None = None,
) -> AuditoriaLog | None:
    if _es_lectura(accion) or _es_rutinario(accion, detalles):
        return None

    entry = AuditoriaLog(
        restaurante_id=get_tenant() or 1,
        usuario_id=usuario_id,
        usuario_nombre=usuario_nombre,
        rol=rol,
        modulo=modulo,
        accion=accion,
        detalles=detalles,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def registrar_log_background(
    background_tasks: BackgroundTasks,
    db: Session,
    usuario_id: int | None,
    usuario_nombre: str,
    rol: str,
    modulo: str,
    accion: str,
    detalles: str | None = None,
) -> None:
    if _es_lectura(accion) or _es_rutinario(accion, detalles):
        return

    background_tasks.add_task(
        _registrar_log_sync,
        next(db.__class__.registry().create_session()),
        usuario_id,
        usuario_nombre,
        rol,
        modulo,
        accion,
        detalles,
    )


def _registrar_log_sync(
    db: Session,
    usuario_id: int | None,
    usuario_nombre: str,
    rol: str,
    modulo: str,
    accion: str,
    detalles: str | None = None,
) -> None:
    if _es_lectura(accion) or _es_rutinario(accion, detalles):
        db.close()
        return

    try:
        entry = AuditoriaLog(
            restaurante_id=get_tenant() or 1,
            usuario_id=usuario_id,
            usuario_nombre=usuario_nombre,
            rol=rol,
            modulo=modulo,
            accion=accion,
            detalles=detalles,
        )
        db.add(entry)
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()
