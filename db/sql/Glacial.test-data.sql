/*==============================================================*/
/* Glacial - DATOS DE PRUEBA                                     */
/* PostgreSQL 14+ / Supabase                                     */
/*                                                                */
/* Ejecutar DESPUÉS de Glacial.sql (crea tablas, FKs y roles).    */
/* Cubre las 15 tablas del sistema.                               */
/*                                                                */
/* Es idempotente: usa IDs fijos y ON CONFLICT DO NOTHING, así    */
/* que se puede volver a ejecutar sin duplicar registros.         */
/*                                                                */
/* CUENTAS DE PRUEBA (contraseña en texto plano)                  */
/*   ana.torres@glacial.test    / Admin123.   -> ADMIN             */
/*   luis.bodega@glacial.test   / Bodega123.  -> BODEGUERO         */
/*   sofia.ventas@glacial.test  / Venta123.   -> VENDEDOR          */
/*   camila.rojas@glacial.test  / Cliente123. -> CLIENTE           */
/*   diego.morales@glacial.test / Cliente123. -> CLIENTE           */
/*   elena.castro@glacial.test  / Cliente123. -> CLIENTE           */
/*   mateo.vega@glacial.test    / Cliente123. -> CLIENTE           */
/*   bodega.inactiva@glacial.test / desactivada (sin acceso)       */
/*                                                                */
/* Los hashes son bcrypt (bcryptjs, 10 rondas), igual que el      */
/* microservicio microservice-auth.                               */
/*==============================================================*/

begin;

/*--------------------------------------------------------------*/
/* 1. ROLES (los mismos del seed; no se duplican)                */
/*--------------------------------------------------------------*/
insert into ROL (ID_ROL, NOMBRE, DESCRIPCION, ESTADO) values
    ('50000000-0000-4000-8000-000000000001', 'ADMIN',     'Administrador del sistema', true),
    ('50000000-0000-4000-8000-000000000002', 'BODEGUERO', 'Personal de bodega / inventario', true),
    ('50000000-0000-4000-8000-000000000003', 'VENDEDOR',  'Personal de ventas', true),
    ('50000000-0000-4000-8000-000000000004', 'CLIENTE',   'Cliente de la tienda', true)
on conflict (NOMBRE) do nothing;

/*--------------------------------------------------------------*/
/* 2. PERSONAS                                                  */
/*--------------------------------------------------------------*/
insert into PERSONA (ID_PERSONA, IDENTIFICACION, NOMBRES, APELLIDOS, CORREO, TELEFONO, DIRECCION, ESTADO) values
    ('00000000-0000-4000-8000-000000000001', '1712345679', 'Ana María',   'Torres Bermúdez',  'ana.torres@glacial.test',    '0981000001', 'Av. Amazonas 123, Quito',        true),
    ('00000000-0000-4000-8000-000000000002', '1712345680', 'Luis Fernando','Bodega Pérez',    'luis.bodega@glacial.test',   '0981000002', 'Calle Física 45, Quito',           true),
    ('00000000-0000-4000-8000-000000000003', '1712345681', 'Sofía',        'Vega Romero',      'sofia.ventas@glacial.test',  '0981000003', 'Av. 6 de Diciembre 88, Quito',    true),
    ('00000000-0000-4000-8000-000000000004', '1712345682', 'Camila',       'Rojas Mena',       'camila.rojas@glacial.test',  '0981000004', 'Av. República 210, Quito',         true),
    ('00000000-0000-4000-8000-000000000005', '1712345683', 'Diego',        'Morales Vargas',   'diego.morales@glacial.test', '0981000005', 'Calle Venezuela 33, Quito',        true),
    ('00000000-0000-4000-8000-000000000006', '1712345684', 'Elena',        'Castro PIN',       'elena.castro@glacial.test',  '0981000006', 'Av. Colón 1540, Quito',            true),
    ('00000000-0000-4000-8000-000000000007', '1712345685', 'Mateo',        'Vega Cordero',     'mateo.vega@glacial.test',    '0981000007', 'Calle Luis Cordero 77, Quito',     true),
    ('00000000-0000-4000-8000-000000000008', '1790000000001', 'Distribuidora Andes S.A.', '', 'ventas@andes.test', '022000001', 'Av. Industrial 100, Quito', true),
    ('00000000-0000-4000-8000-000000000009', '1790000000002', 'Helados del Norte Cía. Ltda.', '', 'pedidos@norte.test', '022000002', 'Calle Fría 22, Quito', true),
    ('00000000-0000-4000-8000-000000000010', '1790000000003', 'Insumos Gourmet S.A.S.', '', 'contacto@gourmet.test', '022000003', 'Av. Producción 340, Quito', true),
    ('00000000-0000-4000-8000-000000000011', '1712345686', 'Bodega', 'Inactiva', 'bodega.inactiva@glacial.test', '0981000008', 'Quito', false)
