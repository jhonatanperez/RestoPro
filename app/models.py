from datetime import datetime, timezone

from sqlalchemy import (
    Column, Integer, String, Boolean, Float, ForeignKey,
    DateTime, Text, Date, UniqueConstraint, Index,
)
from sqlalchemy.orm import relationship, declared_attr

from app.database import Base
from app.tenant import get_tenant


class TenantBase:
    @declared_attr
    def restaurante_id(cls):
        return Column(
            Integer,
            ForeignKey("restaurante_config.id"),
            nullable=False,
            default=lambda: get_tenant() or 1,
        )


class Restaurante(Base):
    __tablename__ = "restaurante_config"

    id = Column(Integer, primary_key=True, index=True)
    nombre_comercial = Column(String(255), nullable=False)
    nit = Column(String(50), unique=True, nullable=False, index=True)
    ciudad = Column(String(100), nullable=False, default="Pereira")
    fecha_registro = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    modulo_mesas = Column(Boolean, default=False, nullable=False)
    modulo_meseros_cocina = Column(Boolean, default=False, nullable=False)
    modulo_domicilios = Column(Boolean, default=False, nullable=False)
    modulo_fidelizacion_crm = Column(Boolean, default=False, nullable=False)
    modulo_pedidos = Column(Boolean, default=False, nullable=False)
    modulo_inventario = Column(Boolean, default=False, nullable=False)
    modulo_auditoria = Column(Boolean, default=False, nullable=False)
    modulo_facturacion = Column(Boolean, default=False, nullable=False)
    activo = Column(Boolean, default=True, nullable=False)
    slug = Column(String(100), unique=True, nullable=True, index=True)
    logo_url = Column(String(500), nullable=True)
    telefono = Column(String(50), nullable=True)
    direccion = Column(String(255), nullable=True)

    usuarios = relationship(
        "Usuario", back_populates="restaurante",
        cascade="save-update, merge",
    )


class Rol(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    nombre_rol = Column(String(50), unique=True, nullable=False)

    usuarios = relationship("Usuario", back_populates="rol")


class Usuario(TenantBase, Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="RESTRICT"), nullable=True)
    rol_id = Column(Integer, ForeignKey("roles.id", ondelete="RESTRICT"), nullable=False)
    nombre = Column(String(255), nullable=False)
    username = Column(String(100), nullable=False)
    email = Column(String(255), nullable=True)
    password_hash = Column(String(255), nullable=False)
    activo = Column(Boolean, default=True, nullable=False)
    is_super_admin = Column(Boolean, default=False, nullable=False)

    restaurante = relationship("Restaurante", back_populates="usuarios")
    rol = relationship("Rol", back_populates="usuarios")

    __table_args__ = (
        UniqueConstraint("username", "restaurante_id", name="_username_restaurante_uc"),
        UniqueConstraint("email", "restaurante_id", name="_email_restaurante_uc"),
        Index("ix_usuarios_restaurante_username", "restaurante_id", "username"),
    )


class Mesa(TenantBase, Base):
    __tablename__ = "mesas"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    numero_mesa = Column(Integer, nullable=False)
    estado = Column(String(20), nullable=False, default="LIBRE")
    is_active = Column(Boolean, nullable=False, default=True)

    pedidos = relationship("Pedido", back_populates="mesa_ref")

    __table_args__ = (
        UniqueConstraint("restaurante_id", "numero_mesa", name="uq_mesa_por_restaurante"),
        Index("ix_mesas_restaurante_numero", "restaurante_id", "numero_mesa"),
    )


class Pedido(TenantBase, Base):
    __tablename__ = "pedidos"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    mesa_id = Column(Integer, ForeignKey("mesas.id", ondelete="SET NULL"), nullable=True)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"), nullable=False)
    mesa = Column(String(50), nullable=True)
    estado = Column(String(30), nullable=False, default="PENDIENTE")
    estado_pedido = Column(String(20), nullable=False, default="ABIERTO")
    total_acumulado = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    restaurante = relationship("Restaurante")
    mesa_ref = relationship("Mesa", back_populates="pedidos")
    usuario = relationship("Usuario")
    detalles = relationship("DetallePedido", back_populates="pedido", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_pedidos_restaurante_estado", "restaurante_id", "estado"),
        Index("ix_pedidos_restaurante_created", "restaurante_id", "created_at"),
        Index("ix_pedidos_mesa_estado_pedido", "mesa_id", "estado_pedido"),
    )


class DetallePedido(TenantBase, Base):
    __tablename__ = "detalles_pedido"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    pedido_id = Column(Integer, ForeignKey("pedidos.id", ondelete="CASCADE"), nullable=False)
    producto_id = Column(Integer, ForeignKey("productos.id", ondelete="SET NULL"), nullable=True)
    producto = Column(String(255), nullable=False)
    cantidad = Column(Integer, nullable=False, default=1)
    precio_unitario = Column(Float, nullable=False, default=0.0)
    notas = Column(Text, nullable=True)
    estado_item = Column(String(20), nullable=False, default="EN_COCINA")
    cantidad_pagada = Column(Integer, nullable=False, default=0)
    fecha_adicion = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    pedido = relationship("Pedido", back_populates="detalles")
    producto_ref = relationship("Producto")

    __table_args__ = (
        Index("ix_detalles_pedido_pedido_id", "pedido_id"),
        Index("ix_detalles_restaurante_producto", "restaurante_id", "producto"),
        Index("ix_detalles_pedido_estado", "pedido_id", "estado_item"),
    )


