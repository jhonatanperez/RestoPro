import logging
from collections import defaultdict
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.deps import get_db, get_current_active_user, RoleChecker
from app.schemas import (
    CajaApertura, CajaCierre, CajaResponse,
    FacturaCreate, FacturaParcialCreate, FacturaResponse,
    MetodoPagoDetalle, ReporteResponse,
)
from app.services import abrir_caja, cerrar_caja, procesar_factura, procesar_factura_parcial, get_factura
from app.dian_service import enviar_factura_dian
from app.models import Pedido, Mesa, Factura
from app.websocket_manager import manager
from app.utils.auditoria import registrar_log

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/v1",
    tags=["Facturación y Caja"],
)

cajero_admin = RoleChecker(["Propietario", "Administrador", "Cajero"])


@router.post("/caja/apertura", response_model=CajaResponse, status_code=201, summary="Abrir caja del turno")
def apertura_caja(
    data: CajaApertura,
    db: Session = Depends(get_db),
    payload: dict = Depends(cajero_admin),
):
    result = abrir_caja(db, data, payload["id_usuario"], payload.get("restaurante_id"))
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Caja", "Abrir caja",
                  f"Monto inicial: ${data.monto_inicial:,.0f}")
    return result


@router.post("/caja/cierre", response_model=CajaResponse, summary="Cerrar caja del turno")
def cierre_caja(
    data: CajaCierre,
    db: Session = Depends(get_db),
    payload: dict = Depends(cajero_admin),
):
    result = cerrar_caja(db, data, payload["id_usuario"])
    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Caja", "Cerrar caja",
                  f"Total efectivo: ${data.total_efectivo:,.0f}")
    return result


@router.post("/facturas/procesar", response_model=FacturaResponse, status_code=201, summary="Procesar pago y generar factura")
async def procesar(
    data: FacturaCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(cajero_admin),
):
    factura = procesar_factura(db, data, payload["id_usuario"])
    pedido = db.get(Pedido, data.pedido_id)

    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Facturación", f"Procesar factura Pedido #{data.pedido_id}",
                  f"Nº Factura: {factura.numero_factura}, Subtotal: ${factura.subtotal:,.0f}, Impuestos: ${factura.impuestos:,.0f}, Total: ${factura.total:,.0f}, Método: {factura.metodo_pago}")

    # --- DIAN: Facturación Electrónica ---
    dian_data = {
        "id": factura.id,
        "numero_factura": factura.numero_factura,
        "subtotal": factura.subtotal,
        "impuestos": factura.impuestos,
        "total": factura.total,
        "metodo_pago": factura.metodo_pago,
        "fecha_emision": factura.fecha_emision.isoformat() if factura.fecha_emision else None,
        "detalles": [
            {"producto": d.producto, "cantidad": d.cantidad, "precio_unitario": d.precio_unitario}
            for d in pedido.detalles
        ],
    }
    if data.nit:
        dian_data["nit"] = data.nit
    if data.razon_social:
        dian_data["razon_social"] = data.razon_social

    try:
        dian_result = await enviar_factura_dian(dian_data, factura.restaurante_id)
        factura.cufe = dian_result["cufe"]
        factura.qr_url = dian_result["qr_url"]
        factura.dian_status = dian_result["dian_status"]
        db.commit()
        db.refresh(factura)
        logger.info("DIAN: factura %s actualizada con CUFE %s", factura.numero_factura, factura.cufe)
    except Exception as exc:
        logger.error("DIAN: error al actualizar factura %s: %s", factura.numero_factura, exc)

    await manager.send_personal({
        "type": "factura_generada",
        "title": "🧾 Factura Generada",
        "message": f"Factura {factura.numero_factura} — {pedido.mesa} — Total: ${factura.total:,.0f}",
        "data": {
            "factura_id": factura.id,
            "numero_factura": factura.numero_factura,
            "pedido_id": data.pedido_id,
            "total": factura.total,
            "cufe": factura.cufe,
            "dian_status": factura.dian_status,
        },
    }, pedido.usuario_id)

    if pedido.mesa_id:
        mesa = db.get(Mesa, pedido.mesa_id)
        if mesa:
            await manager.broadcast_to_role({
                "type": "mesa_sucia",
                "title": "🧹 Mesa para Limpiar",
                "message": f"Mesa #{mesa.numero_mesa} necesita limpieza para un nuevo cliente.",
                "data": {
                    "mesa_id": mesa.id,
                    "numero_mesa": mesa.numero_mesa,
                },
            }, "Mesero")

    return factura


