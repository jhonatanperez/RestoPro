# Documentación Técnica — Sistema de Gestión Restaurantera

## Índice

1. [Arquitectura General del Sistema](#1-arquitectura-general-del-sistema)
2. [Flujo 1: Gestión de Comandas y Notificaciones en Tiempo Real](#2-flujo-1-gestión-de-comandas-y-notificaciones-en-tiempo-real)
3. [Flujo 2: Inventario Inteligente con Método PEPS / FIFO](#3-flujo-2-inventario-inteligente-con-método-peps--fifo)
4. [Flujo 3: Control de Seguridad y Auditoría Interna](#4-flujo-3-control-de-seguridad-y-auditoría-interna)

---

## 1. Arquitectura General del Sistema

```
┌─────────────────────────────────────────────────────────┐
│                    FRONTEND (React + Vite)               │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────┐ │
│  │  Mesas   │  │ Pedidos  │  │ Insumos  │  │Auditoría│ │
│  │  (Mesero)│  │(Cocinero)│  │(Cocinero)│  │  (Admin)│ │
│  └──────────┘  └──────────┘  └──────────┘  └────────┘ │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐              │
│  │Facturación│  │ Usuarios│  │ Permisos │              │
│  │  (Cajero) │  │ (Admin) │  │ (Admin)  │              │
│  └──────────┘  └──────────┘  └──────────┘              │
│                        │                                │
│              ╔═════════╧══════════╗                     │
│              ║   Axios HTTP +    ║                     │
│              ║  WebSocket nativo ║                     │
│              ╚═════════╤══════════╝                     │
└────────────────────────┼────────────────────────────────┘
                         │
┌────────────────────────┼────────────────────────────────┐
│              ╔═════════╧══════════╗                     │
│              ║   FastAPI (Python) ║                     │
│              ╚═════════╤══════════╝                     │
│                        │                                │
│  ┌─────────────────────┼─────────────────────┐          │
│  │  Routers            │                     │          │
│  │  ─────────────────  │                     │          │
│  │  mesas.py          │  ┌──────────────┐   │          │
│  │  meseros_cocina.py │  │  WS Manager  │   │          │
│  │  facturacion.py    │  │  (pub/sub)   │   │          │
│  │  menu.py           │  └──────────────┘   │          │
│  │  usuarios.py       │                     │          │
│  │  auditoria.py      │                     │          │
│  │  inventario.py     │                     │          │
│  │  inventario_upload.py│                   │          │
│  │  ws.py             │                     │          │
│  └────────────────────┘                     │          │
│  ┌────────────────────────────────────────┐ │          │
│  │           Services Layer               │ │          │
│  │  (lógica de negocio + CRUD con SQLA)   │ │          │
│  └────────────────────────────────────────┘ │          │
│  ╔══════════════════════════════════════╗   │          │
│  ║   MySQL (motor InnoDB)              ║   │          │
│  ║   Tablas: usuarios, mesas, pedidos, ║   │          │
│  ║   detalles_pedido, facturas,        ║   │          │
│  ║   control_caja, productos,          ║   │          │
│  ║   categorias_menu, auditoria_logs,  ║   │          │
│  ║   inventario_productos,            ║   │          │
│  ║   inventario_lotes, inventario_mermas ║  │          │
│  ╚══════════════════════════════════════╝   │          │
└─────────────────────────────────────────────┘          │
```

### Pila Tecnológica

| Capa       | Tecnología                                          |
|------------|-----------------------------------------------------|
| Frontend   | **React 18** + **Vite 5** + **Tailwind CSS 3**     |
| Backend    | **FastAPI** (Python 3.11+) + **SQLAlchemy 2.0**    |
| BD         | **MySQL 8** (motor InnoDB, transaccional)          |
| Tiempo real| **WebSocket** (nativo, sin Socket.IO)              |
| Auth       | **JWT** (HS256, Bearer token en cada request)       |
| HTTP       | **Axios** (frontend), **FastAPI Routing** (backend) |

### Sistema Nervioso: WebSockets

El módulo `app/websocket_manager.py` implementa un **pub/sub por rol y por usuario**:

```
ConnectionManager
├── _role_connections: dict[rol → set[WebSocket]]
├── _user_connections: dict[user_id → set[WebSocket]]
│
├── async connect(ws, user_id, role)
│   └── Suscribe el socket al rol y al usuario
│
├── disconnect(ws)
│   └── Remueve el socket de todas las listas
│
├── async broadcast_to_role(message, role)
│   └── Envía a todos los sockets de un rol (ej. "Cajero")
│
├── async send_personal(message, user_id)
│   └── Envía a todas las conexiones de un usuario específico
```

El frontend se conecta desde `hooks/useNotifications.js`:

```
ws://localhost:8000/ws/{jwt_token}
├── Se autentica con el JWT en la URL
├── Escucha mensajes JSON entrantes
├── Dispara evento CustomEvent "ws-notification"
└── Reconexión automática cada 3s si se cierra
```

Los componentes (Pedidos, Mesas, Layout) escuchan `window.addEventListener("ws-notification", handler)` para refrescar datos sin polling.

---

## 2. Flujo 1: Gestión de Comandas y Notificaciones en Tiempo Real

### Diagrama de Secuencia

```
Mesero                    Backend                     Cocinero                   Cajero
  │                         │                           │                         │
  │  POST /pedidos/         │                           │                         │
  │  registrar-item         │                           │                         │
  │ ──────────────────────► │                           │                         │
  │                         │  broadcast_to_role        │                         │
  │                         │  "Cocinero"               │                         │
  │                         │ ─────────────────────────►│                         │
  │                         │  {tipo: "nuevo_pedido"}   │  (recibe alerta)        │
  │                         │                           │                         │
  │                         │                           │ PATCH /pedidos/{id}/    │
  │                         │                           │ estado (→EN_PREPARACION)│
  │                         │                           │ ─────────────────────►  │
  │                         │                           │                         │
  │                         │                           │ PATCH /pedidos/{id}/    │
  │                         │                           │ estado (→LISTO_)        │
  │                         │                           │ ─────────────────────►  │
  │                         │  send_personal(mesero)    │                         │
  │                         │ ◄─────────────────────────│                         │
  │  (recibe notificación   │  {tipo: "plato_listo"}    │                         │
  │   de plato listo)       │                           │                         │
  │ ◄───────────────────────│                           │                         │
  │                         │                           │                         │
  │  PATCH /items/{id}/     │                           │                         │
  │  estado (→ENTREGADO)    │                           │                         │
  │ ──────────────────────► │                           │                         │
  │                         │  broadcast_to_role        │                         │
  │                         │  "Cajero"                 │                         │
  │                         │ ──────────────────────────────────────────────────►│
  │                         │  {tipo: "item_entregado"} │            (recibe      │
  │                         │                           │          notificación)  │
```

### Paso a Paso Detallado

#### 2.1 El Mesero registra items en una mesa

**Endpoint:** `POST /api/v1/pedidos/registrar-item`

**Body:**
```json
{
  "mesa_id": 3,
  "productos": [
    { "producto_id": 5, "cantidad": 2, "notas": "Sin cebolla" }
  ]
}
```

**Lógica de backend (`app/services.py`):**

1. Se consulta la mesa por `mesa_id`.
2. **State machine de la mesa:**
   - `LIBRE` → Se cambia a `OCUPADA`, se crea un `Pedido` con estado `ABIERTO`.
   - `OCUPADA` → Se usa el pedido abierto existente.
   - `SUCIA` → Se rechaza con error 400.
3. Se crean los `DetallePedido` con `estado_item = "EN_COCINA"`.
4. Se dispara `manager.broadcast_to_role({"tipo": "nuevo_pedido", "mesa": ...}, "Cocinero")`.
5. Se retorna el detalle de los items agregados.

#### 2.2 El Cocinero recibe la comanda en tiempo real

El frontend de Pedidos (`Pedidos.jsx`) escucha el evento `ws-notification`:

```javascript
useEffect(() => {
  const handler = () => cargarPedidos();
  window.addEventListener("ws-notification", handler);
  return () => window.removeEventListener("ws-notification", handler);
}, [cargarPedidos]);
```

Al recibir `"nuevo_pedido"` se refresca `GET /api/v1/meseros-cocina/pedidos`, que muestra los pedidos en orden de prioridad:

```
PENDIENTE (arriba) → EN_PREPARACION → LISTO_PARA_ENTREGAR
```

#### 2.3 El Cocinero avanza el estado del pedido

**Endpoint:** `PATCH /api/v1/meseros-cocina/pedidos/{pedido_id}/estado`

```json
{ "estado": "LISTO_PARA_ENTREGAR" }
```

Cuando pasa a `LISTO_PARA_ENTREGAR`, el backend envía `send_personal` al mesero que creó el pedido:

```python
await manager.send_personal(
    {"tipo": "plato_listo", "mesa": pedido.mesa},
    pedido.usuario_id
)
```

#### 2.4 El Mesero entrega y notifica al Cajero

**Endpoint:** `PATCH /api/v1/meseros-cocina/items/{item_id}/estado`

```json
{ "estado": "ENTREGADO" }
```

Cuando un item se marca `ENTREGADO`, el sistema:

1. Verifica si **todos** los items del pedido están `ENTREGADO`.
2. Si es así, auto-avanza `pedido.estado → ENTREGADO`.
3. Dispara `broadcast_to_role({"tipo": "item_entregado", ...}, "Cajero")`.
4. El Cajero ve el pedido disponible para facturar en su módulo.

#### 2.5 Eliminación de items

**Endpoint:** `DELETE /api/v1/meseros-cocina/items/{item_id}`

- Solo Administrador o Mesero.
- Si al eliminar el item el pedido se queda sin items, el pedido se auto-cancela y la mesa vuelve a `LIBRE`.

---

## 3. Flujo 2: Inventario Inteligente con Método PEPS / FIFO

### Arquitectura del Módulo

```
frontend/src/pages/Menu.jsx (ruta /menu)
├── Pestaña "Retirar"
│   ├── Grid de insumos (65% ancho)
│   │   ├── Nombre, Stock, Ubicación, Vencimiento
│   │   └── Botones [-]/[+] para seleccionar cantidades
│   └── Panel carrito (35% ancho)
│       └── Botón "CONFIRMAR RETIRO DE INSUMOS"
│
├── Pestaña "Devolver"
│   ├── Historial de retiros previos
│   ├── Seleccionar un retiro
│   ├── Indicar cantidad sobrante por item
│   └── Botón "CONFIRMAR DEVOLUCIÓN"
│
└── Botón "+ Agregar insumo" (Admin, Cajero, Cocinero)
    └── Modal con: nombre, stock, mínimo, ubicación, categoría, vencimiento
```

### Estado de los Insumos

Cada insumo se modela como:

```javascript
{
  id: 1,
  nombre: "Tomate Chonto",
  stock: "15.5 kg",        // String con unidad
  min: 5,                  // Stock mínimo para alerta crítica
  ubicacion: "Estante A - Fila 1",
  categoria: "Verduras",
  vence_en: "3 días"
}
```

### Indicadores Visuales

| Condición                     | Efecto Visual                                         |
|-------------------------------|-------------------------------------------------------|
| Stock ≤ mínimo (`min`)        | Texto del stock en rojo (`text-rose-500`) + badge "Stock Crítico" |
| Stock normal                  | Texto del stock en verde (`text-emerald-600`)          |
| Vence en < 3 días             | Badge naranja con ⚠️                                   |
| Vence en ≥ 3 días             | Badge gris                                             |

### Flujo de Retiro

1. El Cocinero navega a la pestaña **"Retirar"**.
2. Filtra por categoría (Verduras, Frutas, Carnes, Granos, Lácteos).
3. Usa los botones `[-]` y `[+]` para seleccionar la cantidad a retirar de cada insumo.
4. Los items seleccionados aparecen en el panel derecho (carrito).
5. Presiona **"CONFIRMAR RETIRO DE INSUMOS"**.
6. El stock se descuenta en el estado local.

### Flujo de Devolución (Sobrantes)

1. El Cocinero cambia a la pestaña **"Devolver"**.
2. Ve el historial de todos los retiros realizados (Retiro #1, #2, ...).
3. Selecciona el retiro del cual sobraron insumos.
4. Para cada item, indica la cantidad sobrante.
5. Presiona **"CONFIRMAR DEVOLUCIÓN"**.
6. El stock se incrementa con las cantidades devueltas.

### Flujo de Carga Masiva por Excel

**Endpoint:** `POST /api/v1/inventario/cargar-excel` (solo Administrador)

1. El administrador descarga la plantilla desde `GET /api/v1/inventario/plantilla`.
2. La plantilla (`.xlsx`) incluye validaciones de datos:
   - Columna D (`unidad_medida`): dropdown con `KG, LB, L, UND`.
   - Columna F (`categoria`): dropdown con `Verduras, Frutas, Carnes, Granos, Lácteos`.
   - Columna G (`fecha_vencimiento`): validación de tipo fecha entre 2025-2035.
3. El usuario completa el archivo y lo sube mediante la UI (drag & drop o file picker).
4. El backend procesa el archivo con **pandas**:
   - Normaliza unidades de medida (kilos→KG, libras→LB, litros→L, piezas→UND).
   - Parsea fechas de vencimiento con `pd.to_datetime()` (fallback: 7 días desde hoy).
   - Crea simultáneamente `InventarioProducto` + su primer `InventarioLote` (para trazabilidad FIFO).
5. Cada fila incorrecta (unidad no reconocida, fecha inválida) se reporta como advertencia sin bloquear el resto.
6. Al finalizar, registra el evento en auditoría (`POST /auditoria/logs`).
7. El frontend refresca automáticamente la lista de insumos desde `GET /inventario/productos`.

**Protección:** La subida requiere el permiso granular `inventario_subir_masivo` (solo Administrador por defecto).

### Solución de errores comunes en subida

| Síntoma                           | Causa raíz                                               | Fix aplicado                                                                 |
|-----------------------------------|----------------------------------------------------------|------------------------------------------------------------------------------|
| 422 Validation Error / página en blanco | `Content-Type: application/json` por defecto en Axios impedía el multipart upload | Eliminado header default en `api.js`; Axios detecta FormData automáticamente |
| 500 Internal Server Error al listar | `fecha_vencimiento: str` en schema rechazaba `datetime.date` devuelto por SQLAlchemy | Cambiado a `fecha_vencimiento: date \| None` en schemas                     |
| Columnas no reconocidas en upload | La plantilla usaba `stock_min` pero el uploader esperaba `stock_minimo_alerta` | Agregados alias en `COLUMNAS_ESPERADAS` para reconocer `stock_min`          |

### Método PEPS (FIFO) — Pendiente de implementación en backend

Actualmente el registro de mermas descuenta del `stock_total` sin desglosar lotes. La versión con trazabilidad por lotes implementará:

1. **Tabla `lotes_insumos`** — Cada lote registra:
   - `insumo_id`, `cantidad`, `fecha_vencimiento`, `fecha_ingreso`, `costo_unitario`

2. **Al retirar** — El backend:
   - Ordena los lotes del insumo por `fecha_vencimiento ASC`.
   - Descanta del lote más próximo a vencer (PEPS/FIFO).
   - Si la cantidad requerida excede el lote actual, pasa al siguiente.
   - Registra la baja en `auditoria_logs`.

3. **Alerta de Stock Crítico** — Cuando un insumo cae por debajo de `min`:
   - Se dispara `broadcast_to_role({"tipo": "stock_critico", ...}, "Administrador")`.
   - También notifica al Cajero para que pueda gestionar reposición.

---

## 4. Flujo 3: Control de Seguridad y Auditoría Interna

### Matriz de Permisos Granular

El administrador gestiona los permisos desde la ruta `/permisos`. El sistema define **29 permisos** agrupados en **8 módulos**:

| Módulo       | Permisos                                                                      |
|--------------|-------------------------------------------------------------------------------|
| Dashboard    | `dashboard_ver`                                                               |
| Mesas        | `ver`, `registrar_items`, `mover`, `liberar`                                  |
| Pedidos      | `ver`, `crear`, `cambiar_estado`, `eliminar_item`                             |
| Menú         | `ver`, `crear`, `editar`, `eliminar`, `habilitar`                             |
| Inventario   | `ver`, `agregar`, `editar`, `eliminar`, `retirar`, `devolver`, `subir_masivo` |
| Facturación  | `ver`, `cobrar`, `anular`, `arqueo`                                           |
| Usuarios     | `ver`, `crear`, `editar`, `eliminar`, `activar`                               |
| Permisos     | `gestionar`                                                                   |

#### Defaults por Rol

| Rol            | Permisos activos por defecto                                                                     |
|----------------|-------------------------------------------------------------------------------------------------|
| Administrador  | Todos (29/29)                                                                                    |
| Mesero         | Dashboard, Mesas (4), Pedidos (4), Menú (ver) — total 10                                        |
| Cajero         | Dashboard, Mesas (ver), Pedidos (ver), Menú (4), Facturación (4) — total 11                      |
| Cocinero       | Dashboard, Mesas (ver), Pedidos (ver + cambiar_estado), Menú (ver), Inventario (6 sin masivo) — total 11 |

### Mecanismo de Protección en Backend

Cada endpoint está protegido por `RoleChecker`:

```python
from app.deps import RoleChecker

admin_only = RoleChecker(["Administrador"])
mesero_admin = RoleChecker(["Administrador", "Mesero"])
puede_editar_insumos = RoleChecker(["Administrador", "Cajero", "Cocinero"])
puede_gestionar = RoleChecker(["Administrador", "Cajero", "Cocinero"])

@router.delete("/productos/{producto_id}", status_code=204)
def eliminar_producto(
    producto_id: int,
    db: Session = Depends(get_db),
    _payload: dict = Depends(puede_editar_insumos),  # ← 403 si no tiene rol
):
    ...
```

`RoleChecker` extrae el payload del JWT, verifica `payload["nombre_rol"]` contra la lista permitida y lanza `HTTPException(403)` si no coincide.

### Sistema de Auditoría ("Caja Negra")

#### Modelo de Datos

```sql
CREATE TABLE auditoria_logs (
    id              INT PRIMARY KEY AUTO_INCREMENT,
    usuario_id      INT NULL,                      -- FK → usuarios.id (null = acción del sistema)
    usuario_nombre  VARCHAR(100) NOT NULL,           -- Nombre en texto plano (post-mortem)
    rol             VARCHAR(50) NOT NULL,            -- Rol al momento de la acción
    modulo          VARCHAR(50) NOT NULL,            -- 'Inventario', 'Pedidos', 'Permisos', etc.
    accion          VARCHAR(100) NOT NULL,           -- 'Retiro de insumos', 'Modificar accesos', etc.
    detalles        TEXT NULL,                       -- JSON o texto libre con el detalle
    fecha_registro  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Registro de Eventos

**Función utilitaria** (`app/utils/auditoria.py`):

```python
def registrar_log(
    db: Session,
    usuario_id: int | None,
    usuario_nombre: str,
    rol: str,
    modulo: str,
    accion: str,
    detalles: str | None = None,
) -> AuditoriaLog:
    entry = AuditoriaLog(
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
```

Para operaciones donde no se desea bloquear la respuesta, existe `registrar_log_background` que usa `BackgroundTasks` de FastAPI para ejecutar el INSERT en segundo plano.

#### Eventos que actualmente registran auditoría

| Acción                       | Módulo     | ¿Registra? |
|------------------------------|------------|------------|
| Guardar permisos de usuario  | Permisos   | ✅ `POST /auditoria/logs` |
| Carga masiva de inventario   | Inventario | ✅ Backend `cargar_excel` |
| Reportar merma               | Inventario | ✅ Backend `registrar_merma` |
| Eliminar producto inventario | Inventario | ✅ Backend `eliminar_producto` |
| Retirar insumos (frontend)   | Inventario | ✅ `POST /auditoria/logs` |
| Devolver insumos (frontend)  | Inventario | ✅ `POST /auditoria/logs` |
| Registrar item en mesa       | Mesas      | 🔲 Pendiente |
| Cambiar estado de pedido     | Pedidos    | 🔲 Pendiente |
| Crear/editar/eliminar usuario| Usuarios   | 🔲 Pendiente |
| Cobrar/Anular factura        | Caja       | 🔲 Pendiente |

#### Consulta de Logs

**Endpoint:** `GET /api/v1/auditoria/logs`

Parámetros opcionales:
- `usuario` — Filtra por nombre (ILIKE)
- `modulo` — Filtra por módulo exacto
- `limite` — Límite de registros (default: 50, max: 500)

Protegido exclusivamente para **Administrador** mediante `RoleChecker(["Administrador"])`.

#### Vista en Frontend

Ruta: `/admin/auditoria`

```
┌──────────────────────────────────────────────────────────────┐
│  Auditoría y Seguridad                                        │
├──────────────────────────────────────────────────────────────┤
│  [Buscar por empleado...]    [Módulo: ▼]                     │
├──────┬────────────┬────────┬────────────┬────────────────────┤
│Fecha │ Usuario/Rol│ Módulo │ Acción     │ Detalles           │
├──────┼────────────┼────────┼────────────┼────────────────────┤
│28/06 │ Carlos     │Pedidos │Eliminar    │Eliminó 1 Bandeja   │
│10:15 │ Gómez      │        │ítem        │Paisa de la Mesa 4  │
│      │ [Cajero]   │        │            │                    │
├──────┼────────────┼────────┼────────────┼────────────────────┤
│...   │            │        │            │                    │
└──────┴────────────┴────────┴────────────┴────────────────────┘
```

### Flujo de Prevención de Fraudes

1. El administrador configura permisos granulares **por usuario** (no por rol genérico).
2. El backend valida cada operación contra el `nombre_rol` del JWT.
3. Cada cambio crítico queda registrado en `auditoria_logs` con: quién, qué, cuándo y en qué módulo.
4. El administrador puede revisar el historial en `/admin/auditoria` con filtros de búsqueda.
5. Los logs son inmutables (solo INSERT, no hay UPDATE/DELETE sobre la tabla).
6. El campo `usuario_nombre` se guarda en texto plano para preservar la traza incluso si el usuario es eliminado posteriormente.

---

*Documentación generada a partir del código fuente — Junio 2026.*