class Factura(TenantBase, Base):
    __tablename__ = "facturas"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    numero_factura = Column(String(20), nullable=False)
    pedido_id = Column(Integer, ForeignKey("pedidos.id", ondelete="RESTRICT"), nullable=False)
    cliente_id = Column(Integer, ForeignKey("clientes.id", ondelete="SET NULL"), nullable=True)
    subtotal = Column(Float, nullable=False, default=0.0)
    impuestos = Column(Float, nullable=False, default=0.0)
    propina = Column(Float, nullable=False, default=0.0)
    descuento = Column(Float, nullable=False, default=0.0)
    total = Column(Float, nullable=False, default=0.0)
    metodo_pago = Column(String(30), nullable=False)
    fecha_emision = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    caja_id = Column(Integer, ForeignKey("control_caja.id", ondelete="RESTRICT"), nullable=False)
    cufe = Column(String(255), nullable=True)
    qr_url = Column(String(500), nullable=True)
    dian_status = Column(String(20), nullable=False, default="PENDIENTE")

    pedido = relationship("Pedido")
    caja = relationship("ControlCaja", back_populates="facturas")
    cliente = relationship("Cliente")

    __table_args__ = (
        UniqueConstraint("restaurante_id", "numero_factura", name="uq_factura_por_restaurante"),
        Index("ix_facturas_restaurante_fecha", "restaurante_id", "fecha_emision"),
        Index("ix_facturas_restaurante_metodo", "restaurante_id", "metodo_pago"),
        Index("ix_facturas_restaurante_metodo_fecha", "restaurante_id", "metodo_pago", "fecha_emision"),
    )


class ControlCaja(TenantBase, Base):
    __tablename__ = "control_caja"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"), nullable=False)
    fecha_apertura = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    fecha_cierre = Column(DateTime, nullable=True)
    monto_inicial = Column(Float, nullable=False, default=0.0)
    monto_final_calculado = Column(Float, nullable=True)
    monto_final_real = Column(Float, nullable=True)
    estado = Column(String(20), nullable=False, default="ABIERTA")

    usuario = relationship("Usuario")
    facturas = relationship("Factura", back_populates="caja")

    __table_args__ = (
        Index("ix_caja_restaurante_usuario_estado", "restaurante_id", "usuario_id", "estado"),
    )


class CategoriaMenu(TenantBase, Base):
    __tablename__ = "categorias_menu"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    nombre = Column(String(100), nullable=False)
    descripcion = Column(String(255), nullable=True)

    productos = relationship("Producto", back_populates="categoria", cascade="all, delete-orphan")

    __table_args__ = (UniqueConstraint("restaurante_id", "nombre", name="uq_categoria_por_restaurante"),)


class Producto(TenantBase, Base):
    __tablename__ = "productos"

    id = Column(Integer, primary_key=True, index=True)
    categoria_id = Column(Integer, ForeignKey("categorias_menu.id", ondelete="CASCADE"), nullable=False)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    nombre = Column(String(255), nullable=False)
    descripcion = Column(Text, nullable=True)
    precio = Column(Float, nullable=False, default=0.0)
    disponible = Column(Boolean, nullable=False, default=True)

    categoria = relationship("CategoriaMenu", back_populates="productos")
    restaurante = relationship("Restaurante")

    __table_args__ = (
        Index("ix_productos_restaurante_categoria", "restaurante_id", "categoria_id"),
    )


class AuditoriaLog(TenantBase, Base):
    __tablename__ = "auditoria_logs"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True)
    usuario_nombre = Column(String(100), nullable=False)
    rol = Column(String(50), nullable=False)
    modulo = Column(String(50), nullable=False)
    accion = Column(String(100), nullable=False)
    detalles = Column(Text, nullable=True)
    fecha_registro = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("ix_auditoria_restaurante_fecha", "restaurante_id", "fecha_registro"),
        Index("ix_auditoria_restaurante_modulo", "restaurante_id", "modulo"),
    )


class InventarioProducto(TenantBase, Base):
    __tablename__ = "inventario_productos"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    nombre = Column(String(255), nullable=False)
    stock_total = Column(Float, nullable=False, default=0.0)
    stock_minimo = Column(Float, nullable=False, default=0.0)
    unidad_medida = Column(String(5), nullable=False, default="UND")
    ubicacion = Column(String(255), nullable=True)
    categoria = Column(String(100), nullable=True)
    fecha_vencimiento = Column(Date, nullable=True)

    lotes = relationship(
        "InventarioLote", back_populates="producto",
        cascade="all, delete-orphan",
        order_by="InventarioLote.fecha_vencimiento",
    )

    __table_args__ = (
        Index("ix_inventario_restaurante_stock", "restaurante_id", "stock_total", "stock_minimo"),
    )


