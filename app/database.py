from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker, declarative_base

from app.config import settings
from app.tenant import get_tenant

engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)


class TenantSession(Session):
    def query(self, *entities, **kwargs):
        q = super().query(*entities, **kwargs)
        tenant_id = get_tenant()
        if tenant_id is not None:
            for entity in entities:
                if isinstance(entity, type) and hasattr(entity, "restaurante_id"):
                    if entity.__tablename__ != "restaurante_config":
                        q = q.filter(entity.restaurante_id == tenant_id)
        return q


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=TenantSession)
Base = declarative_base()


def _migrar_fidelizacion(db: Session) -> None:
    from sqlalchemy import inspect, text
    inspector = inspect(engine)

    if "clientes" not in inspector.get_table_names():
        db.execute(text(
            "CREATE TABLE clientes ("
            "id INT AUTO_INCREMENT PRIMARY KEY, "
            "restaurante_id INT NOT NULL, "
            "nombre VARCHAR(255) NOT NULL, "
            "telefono VARCHAR(50) NULL, "
            "email VARCHAR(255) NULL, "
            "fecha_registro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "
            "activo BOOLEAN NOT NULL DEFAULT TRUE, "
            "FOREIGN KEY (restaurante_id) REFERENCES restaurante_config(id), "
            "UNIQUE KEY uq_cliente_telefono_por_restaurante (restaurante_id, telefono)"
            ")"
        ))

    if "campanas_fechas_especiales" not in inspector.get_table_names():
        db.execute(text(
            "CREATE TABLE campanas_fechas_especiales ("
            "id INT AUTO_INCREMENT PRIMARY KEY, "
            "restaurante_id INT NOT NULL, "
            "nombre_campana VARCHAR(255) NOT NULL, "
            "esta_activa BOOLEAN NOT NULL DEFAULT FALSE, "
            "porcentaje_descuento FLOAT NOT NULL DEFAULT 10.0, "
            "fecha_inicio DATE NOT NULL, "
            "fecha_fin DATE NOT NULL, "
            "mensaje_difusion TEXT NULL, "
            "fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "
            "FOREIGN KEY (restaurante_id) REFERENCES restaurante_config(id)"
            ")"
        ))
    else:
        cols = {c["name"] for c in inspector.get_columns("campanas_fechas_especiales")}
        if "multiplicador_puntos" in cols and "porcentaje_descuento" not in cols:
            db.execute(text("ALTER TABLE campanas_fechas_especiales ADD COLUMN porcentaje_descuento FLOAT NOT NULL DEFAULT 10.0"))
            db.execute(text("UPDATE campanas_fechas_especiales SET porcentaje_descuento = multiplicador_puntos * 5"))
            db.execute(text("ALTER TABLE campanas_fechas_especiales DROP COLUMN multiplicador_puntos"))

    if "registros_puntos" in inspector.get_table_names():
        db.execute(text("DROP TABLE registros_puntos"))

    facturas_cols = {c["name"] for c in inspector.get_columns("facturas")}
    if "cliente_id" not in facturas_cols:
        db.execute(text("ALTER TABLE facturas ADD COLUMN cliente_id INT NULL"))
        db.execute(text("ALTER TABLE facturas ADD CONSTRAINT fk_facturas_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id)"))
    if "puntos_otorgados" in facturas_cols:
        db.execute(text("ALTER TABLE facturas DROP COLUMN puntos_otorgados"))

    clientes_cols = {c["name"] for c in inspector.get_columns("clientes")}
    if "fecha_nacimiento" not in clientes_cols:
        db.execute(text("ALTER TABLE clientes ADD COLUMN fecha_nacimiento DATE NULL"))
    if "bono_bienvenida_redimido" not in clientes_cols:
        db.execute(text("ALTER TABLE clientes ADD COLUMN bono_bienvenida_redimido BOOLEAN NOT NULL DEFAULT FALSE"))
    if "codigo_bono" not in clientes_cols:
        db.execute(text("ALTER TABLE clientes ADD COLUMN codigo_bono VARCHAR(10) NULL"))
        db.execute(text("CREATE INDEX ix_clientes_codigo_bono ON clientes (codigo_bono)"))
    if "perfil_usuario" not in clientes_cols:
        db.execute(text("ALTER TABLE clientes ADD COLUMN perfil_usuario VARCHAR(30) NULL"))
    if "preferencia_consumo" not in clientes_cols:
        db.execute(text("ALTER TABLE clientes ADD COLUMN preferencia_consumo VARCHAR(30) NULL"))
    if "acompanante_habitual" not in clientes_cols:
        db.execute(text("ALTER TABLE clientes ADD COLUMN acompanante_habitual VARCHAR(30) NULL"))


