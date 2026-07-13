# Fix: ActivarModulos — mostrar solo módulos bloqueados

## Problema

El componente ActivarModulos.jsx (rol **Propietario**) muestra **todos** los módulos como inactivos, incluso modulo_mesas y modulo_pedidos que ya están activos por defecto.

### Causa raíz

ActivarModulos.jsx:46-50 hace fetch a GET /api/v1/admin/restaurantes/{id}/plan, endpoint protegido con super_admin_required. El Propietario recibe **403 Forbidden**, el .catch(() => {}) traga el error, plan queda 
ull, y el filtro !plan?.[m.key] da 	rue para todos.

## Solución

Cambiar el fetch a GET /api/v1/restaurant/modules (abierto a cualquier autenticado, main.py:82-91), que retorna modulos_activos con los mismos booleanos.

### Archivo: rontend/src/pages/ActivarModulos.jsx

**Línea 49 — Antes:**
`jsx
api.get(\/admin/restaurantes/\/plan\).then(({ data }) => setPlan(data)).catch(() => {});
`

**Después:**
`jsx
api.get("/restaurant/modules").then(({ data }) => setPlan(data.modulos_activos)).catch(() => {});
`

**Líneas 46-48 — eliminar estauranteId** (ya no se necesita, el backend lo resuelve del JWT):

`jsx
useEffect(() => {
    api.get("/restaurant/modules")...
  }, []);
`

### Resultado

- modulo_mesas y modulo_pedidos (activos por defecto) **no aparecerán** en la lista
- Solo se mostrarán modulo_inventario, modulo_auditoria, modulo_facturacion (bloqueados)
