from datetime import datetime, date
from typing import Literal

from pydantic import BaseModel, Field


class SetupAdminRequest(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=255, description="Nombre del administrador")
    username: str = Field(..., min_length=3, max_length=100, description="Nombre de usuario para login")
    email: str | None = Field(None, max_length=255, description="Correo electrónico")
    password: str = Field(..., min_length=6, max_length=128, description="Contraseña")


class SetupAdminResponse(BaseModel):
    id_usuario: int
    mensaje: str


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=100)
    password: str = Field(..., min_length=1)
    slug: str | None = Field(None, max_length=100, description="Slug del restaurante para validación cruzada")


class ModulosActivos(BaseModel):
    modulo_mesas: bool = False
    modulo_meseros_cocina: bool = False
    modulo_domicilios: bool = False
    modulo_fidelizacion_crm: bool = False
    modulo_pedidos: bool = False
    modulo_inventario: bool = False
    modulo_auditoria: bool = False
    modulo_facturacion: bool = False


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    id_usuario: int
    nombre: str
    nombre_rol: str
    is_super_admin: bool = False
    restaurante_id: int | None = None
    modulos_activos: ModulosActivos
    restaurant_nombre: str | None = None
    restaurant_logo_url: str | None = None
    slug: str | None = None


class ModulesResponse(BaseModel):
    id_restaurante: int
    modulos_activos: ModulosActivos


class DetallePedidoResponse(BaseModel):
    id: int
    producto: str
    cantidad: int
    cantidad_pagada: int = 0
    precio_unitario: float
    notas: str | None
    estado_item: str = "EN_COCINA"
    fecha_adicion: datetime | None = None

    model_config = {"from_attributes": True}


class PedidoResponse(BaseModel):
    id: int
    restaurante_id: int
    mesa: str
    estado: str
    created_at: datetime
    updated_at: datetime
    detalles: list[DetallePedidoResponse]

    model_config = {"from_attributes": True}


class PedidosPaginatedResponse(BaseModel):
    items: list[PedidoResponse]
    total: int
    page: int
    size: int
    total_pages: int


class PedidoUpdateEstado(BaseModel):
    estado: str = Field(..., pattern=r"^(PENDIENTE|EN_PREPARACION|LISTO_PARA_ENTREGAR|ENTREGADO)$")