on conflict (ID_PERSONA) do nothing;

/*--------------------------------------------------------------*/
/* 3. USUARIOS                                                  */
/*--------------------------------------------------------------*/
insert into USUARIO (ID_USUARIO, ID_PERSONA, USERNAME, PASSWORD_HASH, ESTADO, FECHA_CREACION) values
    ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'ana.torres@glacial.test',   '$2b$10$BHARVfwqT7/J6W.kOMMRc.1DDXo3LK2h6SxmEvBZJBk2niA6LiSx2', true, '2026-10-01 08:00:00'),
    ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000002', 'luis.bodega@glacial.test',  '$2b$10$N2HxK6xbb6twBhn1Xn7E6OzC5QP5HfxD0GJCVQToRg7YFm6GZCJEa', true, '2026-10-02 08:00:00'),
    ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'sofia.ventas@glacial.test', '$2b$10$w29KPl4JaITJ8R7knD5bpuY3ZrddynebhdR296Q7whc2dgfTpGACW', true, '2026-10-03 08:00:00'),
    ('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000004', 'camila.rojas@glacial.test', '$2b$10$m36tIw416yCg.6I9KWn4SOLLRpfrx1lQTe/23X.sBowsubquo03ai', true, '2026-10-10 08:00:00'),
    ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000005', 'diego.morales@glacial.test','$2b$10$m36tIw416yCg.6I9KWn4SOLLRpfrx1lQTe/23X.sBowsubquo03ai', true, '2026-10-11 08:00:00'),
    ('10000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000006', 'elena.castro@glacial.test', '$2b$10$m36tIw416yCg.6I9KWn4SOLLRpfrx1lQTe/23X.sBowsubquo03ai', true, '2026-10-12 08:00:00'),
    ('10000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000007', 'mateo.vega@glacial.test',   '$2b$10$m36tIw416yCg.6I9KWn4SOLLRpfrx1lQTe/23X.sBowsubquo03ai', true, '2026-10-13 08:00:00'),
    ('10000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000011', 'bodega.inactiva@glacial.test', '$2b$10$N2HxK6xbb6twBhn1Xn7E6OzC5QP5HfxD0GJCVQToRg7YFm6GZCJEa', false, '2026-10-14 08:00:00')
on conflict (ID_USUARIO) do nothing;

/*--------------------------------------------------------------*/
/* 4. ASIGNACIÓN DE ROLES                                       */
/*--------------------------------------------------------------*/
insert into USUARIOROL (ID_USUARIO_ROL, ID_USUARIO, ID_ROL, ESTADO) values
    ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', (select ID_ROL from ROL where NOMBRE = 'ADMIN'),     true),
    ('60000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', (select ID_ROL from ROL where NOMBRE = 'BODEGUERO'), true),
    ('60000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', (select ID_ROL from ROL where NOMBRE = 'VENDEDOR'),  true),
    ('60000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000004', (select ID_ROL from ROL where NOMBRE = 'CLIENTE'),   true),
    ('60000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000005', (select ID_ROL from ROL where NOMBRE = 'CLIENTE'),   true),
    ('60000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000006', (select ID_ROL from ROL where NOMBRE = 'CLIENTE'),   true),
    ('60000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000007', (select ID_ROL from ROL where NOMBRE = 'CLIENTE'),   true),
    ('60000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000008', (select ID_ROL from ROL where NOMBRE = 'BODEGUERO'), false)
on conflict (ID_USUARIO, ID_ROL) do nothing;

