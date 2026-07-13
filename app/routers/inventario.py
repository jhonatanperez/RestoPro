import io
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.deps import get_db, RoleChecker
from app.models import InventarioProducto, InventarioLote, InventarioMerma, Usuario
from app.schemas import InventarioProductoResponse, MermaCreate, MermaResponse
from app.tenant import get_tenant
from app.utils.auditoria import registrar_log


class StockUpdateRequest(BaseModel):
    cantidad_agregar: float = Field(..., gt=0, description="Cantidad a agregar al stock actual")
    stock_minimo: float | None = Field(None, ge=0, description="Nuevo stock mínimo (opcional)")


class RetiroRequest(BaseModel):
    producto_id: int
    cantidad_retirar: float = Field(..., gt=0)
    motivo: str = Field(default="Retiro manual", max_length=255)


class InventarioProductoCreate(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=255)
    stock_total: float = Field(0.0, ge=0)
    stock_minimo: float = Field(0.0, ge=0)
    unidad_medida: str = Field("UND", max_length=5)
    ubicacion: str | None = None
    categoria: str | None = None
    fecha_vencimiento: date | None = None


router = APIRouter(
    prefix="/api/v1/inventario",
    tags=["Inventario y Mermas"],
)

puede_gestionar = RoleChecker(["Propietario", "Administrador", "Cajero", "Cocinero"])
admin_only = RoleChecker(["Propietario", "Administrador"])

# ── Helpers para carga masiva ──

COLUMNAS_ESPERADAS = {
    "nombre": {"db": "nombre", "aliases": []},
    "stock_total": {"db": "stock_total", "aliases": []},
    "stock_minimo_alerta": {"db": "stock_minimo", "aliases": ["stock_minimo", "stock_min"]},
    "unidad_medida": {"db": "unidad_medida", "aliases": []},
    "ubicacion": {"db": "ubicacion", "aliases": []},
    "categoria": {"db": "categoria", "aliases": []},
    "fecha_vencimiento": {"db": "fecha_vencimiento", "aliases": []},
}

UNIDADES_VALIDAS = {"KG", "LB", "L", "UND"}
MAPA_UNIDADES = {
    "kilos": "KG", "kilogramo": "KG", "kilogramos": "KG",
    "kilo": "KG", "kg": "KG",
    "libras": "LB", "libra": "LB", "lb": "LB",
    "litros": "L", "litro": "L", "l": "L",
    "unidades": "UND", "unidad": "UND", "und": "UND",
    "piezas": "UND", "pieza": "UND",
}


def _normalizar_unidad_medida(raw: str, fila_idx: int) -> tuple[str, str | None]:
    limpio = raw.strip().lower()
    if limpio in MAPA_UNIDADES:
        return MAPA_UNIDADES[limpio], None
    if limpio.upper() in UNIDADES_VALIDAS:
        return limpio.upper(), None
    return "UND", f"Fila {fila_idx}: unidad de medida '{raw}' no reconocida, se asignó 'UND'"


def _parsear_fecha_vencimiento(raw, fila_idx: int, nombre_producto: str) -> tuple[date | None, str | None]:
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        fecha_sugerida = date.today() + timedelta(days=7)
        return fecha_sugerida, f"Fila {fila_idx} ('{nombre_producto}'): fecha de vencimiento vacía, se asignó {fecha_sugerida.isoformat()}"

    try:
        import pandas as pd
        parsed = pd.to_datetime(raw, errors="coerce")
        if pd.isna(parsed):
            fecha_sugerida = date.today() + timedelta(days=7)
            return fecha_sugerida, f"Fila {fila_idx} ('{nombre_producto}'): fecha inválida '{raw}', se asignó {fecha_sugerida.isoformat()}"
        return parsed.date(), None
    except Exception:
        fecha_sugerida = date.today() + timedelta(days=7)
        return fecha_sugerida, f"Fila {fila_idx} ('{nombre_producto}'): error al parsear fecha '{raw}', se asignó {fecha_sugerida.isoformat()}"