class UsuarioCreate(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=255)
    username: str = Field(..., min_length=3, max_length=100)
    email: str = Field(..., max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    rol: str = Field(..., pattern=r"^(Propietario|Administrador|Mesero|Cajero|Cocinero)$")


class UsuarioUpdate(BaseModel):
    nombre: str | None = Field(None, min_length=1, max_length=255)
    username: str | None = Field(None, min_length=3, max_length=100)
    email: str | None = Field(None, max_length=255)
    password: str | None = Field(None, min_length=6, max_length=128)
    activo: bool | None = None
    rol: str | None = Field(None, pattern=r"^(Propietario|Administrador|Mesero|Cajero|Cocinero)$")
    is_super_admin: bool | None = None


class UsuarioResponse(BaseModel):
    id: int
    restaurante_id: int | None = None
    nombre: str
    username: str
    email: str | None
    rol: str
    activo: bool
    is_super_admin: bool

    model_config = {"from_attributes": True}


class RestaurantePublicResponse(BaseModel):
    id: int
    nombre_comercial: str
    logo_url: str | None = None
    slug: str | None = None

    model_config = {"from_attributes": True}


class RestauranteCreate(BaseModel):
    nombre_comercial: str = Field(..., min_length=1, max_length=255)
    nit: str = Field(..., min_length=1, max_length=50)
    ciudad: str = Field(default="Pereira", max_length=100)
    slug: str | None = Field(None, min_length=2, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    modulo_mesas: bool = True
    modulo_meseros_cocina: bool = True
    modulo_domicilios: bool = False
    modulo_fidelizacion_crm: bool = False


class RestauranteUpdate(BaseModel):
    nombre_comercial: str | None = None
    nit: str | None = None
    ciudad: str | None = None
    activo: bool | None = None
    slug: str | None = Field(None, min_length=2, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    logo_url: str | None = None
    telefono: str | None = None
    direccion: str | None = None
    modulo_mesas: bool | None = None
    modulo_meseros_cocina: bool | None = None
    modulo_domicilios: bool | None = None
    modulo_fidelizacion_crm: bool | None = None


class RestaurantePerfilUpdate(BaseModel):
    nombre_comercial: str | None = Field(None, min_length=1, max_length=255)
    telefono: str | None = Field(None, max_length=50)
    direccion: str | None = Field(None, max_length=255)
    slug: str | None = Field(None, min_length=2, max_length=100, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class RestauranteResponse(BaseModel):
    id: int
    nombre_comercial: str
    nit: str
    ciudad: str
    fecha_registro: datetime
    activo: bool
    slug: str | None = None
    logo_url: str | None = None
    telefono: str | None = None
    direccion: str | None = None
    modulo_mesas: bool
    modulo_meseros_cocina: bool
    modulo_domicilios: bool
    modulo_fidelizacion_crm: bool
    mensualidad_total: int = 0

    model_config = {"from_attributes": True}


class AdminSuplantarResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    id_usuario: int
    nombre: str
    nombre_rol: str
    restaurante_id: int
    slug: str | None = None
    modulos_activos: ModulosActivos
    mensaje: str


class RestaurantePlanResponse(BaseModel):
    restaurante_id: int
    modulo_mesas: bool
    modulo_meseros_cocina: bool
    modulo_domicilios: bool
    modulo_fidelizacion_crm: bool
    modulo_pedidos: bool
    modulo_inventario: bool
    modulo_auditoria: bool
    modulo_facturacion: bool
    fecha_vencimiento: date | None

    model_config = {"from_attributes": True}


class RestaurantePlanUpdate(BaseModel):
    modulo_mesas: bool | None = None
    modulo_meseros_cocina: bool | None = None
    modulo_domicilios: bool | None = None
    modulo_fidelizacion_crm: bool | None = None
    modulo_pedidos: bool | None = None
    modulo_inventario: bool | None = None
    modulo_auditoria: bool | None = None
    modulo_facturacion: bool | None = None
    fecha_vencimiento: date | None = None


class TopClienteItem(BaseModel):
    restaurante_id: int
    nombre: str
    total_ingresos: float
    total_facturas: int


class TopUsuariosItem(BaseModel):
    restaurante_id: int
    nombre: str
    total_usuarios: int


class PlanProximoVencer(BaseModel):
    restaurante_id: int
    nombre: str
    fecha_vencimiento: date
    dias_restantes: int


class SuperAdminDashboardResponse(BaseModel):
    total_restaurantes: int
    restaurantes_activos: int
    total_usuarios_plataforma: int
    ingresos_totales: float
    mejores_clientes: list[TopClienteItem]
    clientes_mas_usuarios: list[TopUsuariosItem]
    planes_proximos_vencer: list[PlanProximoVencer]
    restaurantes_sin_plan: int


class AdminCreateRequest(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=255, description="Nombre del administrador")
    username: str = Field(..., min_length=3, max_length=100, description="Nombre de usuario para login")
    email: str | None = Field(None, max_length=255, description="Correo electrónico")
    password: str = Field(..., min_length=6, max_length=128, description="Contraseña")


class AdminCreateResponse(BaseModel):
    id: int
    restaurante_id: int
    nombre: str
    username: str
    email: str | None
    rol: str
    activo: bool
    mensaje: str


class CajaApertura(BaseModel):
    monto_inicial: float = Field(default=0.0, ge=0)


class CajaCierre(BaseModel):
    monto_final_real: float = Field(..., ge=0)


class CajaResponse(BaseModel):
    id: int
    usuario_id: int
    fecha_apertura: datetime
    fecha_cierre: datetime | None
    monto_inicial: float
    monto_final_calculado: float | None
    monto_final_real: float | None
    estado: str

    model_config = {"from_attributes": True}


class FacturaCreate(BaseModel):
    pedido_id: int = Field(..., ge=1)
    metodo_pago: str = Field(..., pattern=r"^(efectivo|tarjeta_debito|tarjeta_credito|transferencia)$")
    impuestos: float = Field(default=0.0, ge=0)
    propina: float = Field(default=0.0, ge=0)
    descuento: float = Field(default=0.0, ge=0)
    nit: str | None = Field(None, max_length=50)
    razon_social: str | None = Field(None, max_length=255)
    cliente_id: int | None = Field(None, ge=1, description="ID del cliente para aplicar descuento")
    bono_bienvenida: bool = Field(default=False, description="Aplicar 15% descuento de bienvenida")


class ItemParcial(BaseModel):
    detalle_id: int = Field(..., ge=1, description="ID del detalle del pedido")
    cantidad: int = Field(..., ge=1, description="Cantidad a pagar de este ítem")


class FacturaParcialCreate(BaseModel):
    pedido_id: int = Field(..., ge=1)
    items: list[ItemParcial] = Field(..., min_length=1, description="Ítems a facturar")
    metodo_pago: str = Field(..., pattern=r"^(efectivo|tarjeta_debito|tarjeta_credito|transferencia)$")
    impuestos: float = Field(default=0.0, ge=0)
    propina: float = Field(default=0.0, ge=0)
    descuento: float = Field(default=0.0, ge=0)
    nit: str | None = Field(None, max_length=50)
    razon_social: str | None = Field(None, max_length=255)
    cliente_id: int | None = Field(None, ge=1, description="ID del cliente para aplicar descuento")
    bono_bienvenida: bool = Field(default=False, description="Aplicar 15% descuento de bienvenida")


class FacturaResponse(BaseModel):
    id: int
    numero_factura: str
    pedido_id: int
    subtotal: float
    impuestos: float
    propina: float
    descuento: float
    total: float
    metodo_pago: str
    fecha_emision: datetime
    caja_id: int
    cufe: str | None = None
    qr_url: str | None = None
    dian_status: str = "PENDIENTE"
    cliente_id: int | None = None

    model_config = {"from_attributes": True}


class CategoriaMenuCreate(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=100)
    descripcion: str | None = Field(None, max_length=255)


class CategoriaMenuUpdate(BaseModel):
    nombre: str | None = Field(None, min_length=1, max_length=100)
    descripcion: str | None = Field(None, max_length=255)


class CategoriaMenuResponse(BaseModel):
    id: int
    nombre: str
    descripcion: str | None

    model_config = {"from_attributes": True}


class ProductoGestionResponse(BaseModel):
    id: int
    categoria_id: int
    categoria_nombre: str
    restaurante_id: int
    nombre: str
    descripcion: str | None
    precio: float
    disponible: bool

    model_config = {"from_attributes": True}


class CategoriaConProductosResponse(BaseModel):
    id: int
    nombre: str
    descripcion: str | None
    productos: list[ProductoGestionResponse]

    model_config = {"from_attributes": True}


class ProductoCreate(BaseModel):
    categoria_id: int = Field(..., ge=1)
    nombre: str = Field(..., min_length=1, max_length=255)
    descripcion: str | None = Field(None, max_length=500)
    precio: float = Field(..., ge=0)
    disponible: bool = Field(default=True)


class ProductoUpdate(BaseModel):
    categoria_id: int | None = Field(None, ge=1)
    nombre: str | None = Field(None, min_length=1, max_length=255)
    descripcion: str | None = Field(None, max_length=500)
    precio: float | None = Field(None, ge=0)
    disponible: bool | None = None


class ProductoResponse(BaseModel):
    id: int
    categoria_id: int
    restaurante_id: int
    nombre: str
    descripcion: str | None
    precio: float
    disponible: bool

    model_config = {"from_attributes": True}


# ──────────────────────────────────────────
# Esquemas para Gestión de Mesas y Pedidos
# ──────────────────────────────────────────

class MesaCreate(BaseModel):
    numero_mesa: int = Field(..., ge=1, description="Número de mesa")


class MesaResponse(BaseModel):
    id: int
    numero_mesa: int
    estado: str

    model_config = {"from_attributes": True}


class ItemPedidoRequest(BaseModel):
    producto_id: int = Field(..., ge=1, description="ID del producto del menú")
    cantidad: int = Field(..., ge=1, description="Cantidad a ordenar")
    notas: str | None = Field(None, max_length=500, description="Notas para el producto (ej. sin cebolla, término medio)")


class RegistrarItemRequest(BaseModel):
    mesa_id: int = Field(..., ge=1, description="ID de la mesa física")
    usuario_id: int = Field(..., ge=1, description="ID del mesero que toma la orden")
    items: list[ItemPedidoRequest] = Field(..., min_length=1, description="Lista de productos a registrar")


class DetalleCuentaResponse(BaseModel):
    id: int
    producto_id: int | None
    producto: str
    cantidad: int
    precio_unitario: float
    subtotal: float
    notas: str | None
    estado_item: str
    fecha_adicion: datetime

    model_config = {"from_attributes": True}


class PedidoCuentaResponse(BaseModel):
    id: int
    mesa_id: int
    usuario_id: int
    estado: str
    estado_pedido: str
    total_acumulado: float
    fecha_creacion: datetime
    detalles: list[DetalleCuentaResponse]

    model_config = {"from_attributes": True}


class DetallePedidoUpdateEstado(BaseModel):
    estado_item: str = Field(..., pattern=r"^(EN_COCINA|ENTREGADO)$")


class ItemRegistradoResponse(BaseModel):
    item_id: int
    producto: str
    cantidad: int
    precio_unitario: float


class RegistrarItemResponse(BaseModel):
    pedido_id: int
    escenario: str
    mesa_id: int
    mesa_estado: str
    items_agregados: list[ItemRegistradoResponse]
    total_acumulado: float
    mensaje: str


class LiberarMesaResponse(BaseModel):
    mesa_id: int
    numero_mesa: int
    estado_anterior: str
    estado_nuevo: str
    mensaje: str


class AuditoriaLogCreate(BaseModel):
    usuario_nombre: str
    rol: str
    modulo: str
    accion: str
    detalles: str | None = None


class AuditoriaLogResponse(BaseModel):
    id: int
    usuario_id: int | None
    usuario_nombre: str
    rol: str
    modulo: str
    accion: str
    detalles: str | None
    fecha_registro: datetime

    model_config = {"from_attributes": True}


class AuditoriaLogPaginatedResponse(BaseModel):
    items: list[AuditoriaLogResponse]
    total: int
    page: int
    size: int
    total_pages: int


class InventarioProductoResponse(BaseModel):
    id: int
    nombre: str
    stock_total: float
    stock_minimo: float
    unidad_medida: str | None = "UND"
    ubicacion: str | None
    categoria: str | None
    fecha_vencimiento: date | None

    model_config = {"from_attributes": True}


class InventarioLoteResponse(BaseModel):
    id: int
    producto_id: int
    cantidad_lote: float
    fecha_vencimiento: date | None
    fecha_registro: str | None

    model_config = {"from_attributes": True}


class MermaCreate(BaseModel):
    producto_id: int
    cantidad_perdida: float
    motivo: str


class MermaResponse(BaseModel):
    id: int
    producto_id: int
    cantidad_perdida: float
    motivo: str
    usuario_id: int
    fecha_registro: datetime

    model_config = {"from_attributes": True}


class TopProductoItem(BaseModel):
    nombre: str
    vendidos: int
    porcentaje: float


class AlertaStockItem(BaseModel):
    nombre: str
    stock: float
    unidad: str
    minimo: float


class DashboardStatsResponse(BaseModel):
    ventas_dia: float
    ticket_promedio: float
    perdidas_mermas: float
    total_pedidos: int
    pago_efectivo_pct: float
    pago_digital_pct: float
    top_productos: list[TopProductoItem]
    alertas_stock: list[AlertaStockItem]


class SolicitudActivacionRequest(BaseModel):
    modulo: str = Field(..., min_length=1, max_length=50, description="Key del módulo a solicitar (modulo_inventario, modulo_auditoria, etc.)")
    mensaje: str | None = Field(None, max_length=500, description="Comentario opcional del propietario")


class SolicitudActivacionResponse(BaseModel):
    id: int
    restaurante_id: int
    restaurante_nombre: str = ""
    modulo_solicitado: str
    estado: str
    mensaje: str | None
    fecha_creacion: datetime
    fecha_atencion: datetime | None = None

    model_config = {"from_attributes": True}


class AlertaSistemaResponse(BaseModel):
    id: int
    restaurante_id: int | None = None
    restaurante_nombre: str = ""
    tipo: str
    mensaje: str
    modulo: str
    fecha_creacion: datetime

    model_config = {"from_attributes": True}


class GastoProveedorCreate(BaseModel):
    proveedor_nombre: str = Field(..., min_length=1, max_length=255)
    descripcion: str | None = Field(None, max_length=500)
    monto: float = Field(..., ge=0)
    fecha_gasto: datetime | None = None


class GastoProveedorResponse(BaseModel):
    id: int
    restaurante_id: int
    proveedor_nombre: str
    descripcion: str | None
    monto: float
    fecha_gasto: datetime

    model_config = {"from_attributes": True}


class CampanaCreate(BaseModel):
    nombre_campana: str = Field(..., min_length=1, max_length=255)
    porcentaje_descuento: float = Field(default=10.0, ge=1, le=90)
    fecha_inicio: date
    fecha_fin: date
    mensaje_difusion: str | None = Field(None, max_length=2000)
    esta_activa: bool = Field(default=False)


class CampanaUpdate(BaseModel):
    nombre_campana: str | None = Field(None, min_length=1, max_length=255)
    porcentaje_descuento: float | None = Field(None, ge=1, le=90)
    fecha_inicio: date | None = None
    fecha_fin: date | None = None
    mensaje_difusion: str | None = Field(None, max_length=2000)
    esta_activa: bool | None = None


class CampanaResponse(BaseModel):
    id: int
    nombre_campana: str
    esta_activa: bool
    porcentaje_descuento: float
    fecha_inicio: date
    fecha_fin: date
    mensaje_difusion: str | None = None
    fecha_creacion: datetime

    model_config = {"from_attributes": True}


class ClienteCreate(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=255)
    telefono: str | None = Field(None, max_length=50)
    email: str | None = Field(None, max_length=255)
    fecha_nacimiento: date | None = None
    perfil_usuario: Literal["ESTUDIANTE", "OFICINISTA", "INDEPENDIENTE", "CORPORATIVO", "OTRO"] | None = None
    preferencia_consumo: Literal["COMIDA", "CAFE_POSTRES", "LICORES_COCTELERIA", "RUMBAS_EVENTOS"] | None = None
    acompanante_habitual: Literal["AMIGOS", "PAREJA", "FAMILIA", "SOLO"] | None = None


class ClienteResponse(BaseModel):
    id: int
    nombre: str
    telefono: str | None = None
    email: str | None = None
    fecha_nacimiento: date | None = None
    fecha_registro: datetime
    activo: bool
    bono_bienvenida_redimido: bool = False
    codigo_bono: str | None = None
    perfil_usuario: str | None = None
    preferencia_consumo: str | None = None
    acompanante_habitual: str | None = None

    model_config = {"from_attributes": True}


class ClienteRegistroQR(BaseModel):
    restaurante_slug: str = Field(..., min_length=1, max_length=100)
    nombre: str = Field(..., min_length=1, max_length=255)
    telefono: str = Field(..., min_length=3, max_length=50)
    fecha_nacimiento: date
    perfil_usuario: Literal["ESTUDIANTE", "OFICINISTA", "INDEPENDIENTE", "CORPORATIVO", "OTRO"] | None = None
    preferencia_consumo: Literal["COMIDA", "CAFE_POSTRES", "LICORES_COCTELERIA", "RUMBAS_EVENTOS"] | None = None
    acompanante_habitual: Literal["AMIGOS", "PAREJA", "FAMILIA", "SOLO"] | None = None


class ClienteRegistroQRResponse(BaseModel):
    cliente_id: int
    nombre: str
    codigo_bono: str
    mensaje: str


class ClienteBuscarRequest(BaseModel):
    busqueda: str = Field(..., min_length=1, max_length=100, description="Cédula/Teléfono o código QR de 4 dígitos")


class ClienteBuscarResponse(BaseModel):
    id: int
    nombre: str
    telefono: str | None = None
    bono_bienvenida_redimido: bool
    codigo_bono: str | None = None
    mensaje: str
    perfil_usuario: str | None = None
    preferencia_consumo: str | None = None
    acompanante_habitual: str | None = None


class ClienteRegistroPOS(BaseModel):
    restaurante_id: int
    nombre: str = Field(..., min_length=1, max_length=255)
    telefono: str = Field(..., min_length=3, max_length=50)
    fecha_nacimiento: date
    perfil_usuario: Literal["ESTUDIANTE", "OFICINISTA", "INDEPENDIENTE", "CORPORATIVO", "OTRO"] | None = None
    preferencia_consumo: Literal["COMIDA", "CAFE_POSTRES", "LICORES_COCTELERIA", "RUMBAS_EVENTOS"] | None = None
    acompanante_habitual: Literal["AMIGOS", "PAREJA", "FAMILIA", "SOLO"] | None = None



class MetodoPagoDetalle(BaseModel):
    metodo: str
    etiqueta: str
    total: float
    cantidad: int


class ReporteResponse(BaseModel):
    rango: str
    fecha_inicio: datetime
    fecha_fin: datetime
    total_bruto: float
    total_impuestos: float
    total_propinas: float
    total_neto: float
    total_facturas: int
    desglose_metodos: list[MetodoPagoDetalle]
    facturas: list[FacturaResponse]
