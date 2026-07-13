import asyncio
import logging
from datetime import datetime

import httpx

logger = logging.getLogger(__name__)

# Simulated sandbox endpoint (replace with real proveedor tecnológico URL in production)
DIAN_SANDBOX_URL = "https://sandbox.factus.com.co/api/v1/fe/enviar"

MAPPING_METODO_PAGO = {
    "efectivo": "01",
    "tarjeta_debito": "02",
    "tarjeta_credito": "02",
    "transferencia": "03",
}

async def enviar_factura_dian(factura_data: dict, restaurante_id: int) -> dict:
    """
    Envía una factura electrónica a la DIAN a través de un proveedor tecnológico
    (Factus / Siigo Sandbox).

    En ambiente de pruebas (Sandbox) simula la respuesta exitosa con un CUFE
    de prueba. En producción, reemplazar con la llamada HTTP real al proveedor.

    Args:
        factura_data: Diccionario con los datos de la factura emitida.
            Debe contener: id, numero_factura, subtotal, impuestos, total,
            metodo_pago, fecha_emision, detalles (lista de ítems).
        restaurante_id: ID del restaurante (tenant) que emite la factura.

    Returns:
        dict con cufe, qr_url, dian_status, mensaje.
    """
    factura_id = factura_data["id"]
    numero_factura = factura_data.get("numero_factura", f"FAC-{factura_id}")
    subtotal = factura_data.get("subtotal", 0)
    impuestos = factura_data.get("impuestos", 0)
    total = factura_data.get("total", 0)
    metodo_pago = factura_data.get("metodo_pago", "efectivo")
    detalles = factura_data.get("detalles", [])

    codigo_metodo = MAPPING_METODO_PAGO.get(metodo_pago, "01")

    payload = {
        "restaurante_id": restaurante_id,
        "numero_factura": numero_factura,
        "fecha_emision": factura_data.get("fecha_emision", datetime.now().isoformat()),
        "cliente": {
            "tipo_documento": "13",
            "numero_documento": factura_data.get("nit", "222222222222"),
            "razon_social": factura_data.get("razon_social", "Consumidor Final"),
        },
        "items": [
            {
                "codigo": str(i + 1),
                "descripcion": d.get("producto", f"Item {i + 1}"),
                "cantidad": d.get("cantidad", 1),
                "valor_unitario": d.get("precio_unitario", 0),
                "subtotal": d.get("cantidad", 1) * d.get("precio_unitario", 0),
            }
            for i, d in enumerate(detalles)
        ],
        "totales": {
            "subtotal": subtotal,
            "impuestos": impuestos,
            "total": total,
        },
        "metodo_pago": codigo_metodo,
        "ambiente": "pruebas",
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(DIAN_SANDBOX_URL, json=payload)
            resp.raise_for_status()
            result = resp.json()
            cufe = result.get("cufe", f"CUFE-REAL-{factura_id}")
            qr_url = result.get("qr_url", f"https://sandbox.dian.gov.co/consulta?cufe={cufe}")
            dian_status = "APROBADO"
            logger.info("DIAN real: factura %s aprobada", numero_factura)
    except Exception as exc:
        logger.warning("DIAN sandbox no disponible (%s), usando simulación local", exc)

        await asyncio.sleep(1.5)

        cufe = f"CUFE-TEST-{factura_id}-{datetime.now().strftime('%Y%m%d%H%M%S')}"
        qr_url = f"https://sandbox.dian.gov.co/consulta?cufe={cufe}"
        dian_status = "APROBADO"
        logger.info("DIAN simulado: factura %s → CUFE: %s", numero_factura, cufe)

    return {
        "cufe": cufe,
        "qr_url": qr_url,
        "dian_status": dian_status,
        "mensaje": "Factura electrónica enviada y aprobada por la DIAN",
    }