def _try_read_excel(content: bytes) -> list[dict] | None:
    try:
        import pandas as pd
        df = pd.read_excel(io.BytesIO(content))
        df.columns = df.columns.str.strip().str.lower()
        return df.to_dict(orient="records")
    except Exception:
        return None


def _try_read_csv(content: bytes) -> list[dict] | None:
    try:
        import pandas as pd
        df = pd.read_csv(io.StringIO(content.decode("utf-8-sig")))
        df.columns = df.columns.str.strip().str.lower()
        return df.to_dict(orient="records")
    except Exception:
        return None


def _generar_plantilla_excel() -> io.BytesIO:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.worksheet.datavalidation import DataValidation

    wb = Workbook()
    ws = wb.active
    ws.title = "Inventario"

    headers = ["nombre", "stock_total", "stock_min", "unidad_medida", "ubicacion", "categoria", "fecha_vencimiento"]
    header_fill = PatternFill(start_color="4F46E5", end_color="4F46E5", fill_type="solid")
    header_font = Font(name="Calibri", bold=True, color="FFFFFF", size=11)
    thin_border = Border(
        left=Side(style="thin", color="D1D5DB"),
        right=Side(style="thin", color="D1D5DB"),
        top=Side(style="thin", color="D1D5DB"),
        bottom=Side(style="thin", color="D1D5DB"),
    )

    for col_idx, h in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_idx, value=h)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = thin_border

    ws.column_dimensions["A"].width = 28
    ws.column_dimensions["B"].width = 14
    ws.column_dimensions["C"].width = 13
    ws.column_dimensions["D"].width = 18
    ws.column_dimensions["E"].width = 20
    ws.column_dimensions["F"].width = 16
    ws.column_dimensions["G"].width = 20

    example = ["Ejemplo Tomate", 0, 0, "KG", "Estante A", "Verduras", date(2026, 7, 30)]
    for col_idx, val in enumerate(example, start=1):
        cell = ws.cell(row=2, column=col_idx, value=val)
        if col_idx == 7:
            cell.number_format = "YYYY-MM-DD"
        cell.font = Font(name="Calibri", color="9CA3AF", italic=True, size=11)
        cell.border = thin_border

    dv_unidad = DataValidation(
        type="list",
        formula1='"KG,LB,L,UND"',
        allow_blank=True,
    )
    dv_unidad.error = "Solo se permite: KG, LB, L, UND"
    dv_unidad.errorTitle = "Unidad inválida"
    dv_unidad.prompt = "Seleccioná una unidad de medida"
    dv_unidad.promptTitle = "Unidad de medida"
    ws.add_data_validation(dv_unidad)
    dv_unidad.add("D2:D200")

    dv_categoria = DataValidation(
        type="list",
        formula1='"Verduras,Frutas,Carnes,Granos,Lácteos"',
        allow_blank=True,
    )
    dv_categoria.error = "Por favor, selecciona una categoría válida de la lista."
    dv_categoria.errorTitle = "Categoría Inválida"
    dv_categoria.prompt = "Selecciona una categoría para este insumo"
    dv_categoria.promptTitle = "Categoría"
    ws.add_data_validation(dv_categoria)
    dv_categoria.add("F2:F200")

    dv_fecha = DataValidation(
        type="date",
        allow_blank=True,
        formula1="DATE(2025,1,1)",
        formula2="DATE(2035,12,31)",
    )
    dv_fecha.error = "Ingresá una fecha válida (AAAA-MM-DD)"
    dv_fecha.errorTitle = "Fecha inválida"
    dv_fecha.prompt = "Seleccioná una fecha de vencimiento"
    dv_fecha.promptTitle = "Fecha de vencimiento"
    ws.add_data_validation(dv_fecha)
    dv_fecha.add("G2:G200")

    for row in range(2, 201):
        ws.cell(row=row, column=7).number_format = "YYYY-MM-DD"

    ejemplo_fill = PatternFill(start_color="F3F4F6", end_color="F3F4F6", fill_type="solid")
    for col_idx in range(1, len(headers) + 1):
        ws.cell(row=2, column=col_idx).fill = ejemplo_fill

    ws.auto_filter.ref = f"A1:G200"
    ws.freeze_panes = "A2"

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer


