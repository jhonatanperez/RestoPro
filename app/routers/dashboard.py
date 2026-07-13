from datetime import datetime

from sqlalchemy import func
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.deps import get_db, RoleChecker
from app.models import Factura, DetallePedido, Pedido, InventarioProducto, InventarioMerma
from app.schemas import DashboardStatsResponse, TopProductoItem, AlertaStockItem

router = APIRouter(
    prefix="/api/v1/dashboard",
    tags=["Dashboard y Estadísticas"],
)

admin_only = RoleChecker(["Propietario", "Administrador"])


@router.get("/stats", response_model=DashboardStatsResponse, summary="Estadísticas en tiempo real del dashboard")
def dashboard_stats(
    db: Session = Depends(get_db),
    _payload: dict = Depends(admin_only),
):
    now = datetime.utcnow()
    inicio_mes = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    restaurante_id = _payload.get("restaurante_id")
    if not restaurante_id:
        from app.tenant import get_tenant
        restaurante_id = get_tenant()

    f_fecha = Factura.fecha_emision
    ventas_dia = db.query(func.coalesce(func.sum(Factura.total), 0)).filter(
        f_fecha >= inicio_mes, f_fecha <= now,
        Factura.restaurante_id == restaurante_id,
    ).scalar()

    ticket_promedio = db.query(func.coalesce(func.avg(Factura.total), 0)).filter(
        f_fecha >= inicio_mes, f_fecha <= now,
        Factura.restaurante_id == restaurante_id,
    ).scalar()

    m_fecha = InventarioMerma.fecha_registro
    perdidas_mermas = db.query(func.coalesce(func.sum(InventarioMerma.cantidad_perdida), 0)).filter(
        m_fecha >= inicio_mes, m_fecha <= now,
        InventarioMerma.restaurante_id == restaurante_id,
    ).scalar()

    p_fecha = Pedido.created_at
    total_pedidos = db.query(func.count(Pedido.id)).filter(
        p_fecha >= inicio_mes, p_fecha <= now,
        Pedido.restaurante_id == restaurante_id,
    ).scalar()

    total_efectivo = db.query(func.count(Factura.id)).filter(
        f_fecha >= inicio_mes, f_fecha <= now,
        Factura.metodo_pago == "efectivo",
        Factura.restaurante_id == restaurante_id,
    ).scalar()

    total_facturas_hoy = db.query(func.count(Factura.id)).filter(
        f_fecha >= inicio_mes, f_fecha <= now,
        Factura.restaurante_id == restaurante_id,
    ).scalar()

    pago_efectivo_pct = round((total_efectivo / total_facturas_hoy * 100), 1) if total_facturas_hoy else 0.0
    pago_digital_pct = round(100.0 - pago_efectivo_pct, 1) if total_facturas_hoy else 0.0

    top_rows = db.query(
        DetallePedido.producto,
        func.coalesce(func.sum(DetallePedido.cantidad), 0).label("vendidos"),
    ).filter(
        DetallePedido.fecha_adicion >= inicio_mes,
        DetallePedido.fecha_adicion <= now,
        DetallePedido.restaurante_id == restaurante_id,
    ).group_by(
        DetallePedido.producto,
    ).order_by(
        func.sum(DetallePedido.cantidad).desc(),
    ).limit(5).all()

    max_vendidos = top_rows[0].vendidos if top_rows else 1
    top_productos = [
        TopProductoItem(
            nombre=row.producto,
            vendidos=row.vendidos,
            porcentaje=round(row.vendidos / max_vendidos * 100, 1),
        )
        for row in top_rows
    ]

    alertas = db.query(InventarioProducto).filter(
        InventarioProducto.stock_total <= InventarioProducto.stock_minimo,
        InventarioProducto.restaurante_id == restaurante_id,
    ).all()

    alertas_stock = [
        AlertaStockItem(
            nombre=a.nombre,
            stock=a.stock_total,
            unidad=a.unidad_medida,
            minimo=a.stock_minimo,
        )
        for a in alertas
    ]

    return DashboardStatsResponse(
        ventas_dia=ventas_dia,
        ticket_promedio=round(ticket_promedio, 2),
        perdidas_mermas=perdidas_mermas,
        total_pedidos=total_pedidos,
        pago_efectivo_pct=pago_efectivo_pct,
        pago_digital_pct=pago_digital_pct,
        top_productos=top_productos,
        alertas_stock=alertas_stock,
    )