def _migrar_inventario_productos(db: Session) -> None:
    from sqlalchemy import inspect, text, Date as SA_Date
    inspector = inspect(engine)
    columns = {c["name"]: c for c in inspector.get_columns("inventario_productos")}

    if "unidad_medida" not in columns:
        db.execute(text("ALTER TABLE inventario_productos ADD COLUMN unidad_medida VARCHAR(5) NOT NULL DEFAULT 'UND'"))

    fc = columns.get("fecha_vencimiento")
    if fc and not isinstance(fc["type"], SA_Date):
        old_rows = db.execute(text("SELECT COUNT(*) FROM inventario_productos WHERE fecha_vencimiento IS NOT NULL AND fecha_vencimiento != ''")).scalar()
        if old_rows and old_rows > 0:
            db.execute(text("UPDATE inventario_productos SET fecha_vencimiento = NULL WHERE fecha_vencimiento IS NOT NULL AND fecha_vencimiento != ''"))
        db.execute(text("ALTER TABLE inventario_productos MODIFY COLUMN fecha_vencimiento DATE NULL"))

    # Add cantidad_pagada to detalles_pedido for split billing
    det_cols = {c["name"] for c in inspector.get_columns("detalles_pedido")}
    if "cantidad_pagada" not in det_cols:
        db.execute(text("ALTER TABLE detalles_pedido ADD COLUMN cantidad_pagada INT NOT NULL DEFAULT 0"))

    # Remove unique constraint on facturas.pedido_id (allows multiple invoices per pedido)
    try:
        fks = inspector.get_foreign_keys("facturas")
        for fk in fks:
            if "pedido_id" in fk.get("constrained_columns", []):
                fk_name = fk.get("name")
                if fk_name:
                    db.execute(text(f"ALTER TABLE facturas DROP FOREIGN KEY {fk_name}"))
        idxs = inspector.get_indexes("facturas")
        for idx in idxs:
            if idx.get("column_names") == ["pedido_id"] and idx.get("unique"):
                db.execute(text(f"ALTER TABLE facturas DROP INDEX {idx['name']}"))
    except Exception:
        pass