# ── Endpoints CRUD ──

@router.get(
    "/productos",
    response_model=list[InventarioProductoResponse],
    summary="Listar productos del inventario",
)
def listar_productos(
    db: Session = Depends(get_db),
    _payload: dict = Depends(puede_gestionar),
):
    tenant_id = get_tenant()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant no identificado")
    return db.query(InventarioProducto).filter(InventarioProducto.restaurante_id == tenant_id).all()


@router.post(
    "/productos",
    response_model=InventarioProductoResponse,
    status_code=201,
    summary="Crear un producto nuevo en el inventario",
)
def crear_producto(
    data: InventarioProductoCreate,
    payload: dict = Depends(puede_gestionar),
    db: Session = Depends(get_db),
):
    tenant_id = get_tenant()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant no identificado")

    producto = InventarioProducto(
        restaurante_id=tenant_id,
        nombre=data.nombre,
        stock_total=data.stock_total,
        stock_minimo=data.stock_minimo,
        unidad_medida=data.unidad_medida,
        ubicacion=data.ubicacion,
        categoria=data.categoria,
        fecha_vencimiento=data.fecha_vencimiento,
    )
    db.add(producto)
    db.flush()

    lote = InventarioLote(
        restaurante_id=tenant_id,
        producto_id=producto.id,
        cantidad_lote=data.stock_total,
        fecha_vencimiento=data.fecha_vencimiento,
    )
    db.add(lote)

    usuario = db.get(Usuario, payload["id_usuario"])
    registrar_log(
        db=db,
        usuario_id=payload["id_usuario"],
        usuario_nombre=usuario.nombre if usuario else "Desconocido",
        rol=payload.get("nombre_rol", ""),
        modulo="Inventario",
        accion=f"Crear producto '{data.nombre}' en inventario",
        detalles=f"Stock: {data.stock_total} {data.unidad_medida}, Mín: {data.stock_minimo}, Categoría: {data.categoria}",
    )

    db.commit()
    db.refresh(producto)
    return producto


@router.put(
    "/productos/{producto_id}/stock",
    response_model=InventarioProductoResponse,
    summary="Agregar stock a un producto del inventario",
)
def agregar_stock(
    producto_id: int,
    data: StockUpdateRequest,
    payload: dict = Depends(puede_gestionar),
    db: Session = Depends(get_db),
):
    producto = db.get(InventarioProducto, producto_id)
    if not producto:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Producto de inventario no encontrado",
        )

    producto.stock_total += data.cantidad_agregar
    if data.stock_minimo is not None:
        producto.stock_minimo = data.stock_minimo

    usuario = db.get(Usuario, payload["id_usuario"])
    registrar_log(
        db=db,
        usuario_id=payload["id_usuario"],
        usuario_nombre=usuario.nombre if usuario else "Desconocido",
        rol=payload.get("nombre_rol", ""),
        modulo="Inventario",
        accion=f"Agregar {data.cantidad_agregar} al stock de '{producto.nombre}'",
        detalles=f"Stock anterior: {producto.stock_total - data.cantidad_agregar}, Nuevo stock: {producto.stock_total}",
    )

    db.commit()
    db.refresh(producto)
    return producto


@router.post(
    "/retirar",
    response_model=InventarioProductoResponse,
    summary="Retirar insumos del inventario (reduce stock)",
)
def retirar_insumo(
    data: RetiroRequest,
    payload: dict = Depends(puede_gestionar),
    db: Session = Depends(get_db),
):
    producto = db.get(InventarioProducto, data.producto_id)
    if not producto:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Producto no encontrado")

    if producto.stock_total < data.cantidad_retirar:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Stock insuficiente. Disponible: {producto.stock_total}, solicitado: {data.cantidad_retirar}",
        )

    producto.stock_total -= data.cantidad_retirar

    usuario = db.get(Usuario, payload["id_usuario"])
    registrar_log(
        db=db,
        usuario_id=payload["id_usuario"],
        usuario_nombre=usuario.nombre if usuario else "Desconocido",
        rol=payload.get("nombre_rol", ""),
        modulo="Inventario",
        accion=f"Retirar {data.cantidad_retirar} de '{producto.nombre}'",
        detalles=f"Motivo: {data.motivo}. Stock restante: {producto.stock_total}",
    )

    db.commit()
    db.refresh(producto)
    return producto