/*--------------------------------------------------------------*/
/* 5. AUDITORÍA                                                  */
/*--------------------------------------------------------------*/
insert into AUDITLOG (ID_AUDIT, ID_USUARIO, ENTIDAD_AFECTADA, ACCION, VALOR_ANTERIOR, VALOR_NUEVO, IP_ORIGEN, FECHA_HORA) values
    ('70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'USUARIO',   'CREATE', null, 'camila.rojas@glacial.test', '127.0.0.1', '2026-10-10 08:01:00'),
    ('70000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'ROL',       'ASSIGN', null, 'VENDEDOR',   '127.0.0.1', '2026-10-03 08:05:00'),
    ('70000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'PRODUCTO',  'UPDATE', '100', '120',       '10.0.0.15', '2026-12-01 10:01:00'),
    ('70000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'PEDIDO',    'UPDATE', 'pendiente', 'DESPACHADO', '10.0.0.22', '2026-12-08 17:30:00'),
    ('70000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000008', 'USUARIO',   'UPDATE', 'true', 'false',   '10.0.0.15', '2026-11-20 09:12:00')
on conflict (ID_AUDIT) do nothing;

/*--------------------------------------------------------------*/
/* 6. CATEGORÍAS                                                */
/*--------------------------------------------------------------*/
insert into CATEGORIA (ID_CATEGORIA, NOMBRE, DESCRIPCION, ESTADO) values
    ('80000000-0000-4000-8000-000000000001', 'Helados',   'Helados de crema y agua', true),
    ('80000000-0000-4000-8000-000000000002', 'Postres',   'Tortas, brownies y postres fríos', true),
    ('80000000-0000-4000-8000-000000000003', 'Bebidas',   'Bebidas frías y café', true),
    ('80000000-0000-4000-8000-000000000004', 'Insumos',   'Envases, salsas y materiales', true),
    ('80000000-0000-4000-8000-000000000005', 'Temporales', 'Productos fuera de catálogo', false)
on conflict (ID_CATEGORIA) do nothing;

/*--------------------------------------------------------------*/
/* 7. PRODUCTOS                                                 */
/* STOCK_ACTUAL coincide con el último movimiento de cada       */
/* producto en la sección 8 (kardex cuadrado).                   */
/*--------------------------------------------------------------*/
insert into PRODUCTO (ID_PRODUCTO, ID_CATEGORIA, CODIGO_SKU, NOMBRE, PRECIO_UNITARIO, STOCK_ACTUAL, PUNTO_REORDEN, CLASIFICACION_ABC, URL_MODELO_3D, ESTADO) values
    ('30000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 'HEL-VAIN-001', 'Helado de vainilla 1L', 12.50, 120, 30, 'A', 'https://models.glacial.test/helado-vainilla.glb', true),
    ('30000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000001', 'HEL-CHOC-002', 'Helado de chocolate 1L', 13.50, 85, 30, 'A', 'https://models.glacial.test/helado-chocolate.glb', true),
    ('30000000-0000-4000-8000-000000000003', '80000000-0000-4000-8000-000000000001', 'HEL-FRES-003', 'Helado de fresa 1L', 13.00, 18, 25, 'A', 'https://models.glacial.test/helado-fresa.glb', true),
    ('30000000-0000-4000-8000-000000000004', '80000000-0000-4000-8000-000000000002', 'CON-WAF-004',  'Cono waffle', 2.50, 300, 50, 'B', null, true),
    ('30000000-0000-4000-8000-000000000005', '80000000-0000-4000-8000-000000000002', 'TAR-CHOC-005', 'Tarta de chocolate', 45.00, 24, 10, 'B', 'https://models.glacial.test/tarta-chocolate.glb', true),
    ('30000000-0000-4000-8000-000000000006', '80000000-0000-4000-8000-000000000002', 'BROWNIE-006', 'Brownie clásico', 8.50, 150, 40, 'B', null, true),
    ('30000000-0000-4000-8000-000000000007', '80000000-0000-4000-8000-000000000003', 'CAF-FRIO-007','Café frío 500ml', 9.00, 12, 20, 'C', null, true),
    ('30000000-0000-4000-8000-000000000008', '80000000-0000-4000-8000-000000000003', 'LIM-008',     'Limonada natural 500ml', 7.50, 200, 40, 'C', null, true),
    ('30000000-0000-4000-8000-000000000009', '80000000-0000-4000-8000-000000000004', 'ENV-009',     'Envase compostable 500ml', 0.80, 500, 100, 'C', null, true),
    ('30000000-0000-4000-8000-000000000010', '80000000-0000-4000-8000-000000000004', 'SAL-FUD-010', 'Salsa fudge 1kg', 6.00, 8, 15, 'C', null, true)
on conflict (ID_PRODUCTO) do nothing;

/*--------------------------------------------------------------*/
/* 8. MOVIMIENTOS DE INVENTARIO (KARDEX)                        */
/*--------------------------------------------------------------*/
insert into MOVIMIENTOINVENTARIO (ID_MOVIMIENTO, ID_PRODUCTO, ID_USUARIO_BODEGUERO, TIPO_MOVIMIENTO, CANTIDAD, STOCK_RESULTANTE, OBSERVACION, FECHA_MOVIMIENTO) values
    ('90000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'ENTRADA',         100, 100, 'Stock inicial',                    '2026-11-02 08:00:00'),
    ('90000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'ENTRADA',          20, 120, 'Compra a Distribuidora Andes',      '2026-12-01 10:00:00'),
    ('90000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'ENTRADA',          50,  50, 'Stock inicial',                    '2026-11-03 08:30:00'),
    ('90000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'SALIDA',           28,  22, 'Venta, genera alerta de stock',    '2026-12-05 16:30:00'),
    ('90000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'ENTRADA',          63,  85, 'Reposición, alerta resuelta',      '2026-12-06 09:00:00'),
    ('90000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'ENTRADA',          28,  28, 'Stock inicial',                    '2026-11-04 08:00:00'),
    ('90000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'SALIDA',           10,  18, 'Venta, stock bajo el reorden',    '2026-12-10 09:10:00'),
    ('90000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'ENTRADA',         300, 300, 'Stock inicial',                    '2026-11-05 08:00:00'),
    ('90000000-0000-4000-8000-000000000009', '30000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', 'ENTRADA',          24,  24, 'Stock inicial',                    '2026-11-06 08:00:00'),
    ('90000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000002', 'ENTRADA',         150, 150, 'Stock inicial',                    '2026-11-07 08:00:00'),
    ('90000000-0000-4000-8000-000000000011', '30000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000002', 'ENTRADA',          12,  12, 'Stock inicial',                    '2026-11-08 08:00:00'),
    ('90000000-0000-4000-8000-000000000012', '30000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000002', 'ENTRADA',         200, 200, 'Stock inicial',                    '2026-11-09 08:00:00'),
    ('90000000-0000-4000-8000-000000000013', '30000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000002', 'ENTRADA',         500, 500, 'Stock inicial',                    '2026-11-10 08:00:00'),
    ('90000000-0000-4000-8000-000000000014', '30000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000002', 'ENTRADA',           8,   8, 'Stock inicial',                    '2026-11-11 08:00:00')
on conflict (ID_MOVIMIENTO) do nothing;

/*--------------------------------------------------------------*/
/* 9. ALERTAS DE STOCK CRÍTICO                                  */
/*--------------------------------------------------------------*/
insert into ALERTASTOCKCRITICO (ID_ALERTA_STOCK, ID_PRODUCTO, STOCK_DETECTADO, ESTADO_ALERTA, FECHA_GENERACION) values
    ('a0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000003', 18, 'PENDIENTE', '2026-12-10 09:15:00'),
    ('a0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000007', 12, 'PENDIENTE', '2026-12-12 15:30:00'),
    ('a0000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000010',  8, 'PENDIENTE', '2026-12-14 11:05:00'),
    ('a0000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 22, 'RESUELTA',  '2026-12-05 16:45:00')
on conflict (ID_ALERTA_STOCK) do nothing;

/*--------------------------------------------------------------*/
/* 10. PROVEEDORES                                              */
/*--------------------------------------------------------------*/
insert into PROVEEDOR (ID_PROVEEDOR, ID_PERSONA, RUC_PROVEEDOR) values
    ('b0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000008', '1790000000001'),
    ('b0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000009', '1790000000002'),
    ('b0000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000010', '1790000000003')
on conflict (ID_PROVEEDOR) do nothing;

/*--------------------------------------------------------------*/
/* 11. SOLICITUDES DE REABASTECIMIENTO                          */
/*--------------------------------------------------------------*/
insert into SOLICITUDREABASTECIMIENTO (ID_SOLICITUD, ID_PROVEEDOR, ID_ALERTA_STOCK, ID_USUARIO_BODEGUERO, NOMBRE_PROVEEDOR, CORREO_PROVEEDOR, CANTIDAD_SOLICITADA, ESTADO_SOLICITUD, FECHA_ENVIO) values
    ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'Distribuidora Andes S.A.', 'ventas@andes.test',   50, 'ENVIADA',   '2026-12-10 10:00:00'),
    ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'Helados del Norte Cía. Ltda.', 'pedidos@norte.test', 40, 'PENDIENTE_APROBACION','2026-12-12 16:00:00'),
    ('c0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'Insumos Gourmet S.A.S.', 'contacto@gourmet.test', 30, 'RECIBIDA', '2026-12-14 11:30:00'),
    ('c0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'Distribuidora Andes S.A.', 'ventas@andes.test',   20, 'EN_TRANSITO','2026-12-05 17:00:00')
on conflict (ID_SOLICITUD) do nothing;

/*--------------------------------------------------------------*/
/* 12. PERFILES DE CONSUMO                                      */
/*--------------------------------------------------------------*/
insert into PERFILCONSUMOCLIENTE (ID_PERFIL, ID_USUARIO, FRECUENCIA_DIAS_FC, CONSUMO_SEMANAL_CE, FECHA_ULTIMA_COMPRA, FECHA_ESTIMADA_AGOTAMIENTO) values
    ('d0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 7.50,  5, '2026-12-10', '2026-12-17'),
    ('d0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005', 14.00, 3, '2026-12-01', '2026-12-15'),
    ('d0000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000006', 5.00, 10, '2026-12-14', '2026-12-19'),
    ('d0000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000007', 30.00, 2, '2026-11-20', '2026-12-20')
on conflict (ID_USUARIO) do nothing;

/*--------------------------------------------------------------*/
/* 13. NOTIFICACIONES DE RECOMPRA                               */
/*--------------------------------------------------------------*/
insert into NOTIFICACIONRECOMPRA (ID_NOTIFICACION, ID_USUARIO, TIPO_DESTINATARIO, MENSAJE, ESTADO_ENVIO, FECHA_ENVIO, INTENTOS_ENVIO, ULTIMO_ERROR) values
    ('e0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'CLIENTE',    'Hola Camila: tu helado de vainilla suele agotarse en 7 días. ¿Deseas repetir el pedido?', 'ENVIADO',   '2026-12-15 08:00:00', 1, null),
    ('e0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005', 'CLIENTE',    'Hola Diego: han pasado 14 días desde tu última compra.', 'PENDIENTE', '2026-12-15 09:00:00', 0, null),
    ('e0000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000006', 'CLIENTE',    'Hola Elena: tu consumo semanal estimado es de 10 unidades.', 'REBOTADO', '2026-12-15 10:00:00', 1, 'Dirección de correo rechazada'),
    ('e0000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000007', 'CLIENTE',    'Recordatorio de recompra para Mateo.', 'FALLIDO', '2026-12-15 11:00:00', 3, 'Error temporal tras 3 intentos'),
    ('e0000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000001', 'ADMIN',      'Resumen semanal: 3 productos bajo el punto de reorden.', 'ENVIADO', '2026-12-15 12:00:00', 1, null),
    ('e0000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000002', 'BODEGUERO',  'Revisar solicitudes pendientes de reabastecimiento.', 'PENDIENTE', '2026-12-15 13:00:00', 0, null)
on conflict (ID_NOTIFICACION) do nothing;

/*--------------------------------------------------------------*/
/* 14. PEDIDOS                                                  */
/* TOTAL = suma de SUBTOTAL de DETALLEPEDIDO.                    */
/*--------------------------------------------------------------*/
insert into PEDIDO (ID_PEDIDO, ID_USUARIO_CLIENTE, ID_USUARIO_VENDEDOR, ORIGEN_PEDIDO, ESTADO_PEDIDO, TOTAL, FECHA_PEDIDO) values
    ('f0000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'WEB',    'pendiente',     32.50, '2026-12-02 10:15:00'),
    ('f0000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', 'TIENDA', 'CONFIRMADO',    61.00, '2026-12-04 11:20:00'),
    ('f0000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'APP',    'EN_TRANSITO',  60.00, '2026-12-06 16:40:00'),
    ('f0000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', 'WEB',    'DESPACHADO',   50.00, '2026-12-08 09:30:00'),
    ('f0000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000003', 'TIENDA', 'DESPACHADO',   38.50, '2026-12-10 15:00:00'),
    ('f0000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000005', null,                                   'APP',    'cancelado',     4.00, '2026-12-11 12:10:00'),
    ('f0000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'WEB',    'DESPACHADO',   63.00, '2026-12-13 18:25:00'),
    ('f0000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', 'TIENDA', 'borrador',     27.00, '2026-12-16 14:05:00')
on conflict (ID_PEDIDO) do nothing;

/*--------------------------------------------------------------*/
/* 15. DETALLE DE PEDIDOS                                       */
/*--------------------------------------------------------------*/
insert into DETALLEPEDIDO (ID_DETALLE, ID_PEDIDO, ID_PRODUCTO, CANTIDAD, PRECIO_UNITARIO, SUBTOTAL) values
    ('d1000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 2, 12.50, 25.00),
    ('d1000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000004', 3,  2.50,  7.50),
    ('d1000000-0000-4000-8000-000000000003', 'f0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', 2, 13.50, 27.00),
    ('d1000000-0000-4000-8000-000000000004', 'f0000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000006', 4,  8.50, 34.00),
    ('d1000000-0000-4000-8000-000000000005', 'f0000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000005', 1, 45.00, 45.00),
    ('d1000000-0000-4000-8000-000000000006', 'f0000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000008', 2,  7.50, 15.00),
    ('d1000000-0000-4000-8000-000000000007', 'f0000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000001', 4, 12.50, 50.00),
    ('d1000000-0000-4000-8000-000000000008', 'f0000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', 1, 13.50, 13.50),
    ('d1000000-0000-4000-8000-000000000009', 'f0000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000004',10,  2.50, 25.00),
    ('d1000000-0000-4000-8000-000000000010', 'f0000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000009', 5,  0.80,  4.00),
    ('d1000000-0000-4000-8000-000000000011', 'f0000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000006', 6,  8.50, 51.00),
    ('d1000000-0000-4000-8000-000000000012', 'f0000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000010', 2,  6.00, 12.00),
    ('d1000000-0000-4000-8000-000000000013', 'f0000000-0000-4000-8000-000000000008', '30000000-0000-4000-8000-000000000007', 3,  9.00, 27.00)
on conflict (ID_DETALLE) do nothing;

commit;

/*==============================================================*/
/* VERIFICACIÓN                                                  */
/*==============================================================*/
-- Conteo por tabla
select 'PERSONA' as tabla, count(*) from PERSONA
union all select 'ROL', count(*) from ROL
union all select 'USUARIO', count(*) from USUARIO
union all select 'USUARIOROL', count(*) from USUARIOROL
union all select 'AUDITLOG', count(*) from AUDITLOG
union all select 'CATEGORIA', count(*) from CATEGORIA
union all select 'PRODUCTO', count(*) from PRODUCTO
union all select 'MOVIMIENTOINVENTARIO', count(*) from MOVIMIENTOINVENTARIO
union all select 'ALERTASTOCKCRITICO', count(*) from ALERTASTOCKCRITICO
union all select 'PROVEEDOR', count(*) from PROVEEDOR
union all select 'SOLICITUDREABASTECIMIENTO', count(*) from SOLICITUDREABASTECIMIENTO
union all select 'PERFILCONSUMOCLIENTE', count(*) from PERFILCONSUMOCLIENTE
union all select 'NOTIFICACIONRECOMPRA', count(*) from NOTIFICACIONRECOMPRA
union all select 'PEDIDO', count(*) from PEDIDO
union all select 'DETALLEPEDIDO', count(*) from DETALLEPEDIDO;

-- Pedidos cuyo TOTAL no coincide con su detalle (debe devolver 0 filas)
select p.ID_PEDIDO, p.TOTAL, sum(d.SUBTOTAL) as suma_detalle
from PEDIDO p
join DETALLEPEDIDO d on d.ID_PEDIDO = p.ID_PEDIDO
group by p.ID_PEDIDO, p.TOTAL
having p.TOTAL <> sum(d.SUBTOTAL);

-- Productos cuyo stock no coincide con su último movimiento (debe devolver 0 filas)
select p.ID_PRODUCTO, p.STOCK_ACTUAL, m.STOCK_RESULTANTE
from PRODUCTO p
join lateral (
    select STOCK_RESULTANTE
    from MOVIMIENTOINVENTARIO
    where ID_PRODUCTO = p.ID_PRODUCTO
    order by FECHA_MOVIMIENTO desc, ID_MOVIMIENTO desc
    limit 1
) m on true
where p.STOCK_ACTUAL <> m.STOCK_RESULTANTE;

-- Usuarios y sus roles activos
select u.USERNAME, r.NOMBRE as ROL
from USUARIO u
join USUARIOROL ur on ur.ID_USUARIO = u.ID_USUARIO and ur.ESTADO
join ROL r on r.ID_ROL = ur.ID_ROL and r.ESTADO
order by u.USERNAME;
