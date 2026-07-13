-- ====================================================================
-- Script de limpieza: Reemplazar UNIQUE globales por compuestos
-- con restaurante_id (Multi-Tenant)
--
-- Tablas afectadas: usuarios, mesas, facturas, categorias_menu
-- ====================================================================

-- 1) USUARIOS
--    Antes:  UNIQUE(username), UNIQUE(email)
--    Despues: UNIQUE(username, restaurante_id), UNIQUE(email, restaurante_id)

-- Eliminar UNIQUE viejo sobre username solo
DROP INDEX IF EXISTS `ix_usuarios_username` ON `usuarios`;
-- Recrear como índice NO único
CREATE INDEX IF NOT EXISTS `ix_usuarios_username` ON `usuarios`(`username`);

-- Eliminar UNIQUE viejo sobre email solo
DROP INDEX IF EXISTS `ix_usuarios_email` ON `usuarios`;
-- Recrear como índice NO único
CREATE INDEX IF NOT EXISTS `ix_usuarios_email` ON `usuarios`(`email`);

-- Limpiar duplicados de username dentro del mismo restaurante (si los hay)
UPDATE usuarios u1
INNER JOIN (
    SELECT username, restaurante_id, MIN(id) as min_id
    FROM usuarios WHERE username IS NOT NULL
    GROUP BY username, restaurante_id HAVING COUNT(*) > 1
) dup ON u1.username = dup.username AND u1.restaurante_id = dup.restaurante_id AND u1.id != dup.min_id
SET u1.username = CONCAT(u1.username, '_dup_', u1.id);

-- Limpiar duplicados de email dentro del mismo restaurante (si los hay)
UPDATE usuarios u1
INNER JOIN (
    SELECT email, restaurante_id, MIN(id) as min_id
    FROM usuarios WHERE email IS NOT NULL AND email != ''
    GROUP BY email, restaurante_id HAVING COUNT(*) > 1
) dup ON u1.email = dup.email AND u1.restaurante_id = dup.restaurante_id AND u1.id != dup.min_id
SET u1.email = CONCAT(u1.email, '_dup_', u1.id);

-- Agregar UNIQUE compuestos
ALTER TABLE `usuarios` ADD CONSTRAINT `_username_restaurante_uc` UNIQUE (`username`, `restaurante_id`);
ALTER TABLE `usuarios` ADD CONSTRAINT `_email_restaurante_uc` UNIQUE (`email`, `restaurante_id`);


-- 2) MESAS
--    Antes:  UNIQUE(numero_mesa)
--    Despues: UNIQUE(restaurante_id, numero_mesa)

DROP INDEX IF EXISTS `ix_mesas_numero_mesa` ON `mesas`;
CREATE INDEX IF NOT EXISTS `ix_mesas_numero_mesa` ON `mesas`(`numero_mesa`);
ALTER TABLE `mesas` ADD CONSTRAINT `uq_mesa_por_restaurante` UNIQUE (`restaurante_id`, `numero_mesa`);


-- 3) FACTURAS
--    Antes:  UNIQUE(numero_factura)
--    Despues: UNIQUE(restaurante_id, numero_factura)

DROP INDEX IF EXISTS `ix_facturas_numero_factura` ON `facturas`;
CREATE INDEX IF NOT EXISTS `ix_facturas_numero_factura` ON `facturas`(`numero_factura`);
ALTER TABLE `facturas` ADD CONSTRAINT `uq_factura_por_restaurante` UNIQUE (`restaurante_id`, `numero_factura`);


-- 4) CATEGORIAS_MENU
--    Antes:  UNIQUE(nombre)
--    Despues: UNIQUE(restaurante_id, nombre)

DROP INDEX IF EXISTS `nombre` ON `categorias_menu`;
ALTER TABLE `categorias_menu` ADD CONSTRAINT `uq_categoria_por_restaurante` UNIQUE (`restaurante_id`, `nombre`);


-- ====================================================================
-- VERIFICACIÓN
-- ====================================================================
-- SELECT TABLE_NAME, CONSTRAINT_NAME
-- FROM information_schema.TABLE_CONSTRAINTS
-- WHERE TABLE_SCHEMA = 'restaurante' AND CONSTRAINT_TYPE = 'UNIQUE'
-- ORDER BY TABLE_NAME, CONSTRAINT_NAME;
--
-- Resultado esperado:
--   categorias_menu | uq_categoria_por_restaurante
--   facturas        | pedido_id
--   facturas        | uq_factura_por_restaurante
--   mesas           | uq_mesa_por_restaurante
--   restaurante_config | ix_restaurante_config_nit
--   restaurante_config | slug
--   roles           | nombre_rol
--   usuarios        | _email_restaurante_uc
--   usuarios        | _username_restaurante_uc
-- (NINGÚN UNIQUE sobre columna simple en tablas multi-tenant)