def _migrar_restaurante_id(db: Session) -> None:
    from sqlalchemy import inspect, text

    inspector = inspect(engine)
    TABLAS = {
        "mesas": "Mesa",
        "categorias_menu": "CategoriaMenu",
        "auditoria_logs": "AuditoriaLog",
        "control_caja": "ControlCaja",
        "facturas": "Factura",
        "detalles_pedido": "DetallePedido",
        "inventario_productos": "InventarioProducto",
        "inventario_lotes": "InventarioLote",
        "inventario_mermas": "InventarioMerma",
    }

    for tabla, _modelo in TABLAS.items():
        cols = {c["name"] for c in inspector.get_columns(tabla)}
        if "restaurante_id" not in cols:
            db.execute(text(
                f"ALTER TABLE {tabla} ADD COLUMN restaurante_id INT NOT NULL DEFAULT 1"
            ))
            db.execute(text(
                f"ALTER TABLE {tabla} ADD CONSTRAINT fk_{tabla}_restaurante "
                f"FOREIGN KEY (restaurante_id) REFERENCES restaurante_config(id)"
            ))

    # Add is_super_admin to usuarios if missing
    cols = {c["name"] for c in inspector.get_columns("usuarios")}
    if "is_super_admin" not in cols:
        db.execute(text("ALTER TABLE usuarios ADD COLUMN is_super_admin BOOLEAN NOT NULL DEFAULT FALSE"))

    # Make restaurante_id nullable in usuarios (for Super Admin)
    u_cols = {c["name"]: c for c in inspector.get_columns("usuarios")}
    if u_cols.get("restaurante_id", {}).get("nullable") is False:
        db.execute(text("ALTER TABLE usuarios MODIFY COLUMN restaurante_id INT NULL"))

    # Add fecha_registro to restaurante_config if missing
    cols = {c["name"] for c in inspector.get_columns("restaurante_config")}
    if "fecha_registro" not in cols:
        db.execute(text("ALTER TABLE restaurante_config ADD COLUMN fecha_registro DATETIME NULL"))
        db.execute(text("UPDATE restaurante_config SET fecha_registro = NOW() WHERE fecha_registro IS NULL"))

    # Add slug and logo_url to restaurante_config if missing
    r_cols = {c["name"] for c in inspector.get_columns("restaurante_config")}
    if "slug" not in r_cols:
        db.execute(text("ALTER TABLE restaurante_config ADD COLUMN slug VARCHAR(100) NULL UNIQUE"))
        db.execute(text("CREATE INDEX ix_restaurante_config_slug ON restaurante_config(slug)"))
    if "logo_url" not in r_cols:
        db.execute(text("ALTER TABLE restaurante_config ADD COLUMN logo_url VARCHAR(500) NULL"))
    if "telefono" not in r_cols:
        db.execute(text("ALTER TABLE restaurante_config ADD COLUMN telefono VARCHAR(50) NULL"))
    if "direccion" not in r_cols:
        db.execute(text("ALTER TABLE restaurante_config ADD COLUMN direccion VARCHAR(255) NULL"))

    # Add missing module columns to restaurante_config
    MODULE_COLS = {
        "modulo_pedidos": "BOOLEAN NOT NULL DEFAULT FALSE",
        "modulo_inventario": "BOOLEAN NOT NULL DEFAULT FALSE",
        "modulo_auditoria": "BOOLEAN NOT NULL DEFAULT FALSE",
        "modulo_facturacion": "BOOLEAN NOT NULL DEFAULT FALSE",
    }
    for col_name, col_def in MODULE_COLS.items():
        if col_name not in r_cols:
            db.execute(text(
                f"ALTER TABLE restaurante_config ADD COLUMN {col_name} {col_def}"
            ))

    # Sync existing plan values to the new module columns in restaurante_config
    if "restaurante_planes" in inspector.get_table_names():
        for col_name in MODULE_COLS:
            db.execute(text(
                f"""UPDATE restaurante_config rc
                    INNER JOIN restaurante_planes rp ON rc.id = rp.restaurante_id
                    SET rc.{col_name} = rp.{col_name}
                    WHERE rc.{col_name} = FALSE AND rp.{col_name} = TRUE"""
            ))

    # ── Helper: eliminar UNIQUE de columna individual y agregar compuesto ──
    def _migrar_unique_a_compuesto(
        tabla: str,
        col_simple: str,
        cols_compuesto: list[str],
        nombre_compuesto: str,
        recrear_index: bool = True,
    ) -> None:
        """Convierte un UNIQUE(col) en un UNIQUE(col1, col2, ..., restaurante_id).

        * Elimina índices UNIQUE que abarcan SOLO {col_simple}
        * Recrea esa columna como índice NO único (si recrear_index=True)
        * Agrega el UNIQUE compuesto si no existe
        """
        ix_dict = {ix["name"]: ix for ix in inspector.get_indexes(tabla)}
        try:
            existing_cons = {c["name"] for c in inspector.get_unique_constraints(tabla)}
        except Exception:
            existing_cons = set()

        # 1. Eliminar UNIQUE(s) viejos sobre la columna sola
        for ix_name, ix_info in ix_dict.items():
            cols = ix_info.get("column_names", [])
            if ix_info.get("unique", False) and set(cols) == {col_simple}:
                db.execute(text(f"ALTER TABLE {tabla} DROP INDEX {ix_name}"))

        # 2. Recrear como índice NO único
        if recrear_index:
            simple_ix = f"ix_{tabla}_{col_simple}"
            if simple_ix not in ix_dict:
                db.execute(text(f"CREATE INDEX {simple_ix} ON {tabla}({col_simple})"))

        # 3. Agregar UNIQUE compuesto con restaurante_id
        if nombre_compuesto not in existing_cons:
            cols_sql = ", ".join(cols_compuesto)
            db.execute(text(
                f"ALTER TABLE {tabla} ADD CONSTRAINT {nombre_compuesto} UNIQUE ({cols_sql})"
            ))

    # ── Migración: usuarios — username/email ya no son unique global ──
    _migrar_unique_a_compuesto(
        "usuarios", "username",
        ["username", "restaurante_id"], "_username_restaurante_uc",
    )
    _migrar_unique_a_compuesto(
        "usuarios", "email",
        ["email", "restaurante_id"], "_email_restaurante_uc",
    )

    # Limpiar duplicados de username DENTRO del mismo restaurante
    dups = db.execute(text("""
        SELECT u1.id FROM usuarios u1
        INNER JOIN (
            SELECT username, restaurante_id, MIN(id) as min_id
            FROM usuarios WHERE username IS NOT NULL
            GROUP BY username, restaurante_id HAVING COUNT(*) > 1
        ) dup ON u1.username = dup.username AND u1.restaurante_id = dup.restaurante_id AND u1.id != dup.min_id
    """)).fetchall()
    for (dup_id,) in dups:
        db.execute(
            text("UPDATE usuarios SET username = CONCAT(username, '_dup_', id) WHERE id = :id"),
            {"id": dup_id},
        )

    dups_email = db.execute(text("""
        SELECT u1.id FROM usuarios u1
        INNER JOIN (
            SELECT email, restaurante_id, MIN(id) as min_id
            FROM usuarios WHERE email IS NOT NULL AND email != ''
            GROUP BY email, restaurante_id HAVING COUNT(*) > 1
        ) dup ON u1.email = dup.email AND u1.restaurante_id = dup.restaurante_id AND u1.id != dup.min_id
    """)).fetchall()
    for (dup_id,) in dups_email:
        db.execute(
            text("UPDATE usuarios SET email = CONCAT(email, '_dup_', id) WHERE id = :id"),
            {"id": dup_id},
        )

    # ── Migración: mesas — numero_mesa ya no es unique global ──
    _migrar_unique_a_compuesto(
        "mesas", "numero_mesa",
        ["restaurante_id", "numero_mesa"], "uq_mesa_por_restaurante",
    )

    # Add is_active to mesas if missing (soft delete)
    mesa_cols = {c["name"] for c in inspector.get_columns("mesas")}
    if "is_active" not in mesa_cols:
        db.execute(text("ALTER TABLE mesas ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE"))

    # ── Migración: facturas — numero_factura ya no es unique global ──
    _migrar_unique_a_compuesto(
        "facturas", "numero_factura",
        ["restaurante_id", "numero_factura"], "uq_factura_por_restaurante",
    )

    # ── Migración: categorias_menu — nombre ya no es unique global ──
    _migrar_unique_a_compuesto(
        "categorias_menu", "nombre",
        ["restaurante_id", "nombre"], "uq_categoria_por_restaurante",
        recrear_index=False,  # el modelo no define index=True en nombre
    )

    # Create restaurante_planes table and insert default for tenant 1
    if "restaurante_planes" not in inspector.get_table_names():
        db.execute(text(
            "CREATE TABLE restaurante_planes ("
            "restaurante_id INT PRIMARY KEY, "
            "modulo_mesas BOOLEAN NOT NULL DEFAULT TRUE, "
            "modulo_meseros_cocina BOOLEAN NOT NULL DEFAULT TRUE, "
            "modulo_domicilios BOOLEAN NOT NULL DEFAULT FALSE, "
            "modulo_fidelizacion_crm BOOLEAN NOT NULL DEFAULT FALSE, "
            "modulo_pedidos BOOLEAN NOT NULL DEFAULT TRUE, "
            "modulo_inventario BOOLEAN NOT NULL DEFAULT FALSE, "
            "modulo_auditoria BOOLEAN NOT NULL DEFAULT FALSE, "
            "modulo_facturacion BOOLEAN NOT NULL DEFAULT FALSE, "
            "fecha_vencimiento DATE NULL, "
            "FOREIGN KEY (restaurante_id) REFERENCES restaurante_config(id)"
            ")"
        ))
    else:
        # Migrar columnas faltantes en restaurante_planes
        rp_cols = {c["name"] for c in inspector.get_columns("restaurante_planes")}
        nuevas_columnas = [
            ("modulo_meseros_cocina", "BOOLEAN NOT NULL DEFAULT TRUE"),
            ("modulo_domicilios", "BOOLEAN NOT NULL DEFAULT FALSE"),
            ("modulo_fidelizacion_crm", "BOOLEAN NOT NULL DEFAULT FALSE"),
        ]
        for col_name, col_def in nuevas_columnas:
            if col_name not in rp_cols:
                db.execute(text(
                    f"ALTER TABLE restaurante_planes ADD COLUMN {col_name} {col_def}"
                ))