@router.post(
    "/merma",
    response_model=MermaResponse,
    status_code=201,
    summary="Registrar merma (pérdida de insumo)",
)
def registrar_merma(
    data: MermaCreate,
    payload: dict = Depends(puede_gestionar),
    db: Session = Depends(get_db),
):
    producto = db.get(InventarioProducto, data.producto_id)
    if not producto:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Producto de inventario no encontrado",
        )

    if producto.stock_total < data.cantidad_perdida:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Stock insuficiente. Disponible: {producto.stock_total}, solicitado: {data.cantidad_perdida}",
        )

    usuario = db.get(Usuario, payload["id_usuario"])

    producto.stock_total -= data.cantidad_perdida
    db.flush()

    merma = InventarioMerma(
        producto_id=data.producto_id,
        cantidad_perdida=data.cantidad_perdida,
        motivo=data.motivo,
        usuario_id=payload["id_usuario"],
    )
    db.add(merma)
    db.flush()

    registrar_log(
        db=db,
        usuario_id=payload["id_usuario"],
        usuario_nombre=usuario.nombre if usuario else "Desconocido",
        rol=payload.get("nombre_rol", ""),
        modulo="Inventario",
        accion=f"Reportar merma de {data.cantidad_perdida} del producto '{producto.nombre}'",
        detalles=f"Motivo: {data.motivo}. Stock restante: {producto.stock_total}",
    )

    db.commit()
    db.refresh(merma)
    return merma


@router.delete(
    "/productos/{producto_id}",
    status_code=200,
    summary="Eliminar un producto del inventario",
)
def eliminar_producto(
    producto_id: int,
    payload: dict = Depends(admin_only),
    db: Session = Depends(get_db),
):
    producto = db.get(InventarioProducto, producto_id)
    if not producto:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Producto de inventario no encontrado",
        )

    usuario = db.get(Usuario, payload["id_usuario"])
    nombre_producto = producto.nombre

    db.query(InventarioMerma).filter(InventarioMerma.producto_id == producto_id).delete()
    db.delete(producto)
    db.flush()

    registrar_log(
        db=db,
        usuario_id=payload["id_usuario"],
        usuario_nombre=usuario.nombre if usuario else "Desconocido",
        rol=payload.get("nombre_rol", ""),
        modulo="Inventario",
        accion=f"Eliminar producto '{nombre_producto}' del inventario",
        detalles=f"ID: {producto_id}",
    )

    db.commit()
    return {"mensaje": f"Producto '{nombre_producto}' eliminado del inventario"}


@router.get(
    "/mermas",
    response_model=list[MermaResponse],
    summary="Listar registros de mermas",
)
def listar_mermas(
    db: Session = Depends(get_db),
    _payload: dict = Depends(admin_only),
):
    return db.query(InventarioMerma).order_by(InventarioMerma.fecha_registro.desc()).all()


# ── Endpoints de carga masiva ──

@router.get("/plantilla")
@router.get("/descargar-plantilla")
def descargar_plantilla(
    _payload: dict = Depends(admin_only),
):
    from fastapi.responses import StreamingResponse

    buffer = _generar_plantilla_excel()
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=plantilla_inventario.xlsx"},
    )