@router.post("/facturas/parcial", response_model=FacturaResponse, status_code=201, summary="Facturar ítems seleccionados (pago parcial)")
async def procesar_parcial(
    data: FacturaParcialCreate,
    db: Session = Depends(get_db),
    payload: dict = Depends(cajero_admin),
):
    factura = procesar_factura_parcial(db, data, payload["id_usuario"])
    pedido = db.get(Pedido, data.pedido_id)

    seleccionados = []
    for item in data.items:
        for d in pedido.detalles:
            if d.id == item.detalle_id:
                seleccionados.append(f"{d.producto} x{item.cantidad}")
                break

    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Facturación", f"Factura parcial Pedido #{data.pedido_id}",
                  f"Nº Factura: {factura.numero_factura}, Total: ${factura.total:,.0f}, Método: {factura.metodo_pago}, Ítems: {', '.join(seleccionados)}")

    return factura


@router.get("/facturacion/reporte", response_model=ReporteResponse, summary="Reporte de ventas por rango")
def reporte_ventas(
    rango: str = Query("dia", pattern=r"^(dia|semana|mes)$"),
    db: Session = Depends(get_db),
    payload: dict = Depends(cajero_admin),
):
    restaurante_id = payload.get("restaurante_id")
    now = datetime.utcnow()

    if rango == "dia":
        fecha_inicio = now.replace(hour=0, minute=0, second=0, microsecond=0)
    elif rango == "semana":
        fecha_inicio = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    elif rango == "mes":
        fecha_inicio = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    else:
        fecha_inicio = now.replace(hour=0, minute=0, second=0, microsecond=0)

    facturas = db.query(Factura).filter(
        Factura.restaurante_id == restaurante_id,
        Factura.fecha_emision >= fecha_inicio,
        Factura.fecha_emision <= now,
    ).order_by(Factura.fecha_emision.desc()).all()

    total_bruto = sum(f.subtotal for f in facturas)
    total_impuestos = sum(f.impuestos for f in facturas)
    total_propinas = sum(f.propina for f in facturas)
    total_neto = sum(f.total for f in facturas)

    metodos: dict[str, dict] = defaultdict(lambda: {"total": 0.0, "cantidad": 0})
    for f in facturas:
        metodos[f.metodo_pago]["total"] += f.total
        metodos[f.metodo_pago]["cantidad"] += 1

    metodo_labels = {
        "efectivo": "Efectivo",
        "tarjeta_debito": "Tarjeta Débito",
        "tarjeta_credito": "Tarjeta Crédito",
        "transferencia": "Transferencia",
    }

    desglose = [
        MetodoPagoDetalle(
            metodo=m,
            etiqueta=metodo_labels.get(m, m),
            total=d["total"],
            cantidad=d["cantidad"],
        )
        for m, d in sorted(metodos.items())
    ]

    registrar_log(db, payload.get("id_usuario"), payload.get("nombre"), payload.get("nombre_rol"),
                  "Facturación", f"Reporte de ventas ({rango})",
                  f"Facturas: {len(facturas)}, Bruto: ${total_bruto:,.0f}, Neto: ${total_neto:,.0f}")

    return ReporteResponse(
        rango=rango,
        fecha_inicio=fecha_inicio,
        fecha_fin=now,
        total_bruto=total_bruto,
        total_impuestos=total_impuestos,
        total_propinas=total_propinas,
        total_neto=total_neto,
        total_facturas=len(facturas),
        desglose_metodos=desglose,
        facturas=facturas,
    )


@router.get("/facturas/{factura_id}", response_model=FacturaResponse, summary="Consultar detalle de factura")
def consultar_factura(
    factura_id: int,
    db: Session = Depends(get_db),
    _payload: dict = Depends(get_current_active_user),
):
    return get_factura(db, factura_id)