def _seed_super_admin(db: Session) -> None:
    from app.models import Usuario, Rol
    from app.auth import hash_password

    if db.query(Usuario).filter(Usuario.is_super_admin == True).first():
        return

    rol_admin = db.query(Rol).filter(Rol.nombre_rol == "Administrador").first()
    if not rol_admin:
        return

    db.add(Usuario(
        restaurante_id=None,
        rol_id=rol_admin.id,
        nombre="Super Admin",
        username="superadmin@plataforma.com",
        email="superadmin@plataforma.com",
        password_hash=hash_password("SuperSecure2026*"),
        is_super_admin=True,
        activo=True,
    ))


def init_db() -> None:
    from app.models import Restaurante, Rol, CategoriaMenu, Producto, Mesa, Usuario, InventarioProducto, RestaurantePlan

    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        _migrar_inventario_productos(db)
        _migrar_restaurante_id(db)
        _migrar_fidelizacion(db)
        seed_inventario(db)

        if db.query(Restaurante).first():
            _seed_super_admin(db)
            from datetime import date, timedelta
            for r in db.query(Restaurante).all():
                plan = db.get(RestaurantePlan, r.id)
                if not plan:
                    db.add(RestaurantePlan(
                        restaurante_id=r.id,
                        fecha_vencimiento=date.today() + timedelta(days=365),
                    ))
            db.commit()
            return

        db.add(Restaurante(
            id=1,
            nombre_comercial="Restaurante Piloto Sabor Local",
            nit="900123456-1",
            ciudad="Pereira",
            slug="sabor-local",
            modulo_mesas=True,
            modulo_meseros_cocina=True,
            modulo_domicilios=False,
            modulo_fidelizacion_crm=True,
        ))

        for nombre in ("Propietario", "Administrador", "Mesero", "Cajero", "Cocinero"):
            db.add(Rol(nombre_rol=nombre))
        db.flush()

        from app.auth import hash_password
        roles = {
            r.nombre_rol: r.id
            for r in db.query(Rol).all()
        }
        seed_users = [
            ("Propietario", "propietario", "propietario@restaurante.com", roles["Propietario"]),
            ("Admin", "admin", "admin@restaurante.com", roles["Administrador"]),
            ("Mesero", "mesero", "mesero@restaurante.com", roles["Mesero"]),
            ("Cajero", "cajero", "cajero@restaurante.com", roles["Cajero"]),
            ("Cocinero", "cocinero", "cocinero@restaurante.com", roles["Cocinero"]),
        ]
        for nombre, username, email, rol_id in seed_users:
            db.add(Usuario(
                restaurante_id=1, rol_id=rol_id,
                nombre=nombre, username=username, email=email,
                password_hash=hash_password("123456"),
            ))

        seed_menu(db)
        seed_mesas(db)
        seed_inventario(db)

        from datetime import date, timedelta
        db.add(RestaurantePlan(
            restaurante_id=1,
            modulo_mesas=True,
            modulo_meseros_cocina=True,
            modulo_domicilios=True,
            modulo_fidelizacion_crm=True,
            modulo_pedidos=True,
            modulo_inventario=True,
            modulo_auditoria=True,
            modulo_facturacion=True,
            fecha_vencimiento=date.today() + timedelta(days=365),
        ))

        _seed_super_admin(db)

        db.commit()
    finally:
        db.close()