@router.post(
    "/cargar-excel",
    status_code=201,
    summary="Cargar productos al inventario desde archivo Excel/CSV",
)
async def cargar_excel(
    file: UploadFile = File(...),
    payload: dict = Depends(admin_only),
    db: Session = Depends(get_db),
):
    tenant_id = get_tenant()
    if not tenant_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tenant no identificado")

    ext = (file.filename or "").rsplit(".", 1)[-1].lower() if file.filename else ""
    if ext not in ("xlsx", "xls", "csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato no soportado. Subí un archivo .xlsx, .xls o .csv",
        )

    raw = await file.read()
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo está vacío",
        )

    filas = _try_read_excel(raw) if ext != "csv" else _try_read_csv(raw)
    if filas is None:
        filas = _try_read_csv(raw)
    if filas is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo leer el archivo. Asegurate de que sea un Excel o CSV válido",
        )

    col_map = {}
    for nombre_amigable, cfg in COLUMNAS_ESPERADAS.items():
        db_name = cfg["db"]
        if nombre_amigable in (filas[0] if filas else {}):
            col_map[db_name] = nombre_amigable
        elif db_name in (filas[0] if filas else {}):
            col_map[db_name] = db_name
        else:
            for alias in cfg.get("aliases", []):
                if alias in (filas[0] if filas else {}):
                    col_map[db_name] = alias
                    break

    exitosos = 0
    errores = []
    productos_con_lotes = []

    def _val(col_db: str, default=""):
        key = col_map.get(col_db) or col_db
        return fila.get(key) if key in fila else default

    for idx, fila in enumerate(filas, start=2):
        nombre_raw = str(_val("nombre") or "").strip()
        if not nombre_raw:
            errores.append(f"Fila {idx}: falta el nombre del producto")
            continue

        try:
            stock_total = float(_val("stock_total") or 0)
        except (ValueError, TypeError):
            stock_total = 0.0

        try:
            stock_minimo_val = _val("stock_minimo")
            stock_minimo = float(stock_minimo_val) if stock_minimo_val is not None else 0.0
        except (ValueError, TypeError):
            errores.append(f"Fila {idx} ('{nombre_raw}'): valor inválido en 'stock_minimo_alerta'")
            continue

        unidad_raw = str(_val("unidad_medida") or "").strip()
        if unidad_raw:
            unidad_medida, warning_unidad = _normalizar_unidad_medida(unidad_raw, idx)
            if warning_unidad:
                errores.append(warning_unidad)
        else:
            unidad_medida = "UND"
            errores.append(f"Fila {idx} ('{nombre_raw}'): sin unidad de medida, se asignó 'UND'")

        ubicacion = str(_val("ubicacion") or "").strip() or None
        categoria = str(_val("categoria") or "").strip() or None

        fecha_raw = _val("fecha_vencimiento")
        fecha_vencimiento, warning_fecha = _parsear_fecha_vencimiento(fecha_raw, idx, nombre_raw)
        if warning_fecha:
            errores.append(warning_fecha)

        productos_con_lotes.append({
            "producto": InventarioProducto(
                restaurante_id=tenant_id,
                nombre=nombre_raw,
                stock_total=stock_total,
                stock_minimo=stock_minimo,
                unidad_medida=unidad_medida,
                ubicacion=ubicacion,
                categoria=categoria,
                fecha_vencimiento=fecha_vencimiento,
            ),
            "lote": InventarioLote(
                restaurante_id=tenant_id,
                cantidad_lote=stock_total,
                fecha_vencimiento=fecha_vencimiento,
            ),
        })
        exitosos += 1

    if not productos_con_lotes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se pudo importar ningún producto. Revisá el archivo e intentá de nuevo",
        )

    try:
        for item in productos_con_lotes:
            db.add(item["producto"])
            db.flush()
            item["lote"].producto_id = item["producto"].id
            db.add(item["lote"])
        db.commit()
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al guardar los productos en la base de datos: {str(e)}",
        )

    usuario = db.get(Usuario, payload["id_usuario"])
    registrar_log(
        db=db,
        usuario_id=payload["id_usuario"],
        usuario_nombre=usuario.nombre if usuario else "Desconocido",
        rol=payload.get("nombre_rol", ""),
        modulo="Inventario",
        accion=f"Carga masiva de {exitosos} producto(s) desde archivo Excel",
        detalles=f"Archivo: {file.filename}. Errores: {len(errores)} filas con problemas." if errores else f"Archivo: {file.filename}. Sin errores.",
    )

    return {
        "mensaje": f"Se importaron {exitosos} producto(s) correctamente",
        "importados": exitosos,
        "errores": errores,
        "total_errores": len(errores),
    }