class InventarioLote(TenantBase, Base):
    __tablename__ = "inventario_lotes"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    producto_id = Column(Integer, ForeignKey("inventario_productos.id", ondelete="CASCADE"), nullable=False)
    cantidad_lote = Column(Float, nullable=False, default=0.0)
    fecha_vencimiento = Column(Date, nullable=True)
    fecha_registro = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    producto = relationship("InventarioProducto", back_populates="lotes")

    __table_args__ = (
        Index("ix_lotes_restaurante_producto", "restaurante_id", "producto_id"),
    )


class InventarioMerma(TenantBase, Base):
    __tablename__ = "inventario_mermas"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    producto_id = Column(Integer, ForeignKey("inventario_productos.id", ondelete="RESTRICT"), nullable=False)
    cantidad_perdida = Column(Float, nullable=False)
    motivo = Column(String(100), nullable=False)
    usuario_id = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"), nullable=False)
    fecha_registro = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    producto = relationship("InventarioProducto")
    usuario = relationship("Usuario")

    __table_args__ = (
        Index("ix_mermas_restaurante_fecha", "restaurante_id", "fecha_registro"),
    )


class RestaurantePlan(Base):
    __tablename__ = "restaurante_planes"

    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), primary_key=True)
    modulo_mesas = Column(Boolean, nullable=False, default=True)
    modulo_meseros_cocina = Column(Boolean, nullable=False, default=True)
    modulo_domicilios = Column(Boolean, nullable=False, default=False)
    modulo_fidelizacion_crm = Column(Boolean, nullable=False, default=False)
    modulo_pedidos = Column(Boolean, nullable=False, default=True)
    modulo_inventario = Column(Boolean, nullable=False, default=False)
    modulo_auditoria = Column(Boolean, nullable=False, default=False)
    modulo_facturacion = Column(Boolean, nullable=False, default=False)
    fecha_vencimiento = Column(Date, nullable=True)

    restaurante = relationship("Restaurante")


class SolicitudActivacion(Base):
    __tablename__ = "solicitudes_activacion"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    modulo_solicitado = Column(String(50), nullable=False)
    estado = Column(String(20), nullable=False, default="pendiente")
    mensaje = Column(Text, nullable=True)
    creado_por = Column(Integer, ForeignKey("usuarios.id", ondelete="RESTRICT"), nullable=False)
    fecha_creacion = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    fecha_atencion = Column(DateTime, nullable=True)

    restaurante = relationship("Restaurante")
    creador = relationship("Usuario")


class GastoProveedor(Base):
    __tablename__ = "gastos_proveedores"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    proveedor_nombre = Column(String(255), nullable=False)
    descripcion = Column(Text, nullable=True)
    monto = Column(Float, nullable=False, default=0.0)
    fecha_gasto = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    restaurante = relationship("Restaurante")


class AlertaSistema(Base):
    __tablename__ = "alertas_sistema"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=True)
    tipo = Column(String(20), nullable=False, default="INFO")
    mensaje = Column(Text, nullable=False)
    modulo = Column(String(50), nullable=False)
    fecha_creacion = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    restaurante = relationship("Restaurante")


class Cliente(TenantBase, Base):
    __tablename__ = "clientes"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    nombre = Column(String(255), nullable=False)
    telefono = Column(String(50), nullable=True, index=True)
    email = Column(String(255), nullable=True)
    fecha_registro = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
    activo = Column(Boolean, nullable=False, default=True)
    fecha_nacimiento = Column(Date, nullable=True)
    bono_bienvenida_redimido = Column(Boolean, nullable=False, default=False)
    codigo_bono = Column(String(10), nullable=True, index=True)
    perfil_usuario = Column(String(30), nullable=True)
    preferencia_consumo = Column(String(30), nullable=True)
    acompanante_habitual = Column(String(30), nullable=True)

    __table_args__ = (
        UniqueConstraint("restaurante_id", "telefono", name="uq_cliente_telefono_por_restaurante"),
    )


class CampanasFechasEspeciales(TenantBase, Base):
    __tablename__ = "campanas_fechas_especiales"

    id = Column(Integer, primary_key=True, index=True)
    restaurante_id = Column(Integer, ForeignKey("restaurante_config.id", ondelete="CASCADE"), nullable=False)
    nombre_campana = Column(String(255), nullable=False)
    esta_activa = Column(Boolean, nullable=False, default=False)
    porcentaje_descuento = Column(Float, nullable=False, default=10.0)
    fecha_inicio = Column(Date, nullable=False)
    fecha_fin = Column(Date, nullable=False)
    mensaje_difusion = Column(Text, nullable=True)
    fecha_creacion = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    restaurante = relationship("Restaurante")

    __table_args__ = (
        Index("ix_campanas_restaurante_activa", "restaurante_id", "esta_activa", "fecha_inicio", "fecha_fin"),
    )