CATEGORIAS = [
    {"nombre": "Entradas", "descripcion": "Para abrir el apetito"},
    {"nombre": "Platos Fuertes", "descripcion": "Lo mejor de la cocina del Eje Cafetero"},
    {"nombre": "Bebidas y Cafés", "descripcion": "Refrescantes y de origen"},
    {"nombre": "Postres", "descripcion": "Dulces tradicionales"},
]

PRODUCTOS = [
    # Entradas
    {"categoria": "Entradas", "restaurante_id": 1, "nombre": "Arepitas con ahogado casero y queso costeño rallado", "descripcion": "Crujientes arepas de maíz pelado bañadas en hogao casero, coronadas con queso costeño rallado.", "precio": 22000, "disponible": True},
    {"categoria": "Entradas", "restaurante_id": 1, "nombre": "Chicharrón crocante con limón mandarina y patacones", "descripcion": "Chicharrón de cerdo frito a la perfección, servido con patacones crujientes y un toque cítrico de limón mandarina.", "precio": 19500, "disponible": True},
    {"categoria": "Entradas", "restaurante_id": 1, "nombre": "Empanadas pereiranas con ají de la casa", "descripcion": "Masa de maíz rellena de carne desmechada y papa, frita y acompañada de ají casero.", "precio": 18000, "disponible": True},
    # Platos Fuertes
    {"categoria": "Platos Fuertes", "restaurante_id": 1, "nombre": "Cazuela de Fríjoles de la Casa", "descripcion": "Fríjoles rojos cocidos a fuego lento con garra, plátano maduro, aguacate, arroz blanco y hogao. Servida en cazuela de barro.", "precio": 38000, "disponible": True},
    {"categoria": "Platos Fuertes", "restaurante_id": 1, "nombre": "Posta Negra Cartagenera", "descripcion": "Lomo de res sellado y bañado en salsa oscura de panela, especias y vino tinto. Servido con puré de papa criolla y verduras salteadas. Presentación en vajilla de barro elegante.", "precio": 52000, "disponible": True},
    {"categoria": "Platos Fuertes", "restaurante_id": 1, "nombre": "Bandeja Paisa Gourmet", "descripcion": "Nuestra versión del clásico: frijoles, arroz, carne molida, chicharrón, huevo frito, arepa, aguacate y morcilla. Todo en presentación refinada.", "precio": 55000, "disponible": True},
    {"categoria": "Platos Fuertes", "restaurante_id": 1, "nombre": "Trucha al Ajillo de la Cuenca del Río Otún", "descripcion": "Trucha fresca de la región, bañada en mantequilla de ajo y perejil. Acompañada de patacones, ensalada y arroz con coco.", "precio": 42000, "disponible": True},
    {"categoria": "Platos Fuertes", "restaurante_id": 1, "nombre": "Sudado de Res Premium", "descripcion": "Corte de res cocinado a fuego lento en salsa de tomate, cebolla, ajo, pimentón y hierbas aromáticas. Servido con yuca, papa criolla y arroz.", "precio": 48000, "disponible": True},
    {"categoria": "Platos Fuertes", "restaurante_id": 1, "nombre": "Pechuga de Pollo Rellena con hongos y queso", "descripcion": "Pechuga de pollo rellena de hongos salteados y queso mozzarella, gratinada. Acompañada de verduras salteadas y arroz basmati.", "precio": 45000, "disponible": True},
    # Bebidas y Cafés
    {"categoria": "Bebidas y Cafés", "restaurante_id": 1, "nombre": "Limonada de Coco", "descripcion": "Limonada natural mezclada con crema de coco, hielo y un toque de panela. Refrescante y cremosa.", "precio": 16000, "disponible": True},
    {"categoria": "Bebidas y Cafés", "restaurante_id": 1, "nombre": "Café de Origen (Chemex / V60)", "descripcion": "Café filtrado con granos de Santa Rosa o Marsella, preparado en Chemex o V60. Taza limpia y aromática con notas cítricas y de chocolate.", "precio": 12000, "disponible": True},
    {"categoria": "Bebidas y Cafés", "restaurante_id": 1, "nombre": "Jugo Natural en Leche (Mora / Lulo / Guanábana)", "descripcion": "Jugo de fruta natural batido con leche, azúcar al gusto y hielo.", "precio": 14000, "disponible": True},
    # Postres
    {"categoria": "Postres", "restaurante_id": 1, "nombre": "Mazamorra con bocadillo y queso", "descripcion": "Mazamorra de maíz tierno espesa, servida con bocadillo de guayaba y queso costeño en cubos.", "precio": 15000, "disponible": True},
    {"categoria": "Postres", "restaurante_id": 1, "nombre": "Solteritas con helado artesanal", "descripcion": "Dos galletas de mantequilla tradicionales rellenas de arequipe, bañadas en chocolate y acompañadas de helado artesanal de vainilla.", "precio": 17000, "disponible": True},
]


def seed_menu(db: Session) -> None:
    from app.models import CategoriaMenu, Producto

    if db.query(CategoriaMenu).first():
        return

    cat_map = {}
    for c in CATEGORIAS:
        cat = CategoriaMenu(restaurante_id=1, **c)
        db.add(cat)
        db.flush()
        cat_map[cat.nombre] = cat.id

    for p in PRODUCTOS:
        prod = Producto(
            categoria_id=cat_map[p["categoria"]],
            restaurante_id=p["restaurante_id"],
            nombre=p["nombre"],
            descripcion=p["descripcion"],
            precio=p["precio"],
            disponible=p["disponible"],
        )
        db.add(prod)


def seed_mesas(db: Session) -> None:
    from app.models import Mesa

    if db.query(Mesa).first():
        return

    for i in range(1, 11):
        db.add(Mesa(restaurante_id=1, numero_mesa=i))


def seed_inventario(db: Session) -> None:
    from app.models import InventarioProducto, InventarioLote
    from datetime import date, timedelta

    if db.query(InventarioProducto).first():
        return

    today = date.today()
    items = [
        {"nombre": "Tomate Chonto", "stock_total": 15.5, "stock_minimo": 5, "unidad_medida": "KG", "ubicacion": "Estante A - Fila 1", "categoria": "Verduras", "fecha_vencimiento": today + timedelta(days=3)},
        {"nombre": "Carne de Res (Posta)", "stock_total": 22.0, "stock_minimo": 10, "unidad_medida": "KG", "ubicacion": "Congelador 2", "categoria": "Carnes", "fecha_vencimiento": today + timedelta(days=5)},
        {"nombre": "Arroz Blanco", "stock_total": 4.0, "stock_minimo": 5, "unidad_medida": "KG", "ubicacion": "Estante B - Fila 3", "categoria": "Granos", "fecha_vencimiento": today + timedelta(days=45)},
        {"nombre": "Limon Naranka", "stock_total": 2.0, "stock_minimo": 5, "unidad_medida": "KG", "ubicacion": "Canasta Baja", "categoria": "Frutas", "fecha_vencimiento": today + timedelta(days=2)},
        {"nombre": "Cebolla Cabezona", "stock_total": 8.0, "stock_minimo": 3, "unidad_medida": "KG", "ubicacion": "Estante A - Fila 2", "categoria": "Verduras", "fecha_vencimiento": today + timedelta(days=7)},
        {"nombre": "Papa Criolla", "stock_total": 12.0, "stock_minimo": 5, "unidad_medida": "KG", "ubicacion": "Estante B - Fila 1", "categoria": "Verduras", "fecha_vencimiento": today + timedelta(days=10)},
        {"nombre": "Huevos", "stock_total": 120, "stock_minimo": 30, "unidad_medida": "UND", "ubicacion": "Refrigerador 1", "categoria": "Lácteos", "fecha_vencimiento": today + timedelta(days=15)},
        {"nombre": "Aceite Vegetal", "stock_total": 10.0, "stock_minimo": 3, "unidad_medida": "L", "ubicacion": "Estante C - Fila 1", "categoria": "Granos", "fecha_vencimiento": today + timedelta(days=90)},
    ]
    for item in items:
        producto = InventarioProducto(restaurante_id=1, **item)
        db.add(producto)
        db.flush()
        db.add(InventarioLote(
            producto_id=producto.id,
            cantidad_lote=item["stock_total"],
            fecha_vencimiento=item["fecha_vencimiento"],
        ))
